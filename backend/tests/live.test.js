import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {chat,chatFilter} from '../controllers/chat.controller.js'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {attachLive} from '../services/live.js'
import express from 'express'
import {once} from 'node:events'
import {createRequire} from 'node:module'

const owner='1'.repeat(24)
const volunteer='2'.repeat(24)
const params={id:'case',assignment:'active'}
test('chat is bound to the exact assignment and restricted to its participants',()=>{
  const user={id:owner,role:'citizen'}
  const filter=chatFilter({user,params})
  assert.deepEqual(filter.$or,[{owner}])
  assert.equal(filter.assignmentId,params.assignment)
  assert.deepEqual(filter.status.$in,['accepted','enRoute','arrived'])
  const approved={id:volunteer,role:'volunteer',application:{status:'approved'}}
  assert.deepEqual(chatFilter({user:approved,params}).$or[1],{activeVolunteer:volunteer})
  assert.equal(chatFilter({user:{...approved,application:null},params}).$or.length,1)
})

test('chat rejects empty messages and retries cannot duplicate a message',async t=>{
  const req={params,user:{id:owner,role:'citizen'},body:{key:randomUUID(),text:'  '},method:'POST'}
  const res={sendStatus:n=>n,json:data=>data}
  assert.equal(await chat(req,res),400)
  const row={owner,activeVolunteer:volunteer,messages:[]}
  t.mock.method(Rescue,'findOneAndUpdate',(filter,update)=>({select(){
    assert.equal(filter['messages.key'].$ne,req.body.key)
    if(row.messages.some(m=>m.key===req.body.key))return null
    row.messages.push(update.$push.messages.$each[0])
    return row
  }}))
  t.mock.method(Rescue,'findOne',()=>({select:()=>row}))
  req.body.text='  Main gate  '
  await chat(req,res)
  await chat(req,res)
  assert.equal(row.messages.length,1)
  assert.equal(row.messages[0].text,'Main gate')
  assert.equal(row.messages[0].sender,owner)
})

test('socket rooms isolate refresh events and sync after reconnect',{timeout:8000},async t=>{
  const {io:client}=createRequire(new URL('../../frontend/package.json',import.meta.url))('socket.io-client')
  const app=express()
  const server=app.listen(0,'127.0.0.1')
  const io=attachLive(server,app,(req,res,next)=>{
    req.user={id:req.headers['x-test-user'],role:'citizen'}
    next()
  })
  await once(server,'listening')
  const sockets=[]
  t.after(()=>{for(const s of sockets)s.disconnect();io.close();server.close()})
  function connect(id,account=id){
    const s=client('http://127.0.0.1:'+server.address().port,{path:'/api/socket.io',auth:{account},extraHeaders:{'x-test-user':id},forceNew:true})
    sockets.push(s)
    return s
  }
  const wrong=connect(owner,volunteer)
  await once(wrong,'connect_error')
  const a=connect(owner),b=connect(volunteer)
  await Promise.all([once(a,'connect'),once(b,'connect')])
  const received=[]
  a.on('refresh',type=>received.push(type))
  const live=app.get('live')
  live.refresh([volunteer],'chat')
  await once(b,'refresh')
  live.refresh([owner],'rescue')
  await once(a,'refresh')
  assert.deepEqual(received,['rescue'])
  b.disconnect()
  b.connect()
  await once(b,'connect')
  const mock=t.mock.method(User,'updateMany',async()=>({modifiedCount:1}))
  const updated=once(b,'refresh')
  await live.notify({kind:'message',caseId:'case',people:[owner,volunteer],actor:owner})
  assert.equal((await updated)[0],'chat')
  assert.equal(mock.mock.calls[0].arguments[0]._id.$ne,owner)
})

test('Netlify session ticket authenticates a direct socket once and checks the account',{timeout:8000},async t=>{
  const {io:client}=createRequire(new URL('../../frontend/package.json',import.meta.url))('socket.io-client')
  const app=express()
  const server=app.listen(0,'127.0.0.1')
  const io=attachLive(server,app,(req,res,next)=>{
    if(req.cookies.rescuesync_session==='test-session')req.user={id:owner,role:'citizen'}
    next()
  })
  await once(server,'listening')
  const sockets=[]
  t.after(()=>{for(const socket of sockets)socket.disconnect();io.close();server.close()})
  const issue=()=>app.get('issueSocketTicket')({user:{id:owner},cookies:{rescuesync_session:'test-session'}})
  const connect=(ticket,account=owner)=>{
    const socket=client('http://127.0.0.1:'+server.address().port,{path:'/api/socket.io',auth:{account,ticket},transports:['websocket'],forceNew:true,reconnection:false})
    sockets.push(socket)
    return socket
  }
  const ticket=issue()
  await once(connect(ticket),'connect')
  await once(connect(ticket),'connect_error')
  await once(connect(issue(),volunteer),'connect_error')
})
