import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {distance} from '../../frontend/src/components/distance.js'
import {notify} from '../services/live.js'

// Only the latest fix lives in this process. Never persist a volunteer's route.
const fixes = new Map()
const pending=new Map()
export function forget(id) {
  fixes.delete(String(id))
  pending.delete(String(id))
}
export function latest(id, scope) {
  const entry=fixes.get(String(id))
  if (!entry || entry.point.expiresAt<=Date.now()) return undefined
  if (scope!==undefined && entry.scope!==scope) return undefined
  return entry.point
}
setInterval(()=>{
  for (const id of fixes.keys()) if (!latest(id)) forget(id)
},15000).unref()

export async function location(req,res) {
  const {id,application}=req.user
  const {latitude,longitude,accuracy,assignmentId,stop}=req.body||{}
  if (stop===true) {
    if(assignmentId===undefined||fixes.get(id)?.scope===assignmentId)forget(id)
    return res.sendStatus(204)
  }
  if (application?.status!=='approved') return res.sendStatus(403)
  if (!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||
      !Number.isFinite(accuracy)||accuracy<0||accuracy>5000) return res.sendStatus(400)
  const token=Symbol()
  pending.set(id,token)
  let allowed
  try {
    allowed=assignmentId ?
    typeof assignmentId==='string' && await Rescue.exists({activeVolunteer:id,assignmentId,status:{$in:['accepted','enRoute','arrived']}}) :
    await User.exists({_id:id,available:true,role:'volunteer',suspended:{$ne:true},'application.status':'approved'})
    if (pending.get(id)!==token || !allowed) return res.sendStatus(409)
  } finally {
    if (pending.get(id)===token) pending.delete(id)
  }
  const at=Date.now()
  const point={latitude,longitude,accuracy,at,expiresAt:at+60000}
  const previous=latest(id,assignmentId||null)
  // Compare against an earlier fix as well, so walking speed can overcome GPS noise.
  const baseline=previous && fixes.get(id)?.baseline
  const reference=baseline && at-baseline.at<=55000 ? baseline : previous
  fixes.set(id,{scope:assignmentId||null,point,baseline:reference||point})
  if(assignmentId && req.app){
    const row=await Rescue.findOne({assignmentId,activeVolunteer:id}).lean()
    if(row){
      const action=movement(row,previous,point) || (row.status==='accepted' && reference &&
        distance(reference,point)*1000>Math.max(12,reference.accuracy+point.accuracy)
        ?movement(row,reference,point):undefined)
      if(action){
        const result=await Rescue.updateOne({_id:row._id,status:row.status,assignmentId,activeVolunteer:id},{
          $set:{status:action},$push:{changes:{actor:id,action,at:new Date()},history:{status:action,at:new Date()}}
        })
        if(result.modifiedCount)notify(req,action,[row.owner,id],row._id)
      }
      req.app.get('live')?.refresh([String(row.owner),'admins',...(action?[id]:[])])
    }
  }
  res.json({point})
}

const active=['accepted','enRoute','arrived']
export function requesterPoint(row){
  if(!active.includes(row.status)||!row.assignmentId)return
  return latest('owner:'+row._id,row.assignmentId)
}

export function movement(row,previous,point){
  const target=requesterPoint(row)||row
  if(!previous||point.at-previous.at<4000||Math.max(previous.accuracy,point.accuracy,target.accuracy||0)>30)return
  const before=distance(target,previous)*1000
  const remaining=distance(target,point)*1000
  if(!Number.isFinite(remaining))return
  const inside=Math.max(before+previous.accuracy,remaining+point.accuracy)<=50
  if(row.status==='accepted'&&(inside||before-remaining>Math.max(12,previous.accuracy+point.accuracy)))return 'enRoute'
  if(row.status==='enRoute'&&inside)return 'arrived'
}

export async function shareRequester(req,res){
  if(typeof req.body?.assignmentId!=='string'||!req.body.assignmentId)return res.sendStatus(400)
  const key='owner:'+req.params.id
  if(req.body.stop===true){
    if(fixes.get(key)?.owner===req.user.id && fixes.get(key)?.scope===req.body.assignmentId)forget(key)
    return res.sendStatus(204)
  }
  const row=await Rescue.findOne({_id:req.params.id,owner:req.user.id,status:{$in:active},assignmentId:req.body.assignmentId}).lean()
  if(!row)return res.sendStatus(409)
  const {latitude,longitude,accuracy}=req.body
  if(!Number.isFinite(latitude)||Math.abs(latitude)>90||!Number.isFinite(longitude)||Math.abs(longitude)>180||
    !Number.isFinite(accuracy)||accuracy<0||accuracy>5000)return res.sendStatus(400)
  const at=Date.now()
  fixes.set(key,{owner:req.user.id,scope:row.assignmentId,point:{latitude,longitude,accuracy,at,expiresAt:at+60000}})
  req.app.get('live')?.refresh([row.activeVolunteer,'admins',req.user.id])
  res.json({point:requesterPoint(row)})
}

