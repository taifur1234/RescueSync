import test from 'node:test'
import assert from 'node:assert/strict'
import User, { roles } from '../models/user.model.js'
import { requireRole } from '../middlewares/role.middleware.js'

test('new and existing accounts default to citizen', () => {
  assert.equal(new User().role, 'citizen')
  assert.equal(User.hydrate({ fullName: 'Existing' }).role, 'citizen')
})

test('only the matching role can access each dashboard', () => {
  for (const target of roles) {
    for (const role of [...roles, 'unknown', null]) {
      const req = { user: role && { role } }
      const res = { status: code => ({ json: () => code }) }
      const result = requireRole(target)(req, res, () => 200)
      assert.equal(result, !role ? 401 : role === target ? 200 : 403)
    }
  }
})
