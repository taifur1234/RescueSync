export const skillNames={
  firstAid:['First aid','प्राथमिक उपचार'], water:['Water rescue','जल बचाव'],
  fire:['Fire response','अग्निशमन'], search:['Search & rescue','खोज व बचाव'],transport:['Transport','परिवहन']
}
const patterns={
  firstAid:/first[\s-]?aid|medical|doctor|nurs|paramedic|\bcpr\b|चिकित्सा|उपचार|डॉक्टर/i,
  water:/swim|boat rescue|water rescue|flood rescue|lifeguard|diver|तैर|जल बचाव|बाढ़ बचाव/i,
  fire:/fire|अग्नि|आग/i,
  search:/search|urban rescue|debris|ndrf|खोज|मलबा/i,
  transport:/driver|driving|ambulance|transport|चालक|वाहन/i
}
const needs={fire:['fire','firstAid'],flood:['water','firstAid'],medical:['firstAid','transport'],collapse:['search','firstAid'],earthquake:['search','firstAid'],other:[]}
export function localReport(text,kind) {
  const type=/collapse|malba|g[iI]r gay|मलब|इमारत गिर/i.test(text)?'collapse':
    /fire|flames|\baag\b|आग/i.test(text)?'fire':
    /flood|drown|baadh|बाढ़|डूब/i.test(text)?'flood':
    /quake|bhukamp|भूकंप/i.test(text)?'earthquake':
    /medical|injur|bleed|unconscious|heart attack|accident|घायल|बेहोश|खून/i.test(text)?'medical':
    Object.hasOwn(needs,kind)?kind:'other'
  const people=Number(text.match(/\b([1-9]\d{0,3})\s*(?:people|persons?|children|log|लोग|बच्चे|व्यक्ति)/i)?.[1])||null
  const danger=/trapped|unconscious|not breathing|drown|fase|phanse|फँस|फंस|बेहोश/i.test(text)
  return {source:'local',kind:type,skills:needs[type],people,priority:danger||['collapse','fire'].includes(type)?'critical':type==='other'?'unknown':'high'}
}
export function withRatings(available,requests){
  const stats=new Map()
  for(const r of requests){
    if(!r.completedBy||!r.feedback?.rating||r.status!=='resolved')continue
    const entry=stats.get(r.completedBy)||{total:0,count:0}
    entry.total+=r.feedback.rating
    entry.count++
    stats.set(r.completedBy,entry)
  }
  return available.map(u=>({...u,reviews:stats.get(u._id)}))
}
export function recommend(ranked,report){
  // Primary skill comes from the incident type, independent of AI list order.
  const primary=needs[report.kind]?.[0]
  const skills=[...new Set([primary,...report.skills].filter(Boolean))]
  return ranked.map(u=>{
    const matches=skills.filter(s=>patterns[s]?.test(u.application?.skills||''))
    const primaryMatch=matches.includes(primary)
    const {total=0,count=0}=u.reviews||{}
    // Neutral prior prevents a single review from dominating recommendations.
    const skillScore=primary
      ? 30*Number(primaryMatch)+5*(matches.length-Number(primaryMatch))/Math.max(1,skills.length-1)
      : 35*matches.length/Math.max(1,skills.length)
    const score=55/(1+u.km/5)+skillScore+2*(total+9)/(count+3)
    return {...u,matches,score,primary,primaryMatch}
  }).sort((a,b)=>b.score-a.score)
}
