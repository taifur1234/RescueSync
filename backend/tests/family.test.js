import test from 'node:test'
import assert from 'node:assert/strict'
import {parseCheckin,visibleStatus,parseReport,present} from '../controllers/family.controller.js'

test('check-in rejects partial, invalid and unrequested coordinates',()=>{
  for(const value of [{state:'safe',latitude:0},{state:'help',longitude:10,latitude:-91},{state:'clear',latitude:0,longitude:0},{state:'unknown'},null]){
    assert.equal(parseCheckin(value),null)
  }
  const status=parseCheckin({state:'safe',latitude:0,longitude:0})
  assert.equal(visibleStatus(status).longitude,0)
  status.at=new Date(Date.now()-3600001)
  assert.equal(visibleStatus(status).latitude,undefined)
  assert.equal(visibleStatus(status).state,'safe')
})
test('reports require authorization, valid age, date and identifying details',()=>{
  const good={name:' Test ',age:0,area:'Park',city:'Delhi',seen:new Date().toISOString(),description:'Blue coat',consent:true}
  assert.equal(parseReport(good).name,'Test')
  for(const bad of [{name:' '},{description:' '},{age:130},{age:1.5},{consent:false},{seen:'not a date'},{seen:new Date(Date.now()+60000).toISOString()}]){
    assert.equal(parseReport({...good,...bad}),null)
  }
})
test('sighting notes stay private until released, identities and binary data stay out of listings',()=>{
  const row={owner:'one',photo:'private',sightings:['pending','released','dismissed'].map(state=>({state,note:state,author:'private'}))}
  for(const [user,count] of [[{id:'two'},0],[{id:'one'},1],[{id:'admin',role:'admin'},3]]){
    const report=present(row,user)
    assert.equal(report.sightings.length,count)
    assert(!JSON.stringify(report).includes('private'))
    assert(!report.owner)
  }
})
