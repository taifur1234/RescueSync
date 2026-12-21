export function metrics(requests,users,days,now=new Date()){
  const start=new Date(now)
  start.setHours(0,0,0,0)
  start.setDate(start.getDate()-days+1)
  const trend=Array.from({length:days},(_,i)=>{
    const at=new Date(start)
    at.setDate(start.getDate()+i)
    return {at,count:0}
  })
  const buckets=new Map(trend.map(d=>[d.at.toDateString(),d]))
  const people=new Map(users.map(u=>[u._id,u]))
  const categories=new Map(),areas=new Map(),locations=new Map(),responders=new Map()
  const inc=(map,key)=>map.set(key,(map.get(key)||0)+1)
  let total=0,resolved=0,cancelled=0,response=0,accepted=0
  for(const r of requests){
    const created=new Date(r.createdAt)
    const day=buckets.get(created.toDateString())
    if(!day||created>now)continue
    day.count++
    total++
    inc(categories,r.kind)
    const city=people.get(r.owner)?.city?.trim()
    if(city)inc(areas,city.toLowerCase())
    if(Number.isFinite(r.latitude)&&Number.isFinite(r.longitude)){
      inc(locations,r.latitude.toFixed(1)+'°, '+r.longitude.toFixed(1)+'°')
    }
    const first=r.history?.find(h=>h.status==='accepted')
    const elapsed=Date.parse(first?.at)-created
    if(elapsed>=0){response+=elapsed;accepted++}
    if(r.status==='cancelled')cancelled++
    if(r.status!=='resolved')continue
    resolved++
    if(!r.completedBy)continue
    const v=responders.get(r.completedBy)||{id:r.completedBy,name:people.get(r.completedBy)?.fullName,count:0,stars:0,ratings:0}
    v.count++
    if(r.feedback?.rating){v.stars+=r.feedback.rating;v.ratings++}
    responders.set(v.id,v)
  }
  const sorted=map=>[...map].sort((a,b)=>b[1]-a[1])
  return {total,resolved,cancelled,active:total-resolved-cancelled,accepted,
    minutes:accepted?response/60000/accepted:null,rate:total>cancelled?100*resolved/(total-cancelled):null,
    trend,categories:sorted(categories),areas:sorted(areas),locations:sorted(locations),responders:[...responders.values()].sort((a,b)=>b.count-a.count)}
}
