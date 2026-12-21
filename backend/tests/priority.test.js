import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createRequest} from '../controllers/rescue.controller.js'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {dispatch, startDispatch} from '../services/dispatch.js'
import {createRoadTable,roadCell} from '../services/roadTable.js'
import {compareRoadMatches} from '../../frontend/src/components/roadMatch.js'
import {compareUrgency, initialPriority} from '../../frontend/src/components/dispatchPriority.js'

const pin={latitude:22.71,longitude:75.85}
test('silent SOS stays critical and regular reports use server-side signals',()=>{
  for(const details of ['', 'Food supply', 'Flood'])assert.equal(initialPriority({kind:'sos',details}),'critical')
  for(const details of ['trapped on roof','लोग फँसे हैं','do log phanse hai']){
    assert.equal(initialPriority({kind:'other',details}),'critical')
  }
  assert.equal(initialPriority({kind:'medical',details:'injury'}),'high')
  assert.equal(initialPriority({kind:'other',details:'food delivery'}),'normal')
})

test('automatic matching needs SOS or explicit consent with coordinates, ignoring client priority',async t=>{
  t.mock.method(Rescue,'create',data=>({toObject:()=>data}))
  const wake=t.mock.fn()
  const submit=async input=>{
    const body={id:randomUUID(),kind:'other',details:'food delivery',address:'Indore',priority:'critical',automatic:true,...input}
    const res={status(code){assert.equal(code,201);return this},json(data){this.request=data.request}}
    await createRequest({body,user:{id:'owner'},app:{get:key=>key==='dispatch'?wake:null}},res)
    return res.request
  }
  assert.equal((await submit(pin)).automatic,false)
  assert.equal((await submit({autoRequested:true})).automatic,false)
  const regular=await submit({...pin,autoRequested:true})
  assert.equal(regular.automatic,true)
  assert.equal(regular.priority,'normal')
  assert.equal((await submit({kind:'sos'})).automatic,true)
  assert.equal(wake.mock.callCount(),2)
})

test('stored overrides win, legacy defaults work and ties use oldest then ID',()=>{
  const rows=[['a','low'],['b','high'],['d','critical'],['c','critical'],['e'],['f']]
    .map(([_id,priority],i)=>({_id,priority,createdAt:i===3?2:i,kind:_id==='f'?'other':'sos'}))
  assert.deepEqual(rows.sort(compareUrgency).map(r=>r._id),['c','d','e','b','f','a'])
})

// Exercise the dispatcher with synthetic storage, including the actual eligibility filters.
function drill(t,queue,count,interrupt){
  const assigned=[]
  const volunteers=Array.from({length:count},(_,i)=>({_id:'v'+i,fullName:'Test',demoPoint:{...pin,latitude:pin.latitude+i*.01}}))
  const query=rows=>({select(){return this},lean:async()=>rows})
  t.mock.method(Rescue,'find',filter=>{
    if(!filter.automatic || filter.offerUntil)return query([])
    assert.equal(filter.status,'submitted')
    assert.deepEqual(filter.activeVolunteer,{$exists:false})
    return query(queue.filter(r=>!r.activeVolunteer))
  })
  t.mock.method(Rescue,'distinct',async()=>assigned.map(r=>r.volunteer))
  t.mock.method(User,'find',()=>query(volunteers))
  t.mock.method(User,'exists',async()=>{interrupt?.();return true})
  t.mock.method(Rescue,'updateOne',async(filter,update)=>{
    const row=queue.find(r=>r._id===filter._id)
    if(update.$set.activeVolunteer){
      assert.equal(filter.priority,row.priority)
      assigned.push({id:row._id,volunteer:update.$set.activeVolunteer})
    }
    Object.assign(row,update.$set)
    return {modifiedCount:1}
  })
  return assigned
}
const incident=(id,priority)=>({...pin,_id:String(id),createdAt:id,priority,demoRun:true,kind:'other',owner:'citizen'})
test('ten waiting incidents, three volunteers, critical first and no duplicate offers',async t=>{
  const queue=['low','normal','high','normal','critical','low','critical','normal','high','low'].map((p,i)=>incident(i,p))
  const assigned=drill(t,queue,3)
  await dispatch(new Map([['roadTable',async()=>()=>undefined]]))
  assert.deepEqual(assigned.map(r=>r.id),['4','6','2'])
  assert.equal(new Set(assigned.map(r=>r.volunteer)).size,3)
  assert.equal(queue.filter(r=>r.escalated).length,7)
})
test('critical request arriving during matching takes the last free volunteer',async t=>{
  const app=new Map()
  app.set('roadTable',async()=>()=>undefined)
  const queue=[incident(1,'normal')]
  const assigned=drill(t,queue,1,()=>{
    if(queue.length===1){
      const urgent=incident(2,'critical')
      queue.push(urgent)
      app.get('dispatch')(urgent)
    }
  })
  const stop=startDispatch(app)
  t.after(stop)
  await new Promise(resolve=>setImmediate(resolve))
  assert.deepEqual(assigned.map(r=>r.id),['2'])
})

function table(durations,distances){
  return {code:'Ok',durations,distances,sources:durations.map(()=>({distance:5})),
    destinations:durations[0].map(()=>({distance:12}))}
}

test('driving route, primary skill, ETA and road length take precedence in order',()=>{
  const choices=[
    {primaryMatch:true,km:.1},
    {primaryMatch:false,road:{seconds:60,metres:500}},
    {primaryMatch:true,road:{seconds:120,metres:1800}},
    {primaryMatch:true,road:{seconds:120,metres:1400}},
    {primaryMatch:true,road:{seconds:160,metres:1200}}
  ].map((v,id)=>({...v,id}))
  assert.deepEqual(choices.sort(compareRoadMatches).map(v=>v.id),[3,2,4,1,0])
})

test('one directional matrix excludes unreachable nearest driver and assigns fastest of remaining two',async t=>{
  const queue=[incident(1,'critical'),incident(2,'high')]
  queue[1].longitude+=.01
  const assigned=drill(t,queue,3)
  const request=t.mock.fn(async url=>{
    assert.match(url,/75\.8500,22\.7100;75\.8500,22\.7200;75\.8500,22\.7300;75\.8500,22\.7100;75\.8600,22\.7100\?sources=0;1;2&destinations=3;4/)
    return {ok:true,json:()=>table([[null,130],[600,310],[200,220]],[[null,1400],[2100,2500],[3000,2700]])}
  })
  await dispatch(new Map([['roadTable',createRoadTable({request})]]))
  assert.equal(request.mock.callCount(),1)
  assert.deepEqual(assigned.map(r=>r.volunteer),['v2','v0'])
  assert.deepEqual(queue[0].dispatchEstimate,{mode:'road',metres:3000,seconds:200})
})

test('no driving route or distant road snap leaves case unassigned for admin review',async t=>{
  const queue=[incident(1,'critical')]
  const assigned=drill(t,queue,2)
  const data=table([[null],[10]],[[null],[30]])
  data.sources[1].distance=501
  const lookup=createRoadTable({request:async()=>({ok:true,json:()=>data})})
  await dispatch(new Map([['roadTable',lookup]]))
  assert.equal(assigned.length,0)
  assert.equal(queue[0].escalated,true)
  assert.equal(roadCell(table([[0]],[[0]]),0,0).seconds,0)
  assert.equal(roadCell(table([[-1]],[[0]]),0,0),undefined)
})

test('routing outage uses marked fallback without inventing travel times or retrying immediately',async t=>{
  const queue=[incident(1,'normal')]
  const assigned=drill(t,queue,2)
  const request=t.mock.fn(async()=>{throw Error('timeout')})
  const lookup=createRoadTable({request})
  await dispatch(new Map([['roadTable',lookup]]))
  await lookup([[pin,pin]])
  assert.equal(request.mock.callCount(),1)
  assert.equal(assigned[0].volunteer,'v0')
  assert.deepEqual(queue[0].dispatchEstimate,{mode:'straight',metres:0})
})

test('concurrent lookups share a request and cache expires after 45 seconds',async t=>{
  let time=0
  const request=t.mock.fn(async()=>({ok:true,json:()=>table([[120]],[[700]])}))
  const lookup=createRoadTable({request,now:()=>time})
  await Promise.all([lookup([[pin,pin]]),lookup([[pin,pin]])])
  time=40000
  await lookup([[pin,pin]])
  assert.equal(request.mock.callCount(),1)
  time=46000
  await lookup([[pin,pin]])
  assert.equal(request.mock.callCount(),2)
})
