import {useEffect,useRef,useState} from 'react'
import {AudioLines,Mic,Square,ScanText,LoaderCircle,Check} from 'lucide-react'
import {api} from './useAccount.js'
import {localReport,skillNames} from './intelligence.js'

const names={fire:['Fire','आग'],medical:['Medical','चिकित्सा'],collapse:['Building collapse','इमारत ढहना'],other:['Other','अन्य'],earthquake:['Earthquake','भूकंप'],flood:['Flood','बाढ़'],critical:['Critical','अति गंभीर'],high:['High','उच्च'],unknown:['Needs review','समीक्षा चाहिए']}
const control='ui-button '

export function VoiceDetails({t,sos,onBusy,draft=''}){
  const [text,setText]=useState(draft)
  const [report,setReport]=useState(null)
  const [lang,setLang]=useState(t('en-IN','hi-IN'))
  const [listening,setListening]=useState(false)
  const [error,setError]=useState(false)
  const [phase,setPhase]=useState('')
  useEffect(()=>onBusy(listening||!!phase),[listening,phase,onBusy])
  const current=useRef(null)
  const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
  const mime=window.MediaRecorder&&navigator.mediaDevices?.getUserMedia&&
    ['audio/webm','audio/mp4','audio/ogg'].find(type=>MediaRecorder.isTypeSupported(type))
  useEffect(()=>()=>{const r=current.current;current.current=null;r?.abort()},[])
  function change(value){setText(value);setReport(null)}
  function cancel(){
    const r=current.current
    current.current=null
    r?.abort()
    setPhase('')
    setListening(false)
  }
  async function record(){
    if(current.current)return
    setError(false)
    setPhase('asking')
    const controller=new AbortController()
    let stream,recorder,timer
    const release=()=>{
      clearTimeout(timer)
      stream?.getTracks().forEach(track=>track.stop())
    }
    const session={
      abort(){controller.abort();release()},
      stop(){if(recorder?.state==='recording')recorder.stop()}
    }
    current.current=session
    try{
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(controller.signal.aborted)return
      recorder=new MediaRecorder(stream,{mimeType:mime,audioBitsPerSecond:64000})
      const audio=await new Promise((resolve,reject)=>{
        const parts=[]
        recorder.ondataavailable=e=>parts.push(e.data)
        recorder.onerror=reject
        recorder.onstop=()=>resolve(new Blob(parts,{type:mime}))
        recorder.start()
        setPhase('recording')
        timer=setTimeout(session.stop,30000)
      })
      release()
      if(controller.signal.aborted)return
      setPhase('processing')
      const {data}=await api.post('/auth/transcribe?language='+lang.slice(0,2),audio,{
        headers:{'Content-Type':mime},signal:controller.signal
      })
      if(controller.signal.aborted)return
      if(!data.text?.trim())throw Error()
      const next=[text,data.text.trim()].filter(Boolean).join(' ')
      if(next.length>1000)setError('length')
      else change(next)
    }catch(e){
      if(!controller.signal.aborted)setError(e.name==='NotAllowedError'?'permission':'voice')
    }finally{
      release()
      if(current.current===session){current.current=null;setPhase('')}
    }
  }
  function listen(){
    if(current.current){current.current.stop();return}
    setError(false)
    try{
      const r=new Recognition()
      current.current=r
      r.lang=lang
      r.onresult=e=>{
        if(current.current!==r)return
        const transcript=e.results[0][0].transcript.trim()
        if(!transcript||text.length+transcript.length+Number(!!text)>1000)return setError(true)
        change([text,transcript].filter(Boolean).join(' '))
      }
      r.onerror=()=>{if(current.current===r)setError(true)}
      r.onend=()=>{if(current.current===r){current.current=null;setListening(false)}}
      r.start()
      setListening(true)
    }catch{current.current=null;setListening(false);setError(true)}
  }
  return <div className="min-w-0 space-y-2">
    <label>{sos?t('SOS details (optional)','SOS विवरण (वैकल्पिक)'):t('What happened?','क्या हुआ?')}
      <textarea className="field" rows={sos?2:3} required={!sos} name="details" maxLength={1000} readOnly={listening||!!phase} value={text} onChange={e=>change(e.target.value)} placeholder={t('Type or speak, then review before sending','लिखें या बोलें, फिर भेजने से पहले जाँचें')}/>
    </label>
    {mime||Recognition?<div className="flex flex-wrap items-center gap-2">
      {mime&&<p className="w-full text-xs font-medium leading-5 text-slate-600">{t('Audio goes to Groq for transcription when you stop or after 30 seconds. Cancel to discard before upload.','रोकने पर या 30 सेकंड बाद आवाज़ Groq को भेजी जाएगी। भेजने से पहले रद्द कर सकते हैं।')}</p>}
      {(!phase||phase==='recording')&&<button type="button" onClick={phase?current.current?.stop:listening||!mime?listen:record} aria-pressed={listening||phase==='recording'} className={control+'ui-primary'}>{listening||phase?<><Square size={15}/>{t('Stop','रोकें')}</>:<><Mic size={17}/>{t('Voice SOS','बोलकर SOS')}</>}</button>}
      {phase&&<button type="button" onClick={cancel} className={control+' text-rust'}>{t('Cancel','रद्द करें')}</button>}
      <select className="ui-filter" aria-label={t('Speech language','बोलने की भाषा')} disabled={listening||!!phase} value={lang} onChange={e=>setLang(e.target.value)}><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option></select>
      {(listening||phase)&&<span role="status" className="inline-flex items-center gap-2 text-rust"><AudioLines className="motion-safe:animate-pulse"/>{phase==='asking'?t('Allow microphone access','माइक की अनुमति दें'):phase==='processing'?t('Transcribing…','लिख रहे हैं…'):t('Listening…','सुन रहे हैं…')}</span>}
    </div>:<p className="text-xs text-slate-600">{t('Voice unavailable in this browser. Type above.','इस ब्राउज़र में आवाज़ उपलब्ध नहीं है। ऊपर लिखें।')}</p>}
    {error&&<p role="alert" className="text-red-800">{error==='length'?t('Text exceeds 1,000 characters. Try a shorter message.','1,000 अक्षर से छोटा संदेश बोलें।'):error==='permission'?t('Allow microphone access or type above.','माइक की अनुमति दें या ऊपर लिखें।'):t('No text added. Speak again or type.','दोबारा बोलें या लिखें।')}</p>}
    {error&&mime&&Recognition&&<button type="button" className={control+' text-rust underline'} onClick={listen}>{t('Try browser dictation','ब्राउज़र से बोलकर लिखें')}</button>}
    {text.trim()&&!listening&&!phase&&<Analysis key={text} {...{text,t,report,setReport,sos}} draft/>}
  </div>
}

export function Analysis({text,t,report,setReport,sos,draft=false,kind}){
  const [pending,setPending]=useState(false)
  const [applied,setApplied]=useState(false)
  const request=useRef(null)
  useEffect(()=>()=>request.current?.abort(),[])
  async function run(){
    const controller=new AbortController()
    request.current=controller
    setPending(true)
    let result=localReport(text,kind)
    try{
      const {data}=await api.post('/auth/analyze',{details:text},{signal:controller.signal,timeout:8500})
      if(data.source==='groq')result=data
    }catch{ /* Offline or rate limited. Keep manual reporting available. */ }
    if(controller.signal.aborted)return
    setReport(result)
    setApplied(false)
    setPending(false)
  }
  function apply(e){
    const fields=e.currentTarget.form.elements
    if(!sos&&!fields.kind.value)fields.kind.value=report.kind==='collapse'?'other':report.kind
    if(report.people&&!fields.people.value)fields.people.value=report.people
    setApplied(true)
  }
  return <div className="w-full rounded-2xl border border-orange-200 bg-white p-3 text-sm text-ink">
    <div className="flex flex-wrap items-center gap-2">
      <button type="button" disabled={pending} onClick={run} className={control+'ui-secondary'}>{pending?<LoaderCircle size={17} className="motion-safe:animate-spin"/>:<ScanText size={18}/>}{pending?t('Analyzing…','जाँच जारी…'):t('Analyze incident','घटना जाँचें')}</button>
      <span className="min-w-32 flex-1 text-xs font-medium text-slate-600">{t('Optional. Sends description to Groq if enabled. Omit personal details.','वैकल्पिक। सक्षम होने पर विवरण Groq को जाएगा। निजी जानकारी न लिखें।')}</span>
    </div>
    <div aria-live="polite">{report&&<div className="mt-3 space-y-2 border-t border-orange-100 pt-3">
      <p className="text-xs font-bold text-rust">{report.source==='groq'?'Groq AI':t('Local keyword estimate','स्थानीय शब्द अनुमान')} · {t('Verify before use','पहले जाँचें')}</p>
      <p className="flex flex-wrap items-center gap-2 font-extrabold"><span className="text-base">{t(...names[report.kind])}</span><span className="rounded-lg bg-orange-100 px-2 py-1 text-orange-950">{t(...names[sos?'critical':report.priority])}</span>{report.people&&<span>{t('Affected','प्रभावित')} · {report.people}</span>}</p>
      <p>{report.skills.map(s=>t(...skillNames[s])).join(' · ')}</p>
      {draft&&(!sos||report.people)&&<button type="button" className={control+' border border-orange-200 text-rust'} onClick={apply}>{applied&&<Check size={16}/>}{t('Fill empty fields','खाली जगह भरें')}</button>}
    </div>}</div>
  </div>
}
