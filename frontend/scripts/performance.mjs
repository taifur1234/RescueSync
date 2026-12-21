// Production preview, fresh browser contexts, deterministic API fixtures.
import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {readFileSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import assert from 'node:assert/strict'

const dist=file=>readFileSync('dist/'+file)
const html=dist('index.html').toString()
const scripts=[...html.matchAll(/(?:src|href)="\/([^"]+\.js)"/g)].map(m=>dist(m[1]))
const files=JSON.parse(dist('sw.js').toString().match(/const files=(\[.*?\])/)[1])
const js=scripts.reduce((n,b)=>n+gzipSync(b).length,0)
const cache=files.reduce((n,file)=>n+dist(file).length,0)
console.log('Initial JS (gzip bytes)',js,'Offline assets (bytes)',cache,'Files',files.length)
assert(js<140000,'Initial JS grew beyond the phase 12.8 budget')
assert(cache<750000,'Check the offline asset list for unused routes or images')
assert(!files.some(file=>file.startsWith('/api/')),'Private data must never be pre-cached')
const server=await preview({preview:{host:'127.0.0.1',port:0,open:false}})
let browser
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  for(const width of [390,1366]){
    const runs=[]
    for(let i=0;i<3;i++){
      const context=await browser.newContext({viewport:{width,height:850},serviceWorkers:'block'})
      const page=await context.newPage()
      let quakeRequests=0
      await page.route('**/api/**',r=>{
        if(r.request().url().endsWith('/public/earthquakes'))quakeRequests++
        return r.fulfill({json:{user:null,alerts:[],events:[],generated:Date.now()}})
      })
      await page.addInitScript(()=>{
        window.metrics={lcp:0,shifts:0,blocking:0}
        for(const type of ['largest-contentful-paint','layout-shift','longtask']){
          new PerformanceObserver(list=>{
            for(const entry of list.getEntries()){
              if(type==='largest-contentful-paint')metrics.lcp=Math.round(entry.startTime)
              if(type==='layout-shift'&&!entry.hadRecentInput)metrics.shifts+=entry.value
              if(type==='longtask')metrics.blocking+=Math.max(0,entry.duration-50)
            }
          }).observe({type,buffered:true})
        }
      })
      await page.goto('http://127.0.0.1:'+server.httpServer.address().port)
      await page.locator('.mission-photo').evaluate(img=>img.decode())
      await page.waitForTimeout(1200)
      runs.push(await page.evaluate(()=>({...metrics,bytes:performance.getEntriesByType('resource').reduce((n,r)=>n+r.decodedBodySize,0)})))
      if(i===0){
        assert.equal(quakeRequests,0,'Earthquake preview should load close to the viewport')
        const loaded=page.waitForResponse(response=>response.url().endsWith('/public/earthquakes'),{timeout:5000})
        await page.getByRole('heading',{name:'Earthquake watch'}).scrollIntoViewIfNeeded()
        await loaded
      }
      await context.close()
    }
    const median=key=>runs.map(run=>run[key]).sort((a,b)=>a-b)[1]
    console.log(width,'median LCP ms',median('lcp'),'layout shifts',median('shifts').toFixed(4),'blocking ms',median('blocking'),'decoded bytes',median('bytes'))
    assert(median('lcp')>0 && median('shifts')<.1)
  }
  // Cold visit to the landing page, followed by a fully offline guides navigation.
  const offline=await browser.newPage()
  offline.setDefaultTimeout(12000)
  await offline.goto('http://127.0.0.1:'+server.httpServer.address().port)
  await offline.waitForFunction(()=>navigator.serviceWorker.controller)
  await offline.context().setOffline(true)
  await offline.goto('http://127.0.0.1:'+server.httpServer.address().port+'/guides')
  await offline.getByRole('button',{name:'What should I pack?'}).click()
  await offline.locator('.guide-turn').getByText('Emergency kit',{exact:true}).waitFor()
  console.log('Offline guides without a prior guides visit OK')
}finally{
  await browser?.close()
  await server.close()
}
