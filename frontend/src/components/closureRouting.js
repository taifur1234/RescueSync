import {distance} from './distance.js'

const latLng=([latitude,longitude])=>({latitude,longitude})
const xy=(p,center)=>[(p.longitude-center.longitude)*111195*Math.cos(center.latitude*Math.PI/180),
  (p.latitude-center.latitude)*111195]
const key=p=>p.longitude.toFixed(4)+','+p.latitude.toFixed(4)

// Project the closure onto each segment. Checking only vertices misses straight roads.
function crossing(path,zone){
  for(let i=1;i<path.length;i++){
    const [x,y]=xy(latLng(path[i-1]),zone)
    const [u,v]=xy(latLng(path[i]),zone)
    const dx=u-x,dy=v-y
    const length=Math.hypot(dx,dy)
    const f=length?Math.max(0,Math.min(1,-(x*dx+y*dy)/(length*length))):0
    if(Math.hypot(x+dx*f,y+dy*f)<=zone.radius)return {dx,dy,length}
  }
}

export const blocked=(route,zones)=>zones.some(zone=>crossing(route.path,zone))

export function halfway(path){
  const lengths=path.slice(1).map((p,i)=>distance(latLng(path[i]),latLng(p)))
  let left=lengths.reduce((sum,n)=>sum+n,0)/2
  for(const [i,n] of lengths.entries()){
    if(n && left<=n)return latLng(path[i].map((v,j)=>v+(path[i+1][j]-v)*left/n))
    left-=n
  }
  return latLng(path[0])
}

function bypasses(route,zones){
  const zone=zones.find(z=>crossing(route.path,z))
  if(!zone)return []
  const {dx,dy,length}=crossing(route.path,zone)
  const margin=zone.radius+450
  return [1,-1,2,-2].map(side=>({
    latitude:zone.latitude+(length?dx/length:1)*side*margin/111195,
    longitude:zone.longitude-(length?dy/length:0)*side*margin/(111195*Math.cos(zone.latitude*Math.PI/180))
  }))
}

export function createPlanner({origin=import.meta.env?.VITE_OSRM_URL||'https://router.project-osrm.org',request=fetch,interval=1200}={}){
  const cache=new Map()
  let next=0
  async function routes(points,signal){
    const id=points.map(key).join(';')
    if(cache.has(id))return cache.get(id)
    const wait=next-Date.now()
    if(wait>0)await new Promise(resolve=>setTimeout(resolve,wait))
    signal.throwIfAborted()
    next=Date.now()+interval
    const options=points.length===2?'&alternatives=3':''
    const response=await request(origin.replace(/\/$/,'')+'/route/v1/driving/'+id+
      '?overview=full&geometries=geojson&steps=false'+options,{
      signal:AbortSignal.any([signal,AbortSignal.timeout(5500)]),referrerPolicy:'origin'
    })
    const data=await response.json()
    if(data.code==='NoRoute'||data.code==='NoSegment')return []
    if(!response.ok||data.code!=='Ok'||!Array.isArray(data.routes))throw Error('Routing unavailable')
    if(data.waypoints?.length!==points.length||data.waypoints.some(w=>!Number.isFinite(w.distance)||w.distance>500))return []
    const result=data.routes.map(r=>{
      const coords=r.geometry?.coordinates
      if(!Array.isArray(coords)||coords.length<2||!Number.isFinite(r.distance)||!Number.isFinite(r.duration)||
        r.distance<=0||r.duration<=0||coords.some(p=>!Number.isFinite(p[0])||!Number.isFinite(p[1])))throw Error('Invalid route')
      return {path:coords.map(([lon,lat])=>[lat,lon]),seconds:r.duration,metres:r.distance}
    }).sort((a,b)=>a.seconds-b.seconds)
    if(cache.size>=32)cache.delete(cache.keys().next().value)
    cache.set(id,result)
    return result
  }
  return async (start,end,zones,signal)=>{
    const choices=await routes([start,end],signal)
    const original=choices[0]
    if(!original)return {status:'missing'}
    if(zones.some(z=>[start,end].some(p=>distance(p,z)*1000<=z.radius)))return {original,status:'inside'}
    if(!blocked(original,zones))return {original,current:original,status:'clear'}
    const alternative=choices.find(route=>!blocked(route,zones))
    if(alternative)return {original,current:alternative,status:'detour'}
    // OSRM may snap a waypoint back onto the blocked road. Validate every returned line.
    try{
      for(const via of bypasses(original,zones)){
        const paths=await routes([start,via,end],signal)
        const current=paths.find(route=>!blocked(route,zones))
        if(current)return {original,current,status:'detour'}
      }
    }catch(error){
      signal.throwIfAborted()
      return {original,status:'error'}
    }
    return {original,status:'blocked'}
  }
}
