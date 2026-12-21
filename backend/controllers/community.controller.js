import mongoose from 'mongoose'
import {randomUUID} from 'node:crypto'
import {notify} from '../services/live.js'

export const Listing=mongoose.model('CommunityListing',new mongoose.Schema({
  _id:String,owner:String,kind:String,category:String,item:String,quantity:Number,unit:String,city:String,
  pickup:String,phone:String,partner:String,partnerPhone:String,partnerName:String,reservation:String,state:String
},{timestamps:true,bufferCommands:false}))

export const phoneOk=value=>typeof value==='string'&&/^\+?[\d ()-]{7,24}$/.test(value)&&/^\d{7,15}$/.test(value.replace(/\D/g,''))
export function parseListing(body={}){
  const {kind,category,item,quantity,unit,city,pickup,phone}=body||{}
  if(!['offer','need'].includes(kind)||!['food','water','clothes','hygiene','medical','other'].includes(category)||
    !Number.isInteger(quantity)||quantity<1||quantity>99999||!phoneOk(phone))return null
  for(const [value,max] of [[item,90],[city,70],[unit,25],[pickup,160]]){
    if(typeof value!=='string'||!value.trim()||value.length>max)return null
  }
  return {kind,category,item:item.trim(),quantity,unit:unit.trim(),city:city.trim(),pickup:pickup.trim(),phone}
}
export function presentListing(row,user){
  const {owner,partner,phone,partnerPhone,pickup,reservation,partnerName,...rest}=row
  const mine=owner===user.id,joined=partner===user.id
  return {...rest,mine,joined,...(mine?{reservation,partnerName}:{}),...(mine||joined&&row.state==='matched'?{pickup}:{}),
    ...(row.state==='matched'&&(mine||joined)?{contact:mine?partnerPhone:phone}:{})}
}
export async function listings(req,res){
  const {role,id}=req.user
  const filter=role==='admin'?{}:{$or:[{owner:id},{partner:id},{state:'open'}]}
  const data=await Listing.find(filter).sort({updatedAt:-1}).lean()
  res.json(data.map(row=>presentListing(row,req.user)))
}
function update(req){
  req.app.get('live')?.broadcast('community')
}
export async function create(req,res){
  const fields=parseListing(req.body)
  if(!fields)return res.sendStatus(400)
  await Listing.create({...fields,_id:randomUUID(),owner:req.user.id,state:'pending'})
  notify(req,'communityReview',[])
  update(req)
  res.sendStatus(201)
}
export function transition(user,body){
  const {action,phone}=body||{}
  const id=user.id
  switch(action){
    case 'approve':case 'reject':
      if(user.role!=='admin')return null
      return [{state:'pending',owner:{$ne:id}},{$set:{state:action==='approve'?'open':'rejected'}}]
    case 'join':
      if(!phoneOk(phone))return null
      return [{state:'open',owner:{$ne:id}},{$set:{state:'reserved',partner:id,partnerPhone:phone,partnerName:user.fullName,reservation:randomUUID()}}]
    case 'accept':
      if(typeof body.reservation!=='string'||!body.reservation)return null
      return [{state:'reserved',owner:id,reservation:body.reservation},{$set:{state:'matched'}}]
    case 'release':
      return [{state:{$in:['reserved','matched']},$or:[{owner:id},{partner:id}]},
        {$set:{state:'open'},$unset:{partner:1,partnerPhone:1,partnerName:1,reservation:1}}]
    case 'finish':
      return [{state:'matched',owner:id},{$set:{state:'completed'},$unset:{phone:1,partnerPhone:1,pickup:1}}]
    case 'withdraw':
      return [{state:{$in:['pending','open','reserved','matched']},...(user.role==='admin'?{}:{owner:id})},
        {$set:{state:'withdrawn'},$unset:{phone:1,partnerPhone:1,pickup:1}}]
    default:return null
  }
}
export async function change(req,res){
  const rule=transition(req.user,req.body)
  if(!rule)return res.sendStatus(403)
  const [filter,change]=rule
  const row=await Listing.findOneAndUpdate({_id:req.params.id,...filter},change)
  if(!row)return res.sendStatus(409)
  notify(req,'communityUpdate',[row.owner,row.partner,req.user.id].filter(Boolean),null,false)
  update(req)
  res.sendStatus(204)
}
