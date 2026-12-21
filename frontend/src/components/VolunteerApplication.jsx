import {FileField} from './Extras.jsx'
import { useState, useEffect, useRef } from 'react'
import { BadgeCheck, ChevronDown, HandHeart } from 'lucide-react'
import { api } from './useAccount.js'

export default function VolunteerApplication({user,t,expand}) {
  const ref=useRef(null)
  useEffect(()=>{
    if(expand){ref.current.open=true;ref.current.scrollIntoView({block:'start'})}
  },[expand])
  const [proof,setProof]=useState(null)
  const [app,setApp] = useState(user.application)
  const [pending,setPending] = useState(false)
  const [failed,setFailed] = useState(false)
  const approved = user.role==='volunteer'
  const waiting = app?.status==='pending'
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    setPending(true)
    setFailed(false)
    try {
      const {data} = await api.post('/auth/apply/'+user.id,{...Object.fromEntries(new FormData(event.currentTarget)),proof})
      setApp(data.application)
    } catch { setFailed(true) }
    finally { setPending(false) }
  }
  return <details id="apply" ref={ref} className="group mt-5 scroll-mt-28 rounded-2xl border border-slate-200 bg-white px-5 sm:px-8">
    <summary className="flex min-h-18 list-none items-center gap-3 py-3 font-extrabold">
      {approved?<BadgeCheck className="shrink-0 text-green-800"/>:<HandHeart className="shrink-0 text-rust"/>}
      {approved?t('Verified volunteer','सत्यापित स्वयंसेवक'):waiting?t('Volunteer application under review','आवेदन की समीक्षा जारी है'):app?t('Volunteer application decision','आवेदन का निर्णय'):t('Become a volunteer','स्वयंसेवक बनें')}
      <ChevronDown className="ml-auto shrink-0 group-open:rotate-180" size={18}/>
    </summary>
    <div className="pb-6 text-sm wrap-anywhere" role="status">
      {app?.note && <p className="mb-3 rounded-xl bg-paper p-4"><b>{approved?t('Approved','स्वीकृत'):app.status==='revoked'?t('Verification revoked','सत्यापन हटाया गया'):t('Not approved','अस्वीकृत')}</b> · {app.note}</p>}
      {approved || waiting ? <p>{[app?.city,app?.skills,app?.availability].filter(Boolean).join(' · ')}</p> :
      <form onSubmit={submit}>
        <p className="mb-4 text-slate-600">{t('Share your contact details and experience for admin review. Do not include ID numbers.','समीक्षा के लिए संपर्क और अनुभव दें। पहचान पत्र संख्या न लिखें।')}</p>
        <fieldset disabled={pending} className="grid min-w-0 gap-4 font-bold sm:grid-cols-2">
          <label>{t('City','शहर')}<input className="field" name="city" required maxLength={80} defaultValue={app?.city||user.city}/></label>
          <label>{t('Phone','फ़ोन')}<input className="field" name="phone" type="tel" required maxLength={24} defaultValue={app?.phone||user.phone} pattern={String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[0-9 \(\)\-]+`}/></label>
          <label>{t('Skills, training and experience','कौशल, प्रशिक्षण और अनुभव')}<textarea className="field" required name="skills" maxLength={600} defaultValue={app?.skills}/></label>
          <label>{t('Availability','उपलब्धता')}<input className="field" required name="availability" maxLength={120} defaultValue={app?.availability}/></label>
          <div className="sm:col-span-2"><FileField label={t('Training certificate or volunteer credentials','प्रशिक्षण या स्वयंसेवा प्रमाण पत्र')} required t={t} onChange={setProof}/>
            <p className="mt-2 font-medium">{t('Hide private ID numbers. Admins review this scan. It is removed after the decision.','पहचान संख्या छिपाएँ। समीक्षा के बाद फ़ाइल हटा दी जाएगी।')}</p>
          </div>
          <button disabled={!proof||proof==='loading'} className="ui-button ui-primary sm:justify-self-start">{pending?t('Submitting…','भेज रहे हैं…'):t('Submit application','आवेदन भेजें')}</button>
        </fieldset>
        {failed && <p className="mt-3 text-red-800">{t('Check your details and refresh to see your application status.','विवरण जाँचें और स्थिति के लिए रीफ़्रेश करें।')}</p>}
      </form>}
    </div>
  </details>
}

