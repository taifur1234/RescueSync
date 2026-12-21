import mongoose from 'mongoose'
import {randomUUID} from 'node:crypto'
import User from '../models/user.model.js'
import {notify} from '../services/live.js'
import {imageBuffer} from './extras.controller.js'

const options={timestamps:true,bufferCommands:false}
const status={state:String,at:Date,latitude:Number,longitude:Number}
const Link=mongoose.model('FamilyLink',new mongoose.Schema({
  _id:String,from:String,to:String,accepted:Boolean,sender:status,recipient:status,
},options))
export const Report=mongoose.model('MissingReport',new mongoose.Schema({
  _id:String,owner:String,name:String,age:Number,city:String,area:String,seen:Date,description:String,
  photo:{type:Buffer,select:false},hasPhoto:Boolean,state:String,
  sightings:[{_id:String,author:String,note:String,at:Date,state:String}]
},options))

const clean=(s,max)=>typeof s==='string'&&s.trim().length<=max?s.trim():''
const other=(link,id)=>link.from===id?link.to:link.from
const member=id=>({$or:[{from:id},{to:id}]})
// The read check enforces expiry even during downtime between sweeps.
export async function purgeExpiredLocations(){
  const cutoff=new Date(Date.now()-3600000)
  for(const side of ['sender','recipient']){
    await Link.updateMany({[side+'.at']:{$lte:cutoff},[side+'.latitude']:{$exists:true}},
      {$unset:{[side+'.latitude']:1,[side+'.longitude']:1}},{timestamps:false})
  }
}
function refresh(req,rooms){
  req.app.get('live')?.refresh(rooms,'family')
}
export function visibleStatus(entry){
  if(!entry?.at)return null
  const {state,at,latitude,longitude}=entry
  return {state,at,...(Date.now()-at.getTime()<3600000?{latitude,longitude}:{})}
}

export async function circle(req,res){
  const id=req.user.id
  const links=await Link.find(member(id)).sort({updatedAt:-1}).lean()
  const people=await User.find({_id:{$in:links.map(l=>other(l,id))},suspended:{$ne:true}}).select('fullName email')
  const contacts=new Map(people.map(u=>[u.id,u]))
  res.json(links.map(l=>{
    const outgoing=l.from===id
    const person=contacts.get(other(l,id))
    const name=person?.fullName
    const active=l.accepted&&!!name
    return {id:l._id,name,email:person?.email,outgoing,accepted:l.accepted,
      mine:active?visibleStatus(outgoing?l.sender:l.recipient):null,
      theirs:active?visibleStatus(outgoing?l.recipient:l.sender):null}
  }))
}

export async function invite(req,res){
  const email=clean(req.body?.email,254).toLowerCase()
  if(!email||email===req.user.email)return res.sendStatus(400)
  const person=await User.findOne({email,suspended:{$ne:true}}).select('_id')
  if(!person)return res.sendStatus(404)
  const from=req.user.id,to=person.id
  try{
    await Link.create({_id:[from,to].sort().join('-'),from,to,accepted:false})
  }catch(e){if(e.code===11000)return res.sendStatus(409);throw e}
  notify(req,'familyInvite',[to],null,false)
  refresh(req,[from,to])
  res.sendStatus(201)
}

export async function connection(req,res){
  const id=req.user.id
  const filter={_id:req.params.link,...member(id)}
  let link
  if(req.body?.action==='accept'){
    link=await Link.findOneAndUpdate({...filter,to:id,accepted:false},{accepted:true})
    if(link)notify(req,'familyJoined',[link.from],null,false)
  }else if(req.body?.action==='remove')link=await Link.findOneAndDelete(filter)
  else return res.sendStatus(400)
  if(!link)return res.sendStatus(404)
  refresh(req,[id,other(link,id)])
  res.sendStatus(204)
}

export function parseCheckin(body={}){
  const {state,latitude,longitude}=body||{}
  if(!['safe','help','clear'].includes(state))return null
  const entry={state,at:new Date()}
  if(latitude!==undefined||longitude!==undefined){
    if(state==='clear'||!Number.isFinite(latitude)||Math.abs(latitude)>90||
      !Number.isFinite(longitude)||Math.abs(longitude)>180)return null
    Object.assign(entry,{latitude,longitude})
  }
  return entry
}
export async function checkin(req,res){
  const entry=parseCheckin(req.body)
  if(!entry)return res.sendStatus(400)
  const id=req.user.id
  const links=await Link.find({...member(id),accepted:true}).lean()
  if(!links.length)return res.sendStatus(409)
  const targets=[]
  for(const l of links){
    const field=l.from===id?'sender':'recipient'
    const update=entry.state==='clear'?{$unset:{[field]:1}}:{$set:{[field]:entry}}
    const result=await Link.updateOne({_id:l._id,createdAt:l.createdAt,accepted:true},update)
    if(result.matchedCount)targets.push(other(l,id))
  }
  if(!targets.length)return res.sendStatus(409)
  if(entry.state!=='clear')notify(req,entry.state==='safe'?'familySafe':'familyHelp',targets,null,false)
  refresh(req,[id,...targets])
  res.sendStatus(204)
}

const visible=user=>user.role==='admin'?{}:{$or:[{owner:user.id},{state:'published'}]}
export function present(row,user){
  const {owner,sightings,photo, ...report}=row
  const mine=owner===user.id,admin=user.role==='admin'
  return {...report,mine,sightings:sightings.filter(s=>admin||(mine&&s.state==='released'))
    .map(({_id,note,at,state})=>({_id,note,at,state}))}
}
export async function reports(req,res){
  const list=await Report.find(visible(req.user)).sort({createdAt:-1}).lean()
  res.json(list.map(r=>present(r,req.user)))
}
export async function picture(req,res){
  const row=await Report.findOne({...visible(req.user),_id:req.params.id,hasPhoto:true}).select('+photo')
  if(!row?.photo)return res.sendStatus(404)
  res.type('image/webp').send(row.photo)
}
export function parseReport(body){
  const {name,age,city,area,seen,description,consent}=body||{}
  if(consent!==true||!Number.isInteger(age)||age<0||age>120||typeof seen!=='string'||
    !Number.isFinite(Date.parse(seen))||Date.parse(seen)>Date.now())return null
  const fields={name:clean(name,90),city:clean(city,80),area:clean(area,120),description:clean(description,500)}
  return Object.values(fields).every(Boolean)?{...fields,age,seen:new Date(seen)}:null
}
export async function fileReport(req,res){
  const fields=parseReport(req.body)
  if(!fields)return res.sendStatus(400)
  const photo=req.body.image?await imageBuffer(req.body.image,800):undefined
  if(req.body.image&&!photo)return res.sendStatus(400)
  await Report.create({...fields,_id:randomUUID(),owner:req.user.id,photo,hasPhoto:!!photo,state:'pending'})
  notify(req,'missingReview',[])
  refresh(req,[req.user.id,'admins'])
  res.sendStatus(201)
}
export async function sighting(req,res){
  const note=clean(req.body?.note,500)
  if(!note)return res.sendStatus(400)
  const row=await Report.findOneAndUpdate({_id:req.params.id,state:'published',owner:{$ne:req.user.id}},
    {$push:{sightings:{_id:randomUUID(),author:req.user.id,note,at:new Date(),state:'pending'}}})
  if(!row)return res.sendStatus(404)
  notify(req,'missingReview',[])
  refresh(req,['admins'])
  res.sendStatus(201)
}
export async function moderate(req,res){
  const {action,tip}=req.body||{}
  const admin=req.user.role==='admin'
  const filter={_id:req.params.id}
  let change,kind='missingUpdate'
  if(action==='reunited'||action==='withdraw'){
    if(!admin)filter.owner=req.user.id
    filter.state={$in:['pending','published']}
    change={$set:{state:action==='reunited'?'reunited':'withdrawn',hasPhoto:false,sightings:[]},$unset:{photo:1}}
  }else if(!admin)return res.sendStatus(403)
  else if(action==='publish'||action==='reject'){
    filter.state='pending'
    change=action==='publish'?{$set:{state:'published'}}:{$set:{state:'rejected',hasPhoto:false},$unset:{photo:1}}
  }else if(['release','dismiss'].includes(action)&&typeof tip==='string'){
    filter.state='published'
    filter.sightings={$elemMatch:{_id:tip,state:'pending'}}
    change={$set:{'sightings.$.state':action==='release'?'released':'dismissed'}}
    kind=action==='release'?'missingTip':null
  }else return res.sendStatus(400)
  const row=await Report.findOneAndUpdate(filter,change)
  if(!row)return res.sendStatus(404)
  if(kind)notify(req,kind,[row.owner],null,false)
  if(action==='publish'||row.state==='published'&&['reunited','withdraw'].includes(action))
    req.app.get('live')?.broadcast('family')
  else refresh(req,[row.owner,'admins'])
  res.sendStatus(204)
}
