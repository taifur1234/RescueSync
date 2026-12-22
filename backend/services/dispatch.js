import {randomUUID} from 'node:crypto'
import Rescue from '../models/rescue.model.js'
import User from '../models/user.model.js'
import {latest,requesterPoint} from '../controllers/location.controller.js'
import {distance} from '../../frontend/src/components/distance.js'
import {recommend,localReport,withRatings} from '../../frontend/src/components/intelligence.js'
import {closures,checkRoad} from './closures.js'
import {compareUrgency,priority} from '../../frontend/src/components/dispatchPriority.js'
import {compareRoadMatches,explainMatch} from '../../frontend/src/components/roadMatch.js'
import {roadTable} from './roadTable.js'

const eligible={role:'volunteer',available:true,suspended:{$ne:true},'application.status':'approved'}
const waiting={automatic:true,status:'submitted',activeVolunteer:{$exists:false}}
const event=action=>({actor:'dispatch',action,at:new Date()})
const clear={activeVolunteer:1,responder:1,assignedAt:1,assignmentId:1,offerUntil:1,dispatchEstimate:1,dispatchDecision:1}
export function shortlist(row,volunteers,ratings){
  const target=requesterPoint(row)||row
  const nearby=volunteers.filter(v=>v._id!==String(row.owner)&&!row.tried?.includes(v._id)&&
    !!v.demoPoint===!!row.demoRun && v.point && !(v.point.accuracy>150))
    .map(v=>({...v,km:distance(target,v.point)})).filter(v=>v.km<=25)
  const ranked=recommend(withRatings(nearby,ratings),localReport(row.details||'',row.kind))
  return ranked.sort(compareRoadMatches)
}

async function freeVolunteers(busy){
  const users=await User.find(eligible).select('fullName application.skills demoPoint').lean()
  return users.filter(u=>!busy.has(String(u._id)))
    .map(u=>({...u,_id:String(u._id),point:latest(u._id,null)||u.demoPoint}))
}

export async function matchRoutes(req,res){
  res.set('Cache-Control','no-store')
  const row=await Rescue.findOne({_id:req.params.id,status:'submitted',activeVolunteer:{$exists:false}}).select('+tried').lean()
  if(!row)return res.json({routes:[]})
  const busy=new Set(await Rescue.distinct('activeVolunteer',{activeVolunteer:{$exists:true}}))
  const shortlistRows=shortlist(row,await freeVolunteers(busy),[])
  const target=requesterPoint(row)||row
  const read=await roadTable(shortlistRows.map(v=>[v.point,target]))
  const state=closures(req.app)
  const routes=[]
  for(const v of shortlistRows){
    const road=await checkRoad(state,v.point,target,read(v.point,target))
    routes.push({id:v._id,road:road==='unknown'?null:road})
  }
  res.json({routes})
}

const offered = row=>({
  _id:row._id,automatic:true,status:'submitted',activeVolunteer:row.activeVolunteer,
  assignmentId:row.assignmentId,offerUntil:{$gt:new Date()},priority:row.priority??null
})

export async function dispatch(app, outdated=()=>false){
  async function send(kind,row,people=[]){
    try{await app.get('live')?.notify({kind,caseId:row._id,admins:true,people:[row.owner,...people]})}
    catch{console.error('Dispatch notification unavailable')}
  }
  const now=new Date()
  const expired=await Rescue.find({status:'submitted',offerUntil:{$lte:now},activeVolunteer:{$exists:true}}).lean()
  for(const row of expired){
    const result=await Rescue.updateOne({_id:row._id,assignmentId:row.assignmentId,status:'submitted',offerUntil:{$lte:now}},
      {$unset:clear,$addToSet:{tried:row.activeVolunteer},$push:{changes:event('expired')}})
    if(result.modifiedCount)await send('expired',row,[row.activeVolunteer])
  }
  const queue=await Rescue.find(waiting).select('+tried').lean()
  const state=closures(app)
  const urgent=queue.some(row=>priority(row)==='critical')
  const offers=urgent||state.zones.length
    ? await Rescue.find({status:'submitted',activeVolunteer:{$exists:true},offerUntil:{$gt:now},automatic:true}).select('+tried').lean()
    : []
  if(!queue.length&&!offers.length)return
  const busy=new Set(await Rescue.distinct('activeVolunteer',{activeVolunteer:{$exists:true}}))
  const held=new Map(offers.map(row=>[row.activeVolunteer,row]))
  const candidates=await freeVolunteers(new Set([...busy].filter(id=>!held.has(id))))
  const reviews=await Rescue.find({status:'resolved',completedBy:{$in:candidates.map(u=>u._id)},'feedback.rating':{$exists:true}}).select('completedBy status feedback.rating').lean()
  const plans=[...queue,...offers].sort(compareUrgency).map(row=>({
    row,target:requesterPoint(row)||row,list:shortlist(row,candidates,reviews)
  }))
  const lookup=app.get('roadTable')||roadTable
  const read=await lookup(plans.flatMap(({target,list})=>list.map(v=>[v.point,target])))
  const stale=row=>outdated(row)||closures(app)!==state
  async function release(row,reason){
    const volunteer=row.activeVolunteer
    const result=await Rescue.updateOne(offered(row),{$unset:clear,$set:{escalated:false},$push:{changes:event(reason)}})
    if(!result.modifiedCount)return false
    held.delete(volunteer)
    busy.delete(volunteer)
    delete row.activeVolunteer
    row.escalated=false
    await send(reason,row,[volunteer])
    return true
  }
  for(const {row,target,list} of plans){
    if(stale(row))return
    const current=row.activeVolunteer
    if(current&&!state.zones.length)continue
    const incumbent=list.find(v=>v._id===current)
    const roadFor=v=>checkRoad(state,v.point,target,read(v.point,target))
    let existing
    if(current){
      if(!incumbent)continue
      existing=await roadFor(incumbent)
      if(stale(row))return
      if(existing!==null&&!existing?.detour)continue
    }
    const critical=priority(row)==='critical'
    const ranked=[]
    const excluded=[]
    const exclude=(v,reason)=>{if(excluded.length<2)excluded.push({name:v.fullName,reason})}
    const options=list.filter(v=>v._id!==current&&distance(target,v.point)<=25)
      .map(v=>({...v,road:read(v.point,target),other:held.get(v._id)}))
      .filter(v=>{
        if(v.road===null){exclude(v,'blocked');return false}
        if(!busy.has(v._id)||(critical&&v.other&&priority(v.other)!=='critical'))return true
        exclude(v,'busy')
        return false
      })
      .sort((a,b)=>Number(!!a.other)-Number(!!b.other)||compareRoadMatches(a,b))
    for(const v of options){
      // Do not spend the offer window routing busy teams when a free one can respond.
      if(v.other && (ranked.some(match=>!match.other)||existing))break
      if(stale(row))return
      if(existing && v.road && v.road.seconds>=existing.seconds)continue
      if(state.zones.length && ranked.some(match=>match.primaryMatch===v.primaryMatch &&
        match.road && v.road && match.road.seconds<v.road.seconds))continue
      const road=await roadFor(v)
      if(stale(row))return
      if(road===null||road==='unknown'){exclude(v,road===null?'blocked':'unknown');continue}
      ranked.push({...v,road})
    }
    // Free teams before displacement. If a detour works, keep the existing
    // team unless a free, suitable responder can get there sooner.
    ranked.sort((a,b)=>Number(!!a.other)-Number(!!b.other)||compareRoadMatches(a,b))
    let assigned=false
    for(const [index,v] of ranked.entries()){
      if(existing && (v.other||!v.road||v.road.seconds>=existing.seconds||incumbent.primaryMatch&&!v.primaryMatch))continue
      if(!await User.exists({...eligible,_id:v._id}))continue
      if(stale(row))return
      if(!v.demoPoint && !latest(v._id,null))continue
      if(v.other){
        const guard=current?offered(row):{...waiting,_id:row._id,priority:row.priority??null}
        if(!await Rescue.exists(guard)||stale(row))return
        if(!await release(v.other,'reprioritized'))continue
        if(stale(row))return
      }
      const at=new Date()
      const filter=current?offered(row):{...waiting,_id:row._id,priority:row.priority??null}
      try{
        const result=await Rescue.updateOne({...filter,tried:{$ne:v._id}},{
          $set:{assignedAt:at,activeVolunteer:v._id,responder:v.fullName,assignmentId:randomUUID(),
            offerUntil:new Date(+at+30000),escalated:false,
            dispatchDecision:{...explainMatch(v,ranked.slice(index+1),excluded),priority:priority(row),at,rerouted:!!current},
            dispatchEstimate:v.road?{mode:'road',...v.road}:{mode:'straight',metres:Math.round(v.km*1000)}},
          $push:{changes:event(current?'rerouted':'assigned')}
        })
        if(result.modifiedCount){
          if(current){held.delete(current);busy.delete(current)}
          busy.add(v._id)
          assigned=true
          await send(current?'rerouted':'assigned',row,current?[current,v._id]:[v._id])
        }
        break
      }catch(error){if(error.code!==11000)throw error}
    }
    if(assigned)continue
    if(current){
      if(existing){
        if(!row.dispatchEstimate?.detour || row.dispatchEstimate.seconds!==existing.seconds){
          const result=await Rescue.updateOne(offered(row),{$set:{dispatchEstimate:{mode:'road',...existing}},$push:{changes:event('detour')}})
          if(result.modifiedCount)await send('detour',row,[current])
        }
        continue
      }
      if(!await release(row,'roadBlocked'))continue
    }
    if(!row.escalated){
      const result=await Rescue.updateOne({...waiting,_id:row._id,priority:row.priority??null,escalated:{$ne:true}},{$set:{escalated:true}})
      if(result.modifiedCount)await send('unmatched',row)
    }
  }
}

export function startDispatch(app){
  let running=false, pending=false, stopped=false, recheck=false, incoming
  const run=async(changed=false,request)=>{
    if(stopped)return
    if(running){
      if(changed){
        pending=true
        // Admin edits invalidate the snapshot. New cases only interrupt lower-ranked work.
        if(!request)recheck=true
        else if(!incoming || compareUrgency(request,incoming)<0)incoming=request
      }
      return
    }
    running=true
    try{
      do {
        pending=false
        recheck=false
        incoming=undefined
        await dispatch(app,row=>stopped||recheck||(incoming && compareUrgency(incoming,row)<0))
      } while(pending&&!stopped)
    }catch(error){console.error('Dispatch will retry',error.name,error.code)}
    finally{running=false}
  }
  app.set('dispatch',request=>run(true,request))
  const timer=setInterval(run,2000)
  timer.unref()
  void run()
  return ()=>{stopped=true;clearInterval(timer)}
}
