import {test} from 'node:test'
import assert from 'node:assert/strict'
import {shortlist} from '../services/dispatch.js'
import {movement} from '../controllers/location.controller.js'

const pin={latitude:22.66,longitude:75.83}
const row={...pin,status:'accepted',owner:'a',tried:['b'],kind:'sos',details:'Flood'}
const fix=(offset,at=0,accuracy=5)=>({...pin,latitude:pin.latitude+offset,accuracy,at})
const volunteer=(_id,offset,skills='Water rescue')=>({_id,point:fix(offset),application:{skills}})
test('Dispatch isolates demo locations and skips the owner, previous offers, stale, poor and distant fixes',()=>{
  const demo={...volunteer('demo',0),demoPoint:pin}
  const stale={...volunteer('old',0),point:{...pin,expiresAt:Date.now()-1}}
  const inaccurate={...volunteer('low',0),point:fix(0,0,300)}
  const candidates=[demo,stale,inaccurate,volunteer('a',0),volunteer('b',0),volunteer('far',1),
    volunteer('match',.01),volunteer('near',.002),volunteer('other',0,'driver')]
  assert.deepEqual(shortlist(row,candidates,[]).map(v=>v._id),['near','match','other'])
  assert.deepEqual(shortlist({...row,demoRun:true},candidates,[]).map(v=>v._id),['demo'])
  assert.deepEqual(shortlist({kind:'sos'},candidates,[]),[])
})
test('GPS needs reliable, separated samples and cannot close a case',()=>{
  assert.equal(movement(row,fix(.008),fix(.005,5000)),'enRoute')
  assert.equal(movement(row,fix(.008),fix(.009,5000)),undefined)
  const moving={...row,status:'enRoute'}
  assert.equal(movement(moving,fix(.008),fix(0,5000)),undefined)
  assert.equal(movement(moving,fix(0),fix(0,5000,70)),undefined)
  assert.equal(movement(moving,fix(0),fix(0,500)),undefined)
  assert.equal(movement(moving,fix(.0001),fix(0,5000)),'arrived')
  assert.equal(movement({...row,status:'arrived'},fix(0),fix(0,5000)),undefined)
})
