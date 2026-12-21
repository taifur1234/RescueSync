import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Navigate, Routes, Route, matchPath, useLocation } from 'react-router-dom'
import PageRecovery from './components/PageRecovery.jsx'
import useAccount from './components/useAccount.js'
import { Header } from './components/SiteNavigation.jsx'
import Footer from './components/Footer.jsx'
import HomePage from './pages/HomePage.jsx'
import NotFoundPage from './pages/NotFoundPage.jsx'
import {destination as landingDestination} from './components/landingLinks.js'

const DashboardShell=lazy(()=>import('./components/DashboardShell.jsx'))
const CitizenPage=lazy(()=>import('./pages/CitizenPage.jsx'))
const Guides=lazy(()=>import('./components/Guides.jsx'))
const DashboardPage=lazy(()=>import('./pages/DashboardPage.jsx'))
const MessageDialog=lazy(()=>import('./components/MessageDialog.jsx'))
const AboutPage=lazy(()=>import('./pages/AboutPage.jsx'))
const ContactPage=lazy(()=>import('./pages/ContactPage.jsx'))
const AccountPage=lazy(()=>import('./pages/AccountPage.jsx'))

function ScrollReveal({page,pathname}) {
  useEffect(() => {
    if (!window.IntersectionObserver || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        observer.unobserve(entry.target)
        if (!entry.target.matches(':focus-within')) entry.target.classList.add('revealed')
      }
    })

    const elements = page.current.querySelectorAll('section[data-reveal], footer[data-reveal]')
    for (const element of elements) {
      if (element.getBoundingClientRect().top >= window.innerHeight) observer.observe(element)
    }
    return () => {
      observer.disconnect()
      for (const element of elements) element.classList.remove('revealed')
    }
  }, [page, pathname])
  return null
}

export default function App({ refreshPosition = null }) {
  const pendingRefresh = useRef(refreshPosition)
  const [hi, setHi] = useState(()=>{
    try{return localStorage.getItem('rescuesync-language')==='hi'}catch{return false}
  })
  const [online,setOnline]=useState(globalThis.navigator?.onLine!==false)
  useEffect(()=>{
    const sync=()=>{
      setOnline(navigator.onLine)
      if(navigator.onLine)window.dispatchEvent(new CustomEvent('rescuesync:refresh',{detail:'sync'}))
    }
    window.addEventListener('online',sync)
    window.addEventListener('offline',sync)
    return ()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync)}
  },[])
  const destination = useLocation()
  const [displayed, setDisplayed] = useState(destination)
  const { pathname, hash, key } = displayed
  const page = useRef(null)
  const previousPath = useRef(pathname)

  useLayoutEffect(() => {
    if (destination === displayed) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const urgent = destination.hash === '#sos' || new URLSearchParams(destination.search).get('intent') === 'sos'
    if (destination.pathname === pathname || urgent || reduce || !page.current.animate) {
      setDisplayed(destination)
      return
    }

    const exit = page.current.animate([
      { opacity: 1, transform: 'translateY(0)' },
      { opacity: 0, transform: 'translateY(8px)' },
    ], { duration: 130, easing: 'ease-in', fill: 'forwards' })
    exit.onfinish = exit.oncancel = () => setDisplayed(destination)
    return () => {
      exit.onfinish = exit.oncancel = null
      exit.cancel()
    }
  }, [destination, displayed, pathname])

  const accountPage = matchPath('/login', pathname) || matchPath('/signup', pathname)
  const t = (en, hindi) => hi ? hindi : en
  const language = { hi, setHi, t }
  const dashboards = ['citizen', 'volunteer', 'admin']
  const requested = dashboards.find(item => matchPath('/dashboard/' + item, pathname)) || ''
  const { user, saveProfile, authenticate, logout, logoutFailed, checking, failed, retry } = useAccount(requested)
  const home = dashboards.includes(user?.role) ? '/dashboard/' + user.role : null
  const waiting = <p role="status" className="grid min-h-screen place-items-center">{t('Checking session…','सत्र की जाँच हो रही है…')}</p>
  const stale = failed && !checking && requested && user?.role===requested
  const dashboard = failed && !stale
    ? <div className="grid min-h-[65vh] place-items-center"><button onClick={retry}>{t('Could not verify session. Retry','सत्र की जाँच नहीं हुई। फिर कोशिश करें')}</button></div>
    : checking ? waiting
    : !user ? <Navigate replace to="/login" />
    : !home ? <p role="alert">{t('Account role unavailable','खाते की भूमिका उपलब्ध नहीं है')}</p>
    : requested !== user.role ? <Navigate replace to={home} />
    : <DashboardShell key={user.id} {...language} user={user} logout={logout}>{mobile=>requested !== 'admin' ? <Suspense fallback={waiting}><CitizenPage key={user.id} {...mobile} user={user} t={t} saveProfile={saveProfile} /></Suspense>
    : <Suspense fallback={waiting}><DashboardPage key={user.id} user={user} t={t} logout={logout} /></Suspense>}</DashboardShell>
  function accountForm(signup) {
    const intent=new URLSearchParams(displayed.search).get('intent')
    if (home && !failed) return <Navigate replace to={landingDestination(user,intent)} />
    return <AccountPage authenticate={authenticate} key={String(signup)} signup={signup} {...language} />
  }
  const [role, setRole] = useState(null)
  const general = t('General support','सामान्य सहायता')
  const roles = [
    [t('Supply logistics','राहत सामग्री'), t('Sort donations, pack relief kits and track supplies for shelters.','दान में मिली चीज़ें छाँटें, राहत किट बनाएँ और सामग्री का हिसाब रखें।')],
    [t('Shelter support','आश्रय केंद्र में मदद'), t('Welcome families and help them find bedding, meals and other essentials.','परिवारों का स्वागत करें और उन्हें बिस्तर, भोजन और ज़रूरी सामान दिलाने में मदद करें।')],
    [t('Remote coordination','घर से समन्वय'), t('Organise incoming requests and relay updates to local teams from home.','घर से अनुरोधों को व्यवस्थित करें और स्थानीय टीमों को जानकारी दें।')],
  ]


  useEffect(() => {
    document.documentElement.lang = hi ? 'hi' : 'en'
    try{localStorage.setItem('rescuesync-language',hi?'hi':'en')}catch{/* Private storage may be unavailable. */}
    const titles = {
      '/guides':t('Safety guides','सुरक्षा गाइड'),
      '/about': t('About us','हमारे बारे में'),
      '/contact': t('Contact us','संपर्क करें'),
      '/login': t('Log in', 'लॉग इन'),
      '/signup': t('Sign up', 'साइन अप'),
      '/': t('Disaster relief and volunteer coordination', 'आपदा राहत और स्वयंसेवा'),
    }
    document.title = 'RescueSync | ' + (pathname.startsWith('/dashboard') ? t('Dashboard','डैशबोर्ड') : titles[pathname] || t('Page not found', 'पेज नहीं मिला'))
  }, [hi, pathname])

  useLayoutEffect(() => {
    const changed = previousPath.current !== pathname
    previousPath.current = pathname
    setRole(null)
    if (pendingRefresh.current !== null) {
      const previousY = pendingRefresh.current
      pendingRefresh.current = null
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      if (previousY > 0 && !reduce) window.scrollTo({ top: previousY, behavior: 'instant' })
      let frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          window.scrollTo({ top: 0, behavior: reduce ? 'instant' : 'smooth' })
        })
      })
      return () => cancelAnimationFrame(frame)
    }
    const target = document.getElementById(hash.slice(1))
    if (changed) document.getElementById('page-top').focus({ preventScroll: true })
    if (target) target.scrollIntoView({ behavior: changed ? 'instant' : 'auto' })
    else window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, key])

  return (
    <>
      <a className="skip-link" href="#page-top" onClick={event=>{
        event.preventDefault()
        const target=document.getElementById('dashboard-content')||document.getElementById('page-top')
        target.focus({preventScroll:true})
        target.scrollIntoView({block:'start',behavior:'instant'})
      }}>{t('Skip to content','मुख्य सामग्री पर जाएँ')}</a>
      {!accountPage && !requested && pathname!=='/dashboard' && <Header {...language} user={user} logout={logout} darkHero={pathname === '/' || Boolean(matchPath('/about', pathname))} />}
      <div ref={page}>
        <main id="page-top" tabIndex={-1}>
          {online&&stale&&<div role="status" className="flex flex-wrap items-center justify-center gap-x-3 bg-paper px-4 py-2 text-sm font-bold text-rust">
            {t('Could not refresh your session. Updates may be delayed.','सत्र रीफ़्रेश नहीं हुआ। अपडेट में देरी हो सकती है।')}
            <button className="min-h-11 underline" onClick={retry}>{t('Retry','फिर कोशिश करें')}</button>
          </div>}
          {!online&&pathname!=='/guides'&&<div role="status" className="mx-auto max-w-5xl px-5 pt-24 text-center text-sm font-bold text-rust">{t('Offline · Updates may be outdated.','ऑफ़लाइन · जानकारी पुरानी हो सकती है।')} <a className="underline" href="/guides">{t('Open safety guides','सुरक्षा गाइड खोलें')}</a></div>}
          <PageRecovery path={requested?pathname+hash:pathname} t={t}>
          <Suspense fallback={<p role="status" className="grid min-h-screen place-items-center">{t('Loading…','लोड हो रहा है…')}</p>}>
          <Routes location={displayed}>
            <Route path="/guides" element={<Suspense fallback={<p className="pt-28">{t('Loading…','लोड हो रहा है…')}</p>}><Guides t={t} online={online} user={user}/></Suspense>}/>
            <Route path="/" element={<HomePage t={t} user={user}/>} />
            <Route path="/about" element={<AboutPage t={t} user={user} />} />
            <Route path="/contact" element={<ContactPage t={t} user={user} setRole={setRole} general={general} />} />
            <Route path="/login" element={accountForm(false)} />
            <Route path="/signup" element={accountForm(true)} />
            <Route path="/dashboard" element={dashboard} />
            {dashboards.map(item => <Route key={item} path={'/dashboard/' + item} element={dashboard} />)}
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
          <ScrollReveal page={page} pathname={pathname}/>
          </Suspense>
          </PageRecovery>
        </main>
        {!accountPage && !requested && pathname!=='/dashboard' && <Footer {...language} user={user} logout={logout} general={general} setRole={setRole} />}
      </div>
      {logoutFailed && <div role="alert" className="fixed bottom-5 left-5 z-50 rounded-xl bg-ink p-4 text-white"><button onClick={logout}>{t('Logout failed. Retry', 'लॉग आउट नहीं हुआ। फिर कोशिश करें')}</button></div>}
      {role !== null && <PageRecovery path={pathname} t={t}><Suspense fallback={<span role="status" className="sr-only">{t('Loading…','लोड हो रहा है…')}</span>}><MessageDialog t={t} role={role} roles={[general, ...roles.map(item => item[0])]} close={() => setRole(null)} /></Suspense></PageRecovery>}
    </>
  )
}



