import axios from 'axios'

const cache=new Map()
async function read(key,ttl,url,params,parse){
  const cached=cache.get(key)
  if(cached?.until>Date.now())return cached.request
  // Share in-flight upstream requests across dashboards.
  const request=axios.get(url,{params,timeout:9000,maxRedirects:0,maxContentLength:2000000})
    .then(({data})=>parse(data))
  if(cache.size>=250)cache.delete(cache.keys().next().value)
  cache.set(key,{until:Date.now()+ttl,request})
  try{return await request}
  catch(e){if(cache.get(key)?.request===request)cache.delete(key);throw e}
}

export function point(lat,lon){
  if(![lat,lon].every(v=>typeof v==='string'&&/^-?\d+(\.\d+)?$/.test(v)))return null
  if(Math.abs(Number(lat))>90||Math.abs(Number(lon))>180)return null
  return {latitude:Number(lat).toFixed(2),longitude:Number(lon).toFixed(2)}
}

export function forecast({current,hourly,timezone}){
  if(!Number.isFinite(current?.time)||!Number.isFinite(current.temperature_2m)||
    !Array.isArray(hourly?.time)||!timezone)throw Error()
  new Intl.DateTimeFormat('en',{timeZone:timezone})
  const hours=hourly.time.map((time,i)=>({
    time,temp:hourly.temperature_2m[i],code:hourly.weather_code[i],
    rain:[hourly.rain[i],hourly.showers[i]].every(Number.isFinite)?hourly.rain[i]+hourly.showers[i]:null,
    chance:hourly.precipitation_probability[i],gust:hourly.wind_gusts_10m[i]
  })).filter(h=>h.time>current.time).slice(0,12)
  if(!hours.length)throw Error()
  return {current,hours,timezone}
}

export function earthquakes({metadata,features}){
  if(!Number.isFinite(metadata?.generated)||!Array.isArray(features))throw Error()
  const events=[]
  for(const {id,properties:p,geometry} of features){
    const [longitude,latitude,depth]=geometry?.coordinates||[]
    if(p?.type!=='earthquake'||![p.mag,p.time,latitude,longitude].every(Number.isFinite)||p.mag<2.5)continue
    events.push({id,latitude,longitude,depth,time:p.time,mag:p.mag,place:p.place})
  }
  return {generated:metadata.generated,events:events.sort((a,b)=>b.time-a.time)}
}

export async function conditions(req,res){
  const {feed}=req.params
  try{
    if(feed==='earthquakes')return res.json(await read('quakes',60000,
      'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson',{},earthquakes))
    if(feed==='cities'){
      const name=req.query.name?.trim?.()
      if(!name||name.length<2||name.length>80)return res.sendStatus(400)
      return res.json(await read('city:'+name,3600000,'https://geocoding-api.open-meteo.com/v1/search',
        {name,count:5},data=>(data.results||[]).map(({id,name,admin1,country,latitude,longitude})=>({
          id,latitude,longitude,label:[name,admin1,country].filter(Boolean).join(', ')
        }))))
    }
    if(feed!=='weather')return res.sendStatus(404)
    const coords=point(req.query.lat,req.query.lon)
    if(!coords)return res.sendStatus(400)
    return res.json(await read('weather:'+JSON.stringify(coords),300000,'https://api.open-meteo.com/v1/forecast',{
      ...coords,current:'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m,is_day',
      hourly:'temperature_2m,rain,showers,weather_code,precipitation_probability,wind_gusts_10m',
      forecast_hours:13,timezone:'auto',timeformat:'unixtime'
    },forecast))
  }catch{return res.sendStatus(503)}
}
