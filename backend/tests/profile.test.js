import test from 'node:test'
import assert from 'node:assert/strict'
import { profileFields } from '../controllers/auth.controller.js'

test('editable profile fields only, including optional removal', () => {
  const fields = { fullName:'Test', city:'', phone:'', contactPhone:'', contactName:'' }
  assert.deepEqual(profileFields({...fields, fullName:' Test ', role:'admin', email:'changed'}), fields)
  assert.equal(profileFields({...fields, phone:'123'}), null)
  assert.equal(profileFields({...fields, contactName:'Friend'}), null)
  assert.equal(profileFields({...fields, fullName:' '}), null)
  assert.equal(profileFields({...fields, city:[]}), null)
  assert.ok(profileFields({...fields, contactName:'Friend', contactPhone:'+91 12345 67890'}))
})
