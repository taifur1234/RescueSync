import {useEffect,useState} from 'react'
import {ArrowUpRight,CloudSun,Tent,UsersRound} from 'lucide-react'
import {Link} from 'react-router-dom'
import {api} from './useAccount.js'
import {useLiveRefresh} from './liveEvents.jsx'

export default function SafetyBrief({t,user,relief}){
  const [family,setFamily]=useState()
  const [revision,refresh]=useState(0)
  const [weather,setWeather]=useState()
  useLiveRefresh(['family'],()=>refresh(n=>n+1))
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    api.get('/auth/family',{signal}).then(({data})=>{
      if(!signal.aborted)setFamily(data.filter(r=>r.accepted&&r.name))
    }).catch(()=>{if(!signal.aborted)setFamily(null)})
    return ()=>controller.abort()
  },[revision])
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    async function load(){
      try{
        const place=user.city?(await api.get('/auth/conditions/cities',{params:{name:user.city},signal})).data[0]:{latitude:28.61,longitude:77.21}
        if(!place)throw Error()
        const {data}=await api.get('/auth/conditions/weather',{params:{lat:place.latitude.toFixed(2),lon:place.longitude.toFixed(2)},signal})
        const c=data.current
        if(!Number.isFinite(c.temperature_2m)||Date.now()-c.time*1000>3600000)throw Error()
        if(!signal.aborted)setWeather({label:place.label,temp:Math.round(c.temperature_2m)})
      }catch{if(!signal.aborted)setWeather(null)}
    }
    load()
    const timer=setInterval(load,300000)
    return ()=>{controller.abort();clearInterval(timer)}
  },[user.city])
  const help=family?.filter(r=>r.theirs?.state==='help').length
  const safe=family?.filter(r=>r.theirs?.state==='safe').length
  const city=user.city?.split(',').at(-1).trim()
  const free=relief?.shelters.filter(s=>s.open&&s.capacity>s.occupied&&(!city||s.city.toLowerCase()===city.toLowerCase()))
  return <section className="grid min-w-0 divide-y divide-slate-200 ui-surface px-5 sm:px-6">
    {[
      ['family',UsersRound,t('Family check-in','परिवार की स्थिति'),help?help+t(' need help',' को मदद चाहिए'):family?.length?safe+' / '+family.length+t(' marked safe',' सुरक्षित'):family?t('Invite family','परिवार को जोड़ें'):t('View updates','स्थिति देखें')],
      ['relief',Tent,t('Shelters','आश्रय'),free?.length?free.length+' · '+(city||t('All areas','सभी क्षेत्र'))+(free.every(s=>s.demo)?t(' · Demo',' · डेमो'):t(' · Space available',' · जगह उपलब्ध')):t('Find nearby shelters','नज़दीकी आश्रय खोजें')],
      ['weather',CloudSun,t('Weather & earthquakes','मौसम और भूकंप'),weather?weather.temp+'°C · '+(weather.label||t('New Delhi (default)','नई दिल्ली (डिफ़ॉल्ट)')):t('View conditions','मौसम देखें')]
    ].map(([key,Icon,label,value])=><Link to={'#'+key} key={key} className="group flex min-h-21 items-center gap-3 py-3 hover:text-rust">
      <Icon className="shrink-0 text-rust" size={22}/>
      <span className="min-w-0 flex-1 text-sm font-extrabold">{label}<span className={'mt-1 block truncate text-sm font-semibold '+(key==='family'&&help?'text-red-800':'text-slate-600')}>{value}</span></span>
      <ArrowUpRight className="shrink-0 text-slate-500 group-hover:text-rust" size={17}/>
    </Link>)}
  </section>
}
