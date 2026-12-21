import { Alert,Shelter } from '../models/relief.model.js'
import User from '../models/user.model.js'

const text=(v,max)=>typeof v==='string' && !!v.trim() && v.length<=max
const number=(n,max=1000000)=>Number.isInteger(n)&&n>=0&&n<=max
const objectId=id=>typeof id==='string' && /^[a-f0-9]{24}$/.test(id)
const refresh=req=>req.app.get('live')?.broadcast('relief')

export function alertFields(body) {
  const {title,city='',level,source,expiresAt}=body||{}
  if (!text(title,100)||!text(source,150)||!text(body.body,1200)||typeof city!=='string'||city.length>80||
    !['critical','warning','advisory'].includes(level)||typeof expiresAt!=='string'||!(Date.parse(expiresAt)>Date.now())) return null
  return {title:title.trim(),city:city.trim(),level,source:source.trim(),body:body.body.trim(),expiresAt:new Date(expiresAt)}
}

export function shelterFields(body) {
  const {name,address,phone,city,capacity,occupied,latitude,longitude,open}=body||{}
  if (!text(name,100)||!text(address,240)||!text(city,80)||!text(phone,24)||
      !/^\+?[\d ()-]+$/.test(phone)||!/^\d{7,15}$/.test(phone.replace(/\D/g,''))||
      !number(capacity)||capacity<1||!number(occupied,capacity)||typeof open!=='boolean'||
      !Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180) return null
  return {name:name.trim(),address:address.trim(),phone:phone.trim(),city:city.trim(),capacity,occupied,latitude,longitude,open}
}

export async function relief(req,res) {
  const admin=req.user.role==='admin'
  const [alerts,shelters]=await Promise.all([
    Alert.find(admin?{}:{withdrawnAt:null,expiresAt:{$gt:new Date()}},admin?{}:{publisher:0,withdrawnBy:0}).sort({createdAt:-1}).lean(),
    Shelter.find(admin?{}:req.user.demoAccount?{open:true}:{open:true,demo:{$ne:true}},admin?{}:{editor:0,movements:0}).sort({name:1}).lean(),
  ])
  res.json({alerts,shelters})
}

export async function publish(req,res) {
  const fields=alertFields(req.body)
  if (!fields) return res.sendStatus(400)
  const alert=await Alert.create({...fields,publisher:req.user.id})
  refresh(req)
  const audience={suspended:{$ne:true},_id:{$ne:req.user.id}}
  if (fields.city) audience.$or=[{city:fields.city},{'application.city':fields.city,role:'volunteer'}]
  try {
    await User.updateMany(audience,{$push:{notices:{$each:[{kind:'disaster',at:new Date(),read:false}],$slice:-60}}},
      {collation:{locale:'en',strength:2},timestamps:false})
    req.app.get('live')?.broadcast('inbox')
    res.status(201).json({id:alert.id})
  } catch {
    res.status(201).json({id:alert.id,noticeFailed:true})
  }
}

export async function withdraw(req,res) {
  if (!objectId(req.params.id)) return res.sendStatus(400)
  const result=await Alert.updateOne({_id:req.params.id,withdrawnAt:null},{$set:{withdrawnAt:new Date(),withdrawnBy:req.user.id}})
  if (!result.modifiedCount) return res.sendStatus(409)
  refresh(req)
  res.sendStatus(204)
}

export function adjustStock(shelter,body,actor) {
  const {itemId,name,unit,delta,threshold}=body||{}
  if (!Number.isInteger(delta)||!number(Math.abs(delta))||!number(threshold)) return false
  let item
  if (itemId!==undefined) {
    if (!objectId(itemId)) return false
    item=shelter.stock.id(itemId)
    if (!item||!number(item.quantity+delta)) return false
  } else {
    if (!text(name,60)||!text(unit,24)||delta<0||
        shelter.stock.some(i=>i.name.toLowerCase()===name.trim().toLowerCase())) return false
    shelter.stock.push({name:name.trim(),unit:unit.trim(),quantity:0})
    item=shelter.stock.at(-1)
  }
  item.quantity+=delta
  item.threshold=threshold
  shelter.movements.push({name:item.name,unit:item.unit,delta,balance:item.quantity,actor,at:new Date()})
  if (shelter.movements.length>100) shelter.movements=shelter.movements.slice(-100)
  return true
}

export async function saveShelter(req,res) {
  const {id}=req.params
  if (id!==undefined&&!objectId(id)) return res.sendStatus(400)
  const shelter=id?await Shelter.findById(id):new Shelter()
  if (!shelter|| (id && req.body?.version!==shelter.__v)) return res.sendStatus(409)
  if (req.path.endsWith('/stock')) {
    if (!adjustStock(shelter,req.body,req.user.id)) return res.sendStatus(400)
  } else {
    const fields=shelterFields(req.body)
    if (!fields) return res.sendStatus(400)
    Object.assign(shelter,fields)
  }
  shelter.editor=req.user.id
  try {await shelter.save()}
  catch (err) {
    if (err.name==='VersionError') return res.sendStatus(409)
    throw err
  }
  refresh(req)
  res.sendStatus(204)
}

