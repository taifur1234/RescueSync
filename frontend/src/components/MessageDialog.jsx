import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Copy, Share2, X } from 'lucide-react'

export default function MessageDialog({ role, roles, close, t }) {
  const dialog = useRef(null)
  const [message, setMessage] = useState('')
  const [feedback, setFeedback] = useState('')
  const volunteering = Boolean(role)
  const title = volunteering ? t('Offer your help', 'मदद की पेशकश') : t('Report a need', 'ज़रूरत बताएँ')

  useEffect(() => {
    const element = dialog.current
    element.showModal()
    return () => element.close()
  }, [])

  function prepare(event) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setMessage([
      volunteering ? t('Volunteer offer', 'मदद की पेशकश') : t('Relief request', 'राहत अनुरोध'),
      t('Area: ', 'इलाका: ') + data.get('area').trim(),
      (volunteering ? t('Role: ', 'भूमिका: ') : t('Need: ', 'ज़रूरत: ')) + data.get('category'),
      data.get('details').trim(),
    ].filter(Boolean).join('\n'))
    setFeedback('')
  }

  async function send(copy) {
    try {
      if (copy) await navigator.clipboard.writeText(message)
      else await navigator.share({ title, text: message })
      setFeedback(copy ? t('Copied. Paste it into a message to your coordinator.', 'कॉपी हो गया। इसे अपनी टीम के संदेश में पेस्ट करें।') : t('Share menu closed.', 'शेयर मेन्यू बंद हुआ।'))
    } catch (error) {
      if (error.name !== 'AbortError') setFeedback(t('Select the message above and copy it manually.', 'ऊपर का संदेश चुनें और कॉपी करें।'))
    }
  }

  return (
    <dialog ref={dialog} onCancel={close} aria-labelledby="dialog-title"
      className="m-auto max-h-[92dvh] w-[min(92%,480px)] rounded-2xl bg-white p-6 text-ink backdrop:bg-slate-950/70 sm:p-8">
      <div className="flex items-center justify-between">
        <h2 id="dialog-title" className="text-2xl font-extrabold">{message ? t('Your draft', 'आपका ड्राफ़्ट') : title}</h2>
        <button onClick={close} className="grid size-11 place-items-center rounded-full hover:bg-paper" aria-label={t('Close', 'बंद करें')}><X /></button>
      </div>
      <p className="my-4 text-sm leading-6 text-slate-600">{t('Share this message with a trusted local relief coordinator. RescueSync does not send it or dispatch responders.', 'यह संदेश अपनी स्थानीय राहत टीम को खुद भेजें। RescueSync संदेश या बचाव दल नहीं भेजता है।')}</p>
      <form hidden={!!message} onSubmit={prepare} className="space-y-4 text-sm font-bold">
        <label className="block">{t('City or area', 'शहर या इलाका')}
          <input className="field" name="area" required pattern=".*\S.*" maxLength={100} placeholder={t('City or neighbourhood', 'शहर या मोहल्ला')} />
        </label>
        <label className="block">{volunteering ? t('Volunteer role', 'भूमिका') : t('What is needed?', 'क्या चाहिए?')}
          <select name="category" className="field" defaultValue={role || t('Food and water', 'भोजन और पानी')}>
            {(volunteering ? roles : [t('Food and water', 'भोजन और पानी'), t('Shelter', 'आश्रय'), t('Supplies', 'सामग्री'), t('Transport', 'परिवहन'), t('Other', 'अन्य')]).map(item => <option key={item}>{item}</option>)}
          </select>
        </label>
        <label className="block">{volunteering ? t('Availability and skills', 'समय और हुनर') : t('Details', 'विवरण')} {t('(optional)', '(वैकल्पिक)')}
          <textarea className="field" name="details" maxLength={500} rows={3} placeholder={t('Leave out sensitive personal details.', 'निजी जानकारी न लिखें।')} />
        </label>
        <button className="action primary w-full">{t('Preview message', 'पूर्वावलोकन')} <ArrowRight size={18} /></button>
      </form>
      {message && <>
        <textarea aria-label={t('Message draft', 'संदेश का ड्राफ़्ट')} readOnly value={message} rows={6} className="field" onFocus={event => event.target.select()} />
        <div className="mt-5 flex flex-wrap gap-2">
          <button className="action primary" onClick={() => send(true)}>{feedback.startsWith(t('Copied', 'कॉपी हो')) ? <Check size={17}/> : <Copy size={17}/>} {t('Copy', 'कॉपी करें')}</button>
          {navigator.share && <button className="action bg-paper" onClick={() => send(false)}><Share2 size={17}/> {t('Share', 'साझा करें')}</button>}
          <button className="action underline" onClick={() => setMessage('')}>{t('Edit', 'बदलाव करें')}</button>
        </div>
        <p role="status" className="mt-3 text-sm">{feedback}</p>
      </>}
    </dialog>
  )
}


