import {useEffect,useState} from 'react'
import {Boxes,HandHeart,MapPin,Phone,Plus,X} from 'lucide-react'
import {api} from './useAccount.js'
import {useLiveRefresh} from './liveEvents.jsx'

const types={food:['Food','भोजन'],water:['Water','पानी'],clothes:['Clothing','कपड़े'],hygiene:['Hygiene','स्वच्छता'],medical:['First aid supplies','प्राथमिक उपचार सामग्री'],other:['Other','अन्य']}
const states={pending:['In review','समीक्षा में'],open:['Available','उपलब्ध'],reserved:['Match requested','मिलान अनुरोध'],matched:['Pickup arranged','मिलान हुआ'],completed:['Completed','पूरा हुआ'],withdrawn:['Withdrawn','वापस लिया'],rejected:['Rejected','अस्वीकृत']}
const panel='ui-panel'
const button='ui-button '
const primary=button+'ui-primary'
const subtle=button+'ui-secondary'
const tel=String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[0-9 \(\)\-]+`
function Contact({t,user}){
  return <label>{t('Contact phone','संपर्क फ़ोन')}<input className="field" type="tel" name="phone" required pattern={tel} maxLength={24} defaultValue={user.phone||''}/></label>
}
export default function Community({user,t}){
  const admin=user.role==='admin'
  const [rows,setRows]=useState([])
  const [filter,setFilter]=useState(admin?'review':'open')
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('')
  const [compose,setCompose]=useState('')
  const [join,setJoin]=useState('')
  const [version,setVersion]=useState(0)
  const [busy,setBusy]=useState(false)
  const [status,setStatus]=useState('loading')
  const [notice,setNotice]=useState('')
  const refresh=()=>setVersion(n=>n+1)
  useLiveRefresh(['community'],refresh)
  useEffect(()=>{
    const controller=new AbortController()
    const {signal}=controller
    api.get('/auth/community',{signal}).then(({data})=>{
      if(!signal.aborted){setRows(data);setStatus('')}
    }).catch(()=>{if(!signal.aborted)setStatus('failed')})
    const timer=setTimeout(refresh,30000)
    return ()=>{controller.abort();clearTimeout(timer)}
  },[version])
  async function save(data,id){
    if(busy)return
    setBusy(true);setNotice('')
    try{
      await api.post('/auth/community'+(id?'/'+id:''),data)
      if(!id||data.action==='join'){
        setFilter('mine');setCompose('');setJoin('');setQuery('');setCategory('')
      }
      setNotice(id?t('Exchange updated.','पोस्ट अपडेट हुई।'):t('Sent for admin review.','समीक्षा के लिए भेजा गया।'))
    }catch(e){
      setNotice(e.response?.status===409?t('This post changed. Review its latest status.','पोस्ट बदल गई। नई स्थिति जाँचें।'):t('Update unconfirmed. Check details and retry.','पुष्टि नहीं हुई। विवरण जाँचें।'))
    }finally{refresh();setBusy(false)}
  }
  const options=Object.entries(types).map(([k,label])=><option key={k} value={k}>{t(...label)}</option>)
  const tabs=[['open',t('Exchange','सामग्री')],['mine',t('My exchanges','मेरी पोस्ट')]]
  if(admin)tabs.push(['review',t('Review','समीक्षा')+' ('+rows.filter(r=>r.state==='pending').length+')'],['all',t('All','सभी')])
  const list=rows.filter(r=>(filter==='all'||(filter==='mine'?(r.mine||r.joined):r.state===(filter==='review'?'pending':'open')))
    &&(!category||r.category===category)&&(r.item+' '+r.city).toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="my-6 space-y-5 wrap-anywhere">
    <div className="flex flex-wrap items-center justify-between gap-5 rounded-3xl bg-ink p-6 text-white sm:p-8">
      <div className="max-w-lg"><HandHeart className="mb-4 text-flare" size={32}/><h2 className="ui-page-title">{t('Community supplies','सामुदायिक सामग्री')}</h2>
        <p className="mt-2 text-sm leading-6 text-paper">{t('Offer essentials or find supplies near you. Only approved posts appear on the exchange.','सामग्री दें या खोजें। केवल स्वीकृत पोस्ट दिखाई जाती हैं।')}</p>
      </div>
      {!admin&&<div className="flex flex-wrap gap-3">
        <button className={subtle} onClick={()=>setCompose('offer')}><Plus size={16}/>{t('Offer supplies','सामग्री दें')}</button>
        <button className={button+'border border-white/50'} onClick={()=>setCompose('need')}>{t('Request supplies','सामग्री माँगें')}</button>
      </div>}
    </div>
    {compose&&<form key={compose} className={panel} onSubmit={e=>{
      e.preventDefault()
      const values=Object.fromEntries(new FormData(e.currentTarget))
      save({...values,quantity:Number(values.quantity),kind:compose})
    }}>
      <div className="mb-4 flex items-center justify-between"><h3 className="text-xl font-extrabold">{compose==='offer'?t('Your donation','आपका दान'):t('Your request','आपका अनुरोध')}</h3>
        <button type="button" className={subtle} onClick={()=>setCompose('')} aria-label={t('Close form','बंद करें')}><X size={18}/></button></div>
      <fieldset disabled={busy} className="grid min-w-0 gap-4 text-sm font-bold sm:grid-cols-2">
        <label>{t('Category','श्रेणी')}<select name="category" className="field">{options}</select></label>
        <label>{t('Item name','वस्तु')}<input className="field" name="item" required maxLength={90}/></label>
        <label>{t('Quantity','मात्रा')}<input name="quantity" required type="number" min="1" max="99999" className="field"/></label>
        <label>{t('Unit','इकाई')}<input className="field" name="unit" required maxLength={25} placeholder={t('Bottles, kits, kg','बोतल, किट, किलो')}/></label>
        <label>{t('City','शहर')}<input name="city" required maxLength={70} className="field"/></label>
        <Contact {...{t,user}}/>
        <label className="sm:col-span-2">{t('Public pickup point and time','सार्वजनिक स्थान और समय')}<input name="pickup" required maxLength={160} className="field"/></label>
        <p className="text-xs font-medium leading-5 text-slate-600 sm:col-span-2">{t('Leave personal details out of item and city fields. Your phone and pickup details are shared with the person you accept. No prescription medicines.','नाम और शहर में निजी जानकारी न डालें। स्वीकृति के बाद फ़ोन और स्थान साझा होंगे। पर्चे वाली दवा न दें।')}</p>
        <button className={primary+' justify-self-start'}>{t('Submit for approval','समीक्षा में भेजें')}</button>
      </fieldset>
    </form>}
    <div className={panel}>
      <div className="flex flex-wrap gap-1">{tabs.map(([id,label])=><button key={id} className={button+'aria-pressed:bg-paper aria-pressed:text-rust'} aria-pressed={filter===id} onClick={()=>setFilter(id)}>{label}</button>)}</div>
      <div className="grid gap-x-3 sm:grid-cols-[2fr_1fr]">
        <input type="search" aria-label={t('Search supplies','सामग्री खोजें')} className="field" value={query} placeholder={t('Find an item or city','वस्तु या शहर खोजें')} onChange={e=>setQuery(e.target.value)}/>
        <select aria-label={t('Filter category','श्रेणी चुनें')} className="field" value={category} onChange={e=>setCategory(e.target.value)}><option value="">{t('All categories','सभी श्रेणियाँ')}</option>{options}</select>
      </div>
      {notice&&<p role="status" className="mt-3 font-bold text-rust">{notice}</p>}
      {status==='failed'?<button className={subtle+' mt-4'} onClick={refresh}>{t('Refresh failed. Retry','फिर कोशिश करें')}</button>:
        !list.length&&<p className="mt-5 text-sm text-slate-600">{status?t('Loading…','लोड हो रहा है…'):t('No matching posts here.','कोई मेल खाती पोस्ट नहीं।')}</p>}
    </div>
    {!status&&<div className="grid items-start gap-5 md:grid-cols-2">{list.map(r=>{
      const offer=r.kind==='offer'
      const act=(action,label,style=subtle)=><button className={style} disabled={busy} onClick={()=>{
        if(window.confirm(label+' · '+r.item+'?'))save({action,reservation:r.reservation},r._id)
      }}>{label}</button>
      return <article key={r._id} className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-bold">
          <span className={'inline-flex items-center gap-2 rounded-full px-3 py-2 '+(offer?'bg-emerald-50 text-emerald-900':'bg-paper text-rust')}><Boxes size={16}/>{offer?t('Offer','दान'):t('Request','ज़रूरत')}</span>
          <span>{t(...states[r.state])}</span>
        </div>
        <h3 className="mt-4 text-xl font-extrabold">{r.item}</h3>
        <p className="my-2 font-bold text-rust">{r.quantity} {r.unit} · {t(...types[r.category])}</p>
        <p className="flex items-start gap-2 text-sm"><MapPin size={17} className="shrink-0"/>{r.city}{r.pickup&&' · '+r.pickup}</p>
        {r.contact&&<a className="mt-2 inline-flex min-h-11 items-center gap-2 font-bold text-rust underline" href={'tel:'+r.contact.replace(/[^+\d]/g,'')}><Phone size={16}/>{r.contact}</a>}
        {r.partnerName&&r.state==='reserved'&&<p className="mt-4 text-sm font-semibold">{r.partnerName} · {t('Accept to exchange contact details','संपर्क साझा करने के लिए स्वीकारें')}</p>}
        <div className="mt-4 flex flex-wrap gap-2">
          {admin&&r.state==='pending'&&<>{act('approve',t('Approve','स्वीकृत करें'),primary)}{act('reject',t('Reject','अस्वीकार करें'))}</>}
          {!r.mine&&!admin&&r.state==='open'&&<button className={primary} onClick={()=>setJoin(join===r._id?'':r._id)}>{join===r._id?t('Cancel','रद्द करें'):offer?t('Request pickup','लेने का अनुरोध'):t('Offer help','मदद दें')}</button>}
          {r.mine&&r.state==='reserved'&&act('accept',t('Accept match','मिलान स्वीकारें'),primary)}
          {r.mine&&r.state==='matched'&&act('finish',t('Complete handoff','पूरा करें'),primary)}
          {(r.mine||r.joined)&&['reserved','matched'].includes(r.state)&&act('release',t('Release match','मिलान हटाएँ'))}
          {(r.mine||admin)&&['open','matched','reserved'].includes(r.state)&&act('withdraw',t('Withdraw','वापस लें'))}
          {r.mine&&r.state==='pending'&&act('withdraw',t('Withdraw','वापस लें'))}
        </div>
        {join===r._id&&r.state==='open'&&<form className="mt-4 text-sm font-bold" onSubmit={e=>{e.preventDefault();save({action:'join',phone:e.currentTarget.elements.phone.value},r._id)}}>
          <Contact {...{t,user}}/><p className="my-3 font-medium">{t('Your name goes to the owner. Phone numbers are exchanged on acceptance.','मालिक को आपका नाम और स्वीकार करने पर फ़ोन मिलेगा।')}</p>
          <button disabled={busy} className={primary}>{t('Send match request','अनुरोध भेजें')}</button>
        </form>}
      </article>
    })}</div>}
  </section>
}
