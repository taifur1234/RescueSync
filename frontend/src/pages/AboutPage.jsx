import { Link } from 'react-router-dom'
import {destination} from '../components/landingLinks.js'
import { ArrowUpRight, HandHeart, MapPin, Send, Users } from 'lucide-react'
import { Contours } from '../components/Brand.jsx'
import planning from '../assets/relief-planning.webp'

export default function AboutPage({ t, user }) {
  const steps = [
    [MapPin, t('Pin the emergency','घटना की जगह बताएँ'), t('Choose a point on the map or share your GPS. Type or speak a few words about what happened.', 'नक्शे पर स्थान चुनें या GPS साझा करें। लिखकर या बोलकर घटना बताएँ।')],
    [Users, t('Find a responder','स्वयंसेवक खोजें'), t('RescueSync offers the SOS to a nearby verified volunteer. If they decline or miss the 30-second window, it looks for the next match.', 'RescueSync नज़दीकी सत्यापित स्वयंसेवक को SOS भेजता है। मना करने या 30 सेकंड में जवाब न आने पर अगला स्वयंसेवक खोजता है।')],
    [Send, t('Stay in touch','संपर्क में रहें'), t('Once a volunteer accepts, chat and share live locations. Confirm the rescue when you receive help.', 'कार्य स्वीकार होने के बाद चैट करें और लाइव लोकेशन साझा करें। मदद मिलने पर पुष्टि करें।')],
  ]
  return (
    <div id="home" className="below-nav">
      <section className="relative isolate overflow-hidden orange-panel burnt-orange">
        <Contours/>
        <div className="wrap relative grid items-center gap-9 py-10 md:py-14 lg:grid-cols-[1.08fr_1fr] lg:gap-14 lg:py-16">
          <div>
            <p className="mb-5 flex items-center gap-3 font-bold"><span className="h-0.5 w-9 bg-white/80"/>{t('About RescueSync','RescueSync के बारे में')}</p>
            <h1 className="mission-title">{t('Disaster relief starts with local people.','आपदा राहत की शुरुआत स्थानीय लोगों से होती है।')}</h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed font-medium">
              {t('Send an SOS, see who accepts it and follow their progress on the map. Local volunteers and coordinators work from the same request.', 'SOS भेजें, देखें किसने स्वीकार किया और नक्शे पर उनकी स्थिति जानें। स्थानीय स्वयंसेवक और समन्वयक एक ही अनुरोध पर साथ काम करते हैं।')}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <Link className="action bg-white text-rust-deep hover:bg-paper" to={destination(user,'sos')}><HandHeart size={19}/>{user?.role==='admin'?t('Open dashboard','डैशबोर्ड खोलें'):t('Request rescue','बचाव अनुरोध करें')}</Link>
              <Link className="action action-outline" to={user?.role==='admin'?'/#roles':destination(user,'volunteer')}>{user?.role==='volunteer'?t('My tasks','मेरे कार्य'):user?.role==='admin'?t('Volunteer roles','सेवा के विकल्प'):t('Become a volunteer','स्वयंसेवक बनें')}<ArrowUpRight size={19}/></Link>
            </div>
          </div>
          <img src={planning} alt={t('Volunteers and a resident planning relief routes on a map','नक्शे पर राहत के रास्तों की योजना बनाते स्वयंसेवक और एक स्थानीय निवासी')} width="1254" height="1254"
            className="aspect-square w-full rounded-2xl object-cover sm:aspect-[6/5] lg:aspect-square"/>
        </div>
      </section>
      <section data-reveal className="wrap section">
        <h2 className="title mt-0">{t('What happens after an SOS?','SOS भेजने के बाद क्या होता है?')}</h2>
        <div className="my-10 grid gap-8 md:grid-cols-3">
          {steps.map(([Icon, title, text]) => <div key={title} className="border-t border-slate-300 pt-6">
            <Icon size={28} className="mb-4 text-rust"/>
            <h3 className="text-xl font-extrabold">{title}</h3>
            <p className="mt-3 leading-relaxed text-slate-600">{text}</p>
          </div>)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-5 rounded-2xl bg-paper p-6 sm:p-8">
          <p className="max-w-xl font-semibold leading-relaxed">{t('A volunteer response depends on availability. In India, for immediate danger, ', 'मदद स्वयंसेवकों की उपलब्धता पर निर्भर है। भारत में तत्काल ख़तरा होने पर ')}<a className="font-extrabold text-rust underline underline-offset-4" href="tel:112">{t('call 112','112 मिलाएँ')}</a>.</p>
          <Link className="action action-dark" to="/#roles">{t('Explore volunteer roles','सेवा के विकल्प देखें')}<ArrowUpRight size={18}/></Link>
        </div>
      </section>
    </div>
  )
}
