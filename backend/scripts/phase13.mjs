// Opt-in drill on a fresh, isolated database. Uses the built frontend for the admin.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import express from 'express'
import mongoose from 'mongoose'
import app from '../app.js'
import {attachLive} from '../services/live.js'
import {connectDB} from '../config/db.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import {hashPassword} from '../services/password.js'

const require=createRequire(new URL('../../frontend/package.json',import.meta.url))
const {chromium}=require('playwright-core')
import {startDispatch} from '../services/dispatch.js'
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url))
const dbName='rs_dispatch_'+randomUUID().slice(0,24)
const connect=mongoose.connect.bind(mongoose)
mongoose.connect=(uri,options)=>connect(uri,{...options,dbName})
const report={started:new Date(),timings:{},checks:{},errors:[],expectedConflicts:0}
let stopDispatch
let browser,server,io,url
const check=console.log
const now=Date.now
async function api(person,path,data,allowed=[200,201,204]){
  const res=await fetch(url+'/api/auth/'+path,{
    method:data?'POST':'GET',headers:{'content-type':'application/json',cookie:person.cookie||''},
    body:data?JSON.stringify(data):undefined,signal:AbortSignal.timeout(15000)
  })
  if(res.headers.has('set-cookie'))person.cookie=res.headers.get('set-cookie').split(';')[0]
  const body=await res.text()
  if(!allowed.includes(res.status))throw Error(path.split('/')[0]+' HTTP '+res.status)
  if(res.status===409){report.expectedConflicts++;return 409}
  return body&&res.headers.get('content-type')?.includes('application/json')?JSON.parse(body):res.status
}
async function waitFor(fn,label){
  const start=now()
  while(now()-start<18000){
    if(await fn())return
    await delay(200)
  }
  throw Error('Timeout: '+label)
}
try{
  await connectDB()
  assert.equal(mongoose.connection.name,dbName)
  const web=express()
  web.use((req,res,next)=>req.url.startsWith('/api/')?app(req,res,next):next())
  web.use(express.static(dist))
  web.use((req,res)=>res.sendFile(dist+'index.html'))
  server=web.listen(0,'127.0.0.1')
  io=attachLive(server,app)
  stopDispatch=startDispatch(app)
  await once(server,'listening')
  url='http://127.0.0.1:'+server.address().port
  const password=randomUUID(),email='admin@example.invalid'
  const admin=await User.create({email,passwordHash:await hashPassword(password),role:'admin',fullName:'Drill Admin'})
  const a={}
  await api(a,'login',{email,password})


const c={},v={}
const citizen=await api(c,'signup',{email:'c@example.com',password,fullName:'Test Citizen'})
const volunteer=await User.create({fullName:'Demo Volunteer 5',role:'volunteer',passwordHash:await hashPassword(password),email:'v@example.com',available:true,application:{status:'approved',skills:'water rescue',city:'Indore'}})
await api(v,'login',{email:volunteer.email,password})
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  async function visit(person,role){
    const page=await browser.newPage({viewport:role==='admin'?{width:1440,height:960}:{width:390,height:844},permissions:['geolocation'],geolocation:role==='volunteer'?{latitude:22.67,longitude:75.8292,accuracy:6}:{latitude:22.6558,longitude:75.8228,accuracy:6}})
    page.setDefaultTimeout(14000)
    page.on('dialog',d=>d.accept())
    page.on('response',r=>{if(r.url().startsWith(url+'/api/')&&r.status()>=400)report.errors.push(role+' HTTP '+r.status()+' '+r.url().split('/').pop())})
    page.on('pageerror',e=>report.errors.push(e.message.slice(0,120)))
    await page.context().addCookies([{name:'rescuesync_session',value:person.cookie.slice(person.cookie.indexOf('=')+1),url}])
    await page.goto(url+'/dashboard/'+role,{waitUntil:'domcontentloaded'})
    return page
  }
  const page=await visit(a,'admin')
  await page.locator('#dashboard-content').waitFor({state:'attached'})

const vp=await visit(v,'volunteer')
await vp.getByText('Waiting for an assignment',{exact:true}).first().waitFor()

const cp=await visit(c,'citizen')
const button=(p,name)=>p.getByRole('button',{name,exact:true}).first()
const locationPost=p=>p.waitForResponse(r=>r.url().endsWith('/location')&&r.status()===200,{timeout:22000})
const fix=locationPost(vp)
await button(vp,'Share GPS').click()
await fix
await button(cp,'SOS').click()
await button(cp,'Use current location').click()
await button(cp,'Remove GPS').waitFor()
await cp.locator('input[name=address]').fill('Drill zone Indore')
const created=cp.waitForResponse(r=>r.url().endsWith('/requests/'+citizen.user.id)&&r.status()===201)
await button(cp,'Submit SOS').click()
const {request}=await (await created).json()
const read=()=>Rescue.findById(request._id).lean()
await button(vp,'Accept task').waitFor()
assert.equal((await read()).activeVolunteer,volunteer.id)
await cp.getByText('Invited · Demo Volunteer 5',{exact:true}).waitFor()
await page.locator('button:visible').filter({hasText:'Drill zone Indore'}).first().click()
await page.locator('dialog[open]').getByText('Demo Volunteer 5',{exact:true}).first().waitFor()
console.log('Automatic assignment visible on three dashboards')
const decision=page.locator('dialog[open] .dispatch-decision')
await decision.getByText('Automatic dispatch',{exact:true}).waitFor()
await decision.locator('summary').click()
await decision.getByText('No other candidates to compare.').waitFor()
assert.equal((await api(c,'requests/'+citizen.user.id)).requests[0].dispatchDecision,undefined)
assert.equal((await api(v,'tasks/'+volunteer.id)).tasks[0].dispatchDecision,undefined)
console.log('Admin decision and citizen/volunteer privacy passed')
const start=locationPost(vp)
await button(vp,'Accept task').click()
await start
const citizenFix=locationPost(cp)
await button(cp,'Share GPS').click()
await citizenFix
await waitFor(async()=>!!(await api(v,'tasks/'+volunteer.id)).tasks[0].requesterPoint,'citizen tracking')
await waitFor(async()=>!!(await api(c,'requests/'+citizen.user.id)).requests[0].point,'volunteer tracking')
console.log('Two-way GPS received')
// Move again inside the upload throttle window to exercise the trailing fix.
await cp.context().setGeolocation({latitude:22.6559,longitude:75.8228,accuracy:6})
await waitFor(async()=>(await api(v,'tasks/'+volunteer.id)).tasks[0].requesterPoint?.latitude===22.6559,'requester movement')
await waitFor(async()=>(await api(a,'requests/'+admin.id)).requests[0].requesterPoint?.latitude===22.6559,'admin movement')
console.log('Citizen movement visible to admin and volunteer')
for(const p of [cp,vp,page]){
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
}
await button(vp,'Road route & ETA').click()
await vp.getByText(/ETA ~/).first().waitFor()
console.log('Road route + ETA',await vp.getByText(/ETA ~/).first().textContent())
await button(vp,'Full screen').click()
await button(vp,'Close map').click()
console.log('Full-screen map opened and closed')
const move=async(latitude,longitude)=>{
  await delay(5700)
  const updated=vp.waitForResponse(r=>r.url().endsWith('/location')&&r.status()===200&&r.request().postDataJSON()?.latitude===latitude,{timeout:24000})
  await vp.context().setGeolocation({latitude,longitude,accuracy:5})
  await updated
  console.log('stage',(await read()).status)
}
await move(22.658,75.823)
await vp.getByText('Nearby',{exact:true}).first().waitFor()
await move(22.6559,75.8229)
await move(22.6558,75.8228)
await button(vp,'Request confirmation').click()
await button(cp,'Confirm rescue').click()
await waitFor(async()=>(await read()).status==='resolved','resolved')
assert.deepEqual((await read()).history.map(h=>h.status),['submitted','accepted','enRoute','arrived','awaiting','resolved'])
assert.equal((await api(c,'requests/'+citizen.user.id)).requests[0].point,undefined)
assert.equal((await api(v,'tasks/'+volunteer.id)).tasks[0].requesterPoint,undefined)
console.log('Arrival, confirmation and release passed')
assert.deepEqual(report.errors,[])
await browser.close()
browser=null

// Exercise the real offer deadline, contention and admin override with isolated demo accounts.
const fixture=async(index,role)=>{
  const email=role+index+'@example.invalid'
  const account=await User.create({email,passwordHash:admin.passwordHash,role,fullName:'Drill '+role+' '+index,
    demoPoint:{latitude:22.65+index*0.005,longitude:75.82,area:'Test zone'},
    ...(role==='volunteer'?{available:true,application:{status:'approved',skills:'water rescue'}}:{})})
  const person={id:account.id}
  await api(person,'login',{email,password})
  return person
}
const volunteers=await Promise.all(Array.from({length:10},(_,i)=>fixture(i,'volunteer')))
const people=await Promise.all(Array.from({length:10},(_,i)=>fixture(i,'citizen')))
const sos=async(person,i)=>(await api(person,'requests/'+person.id,{kind:'sos',id:randomUUID(),latitude:22.6501+i*0.005,longitude:75.82,details:'Flood drill'})).request
const cases=await Promise.all(people.map(sos))
const ids=cases.map(r=>r._id)
await waitFor(async()=>await Rescue.countDocuments({_id:{$in:ids},activeVolunteer:{$exists:true}})===10,'all ten assigned')
for(const [i,id] of ids.entries())assert.equal((await Rescue.findById(id)).activeVolunteer,volunteers[i].id)
console.log('10 simultaneous SOS matched 10 distinct nearest volunteers')
const extra=await sos(people[0],0)
await waitFor(async()=>(await Rescue.findById(extra._id)).escalated,'admin escalation')
await waitFor(async()=>User.exists({_id:admin.id,notices:{$elemMatch:{caseId:extra._id,kind:'unmatched'}}}),'admin alert')
const cancel=(p,id)=>api(p,'requests/'+p.id+'/'+id+'/status',{status:'cancelled'})
await cancel(people[0],extra._id)
await Promise.all(ids.slice(1).map((id,i)=>cancel(people[i+1],id)))
const readOffer=()=>Rescue.findById(ids[0])
const decline=await readOffer()
await api(volunteers[0],'tasks/'+volunteers[0].id+'/'+ids[0],{action:'declined',assignmentId:decline.assignmentId})
await waitFor(async()=>(await readOffer()).activeVolunteer===volunteers[1].id,'decline reassignment')
const second=await readOffer()
assert.equal(+second.offerUntil- +second.assignedAt,30000)
console.log('Admin escalation and decline passed, awaiting real deadline')
await delay(30500)
// Road travel times can rank a different responder ahead of the next latitude.
await waitFor(async()=>{
  const offer=await readOffer()
  return offer.activeVolunteer && offer.assignmentId!==second.assignmentId
},'timeout reassignment')
const third=await readOffer()
assert(volunteers.slice(2).some(v=>v.id===third.activeVolunteer))
assert(+third.assignedAt>=+second.offerUntil)
assert(third.changes.some(change=>change.action==='expired'))
console.log('Expired offer moved to volunteer',volunteers.findIndex(v=>v.id===third.activeVolunteer)+1)
const stale=await api(volunteers[1],'tasks/'+volunteers[1].id+'/'+ids[0],{action:'accepted',assignmentId:second.assignmentId},[409])
assert.equal(stale,409)
await api(a,'admin/assign/'+ids[0],{volunteerId:null,assignmentId:third.assignmentId})
await delay(2400)
assert.equal((await readOffer()).activeVolunteer,undefined)
await api(a,'admin/assign/'+ids[0],{volunteerId:volunteers[4].id})
assert.equal((await readOffer()).activeVolunteer,volunteers[4].id)
console.log('Timeout, stale acceptance rejection and admin override passed')
}catch(e){
  report.errors.push(e.message.replace(/mongodb\S+/g,'redacted').slice(0,200))
  console.log('FAILED',report.errors,e.stack?.split('\n').find(s=>s.includes('phase13.mjs')))
  process.exitCode=1
}finally{
  stopDispatch?.()
  await browser?.close()
  io?.close()
  server?.close()
  try{
    if(mongoose.connection.name===dbName){
      await delay(600)
      for(const collection of await mongoose.connection.db.collections())await collection.drop()
      check('remainingTestCollections',(await mongoose.connection.db.collections()).length)
    }
  }finally{
    await mongoose.disconnect()

  }
}
