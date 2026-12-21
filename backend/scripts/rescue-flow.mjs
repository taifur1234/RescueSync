// Opt-in production-build check. Uses a unique temporary DB and synthetic browser GPS.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
import express from 'express'
import sharp from 'sharp'
import mongoose from 'mongoose'
import app from '../app.js'
import {attachLive} from '../services/live.js'
import {connectDB} from '../config/db.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import {hashPassword} from '../services/password.js'

const {chromium}=createRequire(new URL('../../frontend/package.json',import.meta.url))('playwright-core')
const dist=fileURLToPath(new URL('../../frontend/dist/',import.meta.url))
const dbName='rs_e2e_'+randomUUID().slice(0,24)
const connect=mongoose.connect.bind(mongoose)
mongoose.connect=(uri,options)=>connect(uri,{...options,dbName})
const pages={},errors=[]
let browser,server,io
const button=(page,name)=>page.getByRole('button',{name,exact:true})
const click=(page,name)=>button(page,name).click()
const visible=(page,text)=>page.getByText(text,{exact:true}).first().waitFor()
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
  const url='http://127.0.0.1:'+server.address().port
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  const password=randomUUID(),passwordHash=await hashPassword(password)
  for(const role of ['citizen','volunteer','admin']){
    const email=role+'@example.invalid'
    await User.create({email,passwordHash,fullName:role+' Tester',role,
      application:role==='volunteer'?{status:'approved',city:'Mumbai',skills:'water'}:undefined})
    const context=await browser.newContext({viewport:{width:role==='admin'?1440:390,height:900},
      permissions:['geolocation'],geolocation:{latitude:role==='citizen'?19.07:19.08,longitude:72.88,accuracy:10}})
    const page=pages[role]=await context.newPage()
    page.setDefaultTimeout(20000)
    page.on('pageerror',e=>errors.push(e.message))
    page.on('dialog',dialog=>dialog.accept())
    assert.equal((await context.request.post(url+'/api/auth/login',{data:{email,password}})).status(),200)
    await page.goto(url+'/dashboard/'+role)
    await page.locator('#dashboard-content').waitFor()
  }
  const {citizen:c,volunteer:v,admin:a}=pages
  const get=(p,route)=>p.request.get(url+'/api/auth/'+route)
  async function read(page,path){
    const response=await get(page,path)
    assert.equal(response.status(),200,path)
    return response.json()
  }
  async function post(page,path,data){
    const response=await page.request.post(url+'/api/auth/'+path,{data})
    assert(response.ok(),path+' returned '+response.status())
    return response
  }
  const phone='0000000000'
  const city='Mumbai'
  const image=await sharp({create:{width:64,height:64,channels:3,background:'#a53505'}}).png().toBuffer()
  const photo='data:image/png;base64,'+image.toString('base64')
  const id=(await read(c,'me')).user.id
  await post(c,'profile',{accountId:id,fullName:'Test Citizen',city,phone,contactName:'',contactPhone:''})
  await post(c,'avatar/'+id,{image:photo})
  assert.equal((await get(c,'media/avatar/'+id)).status(),200)
  await post(c,'contact',{name:'Test Citizen',email:'citizen@example.invalid',topic:'0',message:'Test inquiry'})
  const contact=(await read(a,'admin/contacts')).items[0]
  await post(a,'admin/contacts/'+contact._id,{closed:true})
  console.log('Profile, avatar and contact inbox OK')
  assert.equal((await get(c,'admin/users')).status(),403)
  await v.getByRole('switch').click()
  await click(v,'Share GPS')
  await visible(v,'Stop sharing')
  await click(c,'SOS')
  await c.locator('input[name=address]').fill('Bandra, Mumbai')
  await click(c,'Use current location')
  await visible(c,'Remove GPS')
  await c.locator('input[name=people]').fill('3')
  await c.locator('dialog[open] input[type=file]').setInputFiles({name:'test.png',buffer:image,mimeType:'image/png'})
  await click(c,'Submit SOS')
  await visible(c,'Submitted')
  const row=a.getByRole('button',{name:/SOS · #.*Bandra/})
  await row.waitFor()
  assert(io.engine.clientsCount>=3)
  await click(a,'Heatmap')
  await click(a,'Expand map')
  await a.locator('dialog[open] [role=region]').waitFor()
  await click(a,'Close map')
  await click(a,'Pins')
  await row.click()
  await click(a,'Assign to volunteer Tester')
  await click(v,'Accept task')
  await visible(v,'Directions')
  await c.locator('li[aria-current=step]').filter({hasText:'Accepted'}).waitFor()
  console.log('SOS, map, matching, assignment and acceptance OK')
  await a.keyboard.press('Escape')
  await visible(v,'Stop sharing')
  await c.locator('#tracking .rescue-pin-volunteer').first().waitFor()
  await click(c,'Open chat')
  await click(v,'Open chat')
  for(const [sender,recipient,text] of [[c,v,'At the gate'],[v,c,'On our way']]){
    await sender.getByLabel('Message',{exact:true}).fill(text)
    await click(sender,'Send')
    await visible(recipient,text)
  }
  for(const p of [c,v])await p.keyboard.press('Escape')
  console.log('Assigned GPS and two-way chat OK')
  await v.getByText('GPS unavailable? Update manually',{exact:true}).click()
  await click(v,'Mark as · On the way')
  await click(v,'Mark as · Arrived')
  await click(v,'Request confirmation')
  await click(c,'Confirm rescue')
  await click(c,'5/5')
  await click(c,'Send feedback')
  await visible(v,'5.0/5')
  const records=await Rescue.find().lean()
  assert.equal(records.length,1)
  assert.equal(records[0].status,'resolved')
  assert.equal(records[0].feedback.rating,5)
  assert(records[0].hasImage)
  console.log('Arrival, citizen confirmation and rating OK')
  await post(c,'family/invite',{email:'volunteer@example.invalid'})
  const relation=(await read(v,'family'))[0]
  await post(v,'family/links/'+relation.id,{action:'accept'})
  await post(c,'family/checkin',{state:'safe'})
  assert.equal((await read(v,'family'))[0].theirs.state,'safe')
  await post(c,'missing',{name:'Demo Person',age:33,city,area:'Park',description:'Blue coat',consent:true,seen:new Date().toISOString()})
  const report='missing/'+(await read(a,'missing'))[0]._id
  await post(a,report+'/review',{action:'publish'})
  await post(v,report+'/sightings',{note:'Test sighting at the gate'})
  const tip=(await read(a,'missing'))[0].sightings[0]._id
  await post(a,report+'/review',{action:'release',tip})
  assert.equal((await read(c,'missing'))[0].sightings.length,1)
  await post(c,report+'/review',{action:'reunited'})
  console.log('Family check-in and missing report to reunion OK')
  await post(c,'community',{kind:'offer',category:'water',item:'Bottles',quantity:6,unit:'packs',city,pickup:'Gate 1',phone})
  const listing='community/'+(await read(a,'community'))[0]._id
  await post(a,listing,{action:'approve'})
  await post(v,listing,{action:'join',phone})
  await post(c,listing,{action:'accept',reservation:(await read(c,'community'))[0].reservation})
  await post(c,listing,{action:'finish'})
  assert.equal((await read(c,'community'))[0].state,'completed')
  await post(a,'admin/shelters',{name:'Test Hall',city,address:'Test Road',phone,latitude:19.07,longitude:72.88,capacity:20,occupied:5,open:true})
  const shelter=(await read(a,'relief')).shelters[0]
  await post(a,'admin/shelters/'+shelter._id+'/stock',{version:shelter.__v,name:'Water',unit:'packs',delta:10,threshold:2})
  assert.equal((await read(c,'relief')).shelters[0].stock[0].quantity,10)
  const alert=await (await post(a,'admin/alerts',{title:'Simulation',city,body:'Test alert',level:'warning',source:'Test',expiresAt:new Date(Date.now()+300000).toISOString()})).json()
  assert.equal((await read(c,'relief')).alerts.length,1)
  await post(a,'admin/alerts/'+alert.id+'/withdraw',{})
  console.log('Community handoff, shelter stock and alerts OK')
  await a.getByRole('link',{name:'Analytics',exact:true}).click()
  await visible(a,'Rescue analytics')
  const pdf=await a.pdf({format:'A4',printBackground:true})
  assert(pdf.length>5000 && pdf.toString('ascii',0,4)==='%PDF')
  for(const p of Object.values(pages))assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth),0)
  assert.deepEqual(errors,[])
  console.log('Additional module reads and analytics OK')
  await post(c,'apply/'+id,{phone,city,skills:'water',availability:'Weekends',proof:photo})
  const applicant=(await read(a,'admin/users')).users.find(u=>u._id===id)
  const proof='media/proof/'+id+'?application='+applicant.application.id
  assert.equal((await get(a,proof)).status(),200)
  await post(a,'admin/users/'+id,{action:'approve',note:'Test only',verified:true,applicationId:applicant.application.id})
  assert.equal((await read(a,'admin/users')).users.find(u=>u._id===id).role,'volunteer')
  assert.equal((await get(a,proof)).status(),404)
  console.log('Volunteer document and approval OK')
  const newPassword=randomUUID()
  await post(c,'password/'+id,{current:password,password:newPassword})
  assert.equal((await read(c,'me')).user,null)
  await post(c,'login',{email:'citizen@example.invalid',password:newPassword})
  assert.equal((await read(c,'me')).user.role,'volunteer')
  console.log('Password change, session invalidation and new login OK')
}finally{
  await browser?.close()
  io?.close()
  server?.close()
  try{
    if(mongoose.connection.name===dbName){
      for(const collection of await mongoose.connection.db.collections())await collection.drop()
      assert.equal((await mongoose.connection.db.collections()).length,0)
      console.log('Temporary collections removed')
    }
  }finally{await mongoose.disconnect()}
}
