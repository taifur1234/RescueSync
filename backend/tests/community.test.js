import test from 'node:test'
import assert from 'node:assert/strict'
import {parseListing,presentListing,transition} from '../controllers/community.controller.js'
import {assistant} from '../controllers/assistant.controller.js'
import axios from 'axios'

const fields={kind:'offer',category:'water',item:'Bottles',quantity:6,unit:'packs',city:'Delhi',pickup:'Gate 1',phone:'0000000000'}
const user={id:'owner',role:'citizen'}
test('supplies require bounded values and allowed category',()=>{
  assert.deepEqual(parseListing({...fields,owner:'other'}),fields)
  for(const patch of [{quantity:0},{quantity:2.3},{category:'cash'},{kind:'invalid'},{phone:'123'},{pickup:' '}]){
    assert.equal(parseListing({...fields,...patch}),null)
  }
})
test('no premature sharing of phone numbers or pickup location',()=>{
  const row={...fields,owner:user.id,partner:'matched',partnerPhone:'1111111111',state:'reserved'}
  assert.equal(presentListing(row,user).contact,undefined)
  assert.equal(presentListing(row,{id:'matched'}).pickup,undefined)
  row.state='matched'
  assert.equal(presentListing(row,user).contact,row.partnerPhone)
  assert.equal(presentListing(row,{id:'matched'}).contact,row.phone)
  const outsider=presentListing(row,{id:'outsider',role:'admin'})
  for(const field of ['owner','phone','partnerPhone','partner','pickup','contact'])assert.equal(outsider[field],undefined)
})
test('only admin approves, owner accepts the current reservation, competing joins require open state',()=>{
  assert.equal(transition(user,{action:'approve'}),null)
  assert.equal(transition(user,{action:'accept',reservation:{$ne:null}}),null)
  assert.deepEqual(transition(user,{action:'accept',reservation:'a'})[0],{owner:'owner',reservation:'a',state:'reserved'})
  assert.deepEqual(transition(user,{action:'join',phone:fields.phone})[0],{owner:{$ne:'owner'},state:'open'})
})
test('assistant exposes only supported guide IDs and languages',async t=>{
  process.env.GROQ_API_KEY='test'
  const run=question=>assistant({body:{question}},{json:v=>v,sendStatus:v=>v})
  assert.equal(await run(''),400)
  const mock=t.mock.method(axios,'post',async()=>({data:{choices:[{message:{content:'{"topic":"fire","language":"hi","instructions":"untrusted"}'}}]}}))
  assert.deepEqual(await run('आग 1234567890 someone@example.invalid'),{topic:'fire',language:'hi'})
  assert.deepEqual(await run('aag mein kya karu'),{topic:'fire',language:'hinglish'})
  assert.doesNotMatch(JSON.stringify(mock.mock.calls[0].arguments[1]),/1234567890|someone@/)
  mock.mock.mockImplementation(async()=>({data:{choices:[{message:{content:'{"topic":"other","language":"en"}'}}]}}))
  assert.equal(await run('test'),503)
})
