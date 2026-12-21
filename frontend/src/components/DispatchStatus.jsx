import {useEffect,useState} from 'react'
import {RadioTower,Timer} from 'lucide-react'
import {roadLabel} from './roadMatch.js'
import {kmLabel} from './distance.js'

export default function DispatchStatus({row,t}){
  const end=row.status==='submitted' && row.offerUntil ? Date.parse(row.offerUntil):0
  const [now,setNow]=useState(Date.now)
  useEffect(()=>{
    if(!end)return
    const timer=setInterval(()=>setNow(Date.now()),1000)
    return ()=>clearInterval(timer)
  },[end])
  const estimate=row.dispatchEstimate
  const summary=estimate && <p className="my-2 text-sm font-bold text-rust">
    {estimate.detour?t('Replanned route','बदला हुआ मार्ग'):t('At assignment','आवंटन के समय')} · {estimate.mode==='road'?roadLabel(estimate,t):
      kmLabel(estimate.metres/1000)+t(' straight line · Route unverified',' सीधी दूरी · रास्ते की पुष्टि बाकी')}
  </p>
  if(['accepted','enRoute'].includes(row.status))return summary||null
  if(row.status!=='submitted'||(!end&&!row.automatic))return null
  const left=Math.max(0,Math.ceil((end-now)/1000))
  return <>{summary}<div className="my-3 flex min-w-0 items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-white">
    {end?<Timer size={20} className="shrink-0 text-orange-300"/>:<RadioTower size={20} className="shrink-0 text-orange-300"/>}
    <div className="min-w-0 flex-1 font-semibold">
      {end ? left?t('Waiting for acceptance','स्वीकृति की प्रतीक्षा'):t('Checking assignment…','कार्य जाँच रहे हैं…')
      :row.escalated?t('No nearby match yet. Admin alerted.','पास में कोई उपलब्ध नहीं। एडमिन को सूचना भेजी।')
      :t('Finding a nearby volunteer…','नज़दीकी स्वयंसेवक खोज रहे हैं…')}
      {!!end&&<div className="mt-2 h-1 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-orange-300 motion-safe:transition-all" style={{width:Math.min(100,left/30*100)+'%'}}/></div>}
    </div>
    {!!end&&<strong className="text-lg tabular-nums">{left}s</strong>}
  </div></>
}
