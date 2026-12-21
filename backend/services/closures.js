import {randomUUID} from 'node:crypto'
import {createPlanner} from '../../frontend/src/components/closureRouting.js'
import {distance} from '../../frontend/src/components/distance.js'

// Like live GPS, this temporary override belongs to the single dispatch process.
const empty={version:'none',zones:[],expiresAt:null}
export function closures(app){
  const current=app?.get('dispatchClosures')
  return current?.expiresAt>Date.now()?current:empty
}

export function getClosures(req,res){
  const {version,zones,expiresAt}=closures(req.app)
  return res.set('Cache-Control','no-store').json({version,zones,expiresAt})
}

export function setClosures(req,res){
  const {zones,version}=req.body||{}
  if(!Array.isArray(zones)||zones.length>3||zones.some(z=>
    !Number.isFinite(z?.latitude)||Math.abs(z.latitude)>85||
    !Number.isFinite(z.longitude)||Math.abs(z.longitude)>180||
    ![75,150,300].includes(z.radius)))return res.sendStatus(400)
  const previous=closures(req.app)
  if(previous.version!==version)return res.sendStatus(409)
  previous.controller?.abort()
  const state={
    version:randomUUID(),expiresAt:Date.now()+900000,
    zones:zones.map(({latitude,longitude,radius})=>({latitude,longitude,radius})),
    controller:new AbortController(),
    plan:createPlanner({origin:process.env.OSRM_URL||'https://router.project-osrm.org'})
  }
  req.app.set('dispatchClosures',state)
  req.app.get('live')?.refresh(['admins'],'rescue')
  req.app.get('dispatch')?.()
  return getClosures(req,res)
}

// Avoid OSRM geometry lookups when the closed area cannot be reached within
// the driving distance, allowing for the two 500 m road snaps.
export async function checkRoad(state,from,to,road){
  if(!state.zones.length||road===null)return road
  const nearby=state.zones.filter(z=>{
    const metres=(distance(from,z)+distance(to,z))*1000
    return metres<=(road?.metres??75000)+1000+2*z.radius
  })
  if(!nearby.length)return road
  if(nearby.some(z=>Math.min(distance(from,z),distance(to,z))*1000<=z.radius))return null
  try{
    const {status,current}=await state.plan(from,to,state.zones,state.controller.signal)
    if(current)return {metres:current.metres,seconds:current.seconds,detour:status==='detour'}
    return status==='error'?'unknown':null
  }catch{return 'unknown'}
}
