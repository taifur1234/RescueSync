import sharp from 'sharp'
import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, manage, prioritize } from '../controllers/admin.controller.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'

const id = '1'.repeat(24)
const user = {id:'2'.repeat(24)}
const res = { sendStatus(status){this.code=status},status(status){this.code=status;return this},json(value){this.value=value} }
test('application cannot set role or bypass pending review',async t=>{
  const proof='data:image/png;base64,'+(await sharp({create:{width:8,height:8,channels:3,background:'blue'}}).png().toBuffer()).toString('base64')
  const body={proof,skills:'Supplies',availability:'Evenings',phone:'9876543210',city:'Delhi',role:'admin'}
  t.mock.method(User,'findOneAndUpdate',(filter,update)=>{
    assert.ok(!filter['application.status'].$in.includes('pending'))
    assert.equal(update.$set.role,undefined)
    return new User(update.$set)
  })
  await apply({user,body},res)
  assert.equal(res.value.application.status,'pending')
  assert.ok(res.value.application.id)
})
test('review requires verification and a current application, suspension revokes session',async t=>{
  const req={user,params:{id},body:{action:'approve',applicationId:'test',note:'Checked'}}
  await manage(req,res)
  assert.equal(res.code,400)
  let count=1
  const mock=t.mock.method(User,'updateOne',()=>({modifiedCount:count}))
  req.body.verified=true
  await manage(req,res)
  assert.equal(res.code,204)
  const [filter,update]=mock.mock.calls[0].arguments
  assert.equal(filter['application.status'],'pending')
  assert.equal(filter['application.id'],'test')
  assert.equal(update.$set.role,'volunteer')
  count=0
  await manage(req,res)
  assert.equal(res.code,409)
  req.body.action='suspend'
  await manage(req,res)
  assert.equal(mock.mock.calls[2].arguments[1].$unset.sessionHash,1)
  assert.ok(!mock.mock.calls[2].arguments[0].role.$in.includes('admin'))
})
test('priority only changes for open cases and records administrator',async t=>{
  const mock=t.mock.method(Rescue,'updateOne',()=>({modifiedCount:1}))
  await prioritize({params:{id},user,body:{previous:'normal',priority:'critical'}},res)
  const [filter,update]=mock.mock.calls[0].arguments
  assert.deepEqual(filter.status.$nin,['resolved','cancelled'])
  assert.equal(update.$push.changes.actor,user.id)
})

