import test from 'node:test'
import assert from 'node:assert/strict'
import axios from 'axios'
import {analyze,validate} from '../controllers/analysis.controller.js'

const valid={kind:'medical',skills:['firstAid'],priority:'high',people:2}
test('reject invalid model output',()=>{
  for(const patch of [{people:0},{kind:'bad'},{priority:'low'},{skills:['admin']}]) assert.equal(validate({...valid,...patch}),null)
})
test('provider is optional, strips contact data and fails closed to local rules',async t=>{
  delete process.env.GROQ_API_KEY
  const run=details=>analyze({body:{details,address:'SECRET'}},{json:v=>v,sendStatus:v=>v})
  assert.equal(await run('  '),400)
  assert.equal(await run('a'.repeat(1001)),400)
  assert.equal((await run('test')).source,'local')
  process.env.GROQ_API_KEY='test'
  const mock=t.mock.method(axios,'post',async()=>({data:{choices:[{message:{content:JSON.stringify(valid)}}]}}))
  assert.deepEqual(await run('test x@example.org 1234567890'),{source:'groq',...valid})
  assert.doesNotMatch(JSON.stringify(mock.mock.calls[0].arguments[1]),/SECRET|example|1234567890/)
  mock.mock.mockImplementation(async()=>{throw Error('timeout')})
  assert.equal((await run('test')).source,'local')
})
