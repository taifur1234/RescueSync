import {EmptyState,LoadingRows} from './DashboardFeedback.jsx'
import {useNavigate} from 'react-router-dom'
import {useLiveRefresh} from './liveEvents.jsx'
import {useEffect,useRef,useState} from 'react'
import {createPortal} from 'react-dom'

import {Bell, CheckCheck, MessageCircle, Send, X, Radio, ArrowLeft} from 'lucide-react'
import {api} from './useAccount.js'
import {requestId} from './requestId.js'

const labels={
  communityReview:['Community post for review','सामग्री पोस्ट की समीक्षा करें'],communityUpdate:['Community exchange updated','सामग्री विनिमय में बदलाव'],
  familyInvite:['Family invitation','परिवार का निमंत्रण'],familyJoined:['Family invitation accepted','निमंत्रण स्वीकार हुआ'],
  familySafe:['A family member checked in safe','परिवार के सदस्य सुरक्षित हैं'],familyHelp:['A family member needs help','परिवार को मदद चाहिए'],
  missingReview:['Missing person update for review','लापता व्यक्ति की सूचना जाँचें'],missingTip:['A sighting was shared with you','देखे जाने की सूचना मिली'],
  missingUpdate:['Missing person report updated','लापता व्यक्ति की रिपोर्ट बदली'],
  awaiting:['Please confirm your rescue','बचाव की पुष्टि करें'],reopened:['Further help requested','और सहायता चाहिए'],rated:['New feedback','नई प्रतिक्रिया'],
  disaster:['New disaster alert','नई आपदा सूचना'],
  submitted:['New rescue request','नया बचाव अनुरोध'],assigned:['Volunteer task assigned','कार्य सौंपा गया'],
  reprioritized:['Offer released for a critical incident','गंभीर घटना के लिए प्रस्ताव वापस लिया'],
  rerouted:['Road closure · Volunteer changed','सड़क बंद · स्वयंसेवक बदला'],
  roadBlocked:['Road blocked · New match needed','सड़क बंद · नया स्वयंसेवक चाहिए'],
  detour:['Road closure · Alternative route found','सड़क बंद · वैकल्पिक मार्ग मिला'],
  expired:['Volunteer offer expired','कार्य का समय समाप्त हुआ'],unmatched:['Urgent SOS · Dispatch needed','तत्काल SOS · सहायता भेजें'],
  withdrawn:['Assignment withdrawn','कार्य वापस लिया गया'],declined:['Task declined','कार्य अस्वीकार हुआ'],
  accepted:['Rescue accepted','बचाव अनुरोध स्वीकार हुआ'],enRoute:['Responder on the way','बचावकर्मी रास्ते में है'],
  arrived:['Responder arrived','बचावकर्मी पहुँच गया'],resolved:['Case resolved','मामला पूरा हुआ'],
  cancelled:['Request cancelled','अनुरोध रद्द हुआ'],priority:['Case priority changed','प्राथमिकता बदली'],
  applied:['Volunteer application received','स्वयंसेवक आवेदन मिला'],approve:['Volunteer approved','स्वयंसेवक स्वीकृत'],
  reject:['Application rejected','आवेदन अस्वीकृत'],revoke:['Verification revoked','सत्यापन हटाया गया'],
  suspend:['Account suspended','खाता निलंबित'],restore:['Account restored','खाता बहाल'],
  message:['New rescue message','नया संदेश'],
}
const refresh=detail=>window.dispatchEvent(new CustomEvent('rescuesync:refresh',{detail}))
function useFeed(url,types,interval) {
  const [data,setData]=useState()
  const [failed,setFailed]=useState(false)
  const [version,update]=useState(0)
  const reload=()=>update(n=>n+1)
  useLiveRefresh(types,reload)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    let timer
    async function load(){
      try {
        const res=await api.get(url,{signal})
        if (!signal.aborted) {setData(res.data);setFailed(false)}
      } catch(e) {
        if (!signal.aborted) {
          const closed=[401,403,404].includes(e.response?.status)
          if (closed) setData(null)
          setFailed(closed?'closed':'offline')
        }
      } finally {
        if (!signal.aborted) timer=setTimeout(load,interval)
      }
    }
    load()
    return ()=>{controller.abort();clearTimeout(timer)}
  },[url,version,interval])
  return {data,failed,reload}
}

export default function LiveHub({user,t}) {
  const navigate=useNavigate()
  const url='/auth/inbox/'+user.id
  const [online,setOnline]=useState(false)
  const [view,setView]=useState(null)
  const [toast,setToast]=useState(null)
  const [readError,setReadError]=useState(false)
  const dialog=useRef()
  const previous=useRef()
  const {data,failed,reload}=useFeed(url,['inbox','rescue'],online?60000:15000)
  const notices=data?.notices||[]
  const unseen=notices.filter(n=>!n.read)
  const latest=notices[0]
  const visibleMessages=view?.id ? unseen.filter(n=>n.kind==='message'&&n.caseId===view.id) : []
  const newestVisible=visibleMessages[0]?._id
  useEffect(()=>{
    if (newestVisible && !document.hidden) void mark(visibleMessages)
  },[newestVisible])
  useEffect(()=>{
    if (!data) return
    if (previous.current!==undefined && latest && latest._id!==previous.current && !latest.read && !view) setToast(latest)
    previous.current=latest?._id||''
  },[data,latest,view])
  useEffect(()=>{
    if (!toast) return
    const timer=setTimeout(()=>setToast(null),4800)
    return ()=>clearTimeout(timer)
  },[toast])
  useEffect(()=>{
    const base=new URL(api.defaults.baseURL,window.location.href)
    const render=import.meta.env.VITE_RENDER_ORIGIN
    let socket,retry,disposed=false
    import('socket.io-client').then(({io})=>{
      if (disposed) return
      socket=io(render||base.origin,{
        path:base.pathname.replace(/\/$/,'')+'/socket.io',
        ...(render?{
          transports:['websocket'],
          auth:async done=>{
            try{
              const {data}=await api.post('/auth/socket-ticket',{})
              if(!disposed)done({account:user.id,ticket:data.ticket})
            }catch{
              if(!disposed)done({account:user.id,ticket:''})
            }
          }
        }:{auth:{account:user.id},withCredentials:true})
      })
      socket.on('connect',()=>{setOnline(true);refresh('sync')})
      socket.on('disconnect',reason=>{
        setOnline(false)
        if (reason==='io server disconnect') refresh('account')
      })
      socket.on('refresh',refresh)
      socket.on('connect_error',e=>{
        if(e.message==='Login required'){
          refresh('account')
          if(render&&!disposed){
            clearTimeout(retry)
            retry=setTimeout(()=>socket.connect(),10000)
          }
        }
      })
    }).catch(()=>setOnline(false))
    const open=e=>setView(e.detail)
    window.addEventListener('rescuesync:chat',open)
    return ()=>{disposed=true;clearTimeout(retry);socket?.disconnect();window.removeEventListener('rescuesync:chat',open)}
  },[user.id])
  useEffect(()=>{
    if (view) {
      setToast(null)
      if (!dialog.current.open) {
        dialog.current.showModal()
      }
    } else dialog.current.close()
  },[view])
  async function mark(items) {
    if (!items.length) return
    try {await api.post(url,{ids:items.map(n=>n._id)});setReadError(false);reload()}
    catch {setReadError(true)}
  }
  function openItem(n) {
    if (!n.read) void mark([n])
    if(n.kind.startsWith('community')){setView(null);navigate('/dashboard/'+user.role+'#community');return}
    if (/^(family|missing)/.test(n.kind)) {setView(null);navigate('/dashboard/'+user.role+(n.kind.startsWith('family')?'#family':'#missing'));return}
    if (n.kind==='disaster') {setView(null);navigate('/dashboard/'+user.role+'#relief');return}
    const thread=data?.threads?.find(item=>item.id===n.caseId)
    if (thread) setView(thread)
    else setView('inbox')
  }
  const title=t('Notifications','सूचनाएँ')
  return <>
    <button aria-label={title+' ('+unseen.length+')'} onClick={()=>{reload();setView('inbox')}} className="relative ml-auto grid size-11 shrink-0 place-items-center rounded-full hover:bg-orange-500/15 xl:order-last xl:ml-0">
      <Bell size={21}/>
      {unseen.length>0 && <span className="absolute top-0 right-0 min-w-5 rounded-full bg-rust px-1 text-xs leading-5 font-extrabold text-white ring-2 ring-canvas">{unseen.length}</span>}
    </button>
    {createPortal(<>
      {toast && <div role="status" className="live-toast flex items-center fixed right-4 bottom-5 z-50 max-w-[calc(100vw-2rem)] rounded-2xl bg-ink text-white shadow-xl">
        <button className="flex items-center gap-3 p-4 text-left text-sm font-bold" onClick={()=>openItem(toast)}><Bell className="shrink-0 text-flare" size={18}/>{t(...labels[toast.kind])} {toast.caseId && '#'+toast.caseId.slice(0,8)}</button>
        <button className="grid size-11 shrink-0 place-items-center" onClick={()=>setToast(null)} aria-label={t('Dismiss notification','सूचना हटाएँ')}><X size={17}/></button>
      </div>}
      <dialog ref={dialog} onCancel={()=>setView(null)} aria-label={view?.id?t('Rescue chat','बचाव चैट'):title}
        className="side-sheet m-0 ml-auto h-dvh max-h-dvh w-full max-w-md overflow-hidden bg-canvas text-ink shadow-2xl backdrop:bg-ink/45">
        <div className="flex h-full flex-col">
          <div className="flex items-center gap-3 bg-ink px-4 py-5 text-white sm:p-6">
            {view?.id ? <button className="grid size-11 place-items-center" aria-label={title} onClick={()=>setView('inbox')}><ArrowLeft/></button>:<Bell className="text-flare"/>}
            <div className="flex-1">
              <h2 className="text-xl font-extrabold tracking-tight">{view?.id?'#'+view.id.slice(0,8):title}</h2>
              <p className="mt-1 flex items-center gap-2 text-xs font-semibold text-paper"><Radio size={14}/>{online?t('Live updates','लाइव अपडेट'):t('Periodic refresh','समय-समय पर अपडेट')}</p>
            </div>
            <button className="grid size-11 place-items-center rounded-full bg-white/10" aria-label={t('Close','बंद करें')} onClick={()=>setView(null)}><X size={20}/></button>
          </div>
          {view?.id?<Chat user={user} thread={view} t={t} key={view.assignment} online={online}/>:<>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3 text-sm font-bold">
              {unseen.length} {t('unread','अपठित')}
              <button disabled={!unseen.length} onClick={()=>mark(unseen)} className="flex min-h-11 items-center gap-2 text-rust disabled:opacity-50"><CheckCheck size={17}/>{t('Mark all read','सभी पढ़े गए')}</button>
            </div>
            <div className="flex-1 overflow-auto p-4">
              {(failed||readError) && <button onClick={()=>{setReadError(false);reload()}} className="min-h-11 text-rust">{t('Could not update. Retry','अपडेट नहीं हुआ। फिर कोशिश करें')}</button>}
              {data?.threads?.map(thread=><button key={thread.assignment} onClick={()=>setView(thread)} className="mb-3 flex w-full items-center gap-3 rounded-2xl bg-paper p-4 text-sm font-bold text-rust"><MessageCircle size={18}/>{t('Chat','चैट')} · #{thread.id.slice(0,8)}</button>)}
              {!notices.length&&!failed&&(data?<EmptyState icon={Bell} title={t('No notifications yet','अभी कोई सूचना नहीं')}>
                {t('Rescue updates, alerts and messages will appear here.','बचाव की जानकारी, अलर्ट और संदेश यहाँ दिखेंगे।')}
              </EmptyState>:<LoadingRows t={t}/>)}
              {notices.map(n=><button key={n._id} onClick={()=>openItem(n)} className="flex w-full items-start gap-3 border-b border-slate-200 p-4 text-left hover:bg-slate-100">
                <span className={'mt-2 size-2 shrink-0 rounded-full '+(n.read?'bg-slate-300':'bg-rust')}/>
                <span><b className="text-sm">{t(...labels[n.kind])}</b><span className="mt-1 block text-xs text-slate-600">{n.caseId && '#'+n.caseId.slice(0,8)+' · '}{new Date(n.at).toLocaleString()}</span></span>
              </button>)}
            </div>
          </>}
        </div>
      </dialog>
    </>,document.body)}
  </>
}

function Chat({user,thread,t,online}) {
  const url='/auth/chat/'+user.id+'/'+thread.id+'/'+thread.assignment
  const {data,failed,reload}=useFeed(url,['chat','rescue'],online?30000:5000)
  const [draft,setDraft]=useState('')
  const [pending,setPending]=useState(false)
  const [error,setError]=useState(false)
  const attempt=useRef({})
  const list=useRef()
  const follow=useRef(true)
  const messages=data?.messages||[]
  const last=messages.at(-1)?.key
  useEffect(()=>{
    if (list.current && follow.current) list.current.scrollTop=list.current.scrollHeight
  },[last])
  async function send(e) {
    e.preventDefault()
    const text=draft.trim()
    if (pending||!text) return
    setPending(true)
    setError(false)
    try {
      if (attempt.current.text!==text) attempt.current={key:requestId(),text}
      const response=await api.post(url,attempt.current)
      if (!response.data.messages.some(m=>m.key===attempt.current.key)) throw Error()
      attempt.current={}
      setDraft('')
      follow.current=true
    } catch {setError(true)}
    finally {setPending(false);reload()}
  }
  if (failed==='closed') return <p role="status" className="p-6">{t('Chat closed. This assignment is no longer active.','चैट बंद है। यह कार्य अब सक्रिय नहीं है।')}</p>
  return <>
    <p className="bg-paper px-5 py-3 text-xs font-bold text-rust">{t('Private chat · Requester and assigned volunteer','निजी चैट · अनुरोधकर्ता और स्वयंसेवक')}</p>
    <div ref={list} role="log" aria-live="polite" onScroll={e=>{const el=e.currentTarget;follow.current=el.scrollHeight-el.scrollTop-el.clientHeight<70}}
      className="flex-1 space-y-4 overflow-y-auto px-5 py-6">
      {data && !messages.length && <p className="text-center text-sm text-slate-600">{t('Share a landmark or a short update.','पास की जगह या कोई ज़रूरी जानकारी साझा करें।')}</p>}
      {messages.map(m=><div key={m.key} className={'w-fit max-w-[86%] rounded-2xl px-4 py-3 text-sm '+(m.mine?'ml-auto rounded-br-sm bg-rust text-white':'rounded-bl-sm border border-slate-200 bg-white')}>
        <p className="whitespace-pre-wrap wrap-anywhere leading-relaxed">{m.text}</p>
        <time className="mt-1 block text-right text-xs opacity-85">{new Date(m.at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</time>
      </div>)}
    </div>
    {failed && <button onClick={reload} className="p-3 text-rust">{t('Refresh failed. Retry','फिर से लोड करें')}</button>}
    {error && <p role="alert" className="px-5 text-sm text-red-800">{t('Send unconfirmed. Retry with the same text.','भेजने की पुष्टि नहीं हुई। फिर कोशिश करें।')}</p>}
    <form className="flex items-end gap-3 border-t border-slate-200 bg-white p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" onSubmit={send}>
      <textarea className="field mt-0 min-w-0 flex-1 resize-none" rows="2" maxLength={1000} readOnly={pending} value={draft} onChange={e=>setDraft(e.target.value)}
        aria-label={t('Message','संदेश')} placeholder={t('Write a message…','संदेश लिखें…')} onKeyDown={e=>{
          if (e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229) {
            e.preventDefault()
            if(!e.repeat)e.currentTarget.form.requestSubmit()
          }
        }}/>
      <button disabled={!draft.trim()||pending||!data} className="ui-button ui-primary size-touch shrink-0 p-0" aria-label={t('Send','भेजें')}><Send size={19}/></button>
    </form>
  </>
}






