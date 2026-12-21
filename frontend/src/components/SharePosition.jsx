import { useEffect, useState } from 'react'
import { LocateFixed } from 'lucide-react'
import { api } from './useAccount.js'
import { CaseMap } from './RescueMap.jsx'

export default function SharePosition({user,t,task,available,citizen=false}) {
  const [sharing,setSharing]=useState(false)
  const [point,setPoint]=useState(null)
  const [error,setError]=useState(false)
  const assignmentId=citizen?task.chatId:task && ['accepted','enRoute','arrived'].includes(task.status)?task.assignmentId:null
  const allowed=!!(assignmentId || (available && (!task||task.status==='submitted')))
  const url=citizen?'/auth/requests/'+user.id+'/'+task._id+'/location':'/auth/tasks/'+user.id+'/location'
  useEffect(()=>{
    if (!sharing || !allowed) return
    let stopped=false,uploading=false,last=0,queued,tick
    function fail(reason){
      if(stopped)return
      setError(true)
      if(!reason||reason.code===1||[401,403,409].includes(reason.response?.status)){
        setSharing(false)
        setPoint(null)
      }
    }
    if (!navigator.geolocation) {fail();return}
    function publish(fix){
      if(stopped)return
      queued=fix
      schedule()
    }
    function schedule(){
      if(stopped||uploading||!queued)return
      clearTimeout(tick)
      tick=setTimeout(flush,Math.max(0,last+5000-Date.now()))
    }
    async function flush(){
      if(stopped||!queued)return
      const {coords,timestamp}=queued
      queued=null
      if(Date.now()-timestamp>15000)return
      const {latitude,longitude,accuracy}=coords
      last=Date.now()
      uploading=true
      try {
        const {data}=await api.post(url,{latitude,longitude,accuracy,assignmentId})
        if (!stopped){setPoint(data.point);setError(false)}
      } catch (e){fail(e)}
      finally {uploading=false;schedule()}
    }
    const options={enableHighAccuracy:true,maximumAge:0,timeout:30000}
    const watch=navigator.geolocation.watchPosition(publish,fail,options)
    const timer=setInterval(()=>navigator.geolocation.getCurrentPosition(publish,fail,options),8000)
    function end(){setSharing(false);setPoint(null)}
    window.addEventListener('pagehide',end)
    return ()=>{
      stopped=true
      navigator.geolocation.clearWatch(watch)
      clearInterval(timer)
      clearTimeout(tick)
      window.removeEventListener('pagehide',end)
      api.post(url,{stop:true,assignmentId},{timeout:4000}).catch(()=>{})
    }
  },[sharing,allowed,assignmentId,url])
  if(task?.status==='awaiting')return null
  return <section className={citizen?'min-w-0':'ui-panel min-w-0'}>
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="max-w-xl">
        <h2 className="flex items-center gap-2 ui-heading"><LocateFixed size={20} className="text-rust"/>{t('Live location','लाइव लोकेशन')}</h2>
        <p className="mt-1 text-sm text-slate-600">{citizen?t('Share your movement with the assigned volunteer and admin while this view is open.','इस पेज पर अपना स्थान स्वयंसेवक और एडमिन से साझा करें।'):!allowed?t('Go available or accept a task to share your GPS.','GPS साझा करने के लिए उपलब्ध हों या कार्य स्वीकार करें।'):assignmentId?
          t('Share with admins and this requester while this task is open.','इस कार्य के लिए प्रशासक और अनुरोधकर्ता के साथ साझा करें।'):
          t('Share with admins and, after acceptance, the requester. Keep this tab open for automatic updates.','एडमिन और कार्य स्वीकारने के बाद अनुरोधकर्ता के साथ साझा करें। यह टैब खुला रखें।')}</p>
        {!citizen&&allowed&&<p className="mt-1 text-xs leading-5 text-slate-600">{t('OSRM receives rounded coordinates for driving estimates.','सड़क का समय आँकने के लिए OSRM को स्थान के अनुमानित निर्देशांक भेजे जाते हैं।')}</p>}
        {error && <p role="alert" className="text-sm text-red-800">{sharing?t('Retrying GPS…','GPS पुनः खोज रहे हैं…'):t('Sharing stopped. Check GPS permission and connection.','साझा करना रुका। GPS अनुमति और कनेक्शन जाँचें।')}</p>}
      </div>
      <button disabled={!allowed} onClick={()=>{setPoint(null);setError(false);setSharing(!sharing)}} className="ui-button ui-primary">{sharing?t('Stop sharing','साझा करना बंद करें'):t('Share GPS','GPS साझा करें')}</button>
    </div>
    {sharing && !point && <p role="status">{t('Locating…','स्थान ढूँढ रहे हैं…')}</p>}
    <CaseMap t={t} row={citizen?{...task,requesterPoint:sharing?point:task.requesterPoint}:task} point={citizen?task.point:sharing?point:null}/>
  </section>
}
