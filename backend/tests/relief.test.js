import assert from 'node:assert/strict'
import test from 'node:test'
import {alertFields,shelterFields,adjustStock,saveShelter,relief} from '../controllers/relief.controller.js'
import {Shelter,Alert} from '../models/relief.model.js'

test('published alerts require source, severity and a future expiry',()=>{
  const alert={title:'Test',body:'Example',city:' Delhi ',source:'Agency',level:'warning',expiresAt:new Date(Date.now()+60000).toISOString()}
  assert.equal(alertFields(alert).city,'Delhi')
  for(const invalid of [{level:'other'},{source:''},{expiresAt:'2000-01-01'},{title:{}},{body:' '}])assert.equal(alertFields({...alert,...invalid}),null)
})
test('shelter capacity and coordinates validated',()=>{
  const input={name:'Hall',city:'City',address:'Road',latitude:0,longitude:0,open:true,capacity:10,occupied:10,phone:'1234567890'}
  assert.deepEqual(shelterFields(input),input)
  for(const invalid of [{occupied:11},{capacity:-1},{latitude:95},{longitude:null},{open:'yes'}])assert.equal(shelterFields({...input,...invalid}),null)
})
test('inventory cannot be overdrawn or duplicated and preserves balance history',()=>{
  const shelter=new Shelter()
  const item={name:'Water',unit:'bottles',threshold:10,delta:20}
  assert.ok(adjustStock(shelter,item,'admin'))
  assert.equal(adjustStock(shelter,{...item,name:'water'},'admin'),false)
  const itemId=shelter.stock[0].id
  assert.equal(adjustStock(shelter,{itemId,delta:-21,threshold:10},'admin'),false)
  assert.ok(adjustStock(shelter,{itemId,delta:-15,threshold:10},'admin'))
  assert.equal(shelter.stock[0].quantity,5)
  assert.deepEqual(shelter.movements.map(m=>m.balance),[20,5])
  assert.equal(shelter.validateSync(),undefined)
})
test('stale stock updates fail before saving',async t=>{
  t.mock.method(Shelter,'findById',async()=>({__v:3}))
  assert.equal(await saveShelter({params:{id:'a'.repeat(24)},body:{version:2}},{sendStatus:n=>n}),409)
})
test('non-admin feed omits closed shelters, expired alerts and internal records',async t=>{
  const mock=()=>({sort:()=>({lean:()=>[]})})
  const shelters=t.mock.method(Shelter,'find',mock)
  const alerts=t.mock.method(Alert,'find',mock)
  await relief({user:{role:'volunteer'}},{json(){}})
  assert.deepEqual(shelters.mock.calls[0].arguments,[{open:true,demo:{$ne:true}},{editor:0,movements:0}])
  await relief({user:{role:'citizen',demoAccount:true}},{json(){}})
  assert.deepEqual(shelters.mock.calls[1].arguments,[{open:true},{editor:0,movements:0}])
  const [filter]=alerts.mock.calls[0].arguments
  assert.equal(filter.withdrawnAt,null)
  assert.ok(filter.expiresAt.$gt instanceof Date)
})
