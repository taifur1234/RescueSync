import {distance} from './distance.js'

export function watch({current,hours}){
  const list=[]
  const add=(key,field,check,now)=>{
    const first=hours.find(h=>Number.isFinite(h[field])&&check(h[field]))
    if(Number.isFinite(now)&&check(now))list.push({key,time:null,value:now})
    else if(first)list.push({key,time:first.time,value:first[field]})
  }
  add('rain','rain',v=>v>=10)
  add('heat','temp',v=>v>=40,current.temperature_2m)
  add('cold','temp',v=>v<=0,current.temperature_2m)
  add('gust','gust',v=>v>=60)
  add('storm','code',v=>[95,96,99].includes(v),current.weather_code)
  return list
}

export function reports(events,point,now){
  return events.filter(e=>e.time<=now&&now-e.time<=86400000)
    .map(e=>({...e,km:distance(point,e)}))
}

export function condition(code){
  if(code===0)return 'clear'
  if([1,2,3].includes(code))return 'cloud'
  if([45,48].includes(code))return 'fog'
  if([71,73,75,77,85,86].includes(code))return 'snow'
  if([95,96,99].includes(code))return 'storm'
  if(code>=51&&code<=82)return 'rain'
  return 'unknown'
}
