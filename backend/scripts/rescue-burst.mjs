// Opt-in drill on a fresh, isolated database. Uses the built frontend for the admin.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {writeFile} from 'node:fs/promises'
import express from 'express'
import sharp from 'sharp'
import mongoose from 'mongoose'
import app from '../app.js'
import {attachLive} from '../services/live.js'
import {connectDB} from '../config/db.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import {hashPassword} from '../services/password.js'
import {rank} from '../../frontend/src/components/distance.js'
import {recommend,localReport} from '../../frontend/src/components/intelligence.js'

const require=createRequire(new URL('../../frontend/package.json',import.meta.url))
const {chromium}=require('playwright-core')
const {io:client}=require('socket.io-client')
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url))
const dbName='rs_burst_'+randomUUID().slice(0,24)
const artifactPrefix=process.argv.includes('--unique')?dbName+'-':''
const connect=mongoose.connect.bind(mongoose)
mongoose.connect=(uri,options)=>connect(uri,{...options,dbName})
const report={started:new Date(),timings:{},checks:{},errors:[],expectedConflicts:0}
const pairs=Array.from({length:10},(_,i)=>({
  i,c:{},v:{},latitude:19.02+i*.012,longitude:72.86+(i%2)*.02,
  body:{id:randomUUID(),kind:'sos',details:'Simulation: flood, people trapped',people:i%4+1,address:'Drill zone '+(i+1)+', Mumbai'}
}))
const sockets=[]
let browser,server,io,url
const now=()=>performance.now()
const check=(key,val)=>{report.checks[key]=val;console.log(key,val)}
async function batch(label,items,fn){
  const start=now()
  const times=[]
  const results=await Promise.allSettled(items.map(async(item,i)=>{
    const t=now()
    try{return await fn(item,i)}finally{times.push(Math.round(now()-t))}
  }))
  times.sort((a,b)=>a-b)
  const failures=results.filter(r=>r.status==='rejected')
  const stats={total:items.length,passed:items.length-failures.length,medianMs:Math.round((times[Math.floor((items.length-1)/2)]+times[Math.floor(items.length/2)])/2),maxMs:times.at(-1),batchMs:Math.round(now()-start)}
  report.timings[label]=stats
  console.log(label,JSON.stringify(stats))
  if(failures.length)throw failures[0].reason
  return results.map(r=>r.value)
}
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
  await once(server,'listening')
  url='http://127.0.0.1:'+server.address().port
  const password=randomUUID(),email='admin@example.invalid'
  const admin=await User.create({email,passwordHash:await hashPassword(password),role:'admin',fullName:'Drill Admin'})
  const a={}
  await api(a,'login',{email,password})
  const participants=pairs.flatMap(({c,v})=>[c,v])
  await batch('signup',participants,async(person,i)=>{
    const name=(i%2?'Volunteer':'Citizen')+(1+Math.floor(i/2))
    const {user}=await api(person,'signup',{email:name+'@example.invalid',password:randomUUID(),fullName:name},[201])
    person.id=user.id
  })
  const proof='data:image/png;base64,'+(await sharp({create:{width:32,height:32,channels:3,background:'#a53505'}}).png().toBuffer()).toString('base64')
  await batch('verification',pairs,async({v})=>{
    const {application}=await api(v,'apply/'+v.id,{city:'Mumbai',skills:'water rescue',availability:'Today',phone:'0000000000',proof})
    await api(a,'admin/users/'+v.id,{applicationId:application.id,action:'approve',verified:true,note:'Test only'})
    await api(v,'tasks/'+v.id+'/availability',{available:true})
  })
  await batch('connect',participants,async person=>{
    const socket=client(url,{path:'/api/socket.io',auth:{account:person.id},extraHeaders:{Cookie:person.cookie},transports:['websocket'],reconnection:false})
    sockets.push(socket)
    person.events=[]
    socket.on('refresh',type=>person.events.push(type))
    await new Promise((resolve,reject)=>{
      socket.once('connect',resolve)
      socket.once('connect_error',reject)
    })
  })
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  const page=await browser.newPage({viewport:{width:1440,height:960}})
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>report.errors.push(e.message.slice(0,120)))
  page.on('response',r=>{if(r.url().startsWith(url+'/api/')&&r.status()>=400)report.errors.push('Admin HTTP '+r.status())})
  await page.context().addCookies([{name:'rescuesync_session',value:a.cookie.slice(a.cookie.indexOf('=')+1),url}])
  await page.goto(url+'/dashboard/admin')
  await page.locator('.empty-state').first().waitFor()
  await waitFor(()=>io.engine.clientsCount===21,'21 sockets')
  check('concurrentSockets',io.engine.clientsCount)
  const gps=({v,latitude,longitude,assignmentId},offset)=>api(v,'tasks/'+v.id+'/location',{latitude:latitude+offset,longitude,accuracy:8,assignmentId})
  await batch('availableGPS',pairs,p=>gps(p,.003))
  const start=now()
  await batch('SOS',pairs,async p=>{
    const {c,body,latitude,longitude}=p
    Object.assign(body,{latitude,longitude})
    const {request}=await api(c,'requests/'+c.id,body,[201])
    assert.equal(request._id,body.id)
  })
  const queue=page.getByRole('button',{name:/SOS · #.*Drill zone/})
  await waitFor(async()=>await queue.count()===10,'admin queue')
  check('allTenInAdminMs',Math.round(now()-start))
  await waitFor(async()=>await User.countDocuments({_id:admin._id,'notices.kind':'submitted'})===1,'notifications')
  const inbox=await api(a,'inbox/'+admin.id)
  check('adminSOSNotices',new Set(inbox.notices.filter(n=>n.kind==='submitted').map(n=>n.caseId)).size)
  await page.screenshot({path:fileURLToPath(new URL('../../'+artifactPrefix+'burst-admin.png',import.meta.url))})
  await batch('retrySOS',pairs,({c,body})=>api(c,'requests/'+c.id,body,[200]))
  assert.equal(await Rescue.countDocuments(),10)
  const {users}=await api(a,'admin/users')
  const available=users.filter(u=>u.available&&u.role==='volunteer')
  const matches=pairs.map(p=>recommend(rank(p.body,available),localReport(p.body.details,'sos'))[0])
  check('nearestCorrect',matches.filter((m,i)=>m._id===pairs[i].v.id).length)
  assert.equal(report.checks.nearestCorrect,10)
  const assign=(p,v=p.v)=>api(a,'admin/assign/'+p.body.id,{volunteerId:v.id},[204,409])
  // Race two different cases for one responder and dispatch the other to the runner-up.
  const race=await Promise.all([assign(pairs[0]),assign(pairs[1],pairs[0].v)])
  assert.deepEqual([...race].sort(),[204,409])
  if(race[0]===409)[pairs[0].v,pairs[1].v]=[pairs[1].v,pairs[0].v]
  await batch('assignRemaining',pairs.filter((p,i)=>race[i]!==204),async p=>assert.equal(await assign(p),204))
  await batch('taskDelivery',pairs,async p=>{
    const {tasks}=await api(p.v,'tasks/'+p.v.id)
    assert.equal(tasks.length,1)
    assert.equal(tasks[0]._id,p.body.id)
    p.assignmentId=tasks[0].assignmentId
  })
  const advance=action=>batch(action,pairs,({v,body,assignmentId})=>api(v,'tasks/'+v.id+'/'+body.id,{assignmentId,action}))
  await advance('accepted')
  await batch('assignedGPS',pairs,p=>gps(p,.001))
  await batch('tracking',pairs,async({c,latitude,body,assignmentId})=>{
    const {requests}=await api(c,'requests/'+c.id)
    assert.equal(requests.length,1)
    assert.equal(requests[0]._id,body.id)
    assert.equal(requests[0].chatId,assignmentId)
    assert.equal(requests[0].point?.latitude,latitude+.001)
  })
  const chat=({body,assignmentId},person)=>'chat/'+person.id+'/'+body.id+'/'+assignmentId
  await batch('twoWayChat',pairs,async p=>{
    const send=(person,text)=>api(person,chat(p,person),{key:randomUUID(),text})
    await Promise.all([send(p.c,'Gate '+p.i),send(p.v,'On my way '+p.i)])
    const {messages}=await api(p.c,chat(p,p.c))
    assert.equal(messages.length,2)
    assert(messages.every(m=>m.text.endsWith(' '+p.i)))
  })
  await advance('enRoute')
  await advance('arrived')
  await advance('awaiting')
  await batch('confirm',pairs,({c,body})=>api(c,'requests/'+c.id+'/'+body.id+'/confirm',{confirmed:true}))
  await batch('rating',pairs,({c,body})=>api(c,'requests/'+c.id+'/'+body.id+'/feedback',{rating:5}))
  await waitFor(async()=>await User.countDocuments({role:'volunteer','notices.kind':'rated'})===10,'rating notices')
  const rows=await Rescue.find().lean()
  check('resolved',rows.filter(r=>r.status==='resolved'&&r.confirmedAt&&r.feedback?.rating===5&&!r.activeVolunteer).length)
  check('uniqueResponders',new Set(rows.map(r=>r.completedBy)).size)
  check('fullTimelines',rows.filter(r=>r.history.map(h=>h.status).join(',')==='submitted,accepted,enRoute,arrived,awaiting,resolved').length)
  check('participantsWithLiveUpdates',participants.filter(p=>p.events.includes('rescue')&&p.events.includes('chat')&&p.events.includes('inbox')).length)
  check('finalAdminNotices',(await api(a,'inbox/'+admin.id)).notices.length)
  check('adminCases',await queue.count())
  assert.equal(report.checks.participantsWithLiveUpdates,20)
  for(const key of ['resolved','fullTimelines','uniqueResponders','adminCases','adminSOSNotices'])assert.equal(report.checks[key],10,key)
  assert.equal(report.errors.length,0)
}catch(e){
  report.errors.push(e.message.replace(/mongodb\S+/g,'redacted').slice(0,200))
  console.log('FAILED',report.errors,e.stack?.split('\n').find(s=>s.includes('rescue-burst.mjs')))
  process.exitCode=1
}finally{
  for(const socket of sockets)socket.close()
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
    await writeFile(new URL('../../'+artifactPrefix+'burst-results.json',import.meta.url),JSON.stringify(report,null,2))
  }
}
