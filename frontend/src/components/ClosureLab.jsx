import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowLeft,Construction,MapPin,RotateCcw,Truck,Trash2} from 'lucide-react'
import RescueMap from './RescueMap.jsx'
import {createPlanner,halfway} from './closureRouting.js'
import {kmLabel,distance} from './distance.js'
import {api} from './useAccount.js'

function DispatchControls({zones,load,t}){
  const [live,setLive]=useState(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  useEffect(()=>{
    if(busy)return
    const controller=new AbortController()
    async function check(){
      try{
        const {data}=await api.get('/auth/admin/closures',{signal:controller.signal})
        if(!controller.signal.aborted&&Array.isArray(data.zones))setLive(data)
      }catch{if(!controller.signal.aborted)setLive(null)}
    }
    check()
    const timer=setInterval(check,10000)
    return ()=>{controller.abort();clearInterval(timer)}
  },[busy])
  async function publish(next){
    const question=next.length?t('Replace active closures for 15 minutes? This can change pending volunteer offers.','15 मिनट के लिए सक्रिय बंदी बदलें? लंबित कार्य दूसरे स्वयंसेवकों को मिल सकते हैं।'):
      t('Clear all active closures for dispatch?','आवंटन के लिए सभी बंद सड़कें खोलें?')
    if(!live||busy||!window.confirm(question))return
    setBusy(true)
    setError(false)
    try{
      const {data}=await api.post('/auth/admin/closures',{zones:next,version:live.version})
      setLive(data)
    }catch{setError(true)}
    finally{setBusy(false)}
  }
  return <section className="ui-surface space-y-3 p-5">
    <h2 className="font-extrabold">{t('Automatic dispatch','स्वतः आवंटन')}</h2>
    <p role="status" className="text-sm font-semibold">{!live?t('Checking active closures…','सक्रिय बंदी जाँच रहे हैं…'):
      live.zones.length?t('Active closures','सक्रिय बंदी')+' · '+live.zones.length+' · '+t('Until ','समाप्ति ')+new Date(live.expiresAt).toLocaleTimeString():
      t('No active closures','कोई सक्रिय बंदी नहीं')}</p>
    <p className="text-sm text-slate-600">{t('Only apply verified closures. Pending offers are reviewed automatically. Accepted tasks stay assigned.','केवल पुष्टि की गई बंदी लागू करें। लंबित प्रस्तावों की स्वतः समीक्षा होगी। स्वीकृत कार्य नहीं बदलेंगे।')}</p>
    {error&&<p role="alert" className="text-sm text-red-800">{t('Update not confirmed. Review active closures and retry.','बदलाव की पुष्टि नहीं हुई। सक्रिय बंदी जाँचकर फिर प्रयास करें।')}</p>}
    <button disabled={!live||!zones.length||busy} className="ui-button ui-primary w-full" onClick={()=>publish(zones)}>{t('Apply to dispatch','आवंटन पर लागू करें')}</button>
    {!!live?.zones.length&&<>
      <button className="ui-button ui-outline w-full" onClick={()=>load(live.zones)}>{t('Show active on map','सक्रिय बंदी दिखाएँ')}</button>
      <button className="min-h-11 w-full text-sm font-bold text-rust" disabled={busy} onClick={()=>publish([])}>{t('Clear active closures','सभी सक्रिय बंदी हटाएँ')}</button>
    </>}
  </section>
}

const sample={start:{latitude:22.7196,longitude:75.8577},end:{latitude:22.7533,longitude:75.8937},zones:[]}
const pointLabel=p=>p.latitude.toFixed(4)+', '+p.longitude.toFixed(4)

export default function ClosureLab({t}){
  const [scenario,setScenario]=useState(sample)
  const {start,end,zones}=scenario
  const [plan]=useState(()=>createPlanner())
  const [result,setResult]=useState(null)
  const [mode,setMode]=useState('zone')
  const [radius,setRadius]=useState(150)
  const [warning,setWarning]=useState('')
  const previous=result?.start===start && result?.end===end ? result.original : null
  const original=previous||null
  const current=result?.scenario===scenario?result.current:null
  const status=result?.scenario===scenario?result.status:'loading'
  const messages={
    loading:t('Checking driving routes…','सड़क मार्ग खोज रहे हैं…'),
    clear:zones.length?t('Original route stays open','मूल रास्ता खुला है'):t('Original route','मूल रास्ता'),
    detour:t('Alternative route found','वैकल्पिक रास्ता मिला'),
    inside:t('A stop is inside a closure. Move it or reopen the road.','एक स्थान बंद क्षेत्र में है। स्थान बदलें या सड़क खोलें।'),
    missing:t('No driving route found. Move the pins closer to a road.','सड़क मार्ग नहीं मिला। पिन सड़क के पास रखें।'),
    blocked:t('No clear route found among the alternatives checked.','जाँचे गए विकल्पों में खुला रास्ता नहीं मिला।'),
    error:t('Routing unavailable. Check your connection and retry.','मार्ग सेवा उपलब्ध नहीं है। कनेक्शन जाँचकर फिर प्रयास करें।')
  }
  useEffect(()=>{
    const controller=new AbortController()
    const timer=setTimeout(async()=>{
      try{
        const response=await plan(start,end,zones,controller.signal)
        if(!controller.signal.aborted)setResult({...response,scenario,start,end})
      }catch{
        if(!controller.signal.aborted)setResult({status:'error',scenario,start,end})
      }
    },200)
    return ()=>{clearTimeout(timer);controller.abort()}
  },[plan,scenario,start,end,zones])

  function change(next){
    setWarning('')
    setScenario(next)
  }
  function add(point){
    if(zones.length>=3)return setWarning(t('Reopen a road before adding another closure.','नई बंदी से पहले एक सड़क खोलें।'))
    if(zones.some(z=>distance(z,point)*1000<z.radius))return setWarning(t('That area is already closed.','यह क्षेत्र पहले से बंद है।'))
    change({...scenario,zones:[...zones,{...point,radius}]})
  }
  function pick(point){
    if(mode==='zone')return add(point)
    change({...scenario,[mode]:point})
    setMode('zone')
  }
  const minutes=route=>Math.max(1,Math.round(route.seconds/60))+t(' min',' मिनट')
  const delta=current&&original?Math.round(current.seconds-original.seconds):0
  const pinNames={start:t('Team','दल'),end:t('Incident','घटना'),zone:t('Closure','सड़क बंदी')}
  const reset=()=>{change({...sample});setMode('zone');setRadius(150)}
  return <section>
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="ui-page-title">{t('Road closure simulation','सड़क बंदी का अभ्यास')}</h1>
        <p className="mt-2 text-sm text-slate-600">{t('Preview changes here. Only confirmed closures affect automatic dispatch.','पहले यहाँ बदलाव देखें। पुष्टि करने पर ही स्वतः आवंटन बदलेगा।')}</p>
      </div>
      <Link className="ui-button ui-outline" to="#emergencies"><ArrowLeft size={16}/>{t('Emergencies','आपातकाल')}</Link>
    </div>
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="ui-surface min-w-0 p-3 sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          {[[Truck,'start'],[MapPin,'end'],[Construction,'zone']].map(([Icon,key])=>
            <button key={key} onClick={()=>{setMode(key);setWarning('')}} aria-pressed={mode===key}
              className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-200 px-3 text-sm font-bold hover:border-rust aria-pressed:bg-ink aria-pressed:text-white">
              <Icon size={17}/>{pinNames[key]}
            </button>)}
          <button className="ml-auto flex min-h-11 items-center gap-2 px-2 text-sm font-bold text-rust" onClick={reset}><RotateCcw size={16}/>{t('Reset','रीसेट')}</button>
        </div>
        <p className="mt-3 text-sm text-slate-600">{mode==='zone'?t('Tap the road to close an area, or block the route midpoint.','किसी सड़क पर टैप करें या मार्ग का बीच वाला भाग बंद करें।'):
          mode==='start'?t('Tap the map to move the team.','दल का स्थान बदलने के लिए नक्शे पर टैप करें।'):t('Tap the map to move the incident.','घटना का स्थान बदलने के लिए नक्शे पर टैप करें।')}</p>
        <RescueMap large t={t} pick={pick} closures={zones} original={original} road={current}
          points={[{...start,id:'team',volunteer:true,label:pinNames.start},{...end,id:'incident',label:pinNames.end}]}/>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-bold text-slate-700">
          <span className="flex items-center gap-2"><i className={'w-7 border-t-4 '+(zones.length?'border-emerald-800':'border-rust')}/>{t('Current route','वर्तमान मार्ग')}</span>
          {zones.length>0&&<><span className="flex items-center gap-2"><i className="w-7 border-t-2 border-dashed"/>{t('Original','मूल मार्ग')}</span>
            <span className="text-red-800">× {t('Closed area','बंद क्षेत्र')}</span></>}
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <label className="flex items-center gap-3 text-sm font-bold">{t('Radius','दायरा')}
            <select className="ui-filter" value={radius} onChange={e=>setRadius(Number(e.target.value))}>
              {[75,150,300].map(m=><option key={m} value={m}>{m} m</option>)}
            </select>
          </label>
          <button disabled={!current||zones.length>=3} className="ui-button ui-primary" onClick={()=>add(halfway(current.path))}>
            <Construction size={18}/>{t('Block midpoint','बीच का रास्ता बंद करें')}
          </button>
        </div>
        {warning&&<p role="alert" className="mt-2 text-sm text-red-800">{warning}</p>}
      </div>
      <div className="min-w-0 space-y-4">
        <div role="status" className="rounded-2xl bg-ink p-5 text-white">
          <h2 className="font-bold">{messages[status]}</h2>
          {current&&<p className="mt-3 text-3xl font-extrabold tabular-nums">{minutes(current)} <span className="text-base font-semibold text-orange-100">· {kmLabel(current.metres/1000)}</span></p>}
          {status==='detour'&&<p className="mt-3 text-sm font-bold text-orange-200">{t('Travel time change','यात्रा समय में बदलाव')} {delta>0?'+':''}{delta} s</p>}
          {original&&zones.length>0&&<p className="mt-3 border-t border-white/25 pt-3 text-sm">{t('Original','मूल मार्ग')} · {minutes(original)} · {kmLabel(original.metres/1000)}</p>}
          {status==='error'&&<button className="mt-2 min-h-11 font-bold underline" onClick={()=>change({...scenario})}>{t('Retry','फिर कोशिश करें')}</button>}
        </div>
        <div className="ui-surface p-5">
          <h2 className="font-extrabold">{t('Closed areas','बंद क्षेत्र')} · {zones.length}/3</h2>
          {!zones.length&&<p className="mt-2 text-sm text-slate-600">{t('No simulated closures.','कोई सड़क बंद नहीं है।')}</p>}
          {zones.map((z,i)=><div key={pointLabel(z)} className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200 pt-3 text-sm">
            <div><b>{i+1} · {z.radius} m</b><p className="text-xs text-slate-600">{pointLabel(z)}</p></div>
            <button className="ui-icon" aria-label={t('Reopen road ','सड़क खोलें ')+(i+1)} onClick={()=>change({...scenario,zones:zones.filter(x=>x!==z)})}><Trash2 size={17}/></button>
          </div>)}
        </div>
        <DispatchControls t={t} zones={zones} load={active=>change({...scenario,zones:active})}/>
        <p className="text-xs leading-5 text-slate-600">{t('OSRM estimates from rounded map pins. No live traffic feed. Active closures expire after 15 minutes or a server restart.','OSRM अनुमानित निर्देशांक इस्तेमाल करता है। लाइव ट्रैफ़िक उपलब्ध नहीं है। बंदी 15 मिनट बाद या सर्वर रीस्टार्ट पर हटेगी।')}</p>
      </div>
    </div>
  </section>
}
