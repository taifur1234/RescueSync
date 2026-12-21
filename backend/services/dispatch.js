import {randomUUID} from 'node:crypto'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {latest,requesterPoint} from '../controllers/location.controller.js'
import {distance} from '../../frontend/src/components/distance.js'
import {recommend,localReport,withRatings} from '../../frontend/src/components/intelligence.js'

const eligible={role:'volunteer',available:true,suspended:{$ne:true},'application.status':'approved'}
const waiting={automatic:true,status:'submitted',activeVolunteer:{$exists:false}}
const event=action=>({actor:'dispatch',action,at:new Date()})
const clear={activeVolunteer:1,responder:1,assignedAt:1,assignmentId:1,offerUntil:1}
export function shortlist(row,volunteers,ratings){
  const target=requesterPoint(row)||row
  const nearby=volunteers.filter(v=>v._id!==String(row.owner)&&!row.tried?.includes(v._id)&&
    !!v.demoPoint===!!row.demoRun && v.point && !(v.point.accuracy>150))
    .map(v=>({...v,km:distance(target,v.point)})).filter(v=>v.km<=25)
  const ranked=recommend(withRatings(nearby,ratings),localReport(row.details||'',row.kind))
  // Prefer qualified responders, then proximity. Use the score for close calls.
  return ranked.sort((a,b)=>Number(b.primaryMatch)-Number(a.primaryMatch)||
    Math.floor(a.km*10)-Math.floor(b.km*10)||b.score-a.score)
}

export async function dispatch(app){
  const send=(kind,row,people=[])=>app.get('live')?.notify({kind,caseId:row._id,admins:true,people:[row.owner,...people]})
  const now=new Date()
  const expired=await Rescue.find({status:'submitted',offerUntil:{$lte:now},activeVolunteer:{$exists:true}}).lean()
  for(const row of expired){
    const result=await Rescue.updateOne({_id:row._id,assignmentId:row.assignmentId,status:'submitted',offerUntil:{$lte:now}},
      {$unset:clear,$addToSet:{tried:row.activeVolunteer},$push:{changes:event('expired')}})
    if(result.modifiedCount)await send('expired',row,[row.activeVolunteer])
  }
  const queue=await Rescue.find(waiting).select('+tried').sort({createdAt:1}).lean()
  if(!queue.length)return
  const busy=new Set(await Rescue.distinct('activeVolunteer',{activeVolunteer:{$exists:true}}))
  const users=await User.find(eligible).select('fullName application.skills demoPoint').lean()
  const candidates=users.map(u=>({...u,_id:String(u._id),point:latest(u._id,null)||u.demoPoint}))
  const reviews=await Rescue.find({status:'resolved',completedBy:{$in:candidates.map(u=>u._id)},'feedback.rating':{$exists:true}}).select('completedBy status feedback.rating').lean()
  for(const row of queue){
    let assigned=false
    for(const v of shortlist(row,candidates.filter(u=>!busy.has(u._id)),reviews)){
      if(!await User.exists({...eligible,_id:v._id}))continue
      const at=new Date()
      try{
        const result=await Rescue.updateOne({...waiting,_id:row._id,tried:{$ne:v._id}},{
          $set:{assignedAt:at,activeVolunteer:v._id,responder:v.fullName,assignmentId:randomUUID(),
            offerUntil:new Date(+at+30000),escalated:false},
          $push:{changes:event('assigned')}
        })
        if(result.modifiedCount){
          busy.add(v._id)
          assigned=true
          await send('assigned',row,[v._id])
        }
        break
      }catch(error){if(error.code!==11000)throw error}
    }
    if(!assigned&&!row.escalated){
      const result=await Rescue.updateOne({...waiting,_id:row._id,escalated:{$ne:true}},{$set:{escalated:true}})
      if(result.modifiedCount)await send('unmatched',row)
    }
  }
}

export function startDispatch(app){
  let running=false
  const run=async()=>{
    if(running)return
    running=true
    try{await dispatch(app)}catch(error){console.error('Dispatch will retry',error.name,error.code)}
    finally{running=false}
  }
  app.set('dispatch',run)
  const timer=setInterval(run,2000)
  timer.unref()
  void run()
  return ()=>clearInterval(timer)
}
