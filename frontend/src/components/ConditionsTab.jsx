import {lazy,Suspense} from 'react'

const Conditions=lazy(()=>import('./Conditions.jsx'))
export default function ConditionsTab({t}){
  return <Suspense fallback={<p role="status">{t('Loading weather…','मौसम लोड हो रहा है…')}</p>}>
    <Conditions t={t}/>
  </Suspense>
}
