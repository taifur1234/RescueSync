import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {BellRing, Boxes, ChevronRight, Crosshair, MapPin, Navigation, PackagePlus, Pencil, Phone, Plus, RadioTower, RefreshCw, Tent, X} from 'lucide-react'
import {api} from './useAccount.js'
import {useLiveRefresh} from './liveEvents.jsx'
import RescueMap from './RescueMap.jsx'
import {distance,kmLabel} from './distance.js'

const levels={critical:['Critical','गंभीर'],warning:['Warning','चेतावनी'],advisory:['Advisory','सूचना']}
const panel='ui-panel'
const action='ui-button ui-primary'
const link='ui-link'
const date=(value,t)=>new Date(value).toLocaleString(t('en-IN','hi-IN'),{day:'numeric',month:'short',year:'numeric',hour:'numeric',minute:'2-digit'})
const active=a=>!a.withdrawnAt && Date.parse(a.expiresAt)>Date.now()
const priority=a=>Object.keys(levels).indexOf(a.level)
const norm=s=>s?.trim().toLowerCase()

export default function Relief({user,t,compact=false,onSummary}) {
  const [data,setData]=useState()
  const [error,setError]=useState(false)
  const [version,update]=useState(0)
  const [editor,setEditor]=useState(null)
  const [notice,setNotice]=useState('')
  const [query,setQuery]=useState('')
  const [point,setPoint]=useState(null)
  const [gps,setGps]=useState('')
  const [onlyFree,setOnlyFree]=useState(false)
  const [selected,setSelected]=useState('')
  const [archive,setArchive]=useState(false)
  const admin=user.role==='admin'
  const refresh=()=>update(n=>n+1)
  useLiveRefresh(['relief'],refresh)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    let timer
    async function load(){
      try {
        const {data}=await api.get('/auth/relief',{signal})
        if (!Array.isArray(data.alerts)||!Array.isArray(data.shelters)) throw Error()
        if (!signal.aborted) {setData(data);setError(false)}
      } catch { if(!signal.aborted)setError(true) }
      finally {if(!signal.aborted)timer=setTimeout(load,60000)}
    }
    load()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[version])
  const [,tick]=useState(0)
  const alerts=(data?.alerts||[]).filter(active).sort((a,b)=>priority(a)-priority(b))
  const expiry=alerts.reduce((min,a)=>Math.min(min,Date.parse(a.expiresAt)),Infinity)
  useEffect(()=>{
    if (!Number.isFinite(expiry))return
    const id=setTimeout(()=>tick(n=>n+1),Math.max(0,Math.min(expiry-Date.now()+10,2147483647)))
    return ()=>clearTimeout(id)
  },[expiry])
  const local=alerts.filter(a=>!a.city||[user.city,user.application?.city].some(c=>norm(c)===norm(a.city)))
  useEffect(()=>{if(compact){setPoint(null);setEditor(null)}},[compact])
  useEffect(()=>{onSummary?.(error?null:data)},[data,error,onSummary])
  if(compact) return local.length?<Link to="#relief" className="mb-5 flex items-center gap-3 rounded-2xl bg-paper p-4 font-bold text-rust wrap-anywhere">
    <BellRing className="shrink-0" size={20}/>{local[0].title} · {local[0].city||t('All areas','सभी क्षेत्र')}<ChevronRight className="ml-auto shrink-0"/>
  </Link>:null

  const shelters=(data?.shelters||[]).filter(s=>(!onlyFree||(s.open&&s.occupied<s.capacity))&&
    norm([s.name,s.city,s.address,...s.stock.map(i=>i.name)].join(' ')).includes(norm(query)))
    .map(s=>({...s,km:distance(s,point)})).sort((a,b)=>a.km-b.km)
  const current=shelters.find(s=>s._id===selected)||shelters[0]
  const pins=shelters.map(s=>({...s,id:s._id,label:s.name,shelter:true,chosen:current===s}))
  if (point) pins.push({...point,here:true,volunteer:true,label:t('Your location','आपका स्थान')})
  function locate(){
    if (point) {setPoint(null);setSelected('');return}
    const fail=()=>setGps('failed')
    if (!navigator.geolocation)return fail()
    setGps('loading')
    navigator.geolocation.getCurrentPosition(({coords})=>{
      setPoint({latitude:coords.latitude,longitude:coords.longitude})
      setSelected('')
      setGps('')
    },fail,{timeout:12000,maximumAge:30000})
  }
  const items=archive?(data?.alerts||[]).filter(a=>!active(a)):alerts
  const edit=(mode,shelter,item)=>{setNotice('');setEditor({mode,shelter,item})}
  return <div className="space-y-5 wrap-anywhere">
    <section className="relief-alerts relative isolate overflow-hidden rounded-3xl bg-ink p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-3 ui-heading"><RadioTower className="text-flare"/>{t('Disaster alerts','आपदा अलर्ट')}</h2>
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={refresh} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label={t('Refresh relief','रीफ़्रेश करें')}><RefreshCw size={17}/></button>
          {admin && <><button className="min-h-11 text-sm font-bold text-paper" onClick={()=>setArchive(!archive)}>{archive?t('Active alerts','सक्रिय अलर्ट'):t('Archive','पुराने अलर्ट')}</button>
          <button className="ui-button ui-primary" onClick={()=>edit('alert')}><Plus size={17}/>{t('New alert','नया अलर्ट')}</button></>}
        </div>
      </div>
      {error && <p role="alert" className="mt-3 font-bold text-orange-200">{t('Refresh failed. Information may be outdated.','रीफ़्रेश विफल। जानकारी पुरानी हो सकती है।')}</p>}
      {!error&&!items.length && <p className="mt-3 text-sm text-paper">{!data?t('Loading…','लोड हो रहा है…'):archive?t('No past alerts.','पुराने अलर्ट नहीं हैं।'):t('No active alerts published in RescueSync.','RescueSync में कोई सक्रिय अलर्ट प्रकाशित नहीं है।')}</p>}
      {items.map(a=><article key={a._id} className="mt-4 border-t border-white/20 pt-4">
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <b className={'rounded-full px-3 py-1 '+(a.level==='critical'?'bg-red-100 text-red-900':'bg-paper text-rust')}>{t(...levels[a.level])}</b>
          <b>{a.city||t('All areas','सभी क्षेत्र')}</b>
          <span>{a.withdrawnAt?t('Withdrawn','वापस लिया गया'):active(a)?t('Until','तक'):t('Expired','समाप्त')} · {date(a.withdrawnAt||a.expiresAt,t)}</span>
        </div>
        <h3 className="mt-3 text-xl font-bold">{a.title}</h3>
        <p className="mt-2 max-w-3xl whitespace-pre-wrap leading-relaxed">{a.body}</p>
        <p className="mt-3 text-sm text-paper">{t('Source','स्रोत')} · {a.source} · {date(a.createdAt,t)}</p>
        {admin&&active(a)&&<button className="min-h-11 text-sm font-bold underline" onClick={()=>edit('withdraw',a)}>{t('Withdraw alert','अलर्ट वापस लें')}</button>}
      </article>)}
    </section>
    {notice && <p role="status" className="rounded-xl bg-paper p-4 font-bold text-rust">{notice}</p>}
    <section className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 ui-heading"><Tent className="text-rust"/>{admin?t('Shelters & supplies','आश्रय और सामग्री'):t('Nearby shelters','नज़दीकी आश्रय')}</h2>
        {admin && <button className={action} onClick={()=>edit('shelter')}><Plus size={17}/>{t('Add shelter','आश्रय जोड़ें')}</button>}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2">
        <input type="search" value={query} onChange={e=>setQuery(e.target.value)} className="field mt-0 min-w-0 flex-[1_1_240px]" aria-label={t('Find shelters','आश्रय खोजें')} placeholder={t('City, shelter or item','शहर, आश्रय या सामग्री')}/>
        <label className="flex min-h-11 items-center gap-2 text-sm font-bold"><input type="checkbox" checked={onlyFree} onChange={e=>setOnlyFree(e.target.checked)} className="size-5 accent-rust"/>{t('Space available','जगह उपलब्ध')}</label>
        <button disabled={gps==='loading'} className={link} onClick={locate}><Crosshair size={18}/>{point?t('Clear location','स्थान हटाएँ'):gps==='loading'?t('Locating…','खोज जारी…'):t('Use my location','मेरा स्थान लें')}</button>
      </div>
      {gps==='failed' && <p role="alert" className="text-rust">{t('GPS unavailable. Search by city.','GPS उपलब्ध नहीं। शहर से खोजें।')}</p>}
      {point && <p className="mt-2 text-sm text-slate-600">{t('Nearest first · Straight-line distance','नज़दीकी पहले · सीधी दूरी')}</p>}
      {shelters.some(s=>s.demo)&&<p className="mt-3 rounded-xl bg-paper px-4 py-3 text-sm font-semibold text-rust">{t('Demo shelters are for practice only. Locations, space and supplies are simulated.','डेमो आश्रय केवल अभ्यास के लिए हैं। स्थान, क्षमता और सामग्री काल्पनिक हैं।')}</p>}
      {shelters.length>0?<div className="mt-3 grid gap-5 lg:grid-cols-[1fr_1.35fr]">
        <div className="max-h-72 min-w-0 overflow-auto lg:max-h-96">
          {shelters.map(s=><button key={s._id} onClick={()=>setSelected(s._id)} aria-pressed={current===s} className="mb-2 flex w-full items-center gap-3 rounded-2xl border border-slate-200 px-4 py-4 text-left aria-pressed:border-rust aria-pressed:bg-paper/60">
            <span className="min-w-0 flex-1"><b className="block">{s.name}</b>
              <span className="text-sm text-slate-600">{s.city}{point?' · '+kmLabel(s.km):''}</span>
              <span className="mt-2 block text-sm font-bold text-rust">{!s.open?t('Closed','बंद'):s.capacity===s.occupied?t('Full','भरा हुआ'):(s.capacity-s.occupied)+' '+t('spaces free','जगह खाली')}</span>
            </span><ChevronRight size={18} className="shrink-0"/>
          </button>)}
        </div>
        <div className="min-w-0"><RescueMap t={t} large points={pins} onSelect={p=>{if(p.id)setSelected(p.id)}}/></div>
      </div>:data&&<p className="mt-5 text-slate-600">{t('No shelters match this view.','कोई आश्रय नहीं मिला।')}</p>}
    </section>
    {current && <Shelter key={current._id} s={current} {...{edit,admin,t}}/>}
    {editor && <Editor {...{...editor,t}} close={()=>setEditor(null)} saved={warning=>{
      setEditor(null);setNotice(warning?t('Published. Inbox delivery failed.','प्रकाशित हुआ। सूचना नहीं भेजी गई।'):t('Changes saved','बदलाव सहेजे गए'));refresh();setArchive(false)
    }}/>}
  </div>
}

function Shelter({s,t,admin,edit}) {
  return <section className={panel}>
    <div className="grid items-start gap-6 lg:grid-cols-[1fr_1.35fr]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-xl font-extrabold">{s.name}</h3>
          {s.demo&&<span className="rounded-full bg-paper px-3 py-1 text-xs font-bold text-rust">{t('Practice only','केवल अभ्यास')}</span>}
          {admin && <button onClick={()=>edit('shelter',s)} className={link}><Pencil size={16}/>{t('Edit shelter','आश्रय बदलें')}</button>}
        </div>
        <p className="mt-2 flex items-start gap-2 text-slate-600"><MapPin size={19} className="shrink-0"/>{s.address}, {s.city}</p>
        {!s.demo&&<div className="my-4 flex flex-wrap gap-x-5">
          <a className={link} href={'tel:'+s.phone.replace(/[^+\d]/g,'')}><Phone size={17}/>{s.phone}</a>
          <a className={link} href={'https://www.google.com/maps/dir/?api=1&destination='+s.latitude+','+s.longitude} target="_blank" rel="noreferrer"><Navigation size={17}/>{t('Directions','रास्ता देखें')}</a>
        </div>}
        <p className="mt-4 text-sm font-bold">{s.occupied} / {s.capacity} {t('occupied','भरे हुए')}</p>
        <div className="my-3 h-2 overflow-hidden rounded-full bg-slate-200"><div className="h-full bg-rust" style={{width:100*s.occupied/s.capacity+'%'}}/></div>
        <p className="text-xs text-slate-600">{t('Last updated','अंतिम बदलाव')} · {date(s.updatedAt,t)}</p>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-lg font-extrabold"><Boxes className="text-rust"/>{t('Relief supplies','राहत सामग्री')}</h3>
          {admin&&<button className={link} onClick={()=>edit('stock',s)}><PackagePlus size={17}/>{t('Add item','सामग्री जोड़ें')}</button>}
        </div>
        {!s.stock.length&&<p className="mt-3 text-sm text-slate-600">{t('No supplies listed yet.','सामग्री दर्ज नहीं हुई है।')}</p>}
        {s.stock.map(i=><div key={i._id} className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3 text-sm">
          <div><b>{i.name}</b><p>{i.quantity} {i.unit}</p></div>
          <span className={'rounded-full px-3 py-1 font-bold '+(i.quantity<=i.threshold?'bg-paper text-rust':'bg-emerald-50 text-emerald-900')}>
            {!i.quantity?t('Out of stock','समाप्त'):i.quantity<=i.threshold?t('Low stock','कम स्टॉक'):t('In stock','उपलब्ध')}</span>
          {admin&&<button className={link} onClick={()=>edit('stock',s,i)}>{t('Update stock','स्टॉक बदलें')}</button>}
        </div>)}
        {admin&&!!s.movements?.length&&<details className="mt-5"><summary className="min-h-11 font-bold">{t('Stock history','स्टॉक का इतिहास')}</summary>
          <ol className="max-h-60 overflow-auto">{[...s.movements].reverse().map((m,index)=><li key={index} className="border-t border-slate-200 py-2 text-sm">
            <b>{m.name} · {m.delta>0?'+':''}{m.delta} {m.unit}</b> · {t('Balance','शेष')} {m.balance}<p>{date(m.at,t)}</p>
          </li>)}</ol>
        </details>}
      </div>
    </div>
  </section>
}

function Editor({mode,shelter:s,item,t,close,saved}) {
  const dialog=useRef(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [pin,setPin]=useState(s?{latitude:s.latitude,longitude:s.longitude}:null)
  useEffect(()=>{
    const el=dialog.current
    el.showModal()
    return ()=>el.close()
  },[])
  const title={
    alert:t('Publish alert','अलर्ट प्रकाशित करें'),withdraw:t('Withdraw alert','अलर्ट वापस लें'),
    shelter:s?t('Edit shelter','आश्रय बदलें'):t('Add shelter','आश्रय जोड़ें'),
    stock:item?t('Update stock','स्टॉक बदलें'):t('Add item','सामग्री जोड़ें'),
  }[mode]
  function input(name,label,maxLength,initial='',optional=false){
    return <label className="min-w-0">{label}<input className="field" name={name} required={!optional} defaultValue={initial} maxLength={maxLength} type={name==='phone'?'tel':'text'}/></label>
  }
  function count(name,label,initial,min=0){
    return <label className="min-w-0">{label}<input className="field" type="number" name={name} min={min} max={1000000} required defaultValue={initial}/></label>
  }
  async function submit(e){
    e.preventDefault()
    if(busy)return
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    let body=fields,path='alerts'
    if(mode==='alert'){
      if(!(Date.parse(fields.expiresAt)>Date.now()))return setError(t('Choose a future expiry.','भविष्य का समय चुनें।'))
      body.expiresAt=new Date(fields.expiresAt).toISOString()
      if(!window.confirm(t('Publish this alert to RescueSync?','यह अलर्ट प्रकाशित करें?')))return
    } else if(mode==='withdraw') path='alerts/'+s._id+'/withdraw'
    else if(mode==='shelter'){
      if(!pin||pin.latitude===''||pin.longitude==='')return setError(t('Choose a map pin.','मानचित्र पर स्थान चुनें।'))
      if(+fields.occupied>+fields.capacity)return setError(t('Occupancy exceeds capacity.','संख्या क्षमता से अधिक है।'))
      path='shelters'+(s?'/'+s._id:'')
      body={...fields,latitude:Number(pin.latitude),longitude:Number(pin.longitude),open:fields.open==='on',capacity:+fields.capacity,occupied:+fields.occupied,version:s?.__v}
    } else {
      const delta=(fields.operation==='out'?-1:1)*Number(fields.quantity)
      if(item && item.quantity+delta<0)return setError(t('Insufficient stock.','पर्याप्त स्टॉक नहीं है।'))
      path='shelters/'+s._id+'/stock'
      body={itemId:item?._id,name:fields.name,unit:fields.unit,delta,threshold:+fields.threshold,version:s.__v}
    }
    setBusy(true)
    setError('')
    try {
      const {data}=await api.post('/auth/admin/'+path,body)
      saved(data?.noticeFailed)
    } catch(err) {
      setError(err.response?.status===409?t('This record changed. Close, refresh and reopen it.','रिकॉर्ड बदल गया। बंद करके रीफ़्रेश करें।'):err.response?.status===400?t('Check the details and phone number. Item names must be unique.','विवरण और फ़ोन जाँचें। सामग्री का नाम अलग होना चाहिए।'):t('Save unconfirmed. Refresh before retrying.','पुष्टि नहीं हुई। फिर कोशिश से पहले रीफ़्रेश करें।'))
      setBusy(false)
    }
  }
  return <dialog ref={dialog} aria-label={title} onCancel={e=>busy?e.preventDefault():close()} className="m-auto max-h-[92dvh] w-[min(94vw,610px)] rounded-3xl bg-canvas text-ink shadow-2xl backdrop:bg-ink/60">
    <form onSubmit={submit} className="p-5 sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-2"><h2 className="text-2xl font-extrabold tracking-tight">{title}</h2><button type="button" disabled={busy} onClick={close} aria-label={t('Close','बंद करें')} className="grid size-11 shrink-0 place-items-center rounded-full bg-paper"><X size={20}/></button></div>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-bold">
        {mode==='alert'&&<>
          {input('title',t('Alert title','शीर्षक'),100)}
          <label>{t('Severity','गंभीरता')}<select className="field" name="level" defaultValue="advisory">{Object.entries(levels).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}</select></label>
          {input('city',t('Notify city (blank for all)','शहर को सूचना दें (सभी के लिए खाली छोड़ें)'),80,'',true)}
          <p className="text-xs font-medium">{t('All users can view alerts. City limits inbox notifications.','सभी अलर्ट देख सकते हैं। शहर के अनुसार सूचना मिलेगी।')}</p>
          <label>{t('Message','संदेश')}<textarea className="field" name="body" rows={3} required maxLength={1200}/></label>
          {input('source',t('Source','स्रोत'),150)}
          <label className="min-w-0">{t('Expires at (local time)','समाप्ति (स्थानीय समय)')}<input name="expiresAt" className="field min-w-0" type="datetime-local" required/></label>
        </>}
        {mode==='withdraw'&&<p>{s.title}</p>}
        {mode==='shelter'&&<>
          {input('name',t('Shelter name','आश्रय का नाम'),100,s?.name)}
          {input('city',t('City','शहर'),80,s?.city)}
          {input('address',t('Address','पता'),240,s?.address)}
          {input('phone',t('Contact number','संपर्क नंबर'),24,s?.phone)}
          <div className="grid grid-cols-2 gap-3">{count('capacity',t('Capacity','क्षमता'),s?.capacity,1)}{count('occupied',t('Occupied','भरे हुए'),s?.occupied||0)}</div>
          <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="open" className="size-5 accent-rust" defaultChecked={s?.open??true}/>{t('Open to the public','जनता के लिए खुला')}</label>
          <div className="min-w-0">{t('Tap the map to set the entrance','प्रवेश स्थान मानचित्र पर चुनें')}
            <RescueMap t={t} pick={setPin} points={pin&&pin.latitude!==''&&pin.longitude!==''&&Math.abs(pin.latitude)<=90&&Math.abs(pin.longitude)<=180?[{latitude:Number(pin.latitude),longitude:Number(pin.longitude),shelter:true,label:t('Shelter','आश्रय')}]:[]}/>
            <div className="grid grid-cols-2 gap-3">
              {['latitude','longitude'].map((axis,i)=><label key={axis} className="min-w-0">
                {i?t('Longitude','देशांतर'):t('Latitude','अक्षांश')}
                <input type="number" className="field" required step="any" min={i?-180:-90} max={i?180:90} value={pin?.[axis]??''}
                  onChange={e=>setPin({latitude:'',longitude:'',...pin,[axis]:e.target.value})}/>
              </label>)}
            </div>
          </div>
        </>}
        {mode==='stock'&&<>
          <p className="text-rust">{s.name}</p>
          {item?<><p>{item.name} · {item.quantity} {item.unit}</p><label>{t('Movement','बदलाव')}<select className="field" name="operation"><option value="in">{t('Receive','प्राप्त')}</option><option value="out">{t('Distribute','वितरण')}</option></select></label></>:<>
            {input('name',t('Item name','सामग्री'),60)}
            {input('unit',t('Unit (kits, litres, packs)','इकाई (किट, लीटर, पैक)'),24)}
          </>}
          {count('quantity',t('Quantity','मात्रा'),0)}
          {count('threshold',t('Low stock threshold','कम स्टॉक की सीमा'),item?.threshold||0)}
        </>}
        {error&&<p role="alert" className="text-red-800">{error}</p>}
        <button className={action}>{busy?t('Saving…','सहेज रहे हैं…'):mode==='alert'||mode==='withdraw'?title:t('Save changes','सहेजें')}</button>
      </fieldset>
    </form>
  </dialog>
}

