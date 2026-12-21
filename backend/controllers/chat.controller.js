import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import { notify } from '../services/live.js'

export async function inbox(req,res) {
  const account=await User.findById(req.user.id).select('+notices')
  const cases=req.user.role==='admin'?[]:await Rescue.find({
    $or:[{owner:req.user.id},...(req.user.role==='volunteer'?[{activeVolunteer:req.user.id}]:[])],
    status:{$in:['accepted','enRoute','arrived']},assignmentId:{$exists:true},
  }).select('assignmentId')
  res.json({notices:account.notices.slice().reverse(),threads:cases.map(r=>({id:r.id,assignment:r.assignmentId}))})
}

export async function markRead(req,res) {
  const ids=req.body?.ids
  if (!Array.isArray(ids)||ids.length>60||!ids.every(id=>typeof id==='string'&&/^[a-f0-9]{24}$/.test(id))) return res.sendStatus(400)
  await User.updateOne({_id:req.user.id},{$set:{'notices.$[item].read':true}},{arrayFilters:[{'item._id':{$in:ids}}]})
  req.app.get('live')?.refresh([req.user.id],'inbox')
  res.sendStatus(204)
}

export function chatFilter(req) {
  const {id,assignment}=req.params
  const participants=[{owner:req.user.id}]
  if (req.user.role==='volunteer' && req.user.application?.status==='approved') participants.push({activeVolunteer:req.user.id})
  return {_id:id,assignmentId:assignment,activeVolunteer:{$exists:true},status:{$in:['accepted','enRoute','arrived']},$or:participants}
}

export async function chat(req,res) {
  const filter=chatFilter(req)
  const sending=req.method==='POST'
  let row
  if (sending) {
    const {text,key}=req.body||{}
    if (typeof text!=='string'||!text.trim()||text.length>1000||typeof key!=='string'||!/^[a-f0-9-]{32,36}$/i.test(key)) return res.sendStatus(400)
    const message={sender:req.user.id,text:text.trim(),key,at:new Date()}
    row=await Rescue.findOneAndUpdate({...filter,'messages.key':{$ne:key}},
      {$push:{messages:{$each:[message],$slice:-150}}},{new:true,timestamps:false}).select('owner activeVolunteer +messages')
    if (row) notify(req,'message',[row.owner,row.activeVolunteer],row.id,false)
  }
  if (!row) row=await Rescue.findOne(filter).select('owner activeVolunteer +messages')
  if (!row) return res.sendStatus(404)
  res.json({messages:row.messages.map(m=>({key:m.key,text:m.text,at:m.at,mine:m.sender===req.user.id}))})
}

