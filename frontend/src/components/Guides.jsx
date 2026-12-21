import {useEffect,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUpRight,Backpack,BookOpen,Check,ChevronDown,Download,FireExtinguisher,HeartPulse,House,Phone,Waves} from 'lucide-react'
import {guides,readDraft,saveDraft} from './guides.js'
import {available,install,ready} from './install.js'
import GuideAssistant,{Credit} from './GuideAssistant.jsx'

const icons={flood:Waves,fire:FireExtinguisher,earthquake:House,firstAid:HeartPulse,kit:Backpack,emergency:Phone}
const panel='ui-panel'
const btn='ui-button '
const source='inline-flex min-h-11 items-center gap-1 text-sm font-bold text-rust underline underline-offset-4'
export default function Guides({user,t,online}){
  const [draft,setDraft]=useState(readDraft)
  const [saved,setSaved]=useState(Boolean(draft))
  const [error,setError]=useState(false)
  const [,update]=useState(0)
  useEffect(()=>{
    const redraw=()=>update(n=>n+1)
    window.addEventListener('rescue-install',redraw)
    return ()=>window.removeEventListener('rescue-install',redraw)
  },[])
  function write(text){
    setDraft(text)
    const ok=saveDraft(text)
    setError(!ok);setSaved(ok&&!!text)
  }
  return <div className="mx-auto w-[94%] max-w-[1220px] pt-24 pb-16 wrap-anywhere sm:w-[88%] sm:pt-28 xl:pt-32">
    <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="ui-page-title">{t('Safety guides','सुरक्षा गाइड')}</h1>
        <p className="mt-2 flex items-center gap-2 text-sm font-bold text-slate-600">{ready?<><Check size={17} className="text-emerald-800"/>{t('Available offline','ऑफ़लाइन उपलब्ध')}</>:t('Offline copy not ready','ऑफ़लाइन कॉपी तैयार नहीं है')}</p></div>
      <a href="tel:112" className={btn+'bg-rust text-white'}><Phone size={17}/>{t('India · Call 112','भारत · 112 मिलाएँ')}</a>
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-[1.25fr_1fr]">
      <div id="reference" className="min-w-0 scroll-mt-28 space-y-5 lg:col-start-2 lg:row-start-1">
        <div className={panel}>
          <h2 className="ui-heading mb-2 flex items-center gap-2"><BookOpen className="text-rust"/>{t('Quick reference','त्वरित जानकारी')}</h2>
          {Object.entries(guides).map(([key,guide])=>{
            const Icon=icons[key]
            return <details className="group border-b border-slate-200 last:border-none" key={key}>
              <summary className="flex min-h-16 list-none items-center gap-3 font-extrabold"><Icon size={20} className="text-rust"/>{t(...guide.title)}<ChevronDown size={18} className="ml-auto group-open:rotate-180"/></summary>
              <div className="pb-2 text-sm leading-6"><p>{t(...guide.text)}</p><Credit guide={guide}/></div>
            </details>
          })}
        </div>
        <div className="rounded-2xl bg-paper p-5">
          {available()?<button className={btn+'bg-ink text-white'} onClick={install}><Download size={18}/>{t('Install RescueSync','RescueSync इंस्टॉल करें')}</button>:
            <p className="text-sm leading-6">{t('To install, open the browser menu and choose Install app or Add to Home Screen where supported.','इंस्टॉल करने के लिए ब्राउज़र मेन्यू में Install app या Add to Home Screen चुनें, यदि उपलब्ध हो।')}</p>}
        </div>
      </div>
      <div className="order-first min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
        <GuideAssistant key={user?.id} {...{t,user,online}}/>
        <div className={panel}>
          <label className="ui-heading">{t('SOS draft','SOS ड्राफ़्ट')}<textarea className="field" rows={3} placeholder={t('What happened?','क्या हुआ?')} maxLength={1000} value={draft} onChange={e=>{setDraft(e.target.value);setSaved(false)}}/></label>
          <p className="mt-3 text-sm font-bold text-rust" role="status">{error?t('Unable to save.','सहेजा नहीं गया।'):saved?t('Saved in this tab · Not sent','इस टैब में सहेजा · भेजा नहीं गया'):t('Not sent · No automatic submission','भेजा नहीं गया · अपने आप नहीं भेजा जाएगा')}</p>
          <p className="my-3 text-xs leading-5 text-slate-600">{t('Keep this tab open. Once online, open your personal dashboard and select Review SOS draft. Clear it on shared devices.','टैब खुला रखें। ऑनलाइन आने पर निजी डैशबोर्ड से SOS ड्राफ़्ट खोलें। साझा डिवाइस पर ड्राफ़्ट हटाएँ।')}</p>
          <div className="flex flex-wrap gap-3"><button className={btn+'bg-ink text-white'} disabled={!draft.trim()} onClick={()=>write(draft)}>{t('Save draft','ड्राफ़्ट सहेजें')}</button>
            <button className={source} onClick={()=>write('')}>{t('Discard','हटाएँ')}</button>
            {online&&saved&&user?.role!=='admin'&&<Link className={source} to={user?'/dashboard/'+user.role+'#personal':'/login'}>{t('Go to dashboard','डैशबोर्ड खोलें')}</Link>}
          </div>
        </div>
      </div>
    </div>
  </div>
}
