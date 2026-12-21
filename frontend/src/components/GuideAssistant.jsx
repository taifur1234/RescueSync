import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {ArrowUp,ArrowUpRight,Backpack,ChevronRight,Languages,LoaderCircle,RadioTower,RefreshCw,Siren,Square,Tent,Trash2,UsersRound,WifiOff} from 'lucide-react'
import {Contours} from './Brand.jsx'
import {guides,help} from './guides.js'
import {api} from './useAccount.js'

const shortcuts = [
  ['sos',Siren,'How do I send SOS?','SOS कैसे भेजूँ?'],
  ['shelter',Tent,'Find a shelter','आश्रय ढूँढें'],
  ['kit',Backpack,'What should I pack?','किट में क्या रखें?'],
  ['family',UsersRound,'Check on family','परिवार की स्थिति देखें']
]
const destinations = {
  sos:['sos','Open SOS form','SOS फ़ॉर्म खोलें'],
  family:['family','Open family check-in','परिवार की स्थिति खोलें'],
  missing:['missing','Find a missing person','लापता व्यक्ति खोजें'],
  shelter:['relief','Browse shelters','आश्रय देखें'],
  community:['community','Open community supplies','सामुदायिक सामग्री देखें'],
  weather:['weather','Check weather','मौसम देखें']
}
const languages = ['en','hi','hinglish']

export function Credit({guide}) {
  return guide?.url?<a className="ui-link" href={guide.url} target="_blank" rel="noreferrer">{guide.source}<ArrowUpRight size={15}/></a>:null
}

function Answer({item,language,t,user,online}) {
  const {topic}=item
  const guide=guides[topic]
  const text=guide?.text||help[topic]||help.unknown
  const lang=language||item.language
  const action=destinations[topic]
  return <div className="mt-4 flex items-start gap-3">
    <RadioTower aria-hidden="true" size={20} className="mt-0.5 shrink-0 text-rust"/>
    <div className="min-w-0">
      <h3 className="text-sm font-extrabold text-rust">{guide?t(...guide.title):topic==='unknown'?t('No matching guide','गाइड नहीं मिली'):t('RescueSync help','RescueSync सहायता')}</h3>
      <p lang={lang==='hinglish'?'hi-Latn':lang} className="mt-1 text-[15px] leading-7">{text[languages.indexOf(lang)]}</p>
      {online?<Credit guide={guide}/>:guide?.source&&<p className="mt-2 text-xs font-bold text-slate-600">{guide.source}</p>}
      {online&&user&&action&&!(topic==='sos'&&user.role==='admin')&&
        <Link className="ui-link" to={'/dashboard/'+user.role+'#'+action[0]}>{t(action[1],action[2])}<ArrowUpRight size={16}/></Link>}
      {topic==='unknown'&&<a className="ui-link" href="#reference">{t('Browse all guides','सभी गाइड देखें')}<ChevronRight size={15}/></a>}
    </div>
  </div>
}

export default function GuideAssistant({t,user,online}) {
  const [input,setInput]=useState('')
  const [messages,setMessages]=useState([])
  const [language,setLanguage]=useState('')
  const [pending,setPending]=useState(null)
  const [failed,setFailed]=useState(null)
  const controller=useRef(null)
  const thread=useRef(null)
  const sequence=useRef(0)
  const canAsk=online&&!!user
  const active=!!(messages.length||pending||failed)
  const last=messages.at(-1)

  useEffect(()=>()=>controller.current?.abort(),[])
  useLayoutEffect(()=>{
    const box=thread.current
    if(!box)return
    // Long replies start at the question instead of jumping past the first lines.
    const entry=box.lastElementChild
    box.scrollTop=Math.min(box.scrollHeight-box.clientHeight,entry.offsetTop)
  },[last,pending,failed])

  function append(item){
    setMessages(old=>[...old.slice(-7),item])
    setFailed(null)
  }
  function stop(){
    controller.current?.abort()
    controller.current=null
    if(pending)setInput(pending.question)
    setPending(null)
  }
  function clear(){
    stop()
    setMessages([])
    setFailed(null)
    setInput('')
  }
  async function ask(value){
    const question=value.trim()
    if(!canAsk||!question||controller.current)return
    const request=new AbortController()
    controller.current=request
    const item={id:++sequence.current,question}
    setPending(item)
    setInput('')
    setFailed(null)
    try{
      const {data}=await api.post('/auth/assistant',{question,previous:last?.topic},{signal:request.signal})
      if(request.signal.aborted)return
      if(!languages.includes(data?.language)||(!Object.hasOwn(guides,data.topic)&&!Object.hasOwn(help,data.topic)))throw Error()
      append({...item,topic:data.topic,language:data.language})
    }catch(error){
      if(request.signal.aborted)return
      setFailed({...item,status:error.response?.status})
    }finally{
      if(controller.current===request){
        controller.current=null
        setPending(null)
      }
    }
  }
  const expired=[401,403].includes(failed?.status)
  return <section className="ui-surface overflow-hidden" aria-labelledby="guide-assistant">
    <div className="relative isolate overflow-hidden bg-ink px-5 py-5 text-white sm:px-7 sm:py-6">
      <Contours/>
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-flare text-ink"><RadioTower size={24}/></span>
        <div>
          <h2 id="guide-assistant" className="ui-heading">{t('AI guide assistant','AI मार्गदर्शक')}</h2>
          <p className="mt-1 text-xs font-semibold text-paper">{t('English, Hindi & Hinglish','अंग्रेज़ी, हिंदी और हिंग्लिश')}</p>
        </div>
      </div>
      <p className="mt-4 text-sm leading-6 text-slate-100">{t('This chat finds guides. It cannot send a rescue team.','यह चैट गाइड ढूँढती है। इससे बचाव दल नहीं भेजा जाता।')}</p>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-x-2 border-b border-slate-200 px-4 py-1 sm:px-6">
      <label className="flex min-h-11 items-center gap-2 text-xs font-bold text-slate-600">
        <Languages size={17}/>{t('Replies','जवाब')}
        <select className="min-h-11 cursor-pointer bg-transparent font-extrabold text-ink" value={language} onChange={e=>setLanguage(e.target.value)}>
          <option value="">{t('Auto','स्वतः')}</option><option value="en">English</option><option value="hi">हिन्दी</option><option value="hinglish">Hinglish</option>
        </select>
      </label>
      {active&&<button className="ui-link text-xs" onClick={clear}><Trash2 size={15}/>{t('Clear history','इतिहास हटाएँ')}</button>}
    </div>
    {active&&<div ref={thread} role="log" aria-label={t('Conversation','बातचीत')} className="relative max-h-[min(46dvh,440px)] overflow-y-auto overscroll-contain px-4 sm:px-6">
      {[...messages,...(pending?[pending]:failed?[failed]:[])].map(item=>
        <article key={item.id} className="guide-turn border-b border-slate-200 py-5 last:border-none">
          <p dir="auto" className="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-paper px-4 py-2.5 text-sm font-bold leading-6">{item.question}</p>
          {item===pending?<div className="mt-4 flex items-center gap-2 text-sm font-bold text-rust"><LoaderCircle size={18} className="motion-safe:animate-spin"/>{t('Finding a guide…','गाइड खोज रहे हैं…')}</div>:
            item===failed?<div className="mt-4 text-sm font-semibold">
              <p>{expired?t('Sign in again to ask a question.','प्रश्न पूछने के लिए फिर लॉग इन करें।'):failed.status===429?t('Too many questions. Wait a moment before trying again.','कुछ देर बाद फिर पूछें।'):t('Couldn’t reach the assistant. Try a quick topic or retry.','सहायक से संपर्क नहीं हुआ। विषय चुनें या फिर कोशिश करें।')}</p>
              {expired?<Link className="ui-link" to="/login?intent=guides">{t('Sign in','लॉग इन करें')}</Link>:canAsk&&<button className="ui-link" onClick={()=>ask(item.question)}><RefreshCw size={15}/>{t('Retry','फिर कोशिश करें')}</button>}
            </div>:<Answer {...{item,language,t,user,online}}/>}
        </article>)}
    </div>}
    <div className="p-4 sm:p-6">
      {!active&&<h3 className="mb-3 text-lg font-extrabold tracking-tight">{t('What do you need help with?','आपको किस बारे में मदद चाहिए?')}</h3>}
      <div className={active?'flex flex-wrap gap-x-4':'grid gap-2 sm:grid-cols-2'}>
        {shortcuts.map(([topic,Icon,en,hi])=>{
          const question=t(en,hi)
          return <button key={topic} disabled={!!pending} className={active?'ui-link text-xs':'group flex min-h-14 items-center gap-2 rounded-xl border border-slate-200 px-3 text-left text-sm font-bold hover:border-rust hover:bg-orange-50'}
            onClick={()=>append({id:++sequence.current,question,topic,language:t('en','hi')})}>
            {!active&&<Icon size={18} className="text-rust"/>}{question}{!active&&<ChevronRight size={14} className="ml-auto text-slate-500"/>}
          </button>
        })}
      </div>
      {canAsk||pending?<form className="mt-3" onSubmit={e=>{e.preventDefault();ask(input)}}>
        <div className="account-field flex items-end gap-1 p-2">
          <textarea aria-label={t('Ask a question','प्रश्न पूछें')} placeholder={t('Ask about a situation…','अपना सवाल लिखें…')} rows={2} className="min-w-0 flex-1 resize-none p-2 text-base outline-none!" maxLength={500} required readOnly={!!pending} value={input} onChange={e=>setInput(e.target.value)}
            onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&window.matchMedia('(pointer:fine)').matches){e.preventDefault();e.currentTarget.form.requestSubmit()}}}/>
          {pending?<button key="stop" type="button" className="ui-button ui-outline size-touch p-0" onClick={stop} aria-label={t('Stop','रोकें')}><Square size={16}/></button>:
            <button key="send" type="submit" className="ui-button ui-primary size-touch p-0" aria-label={t('Ask assistant','पूछें')} disabled={!input.trim()}><ArrowUp size={21}/></button>}
        </div>
        <div className="mt-2 flex justify-between gap-2 text-xs leading-5 text-slate-600">
          <p>{t('Groq matches typed questions to guides. Leave out private details.','Groq सवाल से गाइड चुनता है। निजी जानकारी न दें।')}</p>
          <span className="shrink-0 tabular-nums">{input.length}/500</span>
        </div>
      </form>:online?<Link className="ui-button ui-primary mt-4 w-full" to="/login?intent=guides">{t('Sign in to ask a question','प्रश्न पूछने के लिए लॉग इन करें')}<ArrowUpRight size={16}/></Link>:
        <p className="mt-3 flex items-center gap-2 text-sm font-bold text-slate-600"><WifiOff size={18} className="shrink-0"/>{t('Offline. Quick topics and guides still work.','ऑफ़लाइन। ऊपर के विषय और गाइड उपलब्ध हैं।')}</p>}
    </div>
  </section>
}
