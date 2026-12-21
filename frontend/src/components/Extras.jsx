import {useEffect,useState} from 'react'
import {Camera,ImagePlus,KeyRound,Mail,Star,Trash2} from 'lucide-react'
import {EmptyState,LoadingRows} from './DashboardFeedback.jsx'
import {api} from './useAccount.js'
import {useLiveRefresh} from './liveEvents.jsx'

const panel='ui-panel'
const action='ui-button ui-primary'
const link='ui-link'

export function FileField({label,t,onChange,required=false}){
  const [preview,setPreview]=useState('')
  const [error,setError]=useState(false)
  return <div className="min-w-0">
    <label className="block cursor-pointer rounded-2xl border border-dashed border-rust/60 bg-paper/40 p-4 text-sm font-bold focus-within:ring-2 focus-within:ring-rust">
      <span className="flex items-center gap-2 text-rust"><ImagePlus className="shrink-0" size={18}/>{label}</span>
      <span className="mt-1 block text-xs font-medium">JPG, PNG, WebP · 5 MB max</span>
      <input className="sr-only" type="file" required={required} accept="image/jpeg,image/png,image/webp" onChange={e=>{
        const field=e.target,file=field.files[0]
        setError(false);setPreview('');onChange(null)
        if(!file)return
        if(file.size>5242880||!['image/jpeg','image/png','image/webp'].includes(file.type)){
          field.value='';setError(true);return
        }
        const reader=new FileReader()
        onChange('loading')
        reader.onload=()=>{if(field.files[0]===file){setPreview(reader.result);onChange(reader.result)}}
        reader.onerror=()=>{setError(true);onChange(null);field.value=''}
        reader.readAsDataURL(file)
      }}/>
      {preview&&<img src={preview} alt={label} className="mt-3 max-h-36 rounded-lg object-contain"/>}
    </label>
    {error&&<p role="alert" className="text-red-800">{t('Choose a supported image up to 5 MB.','5 MB तक की सही तस्वीर चुनें।')}</p>}
  </div>
}

export function Media({path,t,avatar=false,onReady}){
  const [url,setUrl]=useState('')
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    let src
    const controller=new AbortController()
    setFailed(false);setUrl('')
    api.get('/auth/media/'+path,{responseType:'blob',signal:controller.signal}).then(({data})=>{
      if(!controller.signal.aborted&&data?.size && data.type.startsWith('image/')){src=URL.createObjectURL(data);setUrl(src);onReady?.()}
    }).catch(()=>{if(!controller.signal.aborted)setFailed(true)})
    return ()=>{controller.abort();if(src)URL.revokeObjectURL(src)}
  },[path])
  if(avatar)return url?<img className="size-24 shrink-0 rounded-full object-cover ring-4 ring-paper" alt={t('Profile photo','प्रोफ़ाइल फ़ोटो')} src={url}/>:<Camera className="size-20 shrink-0 rounded-full bg-paper p-5 text-rust"/>
  if(!url)return <p>{failed?t('Image unavailable','तस्वीर उपलब्ध नहीं'):t('Loading…','लोड हो रहा है…')}</p>
  return <a href={url} target="_blank" rel="noreferrer" className="block text-rust underline"><img src={url} alt={t('Attachment','संलग्न तस्वीर')} className="my-3 max-h-48 rounded-xl object-contain"/>{t('View full image','पूरी तस्वीर देखें')}</a>
}

export function AccountTools({user,t}){
  const [image,setImage]=useState(null)
  const [version,refresh]=useState(0)
  const [busy,setBusy]=useState(false)
  const [hasPhoto,setHasPhoto]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  async function save(value){
    setBusy(true);setNotice('')
    try {
      await api.post('/auth/avatar/'+user.id,{image:value})
      setHasPhoto(!!value);setImage(null);refresh(n=>n+1)
      setNotice(t('Profile photo updated','फ़ोटो अपडेट हुई'))
    }catch{setNotice(t('Image could not be saved. Try a smaller image.','तस्वीर सहेजी नहीं गई। छोटी फ़ोटो चुनें।'))}
    finally{setBusy(false)}
  }
  async function change(e){
    e.preventDefault()
    const {current,password,confirm}=Object.fromEntries(new FormData(e.currentTarget))
    if(password!==confirm)return setError(t('Passwords do not match.','पासवर्ड मेल नहीं खाते।'))
    if(current===password)return setError(t('Choose a different new password.','नया पासवर्ड अलग रखें।'))
    setBusy(true);setError('')
    try{
      await api.post('/auth/password/'+user.id,{current,password})
      window.location.replace('/login')
    }catch(err){
      setError(err.response?.status===403?t('Current password is incorrect.','वर्तमान पासवर्ड गलत है।'):t('Change failed. Check your entries and try again.','विवरण जाँचकर फिर कोशिश करें।'))
      setBusy(false)
    }
  }
  return <section className="mx-auto mb-5 max-w-4xl space-y-4">
    <div className={panel}>
      <div className="flex flex-wrap items-center gap-5">
        <Media path={'avatar/'+user.id+'?v='+version} t={t} avatar onReady={()=>setHasPhoto(true)}/>
        <div className="min-w-0 flex-1 basis-52"><FileField key={version} label={t('Choose profile photo','प्रोफ़ाइल फ़ोटो चुनें')} t={t} onChange={setImage}/></div>
        <div className="flex flex-wrap items-center gap-4">
          {image&&<button disabled={busy||image==='loading'} onClick={()=>save(image)} className={action}>{t('Save photo','फ़ोटो सहेजें')}</button>}
          {hasPhoto&&<button disabled={busy} className={link} onClick={()=>save(null)}><Trash2 size={17}/>{t('Remove photo','फ़ोटो हटाएँ')}</button>}
        </div>
      </div>
      <p role="status" className="mt-2 text-sm text-rust">{notice}</p>
    </div>
    <details className={panel}>
      <summary className="flex min-h-11 list-none items-center gap-3 font-extrabold"><KeyRound className="text-rust"/>{t('Change password','पासवर्ड बदलें')}<span className="ml-auto text-rust">+</span></summary>
      <form onSubmit={change} className="mt-4 grid gap-4 text-sm font-bold">
        {['current','password','confirm'].map((name,i)=><label key={name}>{[t('Current password','वर्तमान पासवर्ड'),t('New password (6+ characters)','नया पासवर्ड (कम से कम 6 अक्षर)'),t('Confirm new password','नया पासवर्ड दोहराएँ')][i]}
          <input className="field" required type="password" name={name} autoComplete={i?'new-password':'current-password'} minLength={i?6:1} maxLength={128}/></label>)}
        {error&&<p role="alert" className="text-red-800">{error}</p>}
        <button className={action} disabled={busy}>{t('Update password and sign out','पासवर्ड बदलें और लॉग आउट करें')}</button>
      </form>
    </details>
  </section>
}

export function Completion({row,user,t,refresh}){
  const [rating,setRating]=useState(0)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState(false)
  async function submit(action,payload){
    setBusy(true);setError(false)
    try{await api.post('/auth/requests/'+user.id+'/'+row._id+'/'+action,payload)}
    catch{setError(true)}
    finally{setBusy(false);refresh()}
  }
  if(row.feedback?.rating)return <p className="font-bold text-rust">{t('Your rating','आपकी रेटिंग')} · {row.feedback.rating}/5</p>
  if(row.status!=='awaiting'&&!row.canRate)return null
  return <div className="mt-4 rounded-2xl bg-paper p-4 text-sm">
    {row.status==='awaiting'?<>
      <b>{t('Have you received the help you needed?','क्या आपको ज़रूरी मदद मिल गई?')}</b>
      <div className="mt-3 flex flex-wrap gap-3">
        <button disabled={busy} className={action} onClick={()=>submit('confirm',{confirmed:true})}>{t('Confirm rescue','बचाव की पुष्टि करें')}</button>
        <button disabled={busy} className={link} onClick={()=>submit('confirm',{confirmed:false})}>{t('Still need help','अभी मदद चाहिए')}</button>
      </div>
    </>:<form onSubmit={e=>{e.preventDefault();submit('feedback',{rating,comment:e.currentTarget.elements.comment.value})}}>
      <b>{t('Rate your volunteer','स्वयंसेवक को रेट करें')}</b>
      <div className="flex">{[1,2,3,4,5].map(n=><button type="button" key={n} aria-label={n+'/5'} aria-pressed={rating===n} onClick={()=>setRating(n)} className="rating-star grid min-h-11 w-11 place-items-center text-rust"><Star fill={n<=rating?'currentColor':'none'}/></button>)}</div>
      <label>{t('Feedback (optional)','सुझाव (वैकल्पिक)')}<textarea className="field mb-3" name="comment" maxLength={500}/></label>
      <button disabled={busy||!rating} className={action}>{t('Send feedback','सुझाव भेजें')}</button>
    </form>}
    {error&&<p role="alert">{t('Update failed. Check the latest status.','बदलाव नहीं हुआ। स्थिति देखें।')}</p>}
  </div>
}

export function Contacts({t}){
  const [items,setItems]=useState(null)
  const [error,setError]=useState(false)
  const [version,bump]=useState(0)
  const refresh=()=>bump(v=>v+1)
  useLiveRefresh(['contacts'],refresh)
  useEffect(()=>{
    const ctl=new AbortController()
    api.get('/auth/admin/contacts',{signal:ctl.signal}).then(({data})=>{
      if(!Array.isArray(data?.items))throw Error('Invalid inbox response')
      setItems(data.items)
      setError(false)
    }).catch(()=>{if(!ctl.signal.aborted)setError(true)})
    return ()=>ctl.abort()
  },[version])
  async function toggle(m){
    try{await api.post('/auth/admin/contacts/'+m._id,{closed:!m.closed});refresh()}
    catch{setError(true)}
  }
  return <section className={panel+' mt-5 wrap-anywhere'}>
    <h2 className="flex items-center gap-3 ui-page-title"><Mail className="text-rust"/>{t('Contact inbox','संपर्क संदेश')}{items&&' · '+items.filter(m=>!m.closed).length}</h2>
    {error?<button onClick={refresh} className={link}>{t('Retry','फिर कोशिश करें')}</button>:!items?<LoadingRows t={t}/>:!items.length&&
      <EmptyState icon={Mail} title={t('No messages yet','अभी कोई संदेश नहीं')}>{t('Questions and feedback from the contact form will appear here.','संपर्क फ़ॉर्म से भेजे गए सवाल और सुझाव यहाँ दिखेंगे।')}</EmptyState>}
    {items?.map(m=><article key={m._id} className="mt-5 border-t border-slate-200 pt-5">
      <b>{m.name} · {[t('General enquiry','सामान्य सवाल'),t('Volunteering','स्वयंसेवा'),t('Partnerships','साझेदारी'),t('Website feedback','सुझाव')][m.topic]}</b>
      <p className="text-sm text-slate-600">{new Date(m.createdAt).toLocaleString()}</p>
      <p className="my-3 whitespace-pre-wrap">{m.message}</p>
      <div className="flex flex-wrap items-center justify-between gap-2"><a className={link} href={'mailto:'+encodeURIComponent(m.email).replace('%40','@')}>{m.email}</a>
      <button className={action} onClick={()=>toggle(m)}>{m.closed?t('Reopen','फिर खोलें'):t('Mark handled','निपटाया गया')}</button></div>
    </article>)}
  </section>
}

