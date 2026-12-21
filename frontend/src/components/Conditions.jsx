import {useEffect,useRef,useState} from 'react'
import {Activity,ArrowUpRight,Cloud,CloudFog,CloudLightning,CloudRain,CloudSun,Crosshair,Droplets,MapPin,Moon,RefreshCw,Search,Snowflake,Sun,Wind,TriangleAlert} from 'lucide-react'
import {api} from './useAccount.js'
import {condition,reports,watch} from './conditions.js'
import RescueMap from './RescueMap.jsx'

const panel='ui-panel'
const button='ui-button '
const source='font-bold text-rust underline underline-offset-4'
const sky={
  clear:[Sun,'Clear','साफ'],cloud:[Cloud,'Cloudy','बादल'],fog:[CloudFog,'Fog','कोहरा'],
  rain:[CloudRain,'Rain','बारिश'],storm:[CloudLightning,'Thunderstorm','आंधी व गरज'],
  snow:[Snowflake,'Snow','बर्फ़बारी'],unknown:[CloudSun,'Conditions unavailable','मौसम उपलब्ध नहीं']
}
const labels={
  rain:['Heavy rain','तेज़ बारिश',' mm/h'],heat:['High heat','अत्यधिक गर्मी','°C'],
  cold:['Freezing temperature','कड़ाके की ठंड','°C'],gust:['Strong gusts','तेज़ झोंके',' km/h'],
  storm:['Thunderstorm','आंधी व गरज','']
}
const number=(v,suffix='')=>Number.isFinite(v)?Math.round(v)+suffix:'—'
const base='/auth/conditions/'
const coords=p=>p.latitude.toFixed(2)+', '+p.longitude.toFixed(2)
function useFeed(path,interval,revision){
  const [state,set]=useState({})
  useEffect(()=>{
    const controller=new AbortController()
    let timer
    async function load(){
      set(old=>({...old,pending:true}))
      try{
        const {data}=await api.get(base+path,{signal:controller.signal})
        if(!controller.signal.aborted)set({path,data})
      }catch{
        if(!controller.signal.aborted)set(old=>({...old,path,data:path===old.path?old.data:null,failed:true,pending:false}))
      }finally{
        if(!controller.signal.aborted)timer=setTimeout(load,interval)
      }
    }
    load()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[path,interval,revision])
  return state.path===path?state:{pending:true}
}

function Location({t,choose}){
  const [query,setQuery]=useState('')
  const [places,setPlaces]=useState([])
  const [status,setStatus]=useState('')
  const action=useRef(null)
  function reset(){
    action.current?.abort()
    action.current=null
    setStatus('')
    setPlaces([])
  }
  useEffect(()=>()=>action.current?.abort(),[])
  async function search(e){
    e.preventDefault()
    reset()
    if(query.trim().length<2)return setStatus('short')
    const controller=action.current=new AbortController()
    setStatus('search')
    try{
      const {data}=await api.get(base+'cities',{params:{name:query.trim()},signal:controller.signal})
      if(controller.signal.aborted)return
      setPlaces(data)
      setStatus(data.length?'':'empty')
    }catch{if(!controller.signal.aborted)setStatus('error')}
  }
  function locate(){
    reset()
    const controller=action.current=new AbortController()
    setStatus('gps')
    const failed=()=>{if(!controller.signal.aborted)setStatus('denied')}
    if(!navigator.geolocation)return failed()
    navigator.geolocation.getCurrentPosition(({coords:c})=>{
      if(!controller.signal.aborted)choose({latitude:c.latitude,longitude:c.longitude,gps:true})
    },failed,{timeout:10000,maximumAge:60000})
  }
  const messages={short:['Enter at least two letters.','कम से कम दो अक्षर लिखें।'],search:['Searching…','खोज जारी…'],gps:['Locating…','स्थान खोज रहे हैं…'],
    denied:['Location unavailable. Search a city or tap the map.','शहर खोजें या मानचित्र पर जगह चुनें।'],
    empty:['No cities found. Try a different spelling.','शहर नहीं मिला। नाम जाँचें।'],error:['Search unavailable. Try the map.','खोज उपलब्ध नहीं है। मानचित्र इस्तेमाल करें।']}
  return <div className="w-full min-w-0 lg:max-w-md">
    <form onSubmit={search} className="flex flex-wrap items-center gap-2">
      <div className="flex min-w-40 flex-1 items-center ui-filter pr-0">
        <input type="search" value={query} maxLength={80} onChange={e=>{reset();setQuery(e.target.value)}} className="min-w-0 flex-1 outline-none!" placeholder={t('Search city','शहर खोजें')} aria-label={t('Search city','शहर खोजें')}/>
        <button className="grid size-11 place-items-center text-rust" aria-label={t('Find cities','शहर ढूँढें')}><Search size={18}/></button>
      </div>
      <button type="button" onClick={locate} className={button+'ui-primary'}><Crosshair size={17}/>{t('Use GPS','GPS लें')}</button>
    </form>
    {status&&<p role="status" className="mt-2 text-sm">{t(...messages[status])}</p>}
    {places.length>0&&<div className="mt-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">{places.map(p=>
      <button key={p.id} onClick={()=>choose(p)} className="block min-h-11 w-full px-3 py-2 text-left text-sm font-bold hover:bg-paper">{p.label}</button>)}</div>}
  </div>
}

function Weather({data,t,stale}){
  const {current:c,hours,timezone}=data
  const clock=time=>new Date(time*1000).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:timezone})
  const [Symbol,en,hi]=sky[condition(c.weather_code)]
  const Icon=c.is_day===0&&Symbol===Sun?Moon:Symbol
  const [later,setLater]=useState(false)
  const series=hours.slice(later?6:0,later?12:6)
  const signals=watch(data)
  return <>
    <div className="relative isolate overflow-hidden rounded-3xl bg-ink p-5 text-white sm:p-7">
      <svg viewBox="0 0 420 240" aria-hidden="true" className="pointer-events-none absolute -top-6 -right-14 -z-10 w-96 max-w-[93%] text-flare">
        <defs><radialGradient id="sky-glow"><stop stopColor="#ba460c"/><stop offset="1" stopColor="#211e1b"/></radialGradient></defs>
        <ellipse cx="275" cy="118" rx="145" ry="117" fill="url(#sky-glow)"/>
        {[48,66,85,106,130,157].map(r=><circle key={r} cx="275" cy="118" r={r} fill="none" stroke="currentColor" opacity=".28"/>)}
      </svg>
      <div className="flex items-center justify-between gap-2">
        <div><p className="text-sm font-bold text-orange-100">{t('Model time','मॉडल का समय')} · {clock(c.time)}</p>
          <p className="my-2 text-6xl font-extrabold tracking-tighter sm:text-7xl">{number(c.temperature_2m,'°')}<span className="text-3xl">C</span></p>
          <p className="text-lg font-bold">{t(en,hi)}</p>
        </div><Icon aria-hidden="true" className="size-16 text-paper sm:mr-10 sm:size-24" strokeWidth={1.4}/>
      </div>
      <dl className="mt-5 flex flex-wrap justify-between gap-3 border-t border-white/20 pt-4 text-sm">
        {[[t('Feels like','महसूस'),c.apparent_temperature,'°C'],[t('Humidity','नमी'),c.relative_humidity_2m,'%'],[t('Wind','हवा'),c.wind_speed_10m,' km/h']].map(([label,value,unit])=>
          <div key={unit}><dt className="text-orange-100">{label}</dt><dd className="mt-1 text-lg font-bold">{number(value,unit)}</dd></div>)}
      </dl>
    </div>
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="text-lg font-extrabold">{t('Hourly outlook','प्रति घंटे का पूर्वानुमान')}</h3>
        {hours.length>6&&<button className={button+'ui-secondary'} onClick={()=>setLater(!later)}>{later?t('First 6 hours','पहले 6 घंटे'):t('Hours 7–12','7–12 घंटे')}</button>}
      </div>
      <p className="mb-4 text-xs text-slate-600">{timezone} · {t('Precipitation chance','वर्षा की संभावना')}</p>
      <div className="grid grid-cols-3 gap-y-5 min-[520px]:grid-cols-6">
        {series.map(h=>{
          const [Glyph,a,b]=sky[condition(h.code)]
          return <div key={h.time} className="grid justify-items-center gap-2 text-sm font-bold tabular-nums">
            <span className="text-xs text-slate-600">{clock(h.time)}</span>
            <Glyph size={21} aria-label={t(a,b)} className="text-rust"/>
            <span>{number(h.temp,'°')}</span>
            <span className="inline-flex items-center gap-1 text-xs text-sky-900"><Droplets size={13}/>{number(h.chance,'%')}</span>
          </div>
        })}
      </div>
    </div>
    <div className={panel}>
      <h3 className="flex items-center gap-2 text-lg font-extrabold"><Wind size={21} className="text-rust"/>{t('Weather watch','मौसम संकेत')}</h3>
      {stale?<p className="mt-3 text-sm">{t('Signals paused until data refreshes.','ताज़ा जानकारी आने तक संकेत रुके हैं।')}</p>:
        signals.map(({key,time,value})=><div key={key} className="mt-3 flex items-center gap-3 rounded-xl bg-paper p-3 text-sm font-bold text-rust">
          <TriangleAlert size={19}/><span>{t(labels[key][0],labels[key][1])} · {time?clock(time):t('Now','अभी')} {key!=='storm'&&number(value,labels[key][2])}</span>
        </div>)}
      {!stale&&!signals.length&&<p className="mt-2 text-sm">{t('No thresholds crossed in available readings.','उपलब्ध आँकड़ों में कोई सीमा पार नहीं हुई।')}</p>}
      <p className="mt-3 text-xs leading-5 text-slate-600">{t('12-hour model estimates only. Check official local warnings.','सिर्फ़ 12 घंटे के मॉडल अनुमान। स्थानीय आधिकारिक चेतावनियाँ देखें।')}</p>
      <details className="text-sm"><summary className="flex min-h-11 items-center font-bold text-rust">{t('How signals work','संकेत कैसे बनते हैं')}</summary>
        {t('RescueSync flags rain ≥10 mm in an hour, temperature ≥40°C or ≤0°C, gusts ≥60 km/h and forecast thunderstorms.','RescueSync एक घंटे में ≥10 मिमी बारिश, ≥40°C या ≤0°C तापमान, ≥60 किमी/घंटा के झोंके और गरज वाले तूफ़ान दिखाता है।')}
      </details>
      <a href="https://open-meteo.com/" className={source+' text-xs'}>Open-Meteo · GeoNames</a>
    </div>
  </>
}

function FeedStatus({feed,stale,t}){
  if(feed.failed||stale)return <p role="alert" className="rounded-xl bg-orange-100 p-3 text-sm font-bold text-orange-950">{feed.data?t('Older data shown. Check the source time.','पुराने आँकड़े। स्रोत का समय देखें।'):t('Feed unavailable. Retry with Refresh.','जानकारी उपलब्ध नहीं है। रीफ़्रेश करें।')}</p>
  if(!feed.data)return <p role="status" className="p-4 text-sm">{t('Loading…','लोड हो रहा है…')}</p>
}

function Seismic({t,feed,nearby,all,stale}){
  const [world,setWorld]=useState(false)
  const [limit,setLimit]=useState(4)
  const rows=world?all:nearby
  const date=ms=>new Date(ms).toISOString().slice(5,16).replace('T',' ')+' UTC'
  return <div className={panel}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-lg font-extrabold"><Activity className="text-rust" size={20}/>{t('Earthquakes','भूकंप')}</h3>
      <a href="https://earthquake.usgs.gov/earthquakes/map/" className={source+' inline-flex min-h-11 items-center gap-1 text-sm'}>USGS <ArrowUpRight size={14}/></a>
    </div>
    <p className="mb-3 text-xs text-slate-600">M2.5+ · {t('Past 24 hours','पिछले 24 घंटे')} {feed.data&&' · '+date(feed.data.generated)}</p>
    <FeedStatus feed={feed} stale={stale} t={t}/>
    {feed.data&&<>
      <div className="my-3 grid grid-cols-2 rounded-2xl bg-slate-100 p-1">
        {[[false,t('Within 500 km','500 किमी में'),nearby],[true,t('Worldwide','दुनिया भर में'),all]].map(([mode,label,events])=>
          <button key={label} aria-pressed={world===mode} className="min-h-11 rounded-xl px-1 text-xs font-extrabold text-slate-600 aria-pressed:bg-white aria-pressed:text-rust aria-pressed:shadow-sm sm:text-sm" onClick={()=>{setWorld(mode);setLimit(4)}}>{label} ({events.length})</button>)}
      </div>
      {!rows.length&&!stale&&!feed.failed&&<p className="py-3 text-sm">{t('No matching events reported by USGS.','USGS में ऐसी कोई घटना दर्ज नहीं है।')}</p>}
      <ul className="divide-y divide-slate-200">{rows.slice(0,limit).map(event=>
        <li key={event.id}><a className="flex items-center gap-3 py-4 hover:text-rust" href={'https://earthquake.usgs.gov/earthquakes/eventpage/'+encodeURIComponent(event.id)} target="_blank" rel="noreferrer">
          <span className="shrink-0 rounded-xl bg-paper px-2 py-3 text-sm font-extrabold tabular-nums text-rust">M{event.mag.toFixed(1)}</span>
          <div className="min-w-0 flex-1"><span className="block text-sm font-extrabold">{event.place||coords(event)}</span>
            <span className="mt-1 block text-xs leading-5 text-slate-600">{date(event.time)} · {number(event.km,' km')} · {t('Depth','गहराई')} {number(event.depth,' km')}</span>
          </div><ArrowUpRight size={16} className="shrink-0"/>
        </a></li>)}</ul>
      {limit<rows.length&&<button className={button+' w-full bg-paper text-rust'} onClick={()=>setLimit(n=>n+6)}>{t('Show more events','और घटनाएँ देखें')}</button>}
    </>}
  </div>
}

export default function Conditions({t}){
  const [point,setPoint]=useState({latitude:28.61,longitude:77.21,initial:true})
  const [revision,refresh]=useState(0)
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    const id=setInterval(()=>setNow(Date.now()),30000)
    return ()=>clearInterval(id)
  },[])
  const location=point.initial?t('New Delhi, India (default)','नई दिल्ली, भारत (डिफ़ॉल्ट)'):point.gps?t('GPS location','GPS स्थान'):point.label||coords(point)
  const weather=useFeed('weather?lat='+point.latitude.toFixed(2)+'&lon='+point.longitude.toFixed(2),300000,revision)
  const feed=useFeed('earthquakes',60000,revision)
  const oldWeather=now-weather.data?.current.time*1000>3600000
  const oldQuakes=now-feed.data?.generated>900000
  const all=reports(feed.data?.events||[],point,Math.max(now,feed.data?.generated||0))
  const nearby=all.filter(e=>e.km<=500)
  const signals=weather.data&&!oldWeather&&!weather.failed?watch(weather.data):[]
  const pins=[{...point,id:coords(point),here:true,label:location},
    ...nearby.map(e=>({...e,label:'M'+e.mag+' · '+(e.place||coords(e))}))]
  return <section className="my-6 min-w-0 wrap-anywhere">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0 flex-1 basis-64">
        <h2 className="ui-page-title">{t('Weather & earthquakes','मौसम और भूकंप')}</h2>
        <div className="mt-2 flex flex-wrap items-center gap-x-3">
          <span className="flex min-w-0 items-center gap-1.5 text-sm font-bold text-rust"><MapPin size={17} className="shrink-0"/>{location}</span>
          <button disabled={weather.pending||feed.pending} onClick={()=>refresh(n=>n+1)} className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-slate-600"><RefreshCw size={15} className={weather.pending||feed.pending?'motion-safe:animate-spin':''}/>{t('Refresh','रीफ़्रेश')}</button>
        </div>
      </div>
      <Location key={coords(point)+location} t={t} choose={setPoint}/>
    </div>
    {signals.length>0&&<div role="status" className="mb-4 flex items-start gap-3 rounded-2xl border border-orange-200 bg-paper p-4 text-sm text-rust">
      <TriangleAlert size={20} className="shrink-0"/>
      <div><strong>{t('12-hour forecast','12 घंटे का पूर्वानुमान')} · {signals.map(({key})=>t(labels[key][0],labels[key][1])).join(' · ')}</strong>
        <p className="mt-1 text-xs text-ink">{t('Model estimates only. Check official local warnings.','केवल मॉडल अनुमान। स्थानीय आधिकारिक चेतावनियाँ देखें।')}</p>
      </div>
    </div>}
    <div className="grid items-start gap-5 lg:grid-cols-[.95fr_1.05fr]">
      <div className="min-w-0 space-y-4">
        <FeedStatus feed={weather} stale={oldWeather} t={t}/>
        {weather.data&&<Weather key={coords(point)} t={t} data={weather.data} stale={oldWeather||weather.failed}/>}
      </div>
      <div className="min-w-0 space-y-4">
        <div className={panel}>
          <h3 className="text-lg font-extrabold">{t('Explore the area','आसपास देखें')}</h3>
          <p className="mt-1 text-sm text-slate-600">{t('Tap the map for a local forecast.','स्थानीय पूर्वानुमान के लिए मानचित्र पर टैप करें।')}</p>
          <RescueMap t={t} weather large points={pins} pick={setPoint}/>
          <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs font-bold text-rust"><span>● {t('Forecast point','मौसम स्थान')}</span><span>◎ {t('Quakes within 500 km','500 किमी के अंदर भूकंप')}</span></div>
        </div>
        <Seismic {...{t,feed,nearby,all}} stale={oldQuakes}/>
      </div>
    </div>
  </section>
}
