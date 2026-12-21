import {RefreshCw, WifiOff} from 'lucide-react'

export function LoadingRows({t,count=2}) {
  return <div role="status" className="loading-rows divide-y divide-slate-100">
    <span className="sr-only">{t('Loading updates…','जानकारी लोड हो रही है…')}</span>
    {Array.from({length:count},(_,i)=><div key={i} aria-hidden="true" className="flex items-center gap-4 py-4">
      <span className="size-11 shrink-0 rounded-2xl bg-slate-100"/>
      <div className="flex-1 space-y-2">
        <div className="h-3 w-2/5 rounded-full bg-slate-200"/>
        <div className="h-2.5 w-4/5 rounded-full bg-slate-100"/>
      </div>
      <span className="hidden h-7 w-20 rounded-full bg-slate-100 sm:block"/>
    </div>)}
  </div>
}

export function EmptyState({icon:Icon,title,children,action}) {
  return <div className="empty-state relative isolate my-3 flex flex-wrap items-center gap-x-5 gap-y-3 overflow-hidden rounded-2xl bg-slate-100 p-5">
    <span aria-hidden="true" className="grid size-12 place-items-center rounded-full bg-white text-rust shadow-sm ring-1 ring-orange-200">
      <Icon size={23}/>
    </span>
    <div className="min-w-0 flex-[1_1_200px]">
      <h3 className="text-base font-extrabold tracking-tight text-ink">{title}</h3>
      <p className="mt-1 max-w-lg text-sm leading-6 text-slate-600">{children}</p>
      {action}
    </div>
  </div>
}

export function RefreshError({t,retry,stale,refreshing}) {
  return <div role="alert" className="my-3 flex flex-wrap items-center gap-x-3 rounded-2xl border border-orange-200 bg-orange-50 px-4 py-2 text-sm font-bold text-red-900">
    <WifiOff size={19}/>
    <span className="flex-[1_1_180px] py-2">{stale?t('Refresh failed. Showing the last update.','रीफ़्रेश नहीं हुआ। पिछली जानकारी दिखाई गई है।'):t('Couldn’t load updates. Check your connection.','जानकारी नहीं मिली। कनेक्शन जाँचें।')}</span>
    <button disabled={refreshing} aria-busy={refreshing} onClick={retry} className="flex min-h-11 items-center gap-2 underline underline-offset-4"><RefreshCw size={15}/>{t('Retry','फिर कोशिश करें')}</button>
  </div>
}

const tones={
  critical:'urgent', suspended:'urgent', rejected:'urgent',
  resolved:'success', approved:'success', safe:'success',
  cancelled:'muted', withdrawn:'muted', revoked:'muted', low:'muted'
}

export function StatusBadge({status,children}) {
  return <span className="ui-chip" data-tone={tones[status]||'active'}>{children}</span>
}
