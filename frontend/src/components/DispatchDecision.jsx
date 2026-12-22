import {ChevronDown,Route,UserCheck} from 'lucide-react'
import {kmLabel} from './distance.js'
import {skillNames} from './intelligence.js'

const reasons={
  eta:['Longer drive','अधिक यात्रा समय'],skill:['Primary skill missing','मुख्य कौशल नहीं मिला'],
  busy:['Already assigned','पहले से कार्य मिला है'],blocked:['No accessible route','खुला मार्ग नहीं मिला'],
  unknown:['Access unverified','मार्ग की पुष्टि नहीं हुई'],route:['No road estimate','मार्ग अनुमान उपलब्ध नहीं'],
  roadDistance:['Longer road distance','लंबा सड़क मार्ग'],nearer:['Farther away','अधिक दूरी'],
  score:['Lower match score','कम मिलान स्कोर'],tie:['Tie settled by ID','समान मिलान पर आईडी से चयन']
}
const priorities={critical:'अति गंभीर',high:'उच्च',normal:'सामान्य',low:'कम'}

export default function DispatchDecision({decision:d,t}){
  if(!d)return null
  const road=Number.isFinite(d.seconds)
  const eta=s=>Math.max(1,Math.round(s/60))+t(' min',' मिनट')
  const next=d.alternatives[0]
  const lead=next?.reason==='eta'?Math.round(next.seconds-d.seconds):0
  const reason=lead>0
    ?t(`Estimated to arrive ${lead} seconds before ${next.name}.`,`${next.name} से लगभग ${lead} सेकंड पहले पहुँचने का अनुमान।`)
    :next?.reason==='skill'?t('The primary skill match took priority over travel time.','यात्रा समय से पहले मुख्य कौशल को प्राथमिकता मिली।')
    :next?.reason==='route'?t('A known driving route ranked ahead of a distance estimate.','सीधी दूरी के अनुमान से पहले उपलब्ध सड़क मार्ग को प्राथमिकता मिली।')
    :d.rerouted?t('The assignment changed after a road closure.','सड़क बंद होने पर आवंटन बदला।')
    :d.redirected?t('A pending offer was redirected to this critical call.','इस गंभीर घटना के लिए पिछला प्रस्ताव बदला गया।')
    :!road?t('Using straight-line distance. Confirm road access before travel.','सीधी दूरी का उपयोग हुआ। निकलने से पहले सड़क मार्ग जाँचें।')
    :next?.reason==='unknown'||next?.reason==='blocked'?t('A route was found for this volunteer. Another route could not be confirmed.','इस स्वयंसेवक का मार्ग मिला। दूसरे मार्ग की पुष्टि नहीं हुई।')
    :!next?t('Only one volunteer remained after dispatch checks.','जाँच के बाद केवल एक स्वयंसेवक उपलब्ध था।')
    :t('Highest-ranked available match after access and skill checks.','मार्ग और कौशल जाँच के बाद सबसे उपयुक्त उपलब्ध स्वयंसेवक।')
  return <section className="dispatch-decision overflow-hidden rounded-2xl border border-orange-200 bg-white text-sm text-ink wrap-anywhere">
    <div className="bg-paper p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-rust">
        <span className="flex items-center gap-2"><UserCheck size={17}/>{d.at?t('Automatic dispatch','स्वचालित आवंटन'):t('Suggested volunteer','सुझाया गया स्वयंसेवक')}</span>
        <span className="capitalize">{t(d.priority,priorities[d.priority])}</span>
      </div>
      <strong className="mt-2 block text-lg">{d.name}</strong>
      <p className="mt-1 leading-5">{reason}</p>
      {d.at&&<p className="mt-2 text-xs text-slate-600">{t('At assignment','आवंटन के समय')} · {new Date(d.at).toLocaleString(t('en-IN','hi-IN'),{dateStyle:'medium',timeStyle:'short'})}</p>}
    </div>
    <dl className="grid grid-cols-2 gap-3 p-4">
      {[[t('Travel time','यात्रा समय'),road?eta(d.seconds):t('Unknown','अज्ञात')],
        [road?t('By road','सड़क से'):t('Straight line','सीधी दूरी'),road?kmLabel(d.metres/1000):Number.isFinite(d.km)?kmLabel(d.km):'—'],
        [t('Road access','सड़क मार्ग'),!road?t('Verify manually','खुद जाँचें'):d.detour?t('Detour','वैकल्पिक मार्ग'):t('Route found','मार्ग मिला')],
        [t('Availability','उपलब्धता'),d.redirected?t('Reassigned','पुनः आवंटित'):t('Available','उपलब्ध')]].map(([label,value])=>
        <div key={label}><dt className="text-xs text-slate-600">{label}</dt><dd className="mt-1 font-bold tabular-nums">{value}</dd></div>)}
    </dl>
    <p className="px-4 pb-3 font-semibold">{skillNames[d.primary]?t(...skillNames[d.primary])+' · '+(d.matched?t('Skill matched','कौशल मिला'):t('Verify skill','कौशल जाँचें')):t('No primary skill specified','मुख्य कौशल निर्दिष्ट नहीं है')}</p>
    <details className="group border-t border-slate-200">
      <summary className="flex min-h-12 items-center gap-2 px-4 font-bold text-rust"><Route size={17}/>{t('Why this volunteer?','यही स्वयंसेवक क्यों?')}<ChevronDown size={16} className="ml-auto group-open:rotate-180"/></summary>
      <div className="px-4 pb-4 text-xs leading-5">
        <p className="text-slate-600">{t('Dispatch prioritizes urgent calls. Free teams come first, then known routes, primary skills and travel time. Ties use distance, match score and ID.','गंभीर घटनाएँ पहले आती हैं। खाली दल, ज्ञात मार्ग, मुख्य कौशल और यात्रा समय क्रम से देखे जाते हैं। बराबरी पर दूरी, मिलान स्कोर और आईडी देखी जाती है।')}</p>
        {d.alternatives.length>0?<ul className="mt-3 divide-y divide-slate-100">{d.alternatives.map((a,i)=>
          <li key={i} className="flex flex-wrap justify-between gap-x-2 py-2"><b>{a.name}</b>
            <span>{a.seconds!=null&&eta(a.seconds)+' · '}{t(...reasons[a.reason])}</span></li>)}</ul>:
          <p className="mt-2">{t('No other candidates to compare.','तुलना के लिए अन्य उम्मीदवार नहीं हैं।')}</p>}
      </div>
    </details>
  </section>
}
