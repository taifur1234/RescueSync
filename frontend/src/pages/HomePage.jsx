import {useSelectionTrack,useViewChange} from '../components/motion.js'
import {lazy,Suspense,useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {Activity,ArrowDown,ArrowRight,ArrowUpRight,AudioLines,BadgeCheck,Boxes,ChevronDown,HandHeart,HeartHandshake,Phone,RadioTower,RefreshCw,ScanText,ShieldCheck,Siren,UsersRound} from 'lucide-react'
import rescue from '../assets/flood-rescue.webp'
import volunteers from '../assets/volunteers.webp'
import {Contours} from '../components/Brand.jsx'
import {api} from '../components/useAccount.js'
import {destination} from '../components/landingLinks.js'
import './home.css'

const RescueMap=lazy(()=>import('../components/RescueMap.jsx'))
const inline='inline-flex min-h-11 items-center gap-2 font-extrabold text-rust hover:underline underline-offset-4'
const action='action primary'

function usePublicFeed(name,enabled=true){
  const [data,setData]=useState(null)
  const [error,setError]=useState(false)
  const [tick,setTick]=useState(0)
  useEffect(()=>{
    if(!enabled)return
    const controller=new AbortController()
    let timer,loading=false
    const refresh=async()=>{
      if(document.hidden||loading)return
      clearTimeout(timer)
      loading=true
      try{
        const response=await api.get('/public/'+name,{signal:controller.signal})
        if(!controller.signal.aborted){setData(response.data);setError(false)}
      }catch{if(!controller.signal.aborted)setError(true)}
      finally{
        loading=false
        if(!controller.signal.aborted)timer=setTimeout(refresh,60000)
      }
    }
    refresh()
    document.addEventListener('visibilitychange',refresh)
    window.addEventListener('online',refresh)
    return ()=>{
      document.removeEventListener('visibilitychange',refresh)
      window.removeEventListener('online',refresh)
      controller.abort()
      clearTimeout(timer)
    }
  },[name,tick,enabled])
  return {data,error,retry:()=>setTick(n=>n+1)}
}

function Impact({t}){
  const {data,error,retry}=usePublicFeed('impact')
  const figures=[
    ['resolved',ShieldCheck,t('Rescues completed','पूरे हुए बचाव')],
    ['volunteers',BadgeCheck,t('Verified volunteers','सत्यापित स्वयंसेवक')],
    ['reunited',HeartHandshake,t('Reunions reported','पुनर्मिलन दर्ज')],
    ['handoffs',Boxes,t('Supply handoffs','सामग्री वितरण')]
  ]
  return <section aria-label={t('RescueSync activity','RescueSync गतिविधि')} className="border-b border-slate-200 bg-white">
    <div className="wrap py-7 lg:py-10">
      <dl className="impact-strip grid grid-cols-2 gap-y-7 lg:grid-cols-4">
        {figures.map(([key,Icon,label])=><div key={key}>
          <dt className="text-sm font-bold text-slate-600">{label}</dt>
          <dd className="flex items-center gap-3 text-3xl font-extrabold tabular-nums lg:text-4xl"><Icon size={26} className="text-rust" strokeWidth={1.8}/>{Number.isInteger(data?.[key])?data[key].toLocaleString(t('en-IN','hi-IN')):'—'}</dd>
        </div>)}
      </dl>
      {error&&<button onClick={retry} className={inline+' mt-3 text-sm'}><RefreshCw size={16}/>{t('Could not refresh totals. Retry','आँकड़े नहीं मिले। फिर कोशिश करें')}</button>}
    </div>
  </section>
}

function DispatchExample({t}){
  const [closed,setClosed]=useState(false)
  return <section data-reveal className="dispatch-example border-b border-slate-200">
    <div className="wrap section grid items-center gap-8 lg:grid-cols-[.85fr_1.15fr] lg:gap-16">
      <div>
        <h2 className="title">{t('Who can reach them first?','सबसे पहले कौन पहुँच सकता है?')}</h2>
        <p className="mt-5 leading-7 text-slate-700">{t('Three people are stranded by floodwater. Two trained teams are free. The closest team is across the river.','बाढ़ में तीन लोग फँसे हैं। दो प्रशिक्षित दल उपलब्ध हैं। सबसे नज़दीकी दल नदी के उस पार है।')}</p>
        <button aria-pressed={closed} onClick={()=>setClosed(!closed)} className="mt-6 inline-flex min-h-12 items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-extrabold hover:border-rust">
          <span aria-hidden="true" className="bridge-toggle"/>{t('Bridge closed','पुल बंद है')}
        </button>
        <p aria-live="polite" className="mt-5 border-l-[3px] border-rust pl-4 leading-7">
          <strong className="block">{closed?t('Send Team B','दल B को भेजें'):t('Send Team A','दल A को भेजें')}</strong>
          {closed?t('Team B has a clear route on this side of the river. The coordinator can reassign the case.','दल B इसी किनारे से पहुँच सकता है। समन्वयक यह काम दूसरे दल को सौंप सकता है।'):t('The bridge is open. Team A has the shorter route to the stranded group.','पुल खुला है। दल A का रास्ता छोटा है।')}
        </p>
      </div>
      <figure className="overflow-hidden rounded-3xl border border-slate-200 bg-white">
        <svg viewBox="0 0 480 284" className="w-full" aria-hidden="true">
          <defs>
            <pattern id="blocks" width="81" height="65" patternUnits="userSpaceOnUse" patternTransform="rotate(-16)">
              <rect width="81" height="65" fill="#f9f8f4"/>
              <path fill="#ebe8e0" d="M3 3h49v36H3zM56 3h22v36H56zM3 43h75v19H3z"/>
            </pattern>
          </defs>
          <rect width="480" height="284" fill="url(#blocks)"/>
          <path d="M-16 46L244 245L480 173M114 -20L218 310M-10 244L401 -10" fill="none" stroke="#fff" strokeWidth="10"/>
          <path d="M194 -20C175 65 307 139 222 300" fill="none" stroke="#a2cfd8" strokeWidth="41"/>
          <path d="M194 -20C175 65 307 139 222 300" fill="none" stroke="#d8edf1" strokeWidth="2" strokeDasharray="7 9"/>
          <path d="M66 210L102 154L158 170L185 102L328 102L372 76M328 102L381 136L347 199L412 227" fill="none" stroke="white" strokeWidth="14" strokeLinejoin="round"/>
          <path d="M185 102H295" stroke="#686f75" strokeWidth="15"/>
          <path d="M185 102H295" stroke="white" strokeWidth="11"/>
          <g fill="none" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M158 170L185 102L328 102L372 76" stroke={closed?'#797b82':'#b8390a'} strokeDasharray={closed?'4 9':undefined}/>
            <path d="M412 227L347 199L381 136L328 102L372 76" stroke={closed?'#b8390a':'#797b82'} strokeDasharray={closed?undefined:'4 9'}/>
          </g>
          {closed&&<g transform="translate(229 102)"><circle r="16" fill="#9f1d1d"/><path d="M-6 -6L6 6M6 -6L-6 6" stroke="white" strokeWidth="3"/></g>}
          {[[158,170,'A',!closed],[412,227,'B',closed],[372,76,'SOS',true]].map(([x,y,label,on])=>
            <g key={label} transform={'translate('+x+' '+y+')'}>
              <circle r={label==='SOS'?25:19} fill={on?'#a72f08':'#303940'} stroke="white" strokeWidth="3"/>
              <text textAnchor="middle" y="5" fill="white" fontSize="16" fontWeight="800">{label}</text>
            </g>)}
        </svg>
        <figcaption className="flex items-start gap-3 px-5 py-4 text-sm text-slate-600"><RadioTower className="shrink-0 text-rust" size={18}/>{t('Illustrative routes only. A coordinator checks road access and makes the final call.','यह केवल उदाहरण है। समन्वयक रास्ते की जाँच करके अंतिम निर्णय लेता है।')}</figcaption>
      </figure>
    </div>
  </section>
}

function Journey({t}){
  const [role,setRole]=useState(0)
  const {group,track}=useSelectionTrack(role)
  const preview=useViewChange(role)
  const journeys=[
    {label:t('Citizen','नागरिक'),icon:AudioLines,caption:t('Voice SOS','बोलकर SOS'),
      steps:[
        [t('Share your location','अपना स्थान बताएँ'),t('Use GPS, drop a pin or enter a landmark.','GPS इस्तेमाल करें, पिन लगाएँ या कोई नज़दीकी जगह लिखें।')],
        [t('Describe what happened','घटना बताएँ'),t('Type or speak. Check the transcript and suggested details before submitting.','लिखें या बोलें। भेजने से पहले विवरण और सुझाव जाँचें।')],
        [t('Follow the response','मदद की स्थिति देखें'),t('Track progress, chat with your assigned volunteer and confirm when help arrives.','स्थिति देखें, स्वयंसेवक से बात करें और मदद मिलने की पुष्टि करें।')]],
      quote:t('“Three of us are stuck on the roof. The street is flooded.”','“हम तीन लोग छत पर फँसे हैं। गली में पानी भर गया है।”'),
      rows:[[t('Incident','घटना'),t('Flood','बाढ़')],[t('People affected','प्रभावित लोग'),'3'],[t('Suggested skill','सुझाया कौशल'),t('Water rescue','जल बचाव')]]},
    {label:t('Volunteer','स्वयंसेवक'),icon:HandHeart,caption:t('Volunteer task','स्वयंसेवक कार्य'),
      steps:[
        [t('Apply for verification','सत्यापन के लिए आवेदन दें'),t('Share your skills, availability and training document for review.','कौशल, उपलब्धता और प्रशिक्षण प्रमाण साझा करें।')],
        [t('Review your assignment','सौंपा गया कार्य देखें'),t('Check the need and location. Accept only tasks within your training.','स्थिति और स्थान जाँचें। प्रशिक्षण के अनुसार ही कार्य लें।')],
        [t('Keep everyone informed','सभी को अपडेट दें'),t('Update your progress and request confirmation after arrival.','प्रगति बताएँ और पहुँचने पर पुष्टि माँगें।')]],
      quote:t('“I’ve accepted the task. Can you confirm which building you’re in?”','“मैंने कार्य स्वीकार किया है। आप किस इमारत में हैं?”'),
      rows:[[t('Task','कार्य'),t('Water rescue','जल बचाव')],[t('People affected','प्रभावित लोग'),'3'],[t('Status','स्थिति'),t('Accepted','स्वीकृत')]]},
    {label:t('Admin','प्रशासक'),icon:RadioTower,caption:t('Assignment review','कार्य समीक्षा'),
      steps:[
        [t('Review the queue','अनुरोध देखें'),t('Check the report and set its priority. AI suggestions stay editable.','विवरण जाँचें और प्राथमिकता तय करें। AI सुझाव बदल सकते हैं।')],
        [t('Check the match','चयन जाँचें'),t('SOS requests go to nearby available volunteers. Review the assigned person’s skills and distance.','SOS नज़दीकी उपलब्ध स्वयंसेवकों को भेजा जाता है। चुने गए स्वयंसेवक का कौशल और दूरी देखें।')],
        [t('Follow the response','प्रगति देखें'),t('If the offer expires or is declined, RescueSync tries another volunteer. Step in when no match is available.','समय खत्म होने या मना करने पर RescueSync अगला स्वयंसेवक खोजता है। कोई न मिले तो खुद कार्य सौंपें।')]],
      quote:t('“The family needs a water rescue team. Check availability before assigning.”','“परिवार को जल बचाव दल चाहिए। कार्य देने से पहले उपलब्धता जाँचें।”'),
      rows:[[t('Priority','प्राथमिकता'),t('Critical','अति गंभीर')],[t('Primary skill','मुख्य कौशल'),t('Water rescue','जल बचाव')],[t('Decision','निर्णय'),t('Admin review','प्रशासक समीक्षा')]]}
  ]
  const item=journeys[role]
  return <section id="how" data-reveal className="wrap section grid items-center gap-9 lg:grid-cols-2 lg:gap-20">
    <div>
      <h2 className="title">{t('How it works','कैसे काम करता है')}</h2>
      <p className="mt-4 max-w-lg leading-7 text-slate-600">{t('When a call for help gets lost in a group chat, nobody knows who is responding. RescueSync keeps the request, the assignment and the updates together.','ग्रुप चैट में मदद की पुकार खो सकती है। RescueSync में अनुरोध, ज़िम्मेदारी और प्रगति एक जगह दिखते हैं।')}</p>
      <div ref={group} className="selection-group mt-6 inline-flex max-w-full rounded-full bg-paper p-1" role="group" aria-label={t('Choose a role','भूमिका चुनें')}>
        <span aria-hidden="true" ref={track} className="selection-track rounded-full bg-white shadow-sm ring-1 ring-rust/20"/>
        {journeys.map(({label},i)=><button key={i} className="min-h-11 rounded-full px-3 text-xs font-extrabold text-slate-600 aria-pressed:text-rust sm:px-5 sm:text-base" aria-pressed={role===i} onClick={()=>setRole(i)}>{label}</button>)}
      </div>
      <ol className="mt-7 space-y-5" aria-live="polite">{item.steps.map(([title,detail],i)=><li className="flex gap-4" key={i}>
        <span className="mt-1 text-sm font-extrabold text-rust">0{i+1}</span>
        <div><h3 className="text-lg font-extrabold">{title}</h3><p className="mt-1 leading-relaxed text-slate-600">{detail}</p></div>
      </li>)}</ol>
    </div>
    <div ref={preview} className="relative isolate overflow-hidden rounded-[2rem] bg-ink p-6 text-white sm:p-10">
      <Contours/>
      <div className="relative">
        <div className="flex flex-wrap items-center justify-between gap-3"><span className="flex items-center gap-2 font-extrabold"><item.icon className="text-flare"/>{item.caption}</span><span className="text-sm font-bold text-orange-200">{t('Example scenario','उदाहरण')}</span></div>
        <blockquote className="my-8 text-2xl font-bold leading-snug tracking-tight sm:text-3xl">{item.quote}</blockquote>
        <div className="rounded-2xl bg-canvas p-5 text-ink sm:p-6">
          <h3 className="flex items-center gap-2 font-extrabold text-rust"><ScanText size={19}/>{role===0?t('AI suggestions','AI सुझाव'):t('Case details','मामले का विवरण')}</h3>
          <dl className="mt-3 divide-y divide-slate-200">{item.rows.map(([label,value])=><div key={label} className="flex justify-between gap-4 py-3 text-sm"><dt className="text-slate-600">{label}</dt><dd className="text-right font-extrabold">{value}</dd></div>)}</dl>
        </div>
        <Link to="/guides" className="mt-5 inline-flex min-h-11 items-center gap-2 font-bold text-orange-100 hover:underline">{t('Explore safety guides & AI','सुरक्षा गाइड और AI देखें')}<ArrowUpRight size={18}/></Link>
      </div>
    </div>
  </section>
}

function MapPreview({t,user}){
  const section=useRef(null)
  const [near,setNear]=useState(false)
  useEffect(()=>{
    if(!window.IntersectionObserver){setNear(true);return}
    const observer=new IntersectionObserver(([entry])=>setNear(entry.isIntersecting),{rootMargin:'600px'})
    observer.observe(section.current)
    return ()=>observer.disconnect()
  },[])
  const {data,error,retry}=usePublicFeed('earthquakes',near)
  const [selected,select]=useState('')
  const events=(data?.events||[]).slice(0,4)
  const current=events.find(e=>e.id===selected)||events[0]
  const stale=error||Date.now()-data?.generated>900000
  return <section ref={section} data-reveal className="border-y border-slate-200 bg-slate-100">
    <div className="wrap section grid items-center gap-7 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
      <div><h2 className="title">{t('Earthquake watch','भूकंप की जानकारी')}</h2>
        <p className="mt-4 leading-relaxed text-slate-600">{t('Recent USGS reports worldwide, magnitude 2.5 and above. Select a report to explore its location.','दुनिया भर में 2.5 या अधिक तीव्रता के हालिया USGS भूकंप। नक्शे पर देखने के लिए रिपोर्ट चुनें।')}</p>
        {stale&&<button className={inline+' text-sm'} onClick={retry}><RefreshCw size={17}/>{t('Latest data unavailable. Retry','ताज़ा डेटा नहीं मिला। फिर कोशिश करें')}</button>}
        <div className="my-4 space-y-1">{events.map(e=>
          <button key={e.id} onClick={()=>select(e.id)} aria-pressed={e.id===current.id} className="flex min-h-16 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-white aria-pressed:bg-ink aria-pressed:text-white">
            <b className="shrink-0 rounded-lg bg-paper p-2 text-sm text-rust">M{e.mag.toFixed(1)}</b>
            <span><strong className="block text-sm">{e.place||e.latitude+', '+e.longitude}</strong><span className="text-xs">{new Date(e.time).toLocaleString(t('en-IN','hi-IN'),{dateStyle:'medium',timeStyle:'short'})}</span></span>
          </button>)}</div>
        <Link className={inline} to={destination(user,'weather')}>{t('Check your local forecast','स्थानीय मौसम देखें')}<ArrowRight size={17}/></Link>
      </div>
      <div className="min-h-96 min-w-0 sm:min-h-[452px]">
        {current?<><Suspense fallback={<div className="h-80 rounded-2xl bg-slate-200"/>}>
          <RescueMap weather fitZoom={5} large t={t} points={[{...current,label:'M'+current.mag+' · '+(current.place||'USGS')}]}/>
        </Suspense>
        <a className={inline+' text-sm'} target="_blank" rel="noreferrer" href={'https://earthquake.usgs.gov/earthquakes/eventpage/'+encodeURIComponent(current.id)}><Activity size={17}/>{t('View USGS event','USGS रिपोर्ट देखें')}<ArrowUpRight size={16}/></a></>:
          <p className="rounded-2xl bg-white p-8">{error?t('Map preview unavailable.','मानचित्र उपलब्ध नहीं है।'):data?t('No events in this feed.','कोई घटना नहीं मिली।'):t('Loading earthquake reports…','भूकंप की रिपोर्ट लोड हो रही हैं…')}</p>}
      </div>
    </div>
  </section>
}

export default function HomePage({t,user}){
  const volunteer=destination(user,'volunteer')
  const questions=[
    [t('Does RescueSync dispatch emergency services?','क्या RescueSync आपात सेवाएँ भेजता है?'),t('No. RescueSync coordinates community volunteers. A submitted request does not guarantee a response. In India, call 112 for immediate danger.','नहीं। RescueSync सामुदायिक स्वयंसेवकों का समन्वय करता है। अनुरोध पर मदद की गारंटी नहीं है। भारत में तत्काल खतरे पर 112 मिलाएँ।')],
    [t('Who sees my rescue request?','मेरा बचाव अनुरोध कौन देखता है?'),t('You, RescueSync administrators and the assigned volunteer can see case details. Your rescue location never appears on this public map.','आप, व्यवस्थापक और नियुक्त स्वयंसेवक विवरण देख सकते हैं। सार्वजनिक नक्शे पर आपका स्थान नहीं दिखता।')],
    [t('Can I use RescueSync offline?','क्या RescueSync ऑफ़लाइन चलता है?'),t('Once Safety guides shows “Available offline”, you can read the guides and save a draft in that tab. Reconnect, review and submit it to send a request.','“ऑफ़लाइन उपलब्ध” दिखने के बाद गाइड पढ़ें और उसी टैब में ड्राफ़्ट सहेजें। इंटरनेट आने पर जाँचकर भेजें।')],
    [t('How do I check on my family?','परिवार की स्थिति कैसे जानूँ?'),t('Invite a registered contact from Family. Once accepted, you can share a check-in and optionally include a one-time GPS location.','परिवार टैब में पंजीकृत सदस्य को जोड़ें। स्वीकृति के बाद स्थिति और अपनी इच्छा से एक बार GPS स्थान भेजें।')],
    [t('How can I donate supplies?','सामग्री कैसे दान करूँ?'),t('Open Community, choose Offer supplies and submit the details for review. Confirm a match before sharing pickup information.','समुदाय में सामग्री दें चुनें। समीक्षा के लिए विवरण भेजें और स्थान साझा करने से पहले मिलान स्वीकारें।')]
  ]
  const roles=[
    [t('Field rescue','मैदानी बचाव'),t('List your training in water rescue, search or first aid. Only accept tasks you are equipped to handle.','जल बचाव, खोज या प्राथमिक उपचार का प्रशिक्षण बताएँ। अपनी क्षमता के अनुसार कार्य लें।')],
    [t('Relief logistics','राहत सामग्री'),t('Offer transport or help coordinate supplies and pickup points through Community.','परिवहन में मदद करें या समुदाय में सामग्री वितरण का समन्वय करें।')],
    [t('Shelter support','आश्रय सहायता'),t('Help families find open shelters and confirm available space with local coordinators.','परिवारों को आश्रय खोजने और स्थानीय टीम से जगह की पुष्टि करने में मदद करें।')]
  ]
  return <div id="home" className="wrap-anywhere">
    <section className="mission-hero">
      <img src={rescue} fetchPriority="high" className="mission-photo" alt={t('Rescue crew approaching a flooded village by boat','बाढ़ग्रस्त गाँव की ओर नाव में जाते बचावकर्मी')}/>
      <div className="wrap mission-copy">
        <h1>{t('Every call matters.','हर पुकार ज़रूरी है।')}<br/>{t('Teams are limited.','बचाव दल सीमित हैं।')}</h1>
        <p className="mt-6 max-w-[32rem] text-base font-medium leading-relaxed text-white/95 sm:text-lg lg:text-xl">{t('RescueSync helps coordinators assess urgency, find nearby trained volunteers and track each rescue as conditions change.','RescueSync की मदद से समन्वयक खतरे की गंभीरता समझते हैं, नज़दीकी प्रशिक्षित स्वयंसेवक खोजते हैं और हर बचाव की प्रगति देखते हैं।')}</p>
        <div className="mt-8 flex flex-wrap gap-3 max-[520px]:flex-col">
          <Link className="action action-bright" to={destination(user,'sos')}><Siren size={21}/>{user?.role==='admin'?t('Open dashboard','डैशबोर्ड खोलें'):t('Request rescue','बचाव अनुरोध करें')}</Link>
          <Link className="action border border-white/75 bg-black/15 hover:bg-white hover:text-ink" to={user?.role==='admin'?'#roles':volunteer}>{user?.role==='volunteer'?t('My tasks','मेरे कार्य'):user?.role==='admin'?t('Volunteer roles','स्वयंसेवा'):t('Become a volunteer','स्वयंसेवक बनें')}<ArrowUpRight size={19}/></Link>
        </div>
      </div>
      <div className="wrap mission-foot">
        <a className="inline-flex min-h-11 items-center gap-2 text-sm font-bold underline-offset-4 hover:underline" href="tel:112"><Phone size={17}/>{t('India emergency · Call 112','भारत में आपातकाल · 112 मिलाएँ')}</a>
        <Link to="/#how" className="inline-flex min-h-11 items-center gap-3 text-sm font-bold"><span className="max-sm:sr-only">{t('How it works','कैसे काम करता है')}</span><span className="grid size-11 place-items-center rounded-full border border-white/60"><ArrowDown size={18}/></span></Link>
      </div>
    </section>
    <Impact t={t}/>
    <DispatchExample t={t}/>
    <Journey t={t}/>
    <MapPreview t={t} user={user}/>
    <section data-reveal id="roles" className="wrap section grid items-center gap-9 lg:grid-cols-2 lg:gap-16">
      <img loading="lazy" src={volunteers} alt={t('RescueSync volunteers working together','मिलकर काम करते स्वयंसेवक')} className="aspect-[5/4] w-full rounded-3xl object-cover lg:aspect-square"/>
      <div><h2 className="title">{t('Where can you help?','आप कैसे मदद कर सकते हैं?')}</h2>
        <p className="mt-4 leading-7 text-slate-600">{t('Choose a role that fits your training. Volunteer applications require a document and admin review.','अपने प्रशिक्षण के अनुसार भूमिका चुनें। आवेदन के लिए दस्तावेज़ और व्यवस्थापक की समीक्षा ज़रूरी है।')}</p>
        <div className="my-6 divide-y divide-slate-200 border-y border-slate-200">{roles.map(([name,description],i)=>
          <details name="volunteer-roles" key={i} open={i===0} className="group"><summary className="flex min-h-16 items-center justify-between text-lg font-extrabold">{name}<ChevronDown size={19} className="text-rust group-open:rotate-180"/></summary><p className="pb-5 leading-relaxed text-slate-600">{description}</p></details>)}</div>
        <Link className={action} to={volunteer}><HandHeart size={20}/>{user&&user.role!=='citizen'?t('Open dashboard','डैशबोर्ड खोलें'):t('Apply to volunteer','स्वयंसेवक आवेदन')}</Link>
      </div>
    </section>
    <section data-reveal id="faq" className="faq-section relative isolate overflow-hidden">
      <div className="wrap section grid items-start gap-x-12 gap-y-7 lg:grid-cols-[2fr_3fr] lg:gap-x-20">
        <div className="faq-intro text-white">
          <div className="faq-landscape" aria-hidden="true"><Contours/></div>
          <h2 className="title">{t('Common questions','आम सवाल')}</h2>
          <p className="mt-5 max-w-xs text-lg leading-relaxed">{t('Still have a question about using RescueSync?','RescueSync के बारे में और कुछ जानना है?')}</p>
          <Link to="/contact" className="mt-3 inline-flex min-h-11 items-center gap-2 font-bold underline underline-offset-4">{t('Contact us','संपर्क करें')}<ArrowUpRight size={17}/></Link>
        </div>
        <div className="faq-answers divide-y divide-ink/15 overflow-hidden rounded-2xl bg-white text-ink">
          {questions.map(([question,answer],i)=><details name="questions" key={i} open={i===0} className="group open:bg-paper">
            <summary className="flex min-h-18 items-center justify-between gap-4 px-5 py-5 font-extrabold focus-visible:-outline-offset-4 sm:px-7 sm:text-lg">{question}
              <span className="grid size-8 shrink-0 place-items-center rounded-full border border-rust/30 text-rust group-open:bg-rust group-open:text-white"><ChevronDown size={18} className="group-open:rotate-180"/></span>
            </summary>
            <p className="px-5 pb-6 leading-relaxed text-slate-700 sm:pl-7 sm:pr-16">{answer}</p>
          </details>)}
        </div>
      </div>
    </section>
    <section data-reveal className="wrap flex flex-wrap items-center justify-between gap-6 py-14 lg:py-20">
      <div><h2 className="title">{t('Stay connected.','साथ जुड़े रहें।')}</h2><p className="mt-3 text-slate-600">{t('Set up family check-ins before an emergency.','आपात स्थिति से पहले परिवार को जोड़ें।')}</p></div>
      <Link className={action} to={user?destination(user,'family'):'/signup?intent=family'}><UsersRound size={20}/>{user?t('Open Family','परिवार खोलें'):t('Create an account','अकाउंट बनाएँ')}</Link>
    </section>
  </div>
}
