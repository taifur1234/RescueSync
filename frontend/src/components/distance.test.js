import test from 'node:test'
import assert from 'node:assert/strict'
import { rank, distance } from './distance.js'

test('distance uses great circle, ranks fresh GPS, excludes self and keeps manual options last',()=>{
  const row={owner:'me',latitude:0,longitude:0}
  const point={latitude:0,longitude:1}
  assert.ok(Math.abs(distance(row,point)-111.195)<0.01)
  assert.equal(distance(row,{...point,expiresAt:1}),Infinity)
  assert.deepEqual(rank(row,[{_id:'unknown'},{_id:'me',point},{_id:'far',point},{_id:'near',point:row}]).map(u=>u._id),['near','far','unknown'])
})
