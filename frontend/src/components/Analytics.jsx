import {useState} from 'react'
import {Printer,Activity} from 'lucide-react'
import {metrics} from './metrics.js'
import {kindLabel} from './Requests.jsx'
const panel='ui-panel'
const heading='ui-heading'
export default function Analytics({requests,users,data,error,t}){
  const [days,setDays]=useState(7)
  const [focus,setFocus]=useState(null)
  const [cities,setCities]=useState(false)
  if(!data)return <p role="status">{error?t('Data unavailable','जानकारी उपलब्ध नहीं'):t('Loading…','लोड हो रहा है…')}</p>
  const m=metrics(requests,users,days)
  const max=Math.max(1,...m.trend.map(d=>d.count))
  const date=d=>d.toLocaleDateString(t('en-IN','hi-IN'),{day:'numeric',month:'short'})
  const selected=m.trend[focus??days-1]
  const bars=(rows,category)=>rows.length?rows.slice(0,8).map(([label,value])=>
    <div className="mt-4" key={label}><div className="flex justify-between gap-2 text-sm font-bold"><span className="capitalize">{category?kindLabel(label,t):label}</span>{value}</div>
      <div className="mt-2 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-rust" style={{width:100*value/rows[0][1]+'%'}}/></div></div>):
    <p className="mt-4 text-sm">{t('No data for this period.','इस अवधि में डेटा नहीं है।')}</p>
  return <div className="rescue-report my-6 space-y-5 wrap-anywhere">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="ui-page-title">{t('Rescue analytics','बचाव विश्लेषण')}</h2>
        <p className="mt-1 text-sm text-slate-600">RescueSync · {date(m.trend[0].at)} – {date(m.trend[days-1].at)} · {data.at.toLocaleTimeString()}</p></div>
      <div className="flex flex-wrap gap-2 print:hidden">
        <select className="ui-filter" aria-label={t('Report period','अवधि')} value={days} onChange={e=>{setDays(+e.target.value);setFocus(null)}}>
          {[7,30].map(n=><option value={n} key={n}>{n} {t('days','दिन')}</option>)}
        </select>
        <button onClick={()=>window.print()} className="ui-button ui-primary"><Printer size={16}/>{t('Print / Save PDF','प्रिंट / PDF')}</button>
      </div>
    </div>
    {error&&<p role="alert">{t('Refresh failed. Figures may be outdated.','डेटा पुराना हो सकता है।')}</p>}
    <div className="rounded-3xl bg-ink p-5 text-white sm:p-7">
      <dl className="grid grid-cols-2 gap-5 lg:grid-cols-4">{[
        [t('Requests','अनुरोध'),m.total],[t('Resolved','पूरे हुए'),m.resolved],
        [t('Resolution rate','समाधान दर'),m.rate===null?'—':m.rate.toFixed(1)+'%'],
        [t('Avg. to acceptance','स्वीकृति तक औसत'),m.minutes===null?'—':m.minutes.toFixed(1)+' min']
      ].map(([label,value])=><div key={label}><dt className="text-sm font-semibold text-paper">{label}</dt><dd className="mt-2 text-2xl font-extrabold tabular-nums sm:text-3xl">{value}</dd></div>)}</dl>
      <p className="mt-5 border-t border-white/20 pt-4 text-xs leading-5 text-paper">{t('Resolution excludes cancellations. Timing uses first acceptance.','दर में रद्द मामले शामिल नहीं हैं। समय पहली स्वीकृति तक है।')} · {m.active} {t('active','सक्रिय')} · {m.cancelled} {t('cancelled','रद्द')} · {m.accepted} {t('timed','समय उपलब्ध')}</p>
    </div>
    <div className={panel}>
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className={heading+' flex items-center gap-2'}><Activity className="text-rust"/>{t('Daily requests','दैनिक अनुरोध')}</h3>
        <p aria-live="polite" className="text-sm font-bold text-rust">{date(selected.at)} · {selected.count}</p></div>
      <div className="mt-5 overflow-x-auto"><div className="flex h-44 items-end gap-1 border-b border-slate-300" style={{minWidth:days*30}}>
        {m.trend.map(({at,count},i)=><button key={i} onFocus={()=>setFocus(i)} onClick={()=>setFocus(i)} onMouseEnter={()=>setFocus(i)} title={date(at)+' · '+count} className="flex h-full flex-1 flex-col items-center justify-end gap-1 text-xs font-bold focus-visible:outline-offset-[-2px] rounded-t-lg hover:bg-paper/60">
          <span>{count}<span className="sr-only">{t(' requests on ',' अनुरोध, ')}</span></span><span className={'w-3/4 max-w-14 rounded-t-md '+(!count?'bg-slate-300':focus===i?'bg-ink':'bg-rust')} style={{height:count?count/max*112:2}}/><span>{at.getDate()}<span className="sr-only"> {at.toLocaleDateString(t('en-IN','hi-IN'),{month:'long'})}</span></span>
        </button>)}
      </div></div>
    </div>
    <div className="grid gap-5 md:grid-cols-2">
      <div className={panel}><h3 className={heading}>{t('Emergency types','घटना के प्रकार')}</h3>{bars(m.categories,true)}</div>
      <div className={panel}><h3 className={heading}>{cities?t('Top requester cities','अनुरोधकर्ताओं के शहर'):t('Incident areas','घटना क्षेत्र')}</h3>
        <p className="mt-1 text-xs text-slate-600">{cities?t('From requester profiles where available.','उपलब्ध प्रोफ़ाइल के आधार पर।'):t('GPS cases grouped by coordinates rounded to 0.1°.','GPS मामलों को 0.1° तक के समूहों में दिखाया गया है।')}</p>
        {bars(cities?m.areas:m.locations,false)}
        <button className="mt-2 min-h-11 text-sm font-bold text-rust underline print:hidden" onClick={()=>setCities(!cities)}>{cities?t('Show incident areas','घटना क्षेत्र देखें'):t('Show requester cities','अनुरोधकर्ताओं के शहर देखें')}</button></div>
    </div>
    <div className={panel}><h3 className={heading}>{t('Volunteer performance','स्वयंसेवक प्रदर्शन')}</h3>
      <table className="mt-4 w-full text-left text-sm"><thead><tr><th>{t('Volunteer','स्वयंसेवक')}</th><th>{t('Completed','पूरे')}</th><th>{t('Rating','रेटिंग')}</th></tr></thead>
        <tbody>{m.responders.map(v=><tr key={v.id} className="border-t border-slate-200"><td className="py-3">{v.name||'—'}</td><td>{v.count}</td><td>{v.ratings?'★ '+(v.stars/v.ratings).toFixed(1)+' ('+v.ratings+')':'—'}</td></tr>)}</tbody></table>
      {!m.responders.length&&<p className="mt-4 text-sm">{t('No completed volunteer tasks yet.','अभी कोई कार्य पूरा नहीं हुआ।')}</p>}
    </div>
  </div>
}
