import {compareUrgency} from './dispatchPriority.js'
import {compareRoadMatches} from './roadMatch.js'

// Fictional Indore drill. Positions are diagram coordinates, edge costs are minutes.
export const places=[
  ['Rajwada','राजवाड़ा',232,229],['Vijay Nagar','विजय नगर',535,84],
  ['Palasia','पलासिया',478,227],['Malharganj','मल्हारगंज',118,165],
  ['Bhawarkuan','भँवरकुआँ',300,366],['Bengali Sq','बंगाली चौराहा',623,317],
  ['Pardesipura','परदेशीपुरा',327,86],['Rau','राऊ',83,369],
  ['Geeta Bhawan','गीता भवन',407,312],['Khajrana','खजराना',634,166],
  ['West base','पश्चिम केंद्र',87,273],['North base','उत्तर केंद्र',424,144],
  ['East base','पूर्व केंद्र',561,377]
]
export const roads=[
  [10,0,3],[10,3,3],[3,0,4],[3,6,6],[0,6,4],[0,4,4],[0,8,5],[0,2,7],
  [6,11,3],[11,1,3],[11,2,3],[1,9,4],[2,9,4],[2,8,3],[2,5,4],[5,9,4],
  [8,12,4],[12,5,2],[4,8,3],[4,7,6],[7,10,3],[4,10,6],[12,2,4]
]
export const units=[
  {id:'A',base:10,skill:'water',color:'#a53505',name:['Water rescue','जल बचाव']},
  {id:'B',base:11,skill:'medical',color:'#00665b',name:['Medical','चिकित्सा']},
  {id:'C',base:12,skill:'fire',color:'#354da0',name:['Fire response','अग्निशमन']}
]
const reports=[
  ['critical','water',4,'Flooded homes','घरों में बाढ़'],
  ['critical','medical',4,'Crash injuries','दुर्घटना में घायल'],
  ['high','fire',4,'Smoke reported','धुएँ की सूचना'],
  ['high','water',4,'Rising water','बढ़ता जलस्तर'],
  ['high','medical',3,'Injured rider','घायल चालक'],
  ['normal','water',3,'Evacuation','निकासी'],
  ['normal','medical',3,'First aid','प्राथमिक उपचार'],
  ['low','water',2,'Supply delivery','राहत सामग्री'],
  ['normal','fire',3,'Electrical hazard','बिजली का खतरा'],
  ['critical','fire',4,'Warehouse fire','गोदाम में आग']
]
export const events=[1,2,18]
export const duration=50
export const isClosed=minute=>minute>=events[1]&&minute<events[2]

// Dijkstra over the drill network. The first link closes before the first departure.
export function route(start,end,closed){
  const costs=places.map(()=>Infinity),prev=[],left=new Set(places.keys())
  costs[start]=0
  while(left.size){
    const u=[...left].sort((a,b)=>costs[a]-costs[b])[0]
    if(u===end||!Number.isFinite(costs[u]))break
    left.delete(u)
    roads.forEach(([a,b,c],index)=>{
      if(closed&&index===0)return
      const v=u===a?b:u===b?a:null
      if(left.has(v)&&costs[u]+c<costs[v]){
        costs[v]=costs[u]+c
        prev[v]=u
      }
    })
  }
  if(!Number.isFinite(costs[end]))return null
  const path=[]
  for(let i=end;i!==undefined;i=prev[i])path.unshift({node:i,at:costs[i]})
  return {path,minutes:costs[end]}
}

function reportOrder(a,b){
  return a.createdAt-b.createdAt||a.id-b.id
}

function meanResponse(jobs){
  return jobs.length?jobs.reduce((n,c)=>n+c.arrival-c.createdAt,0)/jobs.length:null
}

export function sharedResponse(first,second){
  const cutoff=Math.min(first.time,second.time)
  const common=first.cases.filter(c=>c.arrival<=cutoff&&second.cases[c.id].arrival<=cutoff)
  return {count:common.length,means:[meanResponse(common),meanResponse(common.map(c=>second.cases[c.id]))]}
}

export function buildDrill(policy='adaptive'){
  if(!['fixed','adaptive'].includes(policy))throw new Error('Unknown dispatch policy')
  const fixed=policy==='fixed'
  const cases=reports.map(([priority,skill,service,en,hi],i)=>({
    id:i,_id:String(i),createdAt:i===9?events[0]:0,priority,skill,service,name:[en,hi],status:'scheduled'
  }))
  const teams=units.map(unit=>({...unit,node:unit.base,job:null}))
  const log=[],frames=[]
  for(let time=0;time<=duration;time++){
    const logEvent=(type,team,job)=>log.push({time,type,team:team?.id,job:job?.id})
    const closed=isClosed(time)
    if(time===events[1]||time===events[2])logEvent(closed?'closure':'reopen')
    for(const team of teams){
      const job=cases[team.job]
      if(!job)continue
      if(job.done===time){
        job.status='resolved'
        team.job=null
        logEvent('resolved',team,job)
      }else if(job.arrival===time){
        team.node=job.id
        job.status='onsite'
        logEvent('arrived',team,job)
      }
    }
    for(const job of cases.filter(c=>c.createdAt===time)){
      job.status='waiting'
      if(time>0)logEvent('critical',null,job)
    }
    for(const job of cases.filter(c=>c.status==='waiting').sort(fixed?reportOrder:compareUrgency)){
      const options=teams.flatMap(team=>{
        const old=cases[team.job]
        if(fixed&&(old||team.skill!==job.skill))return []
        if(old && !(job.priority==='critical'&&old.priority!=='critical'&&old.status==='offered'))return []
        const trip=route(team.node,job.id,closed)
        return trip?[{team,old,_id:team.id,trip,primaryMatch:job.skill===team.skill,
          road:{seconds:trip.minutes*60,metres:0},km:0,score:0}]:[]
      }).sort((a,b)=>Number(!!a.old)-Number(!!b.old)||compareRoadMatches(a,b))
      if(!options.length)continue
      const {team,old,trip}=options[0]
      if(old){
        Object.assign(old,{status:'waiting',team:null,trip:null,depart:null})
        logEvent('released',team,old)
      }
      team.job=job.id
      Object.assign(job,{team:team.id,status:'offered',trip,depart:time+2})
      logEvent('assigned',team,job)
    }
    for(const team of teams){
      const job=cases[team.job]
      if(job?.status!=='offered'||job.depart!==time)continue
      const trip=route(team.node,job.id,closed)
      if(trip.minutes!==job.trip.minutes)logEvent('reroute',team,job)
      Object.assign(job,{trip,status:'travel',arrival:time+trip.minutes,done:time+trip.minutes+job.service})
      logEvent('departed',team,job)
    }
    const reached=cases.filter(c=>c.arrival<=time)
    const critical=reached.filter(c=>c.priority==='critical')
    frames.push({time,closed,teams:teams.map(t=>({...t})),cases:cases.map(c=>({...c})),log:log.slice(),
      unserved:cases.filter(c=>c.createdAt<=time).length-reached.length,
      resolved:cases.filter(c=>c.status==='resolved').length,
      reached:reached.length,average:meanResponse(reached),
      criticalReached:critical.length,criticalAverage:meanResponse(critical)})
  }
  return frames
}

// Each snapshot owns the minute starting at its timestamp.
export function workload(history,minute){
  return units.map(({id},index)=>{
    const totals={offered:0,travel:0,onsite:0,idle:0}
    for(let i=0;i<minute;i++){
      const frame=history[i]
      const job=frame.cases[frame.teams[index].job]
      totals[job?.status??'idle']++
    }
    return {id,...totals,resolved:history[minute].cases.filter(c=>c.team===id&&c.status==='resolved').length}
  })
}

export function position(team,job,time){
  const point=i=>places[i].slice(2)
  if(job?.status!=='travel')return point(team.node)
  const elapsed=time-job.depart
  const path=job.trip.path
  const i=path.findIndex(p=>p.at>elapsed)
  if(i<0)return point(job.id)
  if(!i)return point(team.node)
  const a=path[i-1],b=path[i],f=(elapsed-a.at)/(b.at-a.at)
  return point(a.node).map((v,k)=>v+(point(b.node)[k]-v)*f)
}
