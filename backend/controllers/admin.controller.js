import {imageBuffer} from './extras.controller.js'
import { notify, notifyCase } from '../services/live.js'
import { latest, forget } from './location.controller.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import { randomUUID } from 'node:crypto'

const valid = (value, max) => typeof value === 'string' && value.trim() && value.length <= max
export async function apply(req,res) {
  const { city, phone, skills, availability } = req.body || {}
  if (!valid(city,80) || !valid(skills,600) || !valid(availability,120) ||
      !valid(phone,24) || !/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g,''))) return res.sendStatus(400)
  const proof=await imageBuffer(req.body.proof)
  if (!proof) return res.sendStatus(400)
  const application = { hasProof:true,id:randomUUID(), city:city.trim(), phone:phone.trim(), skills:skills.trim(),
    availability:availability.trim(), status:'pending', submittedAt:new Date() }
  const updated = await User.findOneAndUpdate({
    _id:req.user.id, role:{$in:['citizen',null]}, suspended:{$ne:true},
    'application.status':{$in:[null,'rejected','revoked']},
  }, {$set:{application,proof}}, {new:true})
  if (!updated) return res.sendStatus(409)
  notify(req,'applied',[])
  res.status(201).json({application:updated.application})
}

export async function directory(req,res) {
  const users = await User.find().select('fullName email role city available suspended application events createdAt demoPoint').sort({createdAt:-1}).lean()
  res.json({users:users.map(({demoPoint,...u})=>({
    ...u,
    point:u.role==='volunteer' && !u.suspended && u.application?.status==='approved'
      ? latest(String(u._id)) ?? (u.available && demoPoint ? {...demoPoint,demo:true} : undefined)
      : undefined,
  }))})
}

export async function manage(req,res) {
  const { action, note, applicationId } = req.body || {}
  const { id } = req.params
  if (!/^[a-f0-9]{24}$/.test(id) || id===req.user.id || !valid(note,300)) return res.sendStatus(400)
  const filter = { _id:id, role:{$in:['citizen','volunteer',null]} }
  const event = { action, note:note.trim(), actor:req.user.id, at:new Date() }
  const update = { $push:{ events:event }, $set:{} }
  if (action==='suspend' || action==='restore') {
    filter.suspended = action==='restore' ? true : {$ne:true}
    update.$set.suspended = action==='suspend'
    update.$unset = {sessionHash:1,sessionExpiresAt:1}
  } else {
    if (action==='approve' && req.body.verified!==true) return res.sendStatus(400)
    if (!['approve','reject','revoke'].includes(action) || !valid(applicationId,40)) return res.sendStatus(400)
    filter.role = action==='revoke' ? 'volunteer' : {$in:['citizen',null]}
    filter.suspended = {$ne:true}
    filter['application.id'] = applicationId
    filter['application.status'] = action==='revoke' ? 'approved' : 'pending'
    if(action==='approve')filter.proof={$exists:true}
    update.$unset={proof:1}
    update.$set = {
      'application.hasProof':false,
      role:action==='approve'?'volunteer':'citizen',
      'application.status':{approve:'approved',reject:'rejected',revoke:'revoked'}[action],
      'application.note':event.note, 'application.reviewedAt':event.at,
    }
  }
  update.$set.available = false
  const result = await User.updateOne(filter,update)
  if (result.modifiedCount) {
    forget(id)
    notify(req,action,[id])
    if (action==='suspend') req.app?.get('live')?.disconnect(id)
  }
  if (!result.modifiedCount) return res.sendStatus(409)
  res.sendStatus(204)
}

export async function prioritize(req,res) {
  const {priority,previous} = req.body || {}
  const levels = ['critical','high','normal','low']
  if (!levels.includes(priority) || !levels.includes(previous)) return res.sendStatus(400)
  const legacy = previous==='critical' ? {kind:'sos'} : {kind:{$ne:'sos'}}
  const result = await Rescue.updateOne({
    _id:req.params.id,status:{$nin:['resolved','cancelled']},
    $or:[{priority:previous},...(['normal','critical'].includes(previous)?[{priority:null,...legacy}]:[])],
  },{$set:{priority},$push:{changes:{actor:req.user.id,action:priority,at:new Date()}}})
  if (!result.modifiedCount) return res.sendStatus(409)
  void notifyCase(req,'priority')
  req.app?.get('dispatch')?.()
  res.sendStatus(204)
}





