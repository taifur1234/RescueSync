import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { hashPassword, verifyPassword } from '../services/password.js'

test('signup salts each password separately and login verifies the original password', async () => {
  const password = randomUUID()
  const first = await hashPassword(password)
  const second = await hashPassword(password)
  assert.match(first, /^scrypt-v1:[a-f0-9]{32}:[a-f0-9]{128}$/)
  assert.notEqual(first.split(':')[1], second.split(':')[1])
  assert.ok(!first.includes(password))
  assert.equal(await verifyPassword(password, first), true)
  assert.equal(await verifyPassword(password + 'x', first), false)
})
