import { forget } from './location.controller.js'
import { databaseReady } from '../config/db.js'
import { createHash, randomBytes } from 'node:crypto'
import User from '../models/user.model.js'
import { hashPassword, verifyPassword } from '../services/password.js'

const cookie = 'rescuesync_session'
const ttl = 7 * 24 * 60 * 60 * 1000
const options = { httpOnly: true, sameSite: 'lax', path: '/api', secure: process.env.NODE_ENV === 'production' }
const digest = value => createHash('sha256').update(value).digest('hex')
const profile = ({ id, fullName, email, role, phone, city, contactName, contactPhone, application, demoPoint }) =>
  ({ id, fullName, email, role, phone, city, contactName, contactPhone, application,
    ...(demoPoint ? {demoAccount:true} : {}),
    ...(role==='citizen' && demoPoint ? {demoPoint} : {}) })

export function profileFields(body) {
  const fields = {}
  for (const [key, max] of Object.entries({ fullName: 100, phone: 24, city: 80, contactName: 100, contactPhone: 24 })) {
    const value = body?.[key]
    if (typeof value !== 'string' || value.trim().length > max) return null
    fields[key] = value.trim()
  }
  const valid = phone => !phone || (/^\+?[\d ()-]+$/.test(phone) && /^\d{7,15}$/.test(phone.replace(/\D/g, '')))
  if (!fields.fullName || !valid(fields.phone) || !valid(fields.contactPhone) ||
      Boolean(fields.contactName) !== Boolean(fields.contactPhone)) return null
  return fields
}

export async function updateProfile(req, res) {
  if (req.body?.accountId !== req.user.id) return res.sendStatus(403)
  const fields = profileFields(req.body)
  if (!fields) return res.status(400).json({ error: 'Invalid profile details' })
  const user = await User.findOneAndUpdate(
    { ...currentSession(req), role: { $in: ['citizen', 'volunteer', null] } },
    { $set: fields }, { new: true, runValidators: true }).select('+demoPoint')
  if (!user) return res.sendStatus(401)
  res.json({ user: profile(user) })
}

function unavailable(res) {
  return res.status(503).json({ error: 'Account service temporarily unavailable' })
}

function currentSession(req) {
  const token = req.cookies[cookie]
  if (typeof token !== 'string' || !/^[a-f0-9]{24}\.[a-f0-9]{64}$/.test(token)) return null
  return { _id: token.slice(0, 24), sessionHash: digest(token), sessionExpiresAt: { $gt: new Date() } }
}

async function signIn(user, res, status) {
  const token = user.id + '.' + randomBytes(32).toString('hex')
  user.sessionHash = digest(token)
  user.lastLoginAt = new Date()
  user.sessionExpiresAt = new Date(Date.now() + ttl)
  await user.save()
  res.cookie(cookie, token, { ...options, maxAge: ttl })
  res.status(status).json({ user: profile(user) })
}

function credentials(req) {
  const { email, password } = req.body || {}
  if (typeof email !== 'string' || typeof password !== 'string') return null
  const normalized = email.trim().toLowerCase()
  if (normalized.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return null
  if (!password || password.length > 128) return null
  return { email: normalized, password }
}

export async function signup(req, res) {
  const input = credentials(req)
  const name = req.body?.fullName
  if (!input || input.password.length < 6 || !input.password.trim() ||
      typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    return res.status(400).json({ error: 'Invalid signup details' })
  }
  if (!databaseReady()) return unavailable(res)
  const user = new User({
    fullName: name.trim(), email: input.email, passwordHash: await hashPassword(input.password),
  })
  try {
    await signIn(user, res, 201)
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'Email already registered' })
    throw error
  }
}

export async function login(req, res) {
  const input = credentials(req)
  if (!input) return res.status(400).json({ error: 'Invalid login details' })
  if (!databaseReady()) return unavailable(res)
  const user = await User.findOne({ email: input.email }).select('+passwordHash +demoPoint')
  if (!await verifyPassword(input.password, user?.passwordHash)) {
    return res.status(401).json({ error: 'Invalid email or password' })
  }
  if (user.suspended) return res.status(403).json({ error:'Account suspended' })
  req.app.get('live')?.disconnect(user.id)
  await signIn(user, res, 200)
}

export async function loadSession(req, res, next) {
  const session = currentSession(req)
  if (session && !databaseReady()) return unavailable(res)
  const user = session && await User.findOne(session).select('+demoPoint')
  req.user = user && !user.suspended ? profile(user) : null
  next()
}

export function me(req, res) {
  res.json({ user: req.user })
}

export async function logout(req, res) {
  const session = currentSession(req)
  if (session && !databaseReady()) return unavailable(res)
  const revoked = session && await User.updateOne(session, { $unset: { sessionHash: 1, sessionExpiresAt: 1 } })
  if (revoked?.modifiedCount) {
    forget(session._id)
    req.app.get('live')?.disconnect(session._id)
  }
  res.clearCookie(cookie, options).sendStatus(204)
}







export async function changePassword(req,res) {
  const {current,password}=req.body||{}
  if(typeof current!=='string'||!current||current.length>128||typeof password!=='string'||password.length<6||
     password.length>128||!password.trim()||current===password)return res.sendStatus(400)
  const session=currentSession(req)
  const user=await User.findOne(session).select('+passwordHash')
  if(!user||!await verifyPassword(current,user.passwordHash))return res.sendStatus(403)
  const result=await User.updateOne({...session,passwordHash:user.passwordHash},
    {$set:{passwordHash:await hashPassword(password)},$unset:{sessionHash:1,sessionExpiresAt:1}})
  if(!result.modifiedCount)return res.sendStatus(409)
  forget(req.user.id)
  res.clearCookie(cookie,options).sendStatus(204)
  req.app.get('live')?.disconnect(req.user.id)
}
