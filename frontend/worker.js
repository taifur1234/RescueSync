// Vite inserts only files from this build. Never cache API or user responses.
const files=__PUBLIC_FILES__
const version='rescuesync-shell-'+__VERSION__
self.addEventListener('install',event=>{
  event.waitUntil(caches.open(version).then(cache=>cache.addAll(files)))
})
self.addEventListener('activate',event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys()){
      if(key.startsWith('rescuesync-shell-')&&key!==version)await caches.delete(key)
    }
    await self.clients.claim()
  })())
})
self.addEventListener('fetch',event=>{
  const {request}=event
  const url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return
  if(request.mode==='navigate'){
    event.respondWith((async()=>{
      try{
        const response=await fetch(request)
        if(response.status<500)return response
      }catch{}
      if(url.pathname!=='/guides')return Response.redirect(self.location.origin+'/guides')
      return (await caches.open(version)).match('/index.html')
    })())
  }else if(files.includes(url.pathname)){
    event.respondWith(caches.open(version).then(async cache=>await cache.match(url.pathname)||fetch(request)))
  }
})
