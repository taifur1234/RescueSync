import {useEffect,useState,useRef} from 'react'
import {located} from './distance.js'

const router=import.meta.env.VITE_OSRM_URL||'https://router.project-osrm.org'
const pair=p=>p.longitude.toFixed(4)+','+p.latitude.toFixed(4)
let nextRequest=0

export async function roadRoute(key,signal){
  const response=await fetch(router+'/route/v1/driving/'+key+'?overview=full&geometries=geojson&steps=true',{signal,referrerPolicy:'origin'})
  if(!response.ok)throw Error('Route unavailable')
  const data=await response.json()
  const route=data.routes?.[0]
  if(data.code!=='Ok'||!route?.geometry?.coordinates?.length||!Number.isFinite(route.duration)||
    !Number.isFinite(route.distance)||data.waypoints?.some(p=>p.distance>500))throw Error('No close road')
  return {path:route.geometry.coordinates.map(([lng,lat])=>[lat,lng]),km:route.distance/1000,
    minutes:Math.max(1,Math.round(route.duration/60)),steps:route.legs.flatMap(l=>l.steps).filter(s=>s.distance>0)}
}

export function useRoad(from,to){
  const [enabled,setEnabled]=useState(false)
  const [result,setResult]=useState(null)
  const last=useRef(0)
  const key=enabled&&located(from)&&located(to)?pair(from)+';'+pair(to):''
  const latest=useRef(key)
  useEffect(()=>{latest.current=key},[key])
  // Sample the most recent fix on a timer so movement never starves rerouting.
  const active=!!key
  useEffect(()=>{
    if(!active)return
    const controller=new AbortController()
    let timer
    async function run(){
      const wait=Math.max(last.current+30000,nextRequest)-Date.now()
      if(wait>0){timer=setTimeout(run,wait);return}
      last.current=Date.now()
      nextRequest=Date.now()+1200
      const sent=latest.current
      try{
        const route=await roadRoute(sent,AbortSignal.any([controller.signal,AbortSignal.timeout(10000)]))
        if(!controller.signal.aborted)setResult({route,sent})
      }catch{
        if(!controller.signal.aborted)setResult({error:true,sent})
      }
      if(!controller.signal.aborted)timer=setTimeout(check,2000)
      function check(){
        if(latest.current!==sent)run()
        else timer=setTimeout(check,2000)
      }
    }
    run()
    return ()=>{clearTimeout(timer);controller.abort()}
  },[active])
  return {enabled,toggle:()=>{setEnabled(v=>!v);setResult(null);last.current=0},
    road:active?result?.route:null,error:active&&result?.error,updating:active&&key!==result?.sent}
}
