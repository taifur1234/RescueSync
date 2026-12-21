import {heatLayer} from './HeatLayer.js'
import { useEffect, useRef, useState } from 'react'
import { Scan, Minus, Plus, Expand, X, Navigation, Route } from 'lucide-react'
import {useRoad} from './useRoad.js'
import { distance, kmLabel, located } from './distance.js'
import 'leaflet/dist/leaflet.css'

const tileUrl=import.meta.env.VITE_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const coords=p=>[p.latitude,p.longitude]

// Expire markers even if the next polling request stalls.
export function useExpiry(points) {
  const [revision,redraw]=useState(0)
  const expires=points.reduce((soonest,p)=>p?.expiresAt>Date.now()?Math.min(soonest,p.expiresAt):soonest,Infinity)
  useEffect(()=>{
    if (!Number.isFinite(expires)) return
    const timer=setTimeout(()=>redraw(n=>n+1),Math.max(0,expires-Date.now()+10))
    return ()=>clearTimeout(timer)
  },[expires,revision])
}

export default function RescueMap({t,points=[],pick,onSelect,large=false,heat=false,weather=false,fitZoom,road,expanded=false,closures,original}) {
  const box=useRef(null)
  const instance=useRef(null)
  const [loaded,setLoaded]=useState(false)
  const [failed,setFailed]=useState(false)
  const handlers=useRef({})
  handlers.current={pick,onSelect}
  const payload=JSON.stringify(points.filter(located).map(p=>({
    latitude:p.latitude,longitude:p.longitude,label:p.label,chosen:p.chosen,shelter:p.shelter,here:p.here,volunteer:p.volunteer,id:p.id,accuracy:p.accuracy,
  })))
  useEffect(()=>{
    let disposed=false
    const target=box.current
    const observer=new IntersectionObserver(async ([entry])=>{
      if (!entry.isIntersecting) return
      observer.disconnect()
      try {
        const L=await import('leaflet')
        if (disposed) return
        const map=L.map(target,{zoomControl:false,scrollWheelZoom:false,attributionControl:true})
        map.attributionControl.setPrefix(false)
        const layer=L.layerGroup().addTo(map)
        const tiles=L.tileLayer(tileUrl,{
          maxZoom:19,attribution:'<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
        })
        tiles.on('tileerror',()=>setFailed(true)).on('tileload',()=>setFailed(false)).addTo(map)
        map.on('click',({latlng})=>handlers.current.pick?.({latitude:latlng.lat,longitude:latlng.wrap().lng}))
        const size=new ResizeObserver(()=>map.invalidateSize({pan:false}))
        size.observe(target)
        instance.current={map,L,layer,size}
        setLoaded(true)
      } catch { if(!disposed)setFailed(true) }
    })
    observer.observe(target)
    return ()=>{
      disposed=true
      observer.disconnect()
      instance.current?.size.disconnect()
      instance.current?.map.remove()
      instance.current=null
    }
  },[])
  useEffect(()=>{
    if (!loaded || !instance.current) return
    const state=instance.current
    const {L,map,layer}=state
    const list=JSON.parse(payload)
    const path=road?.path||[]
    state.fit=()=>list.length ? map.fitBounds([...list.map(coords),...path,...(original?.path||[]),...(large&&closures||[]).map(coords)],{padding:[42,42],maxZoom:fitZoom??(weather?8:15),animate:false}):map.setView([22.6,79],4)
    const keys=large&&closures?payload+JSON.stringify(closures)+road?.metres:list.map(p=>p.id||p.label).sort().join('|')
    if (state.keys!==keys || state.road!==!!road || (!large && list.some(p=>!map.getBounds().contains(coords(p))))) state.fit()
    state.road=!!road
    state.keys=keys
    layer.clearLayers()
    if(heat)return heatLayer(map,list)
    const old=state.positions||new Map()
    state.positions=new Map()
    const moving=[]
    for (const point of list) {
      const symbol=document.createElement('span')
      symbol.className='rescue-pin'+(point.chosen?' rescue-pin-chosen':'')+(point.volunteer?' rescue-pin-volunteer':'')
      symbol.textContent=point.here?'●':weather?'◎':point.shelter?'⌂':point.volunteer?'✓':'+'
      const marker=L.marker(coords(point),{
        icon:L.divIcon({html:symbol,className:'rescue-marker',iconSize:[44,44],iconAnchor:[22,22]}),
        title:point.label,zIndexOffset:point.chosen?1000:point.volunteer?-100:0, keyboard:true,
      }).addTo(layer)
      const key=point.id||point.label
      const previous=old.get(key)
      state.positions.set(key,point)
      if(previous && distance(previous,point)<2 && distance(previous,point)>0 && !matchMedia('(prefers-reduced-motion: reduce)').matches){
        moving.push({marker,previous,point})
      }
      marker.getElement().setAttribute('aria-label',point.label)
      const text=document.createElement('strong')
      text.textContent=point.label
      marker.bindPopup(text,{offset:[0,-30]})
      marker.on('click',()=>handlers.current.onSelect?.(point))
      if (point.accuracy && !large) L.circle(coords(point),{radius:point.accuracy,color:'#106659',weight:1,interactive:false}).addTo(layer)
    }
    if(original && original!==road){
      L.polyline(original.path,{color:'#4b5563',weight:5,dashArray:'6 7',interactive:false}).addTo(layer)
    }
    closures?.forEach((zone,i)=>{
      L.circle(coords(zone),{radius:zone.radius,color:'#b91c1c',weight:3,fillOpacity:.24,interactive:false}).addTo(layer)
      L.tooltip({permanent:true,direction:'center',className:'!bg-red-800 !text-white !font-bold !rounded-lg !border-white'})
        .setLatLng(coords(zone)).setContent('× '+(i+1)).addTo(layer)
    })
    if(path.length){
      L.polyline(path,{color:'white',weight:9,interactive:false}).addTo(layer)
      L.polyline(path,{color:closures?.length?'#00665b':'#a13c0a',weight:5,interactive:false}).addTo(layer)
    }else if (!large && !closures?.length && list.length===2) L.polyline(list.map(coords),{color:'#863607',weight:3,dashArray:'5 8',interactive:false}).addTo(layer)
    if(!moving.length)return
    const start=performance.now()
    let frame
    function move(){
      const f=Math.min(1,(performance.now()-start)/550)
      for(const {marker,previous,point} of moving)marker.setLatLng(coords(previous).map((n,i)=>n+(coords(point)[i]-n)*f))
      if(f<1)frame=requestAnimationFrame(move)
    }
    move()
    return ()=>cancelAnimationFrame(frame)
  },[loaded,payload,large,heat,weather,fitZoom,road,original,closures])
  return <div className="relative isolate my-3 overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 text-ink">
    <div role="region" aria-label={t('Interactive rescue map','बचाव मानचित्र')} ref={box} className={expanded?'h-[65dvh]':large?'h-80 sm:h-96':'h-60'}/>
    <div className="absolute top-3 right-3 z-[1000] grid divide-y divide-slate-200 rounded-xl bg-white shadow-md">
      {[[Plus,t('Zoom in','बड़ा करें'),()=>instance.current?.map.zoomIn()],[Minus,t('Zoom out','छोटा करें'),()=>instance.current?.map.zoomOut()],[Scan,t('Fit markers','सभी स्थान देखें'),()=>instance.current?.fit?.()]].map(([Icon,label,click])=>
        <button key={label} type="button" aria-label={label} onClick={click} className="grid size-11 place-items-center hover:text-rust"><Icon size={18}/></button>)}
    </div>
    {failed && <p role="status" className="absolute bottom-6 left-2 z-[1000] rounded-lg bg-white p-2 text-sm">{t('Map unavailable. Check your connection.','मानचित्र उपलब्ध नहीं। कनेक्शन जाँचें।')}</p>}
  </div>
}

export function CaseMap({t,row,point}){
  useExpiry([point,row?.requesterPoint])
  const live=located(row?.requesterPoint)
  const target=live?row.requesterPoint:row
  const pair=located(target)&&located(point)
  const closures=row?.closures
  const {enabled,toggle,road,error,updating}=useRoad(point,target,closures)
  const dialog=useRef(null)
  const [expanded,setExpanded]=useState(false)
  const markers=[]
  if(located(target))markers.push({latitude:target.latitude,longitude:target.longitude,
    label:live?t('Requester GPS','अनुरोधकर्ता GPS'):t('SOS pin','SOS स्थान')})
  if(located(point))markers.push({...point,volunteer:true,label:point.demo?point.area:t('Volunteer','स्वयंसेवक')})
  if(!markers.length)return null
  const km=distance(target,point)
  const nearby=pair&&!point.demo&&km<=0.5&&['accepted','enRoute'].includes(row?.status)
  const summary=<div className="flex flex-wrap items-center justify-between gap-2 text-sm">
    <div className="flex flex-wrap items-center gap-2">
      {pair&&<strong className="text-lg tabular-nums">{kmLabel(road?.km??km)}</strong>}
      {pair&&<span className="font-semibold text-paper">{road?t('by road','सड़क मार्ग'):t('straight line','सीधी दूरी')}</span>}
      {!pair&&<strong>{t('Location','स्थान')}</strong>}
      {nearby&&<span className="rounded-full bg-emerald-100 px-2 py-1 text-xs font-bold text-emerald-950">{t('Nearby','नज़दीक')}</span>}
    </div>
    {road&&<strong className="text-orange-200">{t('ETA','समय')} ~{road.minutes} {t('min','मिनट')}</strong>}
  </div>
  const steps=!!road?.steps.length&&<details className="border-t border-slate-200 text-sm">
    <summary className="cursor-pointer py-3 font-bold">{t('Driving directions','रास्ते के निर्देश')} · OSRM</summary>
    <ol className="max-h-56 overflow-auto">{road.steps.map((s,i)=><li key={i} className="flex items-center gap-2 border-t border-slate-100 py-2">
      <Navigation size={15} className="shrink-0 text-rust"/><span className="flex-1 capitalize">{s.maneuver.type} {s.maneuver.modifier} {s.name}</span>
      <strong>{kmLabel(s.distance/1000)}</strong></li>)}</ol>
  </details>
  return <div className="mt-4 min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white text-ink">
    <div className="bg-ink px-4 py-3 text-white">{summary}</div>
    <div className="px-3">
      <RescueMap t={t} points={markers} road={road} closures={closures}/>
      {!!closures?.length&&<p className="mb-2 text-sm font-bold text-rust">{t('Dispatch closures active. Check the route before travel.','सड़क बंदी सक्रिय है। निकलने से पहले रास्ता जाँचें।')}</p>}
      <div className="space-y-1 text-xs font-bold leading-5">
        {markers.map(m=><p key={m.label} className={m.volunteer?'text-emerald-800':'text-rust'}>
          {m.volunteer?'✓ ':'+ '}{m.label}{m.demo?' · Demo':''}
          {((m.volunteer?point:live?target:null)?.at)&&<span className="font-medium text-slate-600"> · ±{Math.round((m.volunteer?point:target).accuracy)} m · {new Date((m.volunteer?point:target).at).toLocaleTimeString()}</span>}
        </p>)}
        {row?.responder&&!located(point)&&row.status!=='submitted'&&<p>{t('Waiting for fresh volunteer GPS','स्वयंसेवक के GPS का इंतज़ार')}</p>}
      </div>
      <div className="flex flex-wrap justify-between gap-1 text-sm font-bold text-rust">
        {pair&&<button type="button" className="flex min-h-11 items-center gap-2" aria-pressed={enabled} onClick={toggle}><Route size={17}/>{enabled?t('Stop route','मार्ग बंद करें'):t('Road route & ETA','मार्ग और समय')}</button>}
        <button type="button" className="flex min-h-11 items-center gap-2" onClick={()=>{setExpanded(true);dialog.current.showModal()}}><Expand size={16}/>{t('Full screen','पूरा मानचित्र')}</button>
      </div>
      {pair&&<p className="pb-3 text-xs leading-5 text-slate-600" role="status">{updating?t('Updating route…','मार्ग अपडेट हो रहा है…'):error?t('No route verified. Check road access with the coordinator.','मार्ग की पुष्टि नहीं हुई। समन्वयक से रास्ता जाँचें।'):enabled?t('OSRM estimate · No traffic data','OSRM अनुमान · ट्रैफ़िक शामिल नहीं'):t('Road routing shares both pins with OSRM.','मार्ग के लिए दोनों स्थान OSRM से साझा होंगे।')}</p>}
      {steps}
    </div>
    <dialog ref={dialog} aria-label={t('Route map','मार्ग मानचित्र')} onClose={()=>setExpanded(false)} className="m-0 h-dvh max-h-none w-screen max-w-none bg-canvas p-4 text-ink">
      <div className="flex items-center justify-between gap-2 rounded-xl bg-ink px-4 text-white"><div className="flex-1">{summary}</div>
        <button className="grid size-12 place-items-center" aria-label={t('Close map','मानचित्र बंद करें')} onClick={()=>dialog.current.close()}><X/></button>
      </div>
      {expanded&&<RescueMap t={t} points={markers} road={road} closures={closures} expanded/>}
      {steps}
    </dialog>
  </div>
}





