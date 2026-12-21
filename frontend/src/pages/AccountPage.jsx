import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Copy, Eye, EyeOff, Globe2, LockKeyhole, Mail, UserRound } from 'lucide-react'
import { Brand, Contours } from '../components/Brand.jsx'
import basecamp from '../assets/login-basecamp.webp'
import welcome from '../assets/signup-welcome.webp'

function Field({ name, label, icon: Icon, autoComplete, error, t }) {
  const [visible, setVisible] = useState(false)
  const input = useRef(null)
  const [status, setStatus] = useState('')
  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 3000)
    return () => clearTimeout(timer)
  }, [status])

  async function copyPassword() {
    const field = input.current
    if (!field.value) return field.focus()
    const value = field.value
    try {
      await navigator.clipboard.writeText(value)
      if (field.type === 'text' && field.value === value) setStatus('copied')
    } catch {
      if (field.type !== 'text' || field.value !== value) return
      field.focus()
      field.select()
      setStatus('manual')
    }
  }
  const password = name === 'password' || name === 'confirm'
  const type = password && !visible ? 'password' : name === 'email' ? 'email' : 'text'
  return (
    <div>
      <label htmlFor={name} className="block text-sm font-bold">{label}</label>
      <div className="account-field flex items-center rounded-xl pl-4">
        <Icon size={19} className="shrink-0 text-slate-500" aria-hidden="true"/>
        <input id={name} name={name} type={type} required autoComplete={autoComplete} minLength={autoComplete === 'new-password' ? 6 : undefined}
          ref={input} onInput={() => setStatus('')}
          aria-invalid={Boolean(error)} aria-describedby={error ? name + '-error' : undefined}
          className="h-[50px] min-w-0 flex-1 bg-transparent px-3 text-base focus-visible:outline-none"/>
        {visible && <button type="button" title={t('Copy password','पासवर्ड कॉपी करें')}
          aria-label={t('Copy password','पासवर्ड कॉपी करें')} onClick={copyPassword}
          className="grid size-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:text-rust">
          {status === 'copied' ? <Check size={18}/> : <Copy size={18}/>}
        </button>}
        {password && <button type="button" aria-label={visible ? t('Hide password','पासवर्ड छिपाएँ') : t('Show password','पासवर्ड दिखाएँ')}
          aria-controls={name} onClick={() => { setStatus(''); setVisible(!visible) }} className="grid size-12 shrink-0 place-items-center rounded-lg text-slate-600 hover:text-rust">
          {visible ? <EyeOff size={19}/> : <Eye size={19}/>}
        </button>}
      </div>
      {password && <p role="status" className={status === 'manual' ? 'mt-1 text-sm' : 'sr-only'}>
        {status === 'copied' && t('Password copied','पासवर्ड कॉपी हो गया')}
        {status === 'manual' && t('Password selected. Use Copy or Ctrl+C.', 'पासवर्ड चुना गया है। Copy या Ctrl+C इस्तेमाल करें।')}
      </p>}
      {error && <p id={name + '-error'} className="mt-1 text-sm font-semibold text-red-800">{error}</p>}
    </div>
  )
}

export default function AccountPage({ signup = false, hi, setHi, t, authenticate }) {
  const {search}=useLocation()
  const intent=new URLSearchParams(search).get('intent')
  const [errors, setErrors] = useState({})
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState(null)
  const failures = {
    offline: t('Cannot reach the account server. Check your connection and try again.', 'अकाउंट सर्वर से संपर्क नहीं हो पाया। कनेक्शन जाँचें और फिर कोशिश करें।'),
    503: t('The account database is temporarily offline. Please try again shortly.', 'अकाउंट डेटाबेस अभी उपलब्ध नहीं है। थोड़ी देर बाद फिर कोशिश करें।'),
    400: t('Check your name, email and password.', 'नाम, ईमेल और पासवर्ड जाँचें।'),
    403: t('Account suspended. Contact support.', 'खाता निलंबित है। सहायता के लिए संपर्क करें।'),
    401: t('Incorrect email or password.', 'ईमेल या पासवर्ड गलत है।'),
    409: t('This email is already registered. Log in instead.', 'यह ईमेल पहले से पंजीकृत है। लॉग इन करें।'),
    429: t('Too many attempts. Please try again later.', 'बहुत अधिक प्रयास हुए। थोड़ी देर बाद फिर कोशिश करें।'),
  }
  const messages = {
    fullName: t('Enter your full name (up to 100 characters).', 'अपना पूरा नाम लिखें।'),
    email: t('Enter a valid email address.', 'सही ईमेल पता लिखें।'),
    password: signup ? t('Use 6 to 128 characters.', '6 से 128 अक्षर लिखें।') : t('Enter a password.', 'पासवर्ड लिखें।'),
    confirm: t('The passwords must match.', 'दोनों पासवर्ड एक जैसे होने चाहिए।'),
  }
  async function submit(event) {
    event.preventDefault()
    if (pending) return
    setFailure(null)
    const form = event.currentTarget
    const fields = form.elements
    const invalid = {}
    if (signup && (!fields.fullName.value.trim() || fields.fullName.value.trim().length > 100)) invalid.fullName = true
    if (!fields.email.validity.valid) invalid.email = true
    const password = fields.password.value
    if (!password.trim() || password.length > 128 || (signup && password.length < 6)) invalid.password = true
    if (signup && (!fields.confirm.value || fields.password.value !== fields.confirm.value)) invalid.confirm = true
    setErrors(invalid)
    const first = Object.keys(invalid)[0]
    if (first) return requestAnimationFrame(()=>fields[first]?.focus())
    const payload = { email: fields.email.value.trim(), password }
    if (signup) payload.fullName = fields.fullName.value.trim()
    setPending(true)
    try {
      await authenticate(signup ? 'signup' : 'login', payload)
    } catch (error) {
      setFailure(error.response?.status || 'offline')
    } finally {
      setPending(false)
    }
  }
  const action = signup ? t('Create account','अकाउंट बनाएँ') : t('Log in','लॉग इन')
  return (
    <div className="grid min-h-svh md:grid-cols-[43%_57%] lg:grid-cols-2">
      <div className="relative isolate flex min-h-40 flex-col justify-between overflow-hidden bg-ink px-[6vw] py-3 text-white sm:min-h-56 md:px-[3vw] lg:px-[4vw] md:py-12">
        <img alt="" src={signup ? welcome : basecamp} width="1086" height="1448" fetchPriority="high"
          className={`absolute inset-0 -z-20 size-full object-cover ${signup ? 'object-[57%_10%] sm:object-[57%_17%] md:object-[57%_31%]' : 'object-[52%_15%] sm:object-[52%_21%] md:object-[52%_35%]'}`}/>
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-ink/85 via-ink/10 to-transparent md:bg-linear-to-t md:from-[#211810] md:via-[#22180f]/15 md:to-[#22180f]/70"/>
        <div className="relative z-10 flex items-center justify-between md:max-lg:[&>a]:text-xl md:max-lg:[&_img]:size-8">
          <Brand/>
          <button type="button" lang={hi ? 'en' : 'hi'} onClick={() => setHi(!hi)}
            className="flex min-h-11 items-center gap-2 rounded-full bg-ink/75 px-2 lg:px-4 text-sm font-bold hover:bg-ink">
            <Globe2 size={17}/>{t('हिन्दी','English')}
          </button>
        </div>
        <div className="hidden md:block"><Contours/></div>
        <p className="relative hidden text-[clamp(1.8rem,4vw,4.8rem)] font-extrabold leading-[1.08] tracking-[-.05em] md:block" style={hi ? {lineHeight:1.35} : undefined}>
          {signup ? t('Relief starts with','राहत की शुरुआत') : t('When disaster hits,','आपदा की घड़ी में,')}<br/>
          {signup ? t('people like you.','आपसे होती है।') : t('we act together.','हम साथ हैं।')}
        </p>
      </div>
      <section className="account-panel mx-auto flex w-[88%] max-w-[430px] flex-col py-5 sm:w-[80%] md:py-9">
        <Link to="/" className="mb-5 inline-flex min-h-11 items-center gap-2 self-start text-sm font-bold text-slate-600 hover:text-rust"><ArrowLeft size={17}/>{t('Back to home','होम पर वापस जाएँ')}</Link>
        <div className="my-auto pb-6">
          <h1 className="title mt-0 max-sm:text-[1.75rem]">{signup ? t('Create your account','अपना अकाउंट बनाएँ') : t('Welcome back','फिर से स्वागत है')}</h1>
          <p className="mt-3 leading-relaxed text-slate-600">{intent==='sos'
            ?t('Continue to the SOS form to share your location and request help.','स्थान साझा करने और मदद माँगने के लिए SOS फ़ॉर्म पर आगे बढ़ें।')
            :intent==='volunteer'?t('Continue to your volunteer application.','स्वयंसेवा का आवेदन भरने के लिए आगे बढ़ें।')
            :signup?t('Request help, check on family or apply to volunteer.','मदद माँगें, परिवार का हाल जानें या स्वयंसेवा के लिए आवेदन करें।'):t('Log in to your RescueSync account.','अपने RescueSync अकाउंट में लॉग इन करें।')}</p>
          {intent==='sos'&&<a className="ui-link mt-1" href="tel:112">{t('Immediate danger in India? Call 112','भारत में तत्काल ख़तरा? 112 मिलाएँ')}</a>}
          <form className="mt-7 space-y-5" method="post" noValidate onSubmit={submit}
            onInput={event => {
              const name = event.target.name
              setFailure(null)
              setErrors(previous => ({ ...previous, [name]: false, ...(name === 'password' && { confirm: false }) }))
            }}>
            {signup && <Field name="fullName" icon={UserRound} label={t('Full name','पूरा नाम')} autoComplete="name" error={errors.fullName && messages.fullName} t={t}/>}
            <Field name="email" icon={Mail} label={t('Email address','ईमेल पता')} autoComplete="email" error={errors.email && messages.email} t={t}/>
            <Field name="password" icon={LockKeyhole} label={t('Password','पासवर्ड')} autoComplete={signup ? 'new-password' : 'current-password'} error={errors.password && messages.password} t={t}/>
            {signup && <Field name="confirm" icon={LockKeyhole} label={t('Confirm password','पासवर्ड दोबारा लिखें')} autoComplete="new-password" error={errors.confirm && messages.confirm} t={t}/>}
            <button type="submit" disabled={pending} className="action primary mt-1 w-full disabled:opacity-60">{pending ? t('Please wait…','कृपया प्रतीक्षा करें…') : action}<ArrowRight size={19}/></button>
            <p role="status" className="text-center text-sm font-semibold text-rust">
              {failure ? failures[failure] || t('Account service unavailable. Please retry.', 'अकाउंट सेवा उपलब्ध नहीं है। फिर कोशिश करें।')
                : signup && t('Use a password with 6 to 128 characters.', '6 से 128 अक्षरों का पासवर्ड चुनें।')}
            </p>
          </form>
          <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm font-medium">
            {signup ? t('Already have an account?', 'पहले से अकाउंट है?') : t('New to RescueSync?', 'RescueSync पर नए हैं?')}{' '}
          <Link to={(signup ? '/login' : '/signup')+search} className="inline-flex min-h-11 items-center font-extrabold text-rust hover:underline">
              {signup ? t('Log in','लॉग इन') : t('Sign up','साइन अप')}
            </Link>
          </p>
        </div>
      </section>
    </div>
  )
}

