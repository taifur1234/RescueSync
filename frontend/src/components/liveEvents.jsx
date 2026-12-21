import {useRef,useEffect} from 'react'
import {MessageCircle} from 'lucide-react'
export function useLiveRefresh(types,callback) {
  const handler=useRef()
  handler.current=event=>{
    if (event.detail==='sync'||types.includes(event.detail)) callback()
  }
  useEffect(()=>{
    const receive=e=>handler.current(e)
    window.addEventListener('rescuesync:refresh',receive)
    return ()=>window.removeEventListener('rescuesync:refresh',receive)
  },[])
}

export function ChatButton({id,assignment,t}) {
  return <button className="ui-button ui-primary my-2"
    onClick={()=>window.dispatchEvent(new CustomEvent('rescuesync:chat',{detail:{id,assignment}}))}>
    <MessageCircle size={18}/>{t('Open chat','चैट खोलें')}
  </button>
}


