import test from 'node:test'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import {imageBuffer,feedback,confirm,contact,media} from '../controllers/extras.controller.js'
import {changePassword} from '../controllers/auth.controller.js'
import Rescue from '../models/rescue.model.js'

const res={sendStatus:n=>n}
const user={id:'1'.repeat(24),role:'citizen'}
const params={id:'test'}
test('scan is resized, converted and stripped of metadata. Invalid files fail',async()=>{
  const input=await sharp({create:{width:1000,height:600,channels:3,background:'orange'}}).withMetadata().png().toBuffer()
  const image=await imageBuffer('data:image/png;base64,'+input.toString('base64'),480)
  const meta=await sharp(image).metadata()
  assert.equal(meta.format,'webp')
  assert.equal(meta.width,480)
  assert.equal(meta.exif,undefined)
  assert.equal(await imageBuffer('data:image/png;base64,ZmFrZQ=='),null)
  assert.equal(await imageBuffer('data:text/html;base64,ZmFrZQ=='),null)
})
test('private verification scan and another avatar unavailable to citizen',async()=>{
  for(const type of ['proof','avatar'])assert.equal(await media({params:{type,id:'2'.repeat(24)},user},res),404)
})
test('password change rejects unchanged and too short values',async()=>{
  for(const password of ['short','samepassword'])assert.equal(await changePassword({body:{current:'samepassword',password}},res),400)
})
test('contact validates email and topic before writing',async()=>{
  for(const email of ['bad',null])assert.equal(await contact({body:{email,name:'Test',topic:'0',message:'Message'}},res),400)
})
test('only an awaiting case owned by the requester can be confirmed or reopened',async t=>{
  const read=t.mock.method(Rescue,'findOne',()=>({select:()=>({activeVolunteer:'volunteer',updatedAt:new Date()})}))
  const write=t.mock.method(Rescue,'updateOne',async()=>({modifiedCount:1}))
  for(const confirmed of [false,true]){
    assert.equal(await confirm({user,params,body:{confirmed}},res),204)
    const [filter,update]=write.mock.calls.at(-1).arguments
    assert.equal(filter.owner,user.id)
    assert.equal(filter.status,'awaiting')
    assert.equal(update.$set.status,confirmed?'resolved':'arrived')
    assert.equal(!!update.$unset,confirmed)
  }
  assert.equal(read.mock.callCount(),2)
})
test('ratings require confirmation and reject duplicates or invalid scores',async t=>{
  const write=t.mock.method(Rescue,'findOneAndUpdate',async()=>null)
  for(const rating of [0,6,1.5,'4'])assert.equal(await feedback({user,params,body:{rating}},res),400)
  assert.equal(await feedback({user,params,body:{rating:4}},res),409)
  const [filter]=write.mock.calls[0].arguments
  assert.equal(filter.owner,user.id)
  assert.equal(filter.status,'resolved')
  assert.equal(filter.confirmedAt.$exists,true)
  assert.equal(filter['feedback.rating'].$exists,false)
})
