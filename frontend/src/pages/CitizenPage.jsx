import {lazy,Suspense} from 'react'
import SafetyBrief from '../components/SafetyBrief.jsx'
const Community=lazy(()=>import('../components/Community.jsx'))
import {AccountTools} from '../components/Extras.jsx'
import Relief from '../components/Relief.jsx'
import ConditionsTab from '../components/ConditionsTab.jsx'
import FamilyTab from '../components/FamilyTab.jsx'

import VolunteerTasks from '../components/VolunteerTasks.jsx'
import VolunteerApplication from '../components/VolunteerApplication.jsx'
import { RequestDialog, RescueActions, Tracking } from '../components/Requests.jsx'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Check, Circle, HeartHandshake, MapPin, Pencil, Phone } from 'lucide-react'
import SignalLandscape from '../components/SignalLandscape.jsx'



const panel = 'ui-panel'
const heading = 'ui-heading'

export default function CitizenPage({ user, t, saveProfile, quickSOS, closeSOS }) {
  const navigate=useNavigate()
  const path = '/dashboard/' + user.role
  const edit = path + '#profile'
  const {hash,key} = useLocation()
  const relief = hash==='#relief'
  const weather = hash==='#weather'
  const community=hash==='#community'
  const family = hash==='#family'||hash==='#missing'
  const editing = hash === '#profile'
  const volunteer = user.role==='volunteer'
  const personal = volunteer ? path+'#personal' : path
  const work = volunteer && !editing && hash!=='#personal' && hash!=='#sos' && hash!=='#tracking'
  const [reliefData,setReliefData]=useState(null)
  const [created,setCreated] = useState(null)
  const [saved, setSaved] = useState(false)
  const tasks = [
    [t('Name and email','नाम और ईमेल'), user.fullName],
    [t('Phone number','फ़ोन नंबर'), user.phone],
    [t('City','शहर'), user.city],
    [t('Emergency contact','आपातकालीन संपर्क'), user.contactPhone],
  ]
  const progress = tasks.filter(([,value]) => value).length * 25
  const hasContact = Boolean(user.contactPhone)
  return (
    <div>
      {quickSOS&&<RequestDialog user={user} t={t} sos close={closeSOS} onCreated={row=>{
        setCreated(row)
        navigate(path+'#tracking')
      }}/>}
      <Relief user={user} t={t} compact={!relief} onSummary={setReliefData}/>
      {community?<Suspense fallback={<p>{t("Loading…","लोड हो रहा है…")}</p>}><Community user={user} t={t}/></Suspense>:family?<FamilyTab user={user} t={t}/>:weather?<ConditionsTab t={t}/>:relief ? null : work ? <VolunteerTasks user={user} t={t}/> : editing ? <><AccountTools user={user} t={t}/><ProfileForm {...{user, t, saveProfile, setSaved, path:personal}}/></> : <>
        {saved && <p role="status" className="mb-4 flex items-center gap-2 font-bold text-green-800"><Check size={18}/>{t('Profile saved','प्रोफ़ाइल सहेजी गई')}</p>}
        <div className="grid gap-5 xl:grid-cols-[1.65fr_1fr]">
        <section className="relative isolate overflow-hidden rounded-3xl bg-rust text-white">
          <div className="absolute inset-x-0 bottom-0 -z-10 h-full"><SignalLandscape/></div>
          <div className="relative px-5 py-6 sm:px-8 sm:py-8 bg-linear-to-r from-rust-deep via-[#842706]/80 to-transparent">
            <h1 className="ui-page-title wrap-anywhere">{t('Hello','नमस्ते')}, {user.fullName.split(/\s+/)[0]}</h1>
            <p className="mt-3 flex items-center gap-2 font-semibold text-paper wrap-anywhere">
              {user.city && <MapPin className="shrink-0" size={18}/>}{user.city || (user.role==='volunteer'?t('Volunteer dashboard','स्वयंसेवक डैशबोर्ड'):t('Citizen dashboard','नागरिक डैशबोर्ड'))}
            </p>
            <RescueActions key={key} startSOS={hash==='#sos'} user={user} t={t} onCreated={row=>{
              setCreated(row)
              requestAnimationFrame(()=>document.getElementById('tracking')?.focus())
            }}/>
          </div>
        </section>
        <div className="min-w-0 xl:col-span-2 xl:row-start-2 [&>#tracking]:mt-0">
          <Tracking user={user} t={t} created={created} />
        </div>
        <div className="min-w-0 xl:col-start-2 xl:row-start-1 [&>*]:h-full">
          <SafetyBrief t={t} user={user} relief={reliefData}/>
        </div>
        </div>
        <VolunteerApplication key={user.application?.status} expand={hash==='#apply'} user={user} t={t}/>
        <details className="group mt-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 font-extrabold">
            {t('Profile & emergency contact','प्रोफ़ाइल और आपात संपर्क')}
            <span className="flex items-center gap-3 text-rust">{progress}% <span aria-hidden="true" className="group-open:rotate-45 text-xl">+</span></span>
          </summary>
        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
          <section className={panel}>
            <div className="flex items-center justify-between gap-2">
              <h2 className={heading}>{t('Profile completion','प्रोफ़ाइल की प्रगति')}</h2>
              <Link to={edit} aria-label={progress+'% · '+t("Edit profile","प्रोफ़ाइल बदलें")} className="flex min-h-11 items-center gap-2 text-xl font-extrabold text-rust"><Pencil size={17}/>{progress}%</Link>
            </div>
            <div className="my-5 flex gap-1.5" aria-hidden="true">{tasks.map(([label], index) =>
              <span key={label} className={'h-2 flex-1 rounded-full ' + (index * 25 < progress ? 'bg-rust' : 'bg-slate-200')}/>)}</div>
            <ul className="grid gap-x-4 gap-y-3 sm:grid-cols-2">
              {tasks.map(([label, value]) => <li key={label} className="flex items-center gap-2 text-sm font-bold">
                {value ? <Check className="rounded-full bg-paper p-1 text-rust" size={22}/> : <Circle className="text-slate-500" size={20}/>}
                <span className="sr-only">{value ? t('Complete','पूरा') : t('Missing','अधूरा')}</span>{label}
              </li>)}
            </ul>
          </section>
          <section className={panel + ' bg-paper/60!'}>
            <div className="flex items-center gap-3"><HeartHandshake className="shrink-0 text-rust"/><h2 className={heading}>{t('Emergency contact','आपातकालीन संपर्क')}</h2></div>
            <p className="mt-3 text-slate-700 wrap-anywhere">{hasContact ? user.contactName : t('Add someone you trust so you can call them from here.', 'किसी भरोसेमंद व्यक्ति का नंबर जोड़ें ताकि आप यहाँ से कॉल कर सकें।')}</p>
            {hasContact ? <a className="mt-3 inline-flex min-h-11 items-center gap-2 font-extrabold text-rust underline underline-offset-4" href={'tel:' + user.contactPhone.replace(/[^+\d]/g,'')}><Phone size={18}/>{user.contactPhone}</a>
              : <Link className="mt-2 inline-flex min-h-11 items-center font-extrabold text-rust underline underline-offset-4" to={edit}>{t('Add contact','संपर्क जोड़ें')}</Link>}
          </section>
        </div>
        </details>
      </>}
    </div>
  )
}

function ProfileForm({ user, t, saveProfile, setSaved, path }) {
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(false)
  const [values, setValues] = useState(() => Object.fromEntries(
    ['fullName','phone','city','contactName','contactPhone'].map(key => [key, user[key] || ''])))
  const dirty = Object.keys(values).some(key => values[key] !== (user[key] || ''))
  const contact = Boolean(values.contactName.trim() || values.contactPhone.trim())
  function input(name, label, maxLength, autoComplete = 'off') {
    const phone = maxLength === 24
    return <label className="min-w-0 text-sm font-bold">{label}
      <input className="field" name={name} value={values[name]} maxLength={maxLength} autoComplete={autoComplete}
        required={name === 'fullName' || (contact && name.startsWith('contact'))}
        type={phone ? 'tel' : 'text'} pattern={phone ? String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[0-9 \(\)\-]+` : String.raw`.*\S.*`}
        title={phone ? t('Use 7 to 15 digits','7 से 15 अंक लिखें') : undefined}
        onChange={e => setValues({...values, [name]: e.target.value})}/>
    </label>
  }
  async function submit(event) {
    event.preventDefault()
    if (pending || !dirty) return
    setPending(true)
    setError(false)
    try {
      await saveProfile(values)
      setSaved(true)
      navigate(path, {replace:true})
    } catch {
      setError(true)
    } finally {
      setPending(false)
    }
  }
  return (
    <form onSubmit={submit} className="mx-auto max-w-4xl">
      <h1 className="ui-page-title mb-6">{t('My profile','मेरी प्रोफ़ाइल')}</h1>
      <fieldset disabled={pending} className={panel + ' min-w-0'}>
        <h2 className={heading}>{t('Personal details','व्यक्तिगत जानकारी')}</h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {input('fullName', t('Full name','पूरा नाम'),100,'name')}
          <label className="min-w-0 text-sm font-bold">{t('Login email (read only)','लॉगिन ईमेल (केवल पढ़ें)')}<input className="field bg-slate-100 text-slate-600" readOnly value={user.email}/></label>
          {input('phone', t('Phone number','फ़ोन नंबर'),24,'tel')}
          {input('city', t('City','शहर'),80,'address-level2')}
        </div>
        <h2 className={heading + ' mt-7 border-t border-slate-200 pt-6'}>{t('Emergency contact','आपातकालीन संपर्क')}</h2>
        <p className="mt-2 text-sm text-slate-600">{t('Enter both details or leave both blank. Saving won’t send a message.', 'दोनों विवरण भरें या दोनों खाली छोड़ें। सहेजने पर कोई संदेश नहीं जाएगा।')}</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          {input('contactName',t('Contact name','संपर्क का नाम'),100)}
          {input('contactPhone',t('Contact number','संपर्क नंबर'),24)}
        </div>
        {error && <p role="alert" className="mt-4 text-red-800">{t('Could not save. Check your details and try again.', 'सहेज नहीं पाए। जानकारी जाँचकर फिर कोशिश करें।')}</p>}
        <div className="mt-7 flex flex-wrap items-center justify-end gap-4">
          <button type="button" onClick={() => { setSaved(false); navigate(path,{replace:true}) }} className="min-h-11 font-bold">{t('Cancel','रद्द करें')}</button>
          <button disabled={!dirty || pending} className="ui-button ui-primary">{pending ? t('Saving…','सहेज रहे हैं…') : t('Save changes','सहेजें')}</button>
        </div>
      </fieldset>
    </form>
  )
}






