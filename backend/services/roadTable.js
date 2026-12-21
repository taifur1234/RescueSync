import {located} from '../../frontend/src/components/distance.js'
import {setTimeout as delay} from 'node:timers/promises'

// OSRM accepts longitude first. Only rounded coordinates leave the server.
const coord=p=>located(p)&&Math.abs(p.latitude)<=90&&Math.abs(p.longitude)<=180
  ? p.longitude.toFixed(4)+','+p.latitude.toFixed(4) : null
const valid=n=>Number.isFinite(n)&&n>=0

// null means no usable driving route. undefined means no reliable data.
export function roadCell(data,i,j){
  const seconds=data.durations?.[i]?.[j], metres=data.distances?.[i]?.[j]
  if(seconds===null || metres===null)return null
  const from=data.sources?.[i]?.distance, to=data.destinations?.[j]?.distance
  if(!valid(from)||!valid(to))return undefined
  if(from>500||to>500)return null
  if(!valid(seconds)||!valid(metres))return undefined
  return {seconds,metres}
}

export function createRoadTable({request=fetch,now=Date.now,origin=process.env.OSRM_URL||'https://router.project-osrm.org'}={}){
  const cache=new Map()
  let inflight, next=0, retryAfter=0
  const read=(from,to)=>{
    const entry=cache.get(coord(from)+';'+coord(to))
    return entry && entry.expires>now()?entry.value:undefined
  }
  async function load(sources,targets){
    const points=[...sources,...targets]
    const indices=(list,offset)=>list.map((_,i)=>i+offset).join(';')
    const query='sources='+indices(sources,0)+'&destinations='+indices(targets,sources.length)+'&annotations=duration,distance'
    if(next>now())await delay(next-now())
    next=now()+1100
    try{
      const response=await request(origin.replace(/\/$/,'')+'/table/v1/driving/'+points.join(';')+'?'+query,{
        signal:AbortSignal.timeout(3500),redirect:'error',headers:{'User-Agent':'RescueSync/1.0 (hackathon demo)'}
      })
      if(!response.ok)throw Error()
      const data=await response.json()
      if(data.code!=='Ok')throw Error()
      for(const [i,source] of sources.entries()){
        for(const [j,target] of targets.entries()){
          const value=roadCell(data,i,j)
          if(value===undefined)continue
          if(cache.size>=5000)cache.delete(cache.keys().next().value)
          cache.set(source+';'+target,{value,expires:now()+45000})
        }
      }
    }catch{
      // A timeout or rate limit is not evidence that a road is blocked.
      retryAfter=now()+30000
    }
  }
  return async pairs=>{
    if(!pairs.length)return read
    if(inflight)await inflight
    for(const [key,entry] of cache)if(entry.expires<=now())cache.delete(key)
    const sources=new Set(),targets=new Set()
    for(const [from,to] of pairs){
      const a=coord(from),b=coord(to)
      if(!a||!b||cache.has(a+';'+b))continue
      if((!sources.has(a)&&sources.size>=48) || (!targets.has(b)&&targets.size>=48))continue
      sources.add(a)
      targets.add(b)
    }
    if(sources.size && !inflight && now()>=retryAfter){
      inflight=load([...sources],[...targets]).finally(()=>{inflight=null})
      await inflight
    }
    return read
  }
}

export const roadTable=createRoadTable()
