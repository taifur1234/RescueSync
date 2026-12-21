import test from 'node:test'
import assert from 'node:assert/strict'
import { location, latest, forget } from '../controllers/location.controller.js'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'

test('GPS fixes expire and only accepted assignment receives scoped coordinates',async t=>{
  const user={id:'example',application:{status:'approved'}}
  const res={sendStatus(code){this.status=code},json(data){this.value=data}}
  const body={latitude:28.61,longitude:77.21,accuracy:12}
  t.mock.method(User,'exists',filter=>filter.available)
  await location({user,body},res)
  assert.ok(latest(user.id))
  assert.equal(latest(user.id,'request'),undefined)
  const check=t.mock.method(Rescue,'exists',filter=>filter.assignmentId==='request' && filter.activeVolunteer===user.id && !filter.status.$in.includes('submitted'))
  await location({user,body:{...body,assignmentId:'wrong'}},res)
  assert.equal(res.status,409)
  await location({user,body:{...body,assignmentId:'request'}},res)
  assert.equal(latest(user.id,'request').accuracy,12)
  assert.equal(check.mock.callCount(),2)
  const now=Date.now()
  t.mock.method(Date,'now',()=>now+61000)
  assert.equal(latest(user.id),undefined)
  forget(user.id)
})
test('invalid GPS and unverified volunteers rejected',async()=>{
  const user={id:'test',application:{status:'approved'}}
  const res={sendStatus:n=>n}
  assert.equal(await location({user,body:{latitude:95,longitude:20,accuracy:5}},res),400)
  assert.equal(await location({user:{id:'x'},body:{}},res),403)
})
test('stop sharing also invalidates a delayed in-flight location update',async t=>{
  const user={id:'race',application:{status:'approved'}}
  const res={sendStatus:n=>n}
  t.mock.method(User,'exists',async()=>true)
  const update=location({user,body:{latitude:0,longitude:0,accuracy:10}},res)
  assert.equal(await location({user,body:{stop:true}},res),204)
  assert.equal(await update,409)
  assert.equal(latest(user.id),undefined)
})
