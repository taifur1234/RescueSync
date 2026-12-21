import {EmptyState,LoadingRows,RefreshError,StatusBadge} from '../components/DashboardFeedback.jsx'
import {PlayCircle} from 'lucide-react'
import {lazy,Suspense} from 'react'
const Simulation=lazy(()=>import('../components/Simulation.jsx'))
import {PackageOpen,ChartColumn} from 'lucide-react'
const Community=lazy(()=>import('../components/Community.jsx'))
const Analytics=lazy(()=>import('../components/Analytics.jsx'))
const ClosureLab=lazy(()=>import('../components/ClosureLab.jsx'))
import {Analysis} from '../components/IncidentAssist.jsx'
import {localReport,withRatings,recommend,skillNames} from '../components/intelligence.js'
import {compareRoadMatches,roadLabel} from '../components/roadMatch.js'
import {compareUrgency,priority} from '../components/dispatchPriority.js'
import {ClipboardList,Layers,MapPinned,UserCheck} from 'lucide-react'
import {AccountTools,Contacts,Media} from '../components/Extras.jsx'
import Relief from '../components/Relief.jsx'
import ConditionsTab from '../components/ConditionsTab.jsx'
import FamilyTab from '../components/FamilyTab.jsx'
import { HeartHandshake } from 'lucide-react'
import { CloudSun } from 'lucide-react'
import { useLiveRefresh } from '../components/liveEvents.jsx'
import DispatchStatus from '../components/DispatchStatus.jsx'
import RescueMap, { CaseMap, useExpiry } from '../components/RescueMap.jsx'
import { rank, located, kmLabel } from '../components/distance.js'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Tent, Mail,KeyRound,Activity, BadgeCheck, ChevronDown, Clock3, RadioTower, RefreshCw, Search, ShieldCheck, Siren, UsersRound } from 'lucide-react'
import { api } from '../components/useAccount.js'
import { date, kindLabel, steps } from '../components/Requests.jsx'
import {Maximize2,X,ChevronRight} from 'lucide-react'
import {useRef} from 'react'

const levels = {critical:['Critical','अति गंभीर'],high:['High','उच्च'],normal:['Normal','सामान्य'],low:['Low','कम']}
const states = {pending:['Pending','लंबित'],approved:['Approved','स्वीकृत'],rejected:['Rejected','अस्वीकृत'],revoked:['Revoked','सत्यापन हटाया']}
const actions = {approve:['Approve','स्वीकारें'],reject:['Reject','अस्वीकारें'],revoke:['Revoke verification','सत्यापन हटाएँ'],suspend:['Suspend','निलंबित करें'],restore:['Restore','बहाल करें']}
const roles = {admin:['Admin','प्रशासक'],citizen:['Citizen','नागरिक'],volunteer:['Volunteer','स्वयंसेवक'],suspended:['Suspended','निलंबित']}
const active = row=>!['cancelled','resolved'].includes(row.status)
const unassigned = row=>row.status==='submitted'&&!row.activeVolunteer
const select = 'ui-filter'
const button = 'ui-button ui-primary'
const tag = (label,status)=><StatusBadge status={status}>{label}</StatusBadge>

export default function DashboardPage({user,t}) {
  const [data,setData] = useState(null)
  const [error,setError] = useState(false)
  const [busy,setBusy] = useState(false)
  const [message,setMessage] = useState('')
  const [refreshing,setRefreshing]=useState(false)
  const [version,setVersion] = useState(0)
  const [search,setSearch] = useState('')
  const [filter,setFilter] = useState('')
  const [limit,setLimit] = useState(15)
  const mapDialog=useRef(null)
  const navigate=useNavigate()
  const [heat,setHeat]=useState(false)
  const [mapOpen,setMapOpen]=useState(()=>!globalThis.matchMedia?.('(max-width: 767px)').matches)
  const [level,setLevel] = useState('')
  const {hash:anchor,state}=useLocation()
  const hash=anchor.slice(1)
  const expanded=hash==='map'
  useEffect(()=>{
    const dialog=mapDialog.current
    if(expanded&&dialog&&!dialog.open)dialog.showModal()
    if(!expanded&&dialog?.open)dialog.close()
  },[expanded])
  const tabs = {
    emergencies:[Siren,t('Emergencies','आपातकाल')],
    relief:[Tent,t('Relief','राहत')],
    weather:[CloudSun,t('Weather','मौसम')],
    analytics:[ChartColumn,t('Analytics','विश्लेषण')],
    community:[PackageOpen,t('Community','समुदाय')],
    family:[HeartHandshake,t('Family','परिवार')],
    applications:[BadgeCheck,t('Verification','सत्यापन')],
    users:[UsersRound,t('Users','उपयोगकर्ता')],
    contacts:[Mail,t('Inbox','संदेश')],
    profile:[KeyRound,t('Account','खाता')],
    activity:[Activity,t('Activity','गतिविधि')],
  }
  const tab = hash==='missing'?'family':Object.hasOwn(tabs,hash)?hash:'emergencies'
  const refresh = ()=>setVersion(n=>n+1)
  const manualRefresh=()=>{setRefreshing(true);refresh()}
  useLiveRefresh(['rescue','account'],refresh)
  useEffect(()=>{setSearch('');setFilter(state?.filter||'');setLevel('');setLimit(15);setMessage('')},[tab,state])
  useEffect(()=>{
    const controller = new AbortController()
    const {signal}=controller
    let timer
    async function load() {
      try {
        const [directory,queue] = await Promise.all(['/auth/admin/users','/auth/requests/'+user.id].map(url=>api.get(url,{signal})))
        if (!signal.aborted) {
          setData({users:directory.data.users,requests:queue.data.requests,at:new Date()})
          setError(false)
        }
      } catch (e) {
        if (!signal.aborted) {
          if ([401,403].includes(e.response?.status)) setData(null)
          setError(true)
        }
      } finally {
        if (!signal.aborted) {setRefreshing(false);timer=setTimeout(load,10000)}
      }
    }
    load()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[user.id,version])
  async function save(url,body,question) {
    if (busy || !window.confirm(question)) return
    setBusy(true)
    setMessage('')
    try {
      await api.post('/auth/'+url,body)
      setMessage(url.startsWith('admin/assign/') && body.volunteerId
        ? t('Task assigned. Waiting for the volunteer to accept.','कार्य सौंप दिया गया। स्वयंसेवक की स्वीकृति का इंतज़ार है।')
        : t('Update saved','बदलाव सहेजा गया'))
    } catch {
      setMessage(t('Update unconfirmed. Review the latest record before retrying.','पुष्टि नहीं हुई। दोबारा कोशिश से पहले स्थिति देखें।'))
    } finally { setBusy(false);refresh() }
  }
  const {users=[],requests=[]}=data||{}
  const byId = new Map(users.map(u=>[u._id,u]))
  const open = requests.filter(active)
  const pending = users.filter(u=>u.application?.status==='pending')
  const verified = users.filter(u=>u.role==='volunteer'&&!u.suspended)
  useExpiry(verified.map(u=>u.point))
  const occupied = new Set(open.map(r=>r.activeVolunteer))
  const available = withRatings(verified.filter(u=>u.available && u.application?.status==='approved' && !occupied.has(u._id)),requests)
  const emergency = tab==='emergencies'
  const review = tab==='applications'
  const activity = tab==='activity'
  const options = emergency?{active:['Active','सक्रिय'],unassigned:['Unassigned','बिना आवंटन'],...steps}:review?states:{...roles,available:['Available volunteers','उपलब्ध स्वयंसेवक']}
  const labels = {reprioritized:['Released for critical case','गंभीर मामले के लिए मुक्त'],rerouted:['Reassigned after road closure','बंदी के बाद पुनः आवंटन'],roadBlocked:['Road blocked','सड़क बंद'],detour:['Route changed','मार्ग बदला'],expired:['Offer expired','समय समाप्त'],reopened:['Still needs help','मदद बाकी'],assigned:["Assigned","सौंपा गया"],withdrawn:["Withdrawn","वापस लिया"],declined:["Declined","मना किया"],...actions,...levels,...steps}
  let rows
  if (activity) {
    rows = [...users.flatMap(u=>(u.events||[]).map(e=>({...e,target:u.fullName}))),
      ...requests.flatMap(r=>(r.changes||[]).map(e=>({...e,target:'#'+r._id.slice(0,8)})))]
      .sort((a,b)=>b.at.localeCompare(a.at)).map(e=>({...e,actorName:e.actor==='dispatch'?t('Auto dispatch','स्वचालित आवंटन'):e.actor==='demo-dispatch'?t('Demo dispatch','डेमो आवंटन'):byId.get(e.actor)?.fullName||'—',label:t(...(labels[e.action]||[e.action,e.action]))}))
  } else if (emergency) {
    rows = requests.filter(r=>(!level||priority(r)===level)&&(!filter||(filter==='active'?active(r):filter==='unassigned'?unassigned(r):filter===r.status)))
      .map(r=>({...r,ownerName:byId.get(r.owner)?.fullName,kindName:kindLabel(r.kind,t)}))
      .sort((a,b)=>Number(active(b))-Number(active(a)) || (active(a)?compareUrgency(a,b):0))
  } else if (review) {
    rows = users.filter(u=>u.application && (!filter||u.application.status===filter))
      .sort((a,b)=>Number(b.application.status==='pending')-Number(a.application.status==='pending')||
        String(a.application.submittedAt||'~').localeCompare(String(b.application.submittedAt||'~')))
  } else rows=users.filter(u=>!filter||(filter==='suspended'?u.suspended:filter==='available'?available.some(v=>v._id===u._id):u.role===filter))
  const term = search.trim().toLowerCase().replace(/^#/,'')
  rows=rows.filter(row=>[row._id,row.fullName,row.email,row.city,row.application?.city,row.application?.skills,row.kindName,row.address,row.ownerName,row.responder,row.phone,row.target,row.actorName,row.label].join(' ').toLowerCase().includes(term))
  const locations=emergency?[
    ...rows.filter(r=>active(r)&&(located(r)||located(r.requesterPoint))).map(r=>({...((located(r.requesterPoint)&&r.requesterPoint)||{latitude:r.latitude,longitude:r.longitude}),id:r._id,label:r.kindName+' · #'+r._id.slice(0,8)})),
    ...verified.filter(u=>located(u.point)).map(u=>({...u.point,volunteer:true,id:u._id,label:u.point.demo ? u.fullName+' · '+u.point.area : u.fullName})),
  ]:[]
  const incidents=locations.filter(p=>!p.volunteer)
  function mapView(full){
    const points=heat?incidents:locations
    return <>
      <div className="flex flex-wrap items-center gap-2">
        <div className="mr-auto flex rounded-2xl bg-slate-100 p-1">
          {[[false,MapPinned,t('Pins','पिन')],[true,Layers,t('Heatmap','हीटमैप')]].map(([mode,Icon,label])=>
            <button key={label} aria-pressed={heat===mode} onClick={()=>setHeat(mode)} className={'inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-extrabold '+(heat===mode?'bg-ink text-white':'text-rust hover:bg-white')}><Icon size={17}/>{label}</button>)}
        </div>
        <button className="grid size-11 place-items-center rounded-xl border border-slate-200 hover:bg-paper" aria-label={full?t('Close map','मानचित्र बंद करें'):t('Expand map','मानचित्र बड़ा करें')}
          onClick={()=>full?mapDialog.current.close():navigate('#map')}>{full?<X/>:<Maximize2 size={18}/>}</button>
      </div>
      {heat&&!incidents.length?<p role="status" className="my-4 rounded-xl bg-paper p-5">{t('No active cases with coordinates in this view.','इस सूची में स्थान वाले सक्रिय मामले नहीं हैं।')}</p>:
        <RescueMap large heat={heat} t={t} points={points} onSelect={p=>{if(!p.volunteer){setSearch(p.id);if(full)mapDialog.current.close()}}}/>}
      <div className="flex flex-wrap gap-3 text-xs font-bold">
        <span className="text-rust">+ {t('Cases','मामले')} · {incidents.length}</span>
        {!heat&&<span className="text-emerald-800">✓ {t('Volunteers','स्वयंसेवक')} · {locations.length-incidents.length}</span>}
        {heat&&<span className="flex items-center gap-2">{t('Fewer','कम')}<span className="h-2 w-20 rounded-full bg-[linear-gradient(90deg,#ffed86,#ffae15,#ef5014,#850e30)]"/>{t('More','अधिक')}</span>}
      </div>
      <p className="mt-2 text-xs leading-5 text-slate-600">{heat?t('Active cases with coordinates only. Density changes with zoom.','केवल स्थान वाले सक्रिय मामले। ज़ूम के साथ घनत्व बदलता है।'):t('Select a case pin to filter the queue. Only recent volunteer locations appear.','सूची छाँटने के लिए केस चुनें। केवल हाल की लोकेशन दिखती हैं।')}</p>
    </>
  }
  if(hash==='simulation')return <Suspense fallback={<p>{t('Loading…','लोड हो रहा है…')}</p>}><Simulation t={t}/></Suspense>
  if(hash==='closures')return <Suspense fallback={<p>{t('Loading…','लोड हो रहा है…')}</p>}><ClosureLab t={t}/></Suspense>
  return <div>
    {emergency&&<>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 ui-page-title"><RadioTower className="shrink-0 text-rust"/>{t('Emergency command center','आपातकालीन नियंत्रण केंद्र')}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
          <Link to="#applications" state={{filter:'pending'}} className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 hover:bg-white"><ShieldCheck size={17}/>{t('For review','समीक्षा हेतु')} <b className="text-rust">{data?pending.length:'—'}</b></Link>
          <Link to="#simulation" className="ui-button ui-outline"><PlayCircle size={17}/>{t('Simulation','अभ्यास')}</Link>
          <Link to="#map" className="ui-button ui-primary"><MapPinned size={17}/>{t('Open live map','लाइव नक्शा खोलें')}</Link>
        </div>
      </div>
      <div className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-slate-200 bg-slate-200 sm:grid-cols-4">
        {[[open.length,t('Active cases','सक्रिय केस'),Siren,''],[open.filter(r=>priority(r)==='critical').length,t('Critical','अति गंभीर'),Clock3,'critical'],[open.filter(unassigned).length,t('Unassigned','बिना आवंटन'),ClipboardList,'unassigned'],[available.length,t('Available volunteers','उपलब्ध स्वयंसेवक'),UserCheck,'users']].map(([number,title,Icon,key])=>{
          const content=<><span className="flex min-h-8 items-center sm:min-h-6 gap-2 text-xs font-bold text-slate-600 sm:text-sm"><Icon className={key==='critical'?'text-red-800':'text-rust'} size={17}/>{title}</span><b className={'mt-1 block text-3xl tabular-nums '+(key==='critical'&&number?'text-red-800':'')}>{data?number:'—'}</b></>
          const style='flex flex-col justify-between gap-1 px-4 py-4 text-left transition-colors hover:bg-orange-50 sm:px-6 '+(key==='critical'&&number?'bg-red-50':'bg-white')
          return key==='users'?<Link key={key} className={style} state={{filter:'available'}} to={'#'+key}>{content}</Link>:<button key={key} className={style+' aria-pressed:shadow-[inset_0_-3px_var(--color-rust)]'} aria-pressed={filter===(key==='unassigned'?key:'active')&&level===(key==='critical'?key:'')} onClick={()=>{setFilter(key==='unassigned'?key:'active');setLevel(key==='critical'?key:'');setSearch('')}}>{content}</button>
        })}
      </div>
    </>}
    {['community','analytics'].includes(tab)?<Suspense fallback={<p>{t('Loading…','लोड हो रहा है…')}</p>}>{tab==='community'?<Community user={user} t={t}/>:<Analytics {...{requests,users,data,error,t}}/>}</Suspense>:tab==='family'?<FamilyTab user={user} t={t}/>:tab==='weather'?<ConditionsTab t={t}/>:tab==='contacts'?<Contacts t={t}/>:tab==='profile'?<div className="mt-6"><AccountTools user={user} t={t}/></div>:tab==='relief'? <div className="mt-5"><Relief user={user} t={t}/></div> : <section className="mt-5 ui-surface p-4 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="ui-heading">{emergency?t('Emergency queue','आपातकालीन सूची'):tabs[tab][1]} {data && <span className="text-rust">({rows.length})</span>}</h2>
        <button disabled={refreshing} aria-busy={refreshing} onClick={manualRefresh} className="flex min-h-11 items-center gap-2 text-sm font-bold text-slate-600"><RefreshCw size={16}/>{t('Refresh','रीफ़्रेश')} {data?.at.toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</button>
      </div>
      {emergency && <p className="mt-1 text-sm leading-6 text-slate-600">{t('Highest priority first, then longest waiting. Only cases with automatic matching enter dispatch.','पहले अधिक गंभीर मामले, फिर सबसे पुराने अनुरोध। केवल स्वतः मिलान वाले अनुरोधों पर स्वयंसेवक अपने आप चुने जाते हैं।')}</p>}
      <div className="my-4 flex flex-wrap gap-3 max-sm:[&_select]:min-w-0 max-sm:[&_select]:flex-1 max-sm:[&_label]:basis-full">
        <label className="ui-filter flex min-w-0 flex-[1_1_220px] items-center gap-3">
          <Search size={18}/><input type="search" value={search} onChange={e=>setSearch(e.target.value)} aria-label={t('Search','खोजें')} placeholder={emergency?t('Search ID, name or address','आईडी, नाम या पता खोजें'):t('Search','खोजें')} className="min-w-0 flex-1 outline-none!"/>
        </label>
        {!activity && <select aria-label={t('Filter','फ़िल्टर')} value={filter} onChange={e=>setFilter(e.target.value)} className={select}>
          <option value="">{t('All','सभी')}</option>{Object.entries(options).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}
        </select>}
        {emergency && <select className={select} aria-label={t('Priority','प्राथमिकता')} value={level} onChange={e=>setLevel(e.target.value)}>
          <option value="">{t('All priorities','सभी प्राथमिकताएँ')}</option>{Object.entries(levels).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}
        </select>}
      </div>
      {emergency&&data&&<div className="mb-3 flex flex-wrap items-center justify-between">
        <button aria-expanded={mapOpen} onClick={()=>setMapOpen(!mapOpen)} className="flex min-h-11 items-center gap-2 font-extrabold"><RadioTower size={19} className="text-rust"/>{t('Live map','लाइव मानचित्र')}<ChevronDown size={17} className={mapOpen?'rotate-180':''}/></button>
        <Link className="flex min-h-11 items-center gap-2 text-sm font-bold text-rust" to="#closures"><MapPinned size={17}/>{t('Simulate closure','सड़क बंद करके देखें')}</Link>
        <Link className="flex min-h-11 items-center gap-2 text-sm font-bold text-rust" to="#analytics"><ChartColumn size={17}/>{t('View analytics','विश्लेषण देखें')}</Link>
      </div>}
      <div className={emergency&&mapOpen&&data?'grid items-start gap-5 xl:grid-cols-[1.1fr_1fr]':''}>
      {emergency&&mapOpen&&data&&<div className="min-w-0 xl:sticky xl:top-20">
        {mapView(false)}
      </div>}
      <dialog ref={mapDialog} onClose={()=>{if(expanded)navigate('#emergencies',{replace:true})}} aria-label={t('Live map','लाइव मानचित्र')} className="m-0 h-dvh max-h-none w-screen max-w-none p-4 [&_[role=region]]:h-[calc(100dvh-12rem)]!">
        {expanded&&mapView(true)}
        {expanded&&error&&<p role="alert">{t('Map updates unavailable','मानचित्र अपडेट उपलब्ध नहीं हैं')}</p>}
      </dialog>
      <div className="min-w-0">
      {(filter||level||search)&&<button onClick={()=>{setFilter('');setLevel('');setSearch('')}} className="min-h-11 text-sm font-bold text-rust underline">{t('Reset filters','फ़िल्टर हटाएँ')}</button>}
      {error && <RefreshError t={t} retry={manualRefresh} refreshing={refreshing} stale={!!data}/>}
      <p role="status" className="font-bold text-rust">{message}</p>
      {!data&&!error&&<LoadingRows t={t} count={3}/>}
      {data&&!error&&!rows.length&&((filter||level||search)?
        <EmptyState icon={Search} title={t('No matching records','कोई रिकॉर्ड नहीं मिला')}>
          {t('Try a shorter search or reset the filters above.','कम शब्दों से खोजें या ऊपर के फ़िल्टर हटाएँ।')}
        </EmptyState>:
        <EmptyState icon={emergency?RadioTower:ClipboardList} title={emergency?t('No rescue requests yet','अभी कोई बचाव अनुरोध नहीं है'):t('No records yet','अभी कोई रिकॉर्ड नहीं है')}>
          {emergency?t('Incoming requests will appear here in priority order.','नए अनुरोध प्राथमिकता के अनुसार यहाँ दिखेंगे।'):t('New records will appear here automatically.','नए रिकॉर्ड यहाँ अपने आप दिखेंगे।')}
        </EmptyState>)}
      {rows.slice(0,limit).map((row,i)=>activity?
        <div key={i} className="flex flex-wrap justify-between gap-2 border-t border-slate-200 py-4 text-sm wrap-anywhere"><span><b>{row.actorName}</b> · {row.label} · {row.target}{row.note && <span className="block">{row.note}</span>}</span>{date(row.at,t)}</div>
        : emergency?<Emergency available={available} assigned={byId.get(row.activeVolunteer)} key={row._id} {...{row,t,busy,save,user,message,setMessage}}/>:<Person key={tab+row._id+row.application?.id+row.application?.status+row.suspended} {...{row,t,busy,save,review}}/>)}
      {rows.length>limit && <button className={button} onClick={()=>setLimit(limit+15)}>{t('Show more','और देखें')}</button>}
      </div></div>
    </section>}
  </div>
}

function Record({icon:Icon,title,subtitle,badges,children,drawer,reset,t,message}) {
  const dialog=useRef(null)
  const [opened,setOpened]=useState(false)
  if(drawer)return <>
    <button onClick={()=>{reset();setOpened(true);dialog.current.showModal()}} className="flex w-full items-center gap-3 border-t border-slate-200 py-5 text-left hover:bg-orange-50">
      <Icon className="shrink-0 text-rust" size={21}/>
      <span className="min-w-0 flex-1">
        <b>{title}</b>
        <span className="mt-1 block wrap-anywhere text-sm text-slate-600">{subtitle}</span>
        <span className="mt-2 flex flex-wrap gap-2 wrap-anywhere">{badges}</span>
      </span>
      <ChevronRight size={18}/>
    </button>
    <dialog ref={dialog} onClose={()=>setOpened(false)} aria-label={title} className="side-sheet my-0 mr-0 ml-auto h-dvh max-h-none w-[850px] max-w-full overscroll-contain bg-canvas text-ink shadow-xl backdrop:bg-ink/45">
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white p-4">
        <h3 className="text-lg font-extrabold">{title}</h3>
        <button aria-label={t('Close case','मामला बंद करें')} onClick={()=>dialog.current.close()} className="grid size-11 place-items-center rounded-full bg-paper text-rust"><X size={20}/></button>
      </div>
      {opened&&<div className="p-4 wrap-anywhere sm:p-7">
        <div className="flex flex-wrap gap-2">{badges}</div>
        <p role="status" className="my-3 font-bold text-rust">{message}</p>
        <div className="grid min-w-0 gap-6 text-sm leading-relaxed md:grid-cols-2">{children}</div>
      </div>}
    </dialog>
  </>

  return <details className="group border-t border-slate-200 py-2 wrap-anywhere">
    <summary className="flex min-h-17 list-none items-center gap-3 py-2">
      <span className="hidden size-11 shrink-0 place-items-center rounded-2xl bg-slate-100 text-rust sm:grid"><Icon size={21}/></span>
      <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-3">
        <span className="min-w-0"><b className="block">{title}</b><span className="text-sm text-slate-600">{subtitle}</span></span>
        <span className="flex flex-wrap gap-2">{badges}</span>
      </span>
      <ChevronDown className="shrink-0 group-open:rotate-180" size={18}/>
    </summary>
    <div className="mb-3 grid min-w-0 gap-5 rounded-2xl bg-slate-100 p-4 text-sm leading-relaxed sm:p-6 md:grid-cols-2">{children}</div>
  </details>
}

function Emergency({row,t,busy,save,user,message,setMessage,available,assigned}) {
  const [selection,setSelection]=useState('')
  const selected=available.find(u=>u._id===selection)
  const [report,setReport]=useState(null)
  const next=Object.keys(steps)[Object.keys(steps).indexOf(row.status)+1]
  const id='#'+row._id.slice(0,8)
  const assignTo=volunteer=>save('admin/assign/'+row._id,{volunteerId:volunteer._id},id+' · '+t('Assign to ','कार्य सौंपें ')+volunteer.fullName+'?')
  const change=status=>save('requests/'+user.id+'/'+row._id+'/status',{status},id+' · '+t(...steps[status])+'?')
  return <Record drawer reset={()=>setMessage('')} t={t} message={message} icon={row.kind==='sos'?Siren:RadioTower} title={row.kindName+' · '+id}
    subtitle={[row.address||'GPS',date(row.createdAt,t),unassigned(row)&&(row.automatic?t('Auto dispatch','स्वतः आवंटन'):t('Manual review','समीक्षा बाकी'))].filter(Boolean).join(' · ')}
    badges={<>{row.activeVolunteer && tag(row.responder)}{tag(t(...levels[priority(row)]),priority(row))}{tag(row.status==='submitted' ? (row.activeVolunteer?t('Awaiting acceptance','स्वीकृति बाकी'):t('Unassigned','कार्य नहीं सौंपा गया')) : t(...steps[row.status]),row.status)}</>}>
    <div className="space-y-2">
      <b>{row.ownerName}</b>
      <p>{row.details}</p>
      {active(row)&&row.details&&<Analysis t={t} text={row.details} kind={row.kind} sos={row.kind==='sos'} report={report} setReport={setReport}/>}
      {row.hasImage&&<Media path={'incident/'+row._id} t={t}/>}
      {row.feedback?.rating&&<p className="font-bold text-rust">★ {row.feedback.rating}/5 · {row.feedback.comment}</p>}
      {row.people && <p>{t('People affected','प्रभावित लोग')} · {row.people}</p>}
      <DispatchStatus row={row} t={t}/>
      {active(row) && <CaseMap row={row} point={selected?.point||assigned?.point} t={t}/> }
      {row.latitude!=null && <p>GPS · {row.latitude}, {row.longitude}</p>}
      {row.phone && <a className="inline-flex min-h-11 items-center font-bold text-rust underline" href={'tel:'+row.phone.replace(/[^+\d]/g,'')}>{row.phone}</a>}
      <ol>{row.history?.map((e,i)=><li key={i} className="flex items-center gap-2 py-1"><Clock3 className="shrink-0" size={15}/>{t(...steps[e.status])} · {date(e.at,t)}</li>)}</ol>
    </div>
    {active(row) && <div className="flex flex-col items-start gap-4">
      <label className="flex max-w-full flex-wrap items-center gap-3 font-bold">{t('Priority','प्राथमिकता')}
        <select disabled={busy} className={select} value={priority(row)} onChange={e=>save('admin/priority/'+row._id,{priority:e.target.value,previous:priority(row)},id+' · '+t(...levels[e.target.value])+'?')}>
          {Object.entries(levels).map(([key,label])=><option key={key} value={key}>{t(...label)}</option>)}
        </select>
      </label>
      {row.activeVolunteer ? <div className="w-full space-y-2 rounded-xl bg-white p-4">
        <b>{row.responder}</b>
        <p>{!assigned || assigned.suspended || assigned.role!=='volunteer' ? t('Access removed. Withdraw and reassign.','पहुँच हटा दी गई। कार्य वापस लें।') : row.status==='submitted'?t('Waiting for volunteer acceptance','स्वीकृति की प्रतीक्षा है'):t('Volunteer confirmed','स्वयंसेवक ने स्वीकार किया')}</p>
        <p>{assigned?.application?.phone}</p>
        <p>{date(row.assignedAt,t)}</p>
        <button disabled={busy} className="min-h-11 font-bold text-red-800 underline" onClick={()=>save('admin/assign/'+row._id,{volunteerId:null,assignmentId:row.assignmentId},t('Withdraw assignment and return this case to Submitted?','कार्य वापस लेकर अनुरोध फिर से दर्ज करें?'))}>{t('Withdraw assignment','कार्य वापस लें')}</button>
      </div> : row.status==='submitted' && <MatchPanel {...{row,available,report,t,assignTo,busy,selection,setSelection}}/>}
      {!row.activeVolunteer && row.status!=='awaiting' && <button disabled={busy} className={button} onClick={()=>change(next)}>{t('Mark as','स्थिति बदलें')} · {t(...steps[next])}</button>}
      {row.status==='submitted' && <button disabled={busy} className="min-h-11 font-bold text-red-800 underline" onClick={()=>change('cancelled')}>{t('Cancel request','अनुरोध रद्द करें')}</button>}
    </div>}
  </Record>
}

function Person({row,t,busy,save,review}) {
  const app=row.application
  const [viewed,setViewed]=useState(false)
  const choices = review ? row.suspended?[]:app.status==='pending'?['approve','reject']:app.status==='approved'?['revoke']:[]
    :row.role==='admin'?[]:[row.suspended?'restore':'suspend']
  function submit(e) {
    e.preventDefault()
    const action=e.nativeEvent.submitter.value
    const note=e.currentTarget.elements.note.value.trim()
    if (note) save('admin/users/'+row._id,{action,note,applicationId:app?.id,verified:e.currentTarget.elements.checked?.checked},t(...actions[action])+' · '+row.fullName+'?')
  }
  return <Record icon={review?BadgeCheck:UsersRound} title={row.fullName} subtitle={review?[app.city,app.submittedAt?date(app.submittedAt,t):t('Date unavailable','तारीख उपलब्ध नहीं')].join(' · '):row.email}
    badges={<>{tag(review?t(...states[app.status]):t(...roles[row.role]),review?app.status:row.role)}{row.suspended && tag(t(...roles.suspended),'suspended')}</>}>
    <div className="space-y-2">
      <b>{row.email}</b>
      {review ? <>
        {app.hasProof&&<Media path={'proof/'+row._id+'?application='+app.id} t={t} onReady={()=>setViewed(true)}/>}
        {app.status==='pending'&&!app.hasProof&&<p>{t('No scan. Request a new application.','प्रमाण पत्र नहीं है। दोबारा आवेदन माँगें।')}</p>}
        <p>{app.phone} · {app.availability}</p><p className="whitespace-pre-wrap">{app.skills}</p>
        {app.note && <p>{app.note}</p>}
      </> : <><p>{row.city}</p><p>{t('Joined','पंजीकरण')} · {date(row.createdAt,t)}</p></>}
    </div>
    {!!choices.length && <form onSubmit={submit}>
      <label className="font-bold">{review?t('Decision note visible to applicant','आवेदक के लिए निर्णय का कारण'):t('Reason for account change','बदलाव का कारण')}
        <textarea name="note" onInput={e=>e.target.setCustomValidity(e.target.value.trim()?"":t("Enter a reason","कारण लिखें"))} maxLength={300} required className="field" rows={2}/>
      </label>
      {choices.includes('approve') && <label className="mt-2 flex min-h-11 items-center gap-2"><input type="checkbox" name="checked" className="size-5 shrink-0 accent-rust"/>{t('I verified contact details and qualifications.','मैंने संपर्क और योग्यता जाँची है।')}</label>}
      <div className="mt-3 flex flex-wrap gap-3">{choices.map(key=><button key={key} type="submit" disabled={busy||(key==='approve'&&!viewed)} value={key} className={button}
        onClick={e=>{const form=e.currentTarget.form; if(form.elements.checked) form.elements.checked.required=key==='approve'}}>{t(...actions[key])}</button>)}</div>
    </form>}
  </Record>
}

// Mounted only while the admin's case drawer is open.
function MatchPanel({row,available,report,t,assignTo,busy,selection,setSelection}){
  const [routes,setRoutes]=useState(null)
  const [failed,setFailed]=useState(false)
  const roster=available.map(u=>u._id).sort().join(',')
  useEffect(()=>{
    const controller=new AbortController()
    let timer
    setRoutes(null)
    async function refresh(){
      try {
        const {data}=await api.get('/auth/admin/matches/'+row._id,{signal:controller.signal,timeout:8000})
        if(controller.signal.aborted)return
        setRoutes(new Map(data.routes.map(r=>[r.id,r.road])))
        setFailed(false)
      }catch{
        if(controller.signal.aborted)return
        setRoutes(new Map())
        setFailed(true)
      }
      timer=setTimeout(refresh,45000)
    }
    refresh()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[row._id,roster])
  const candidates=recommend(rank(row,available),report||localReport(row.details||'',row.kind))
    .map(u=>({...u,road:routes?.get(u._id)})).sort(compareRoadMatches)
  const best=candidates.find(u=>routes?.has(u._id)&&u.road!==null)
  const selected=candidates.find(u=>u._id===selection)
  const label=u=>u.road===null?t('No driving route','सड़क मार्ग नहीं मिला'):
    u.road?roadLabel(u.road,t):Number.isFinite(u.km)?kmLabel(u.km)+' '+t('straight line','सीधी दूरी'):t('No distance','दूरी नहीं')
  return <div className="grid w-full min-w-0 gap-3">
    <p role="status" className="text-sm font-semibold text-slate-600">
      {!routes?t('Checking driving routes…','सड़क मार्ग जाँच रहे हैं…'):
        failed?t('Route check unavailable. Verify access manually.','रास्ता जाँच नहीं सके। खुद पुष्टि करें।'):
        best?.road?t('OSRM driving estimates · No live traffic','OSRM अनुमान · लाइव ट्रैफ़िक शामिल नहीं'):
        best?t('Road data unavailable. Using straight-line distance.','सड़क की जानकारी नहीं मिली। सीधी दूरी का अनुमान है।'):
        t('No automatic match. Verify access before assigning manually.','स्वतः मिलान नहीं मिला। कार्य सौंपने से पहले रास्ते की जाँच करें।')}
    </p>
        {!selected&&best&&(best.matches.length>0||Number.isFinite(best.km)||best.reviews)&&<div className="min-w-0 rounded-2xl border border-orange-200 bg-paper p-4">
          <div className="flex items-center gap-2 text-sm font-extrabold text-rust"><UserCheck size={19}/>{t('Suggested volunteer','सुझाया गया स्वयंसेवक')}</div>
          <strong className="mt-2 block text-lg">{best.fullName}</strong>
          <p className="my-1 text-sm">{label(best)} · {best.reviews?'★ '+(best.reviews.total/best.reviews.count).toFixed(1)+' ('+best.reviews.count+')':t('No ratings yet','रेटिंग बाकी')}</p>
          <p className="text-sm font-bold">{best.matches.map(s=>t(...skillNames[s])).join(' · ')||t('Check skills manually','कौशल जाँचें')}</p>
          {best.primary&&<p className="mt-1 text-xs font-semibold text-rust">{best.primaryMatch?t('Primary skill matched','मुख्य कौशल मिला'):t('Verify primary skill','मुख्य कौशल जाँचें')} · {t(...skillNames[best.primary])}</p>}
          <p className="my-3 text-sm">{t('Confirm the assignment to send this task to the volunteer.','कार्य भेजने के लिए असाइनमेंट की पुष्टि करें।')}</p>
          <button type="button" disabled={busy} className={button+' w-full'} onClick={()=>assignTo(best)}>{t('Assign to ','कार्य सौंपें ')}{best.fullName}</button>
        </div>}
        <label className="min-w-0 font-bold">{t('Available volunteers','उपलब्ध स्वयंसेवक')}
          <select className="field" disabled={!routes} value={selected?selection:''} onChange={e=>setSelection(e.target.value)}>
            <option value="">{candidates.length?t('Choose a volunteer','स्वयंसेवक चुनें'):t('None available','कोई उपलब्ध नहीं')}</option>
            {candidates.map(u=><option key={u._id} value={u._id}>{u.fullName} · {u.application.city} · {label(u)}</option>)}
          </select>
        </label>
        {selected && !selected.road && <p className="font-bold text-rust">{t('Check the route with this volunteer before assigning.','कार्य सौंपने से पहले स्वयंसेवक से रास्ते की पुष्टि करें।')}</p>}
        {selected && <p>{selected.application.skills} · {selected.application.availability}</p>}
        {selected && <button disabled={busy||!routes} className={button} onClick={()=>assignTo(selected)}>{t('Assign to ','कार्य सौंपें ')}{selected.fullName}</button>}
      </div>
}










