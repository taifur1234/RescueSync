import assert from 'node:assert/strict'
import test from 'node:test'
import { randomUUID } from 'node:crypto'
import { parseRequest, changeStatus, listRequests } from '../controllers/rescue.controller.js'
import Rescue from '../models/rescue.model.js'

test('SOS requires a valid location and ignores client status and owner',()=>{
  const sos = {id:randomUUID(),kind:'sos', owner:'other',status:'resolved'}
  assert.equal(parseRequest(sos),null)
  assert.equal(parseRequest({...sos,latitude:95,longitude:0}),null)
  const result = parseRequest({...sos,latitude:0,longitude:0})
  assert.ok(result)
  assert.equal(result.owner,undefined)
  assert.equal(result.status,undefined)
  const input = {...sos,address:'Road',kind:'fire'}
  assert.equal(parseRequest(input),null)
  assert.ok(parseRequest({...input,details:'Smoke'}))
  assert.equal(parseRequest({...input,details:'Smoke',people:-1}),null)
})

test('citizens see only their own requests and can only cancel pending requests',async t=>{
  const req={user:{role:'citizen',id:'me'},params:{id:randomUUID()},body:{status:'accepted'}}
  const res={sendStatus:code=>code,json:data=>data}
  assert.equal(await changeStatus(req,res),403)
  t.mock.method(Rescue,'find',filter=>({sort:()=>({lean:()=>filter})}))
  assert.deepEqual((await listRequests(req,res)).requests,{owner:'me'})
  t.mock.method(Rescue,'findOneAndUpdate',(filter,update)=>({filter,update}))
  req.body.status='cancelled'
  const {request}=await changeStatus(req,res)
  assert.deepEqual(request.filter,{_id:req.params.id,status:'submitted',owner:'me'})
  req.user.role='admin'
  req.body.status='arrived'
  assert.equal((await changeStatus(req,res)).request.filter.status,'enRoute')
})
