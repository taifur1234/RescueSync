import {EmptyState,LoadingRows,RefreshError,StatusBadge} from './DashboardFeedback.jsx'
import {VoiceDetails} from './IncidentAssist.jsx'
import {readDraft,saveDraft} from './guides.js'
import {Media,FileField,Completion} from './Extras.jsx'
import { requestId } from './requestId.js'
import { ChatButton, useLiveRefresh } from './liveEvents.jsx'
import RescueMap, { CaseMap } from './RescueMap.jsx'
import SharePosition from './SharePosition.jsx'
import DispatchStatus from './DispatchStatus.jsx'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowRight, ChevronDown, Crosshair, FilePlus2, MapPin, Phone, RefreshCw, Siren, X } from 'lucide-react'
import { api } from './useAccount.js'

const kinds = { sos:'SOS', flood:'बाढ़', fire:'आग', earthquake:'भूकंप', medical:'चिकित्सा', other:'अन्य' }
export const steps = {
  submitted:['Submitted','दर्ज हुई'], accepted:['Accepted','स्वीकार हुई'], enRoute:['On the way','रास्ते में'],
  arrived:['Arrived','टीम पहुँची'], awaiting:['Awaiting confirmation','पुष्टि बाकी है'], resolved:['Resolved','पूरी हुई'], cancelled:['Cancelled','रद्द हुई'],
}
export const kindLabel = (kind,t) => kind === 'sos' ? 'SOS' : t(kind[0].toUpperCase()+kind.slice(1),kinds[kind])
export const date = (at,t) => new Date(at).toLocaleString(t('en-IN','hi-IN'),{dateStyle:'medium',timeStyle:'short'})
const endpoint = user => '/auth/requests/' + user.id

export function RescueActions({user,t,onCreated,startSOS=false}) {
  const [mode,setMode] = useState(startSOS?'sos':'')
  return <>
    <div className="mt-6 flex flex-wrap gap-3 max-sm:flex-col">
      <button onClick={()=>setMode('sos')} className="action min-h-14 bg-white px-8 text-lg text-red-800 hover:bg-red-50"><Siren size={22}/>SOS</button>
      {readDraft()&&<button className="action min-h-13 bg-paper px-5 text-rust" onClick={()=>setMode('draft')}>{t('Review SOS draft','SOS ड्राफ़्ट खोलें')}</button>}
      <button onClick={()=>setMode('full')} className="action min-h-13 border border-white/70 bg-ink/40 px-5 hover:bg-ink">
        <FilePlus2 size={19}/>{t('Request rescue','बचाव अनुरोध')}
      </button>
    </div>
    <a href="tel:112" className="mt-2 inline-flex min-h-11 items-center gap-2 text-sm font-bold underline underline-offset-4"><Phone size={16}/>{t('Emergency in India? Call 112','भारत में आपातकाल? 112 पर कॉल करें')}</a>
    {mode && <RequestDialog {...{user,t,onCreated}} sos={mode!=='full'} draft={mode==='draft'?readDraft():''} close={()=>setMode('')}/>}
  </>
}

export function RequestDialog({user,t,sos,close,onCreated,draft}) {
  const dialog = useRef(null)
  const attempt = useRef({})
  const failure = useRef(null)
  const [showMap,setShowMap]=useState(false)
  const [imageKey,setImageKey]=useState(0)
  const [image,setImage]=useState(null)
  const [coords,setCoords] = useState(null)
  const [gps,setGps] = useState('')
  const [voiceBusy,setVoiceBusy]=useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState('')
  const [offline,setOffline]=useState(()=>!navigator.onLine)
  useEffect(()=>{
    const update=()=>setOffline(!navigator.onLine)
    window.addEventListener('online',update)
    window.addEventListener('offline',update)
    return ()=>{
      window.removeEventListener('online',update)
      window.removeEventListener('offline',update)
    }
  },[])
  useLayoutEffect(()=>{
    const el = dialog.current
    el.showModal()
    return ()=>el.close()
  },[])
  useEffect(()=>{
    if(!error)return
    const field=error==='location'||error==='details'?dialog.current.querySelector(error==='location'?'[name=address]':'[name=details]'):null
    if(field)field.focus()
    else failure.current?.focus()
  },[error])
  function locate() {
    setShowMap(false)
    setGps('loading')
    const fail = ()=>setGps('error')
    if (!navigator.geolocation) return fail()
    navigator.geolocation.getCurrentPosition(({coords:{latitude,longitude}})=>{
      setCoords({latitude,longitude})
      setGps('')
    },fail,{enableHighAccuracy:true,timeout:10000})
  }
  async function submit(event) {
    event.preventDefault()
    if (busy||voiceBusy||offline) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    if (fields.autoRequested) fields.autoRequested = true
    if (!coords && !fields.address.trim()) return setError('location')
    if (!sos && !fields.details.trim()) return setError('details')
    if (fields.people) fields.people = Number(fields.people)
    else delete fields.people
    const payload = {...fields,...coords,image}
    const signature = JSON.stringify(payload)
    setBusy(true)
    setError('')
    try {
      if (attempt.current.signature !== signature) attempt.current = {signature,id:requestId()}
      const {data} = await api.post(endpoint(user),{...payload,id:attempt.current.id})
      if (!data.request?._id) throw Error()
      if(draft)saveDraft('')
      onCreated(data.request)
      close()
    } catch (e) {
      setError([400,413].includes(e.response?.status)?(image?'image':'invalid'):'unknown')
      setBusy(false)
    }
  }
  const errors = {
    location:t('Enter a location or use GPS.','जगह लिखें या GPS इस्तेमाल करें।'),
    details:t('Describe what happened.','घटना का विवरण लिखें।'),
    image:t('Image rejected. Choose a smaller JPG, PNG or WebP.','सही फ़ोटो चुनें।'),
    invalid:t('Check the location, phone and details.','जगह, फ़ोन और विवरण जाँचें।'),
    unknown:t('Submission unconfirmed. Check tracking or retry with the same details.','अनुरोध की पुष्टि नहीं हुई। स्थिति देखें या उसी जानकारी के साथ फिर कोशिश करें।'),
  }
  return <dialog ref={dialog} aria-labelledby="request-title" aria-describedby="request-note" onCancel={e=>busy?e.preventDefault():close()}
    className="request-sheet m-auto max-h-[92dvh] w-[min(94vw,580px)] rounded-3xl bg-canvas text-ink shadow-2xl backdrop:bg-ink/65">
    <form onSubmit={submit} onInput={()=>{if(error)setError('')}} className="p-5 sm:p-8">
      <div className="flex items-center justify-between gap-3">
        <h2 id="request-title" className="text-2xl font-extrabold tracking-tight">{sos?t('Confirm SOS','SOS की पुष्टि करें'):t('Request rescue','बचाव अनुरोध')}</h2>
        <button type="button" disabled={busy} onClick={close} aria-label={t('Close','बंद करें')} className="grid size-11 shrink-0 place-items-center rounded-full bg-paper"><X size={20}/></button>
      </div>
      <p id="request-note" className="mt-3 rounded-xl bg-paper p-4 text-sm font-semibold leading-relaxed">{t('This records a request in RescueSync. It does not dispatch emergency services.','यह केवल RescueSync में अनुरोध दर्ज करता है। इससे आपातकालीन सेवाएँ नहीं भेजी जातीं।')} <a className="font-extrabold text-rust underline" href="tel:112">{t('India: call 112','भारत में 112 मिलाएँ')}</a></p>
      <div role="status" className="text-sm font-bold text-rust">
        {offline&&<p className="mt-3">{t('Offline. Keep this form open and submit when you reconnect. Nothing sends automatically.','ऑफ़लाइन। फ़ॉर्म खुला रखें और कनेक्शन लौटने पर भेजें। अपने आप नहीं भेजा जाएगा।')}</p>}
        {busy&&<span className="sr-only">{t('Waiting for submission confirmation','अनुरोध की पुष्टि का इंतज़ार है')}</span>}
      </div>
      <fieldset disabled={busy} className="mt-5 grid min-w-0 gap-4 text-sm font-bold">
        {sos ? <input type="hidden" name="kind" value="sos"/> : <div className="grid gap-4 sm:grid-cols-2">
          <label>{t('Emergency type','घटना का प्रकार')}<select name="kind" required defaultValue="" className="field">
            <option value="" disabled>{t('Choose type','प्रकार चुनें')}</option>
            {Object.keys(kinds).slice(1).map(k=><option key={k} value={k}>{kindLabel(k,t)}</option>)}
          </select></label>
          <label>{t('People affected (optional)','प्रभावित लोग (वैकल्पिक)')}<input name="people" type="number" min="1" max="9999" className="field"/></label>
        </div>}
        <label>{t('Address or landmark','पता या नज़दीकी जगह')}<input name="address" aria-invalid={error==='location'} aria-describedby={error==='location'?'request-error':undefined} className="field" required={!coords} maxLength={240} placeholder={t('Street, area, city','सड़क, इलाका, शहर')}/></label>
        <div aria-live="polite">
          {user.demoPoint && <button type="button" disabled={gps==='loading'} className="min-h-11 font-bold text-rust underline"
            onClick={()=>{const {latitude,longitude}=user.demoPoint;setCoords({latitude,longitude});setGps('');setShowMap(true)}}>
            {t('Use demo location','डेमो स्थान चुनें')} · {user.demoPoint.area}, Indore
          </button>}
          {coords ? <div className="flex flex-wrap items-center justify-between gap-2"><span>{coords.latitude.toFixed(5)}, {coords.longitude.toFixed(5)}</span><button type="button" className="min-h-11 text-rust underline" onClick={()=>setCoords(null)}>{t('Remove GPS','GPS हटाएँ')}</button></div>
            : <button type="button" disabled={gps==='loading'} onClick={locate} className="flex min-h-11 items-center gap-2 text-rust"><Crosshair size={18}/>{gps==='loading'?t('Locating…','स्थान ढूँढ रहे हैं…'):t('Use current location','वर्तमान स्थान लें')}</button>}
          <button type="button" className="min-h-11 font-bold text-rust underline" disabled={gps==='loading'} onClick={()=>setShowMap(!showMap)}>{showMap?t('Hide map','मानचित्र छिपाएँ'):t('Choose on map','मानचित्र पर चुनें')}</button>
          {showMap && <><p>{t('Tap the map to place or move the rescue pin.','स्थान चुनने के लिए मानचित्र पर टैप करें।')}</p>
          <RescueMap t={t} pick={p=>{setCoords(p);setGps('')}} points={coords?[{...coords,label:t('Rescue location','बचाव स्थान')}]:[]}/></>}
          {gps==='error' && <p className="text-red-800">{t('Location unavailable. Enter an address instead.','स्थान नहीं मिला। पता लिखें।')}</p>}
        </div>
        <VoiceDetails t={t} sos={sos} onBusy={setVoiceBusy} draft={draft}/>
        {sos&&<label>{t("People affected (optional)","प्रभावित लोग (वैकल्पिक)")}<input type="number" name="people" min="1" max="9999" className="field"/></label>}
        <label>{t('Callback number (optional)','फ़ोन नंबर (वैकल्पिक)')}<input className="field" name="phone" type="tel" defaultValue={user.phone} maxLength={24} pattern={String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[0-9 \(\)\-]+`} title={t('7 to 15 digits','7 से 15 अंक')}/></label>
        {coords&&<p className="text-xs leading-5 text-slate-600">{t('OSRM receives rounded coordinates for driving estimates. Road conditions may change.','सड़क का समय आँकने के लिए OSRM को स्थान के अनुमानित निर्देशांक भेजे जाते हैं। सड़क की स्थिति बदल सकती है।')}</p>}
        {!sos && coords && <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-white p-4">
          <input type="checkbox" name="autoRequested" className="mt-1 size-5 shrink-0 accent-rust"/>
          <span>{t('Find a volunteer automatically','स्वयंसेवक अपने आप खोजें')}
            <span className="mt-1 block text-sm font-medium leading-relaxed text-slate-600">{t('Share this request and location with a matched volunteer. Requests are processed by urgency. Leave unchecked for admin review.','चुने गए स्वयंसेवक से अनुरोध और स्थान साझा करें। गंभीर मामलों को प्राथमिकता मिलती है। प्रशासक की समीक्षा के लिए इसे खाली छोड़ें।')}</span>
          </span>
        </label>}
        <FileField key={imageKey} label={t('Incident photo (optional)','घटना की फ़ोटो (वैकल्पिक)')} t={t} onChange={setImage}/>
        {image&&<button type="button" className="min-h-11 text-rust" onClick={()=>{setImage(null);setImageKey(n=>n+1)}}>{t('Remove image','फ़ोटो हटाएँ')}</button>}
        {error && <p id="request-error" tabIndex={-1} ref={failure} role="alert" className="text-red-800">{errors[error]}</p>}
        <button disabled={offline || busy || voiceBusy || image==='loading' || gps==='loading'} className="ui-button ui-primary min-h-12">{busy?t('Submitting…','दर्ज हो रहा है…'):sos?t('Submit SOS','SOS दर्ज करें'):t('Submit request','अनुरोध दर्ज करें')}<ArrowRight size={18}/></button>
      </fieldset>
    </form>
  </dialog>
}

export function Tracking({user,t,created}) {
  const [rows,setRows] = useState(null)
  const [failed,setFailed] = useState(false)
  const [refreshing,setRefreshing]=useState(false)
  const [version,setVersion] = useState(0)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  useEffect(()=>setMessage(""),[created])
  const admin = user.role==='admin'
  const url = endpoint(user)
  const refresh = ()=>setVersion(n=>n+1)
  const manualRefresh=()=>{setRefreshing(true);refresh()}
  useLiveRefresh(['rescue'],refresh)
  useEffect(()=>{
    const controller = new AbortController()
    let timer
    async function load() {
      try {
        const {data} = await api.get(url,{signal:controller.signal})
        if (!Array.isArray(data.requests)) throw Error()
        if (!controller.signal.aborted) {
          setRows(data.requests)
          setFailed(false)
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      } finally {
        if (!controller.signal.aborted) {setRefreshing(false);timer=setTimeout(load,10000)}
      }
    }
    load()
    return ()=>{controller.abort(); clearTimeout(timer)}
  },[url,version,created])

  async function update(row,status) {
    const label = t(...steps[status])
    if (!window.confirm(status==='cancelled'?t('Cancel this request?','अनुरोध रद्द करें?'):t('Confirm status','स्थिति की पुष्टि करें')+' — '+label+'?')) return
    setBusy(true)
    try {
      const {data} = await api.post(url+'/'+row._id+'/status',{status})
      setRows(list=>list?.map(item=>item._id===row._id?data.request:item))
      setMessage(label)
    } catch {
      setMessage(t('Update unconfirmed. Check the latest status.','बदलाव की पुष्टि नहीं हुई। स्थिति जाँचें।'))
    } finally {
      setBusy(false)
      refresh()
    }
  }
  const closed=row=>['resolved','cancelled'].includes(row.status)
  const list = created && !rows?.some(row=>row._id===created._id) ? [created,...(rows||[])] : rows
  return <section id="tracking" tabIndex={-1} aria-labelledby="tracking-heading" className="mt-6 min-w-0 scroll-mt-28 ui-surface px-5 py-4 sm:px-8 sm:py-6">
    <div className="flex items-center justify-between gap-2">
      <h2 id="tracking-heading" className="ui-heading">{admin?t('Rescue queue','बचाव सूची'):t('My requests','मेरे अनुरोध')}</h2>
      <button disabled={refreshing} aria-busy={refreshing} onClick={manualRefresh} aria-label={t('Refresh requests','अनुरोध फिर लोड करें')} className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-full text-sm font-bold text-rust hover:bg-paper sm:px-4"><RefreshCw size={17}/><span className="hidden sm:inline">{t('Refresh','रीफ़्रेश')}</span></button>
    </div>
    {failed && <RefreshError t={t} retry={manualRefresh} refreshing={refreshing} stale={!!list}/>}
    <p role="status" className="text-sm font-bold text-rust">{message || (created && t('Request recorded in RescueSync.','RescueSync में अनुरोध दर्ज हुआ।'))}</p>
    {!list && !failed && <LoadingRows t={t}/>}
    {!failed&&list?.length===0&&<EmptyState icon={MapPin} title={t('No rescue requests yet','अभी कोई बचाव अनुरोध नहीं है')}>
      {t('After you request help, follow the response here and see who is on the way.','मदद माँगने के बाद यहाँ स्थिति और बचावकर्ता की जानकारी मिलेगी।')}
    </EmptyState>}
    {list?.slice().sort((a,b)=>Number(closed(a))-Number(closed(b))).map(row=>{
      const next = Object.keys(steps)[Object.keys(steps).indexOf(row.status)+1]
      const gps = row.latitude!=null ? row.latitude.toFixed(5)+', '+row.longitude.toFixed(5) : ''
      return <details key={row._id} open={!closed(row)||row.canRate} className="group mt-3 border-t border-slate-200 pt-3 wrap-anywhere">
        <summary className="flex list-none items-center gap-3 py-2">
          <span className="hidden size-12 shrink-0 place-items-center rounded-full bg-paper text-rust sm:grid">{row.kind==='sos'?<Siren/>:<MapPin/>}</span>
          <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2">
            <span><strong className="block">{kindLabel(row.kind,t)} · #{row._id.slice(0,8)}</strong><span className="text-sm text-slate-600">{date(row.createdAt,t)}</span></span>
            <StatusBadge status={row.status}>{t(...steps[row.status])}</StatusBadge>
          </span>
          <ChevronDown className="shrink-0 group-open:rotate-180" size={18}/>
        </summary>
        {!closed(row)&&<ol className="request-progress mt-3 flex gap-1 sm:pl-15" aria-label={t('Request progress','अनुरोध की प्रगति')}>
          {Object.keys(steps).slice(0,-1).map((key,i,keys)=><li key={key} data-reached={i<=keys.indexOf(row.status)} aria-current={key===row.status?'step':undefined}
            className="relative flex-1 pt-3 text-xs font-bold text-slate-600 data-[reached=true]:text-ink aria-[current]:text-rust">
            <span className="sr-only xl:not-sr-only">{t(...steps[key])}</span>
          </li>)}
        </ol>}
        <div className="grid gap-5 py-5 md:grid-cols-2 sm:pl-15">
          <div className="space-y-2 text-sm leading-relaxed">
            <p className="font-bold">{row.address}</p>
            {row.responder && <p className="font-bold text-rust">{row.status==='submitted' ? t('Invited','आमंत्रित') : t('Volunteer','स्वयंसेवक')} · {row.responder}</p>}
            <DispatchStatus row={row} t={t}/>
            {row.chatId ? <SharePosition key={row.chatId} user={user} t={t} task={row} citizen/> :
              !closed(row)&&<CaseMap row={row} point={row.point} t={t}/>}
            {gps && <p>GPS · {gps}</p>}
            {row.people && <p>{t('People affected','प्रभावित लोग')} · {row.people}</p>}
            {row.details && <p className="whitespace-pre-wrap">{row.details}</p>}
            {row.phone && <a className="inline-flex min-h-11 items-center gap-2 font-bold text-rust underline" href={'tel:'+row.phone.replace(/[^+\d]/g,'')}><Phone size={16}/>{row.phone}</a>}
            {row.hasImage && <Media path={'incident/'+row._id} t={t}/>}
            <Completion {...{row,user,t,refresh}}/>
            {row.chatId && <ChatButton id={row._id} assignment={row.chatId} t={t}/>}
            {!row.responder && !row.automatic && row.status==='submitted' && <p className="font-semibold text-rust">{t('Awaiting review. No rescue team confirmed.','समीक्षा बाकी है। बचाव दल की पुष्टि नहीं हुई है।')}</p>}
          </div>
          <div>
            <ol className="ml-2 border-l border-slate-300">
              {!row.history?.length&&<li className="pl-5 text-sm">{t('History unavailable','इतिहास उपलब्ध नहीं है')}</li>}
              {row.history?.map((event,i)=><li key={i} className="relative pb-4 pl-5 text-sm">
                <span className="absolute top-1 -left-1.5 size-3 rounded-full bg-rust ring-4 ring-paper"/>
                <strong className="block">{t(...steps[event.status])}</strong>{date(event.at,t)}
              </li>)}
            </ol>
            {admin && next && next!=='cancelled' && <button disabled={busy} onClick={()=>update(row,next)} className="ui-button ui-primary">{t('Mark as','स्थिति बदलें')} · {t(...steps[next])}</button>}
            {!admin && row.status==='submitted' && <button disabled={busy} onClick={()=>update(row,'cancelled')} className="min-h-11 text-sm font-bold text-red-800 underline">{t('Cancel request','अनुरोध रद्द करें')}</button>}
          </div>
        </div>
      </details>
    })}
  </section>
}









