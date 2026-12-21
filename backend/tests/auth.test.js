import assert from 'node:assert/strict'
import { once } from 'node:events'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import mongoose from 'mongoose'
import app from '../app.js'
import { connectDB } from '../config/db.js'
import User from '../models/user.model.js'

async function start(t) {
  const server = app.listen(0, '127.0.0.1')
  t.after(() => server.close())
  await once(server, 'listening')
  return (route, body, cookie = '') => fetch(`http://127.0.0.1:${server.address().port}/api/auth/${route}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify(body),
  })
}

test('rejects invalid signups and returns anonymous state without a cookie', async t => {
  const request = await start(t)
  assert.equal((await request('signup', { fullName: 'Test', email: 'a@example.com', password: 'short' })).status, 400)
  const account = { fullName: 'Test', email: 'a@example.com', password: 'sample' }
  assert.equal((await request('signup', account)).status, 503)
  assert.equal((await request('login', account)).status, 503)
  // An outage must not lock users out when the database recovers.
  for (let attempt = 0; attempt < 20; attempt++) {
    assert.equal((await request('signup', account)).status, 503)
  }
  assert.equal((await request('signup', { ...account, password: 'short' })).status, 400)
  assert.deepEqual(await (await request('me')).json(), { user: null })
  assert.equal((await request('dashboard/admin')).status, 401)
})

test('signup, session, logout and login with isolated MongoDB', {
  skip: !process.env.TEST_MONGO_PORT && process.env.TEST_ATLAS!=='1',
}, async t => {
  if(process.env.TEST_ATLAS!=='1'){
    const port = Number(process.env.TEST_MONGO_PORT)
    assert.ok(Number.isInteger(port) && port > 0 && port < 65536)
    process.env.MONGODB_URI = 'mongodb://127.0.0.1:' + port
  }
  const dbName='rs_auth_'+randomUUID().slice(0,24)
  const connect=mongoose.connect.bind(mongoose)
  t.mock.method(mongoose,'connect',(uri,opts)=>connect(uri,{...opts,dbName}))
  t.after(async () => {
    try{
      if(mongoose.connection.name===dbName){
        for(const collection of await mongoose.connection.db.collections())await collection.drop()
      }
    }finally{await mongoose.disconnect()}
  })
  await connectDB()
  assert.equal(mongoose.connection.name,dbName)
  const email = randomUUID() + '@example.com'
  const password = randomUUID().slice(0, 6)
  const request = await start(t)
  const data = { email, password, fullName: 'Test User' }
  const res = await request('signup', { ...data, role: 'admin' })
  assert.equal(res.status, 201)
  assert.match(res.headers.get('set-cookie'), /HttpOnly/)
  const cookie = res.headers.get('set-cookie').split(';')[0]
  const account = await res.json()
  assert.deepEqual(Object.keys(account.user).sort(), ['email', 'fullName', 'id', 'role'])
  assert.equal(account.user.role, 'citizen')
  assert.equal((await request('dashboard/admin', undefined, cookie)).status, 403)
  assert.equal((await request('dashboard/citizen', undefined, cookie)).status, 200)
  const saved = await User.collection.findOne({ email })
  assert.ok(saved.passwordHash.startsWith('scrypt-v1:'))
  assert.ok(!JSON.stringify(saved).includes(password))
  assert.equal((await request('signup', { ...data, email: email.toUpperCase() })).status, 409)
  assert.deepEqual(await (await request('me', undefined, cookie)).json(), account)
  assert.equal((await request('logout', {}, cookie)).status, 204)
  assert.deepEqual(await (await request('me', undefined, cookie)).json(), { user: null })
  assert.equal((await request('login', { email, password: 'incorrect' })).status, 401)
  assert.equal((await request('login', { email, password })).status, 200)
  assert.ok((await User.findOne({ email })).lastLoginAt > saved.lastLoginAt)
  assert.equal(await User.countDocuments({ email }), 1)
})
