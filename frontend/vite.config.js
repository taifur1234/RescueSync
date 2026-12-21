import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'

function offlineShell(){
  return {name:'rescuesync-offline',apply:'build',writeBundle({dir},bundle){
    // Only the app shell and the guides route are usable without an API session.
    const assets=new Set(['index.html','manifest.webmanifest','rescue-192.png','rescue-512.png','rescue-maskable.png'])
    function include(file){
      if(assets.has(file))return
      assets.add(file)
      const chunk=bundle[file]
      if(chunk?.type==='chunk')chunk.imports.forEach(include)
    }
    const guides=Object.values(bundle).find(item=>item.type==='chunk'&&item.name==='Guides')
    if(!guides)throw Error('Missing offline safety guides bundle')
    include(guides.fileName)
    for(const [file,output] of Object.entries(bundle)){
      if(output.isEntry||/\.(css|svg|woff2)$/.test(file))include(file)
    }
    const files=[...assets]
    const worker=readFileSync(new URL('./worker.js',import.meta.url),'utf8')
    const digest=createHash('sha256').update(worker)
    for(const file of files)digest.update(file).update(readFileSync(join(dir,file)))
    writeFileSync(join(dir,'sw.js'),worker.replace('__PUBLIC_FILES__',JSON.stringify(files.map(f=>'/'+f)))
      .replace('__VERSION__',JSON.stringify(digest.digest('hex').slice(0,16))))
  }}
}

export default defineConfig({
  plugins: [react(), tailwindcss(),offlineShell()],
  // Avoid a late dependency optimization reload while a rescue form is open.
  optimizeDeps: { include: ['leaflet', 'socket.io-client'] },
  server: {
    proxy: { '/api': { target:'http://127.0.0.1:5000', ws:true } },
  },
})

