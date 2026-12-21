import { analyze } from '../controllers/analysis.controller.js'
import { conditions } from '../controllers/conditions.controller.js'
import {listings,create as postListing,change as updateListing} from '../controllers/community.controller.js'
import {assistant} from '../controllers/assistant.controller.js'
import {circle,invite,connection,checkin,reports,picture,fileReport,sighting,moderate} from '../controllers/family.controller.js'
import {avatar,media,contact,inbox as contacts,handle,confirm,feedback} from '../controllers/extras.controller.js'
import {changePassword} from '../controllers/auth.controller.js'
import { relief,publish,withdraw,saveShelter } from '../controllers/relief.controller.js'
import { chat, inbox, markRead } from '../controllers/chat.controller.js'
import { location, shareRequester } from '../controllers/location.controller.js'
import { availability, tasks, assign, progress } from '../controllers/tasks.controller.js'
import {matchRoutes} from '../services/dispatch.js'
import {getClosures,setClosures} from '../services/closures.js'
import { apply, directory, manage, prioritize } from '../controllers/admin.controller.js'
import { createRequest, listRequests, changeStatus } from '../controllers/rescue.controller.js'
import { Router, raw } from 'express'
import { transcribe } from '../controllers/voice.controller.js'
import cookieParser from 'cookie-parser'
import { rateLimit } from 'express-rate-limit'
import { login, signup, loadSession, me, logout, updateProfile } from '../controllers/auth.controller.js'
import { requireRole } from '../middlewares/role.middleware.js'
import { roles } from '../models/user.model.js'

const router = Router()
const limit = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, skipSuccessfulRequests: true,
  // Database outages should not use up a user's authentication attempts.
  requestWasSuccessful: (_req, res) => res.statusCode < 400 || res.statusCode === 503,
  message: { error: 'Too many attempts' },
})
router.use(cookieParser())
router.post('/transcribe', loadSession, requireRole('citizen','volunteer'),
  rateLimit({windowMs:60000,limit:6,keyGenerator:req=>req.user.id}),
  raw({type:['audio/webm','audio/ogg','audio/mp4'],limit:'2mb',inflate:false}), transcribe)
router.use((req, res, next) => {
  res.set('Cache-Control', 'no-store')
  if (req.method === 'POST' && !req.is('application/json')) return res.sendStatus(415)
  next()
})
router.post('/signup', limit, signup)
router.post('/login', limit, login)
router.get('/me', loadSession, me)
router.post('/profile', loadSession, requireRole('citizen','volunteer'), updateProfile)
for (const role of roles) {
  router.get('/dashboard/' + role, loadSession, requireRole(role), me)
}
router.post('/logout', logout)
const account = (req, res, next) => req.params.account === req.user.id ? next() : res.sendStatus(403)
const readers = requireRole('citizen', 'volunteer', 'admin')
router.post('/socket-ticket',loadSession,readers,(req,res)=>{
  const issue=req.app.get('issueSocketTicket')
  if(!issue)return res.sendStatus(503)
  res.json({ticket:issue(req)})
})
const familyLimit=rateLimit({windowMs:60000,limit:16,keyGenerator:req=>req.user.id})
router.get('/community',loadSession,readers,listings)
router.post('/community',loadSession,readers,familyLimit,postListing)
router.post('/community/:id',loadSession,readers,familyLimit,updateListing)
router.post('/assistant',loadSession,readers,familyLimit,assistant)
router.get('/family',loadSession,readers,circle)
router.post('/family/invite',loadSession,readers,familyLimit,invite)
router.post('/family/checkin',loadSession,readers,familyLimit,checkin)
router.post('/family/links/:link',loadSession,readers,connection)
router.get('/missing',loadSession,readers,reports)
router.get('/media/missing/:id',loadSession,readers,picture)
router.post('/missing',loadSession,readers,familyLimit,fileReport)
router.post('/missing/:id/sightings',loadSession,readers,familyLimit,sighting)
router.post('/missing/:id/review',loadSession,readers,moderate)
router.get('/conditions/:feed',loadSession,readers,rateLimit({windowMs:60000,limit:40,keyGenerator:req=>req.user.id}),conditions)
router.post('/analyze', loadSession, readers, rateLimit({windowMs:60000,limit:12,keyGenerator:req=>req.user.id}), analyze)
router.get('/requests/:account', loadSession, readers, account, listRequests)
router.post('/requests/:account', loadSession, requireRole('citizen','volunteer'), account, createRequest)
router.post('/requests/:account/:id/location',loadSession,requireRole('citizen','volunteer'),account,shareRequester)
router.post('/requests/:account/:id/status', loadSession, readers, account, changeStatus)
const admin = requireRole('admin')
router.post('/apply/:account', loadSession, requireRole('citizen'), account, apply)
router.get('/admin/users', loadSession, admin, directory)
router.post('/admin/users/:id', loadSession, admin, manage)
router.post('/admin/priority/:id', loadSession, admin, prioritize)
const volunteer = requireRole('volunteer')
router.get('/tasks/:account', loadSession, volunteer, account, tasks)
router.post('/tasks/:account/availability', loadSession, volunteer, account, availability)
router.post('/tasks/:account/location', loadSession, volunteer, account, location)
router.post('/tasks/:account/:id', loadSession, volunteer, account, progress)
router.post('/admin/assign/:id', loadSession, admin, assign)
router.get('/admin/matches/:id', loadSession, admin, matchRoutes)
router.get('/admin/closures',loadSession,admin,getClosures)
router.post('/admin/closures',loadSession,admin,setClosures)
router.get('/inbox/:account',loadSession,readers,account,inbox)
router.post('/inbox/:account',loadSession,readers,account,markRead)
const chatPath='/chat/:account/:id/:assignment'
const participants=requireRole('citizen','volunteer')
router.get(chatPath,loadSession,participants,account,chat)
router.post(chatPath,loadSession,participants,account,rateLimit({windowMs:60000,limit:60,keyGenerator:req=>req.user.id}),chat)
router.get('/relief',loadSession,readers,relief)
router.post('/admin/alerts',loadSession,admin,publish)
router.post('/admin/alerts/:id/withdraw',loadSession,admin,withdraw)
router.post('/admin/shelters',loadSession,admin,saveShelter)
router.post('/admin/shelters/:id',loadSession,admin,saveShelter)
router.post('/admin/shelters/:id/stock',loadSession,admin,saveShelter)
router.post('/password/:account',loadSession,readers,account,limit,changePassword)
router.post('/avatar/:account',loadSession,readers,account,avatar)
router.get('/media/:type/:id',loadSession,readers,media)
router.post('/contact',rateLimit({windowMs:600000,limit:10}),contact)
router.get('/admin/contacts',loadSession,admin,contacts)
router.post('/admin/contacts/:id',loadSession,admin,handle)
router.post('/requests/:account/:id/confirm',loadSession,participants,account,confirm)
router.post('/requests/:account/:id/feedback',loadSession,participants,account,feedback)
export default router







