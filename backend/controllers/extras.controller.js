import mongoose from 'mongoose'
import sharp from 'sharp'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'
import {notify} from '../services/live.js'

export const Contact=mongoose.model('Contact',new mongoose.Schema({
  name:String,email:String,topic:String,message:String,closed:{type:Boolean,default:false},handledBy:String,
},{timestamps:true,collection:'contactMessages',bufferCommands:false}))

export async function imageBuffer(input,size=1800) {
  if(typeof input!=='string'||!/^data:image\/(jpeg|png|webp);base64,/.test(input))return null
  const bytes=Buffer.from(input.slice(input.indexOf(',')+1),'base64')
  if(!bytes.length||bytes.length>5*1024*1024)return null
  try {
    const image=sharp(bytes,{limitInputPixels:25000000,failOn:'error'})
    const info=await image.metadata()
    if(!['jpeg','png','webp'].includes(info.format)||info.pages>1)return null
    return await image.rotate().resize(size,size,{fit:'inside',withoutEnlargement:true}).webp({quality:85}).toBuffer()
  } catch {return null}
}

export async function avatar(req,res) {
  const photo=req.body?.image===null?null:await imageBuffer(req.body?.image,480)
  if(req.body?.image!==null&&!photo)return res.sendStatus(400)
  await User.updateOne({_id:req.user.id},photo?{$set:{photo}}:{$unset:{photo:1}})
  return res.sendStatus(204)
}

export async function media(req,res){
  const {type,id}=req.params
  let bytes
  if(type==='avatar' && id===req.user.id) {
    bytes=(await User.findById(id).select('photo'))?.photo
    if(!bytes)return res.sendStatus(204)
  }
  if(type==='proof'&&req.user.role==='admin'&&/^[a-f0-9]{24}$/.test(id)){
    bytes=(await User.findOne({_id:id,'application.id':req.query.application,'application.status':'pending'}).select('proof'))?.proof
  }
  if(type==='incident'){
    const filter={_id:id}
    if(req.user.role!=='admin')filter.$or=[{owner:req.user.id},...(req.user.role==='volunteer'?[{activeVolunteer:req.user.id,status:{$in:['accepted','enRoute','arrived','awaiting']}}]:[])]
    bytes=(await Rescue.findOne(filter).select('image'))?.image
  }
  if(!bytes)return res.sendStatus(404)
  res.type('image/webp').send(bytes)
}

export async function contact(req,res){
  const {name,email,topic,message}=req.body||{}
  if(typeof name!=='string'||!name.trim()||name.length>80||typeof email!=='string'||email.length>254||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||typeof message!=='string'||!message.trim()||message.length>1000||
    !['0','1','2','3'].includes(topic))return res.sendStatus(400)
  await Contact.create({name:name.trim(),email:email.toLowerCase(),topic,message:message.trim()})
  req.app.get('live')?.refresh(['admins'],'contacts')
  return res.sendStatus(201)
}

export async function inbox(req,res){
  res.json({items:await Contact.find().sort({closed:1,createdAt:-1}).lean()})
}
export async function handle(req,res){
  const {closed}=req.body||{}
  if(typeof closed!=='boolean'||!/^[a-f0-9]{24}$/.test(req.params.id))return res.sendStatus(400)
  const result=await Contact.updateOne({_id:req.params.id},{$set:{closed,handledBy:req.user.id}})
  if(!result.matchedCount)return res.sendStatus(404)
  req.app.get('live')?.refresh(['admins'],'contacts')
  return res.sendStatus(204)
}

export async function confirm(req,res){
  const confirmed=req.body?.confirmed
  if(typeof confirmed!=='boolean')return res.sendStatus(400)
  const status=confirmed?'resolved':'arrived'
  const at=new Date()
  const update={$set:{status},$push:{history:{status,at},changes:{actor:req.user.id,action:confirmed?'resolved':'reopened',at}}}
  if(confirmed){
    update.$set.confirmedAt=at
    update.$unset={messages:1,activeVolunteer:1,assignmentId:1}
  }
  const filter={_id:req.params.id,owner:req.user.id,status:'awaiting'}
  const current=await Rescue.findOne(filter).select('activeVolunteer updatedAt')
  if(!current)return res.sendStatus(409)
  if(confirmed&&current.activeVolunteer)update.$set.completedBy=current.activeVolunteer
  const result=await Rescue.updateOne({...filter,updatedAt:current.updatedAt},update)
  if(!result.modifiedCount)return res.sendStatus(409)
  notify(req,confirmed?'resolved':'reopened',[req.user.id,current.activeVolunteer],req.params.id)
  return res.sendStatus(204)
}

export async function feedback(req,res){
  const {rating,comment=''}=req.body||{}
  if(!Number.isInteger(rating)||rating<1||rating>5||typeof comment!=='string'||comment.length>500)return res.sendStatus(400)
  const row=await Rescue.findOneAndUpdate({_id:req.params.id,owner:req.user.id,status:'resolved',confirmedAt:{$exists:true},
    completedBy:{$exists:true},'feedback.rating':{$exists:false}},{$set:{feedback:{rating,comment:comment.trim(),at:new Date()}}})
  if(!row)return res.sendStatus(409)
  notify(req,'rated',[row.completedBy],row.id)
  return res.sendStatus(201)
}

