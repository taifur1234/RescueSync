import {useViewChange} from './motion.js'
import {useRef,useState} from 'react'
import {Link,useLocation} from 'react-router-dom'
import {Activity,BadgeCheck,BookOpen,ChartColumn,ChevronRight,ClipboardList,CloudSun,Globe2,HeartHandshake,LayoutDashboard,LogOut,Mail,Menu,PackageOpen,PanelLeft,RadioTower,Siren,Tent,UserRound,UsersRound,X} from 'lucide-react'
import LiveHub from './live.jsx'
import mark from '../assets/mark.svg'
import {Grid2X2,MapPinned,ChevronDown,ShieldCheck,Settings2,Construction,PlayCircle} from 'lucide-react'

export default function DashboardShell({user,t,hi,setHi,logout,children}){
  const [small,collapse]=useState(false)
  const [quickSOS,setQuickSOS]=useState(false)
  const sheet=useRef(null)
  const {hash}=useLocation()
  const base='/dashboard/'+user.role
  const admin=user.role==='admin', volunteer=user.role==='volunteer'
  const role=admin?t('Admin','प्रशासक'):volunteer?t('Volunteer','स्वयंसेवक'):t('Citizen','नागरिक')
  const groups=[
    [admin?t('Rescue operations','बचाव संचालन'):volunteer?t('Field operations','बचाव कार्य'):t('Emergency help','आपात सहायता'),admin?[
      ['emergencies',RadioTower,t('Emergencies','आपातकाल')],
      ['map',MapPinned,t('Live map','लाइव नक्शा')],
      ['simulation',PlayCircle,t('Rescue simulation','बचाव अभ्यास')],
      ['closures',Construction,t('Road closures','सड़क बंदी')],
      ['analytics',ChartColumn,t('Analytics','विश्लेषण')],
      ['activity',Activity,t('Activity','गतिविधि')]
    ]:[
      ...(volunteer?[['',ClipboardList,t('Tasks','कार्य')]]:[]),
      [volunteer?'personal':'',LayoutDashboard,volunteer?t('Personal','निजी'):t('Overview','सारांश')],
      ['tracking',Activity,t('My requests','मेरे अनुरोध')],
      ['sos',Siren,t('Emergency SOS','आपातकालीन SOS')]
    ]],
    [t('Community & safety','समुदाय और सुरक्षा'),[
      ['family',UsersRound,t('Family & missing','परिवार व गुमशुदा')],
      ['weather',CloudSun,t('Weather & quakes','मौसम व भूकंप')],
      ['relief',Tent,t('Shelters & relief','आश्रय व राहत')],
      ['community',PackageOpen,t('Community','समुदाय')],
      ['guides',BookOpen,t('AI & guides','AI व गाइड')]
    ],ShieldCheck],
    ...(admin?[[t('Management','प्रबंधन'),[
      ['applications',BadgeCheck,t('Verification','सत्यापन')],
      ['users',UsersRound,t('Users','उपयोगकर्ता')],
      ['contacts',Mail,t('Inbox','संदेश')]
    ],Settings2]]:[]),
    [t('Account','खाता'),[
      ...(!admin&&!volunteer?[['apply',HeartHandshake,t('Volunteer','स्वयंसेवा')]]:[]),
      ['profile',UserRound,admin?t('Settings','सेटिंग्स'):t('My profile','मेरी प्रोफ़ाइल')]]]
  ]
  const all=groups.flatMap(g=>g[1])
  const current=all.find(([key])=>key===(hash==='#missing'?'family':hash.slice(1)))||all[0]
  const content=useViewChange(current[0])
  const close=()=>sheet.current?.close()
  const openMenu=()=>sheet.current.showModal()
  const shortcuts=admin?[
    ['emergencies',t('Cases','केस')],['applications',t('Verify','सत्यापन')],
    ['map',t('Map','नक्शा')],['analytics',t('Stats','आँकड़े')]
  ]:[
    ['',volunteer?t('Tasks','कार्य'):t('Home','होम')],
    ['tracking',t('Track','स्थिति')],['sos','SOS'],
    volunteer?['relief',t('Relief','राहत')]:['family',t('Family','परिवार')]
  ]
  const selected=current[0]
  const activeSlot=shortcuts.findIndex(([key])=>key===selected)
  function rail(compact,mobile){
    return <div className="flex h-full flex-col bg-white">
      <div className="flex h-17 shrink-0 items-center justify-center gap-4 border-b border-slate-200">
        <Link to="/" aria-label="RescueSync" className="flex items-center gap-2 text-[22px] font-extrabold tracking-[-.05em]"><img src={mark} width="36" alt=""/>{!compact&&'RescueSync'}</Link>
        {mobile&&<button aria-label={t('Close menu','मेन्यू बंद करें')} onClick={close} className="grid size-11 place-items-center"><X/></button>}
      </div>
      <nav aria-label={t('Dashboard','डैशबोर्ड')} className="flex-1 overflow-y-auto px-3 pb-4 text-sm font-bold text-slate-600">
        {groups.map(([title,links,GroupIcon],index)=>{
          const active=links.some(([key])=>key===current[0])
          const items=links.map(([key,Icon,label])=><Link key={key} aria-label={label} title={label} aria-current={key===current[0]?'page':undefined}
            onClick={close} to={key==='guides'?'/guides':base+(key?'#'+key:'')}
            className={'flex min-h-11 items-center gap-3 rounded-xl px-3 transition-colors hover:bg-orange-50 aria-[current]:bg-paper aria-[current]:text-rust aria-[current]:shadow-[inset_3px_0_var(--color-rust)] '+(compact?'justify-center ':'')+(key==='sos'?'text-red-800':'')}>
            <Icon size={19}/>{!compact&&label}
          </Link>)
          if(GroupIcon&&!compact)return <details key={index} open={active} className="group mt-3 border-t border-slate-200 pt-2">
            <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-xl px-2 text-ink hover:bg-paper [&::-webkit-details-marker]:hidden">
              <GroupIcon className="shrink-0 text-rust" size={18}/>{title}
              <ChevronDown className="ml-auto shrink-0 motion-safe:transition-transform group-open:rotate-180" size={16}/>
            </summary>
            <div className="mt-1 space-y-1">{items}</div>
          </details>
          return <div key={index} className={'space-y-1 '+(index?'mt-3 border-t border-slate-200 pt-3':'mt-5')}>
            {!compact&&<p className="mb-2 px-3 text-xs font-bold text-slate-500">{title}</p>}
            {items}
          </div>
        })}
      </nav>
      <button onClick={()=>{close();logout()}} title={t('Log out','लॉग आउट')} aria-label={t('Log out','लॉग आउट')} className="flex min-h-16 items-center gap-3 border-t border-slate-200 px-6 text-sm font-bold hover:text-rust"><LogOut size={19}/>{!compact&&t('Log out','लॉग आउट')}</button>
    </div>
  }
  return <div className={'dashboard-shell min-h-screen bg-workspace print:pl-0 '+(small?'lg:pl-18':'lg:pl-59')}>
    <aside className={'fixed inset-y-0 left-0 z-30 hidden border-r border-slate-200 lg:block print:hidden '+(small?'w-18':'w-59')}>{rail(small,false)}</aside>
    <dialog ref={sheet} onClick={e=>{if(e.target===sheet.current)close()}} aria-label={t('Menu','मेन्यू')} className="dashboard-menu m-0 h-dvh max-h-none w-72 backdrop:bg-ink/55">{rail(false,true)}</dialog>
    <header className="sticky top-0 z-20 flex h-17 items-center gap-1 border-b border-slate-200 bg-white px-2 sm:gap-3 sm:px-6">
      <button aria-label={t('Open menu','मेन्यू खोलें')} onClick={openMenu} className="grid size-11 place-items-center lg:hidden"><Menu/></button>
      <button aria-expanded={!small} aria-label={t('Toggle sidebar','साइडबार बदलें')} onClick={()=>collapse(!small)} className="hidden size-11 place-items-center rounded-xl hover:bg-paper lg:grid"><PanelLeft size={20}/></button>
      <span className="hidden items-center gap-3 text-sm font-bold text-slate-600 sm:flex">{role}<ChevronRight size={15}/></span>
      <strong aria-live="polite" aria-atomic="true" className="mr-auto truncate text-sm">{current[2]}</strong>
      <button onClick={()=>setHi(!hi)} className="flex min-h-11 items-center gap-2 px-1 text-sm font-bold hover:text-rust"><Globe2 size={17} className="hidden sm:block"/>{t('हिन्दी','English')}</button>
      <LiveHub user={user} t={t}/>
      <Link to={base+'#profile'} title={user.fullName} className="flex h-11 items-center gap-2 px-1 sm:border-l sm:border-slate-200 sm:pl-4">
        <span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-ink text-sm font-bold text-white">{user.fullName.slice(0,1).toUpperCase()}</span>
        <span className="max-md:sr-only max-w-40 truncate text-sm font-bold">{user.fullName}</span>
        <span className="sr-only">{t('Profile','प्रोफ़ाइल')}</span>
      </Link>
    </header>
    <div id="dashboard-content" ref={content} tabIndex={-1} className="scroll-mt-17 mx-auto max-w-[1500px] px-3 py-5 sm:px-6 xl:px-9 xl:py-7">{children({quickSOS,closeSOS:()=>setQuickSOS(false)})}</div>
    <nav aria-label={t('Quick navigation','त्वरित नेविगेशन')} className="mobile-dock fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white shadow-[0_-5px_22px_#3017030a] lg:hidden print:hidden">
      <div className="relative mx-auto grid max-w-xl grid-cols-5">
        <i aria-hidden="true" className="dock-indicator" style={{transform:'translateX('+(activeSlot<0?4:activeSlot)*100+'%)',opacity:activeSlot===2?0:1}}/>
        {shortcuts.map(([key,label])=>{
          const Icon=key==='map'?MapPinned:all.find(item=>item[0]===key)[1]
          const icon=<><span><Icon size={22} strokeWidth={2}/></span>{label}</>
          return key==='sos'
            ? <button key={key} className="dock-main" onClick={()=>setQuickSOS(true)} aria-haspopup="dialog" aria-label={t('Open SOS form','SOS फ़ॉर्म खोलें')}>{icon}</button>
            : <Link key={key} to={base+(key?'#'+key:'')} className={key==='map'?'dock-main':''} aria-current={selected===key?'page':undefined}>{icon}</Link>
        })}
        <button onClick={openMenu} aria-haspopup="dialog" data-active={activeSlot<0}><span><Grid2X2 size={21}/></span>{t('More','और')}</button>
      </div>
    </nav>
  </div>
}
