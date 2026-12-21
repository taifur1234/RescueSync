import {useEffect,useRef,useState} from 'react'
import {ArrowRight,Check,Clock3,Pause,Play,RotateCcw,SkipForward,Truck,RadioTower} from 'lucide-react'
import {buildDrill,duration,events,places,position,roads,sharedResponse,units} from './simulation.js'
import './simulation.css'
import {workload} from './simulation.js'

const frames=buildDrill()
const baseline=buildDrill('fixed')
const initialTrip=frames[0].cases[0].trip.minutes
const digits=n=>String(n).padStart(2,'0')
const clock=value=>digits(Math.floor(value))+':'+digits(Math.floor(value*60)%60)
const coords=i=>places[i].slice(2).join(',')
const statuses={
  scheduled:['Incoming','आने वाला'],waiting:['Waiting','प्रतीक्षा'],offered:['Offered','प्रस्ताव भेजा'],
  travel:['En route','रास्ते में'],onsite:['On site','मौके पर'],resolved:['Resolved','पूर्ण']
}
const levels={critical:['Critical','अति गंभीर'],high:['High','उच्च'],normal:['Normal','सामान्य'],low:['Low','कम']}
const descriptions={
  closure:['West base road closed','पश्चिम केंद्र सड़क बंद'],reopen:['West base road reopened','पश्चिम केंद्र सड़क फिर खुली'],
  assigned:['Task offered','कार्य भेजा'],departed:['Team departed','दल रवाना'],released:['Back in queue','फिर से कतार में'],
  critical:['Critical report','गंभीर सूचना'],reroute:['Diverted via Malharganj','मल्हारगंज से नया मार्ग'],
  arrived:['Team arrived','दल पहुँचा'],resolved:['Rescue complete','बचाव पूरा']
}

function Network({frame,time,selected,choose,t}){
  return <div className="drill-map">
    <svg viewBox="0 0 720 440" aria-hidden="true" className="block w-full">
      <defs>
        <pattern id="drill-blocks" width="80" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(-22)">
          <rect width="80" height="64" fill="#f6f5ef"/>
          <path d="M2 2H30V24H2ZM34 2H78V24H34ZM2 28H53V62H2ZM57 28H78V62H57Z" fill="#e8e6de"/>
        </pattern>
      </defs>
      <rect width="720" height="440" fill="url(#drill-blocks)"/>
      <path d="M0 0H206L147 94L0 131ZM720 440H660L687 382L720 367ZM95 440L189 366L224 440Z" fill="#d4e1cb"/>
      <path d="M208 -10Q131 87 217 163T195 307T145 455" stroke="#b2d5df" strokeWidth="18" fill="none"/>
      <g strokeLinecap="round">
        {roads.map(([a,b],i)=><path key={i} d={'M'+coords(a)+'L'+coords(b)} stroke="white" strokeWidth="11"/>)}
        {roads.map(([a,b],i)=><path key={i} d={'M'+coords(a)+'L'+coords(b)} stroke={i===0&&frame.closed?'#b91c1c':'#c3beb3'} strokeDasharray={i===0&&frame.closed?'7 9':undefined} strokeWidth="3"/>)}
        {frame.teams.map(team=>{
          const job=frame.cases[team.job]
          if(!job||job.status==='onsite')return null
          return <polyline key={team.id} points={job.trip.path.map(p=>coords(p.node)).join(' ')} stroke={team.color} fill="none" strokeWidth="6" strokeLinejoin="round" strokeDasharray={job.status==='offered'?'9 9':undefined}/>
        })}
      </g>
      {frame.closed&&<g transform="translate(160 251)"><circle r="15" fill="#ad1e21" stroke="white" strokeWidth="3"/><path d="M-7 0H7" stroke="white" strokeWidth="4"/></g>}
      {frame.teams.map(team=>{
        const job=frame.cases[team.job]
        const [x,y]=position(team,job,time)
        const proximity=Math.min(...frame.cases.map(c=>Math.hypot(places[c.id][2]-x,places[c.id][3]-y)))
        const offset=Math.max(0,1-proximity/70)*56
        return <g key={team.id} transform={'translate('+x+' '+(y-offset)+')'}><g className="drill-truck">
          <rect x="-17" y="-17" width="34" height="34" rx="8" fill={team.color} stroke="white" strokeWidth="3"/>
          <text y="6" fill="white" textAnchor="middle" fontWeight="800" fontSize="18">{team.id}</text>
        </g></g>
      })}
    </svg>
    {frame.cases.map(c=><button key={c.id} className="drill-pin" data-state={c.status} data-level={c.priority}
      style={{left:places[c.id][2]/7.2+'%',top:places[c.id][3]/4.4+'%'}} aria-pressed={selected===c.id}
      aria-label={'#'+(c.id+1)+' '+t(...places[c.id])+' · '+t(...statuses[c.status])} onClick={()=>choose(c.id)}>
      <span>{c.status==='resolved'?<Check size={15}/>:c.id+1}</span>
      <b>{t(...places[c.id])}</b>
    </button>)}
  </div>
}

function Performance({minute,fixed,seek,t}){
  const [metric,setMetric]=useState('unserved')
  const metrics={unserved:t('Unserved','मदद नहीं पहुँची'),reached:t('Reached','दल पहुँचा'),resolved:t('Resolved','पूर्ण')}
  const names=[t('Fixed plan','तय योजना'),'RescueSync']
  const series=[baseline,frames]
  const colors=['#45576b','#b43a08']
  const stages={offered:t('Offer','प्रस्ताव'),travel:t('Travel','यात्रा'),onsite:t('On site','मौके पर'),idle:t('Free','खाली')}
  const axis=[0,10,20,30,40,50]
  return <section className="ui-surface drill-performance">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="ui-heading">{t('Performance timeline','प्रदर्शन समयरेखा')}</h2>
      <div className="drill-switch flex-wrap">{Object.entries(metrics).map(([key,label])=>
        <button key={key} aria-pressed={metric===key} onClick={()=>setMetric(key)}>{label}</button>)}</div>
    </div>
    <div className="performance-grid">
      <div>
        <div className="flex flex-wrap gap-x-5 text-sm font-bold">
          {series.map((data,i)=><span key={i} style={{color:colors[i]}} className="flex items-center gap-2">
            <span style={{width:20,borderTop:i?'3px solid':'3px dashed'}}/>{names[i]} · {data[minute][metric]}
          </span>)}
        </div>
        <div className="relative my-5 h-48 mx-3 ml-6" aria-hidden="true">
          {[0,2,4,6,8,10].map(n=><span key={n} style={{bottom:n*10+'%'}} className="absolute w-full border-t border-slate-200">
            <span className="absolute right-full mr-2 -translate-y-1/2 text-xs">{n}</span></span>)}
          <svg className="absolute h-full w-full" viewBox="0 0 500 100" preserveAspectRatio="none">
            <rect x="20" width="160" height="100" fill="#d87317" opacity=".09"/>
            {series.map((data,i)=><path key={i} fill="none" stroke={colors[i]} strokeWidth={i?3:5} strokeDasharray={i?undefined:'7 5'} vectorEffect="non-scaling-stroke"
              d={data.slice(0,minute+1).map(f=>(f.time?'H'+f.time*10+'V':'M0 ')+(100-f[metric]*10)).join(' ')}/>)}
            <path d={'M'+minute*10+' 0v100'} stroke="#172333" vectorEffect="non-scaling-stroke"/>
          </svg>
          {series.map((data,i)=><span key={i} className="absolute rounded-full -translate-x-1/2 translate-y-1/2" style={{left:minute*2+'%',bottom:data[minute][metric]*10+'%',background:colors[i],width:i?9:14,height:i?9:14}}/>)}
          {axis.map(n=><span key={n} className="absolute top-full mt-1 -translate-x-1/2 text-xs" style={{left:n*2+'%'}}>{n}′</span>)}
        </div>
        <input className="block h-11 w-[calc(100%-36px)] ml-6 cursor-pointer accent-rust" type="range" aria-label={t('Inspect minute','मिनट देखें')} min="0" max={duration} value={minute} onChange={e=>seek(Number(e.target.value))}/>
        <div className="flex justify-between gap-2 text-xs font-bold"><span className="border-l-8 border-orange-200 pl-2">{t('Road closed · 2–18 min','सड़क बंद · 2–18 मिनट')}</span>{clock(minute)}</div>
      </div>
      <div>
        <h3 className="font-bold">{t('Team time','दल का समय')} · {names[fixed?0:1]}</h3>
        <p className="mt-1 mb-4 text-xs text-slate-600">{t('Minutes by activity since dispatch began','अभ्यास शुरू होने से अब तक के मिनट')}</p>
        {workload(series[fixed?0:1],minute).map(row=><div key={row.id} className="mt-4">
          <div className="flex justify-between gap-2 text-sm"><b>{t('Team ','दल ')}{row.id}</b>{row.resolved} {t('resolved','पूर्ण')}</div>
          <div className="my-2 flex h-3 overflow-hidden rounded bg-slate-100" aria-hidden="true">
            {Object.keys(stages).map(key=><span key={key} className={'stage-'+key} style={{width:row[key]*100/(minute||1)+'%'}}/>)}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs">{Object.entries(stages).map(([key,label])=>
            <span key={key}><i className={'inline-block mr-1 size-2 rounded-sm stage-'+key}/>{label} <b>{row[key]}</b></span>)}</div>
        </div>)}
      </div>
    </div>
  </section>
}

function PlanComparison({minute,t,panel}){
  const plans=[baseline[minute],frames[minute]]
  const shared=sharedResponse(...plans)
  const minutes=t(' min',' मिनट')
  const mean=value=>value==null?'—':value.toFixed(1)+minutes
  const reached=n=>n+t(' reached',' तक पहुँचे')
  const rows=[
    [t('Avg. response','औसत प्रतिक्रिया'),p=>mean(p.average),p=>reached(p.reached)],
    [t('Same incidents','समान मामले')+' ('+shared.count+')',(_,i)=>mean(shared.means[i])],
    [t('Critical avg.','गंभीर मामलों का औसत'),p=>mean(p.criticalAverage),p=>reached(p.criticalReached)],
    [t('Unserved','मदद नहीं पहुँची'),p=>p.unserved],
    [t('Waiting for team','दल की प्रतीक्षा'),p=>p.cases.filter(c=>c.status==='waiting').length],
    [t('Resolved','पूर्ण'),p=>p.resolved+'/10']
  ]
  const [fixed,adaptive]=plans
  const gain=fixed.criticalAverage-adaptive.criticalAverage
  return <section className="ui-surface drill-comparison" ref={panel} tabIndex={-1} aria-labelledby="comparison-title">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="comparison-title" className="ui-heading">{t('Plan comparison','योजनाओं की तुलना')}</h2>
      <span className="flex items-center gap-2 text-sm font-bold tabular-nums text-rust"><Clock3 size={16}/>{clock(minute)}</span>
    </div>
    <table>
      <thead><tr><th scope="col">{t('Metric','माप')}</th><th scope="col">{t('Fixed plan','तय योजना')}</th><th scope="col">RescueSync</th></tr></thead>
      <tbody>{rows.map(([label,value,note])=><tr key={label}>
        <th scope="row">{label}</th>
        {plans.map((p,i)=><td key={i}>{value(p,i)}{note&&<small>{note(p)}</small>}</td>)}
      </tr>)}</tbody>
    </table>
    {minute===duration&&<p className="mb-3 border-l-4 border-rust bg-paper p-3 text-sm font-semibold leading-6">
      {t(`RescueSync reached all ${adaptive.reached} incidents. Critical calls got help ${gain.toFixed(1)} minutes sooner on average. The fixed plan’s lower overall average excludes the unreached call in Rau.`,
        `RescueSync सभी ${adaptive.reached} जगहों पर पहुँचा। गंभीर मामलों में औसतन ${gain.toFixed(1)} मिनट पहले मदद मिली। तय योजना का कुल औसत कम है, लेकिन इसमें राऊ का मामला शामिल नहीं है क्योंकि दल वहाँ नहीं पहुँचा।`)}
    </p>}
    <p className="text-sm leading-6 text-slate-600">{t('Response runs from report to arrival. “Same incidents” averages only calls reached by both plans. A call stays unserved until a team arrives.','समय सूचना से दल के पहुँचने तक है। “समान मामले” में केवल उन घटनाओं का औसत है जहाँ दोनों योजनाओं में मदद पहुँची। दल के पहुँचने तक मामला मदद की प्रतीक्षा में है।')}</p>
    <h3 className="mt-4 border-t border-slate-200 pt-4 text-sm font-bold text-rust">{t('How the plans work','योजनाएँ कैसे काम करती हैं')}</h3>
    <p id="dispatch-method" className="mt-1 text-sm leading-6 text-slate-600">
      {t('Both use the same reports, teams, two-minute dispatch delay, service times and road detour. Fixed teams take their specialty calls in report order, breaking ties by incident number. RescueSync ranks urgency, specialty and travel time. It can redirect a pending offer or use a cross-trained team.',
        'दोनों में एक जैसी सूचनाएँ, दल, रवाना होने से पहले दो मिनट, सेवा समय और सड़क का बदलाव है। तय योजना में दल अपनी विशेषज्ञता के मामले सूचना क्रम में लेते हैं। एक साथ आई सूचनाओं में छोटा क्रमांक पहले आता है। RescueSync गंभीरता, विशेषज्ञता और यात्रा समय देखकर प्रस्ताव बदल सकता है या दूसरे प्रशिक्षित दल को भेज सकता है।')}
    </p>
  </section>
}

export default function Simulation({t}){
  const panel=useRef(null)
  const [fixed,setFixed]=useState(false)
  const [time,setTime]=useState(0)
  const [running,setRunning]=useState(false)
  const [speed,setSpeed]=useState(1)
  const [selected,choose]=useState(0)
  const finished=time>=duration
  const frame=(fixed?baseline:frames)[Math.floor(time)]
  const focus=frame.cases[selected]
  const minutes=t(' min',' मिनट')
  const place=id=>t(...places[id])
  const last=frame.log.at(-1)
  const highlight=finished?frame.resolved+'/10 '+t('resolved','पूर्ण')+' · '+frame.unserved+t(' unserved',' मामलों तक मदद नहीं पहुँची'):
    frame.time===0?t('Three teams have offers. A critical report arrives at minute 1.','तीन दलों को प्रस्ताव मिले हैं। पहले मिनट में एक गंभीर सूचना आएगी।'):
    frame.time===1&&fixed?t('Team C keeps Palasia. The Khajrana fire joins its queue.','दल C पलासिया जाएगा। खजराना की आग कतार में है।'):
    frame.time===1?t('Team C switches from Palasia to the critical fire in Khajrana. Palasia returns to the queue.','दल C को पलासिया से खजराना की गंभीर आग पर भेजा गया। पलासिया फिर कतार में है।'):
    frame.time<5?t('West road closed. Team A diverts via Malharganj.','पश्चिमी सड़क बंद है। दल A मल्हारगंज से जाएगा।')+' '+initialTrip+' → '+frame.cases[0].trip.minutes+minutes:
    frame.time===18?t('The west road is open for new assignments.','नए कार्यों के लिए पश्चिमी सड़क फिर खुली।'):
    t(...descriptions[last.type])+(last.job!=null?' · '+last.team+' → '+place(last.job):'')
  const seek=value=>{setRunning(false);setTime(value)}
  useEffect(()=>{
    if(!running||finished)return
    let last=performance.now()
    const reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer=setInterval(()=>{
      const now=performance.now()
      const elapsed=(now-last)/1000
      last=now
      if(!document.hidden)setTime(value=>Math.min(duration,value+elapsed*speed))
    },reduce?500:80)
    return ()=>clearInterval(timer)
  },[running,speed,finished])
  const controls=[
    [events[0],t('Critical report','गंभीर सूचना')],
    [events[1],t('Road closes','सड़क बंद')],
    [events[2],t('Road reopens','सड़क खुली')],
    [duration,t('Results','परिणाम')]
  ]
  return <section className="drill space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="ui-page-title">{t('Rescue simulation','बचाव अभ्यास')}</h1>
        <p className="mt-2 text-sm text-slate-600">{t('Indore · 10 incidents · 3 rescue teams · 50 simulated minutes','इंदौर · 10 घटनाएँ · 3 बचाव दल · अभ्यास के 50 मिनट')}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button className="ui-icon" aria-label={t('Reset simulation','अभ्यास रीसेट करें')} onClick={()=>{seek(0);choose(0);setSpeed(1);setFixed(false)}}><RotateCcw size={18}/></button>
        <select aria-label={t('Playback speed','गति')} className="ui-filter" value={speed} onChange={e=>setSpeed(Number(e.target.value))}>
          {[.5,1,2,4].map(n=><option key={n} value={n}>{n}×</option>)}
        </select>
        <button className="ui-button ui-primary" onClick={()=>{if(finished)setTime(0);setRunning(finished||!running)}}>
          {running&&!finished?<Pause size={17}/>:<Play size={17}/>}
          {finished?t('Replay','फिर चलाएँ'):running?t('Pause','रोकें'):time?t('Resume','जारी रखें'):t('Start simulation','अभ्यास शुरू करें')}
        </button>
      </div>
    </div>
    <div className="ui-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-x-4 border-b border-slate-200 px-3 py-2">
        <div className="drill-switch" role="group" aria-label={t('Dispatch plan','आवंटन योजना')}>
          <button aria-pressed={!fixed} onClick={()=>setFixed(false)}>RescueSync</button>
          <button aria-pressed={fixed} onClick={()=>setFixed(true)}>{t('Fixed plan','तय योजना')}</button>
        </div>
        <button className="flex min-h-11 items-center gap-2 text-sm font-bold text-rust" onClick={()=>{panel.current.focus({preventScroll:true});panel.current.scrollIntoView({block:'start'})}}>
          {t('Compare plans','तुलना करें')}<ArrowRight className="rotate-90" size={16}/>
        </button>
      </div>
      <div className="drill-board">
        <div className="min-w-0">
          <Network {...{frame,time,selected,choose,t}}/>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-slate-200 px-4 py-3 text-sm">
            <strong>#{digits(selected+1)} · {place(selected)}</strong><span>{t(...focus.name)}</span>
            <span className="font-bold text-rust">{t(...levels[focus.priority])}</span>
            <span className="ml-auto font-semibold">{focus.team&&focus.team+' · '}{t(...statuses[focus.status])}</span>
          </div>
        </div>
        <div className="drill-units">
          <h2 className="flex items-center justify-between font-extrabold">{t('Rescue teams','बचाव दल')}<Truck size={20}/></h2>
          {frame.teams.map(team=>{
            const job=frame.cases[team.job]
            return <button key={team.id} disabled={!job} onClick={()=>choose(job.id)} className="drill-team">
              <span style={{background:team.color}}>{team.id}</span>
              <span><b>{t(...team.name)}</b>
                <span className="mt-1 block text-sm text-slate-600">{job?'#'+digits(job.id+1)+' · '+place(job.id):t('Available','उपलब्ध')}</span>
                <span className="mt-1 block text-sm font-bold" style={{color:team.color}}>
                  {job?t(...statuses[job.status])+' · '+(job.status==='onsite'?job.done-frame.time:(job.arrival??job.depart+job.trip.minutes)-frame.time)+minutes:place(team.node)}
                </span>
              </span>
              {job&&<ArrowRight size={16}/>}
            </button>
          })}
          <p className="text-xs leading-5 text-slate-600">{t('Schematic map with simulated travel times. No live alerts or assignments.','सांकेतिक नक्शा और अनुमानित समय। कोई लाइव अलर्ट या कार्य नहीं भेजा जाएगा।')}</p>
        </div>
      </div>
      <div className="drill-timeline">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-2 font-bold tabular-nums"><Clock3 size={17}/>{clock(time)}</span>
          <input type="range" min="0" max={duration} step="1" value={frame.time} aria-label={t('Simulation minute','अभ्यास का मिनट')} onChange={e=>seek(Number(e.target.value))} className="h-11 min-w-0 flex-1 cursor-pointer"/>
          <span className="text-sm tabular-nums">50:00</span>
        </div>
        <div className="drill-chapters flex flex-wrap justify-between gap-x-2">{controls.map(([value,label])=>
          <button key={value} onClick={()=>{seek(value);if(value===1||value===2)choose(value===1?9:0)}} aria-pressed={value===frame.time} className="flex min-h-11 items-center gap-2 text-sm font-bold hover:underline aria-pressed:text-orange-200">
            <SkipForward size={13}/><span className="text-orange-200">{digits(value)}′</span>{label}
          </button>)}</div>
      </div>
      <div className="order-2 flex items-start gap-3 bg-paper px-4 py-4 text-sm font-semibold leading-6">
        <RadioTower size={19} className="mt-0.5 shrink-0 text-rust"/>
        <span role="status">{highlight}</span>
      </div>
    </div>
    <PlanComparison minute={frame.time} t={t} panel={panel}/>
    <Performance minute={frame.time} fixed={fixed} seek={seek} t={t}/>
    <div className="grid items-start gap-5 xl:grid-cols-[1.4fr_1fr]">
      <section className="ui-surface p-4 sm:p-5">
        <h2 className="ui-heading mb-3">{t('Incidents','घटनाएँ')}</h2>
        {frame.cases.map(c=><button key={c.id} aria-pressed={selected===c.id} onClick={()=>choose(c.id)}
          className="grid w-full grid-cols-[auto_1fr_auto] items-center gap-3 border-t border-slate-200 px-2 py-3 text-left text-sm hover:bg-slate-50 aria-pressed:bg-paper">
          <b className="text-rust">{digits(c.id+1)}</b>
          <span><b>{place(c.id)}</b><span className="block text-xs text-slate-600">{t(...c.name)} · {t(...levels[c.priority])}</span></span>
          <span className="text-right font-semibold">{c.team&&c.team+' · '}{t(...statuses[c.status])}
            {c.arrival<=time&&<span className="block text-xs text-emerald-800">{c.arrival-c.createdAt}{minutes}</span>}</span>
        </button>)}
      </section>
      <section className="ui-surface p-5">
        <h2 className="ui-heading mb-3">{t('Dispatch log','आवंटन लॉग')}</h2>
        <ol className="max-h-[32rem] overflow-y-auto" tabIndex={0} aria-label={t('Dispatch log','आवंटन लॉग')}>
          {frame.log.slice().reverse().map((e,i)=><li key={frame.log.length-i} className="flex items-baseline gap-3 border-t border-slate-200 py-3 text-sm">
            <span className="font-bold tabular-nums text-rust">{clock(e.time)}</span>
            <span>{t(...descriptions[e.type])}{e.job!=null&&<b className="block">{e.team&&e.team+' → '}{place(e.job)}</b>}</span>
          </li>)}
        </ol>
      </section>
    </div>
  </section>
}
