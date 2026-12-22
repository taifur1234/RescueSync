import { notify, notifyCase } from '../services/live.js'
import {closures} from '../services/closures.js'
import { forget, requesterPoint } from './location.controller.js'
import { randomUUID } from 'node:crypto'
import User from '../models/user.model.js'
import Rescue, { stages } from '../models/rescue.model.js'

const verified = { role:'volunteer', suspended:{$ne:true}, 'application.status':'approved' }
const release = { messages:1, activeVolunteer:1, assignedAt:1, assignmentId:1, responder:1, dispatchEstimate:1,dispatchDecision:1 }
const event = (req,action)=>({actor:req.user.id,action,at:new Date()})

export async function availability(req,res) {
  const available=req.body?.available
  if (typeof available!=='boolean') return res.sendStatus(400)
  const result=await User.updateOne({_id:req.user.id,...verified},{$set:{available}})
  if (!available) forget(req.user.id)
  if (!result.matchedCount) return res.sendStatus(403)
  req.app?.get('live')?.refresh(['admins'],'rescue')
  res.sendStatus(204)
}

export async function tasks(req,res) {
  const id=req.user.id
  const person=await User.findOne({_id:id,...verified}).select('available')
  if (!person) return res.sendStatus(403)
  const rows=await Rescue.find({$or:[{activeVolunteer:id},{completedBy:id}]})
    .select('feedback hasImage kind address latitude longitude people phone details priority status history assignedAt assignmentId updatedAt offerUntil dispatchEstimate')
    .sort({updatedAt:-1}).lean()
  for (const row of rows) {
    if(row.status!=='resolved')row.closures=closures(req.app).zones
    if (row.status==='submitted') delete row.phone
    const live=requesterPoint(row)
    if(live)row.requesterPoint=live
    if (row.status==='resolved') {
      for (const key of ['address','phone','details','latitude','longitude']) delete row[key]
    }
  }
  res.json({available:!!person.available,tasks:rows})
}

export async function assign(req,res) {
  const { volunteerId, assignmentId }=req.body||{}
  const filter={_id:req.params.id}
  if (volunteerId===null) {
    if (typeof assignmentId!=='string'||!assignmentId) return res.sendStatus(400)
    const previous=await Rescue.findOneAndUpdate({...filter,assignmentId,status:{$in:stages.slice(0,5)}},{
      $unset:{...release,offerUntil:1},$set:{status:'submitted',automatic:false,escalated:false},
      $push:{changes:event(req,'withdrawn'),history:{status:'submitted',at:new Date()}},
    })
    if (previous) notify(req,'withdrawn',[previous.owner,previous.activeVolunteer],previous.id)
    return res.sendStatus(previous?204:409)
  }
  if (typeof volunteerId!=='string'||!/^[a-f0-9]{24}$/.test(volunteerId)) return res.sendStatus(400)
  const volunteer=await User.findOne({_id:volunteerId,...verified,available:true}).select('fullName')
  if (!volunteer) return res.sendStatus(409)
  try {
    const result=await Rescue.updateOne({...filter,status:'submitted',activeVolunteer:{$exists:false},owner:{$ne:volunteerId}},{
      $set:{activeVolunteer:volunteerId,responder:volunteer.fullName,assignedAt:new Date(),assignmentId:randomUUID(),escalated:false},
      $unset:{offerUntil:1,dispatchEstimate:1,dispatchDecision:1},
      $push:{changes:event(req,'assigned')},
    })
    if (result.modifiedCount) void notifyCase(req,'assigned',[volunteerId])
    res.sendStatus(result.modifiedCount?204:409)
  } catch (err) {
    if (err.code!==11000) throw err
    res.sendStatus(409)
  }
}

export async function progress(req,res) {
  const {action,assignmentId}=req.body||{}
  if (!['declined','accepted','enRoute','arrived','awaiting'].includes(action) ||
      typeof assignmentId!=='string'||!assignmentId) return res.sendStatus(400)
  if (req.user.application?.status!=='approved') return res.sendStatus(403)
  const decline=action==='declined'
  const filter={_id:req.params.id,assignmentId,activeVolunteer:req.user.id,
    status:decline?'submitted':stages[stages.indexOf(action)-1]}
  const update={$push:{changes:event(req,action)}}
  if (decline) {
    update.$unset={...release,offerUntil:1}
    update.$addToSet={tried:req.user.id}
  }
  else {
    update.$set={status:action}
    if(action==='accepted'){
      update.$unset={offerUntil:1}
      if(req.app?.get('dispatch'))filter.$or=[{offerUntil:{$exists:false}},{offerUntil:{$gt:new Date()}}]
    }
    update.$push.history={status:action,at:new Date()}

  }
  const result=await Rescue.updateOne(filter,update)
  if (result.modifiedCount) void notifyCase(req,action,[req.user.id])
  if(result.modifiedCount && decline)req.app?.get('dispatch')?.()
  if (result.modifiedCount && ['awaiting','declined','accepted'].includes(action)) forget(req.user.id)
  res.sendStatus(result.modifiedCount?204:409)
}



