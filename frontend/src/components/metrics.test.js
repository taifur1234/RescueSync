import {metrics} from './metrics.js'
import test from 'node:test'
import assert from 'node:assert/strict'
test('local date window excludes old records, cancellations excluded from resolution rate',()=>{
  const now=new Date(2026,8,22,15)
  const row={kind:'fire',owner:'c',createdAt:new Date(+now-600000),latitude:28.61,longitude:77.21}
  const result=metrics([{...row,status:'submitted'},{...row,status:'cancelled'},
    {...row,status:'resolved',completedBy:'v',feedback:{rating:4},history:[{status:'accepted',at:new Date(+now-480000)}]},
    {...row,createdAt:new Date(2025,1,1)}],[{_id:'c',city:'Delhi'},{_id:'v',fullName:'Test'}],7,now)
  assert.equal(result.total,3)
  assert.equal(result.trend.at(-1).count,3)
  assert.equal(result.minutes,2)
  assert.equal(result.rate,50)
  assert.equal(result.responders[0].stars,4)
  assert.deepEqual(result.areas,[['delhi',3]])
  assert.deepEqual(result.locations,[['28.6°, 77.2°',3]])
})
test('empty analytics has no invented response times or rates',()=>{
  const result=metrics([],[],30)
  assert.equal(result.rate,null)
  assert.equal(result.minutes,null)
  assert.equal(result.trend.length,30)
})
