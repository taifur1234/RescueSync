import {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,Check,HeartHandshake,MapPin,Phone,Plus,RefreshCw,Search,ShieldCheck,UserRound,UsersRound,X} from 'lucide-react'
import {FileField,Media} from './Extras.jsx'
import {useLiveRefresh} from './liveEvents.jsx'
import {api} from './useAccount.js'
import RescueMap from './RescueMap.jsx'

const panel='ui-panel'
const button='ui-button '
const primary=button+'ui-primary'
const secondary=button+'ui-secondary'
const link='ui-link'
const title='ui-heading'
const date=(at,t)=>new Date(at).toLocaleString(t('en-IN','hi-IN'),{dateStyle:'medium',timeStyle:'short'})
const states={pending:['Awaiting review','समीक्षा बाकी'],published:['Published','प्रकाशित'],rejected:['Rejected','अस्वीकृत'],reunited:['Reunited','मिल गए'],withdrawn:['Withdrawn','वापस लिया']}

export default function Family({user,t,missing}){
  const [rows,setRows]=useState(null)
  const [version,setVersion]=useState(0)
  const [failed,setFailed]=useState(false)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const refresh=()=>setVersion(n=>n+1)
  useLiveRefresh(['family'],refresh)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    api.get(missing?'/auth/missing':'/auth/family',{signal}).then(({data})=>{
      if(!signal.aborted){setRows(data);setFailed(false)}
    }).catch(()=>{if(!signal.aborted){setFailed(true);setRows(null)}})
    const timer=setTimeout(refresh,30000)
    return ()=>{controller.abort();clearTimeout(timer)}
  },[missing,version])
  async function save(path,body,message){
    if(busy)return false
    setBusy(true);setNotice('')
    try{
      await api.post('/auth/'+path,body)
      setNotice(message)
      return true
    }catch(e){
      const code=e.response?.status
      setNotice(code===429?t('Too many attempts. Try again shortly.','कुछ देर बाद कोशिश करें।'):
        path==='family/invite'&&[400,404,409].includes(code)?t('Check the registered email and existing invitations.','पंजीकृत ईमेल और मौजूदा निमंत्रण जाँचें।'):
        code===400?t('Check all details, dates and photo.','विवरण, तारीख और फ़ोटो जाँचें।'):t('Update unconfirmed. Refresh and check again.','पुष्टि नहीं हुई। फिर जाँचें।'))
      return false
    }finally{setBusy(false);refresh()}
  }
  const props={user,t,rows,save,busy,setNotice}
  return <>
    {notice&&<div role="status" className="sticky top-20 z-20 mb-4 flex items-center justify-between gap-3 rounded-xl border border-orange-200 bg-paper px-4 py-1 text-sm font-bold text-rust shadow-sm">{notice}
      <button className="grid size-11 shrink-0 place-items-center" onClick={()=>setNotice('')} aria-label={t('Dismiss message','संदेश हटाएँ')}><X size={18}/></button></div>}
    {failed?<button className={secondary} onClick={refresh}><RefreshCw size={16}/>{t('Unable to load. Retry','फिर कोशिश करें')}</button>:
      !rows?<p role="status">{t('Loading…','लोड हो रहा है…')}</p>:missing?<Finder {...props}/>:<Safety {...props}/>}
  </>
}

function Safety({rows,t,user,busy,save,setNotice}){
  const [gps,setGps]=useState(null)
  const [open,setOpen]=useState('')
  const request=useRef(0)
  useEffect(()=>()=>{request.current++},[])
  const members=rows.filter(r=>r.accepted&&r.name)
  const latest=members.map(r=>r.mine).filter(Boolean).sort((a,b)=>b.at.localeCompare(a.at))[0]
  function toggle(){
    const id=++request.current
    if(gps){setGps(null);return}
    const fail=()=>{if(request.current===id){setGps(null);setNotice(t('GPS unavailable. You can check in without it.','GPS उपलब्ध नहीं है। बिना GPS स्थिति भेजें।'))}}
    if(!navigator.geolocation)return fail()
    setGps('loading')
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(request.current===id)setGps({latitude:coords.latitude,longitude:coords.longitude})
    },fail,{timeout:10000,maximumAge:30000})
  }
  async function check(state){
    const result=await save('family/checkin',{state,...(state==='clear'?{}:gps)},state==='clear'?t('Check-in cleared.','स्थिति हटाई गई।'):t('Update shared with your family.','परिवार को सूचना भेजी गई।'))
    if(result){request.current++;setGps(null)}
  }
  async function invite(e){
    e.preventDefault()
    const form=e.currentTarget
    if(await save('family/invite',{email:form.elements.email.value},t('Invitation sent in RescueSync.','निमंत्रण भेजा गया।')))form.reset()
  }
  const status=s=>s==='safe'?t('Safe','सुरक्षित'):t('Needs help','मदद चाहिए')
  return <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_1fr]">
    <div className="min-w-0 space-y-5">
      <div className="relative isolate overflow-hidden rounded-3xl bg-ink p-6 text-white sm:p-8">
        <svg aria-hidden="true" className="pointer-events-none absolute -top-8 -right-12 -z-10 w-64 opacity-50" viewBox="0 0 240 190" fill="none" stroke="#fb6b0d">
          {[38,56,76,96,116].map(r=><circle key={r} cx="135" cy="72" r={r} opacity=".55"/>)}
          <path d="M60 104L135 72 175 142" strokeDasharray="4 4" strokeWidth="2"/>
          {[[60,104],[135,72],[175,142]].map(([x,y])=><circle key={x} cx={x} cy={y} r="7" fill="#ffecdb" strokeWidth="3"/>)}
        </svg>
        <HeartHandshake className="mb-5 text-orange-300" size={32}/>
        <h2 className="max-w-sm ui-page-title">{t('Let family know','परिवार को बताएँ')}</h2>
        <p className="mt-2 max-w-sm text-sm leading-6 text-paper">{members.length?t('Only accepted contacts receive this update. For rescue, submit a separate SOS.','केवल जुड़े सदस्यों को सूचना मिलेगी। बचाव के लिए अलग SOS भेजें।'):t('Invite someone you trust. Once they accept, you can share your safety status.','भरोसेमंद व्यक्ति को जोड़ें। स्वीकृति के बाद अपनी स्थिति साझा करें।')}</p>
        {latest&&<p className="mt-4 text-sm font-bold">{t('Last sent','पिछली सूचना')} · {status(latest.state)} · {date(latest.at,t)}</p>}
        <div className="mt-6 flex flex-wrap gap-3">
          <button disabled={!members.length||busy||gps==='loading'} onClick={()=>check('safe')} className={button+'min-h-13 grow bg-white text-emerald-900 hover:bg-emerald-50'}><ShieldCheck size={20}/>{t("I'm safe",'मैं सुरक्षित हूँ')}</button>
          <button disabled={!members.length||busy||gps==='loading'} onClick={()=>check('help')} className={button+'min-h-13 grow bg-rust text-white ring-1 ring-orange-300 hover:bg-orange-900'}>{t('I need help','मुझे मदद चाहिए')}</button>
        </div>
        {members.length>0&&<label className="mt-3 flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input type="checkbox" className="size-5 shrink-0 accent-rust" checked={!!gps} disabled={busy} onChange={toggle}/>
          {gps==='loading'?t('Locating…','स्थान खोज रहे हैं…'):t('Include my GPS once · visible for 1 hour','एक बार GPS भेजें · 1 घंटे तक दिखेगा')}
        </label>}
        {latest&&<button disabled={busy} onClick={()=>check('clear')} className="min-h-11 text-sm font-bold text-orange-100 underline">{t('Clear status and location','स्थिति और स्थान हटाएँ')}</button>}
      </div>
      <form onSubmit={invite} className={panel}>
        <h3 className={title}>{t('Invite a contact','संपर्क जोड़ें')}</h3>
        <label className="mt-4 block text-sm font-bold">{t('RescueSync account email','RescueSync खाते का ईमेल')}<input className="field" name="email" autoComplete="off" type="email" required maxLength={254}/></label>
        <button className={primary+' mt-4'} disabled={busy}><Plus size={17}/>{t('Send invitation','निमंत्रण भेजें')}</button>
        <p className="mt-3 text-xs leading-5 text-slate-600">{t('In-app invitations show your name and account email. Only accept people you recognize.','ऐप में निमंत्रण पर आपका नाम और ईमेल दिखेगा। केवल परिचितों को स्वीकारें।')}</p>
      </form>
    </div>
    <div className={panel}>
      <h3 className={title}>{t('Your circle','आपका परिवार')} · {members.length}</h3>
      {!rows.length&&<div className="my-5 rounded-2xl bg-slate-100 p-5 text-center"><UsersRound className="mx-auto mb-3 text-rust"/><p className="text-sm font-semibold">{t('Invitations and check-ins will appear here.','निमंत्रण और स्थिति यहाँ दिखेंगे।')}</p></div>}
      {rows.map(r=>{
        const s=r.theirs
        const located=Number.isFinite(s?.latitude)&&Date.now()-Date.parse(s.at)<3600000
        const remove=r.accepted?t('Remove','हटाएँ'):r.outgoing?t('Cancel invitation','निमंत्रण रद्द करें'):t('Decline','अस्वीकार करें')
        const act=action=>save('family/links/'+r.id,{action},t('Circle updated.','परिवार सूची बदली।'))
        return <article key={r.id} className="mt-5 border-t border-slate-200 pt-5">
          <div className="flex items-center gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-full bg-paper font-extrabold text-rust">{r.name?.[0]||'–'}</span>
            <div className="min-w-0"><h4 className="font-extrabold">{r.name||t('Unavailable','अनुपलब्ध')}</h4>
              <p className="mb-1 text-xs text-slate-600">{r.email}</p>
              <p className={'text-sm font-bold '+(s?.state==='help'?'text-red-800':s?'text-emerald-800':'text-slate-600')}>{s?status(s.state):r.accepted?t('No check-in yet','अभी स्थिति नहीं है'):r.outgoing?t('Invitation sent','निमंत्रण भेजा'):t('Wants to connect','जुड़ना चाहते हैं')}</p>
              {s&&<p className="mt-1 text-xs text-slate-600">{date(s.at,t)}</p>}
            </div>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-5">
            {!r.accepted&&!r.outgoing&&r.name&&<button className={secondary} disabled={busy} onClick={()=>act('accept')}><Check size={17}/>{t('Accept','स्वीकारें')}</button>}
            {located&&<button className={link} onClick={()=>setOpen(open===r.id?'':r.id)}><MapPin size={16}/>{open===r.id?t('Hide map','मानचित्र छिपाएँ'):t('View location','स्थान देखें')}</button>}
            <button className="min-h-11 text-sm font-bold text-slate-600 hover:text-rust" disabled={busy} onClick={()=>{if(!r.accepted||window.confirm(remove+' '+r.name+'?'))act('remove')}}>{remove}</button>
          </div>
          {located&&open===r.id&&<RescueMap t={t} points={[{...s,label:r.name,here:true}]}/>}
        </article>
      })}
      {user.role!=='admin'&&<div className="mt-5 border-t border-slate-200 pt-5">
        <h4 className="font-extrabold">{t('Emergency contact','आपातकालीन संपर्क')}</h4>
        {user.contactPhone&&<a className={link+' mr-5'} href={'tel:'+user.contactPhone.replace(/[^+\d]/g,'')}><Phone size={17}/>{user.contactName} · {user.contactPhone}</a>}
        <Link className={link} to="#profile">{t('Edit in profile','प्रोफ़ाइल में बदलें')}<ArrowUpRight size={16}/></Link>
      </div>}
    </div>
  </div>
}
function Finder({user,t,rows,save,busy,setNotice}){
  const admin=user.role==='admin'
  const [show,setShow]=useState(false)
  const [scope,setScope]=useState(admin?'review':'published')
  const [term,setTerm]=useState('')
  const [city,setCity]=useState('')
  const [age,setAge]=useState('')
  const [image,setImage]=useState(null)
  const match=(value,q)=>value.toLowerCase().includes(q.trim().toLowerCase())
  const review=r=>r.state==='pending'||r.sightings.some(s=>s.state==='pending')
  const list=rows.filter(r=>(scope==='review'?review(r):scope==='mine'?r.mine:scope==='published'?r.state==='published':true)
    &&match(r.name,term)&&match(r.city,city)&&(age===''||r.age===Number(age)))
  const tabs=[['published',t('Searching','तलाश जारी')],['mine',t('My reports','मेरी रिपोर्ट')]]
  if(admin)tabs.unshift(['review',t('Review','समीक्षा')+' ('+rows.filter(review).length+')'],['all',t('All','सभी')])
  async function submit(e){
    e.preventDefault()
    const fields=Object.fromEntries(new FormData(e.currentTarget))
    const seen=new Date(fields.seen)
    if(!(seen<=new Date()))return setNotice(t('Last seen time cannot be in the future.','भविष्य का समय नहीं चुनें।'))
    if(await save('missing',{...fields,age:Number(fields.age),seen:seen.toISOString(),consent:fields.consent==='on',image},t('Report submitted for review.','रिपोर्ट समीक्षा के लिए भेजी गई।'))){
      setShow(false);setImage(null);setScope('mine');setTerm('');setCity('');setAge('')
    }
  }
  return <div className="space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-ink p-6 text-white sm:p-8">
      <div className="max-w-xl"><h2 className="ui-page-title">{t('Missing person finder','लापता व्यक्ति की तलाश')}</h2>
        <p className="mt-2 text-sm leading-6 text-paper">{t('Search reviewed reports or share a sighting privately with moderators. This does not file a police report.','समीक्षित रिपोर्ट खोजें या व्यवस्थापक को निजी सूचना दें। यह पुलिस रिपोर्ट नहीं है।')}</p>
      </div>
      <button className={button+' bg-paper text-rust hover:bg-white'} aria-expanded={show} onClick={()=>{setShow(!show);setImage(null);setNotice('')}}>{show?<X size={17}/>:<Plus size={17}/>}{show?t('Close form','बंद करें'):t('Report missing person','लापता व्यक्ति की रिपोर्ट')}</button>
    </div>
    {show&&<form className={panel} onSubmit={submit}>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-bold sm:grid-cols-2">
        <label>{t('Person’s name','व्यक्ति का नाम')}<input required name="name" className="field" maxLength={90}/></label>
        <label>{t('Age in years','आयु (वर्ष)')}<input required name="age" type="number" min="0" max="120" className="field"/></label>
        <label>{t('Last seen city','अंतिम शहर')}<input required name="city" className="field" maxLength={80}/></label>
        <label>{t('Area or landmark','इलाका या पहचान स्थल')}<input required name="area" className="field" maxLength={120}/></label>
        <label className="min-w-0">{t('Last seen (your local time)','अंतिम बार देखा (स्थानीय समय)')}<input required name="seen" type="datetime-local" className="field min-w-0 max-w-full"/></label>
        <FileField label={t('Recent photo (optional)','हाल की फ़ोटो (वैकल्पिक)')} onChange={setImage} t={t}/>
        <label className="sm:col-span-2">{t('Clothing and identifying details','कपड़े और पहचान का विवरण')}<textarea required name="description" rows={3} className="field" maxLength={500}/></label>
        <p className="text-sm font-medium text-slate-600 sm:col-span-2">{t('Leave out phone numbers, private addresses and ID documents. After approval, signed-in members can see the report and photo.','फ़ोन, निजी पता और पहचान पत्र न दें। स्वीकृति के बाद लॉग इन सदस्य रिपोर्ट और फ़ोटो देख सकेंगे।')}</p>
        <label className="flex min-h-11 items-center gap-3"><input required type="checkbox" name="consent" className="size-5 shrink-0 accent-rust"/>{t('I am authorized to share these details.','मुझे यह जानकारी साझा करने की अनुमति है।')}</label>
        <button className={primary+' justify-self-start'} disabled={image==='loading'}>{t('Submit for review','समीक्षा के लिए भेजें')}</button>
      </fieldset>
    </form>}
    <div className={panel}>
      <div className="flex flex-wrap gap-2">{tabs.map(([key,label])=><button key={key} className={button+' text-slate-600 aria-pressed:bg-paper aria-pressed:text-rust'} aria-pressed={scope===key} onClick={()=>setScope(key)}>{label}</button>)}</div>
      <div className="mt-3 grid gap-3 text-sm font-bold sm:grid-cols-[1fr_1fr_110px]">
        <label>{t('Search by name','नाम खोजें')}<input type="search" value={term} onChange={e=>setTerm(e.target.value)} className="field"/></label>
        <label>{t('City','शहर')}<input type="search" value={city} onChange={e=>setCity(e.target.value)} className="field"/></label>
        <label>{t('Age','आयु')}<input type="number" min="0" max="120" value={age} onChange={e=>setAge(e.target.value)} className="field"/></label>
      </div>
      {!list.length&&<div role="status" className="py-9 text-center text-sm text-slate-600"><Search className="mx-auto mb-3 text-rust"/>{t('No matching reports in this view.','इस सूची में कोई रिपोर्ट नहीं मिली।')}</div>}
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-2">{list.map(r=><Person key={r._id} {...{r,admin,save,busy,t}}/>)}</div>
  </div>
}

function Person({r,admin,save,busy,t}){
  const [tip,setTip]=useState(false)
  const [sent,setSent]=useState(false)
  const path='missing/'+r._id
  const active=['published','pending'].includes(r.state)
  function act(action,label,id){
    if(window.confirm(label+' · '+r.name+'?'))save(path+'/review',{action,tip:id},t('Report updated.','रिपोर्ट बदली गई।'))
  }
  async function submit(e){
    e.preventDefault()
    if(await save(path+'/sightings',{note:e.currentTarget.elements.note.value},t('Sighting sent privately for review.','सूचना निजी समीक्षा के लिए भेजी गई।'))){
      setTip(false);setSent(true)
    }
  }
  const action=(key,label,id)=><button disabled={busy} className={['reject','dismiss','withdraw'].includes(key)?link:secondary} onClick={()=>act(key,label,id)}>{label}</button>
  return <article className={panel}>
    <div className="flex flex-wrap items-start gap-4">
      {r.hasPhoto?<div className="w-28 text-xs"><Media path={'missing/'+r._id} t={t}/></div>:<span className="grid size-14 place-items-center rounded-2xl bg-paper text-rust"><UserRound/></span>}
      <div className="min-w-0 flex-1 basis-36">
        <span className="text-xs font-extrabold text-rust">{t(...states[r.state])}</span>
        <h3 className={title}>{r.name} · {r.age}</h3>
        <p className="mt-2 flex items-start gap-1 text-sm font-semibold"><MapPin size={17} className="shrink-0"/>{r.area}, {r.city}</p>
        <p className="mt-1 text-xs text-slate-600">{t('Last seen','अंतिम बार देखा')} · {date(r.seen,t)}</p>
      </div>
    </div>
    <p className="my-4 whitespace-pre-wrap text-sm leading-6">{r.description}</p>
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      {admin&&r.state==='pending'&&<>{action('publish',t('Publish','प्रकाशित करें'))}{action('reject',t('Reject','अस्वीकार करें'))}</>}
      {(r.mine||admin)&&active&&<>{action('reunited',t('Mark reunited','मिल गए'))}{action('withdraw',t('Withdraw','वापस लें'))}</>}
      {!r.mine&&r.state==='published'&&<button className={primary} onClick={()=>setTip(!tip)}>{tip?t('Cancel','रद्द करें'):t('Report a sighting','देखे जाने की सूचना')}</button>}
    </div>
    {tip&&r.state==='published'&&<form className="mt-4" onSubmit={submit}>
      <label className="text-sm font-bold">{t('Where and when did you see them?','आपने कहाँ और कब देखा?')}<textarea className="field" name="note" rows={3} maxLength={500} required/></label>
      <p className="my-3 text-xs leading-5 text-slate-600">{t('An admin may share this note with the reporter. Omit personal contact details.','व्यवस्थापक यह सूचना रिपोर्ट करने वाले को दे सकते हैं। निजी संपर्क न लिखें।')}</p>
      <button className={primary} disabled={busy}>{t('Send sighting','सूचना भेजें')}</button>
    </form>}
    {sent&&<p className="mt-3 text-sm text-rust">{t('Sighting submitted for review.','सूचना समीक्षा के लिए भेजी गई।')}</p>}
    {r.sightings.map(s=><div className="mt-4 rounded-xl bg-slate-100 p-4 text-sm" key={s._id}>
      <b>{t('Sighting','देखे जाने की सूचना')} · {date(s.at,t)}</b><p className="my-2">{s.note}</p>
      {admin&&s.state==='pending'?<div className="flex flex-wrap items-center gap-3">{action('release',t('Share with reporter','रिपोर्टकर्ता को भेजें'),s._id)}{action('dismiss',t('Dismiss sighting','सूचना हटाएँ'),s._id)}</div>:
        <span className="text-xs font-bold text-rust">{s.state==='dismissed'?t('Dismissed','रद्द'):t('Shared with reporter','रिपोर्टकर्ता को भेजा')}</span>}
    </div>)}
  </article>
}
