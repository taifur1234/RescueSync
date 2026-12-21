// Production frontend, isolated admin fixture. --live uses only public Indore sample pins.
import assert from 'node:assert/strict'
import {preview} from 'vite'
import {chromium} from 'playwright-core'
import {createRequire} from 'node:module'

const server=await preview({preview:{host:'127.0.0.1',port:0}})
const origin='http://127.0.0.1:'+server.httpServer.address().port
const live=process.argv.includes('--live')
const errors=[]
let browser
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce',deviceScaleFactor:.7})
  let state={version:'none',zones:[]},writes=0
  page.on('dialog',d=>d.accept())
  page.setDefaultTimeout(20000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
    const {hostname,pathname,origin:host}=new URL(route.request().url())
    if(hostname==='router.project-osrm.org'){
      if(live)return route.continue()
      const line=(duration,coordinates)=>({duration,distance:duration*10,geometry:{coordinates}})
      const a=[75.8577,22.7196],b=[75.8937,22.7533]
      return route.fulfill({headers:{'Access-Control-Allow-Origin':'*'},json:{code:'Ok',waypoints:[{distance:2},{distance:1}],
        routes:[line(420,[a,b]),line(540,[a,[75.8937,22.7196],b])]}})
    }
    if(host!==origin)return route.abort()
    if(!pathname.startsWith('/api/'))return route.continue()
    if(pathname.endsWith('/admin/closures')){
      if(route.request().method()==='POST'){
        const body=route.request().postDataJSON()
        assert.equal(body.version,state.version)
        state={version:String(++writes),zones:body.zones,expiresAt:Date.now()+900000}
      }
      return route.fulfill({json:state})
    }
    if(route.request().method()!=='GET')errors.push(pathname)
    return route.fulfill({json:{user:{id:'demo',fullName:'Test Admin',role:'admin'},users:[],requests:[],notices:[],alerts:[],shelters:[]}})
  })
  for(const width of live?[1366]:[1366,360,768,320]){
    await page.setViewportSize({width,height:845})
    await page.goto(origin+'/dashboard/admin#closures')
    if(width===768)await page.getByRole('button',{name:'हिन्दी'}).click()
    const click=name=>page.getByRole('button',{name}).first().click()
    const ready=page.getByRole('button',{name:/Block midpoint|बीच का रास्ता बंद करें/})
    await ready.click()
    await page.getByText(/Alternative route found|वैकल्पिक रास्ता मिला/).waitFor()
    await page.locator('.leaflet-tooltip').first().waitFor()
    assert.equal(state.zones.length,0)
    await click(/Apply to dispatch|आवंटन पर लागू करें/)
    const clear=page.getByRole('button',{name:/Clear active closures|सभी सक्रिय बंदी हटाएँ/})
    await clear.waitFor()
    assert.equal(state.zones.length,1)
    await clear.click()
    await clear.waitFor({state:'hidden'})
    assert.equal(state.zones.length,0)
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    console.log(width,await page.locator('[role=status]').filter({hasText:/Alternative route found|वैकल्पिक रास्ता मिला/}).first().innerText())
    if(!live){
      await page.addScriptTag({path:createRequire(import.meta.url).resolve('axe-core/axe.min.js')})
      const issues=await page.evaluate(async()=>(await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}})).violations.map(v=>[v.id,v.nodes[0].target]))
      assert.deepEqual(issues,[])
    }
    await click(/Reopen road 1|सड़क खोलें 1/)
    await page.getByRole('heading',{name:/Original route|मूल रास्ता/}).waitFor()
    if(!live){
      await page.locator('.leaflet-container').click({position:{x:70,y:100}})
      await page.getByRole('button',{name:/Reopen road 1|सड़क खोलें 1/}).waitFor()
      await click(/Reset|रीसेट/)
      await page.locator('.leaflet-tooltip').first().waitFor({state:'detached'})
      await page.getByRole('heading',{name:/Original route|मूल रास्ता/}).waitFor()
    }
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
