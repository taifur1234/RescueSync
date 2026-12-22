import {imageBuffer} from './extras.controller.js'
import {closures} from '../services/closures.js'
import {initialPriority} from '../../frontend/src/components/dispatchPriority.js'
import { notify } from '../services/live.js'
import { latest, requesterPoint } from './location.controller.js'
import Rescue, { stages } from '../models/rescue.model.js'

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i
export function parseRequest(body = {}) {
  const { id, kind, latitude, longitude, address = '', phone = '', details = '', people } = body || {}
  if (typeof id !== 'string' || !uuid.test(id) || !Rescue.schema.path('kind').enumValues.includes(kind)) return null
  if (![address, phone, details].every(x => typeof x === 'string') ||
      address.length > 240 || details.length > 1000 || phone.length > 24) return null
  const gps = latitude !== undefined || longitude !== undefined
  if (gps && !(Number.isFinite(latitude) && Math.abs(latitude) <= 90 &&
      Number.isFinite(longitude) && Math.abs(longitude) <= 180)) return null
  if (!gps && !address.trim()) return null
  if (phone && (!/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g,'')))) return null
  if (kind !== 'sos' && !details.trim()) return null
  if (people !== undefined && (!Number.isInteger(people) || people < 1 || people > 9999)) return null
  const autoRequested = body.autoRequested === true && gps && kind !== 'sos'
  return { _id: id, kind, latitude, longitude, address: address.trim(), details: details.trim(), phone, people,
    ...(autoRequested ? {autoRequested} : {}) }
}

export async function createRequest(req, res) {
  const fields = parseRequest(req.body)
  if (!fields) return res.sendStatus(400)
  try {
    const image=req.body.image?await imageBuffer(req.body.image):undefined
    if(req.body.image&&!image)return res.sendStatus(400)
    const automatic=(fields.kind==='sos' || !!fields.autoRequested) && !!req.app?.get('dispatch')
    const request = await Rescue.create({ ...fields,automatic,demoRun:!!req.user.demoPoint,image,hasImage:!!image, priority:initialPriority(fields), owner: req.user.id, history: [{ status:'submitted', at:new Date() }] })
    if(automatic)req.app.get('dispatch')(request)
    notify(req,'submitted',[req.user.id],fields._id)
    const {image:omitted,...safe}=request.toObject()
    res.status(201).json({request:safe})
  } catch (error) {
    if (error.code !== 11000) throw error
    const request = await Rescue.findOne({ _id:fields._id, owner:req.user.id })
    if (!request || !!request.autoRequested !== !!fields.autoRequested ||
      Object.entries(fields).some(([key,value]) => request[key] !== value)) return res.sendStatus(409)
    request.changes = request.activeVolunteer = request.assignmentId = request.completedBy = undefined
    res.json({ request })
  }
}

export async function listRequests(req, res) {
  const filter = req.user.role === 'admin' ? {} : { owner:req.user.id }
  const requests = await Rescue.find(filter, req.user.role === 'admin' ? '+dispatchDecision' : {changes:0,dispatchDecision:0}).sort({ createdAt:-1 }).lean()

  if(Array.isArray(requests))for(const row of requests){
    row.requesterPoint=requesterPoint(row)
    if(!['cancelled','resolved'].includes(row.status))row.closures=closures(req.app).zones
  }
  if (req.user.role!=='admin' && Array.isArray(requests)) {
    for (const row of requests) {
      if (row.assignmentId && ['accepted','enRoute','arrived'].includes(row.status)) {
        row.chatId=row.assignmentId
        row.point=latest(row.activeVolunteer,row.assignmentId)
      }
      row.canRate=!!(row.completedBy && row.confirmedAt)
      delete row.completedBy
      delete row.assignmentId
      delete row.activeVolunteer
    }
  }
  return res.json({ requests })
}

export async function changeStatus(req, res) {
  const status = req.body?.status
  const index = stages.indexOf(status)
  if (!uuid.test(req.params.id) || status==='resolved' || index < 1) return res.sendStatus(400)
  const filter = { _id:req.params.id, status:stages[index-1] }
  if (req.user.role !== 'admin') {
    if (status !== 'cancelled') return res.sendStatus(403)
    filter.owner = req.user.id
  }
  if (status === 'cancelled') filter.status = 'submitted'
  if (status!=='cancelled') filter.activeVolunteer = { $exists:false }
  const prior=status==='cancelled' && req.app?.get('live') ? await Rescue.findOne(filter).select('activeVolunteer assignmentId') : null
  if (prior) filter.assignmentId=prior.assignmentId||null
  const cleanup = status==='cancelled' ? { $unset:{activeVolunteer:1,assignmentId:1,assignedAt:1,responder:1,dispatchEstimate:1,dispatchDecision:1} } : {}
  const request = await Rescue.findOneAndUpdate(filter, {
    ...cleanup,
    $set:{ status }, $push:{ history:{ status, at:new Date() }, changes:{actor:req.user.id,action:status,at:new Date()} },
  }, { new:true, runValidators:true })
  if (!request) return res.sendStatus(409)
  notify(req,status,[request.owner,prior?.activeVolunteer],request.id)
  if (req.user.role !== 'admin') request.changes = request.activeVolunteer = request.assignmentId = request.completedBy = undefined
  return res.json({ request })
}






