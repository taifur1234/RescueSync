import test from 'node:test'
import assert from 'node:assert/strict'
import axios from 'axios'
import {transcribe} from '../controllers/voice.controller.js'

const clip=Buffer.concat([Buffer.from('1a45dfa3','hex'),Buffer.alloc(80)])
const run=(body=clip,language='hi')=>transcribe(
  {get:()=> 'audio/webm',query:{language},body},
  {set(){},sendStatus:v=>v,json:v=>v}
)
test('voice endpoint rejects invalid audio and language before contacting Groq',async()=>{
  assert.equal(await run(Buffer.alloc(256)),415)
  assert.equal(await run(clip,'invalid'),400)
  delete process.env.GROQ_API_KEY
  assert.equal(await run(),503)
})
test('Whisper passes language, trims speech and rejects silence and quota failures',async t=>{
  process.env.GROQ_API_KEY='test'
  const post=t.mock.method(axios,'post',async()=>({data:{text:'  मदद  '}}))
  assert.deepEqual(await run(),{text:'मदद'})
  const form=post.mock.calls[0].arguments[1]
  assert.equal(form.get('language'),'hi')
  assert.equal(form.get('file').size,clip.length)
  post.mock.mockImplementation(async()=>({data:{text:'noise',segments:[{no_speech_prob:0.98}]}}))
  assert.equal(await run(),422)
  post.mock.mockImplementation(async()=>{throw Object.assign(Error(),{response:{status:429}})})
  assert.equal(await run(),429)
})
