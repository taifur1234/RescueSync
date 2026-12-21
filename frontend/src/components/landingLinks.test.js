import test from 'node:test'
import assert from 'node:assert/strict'
import {destination} from './landingLinks.js'

test('landing actions preserve intent and use the correct dashboard',()=>{
  assert.equal(destination(null,'sos'),'/login?intent=sos')
  assert.equal(destination(null,'volunteer'),'/signup?intent=volunteer')
  assert.equal(destination({role:'citizen'},'volunteer'),'/dashboard/citizen#apply')
  assert.equal(destination({role:'volunteer'},'sos'),'/dashboard/volunteer#sos')
  assert.equal(destination({role:'admin'},'sos'),'/dashboard/admin')
  assert.equal(destination({role:'admin'},'weather'),'/dashboard/admin#weather')
  assert.equal(destination({role:'citizen'},'guides'),'/guides')
  assert.equal(destination({role:'citizen'},'https://example.org'),'/dashboard/citizen')
})
