import assert from 'node:assert/strict'
import test from 'node:test'
import { errorHandler } from '../middlewares/error.middleware.js'

test('connection failures return 503 without disclosing database details', t => {
  t.mock.method(console, 'error', () => {})
  for (const name of ['MongoNetworkError', 'MongoNetworkTimeoutError', 'MongoServerSelectionError', 'MongooseServerSelectionError', 'TypeError']) {
    const res = {
      status(code) { this.statusCode = code; return this },
      json(data) { this.body = data }
    }
    errorHandler({ name, message: 'private database host' }, {}, res)
    assert.equal(res.statusCode, name === 'TypeError' ? 500 : 503)
    assert.doesNotMatch(res.body.error, /private database host/)
  }
})
