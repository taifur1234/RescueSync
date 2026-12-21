import test from 'node:test'
import assert from 'node:assert/strict'
import {assign,progress,tasks,availability} from '../controllers/tasks.controller.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'

const volunteerId='1'.repeat(24)
const params={id:'case'}
const user={id:volunteerId,application:{status:'approved'}}
function response(){
  return {sendStatus(n){this.status=n},json(data){this.data=data}}
}

test('assignment checks availability, verification, ownership and duplicate conflicts',async t=>{
  const res=response()
  const query=t.mock.method(User,'findOne',()=>({select:()=>({fullName:'Test'})}))
  const write=t.mock.method(Rescue,'updateOne',()=>{throw Object.assign(Error(),{code:11000})})
  await assign({params,user:{id:'admin'},body:{volunteerId}},res)
  assert.equal(res.status,409)
  const [filter]=query.mock.calls[0].arguments
  assert.equal(filter.available,true)
  assert.equal(filter['application.status'],'approved')
  assert.equal(filter.role,'volunteer')
  const [guard]=write.mock.calls[0].arguments
  assert.deepEqual(guard.owner,{$ne:volunteerId})
  assert.deepEqual(guard.activeVolunteer,{$exists:false})
  assert.equal(guard.status,'submitted')
})

test('only current volunteer and assignment may advance in order or decline',async t=>{
  const write=t.mock.method(Rescue,'updateOne',()=>({modifiedCount:1}))
  const res=response()
  for(const [action,status] of Object.entries({accepted:'submitted',declined:'submitted',enRoute:'accepted',arrived:'enRoute',awaiting:'arrived'})){
    await progress({params,user,body:{action,assignmentId:'latest'}},res)
    const [filter,update]=write.mock.calls.at(-1).arguments
    assert.deepEqual(filter,{_id:'case',activeVolunteer:volunteerId,assignmentId:'latest',status})
    if(['declined','resolved'].includes(action))assert.equal(update.$unset.activeVolunteer,1)
    if(action==='awaiting')assert.equal(update.$unset,undefined)
  }
  write.mock.mockImplementation(()=>({modifiedCount:0}))
  await progress({params,user,body:{action:'accepted',assignmentId:'stale'}},res)
  assert.equal(res.status,409)
  await availability({user,body:{available:'yes'}},res)
  assert.equal(res.status,400)
})

test('volunteer history excludes contact, location and incident details',async t=>{
  const res=response()
  t.mock.method(User,'findOne',()=>({select:()=>({available:true})}))
  const rows=['submitted','resolved'].map(status=>({status,phone:'123',address:'address',latitude:1,details:'details'}))
  t.mock.method(Rescue,'find',()=>({select:()=>({sort:()=>({lean:()=>rows})})}))
  await tasks({user},res)
  assert.equal(res.data.tasks[0].phone,undefined)
  assert.deepEqual(res.data.tasks[1],{status:'resolved'})
})

