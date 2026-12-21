let prompt=null
export let ready=false
const update=()=>window.dispatchEvent(new Event('rescue-install'))
window.addEventListener('beforeinstallprompt',event=>{
  event.preventDefault()
  prompt=event
  update()
})
window.addEventListener('appinstalled',()=>{prompt=null;update()})
export const available=()=>!!prompt
export async function install(){
  if(!prompt)return
  const event=prompt
  prompt=null
  update()
  await event.prompt()
}
if(import.meta.env.PROD&&'serviceWorker' in navigator){
  navigator.serviceWorker.register('/sw.js').then(()=>navigator.serviceWorker.ready)
    .then(()=>{ready=true;update()}).catch(()=>update())
}
