import {EmptyState,LoadingRows,RefreshError,StatusBadge} from './DashboardFeedback.jsx'
import {Media} from './Extras.jsx'
import { ChatButton, useLiveRefresh } from './liveEvents.jsx'
import SharePosition from './SharePosition.jsx'
import SignalLandscape from './SignalLandscape.jsx'
import DispatchStatus from './DispatchStatus.jsx'
import { useEffect, useState } from 'react'
import { BadgeCheck, Check, ClipboardList, History, MapPin, Navigation, Phone, RefreshCw, UsersRound } from 'lucide-react'
import {Star, CircleCheck, RadioTower} from 'lucide-react'
import { api } from './useAccount.js'
import { steps, kindLabel, date } from './Requests.jsx'

const next = {accepted:'enRoute',enRoute:'arrived',arrived:'awaiting'}
const levels = {critical:['Critical','अति गंभीर'],high:['High','उच्च'],normal:['Normal','सामान्य'],low:['Low','कम']}
const panel = 'ui-panel'
const heading='flex items-center gap-2 ui-heading'

export default function VolunteerTasks({user,t}) {
  const [data,setData] = useState(null)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  const [notice,setNotice] = useState('')
  const [refreshing,setRefreshing]=useState(false)
  const [version,setVersion] = useState(0)
  const url = '/auth/tasks/'+user.id
  const refresh = ()=>setVersion(v=>v+1)
  const manualRefresh=()=>{setRefreshing(true);refresh()}
  useLiveRefresh(['rescue'],refresh)
  useEffect(()=>{
    const controller=new AbortController()
    let timer
    async function load() {
      try {
        const result=await api.get(url,{signal:controller.signal})
        if (!controller.signal.aborted) {
          setData(result.data)
          setError(false)
          setBusy(false)
        }
      } catch (e) {
        if (!controller.signal.aborted) {
          setError(true)
          if(e.response && e.response.status<500)setData(null)
          setBusy(false)
        }
      } finally {
        if (!controller.signal.aborted) {setRefreshing(false);timer=setTimeout(load,15000)}
      }
    }
    load()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[url,version])

  const current=data?.tasks.find(r=>r.status!=='resolved')
  const completed=data?.tasks.filter(r=>r.status==='resolved')||[]
  const rated=completed.filter(r=>r.feedback?.rating)
  const pending=current?.status==='submitted'
  async function update(action) {
    if (busy || error || !data) return
    const toggle=action==='availability'
    const label=toggle?'':action==='declined'?t('Decline this task','कार्य अस्वीकार करें'):t(...steps[action])
    if (!toggle && !window.confirm(label+' · #'+current._id.slice(0,8)+'?')) return
    setBusy(true)
    setNotice('')
    try {
      if (toggle) await api.post(url+'/availability',{available:!data.available})
      else await api.post(url+'/'+current._id,{action,assignmentId:current.assignmentId})
      setNotice(action==='declined'?t('Task declined','कार्य अस्वीकार किया'):action==='resolved'?t('Task completed','कार्य पूरा हुआ'):'')
    } catch {
      setNotice(t('Update unconfirmed. Check the latest task before retrying.','बदलाव की पुष्टि नहीं हुई। कार्य फिर जाँचें।'))
    } finally {refresh()}
  }

  return <>
    <section data-offer={pending} className="max-md:data-[offer=true]:grid-cols-[minmax(0,1fr)_auto] max-md:data-[offer=true]:gap-2 max-md:data-[offer=true]:p-4 relative isolate grid items-center gap-5 overflow-hidden rounded-3xl bg-rust p-5 text-white md:grid-cols-2 sm:p-8">
      <div className="absolute inset-0 -z-10"><SignalLandscape/><div className="absolute inset-0 bg-linear-to-r from-rust-deep via-rust-deep/80 to-ink/45"/></div>
      <div>
        <p className={(pending?'max-md:hidden ':'')+'flex items-center gap-2 text-sm font-bold text-paper wrap-anywhere'}><BadgeCheck size={19}/>{t('Verified volunteer','सत्यापित स्वयंसेवक')}{(user.application?.city||user.city)&&' · '+(user.application?.city||user.city)}</p>
        <h1 className={'ui-page-title wrap-anywhere '+(pending?'max-md:text-lg md:mt-3':'mt-3')}>{t('Hello','नमस्ते')}, {user.fullName.split(/\s+/)[0]}</h1>
      </div>
      <div className="md:border-l md:border-white/30 md:pl-6">
        <button type="button" role="switch" aria-label={t('Available for new tasks','नए कार्य के लिए उपलब्ध')} aria-checked={!!data?.available} disabled={busy||error||!data}
          onClick={()=>update('availability')} className="inline-flex min-h-13 items-center gap-3 rounded-full bg-white px-5 text-sm font-extrabold text-ink disabled:opacity-75">
          <span className={'flex h-6 w-11 shrink-0 items-center rounded-full p-1 '+(data?.available?'bg-emerald-700':'bg-slate-500')}>
            <span className={'size-4 rounded-full bg-white motion-safe:transition-transform '+(data?.available?'translate-x-5':'')}/>
          </span>
          {!data?'…':data.available?t('Available','उपलब्ध'):t('Off duty','ड्यूटी पर नहीं')}
        </button>
        <p className={'mt-3 text-sm font-semibold text-paper '+(pending?'max-md:hidden':'')}>{current?t('Going off duty won’t remove your current task.','ड्यूटी बंद करने से मौजूदा कार्य नहीं हटेगा।'):data?.available?t('Ready for a new assignment.','नए कार्य के लिए तैयार।'):t('Turn on availability to receive assignments.','कार्य पाने के लिए उपलब्धता चालू करें।')}</p>
      </div>
    </section>
    <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_1.15fr]">
      <section className={panel+' self-start'}>
        <div className="flex items-center justify-between gap-2">
          <h2 className={heading}><ClipboardList className="shrink-0 text-rust" size={22}/>{pending?t('New assignment','नया कार्य'):t('Current task','वर्तमान कार्य')}</h2>
          <button disabled={busy||refreshing} aria-label={t('Refresh tasks','कार्य रीफ़्रेश करें')} aria-busy={refreshing} onClick={manualRefresh} className="ui-icon"><RefreshCw size={17}/></button>
        </div>
        <p role="status" className="mt-2 text-sm font-bold text-rust">{notice}</p>
        {error&&<RefreshError t={t} stale={!!data} retry={manualRefresh} refreshing={refreshing}/>}
        {!data?(error?null:<LoadingRows t={t}/>):current?
          <Task row={current} {...{t,update,pending}} busy={busy||error}/>:
          !error&&<EmptyState icon={data.available?RadioTower:ClipboardList} title={data.available?t('Waiting for an assignment','कार्य की प्रतीक्षा है'):t('You’re off duty','आप ड्यूटी पर नहीं हैं')}>
            {data.available?t('New tasks appear here automatically. Keep this page open.','नए कार्य यहाँ अपने आप दिखेंगे। पेज खुला रखें।'):t('Turn on availability above when you’re ready to respond.','कार्य लेने के लिए ऊपर उपलब्धता चालू करें।')}
          </EmptyState>}
      </section>
      <div className="min-w-0 space-y-5">
        {data && <SharePosition user={user} t={t} task={current} available={data.available}/>} 
        <section className="grid grid-cols-3 gap-2 ui-surface p-5">
          <h2 className="col-span-3 mb-2 font-extrabold">{t('Your contribution','आपका योगदान')}</h2>
          {[[RadioTower,t('Assigned','सौंपे गए'),current?1:0],[CircleCheck,t('Resolved','पूर्ण'),completed.length],[Star,t('Rating','रेटिंग'),rated.length?(rated.reduce((sum,r)=>sum+r.feedback.rating,0)/rated.length).toFixed(1)+'/5':'—']].map(([Icon,label,value])=>
            <div key={label} className="text-center text-xs font-bold text-slate-600"><Icon size={19} className="mx-auto text-rust"/><b className="my-1 block text-xl text-ink">{data?value:'—'}</b>{label}</div>)}
        </section>
      </div>
      <details className={panel+' group xl:col-span-2'}>
        <summary className={heading+' min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden'}><History className="shrink-0 text-rust" size={22}/>{t('Completed','पूर्ण कार्य')} <span className="ml-auto text-rust">{data?completed.length:'—'}</span><span aria-hidden="true" className="text-xl group-open:rotate-45">+</span></summary>
        {!!rated.length&&<p className="mt-4 rounded-xl bg-paper p-4 font-bold text-rust">★ {(rated.reduce((sum,r)=>sum+r.feedback.rating,0)/rated.length).toFixed(1)} / 5 · {rated.length} {t('ratings','रेटिंग')}</p>}
        {data && completed.length===0 && <p className="mt-5 text-slate-600">{t('Resolved tasks will appear here.','पूरे हुए कार्य यहाँ दिखेंगे।')}</p>}
        <ul className="mt-4 max-h-96 divide-y divide-slate-200 overflow-y-auto">{completed.map(r=><li key={r._id} className="flex items-center gap-3 py-4">
          <Check className="size-8 shrink-0 rounded-full bg-paper p-2 text-rust"/>
          <div><b>{kindLabel(r.kind,t)} · #{r._id.slice(0,8)}</b><p className="text-sm text-slate-600">{date(r.updatedAt,t)}</p>{r.feedback?.rating&&<p className="text-sm text-rust wrap-anywhere">★ {r.feedback.rating} · {r.feedback.comment}</p>}</div>
        </li>)}</ul>
      </details>
    </div>
  </>
}

function Task({row,t,busy,update,pending}) {
  const gps=row.latitude!=null?row.latitude+', '+row.longitude:''
  const level=row.priority||(row.kind==='sos'?'critical':'normal')
  return <div className="mt-4 border-t border-slate-200 pt-5 wrap-anywhere">
    <div className="flex flex-wrap items-center gap-3">
      <strong className="text-lg">{kindLabel(row.kind,t)} · #{row._id.slice(0,8)}</strong>
      <StatusBadge status={level}>{t(...levels[level])}</StatusBadge>
    </div>
    <p className="mt-2 text-sm text-slate-600">{date(row.assignedAt,t)}</p>
    <DispatchStatus row={row} t={t}/>
    <p className="mt-5 flex items-start gap-2 font-bold"><MapPin className="shrink-0 text-rust" size={20}/>{row.address||gps}</p>
    {row.people && <p className="mt-3 flex gap-2"><UsersRound size={20}/>{t('People affected','प्रभावित लोग')} · {row.people}</p>}
    <p className="mt-3 whitespace-pre-wrap">{row.details}</p>
    {!pending&&row.hasImage&&<Media path={'incident/'+row._id} t={t}/>}
    {!!row.closures?.length&&<p className="mt-3 text-sm font-bold text-rust">{t('Road closures active. External maps may omit them. Check the in-app route and confirm access.','सड़क बंदी सक्रिय है। बाहरी नक्शे पर यह छूट सकती है। ऐप का रास्ता देखें और पुष्टि करें।')}</p>}
    {row.status==='awaiting'?<p className="mt-4 rounded-xl bg-paper p-4 font-bold text-rust">{t('Waiting for the requester to confirm completion.','अनुरोधकर्ता की पुष्टि बाकी है।')}</p>:pending ? <>
      <p className="mt-5 rounded-xl bg-slate-100 p-4 text-sm">{t('Accept only if the task fits your training and you can respond.','अपनी योग्यता और उपलब्धता के अनुसार ही कार्य स्वीकार करें।')}</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button className="ui-button ui-primary" disabled={busy} onClick={()=>update('accepted')}>{t('Accept task','स्वीकार करें')}</button>
        <button className="ui-button ui-outline" disabled={busy} onClick={()=>update('declined')}>{t('Decline','अस्वीकार करें')}</button>
      </div>
    </>:<>
      <ChatButton id={row._id} assignment={row.assignmentId} t={t}/>
      <div className="my-4 flex flex-wrap gap-x-6 font-extrabold text-rust">
        <a className="flex min-h-11 items-center gap-2 underline" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(gps||row.address)}><Navigation size={18}/>{t('Directions','रास्ता देखें')}</a>
        {row.phone && <a className="flex min-h-11 items-center gap-2 underline" href={'tel:'+row.phone.replace(/[^+\d]/g,'')}><Phone size={18}/>{t('Call requester','कॉल करें')}</a>}
      </div>
      <p className="mb-3 font-bold">{t('Status','स्थिति')} <StatusBadge status={row.status}>{t(...steps[row.status])}</StatusBadge></p>
      {row.status==='arrived'?<button className="ui-button ui-primary" disabled={busy} onClick={()=>update('awaiting')}>{t('Request confirmation','पुष्टि माँगें')}</button>:
        <details className="rounded-xl bg-paper p-3"><summary className="cursor-pointer py-2 font-bold">{t('GPS unavailable? Update manually','GPS नहीं चल रहा? खुद अपडेट करें')}</summary>
          <button className="ui-button ui-outline" disabled={busy} onClick={()=>update(next[row.status])}>{t('Mark as','स्थिति बदलें')+' · '+t(...steps[next[row.status]])}</button>
        </details>}
    </>}
  </div>
}





