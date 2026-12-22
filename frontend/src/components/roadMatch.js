import {kmLabel} from './distance.js'

export function roadLabel(road,t){
  const time=Math.max(1,Math.round(road.seconds/60))
  return '≈ '+time+t(' min',' मिनट')+' · '+kmLabel(road.metres/1000)+t(' by road',' सड़क से')
}

// A known route takes precedence over an estimate with no road data.
const factors=[
  ['route',(a,b)=>Number(!!b.road)-Number(!!a.road)],
  ['skill',(a,b)=>Number(b.primaryMatch)-Number(a.primaryMatch)],
  ['eta',(a,b)=>a.road&&b.road&&a.road.seconds-b.road.seconds],
  ['roadDistance',(a,b)=>a.road&&b.road&&a.road.metres-b.road.metres],
  ['nearer',(a,b)=>Math.floor(a.km*10)-Math.floor(b.km*10)],
  ['score',(a,b)=>b.score-a.score],
  ['tie',(a,b)=>String(a._id).localeCompare(String(b._id))]
]
export function compareRoadMatches(a,b){
  for(const [,compare] of factors){
    const delta=compare(a,b)
    if(delta)return delta
  }
  return 0
}

export function explainMatch(winner,others,excluded=[]){
  const summary=v=>({name:v.fullName,seconds:v.road?.seconds,metres:v.road?.metres,
    km:Number.isFinite(v.km)?v.km:undefined,detour:!!v.road?.detour})
  const alternatives=others.slice(0,3).map(v=>{
    const reason=v.other&&!winner.other?'busy':factors.find(([,compare])=>compare(winner,v))?.[0]||'tie'
    return {...summary(v),reason}
  })
  return {...summary(winner),primary:winner.primary,matched:winner.primaryMatch,
    redirected:!!winner.other,alternatives:[...alternatives,...excluded.slice(0,2)]}
}
