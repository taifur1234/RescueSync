// Use --dev to catch Vite transform errors that a production build can mask.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {createServer,preview} from 'vite'
import {chromium} from 'playwright-core'

const axe=createRequire(import.meta.url).resolve('axe-core/axe.min.js')
const dev=process.argv.includes('--dev')
const options={host:'127.0.0.1',port:0,open:false}
const server=dev?await createServer({server:options,cacheDir:'node_modules/.vite-test',optimizeDeps:{force:true}}):await preview({preview:options})
if(dev)await server.listen()
const origin='http://127.0.0.1:'+server.httpServer.address().port
let browser,issues=0
try{
  browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'msedge'})
  const page=await browser.newPage({serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(dev?25000:8000)
  page.on('pageerror',e=>{console.error(e.message);issues++})
  let role,unavailable=false,expired=false,blockGuides=false
  page.on('console',msg=>{if(msg.type()==='error'&&!blockGuides&&/\b(Reference|Type|Syntax)Error/.test(msg.text()))console.error(msg.text().slice(0,400))})
  const submissions=[]
  await page.route('**/*',route=>{
    const {origin:host,pathname}=new URL(route.request().url())
    if(host!==origin)return route.abort()
    if(blockGuides&&(pathname.endsWith('/Guides.jsx')||pathname.includes('/assets/Guides-')&&pathname.endsWith('.js')))return route.abort()
    if(!pathname.startsWith('/api/'))return route.continue()
    if(pathname.includes('/requests/')&&route.request().method()==='POST')submissions.push(route.request().postDataJSON().id)
    if(unavailable)return route.fulfill({status:503})
    if(expired)return route.fulfill({status:401})
    const user=role?{id:'fixture',role,fullName:'Demo User',email:'demo@example.invalid'}:null
    if(pathname.endsWith('/family'))return route.fulfill({json:[]})
    return route.fulfill({json:{user,requests:[],tasks:[],users:[],alerts:[],shelters:[],notices:[],threads:[]}})
  })
  async function audit(name){
    await page.addScriptTag({path:axe})
    const violations=await page.evaluate(async()=>{
      const {violations}=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}})
      return violations.map(v=>[v.id,v.nodes.length,v.nodes[0].target.join(' '),v.nodes[0].failureSummary.slice(0,145)])
    })
    issues+=violations.length
    console.log(name,violations.length?JSON.stringify(violations):'OK')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows')
  }
  for(const width of [1366,360]){
    await page.setViewportSize({width,height:850})
    for(const path of ['/','/about','/contact','/login','/signup','/guides','/dashboard/citizen','/dashboard/volunteer','/dashboard/admin']){
      role=path.split('/')[2]
      await page.goto(origin+path)
      await page.locator('h1').first().waitFor()
      if(role)await page.locator('.empty-state').first().waitFor().catch(async error=>{
        console.error(path,(await page.locator('body').innerText()).slice(0,500))
        throw error
      })
      await audit(width+' '+path)
      await page.keyboard.press('Tab')
      assert(await page.locator('.skip-link').evaluate(el=>el===document.activeElement),'Skip link should be first')
      await page.keyboard.press('Enter')
      assert.equal(await page.evaluate(()=>document.activeElement.id),role?'dashboard-content':'page-top')
      if(path==='/signup'||path==='/login'){
        await page.locator('button[type=submit]').click()
        await page.waitForFunction(()=>document.activeElement.matches('input[aria-invalid=true]'))
        assert.equal(await page.evaluate(()=>document.activeElement.name),path==='/login'?'email':'fullName')
      }
      if(role==='citizen'){
        const sos=page.getByRole('button',{name:'SOS',exact:true})
        await sos.focus()
        await page.keyboard.press('Enter')
        const address=page.locator('dialog[open] input[name=address]')
        await address.fill('Demo location')
        await audit(width+' SOS')
        const submit=page.getByRole('button',{name:'Submit SOS'})
        await page.context().setOffline(true)
        await page.locator('.request-sheet button:disabled').filter({hasText:'Submit SOS'}).waitFor()
        await page.context().setOffline(false)
        await page.waitForFunction(()=>!document.querySelector('.request-sheet fieldset button:last-child:disabled'))
        assert.equal(submissions.length,0)
        unavailable=true
        await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
        const warning=page.getByText(/Could not refresh your session/)
        await warning.waitFor()
        assert.equal(await address.inputValue(),'Demo location')
        await submit.click()
        await page.locator('#request-error:focus').waitFor()
        await submit.click()
        await page.locator('#request-error:focus').waitFor()
        assert.equal(submissions.length,2)
        assert(submissions[0]&&submissions[0]===submissions[1],'Unchanged retry needs the original request ID')
        submissions.length=0
        unavailable=false
        await page.evaluate(()=>window.dispatchEvent(new Event('online')))
        await warning.waitFor({state:'hidden'})
        assert.equal(await address.inputValue(),'Demo location')
        await page.keyboard.press('Escape')
        await page.locator('dialog[open]').waitFor({state:'hidden'})
        assert(await sos.evaluate(el=>el===document.activeElement),'Focus should return to SOS')
        await page.context().grantPermissions(['geolocation'],{origin})
        await page.context().setGeolocation({latitude:22.71,longitude:75.85})
        await page.getByRole('button',{name:'Request rescue',exact:true}).click()
        const form=page.locator('dialog[open] form')
        const consent=form.locator('[name=autoRequested]')
        assert.equal(await consent.count(),0)
        await form.getByText('Use current location',{exact:true}).click()
        await consent.waitFor()
        assert.equal(await consent.isChecked(),false)
        await consent.check()
        await form.locator('select[name=kind]').selectOption('medical')
        await form.locator('textarea[name=details]').fill('Injury at the gate')
        const sent=page.waitForRequest(req=>req.method()==='POST'&&req.url().includes('/requests/'))
        await form.getByRole('button',{name:'Submit request'}).click()
        assert.equal((await sent).postDataJSON().autoRequested,true)
        await form.getByRole('alert').first().waitFor()
        await page.keyboard.press('Escape')
        submissions.length=0
        expired=true
        await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
        await page.waitForURL('**/login')
        expired=false
      }
    }
  }
  role=null
  blockGuides=true
  await page.goto(origin+'/guides')
  await page.getByRole('button',{name:'Reload page'}).waitFor()
  blockGuides=false
  await page.getByRole('button',{name:'Reload page'}).click()
  await page.locator('#guide-assistant').waitFor()
  console.log('Page recovery OK')
  assert.equal(issues,0,'Accessibility or runtime issues detected')
}finally{
  await browser?.close()
  await server.close()
}
