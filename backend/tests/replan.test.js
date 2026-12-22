import test from 'node:test'
import assert from 'node:assert/strict'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {dispatch} from '../services/dispatch.js'
import {closures,setClosures} from '../services/closures.js'

const pin={latitude:22.72,longitude:75.86}
const zone={...pin,radius:150}
const road={seconds:120,metres:1500}
const incident=(id,priority)=>({_id:id,owner:'owner'+id,kind:'other',priority,createdAt:new Date(),
  status:'submitted',automatic:true,demoRun:true,...pin,latitude:22.73})
const offer=(priority='normal')=>({...incident('old',priority),activeVolunteer:'a',assignmentId:'original',
  responder:'Team A',offerUntil:new Date(Date.now()+30000)})

function drill(t,rows,count=1){
  const notices=[]
  const app=new Map([['roadTable',async()=>()=>road],['live',{notify:n=>notices.push(n)}]])
  const users=['a','b'].slice(0,count).map((id,i)=>({_id:id,fullName:'Team '+id,demoPoint:{...pin,longitude:75.86+i*.01}}))
  const query=items=>({select(){return this},lean:()=>structuredClone(items)})
  t.mock.method(User,'find',()=>query(users))
  t.mock.method(User,'exists',()=>true)
  t.mock.method(Rescue,'distinct',()=>rows.map(r=>r.activeVolunteer).filter(Boolean))
  t.mock.method(Rescue,'find',q=>query(rows.filter(r=>
    r.status===q.status && (!q.automatic||r.automatic) &&
    (!q.activeVolunteer||q.activeVolunteer.$exists===!!r.activeVolunteer) &&
    (!q.offerUntil||(q.offerUntil.$gt?r.offerUntil>q.offerUntil.$gt:r.offerUntil<=q.offerUntil.$lte)))))
  function matches(q){
    return rows.find(r=>r._id===q._id&&r.status===q.status&&r.priority===q.priority&&r.automatic===q.automatic&&
      (q.assignmentId?r.assignmentId===q.assignmentId&&r.activeVolunteer===q.activeVolunteer&&r.offerUntil>q.offerUntil.$gt:!r.activeVolunteer))
  }
  t.mock.method(Rescue,'exists',matches)
  t.mock.method(Rescue,'updateOne',(q,update)=>{
    const row=matches(q)
    if(!row)return {modifiedCount:0}
    for(const k of Object.keys(update.$unset||{}))delete row[k]
    Object.assign(row,update.$set)
    const active=rows.map(r=>r.activeVolunteer).filter(Boolean)
    assert.equal(active.length,new Set(active).size)
    return {modifiedCount:1}
  })
  const close=(plan,z=zone)=>app.set('dispatchClosures',{zones:[z],expiresAt:Date.now()+900000,controller:new AbortController(),plan})
  return {app,notices,close}
}

test('dispatch records road alternatives without saving private coordinates',async t=>{
  const row=incident('rank','high')
  const {app}=drill(t,[row],2)
  app.set('roadTable',async()=>from=>({...road,seconds:from.longitude===pin.longitude?120:300}))
  await dispatch(app)
  const d=row.dispatchDecision
  assert.equal(d.name,row.responder)
  assert.equal(d.seconds,120)
  assert.equal(d.alternatives[0].reason,'eta')
  assert.equal(d.alternatives[0].seconds,300)
  assert.doesNotMatch(JSON.stringify(d),/latitude|longitude|phone|email/)
})

test('no driving estimate stays distinct from an inaccessible route',async t=>{
  const row=incident('fallback','high')
  const {app}=drill(t,[row],2)
  app.set('roadTable',async()=>from=>from.longitude===pin.longitude?undefined:null)
  await dispatch(app)
  assert.equal(row.dispatchDecision.seconds,undefined)
  assert.equal(row.dispatchDecision.alternatives[0].reason,'blocked')
})

test('critical request takes a pending lower priority offer and puts displaced case back in queue',async t=>{
  const old=offer(),urgent=incident('new','critical')
  const {app,notices}=drill(t,[old,urgent])
  await dispatch(app)
  assert.equal(urgent.activeVolunteer,'a')
  assert.equal(urgent.dispatchDecision.redirected,true)
  assert.equal(urgent.dispatchDecision.priority,'critical')
  assert.equal(urgent.dispatchDecision.at,urgent.assignedAt)
  assert.notEqual(urgent.assignmentId,'original')
  assert.equal(old.activeVolunteer,undefined)
  assert.equal(old.escalated,true)
  assert.deepEqual(notices.map(n=>n.kind),['reprioritized','assigned','unmatched'])
  delete urgent.activeVolunteer
  urgent.status='resolved'
  await dispatch(app)
  assert.equal(old.activeVolunteer,'a')
  assert.notEqual(old.assignmentId,'original')
})

test('free team prevents unnecessary reassignment',async t=>{
  const old=offer(),urgent=incident('new','critical')
  const {app}=drill(t,[old,urgent],2)
  await dispatch(app)
  assert.equal(urgent.activeVolunteer,'b')
  assert.equal(old.assignmentId,'original')
})

for(const patch of [{status:'accepted'},{status:'enRoute'},{priority:'critical'},{offerUntil:undefined}]){
  test('protects existing work '+JSON.stringify(patch),async t=>{
    const old={...offer(),...patch},urgent=incident('new','critical')
    const {app}=drill(t,[old,urgent])
    await dispatch(app)
    assert.equal(old.assignmentId,'original')
    assert.equal(urgent.activeVolunteer,undefined)
  })
}

test('acceptance racing a reassignment prevents release',async t=>{
  const old=offer(),urgent=incident('new','critical')
  const {app}=drill(t,[old,urgent])
  Rescue.exists.mock.mockImplementation(()=>{old.status='accepted';return true})
  await dispatch(app)
  assert.equal(old.activeVolunteer,'a')
  assert.equal(urgent.activeVolunteer,undefined)
})

test('closed origin transfers offer to reachable team, refreshing all participants',async t=>{
  const old=offer()
  const {app,close,notices}=drill(t,[old],2)
  close(async()=>({status:'clear',current:road}))
  await dispatch(app)
  assert.equal(old.activeVolunteer,'b')
  assert.notEqual(old.assignmentId,'original')
  assert.equal(notices[0].kind,'rerouted')
  assert.deepEqual(notices[0].people,['ownerold','a','b'])
  await dispatch(app)
  assert.equal(notices.length,1)
})

test('closure, critical arrival and reopening redistribute both teams without duplicate offers',async t=>{
  const old=offer()
  const rows=[old]
  const {app,close,notices}=drill(t,rows,2)
  close(async()=>({status:'clear',current:road}))
  await dispatch(app)
  assert.equal(old.activeVolunteer,'b')
  const urgent=incident('urgent','critical')
  rows.push(urgent)
  await dispatch(app)
  assert.equal(urgent.activeVolunteer,'b')
  assert.equal(old.activeVolunteer,undefined)
  assert.equal(old.escalated,true)
  const token=urgent.assignmentId
  app.delete('dispatchClosures')
  await dispatch(app)
  assert.equal(old.activeVolunteer,'a')
  assert.equal(urgent.assignmentId,token)
  assert.deepEqual(notices.map(n=>n.kind),['rerouted','reprioritized','assigned','unmatched','assigned'])
})

test('slower detour triggers a faster available replacement',async t=>{
  const old=offer()
  const {app,close}=drill(t,[old],2)
  close(async from=>from.longitude===pin.longitude?{status:'detour',current:{seconds:300,metres:2100}}:
    {status:'clear',current:road},{...zone,latitude:22.725})
  await dispatch(app)
  assert.equal(old.activeVolunteer,'b')
})

test('failed route lookup alone does not drop an offer',async t=>{
  const old=offer()
  const {app,close}=drill(t,[old])
  close(async()=>{throw Error('offline')},{...zone,latitude:22.725})
  await dispatch(app)
  assert.equal(old.assignmentId,'original')
})

test('a usable detour keeps the only team and sends the updated estimate once',async t=>{
  const old=offer()
  const {app,close,notices}=drill(t,[old])
  close(async()=>({status:'detour',current:{seconds:390,metres:2400}}),{...zone,latitude:22.725})
  await dispatch(app)
  await dispatch(app)
  assert.equal(old.assignmentId,'original')
  assert.deepEqual(old.dispatchEstimate,{mode:'road',seconds:390,metres:2400,detour:true})
  assert.deepEqual(notices.map(n=>n.kind),['detour'])
})

test('a closure cleared during routing cannot withdraw an offer using stale data',async t=>{
  const old=offer()
  const {app,close,notices}=drill(t,[old])
  close(async()=>{
    app.delete('dispatchClosures')
    return {status:'blocked'}
  },{...zone,latitude:22.725})
  await dispatch(app)
  assert.equal(old.assignmentId,'original')
  assert.equal(notices.length,0)
})

test('blocked destination escalates and reopening allows a new offer',async t=>{
  const old=offer()
  const {app,close}=drill(t,[old])
  close(null,{...zone,latitude:old.latitude})
  await dispatch(app)
  assert.equal(old.activeVolunteer,undefined)
  assert.equal(old.escalated,true)
  app.delete('dispatchClosures')
  await dispatch(app)
  assert.equal(old.activeVolunteer,'a')
})

test('admin closure publication validates radius, rejects stale updates and expires',()=>{
  const app=new Map()
  const res={set(){return this},json:value=>value,sendStatus:code=>code}
  const save=(zones,version='none')=>setClosures({app,body:{zones,version}},res)
  assert.equal(save([{...zone,radius:999}]),400)
  const current=save([zone])
  assert.equal(current.zones.length,1)
  assert.equal(save([]),409)
  assert.deepEqual(save([],current.version).zones,[])
  app.get('dispatchClosures').expiresAt=0
  assert.equal(closures(app).version,'none')
})
