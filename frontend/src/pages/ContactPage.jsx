import {api} from '../components/useAccount.js'
import {Link} from 'react-router-dom'
import {destination} from '../components/landingLinks.js'
import { useState } from 'react'
import coordinator from '../assets/relief-coordinator.webp'
import { ArrowUpRight, Mail } from 'lucide-react'
import { Contours } from '../components/Brand.jsx'

const inbox = import.meta.env.VITE_CONTACT_EMAIL?.trim()

export default function ContactPage({ t, user, setRole, general }) {
  const [state,setState]=useState('')
  async function send(event){
    event.preventDefault()
    const form=event.currentTarget
    if(state==='sending')return
    setState('sending')
    try{
      await api.post('/auth/contact',Object.fromEntries(new FormData(form)))
      form.reset()
      setState('sent')
    }catch{setState('failed')}
  }
  const topics = [t('General enquiry','सामान्य सवाल'), t('Volunteering','स्वयंसेवा'), t('Partnerships','साझेदारी'), t('Website feedback','वेबसाइट पर सुझाव')]
  return (
    <div id="home" className="below-nav">
      <section className="relative isolate overflow-hidden orange-panel bg-paper text-ink">
        <Contours/>
        <div className="wrap relative grid items-center gap-10 py-12 lg:grid-cols-[1fr_1fr] lg:gap-20 lg:py-16">
          <div>
            <h1 className="mission-title">{t('Contact us','संपर्क करें')}</h1>
            <p className="mt-5 max-w-lg text-lg leading-relaxed text-slate-700">{t('Send the RescueSync team a question about volunteering, partnerships or your account.', 'स्वयंसेवा, साझेदारी या अपने खाते के बारे में RescueSync टीम से पूछें।')}</p>
            <div className="mt-5 flex flex-wrap items-center gap-x-4 rounded-2xl border border-orange-200 bg-white/75 px-4 py-2 text-sm font-bold">
              <span>{t('Need rescue assistance?','बचाव सहायता चाहिए?')}</span>
              <Link to={destination(user,'sos')} className="inline-flex min-h-11 items-center gap-2 text-rust underline underline-offset-4">{user?.role==='admin'?t('Open dashboard','डैशबोर्ड खोलें'):t('Request rescue','बचाव अनुरोध करें')}<ArrowUpRight size={17}/></Link>
            </div>
            {inbox && <a href={'mailto:' + inbox} className="mt-5 inline-flex items-center gap-3 font-bold text-rust hover:underline"><Mail size={20}/>{inbox}</a>}
            <img src={coordinator} width="1400" height="583"
              alt={t('A relief coordinator speaking on a headset','हेडसेट पर बात करते राहत समन्वयक')}
              className="mt-7 w-full rounded-2xl"/>
            <div className="mt-7">
              <h2 className="ui-heading">{t('Need supplies or want to help?', 'सामग्री चाहिए या मदद करना चाहते हैं?')}</h2>
              <p className="mt-3 max-w-lg leading-relaxed text-slate-700">{t('Prepare a message for your local relief team. You choose who receives it.', 'अपनी स्थानीय राहत टीम के लिए संदेश बनाएँ। आप तय करें कि उसे किसे भेजना है।')}</p>
              <div className="mt-4 flex flex-wrap gap-x-6">
                <button className="inline-flex min-h-11 items-center gap-2 font-extrabold text-rust hover:underline" onClick={() => setRole('')}>{t('Draft a request','अनुरोध लिखें')}<ArrowUpRight size={18}/></button>
                <button className="inline-flex min-h-11 items-center gap-2 font-extrabold text-rust hover:underline" onClick={() => setRole(general)}>{t('Draft an offer','मदद की पेशकश लिखें')}<ArrowUpRight size={18}/></button>
              </div>
            </div>
          </div>
          <div className="rounded-2xl border-t-4 border-flare bg-white shadow-[0_16px_48px_#6a2b0412] p-6 text-ink sm:p-9">
            <form onSubmit={send} className="space-y-5 text-sm font-bold">
              <h2 className="ui-heading">{t('Write a message','संदेश लिखें')}</h2>
              <p className="font-medium leading-relaxed text-slate-600">{t('For general enquiries only. This form does not send an SOS.', 'केवल सामान्य सवालों के लिए। इस फ़ॉर्म से SOS नहीं भेजा जाता।')}</p>
              <label className="block">{t('Your email','ईमेल')}<input type="email" required maxLength={254} name="email" className="field" autoComplete="email"/></label>
              <label className="block">{t('Your name','आपका नाम')}
                <input className="field" name="name" autoComplete="name" required pattern=".*\S.*" maxLength={80}/>
              </label>
              <label className="block">{t('Topic','विषय')}
                <select className="field" name="topic">{topics.map((topic,i) => <option key={i} value={i}>{topic}</option>)}</select>
              </label>
              <label className="block">{t('Message','संदेश')}
                <textarea name="message" className="field" rows={5} maxLength={1000} required onInput={e => e.target.setCustomValidity('')}/>
              </label>
              <button disabled={state==='sending'} className="action primary w-full">{state==='sending'?t('Sending…','भेज रहे हैं…'):t('Send message','संदेश भेजें')}</button>
              <p role="status" className="text-rust">{state==='sent'?t('Message sent to the RescueSync team.','संदेश टीम को भेजा गया।'):state==='failed'?t('Could not send. Check your details and retry.','भेजा नहीं गया। फिर कोशिश करें।'):''}</p>
            </form>
          </div>
        </div>
      </section>
    </div>
  )
}

