import test from 'node:test'
import assert from 'node:assert/strict'
import {localReport,withRatings,recommend} from './intelligence.js'
import {rank} from './distance.js'

test('flood specialist at 111 m beats an on-site driver even if transport is listed first',()=>{
  const candidates=[{km:0,application:{skills:'driver'}},{km:0.111,application:{skills:'water rescue'}}]
  for(const skills of [['transport','water'],['water','transport'],['transport']]){
    const [best,driver]=recommend(candidates,{kind:'flood',skills})
    assert.equal(best.km,0.111)
    assert.equal(best.primaryMatch,true)
    assert.equal(driver.primaryMatch,false)
  }
})
test('primary skills do not override large distance gaps',()=>{
  const [best]=recommend([{km:0,application:{skills:'driver'}},{km:500,application:{skills:'water rescue'}}],{kind:'flood',skills:['water','transport']})
  assert.equal(best.km,0)
  assert.equal(best.primaryMatch,false)
})

test('English, Hindi and Hinglish reports keep unknown counts unknown',()=>{
  const r=localReport('Building collapse ho gayi hai, 5 log andar fase hain')
  assert.equal(r.kind,'collapse')
  assert.equal(r.priority,'critical')
  assert.equal(r.people,5)
  assert.equal(localReport('बाढ़ में 2 लोग फंसे हैं').people,2)
  assert.equal(localReport('Fire on floor 12').people,null)
  assert.equal(localReport('please help').priority,'unknown')
})
test('skills, distance and completed ratings influence recommendations',()=>{
  const row={latitude:0,longitude:0,owner:'c'}
  const volunteers=['a','b','c','d'].map((_id,i)=>({_id,point:{...row,longitude:i===3?20:0},application:{skills:i?'swimming':'driver'}}))
  const available=withRatings(volunteers,[{completedBy:'b',status:'resolved',feedback:{rating:5}},{completedBy:'b',status:'submitted',feedback:{rating:1}}])
  const sorted=recommend(rank(row,available),localReport('flood'))
  assert.deepEqual(sorted.map(u=>u._id),['b','a','d'])
  assert.equal(sorted[0].reviews.count,1)
  assert.deepEqual(sorted[0].matches,['water'])
})
