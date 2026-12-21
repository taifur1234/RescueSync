import { useRef } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowUp, ArrowUpRight, Globe2, X } from 'lucide-react'
import { Brand, Contours } from './Brand.jsx'
import {destination} from './landingLinks.js'

function ShareLinks({ t }) {
  const site = encodeURIComponent(typeof window === 'undefined' ? '/' : window.location.origin + '/')
  const networks = [
    ['WhatsApp', 'https://wa.me/?text=RescueSync%20' + site,
      'M12 2a10 10 0 0 0-8.7 15L2 22l5.1-1.3A10 10 0 1 0 12 2Zm0 1.8a8.2 8.2 0 1 1-4.6 15l-3 .8.8-3A8.2 8.2 0 0 1 12 3.8Zm-3.4 3c-.5 0-1.6.9-1.6 2.4 0 2 3.1 6.2 7.2 7.5 1.6.5 3.2-.4 3.4-1.6.1-.6.1-.9-.2-1l-2.3-1.2c-.3-.1-.5 0-.7.3l-.9 1c-.2.2-.4.2-.7.1a8.3 8.3 0 0 1-3.2-2.9c-.2-.3-.1-.5.1-.7l.7-.9c.1-.2.1-.4 0-.6L9.5 7c-.2-.3-.6-.2-.9-.2Z'],
    ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + site,
      'M14 22v-9h3l.5-3.5H14V7.3c0-1 .3-1.8 1.8-1.8h1.9V2.3A24 24 0 0 0 15 2c-3 0-5 1.8-5 5v2.5H7V13h3v9Z'],
    ['LinkedIn', 'https://www.linkedin.com/sharing/share-offsite/?url=' + site,
      'M3 8h4v13H3zM5 2a2.3 2.3 0 1 0 0 4.6A2.3 2.3 0 0 0 5 2Zm5 6h3.8v1.8a4.3 4.3 0 0 1 4-2.1c3.6 0 4.2 2.4 4.2 5.7V21h-4v-6.7c0-1.7-.2-3.1-2-3.1-2 0-2 1.7-2 3.2V21h-4Z'],
  ]
  return (
    <div className="mt-6">
      <p className="mb-3 text-sm font-bold">{t('Share RescueSync','RescueSync साझा करें')}</p>
      <div className="flex gap-3">
        {networks.map(([name, href, path]) =>
          <a key={name} href={href} target="_blank" rel="noopener noreferrer"
            aria-label={t('Share on ' + name, name + ' पर साझा करें')}
            className="grid size-11 place-items-center rounded-full border border-white/30 bg-ink hover:bg-white hover:text-ink">
            <svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 fill-current"><path fillRule="evenodd" d={path}/></svg>
          </a>)}
      </div>
    </div>
  )
}

function Notice({ title, children, t }) {
  const dialog = useRef(null)
  return (
    <>
      <button className="footer-link" onClick={() => dialog.current.showModal()}>{title}</button>
      <dialog ref={dialog} aria-label={title} className="m-auto max-h-[90dvh] w-[min(92%,520px)] rounded-2xl bg-white p-7 text-left text-ink backdrop:bg-slate-950/75">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <button className="grid size-11 shrink-0 place-items-center rounded-full bg-paper hover:bg-orange-100" aria-label={t('Close','बंद करें')} onClick={() => dialog.current.close()}><X/></button>
        </div>
        <div className="space-y-4 text-base leading-relaxed text-slate-700">{children}</div>
      </dialog>
    </>
  )
}

export default function Footer({ hi, setHi, t, user, logout }) {
  const { pathname } = useLocation()
  const quickLinks = [
    ['/', t('Home','होम')], ['/about', t('About us','हमारे बारे में')],
    ['/#how', t('How it works','कैसे काम करता है')], ['/#faq', t('FAQs','आम सवाल')],
    ['/contact', t('Contact us','संपर्क करें')],
    ['/guides',t('Safety guides & AI','सुरक्षा गाइड और AI')],
  ]
  function backToTop() {
    const main = document.getElementById('page-top')
    main.focus({ preventScroll: true })
    window.scrollTo({ top: 0 })
  }

  return (
    <footer data-reveal className="relative isolate overflow-hidden border-t border-white/15 bg-ink text-white">
      <div className="absolute inset-0 -z-10 opacity-50"><Contours/></div>
      <div className="wrap">
        <div className="grid grid-cols-2 gap-x-5 gap-y-9 py-12 sm:grid-cols-3 lg:grid-cols-[1.7fr_1fr_1.15fr_1fr] lg:gap-9 lg:py-16">
          <div className="col-span-full lg:col-span-1">
            <Brand home={pathname === '/'}/>
            <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-slate-300">
              {t('Connecting families, verified volunteers and local teams through rescue and recovery.', 'बचाव और राहत के लिए परिवारों, सत्यापित स्वयंसेवकों और स्थानीय टीमों को जोड़ना।')}
            </p>
            <ShareLinks t={t}/>
          </div>
          <nav aria-label={t('Quick links','ज़रूरी लिंक')} className="footer-group">
            <h2>{t('Quick links','ज़रूरी लिंक')}</h2>
            {quickLinks.map(([to,label]) => <Link key={to} to={to} onClick={to === pathname ? backToTop : undefined} className="footer-link">{label}</Link>)}
          </nav>
          <div className="footer-group">
            <h2>{t('Get involved','साथ जुड़ें')}</h2>
            <Link className="footer-link" to={destination(user,'volunteer')}>{t('Volunteer','स्वयंसेवा करें')}<ArrowUpRight size={16} aria-hidden="true"/></Link>
            <Link className="footer-link" to={destination(user,'community')}>{t('Community supplies','सामुदायिक सामग्री')}<ArrowUpRight size={16} aria-hidden="true"/></Link>
            <Link className="footer-link" to={destination(user,'family')}>{t('Family safety','परिवार की सुरक्षा')}</Link>
            <Link className="footer-link" to="/#roles">{t('Volunteer roles','सेवा के विकल्प')}</Link>
            {user ? <button className="footer-link" onClick={logout}>{t('Log out','लॉग आउट')}</button> : <>
            <Link className="footer-link" to="/login" onClick={pathname === '/login' ? backToTop : undefined}>{t('Log in','लॉग इन')}</Link>
            <Link className="footer-link" to="/signup" onClick={pathname === '/signup' ? backToTop : undefined}>{t('Sign up','साइन अप')}</Link>
            </>}
          </div>
          <div className="footer-group col-span-full sm:col-span-1 max-sm:grid max-sm:grid-cols-2 max-sm:gap-x-5">
            <h2 className="max-sm:col-span-2">{t('Legal','नीतियाँ')}</h2>
            <Notice t={t} title={t('Privacy policy','गोपनीयता नीति')}>
              <p>{t('Submitted reports, contact forms and community exchanges are stored on the server. SOS drafts stay in this tab until discarded, submitted or signed out. AI questions and voice recordings go to Groq for processing.', 'भेजी गई रिपोर्ट, संपर्क फ़ॉर्म और सामग्री पोस्ट सर्वर पर सहेजी जाती हैं। SOS ड्राफ़्ट इस टैब में रहते हैं। AI प्रश्न और रिकॉर्डिंग Groq को भेजे जाते हैं।')}</p>
              <p>{t('Copying puts text on your clipboard. If you share a message, the app and recipient you choose can access it. The social links below share the site address only.', 'कॉपी करने पर टेक्स्ट क्लिपबोर्ड पर जाता है। साझा करने पर चुने गए ऐप और प्राप्तकर्ता को संदेश मिलता है। सोशल लिंक केवल वेबसाइट का पता साझा करते हैं।')}</p>
              <p>{t('Accounts store your name, email, password hash and login times. A cookie keeps you signed in for up to seven days.', 'अकाउंट में नाम, ईमेल, पासवर्ड हैश और लॉगिन का समय सेव होता है। कुकी सात दिन तक लॉग इन रखती है।')}</p>
            </Notice>
            <Notice t={t} title={t('Terms of use','उपयोग की शर्तें')}>
              <p>{t('Use RescueSync to prepare accurate relief requests and volunteer offers. Share only details you have permission to disclose.', 'सही राहत अनुरोध और स्वयंसेवा के संदेश बनाने के लिए RescueSync का उपयोग करें। केवल वही जानकारी साझा करें जिसकी अनुमति है।')}</p>
              <p>{t('RescueSync helps coordinate volunteers. It cannot guarantee a response or dispatch official emergency services.', 'RescueSync स्वयंसेवकों का समन्वय करता है। यह जवाब की गारंटी नहीं देता और आधिकारिक आपात सेवाएँ नहीं भेजता।')}</p>
            </Notice>
            <button className="footer-link mt-3 w-fit rounded-full border border-white/30 px-4" lang={hi ? 'en' : 'hi'} onClick={() => setHi(!hi)}><Globe2 size={17}/>{t('हिन्दी','English')}</button>
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3 border-t border-white/20 py-6 text-sm text-slate-300">
          <span>© {new Date().getFullYear()} RescueSync</span>
          <p className="order-last w-full lg:order-none lg:w-auto">{t('RescueSync does not dispatch emergency services.','RescueSync आपातकालीन सेवाएँ नहीं भेजता है।')}</p>
          <button className="group inline-flex items-center gap-3 font-bold text-white" aria-label={t('Back to top','ऊपर जाएँ')} onClick={backToTop}>
            <span className="hidden min-[370px]:inline">{t('Back to top','ऊपर जाएँ')}</span>
            <span className="grid size-11 place-items-center rounded-full bg-flare text-ink group-hover:bg-orange-300"><ArrowUp size={20} aria-hidden="true"/></span>
          </button>
        </div>
      </div>
    </footer>
  )
}
