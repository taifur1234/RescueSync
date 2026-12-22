import { once } from 'node:events'
import assert from 'node:assert/strict'
import test from 'node:test'
import app from '../app.js'

test('GET /api/health reports API availability', async t => {
  const previous = process.env.RENDER_GIT_COMMIT
  process.env.RENDER_GIT_COMMIT = 'ab'.repeat(20)
  t.after(() => {
    if (previous === undefined) delete process.env.RENDER_GIT_COMMIT
    else process.env.RENDER_GIT_COMMIT = previous
  })
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  const response = await fetch(`http://127.0.0.1:${server.address().port}/api/health`)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-rescuesync-revision'), 'ab'.repeat(6))
  assert.deepEqual(await response.json(), { status: 'ok' })
})
