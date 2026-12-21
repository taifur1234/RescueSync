import {kmLabel} from './distance.js'

export function roadLabel(road,t){
  const time=Math.max(1,Math.round(road.seconds/60))
  return '≈ '+time+t(' min',' मिनट')+' · '+kmLabel(road.metres/1000)+t(' by road',' सड़क से')
}

// A known route takes precedence over an estimate with no road data.
export function compareRoadMatches(a,b){
  return Number(!!b.road)-Number(!!a.road) ||
    Number(b.primaryMatch)-Number(a.primaryMatch) ||
    (a.road && b.road && (a.road.seconds-b.road.seconds || a.road.metres-b.road.metres)) ||
    Math.floor(a.km*10)-Math.floor(b.km*10) || b.score-a.score ||
    String(a._id).localeCompare(String(b._id))
}
