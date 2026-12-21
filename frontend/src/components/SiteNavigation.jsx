import {lazy,Suspense} from 'react'
const LiveHub=lazy(()=>import('./live.jsx'))
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Globe2, Menu, X } from 'lucide-react'
import { Brand } from './Brand.jsx'

export function Header({ hi, setHi, t, darkHero, user, logout }) {
  const [open, setOpen] = useState(false)
  const menu = useRef(null)
  const { pathname, hash, key } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  useEffect(() => {
    function update() { setScrolled(window.scrollY > 0) }
    update()
    window.addEventListener('scroll', update, { passive: true })
    return () => window.removeEventListener('scroll', update)
  }, [])
  useEffect(() => { setOpen(false) }, [key])
  const active = pathname === '/' && hash === '#roles' ? '/#roles' : pathname
  const links = [
    ['/', t('Home','होम')],
    ['/#roles', t('Volunteer roles','स्वयंसेवक की भूमिकाएँ')],
    ['/about', t('About us','हमारे बारे में')],
    ['/contact', t('Contact us','संपर्क करें')],
  ]
  return (
    <div className={`site-bar ${scrolled ? "site-bar-solid" : darkHero ? "site-bar-overlay" : ""}`}>
    <header className="wrap relative z-10 flex h-20 items-center justify-between xl:h-24 max-[370px]:w-[94%]"
      onKeyDown={e => { if (open && e.key === 'Escape') { setOpen(false); menu.current.focus() } }}>
      <Brand home={pathname === '/'} />
      {user && <Suspense fallback={<span className="size-11"/>}><LiveHub key={user.id} user={user} t={t}/></Suspense>}
      <button className="ml-auto inline-flex min-h-11 items-center gap-1 text-sm font-bold hover:text-rust xl:order-last xl:ml-0"
        onClick={() => setHi(!hi)} lang={hi ? 'en' : 'hi'}><Globe2 size={18} className={user?"hidden sm:block":""}/>{t('हिन्दी','English')}</button>
      <button ref={menu} aria-expanded={open} aria-controls="navigation" aria-label={t('Toggle menu','मेन्यू')} onClick={() => setOpen(!open)} className="grid size-11 place-items-center xl:hidden">{open ? <X/> : <Menu/>}</button>
      <nav aria-label={t('Main','मुख्य')} id="navigation" onClick={() => setOpen(false)}
        className={`${open ? 'flex' : 'hidden'} absolute inset-x-0 top-full max-h-[calc(100dvh-5rem)] flex-col overflow-auto rounded-b-xl bg-canvas text-ink p-5 shadow-xl xl:shadow-none xl:static xl:flex xl:flex-row xl:items-center xl:gap-6 xl:overflow-visible xl:bg-transparent xl:p-0`}>
        {links.map(([url, label]) => <Link key={url} to={url} aria-current={active === url ? 'page' : undefined}
          className="py-3 text-[15px] font-bold hover:text-rust aria-[current=page]:underline decoration-flare decoration-2 underline-offset-8">{label}</Link>)}
        {user ? <>
          <Link to="/dashboard" className="py-3 font-bold hover:text-rust" title={user.fullName}>{t('Dashboard','डैशबोर्ड')}</Link>
          <button className="min-h-11 rounded-full bg-flare px-5 text-sm font-bold text-ink hover:bg-orange-300" onClick={logout}>{t('Log out','लॉग आउट')}</button>
        </> : <>
        <NavLink to="/login" className="flex min-h-11 items-center text-[15px] font-bold hover:text-rust">{t('Log in','लॉग इन')}</NavLink>
        <NavLink to="/signup" className="mt-2 inline-flex min-h-11 items-center justify-center rounded-full bg-flare px-5 text-sm font-extrabold text-ink hover:bg-orange-300 xl:mt-0">{t('Sign up','साइन अप')}</NavLink>
        </>}
      </nav>
    </header>
    </div>
  )
}





