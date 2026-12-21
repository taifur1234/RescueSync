import {useSelectionTrack} from './motion.js'
import {lazy,Suspense} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {HeartHandshake,Search} from 'lucide-react'

const Family=lazy(()=>import('./Family.jsx'))
export default function FamilyTab({user,t}){
  const missing=useLocation().hash==='#missing'
  const {group,track}=useSelectionTrack(missing)
  return <section className="my-6 min-w-0 wrap-anywhere">
    <nav ref={group} className="selection-group mb-5 inline-flex max-w-full rounded-2xl border border-slate-200 bg-slate-100 p-1">
      <span ref={track} aria-hidden="true" className="selection-track rounded-xl bg-white shadow-sm"/>
      {[[false,HeartHandshake,t('Safety check-in','सुरक्षा स्थिति')],[true,Search,t('Missing persons','लापता व्यक्ति')]].map(([mode,Icon,label])=>
        <Link key={String(mode)} to={mode?'#missing':'#family'} aria-current={mode===missing?'page':undefined}
          className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-xs font-extrabold text-slate-600 aria-[current]:text-rust sm:px-5 sm:text-sm"><Icon size={17}/>{label}</Link>)}
    </nav>
    <Suspense fallback={<p role="status">{t('Loading…','लोड हो रहा है…')}</p>}><Family key={String(missing)} {...{user,t,missing}}/></Suspense>
  </section>
}
