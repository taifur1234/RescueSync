import {test} from 'node:test'
import assert from 'node:assert/strict'
import {compareRoadMatches,explainMatch} from './roadMatch.js'

const lead={_id:'a',fullName:'A',km:1,primary:'water',primaryMatch:true,road:{seconds:250,metres:1200},score:70}
for(const [reason,change] of Object.entries({
  route:{road:undefined},skill:{primaryMatch:false,road:{seconds:60,metres:800}},
  eta:{road:{seconds:265,metres:1100}},roadDistance:{road:{seconds:250,metres:1400}},
  nearer:{km:2},score:{score:66},tie:{}
})){
  test('ranking and explanation agree on '+reason,()=>{
    const other={...lead,_id:'b',fullName:'B',...change}
    assert(compareRoadMatches(lead,other)<0)
    assert(compareRoadMatches(other,lead)>0)
    assert.equal(explainMatch(lead,[other]).alternatives[0].reason,reason)
  })
}
test('comparison lists are bounded and keep the busy reason',()=>{
  const others=Array.from({length:8},()=>({...lead,other:{}}))
  const d=explainMatch(lead,others)
  assert.equal(d.alternatives.length,3)
  assert.equal(d.alternatives[0].reason,'busy')
})
