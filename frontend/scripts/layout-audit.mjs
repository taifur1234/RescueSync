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
  const page=await browser.newPage({deviceScaleFactor:0.65,serviceWorkers:'block',reducedMotion:'reduce'})
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>{console.error(e.message);issues++})
  let role
  await page.route('**/*',route=>{
    const {origin:host,pathname}=new URL(route.request().url())
    if(host!==origin)return route.abort()
    if(!pathname.startsWith('/api/'))return route.continue()
    const user=role?{id:'fixture',role,city:'Rajendra Nagar, Indore',fullName:'Aarav Sharma',email:'demo@example.invalid'}:null
    if(pathname.includes('/conditions/'))return route.fulfill({status:503})
    if(pathname.includes('/admin/matches/'))return route.fulfill({json:{routes:[
      {id:'v',road:{seconds:370,metres:4200}},{id:'blocked',road:null}
    ]}})
    if(['/family','/missing','/community'].some(x=>pathname.endsWith(x)))return route.fulfill({json:[]})
    const point={latitude:22.69,longitude:75.84,at:Date.now(),accuracy:8}
    const row={_id:'23310045',kind:'sos',address:'Vijay Nagar, Indore',latitude:22.75,longitude:75.89,status:'submitted',offerUntil:new Date(Date.now()+28000),createdAt:new Date(),assignedAt:new Date(),responder:'Demo Volunteer 5',activeVolunteer:'v',history:[{status:'submitted',at:new Date()}]}
    const users=[{...user,_id:'v',role:'volunteer',fullName:row.responder,application:{status:'approved',city:'Indore'},available:true,createdAt:new Date(),point}]
    if(role==='admin'){
      delete row.activeVolunteer
      delete row.offerUntil
      delete row.responder
      users.push({...users[0],_id:'blocked',fullName:'Across river',point:{...point,latitude:22.75,longitude:75.89}})
    }
    const shelters=[{...point,_id:'demo',name:'Demo Shelter - Vijay Nagar',demo:true,city:'Indore',capacity:100,occupied:45,stock:[],open:true,updatedAt:new Date()}]
    return route.fulfill({json:{user,items:[],requests:[row],tasks:[row],available:true,users,alerts:[],shelters,notices:[],threads:[]}})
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

  const paths=['/','/about','/contact','/login','/signup','/guides','/dashboard/citizen','/dashboard/volunteer','/dashboard/admin',...['profile','family','relief','community','weather','tracking','apply'].map(x=>'/dashboard/citizen#'+x),...['analytics','applications','users','contacts','activity','map'].map(x=>'/dashboard/admin#'+x)]
  const quick=process.argv.includes('--tasks')
  for(const width of [360,1366,768,320]){
    await page.setViewportSize({width,height:850})
    if(width===768)await page.evaluate(()=>localStorage.setItem('rescuesync-language','hi'))
    for(const [i,path] of paths.entries()){
      if(quick&&!['/dashboard/volunteer','/dashboard/citizen','/dashboard/admin'].includes(path))continue
      role=path.split('#')[0].split('/')[2]
      await page.goto(origin+path,{waitUntil:'domcontentloaded'})
      await page.locator(role?'#dashboard-content':'h1').first().waitFor({state:'attached'})
      await page.evaluate(()=>document.fonts.ready)
      assert.equal(await page.locator('html').getAttribute('lang'),width===768||width===320?'hi':'en')
      await page.waitForTimeout(350)
      if(i===1||i===2){
        await page.locator('a[href="/login?intent=sos"]').first().waitFor()
      }
      if(path==='/dashboard/volunteer' && width<768){
        const accept=page.getByRole('button',{name:/Accept task|स्वीकार करें/}).first()
        await accept.waitFor()
        const box=await accept.boundingBox()
        assert(box.y+box.height<page.viewportSize().height-85,'Task acceptance hidden by mobile dock')
      }
      const findings=await page.evaluate(()=>({overflow:document.documentElement.scrollWidth-innerWidth,broken:/Something went wrong|Reload page/.test(document.body.innerText),h:document.body.innerText.length}))
      if(findings.overflow||findings.broken||findings.h<40){console.error(width,path,findings);issues++}
      if(process.argv.includes('--shots')&&[360,1366].includes(width))await page.screenshot({path:'node_modules/.audit/'+width+'-'+i+'.png'})
      if(width===360 && i>=6)await audit(path)
      if(!quick && i===0){
        const bridge=page.locator('.dispatch-example button')
        await bridge.click()
        assert.equal(await bridge.getAttribute('aria-pressed'),'true')
        assert.match(await page.locator('.dispatch-example strong').innerText(),/ B/)
        await bridge.click()
        assert.match(await page.locator('.dispatch-example strong').innerText(),/ A/)
      }
      if(path==='/dashboard/admin'){
        await page.locator('button').filter({hasText:'23310045'}).first().click()
        const drawer=page.locator('dialog[open].side-sheet')
        const decision=drawer.locator('.dispatch-decision').first()
        await decision.getByText(/6 (min|मिनट)/).first().waitFor()
        assert.match(await decision.innerText(),/4\.2 km/)
        await decision.locator('summary').click()
        await decision.getByText('Across river',{exact:true}).waitFor()
        assert(await decision.evaluate(el=>el.scrollWidth<=el.clientWidth))
        if(process.argv.includes('--shots'))await decision.screenshot({path:'node_modules/.audit/decision-'+width+'.png'})
        assert.equal(await drawer.locator('strong').filter({hasText:'Demo Volunteer 5'}).count(),1)
        await page.keyboard.press('Escape')
      }
      if(!quick && role && !path.includes('#')){
        if(role==='admin'){
          await page.locator('#dashboard-content button[aria-pressed]').filter({hasText:/Unassigned|बिना आवंटन/}).click()
          assert.equal(await page.locator('select').filter({has:page.locator('option[value=unassigned]')}).first().inputValue(),'unassigned')
        }
        if(width<1024)await page.getByRole('button',{name:/Open menu|मेन्यू खोलें/}).click()
        const rail=page.locator(width<1024?'dialog.dashboard-menu[open]':'aside').first()
        await rail.locator('summary').first().click()
        await rail.locator('a[href$="#family"]').click()
        await page.waitForURL('**#family')
        assert.equal(await page.locator('dialog.dashboard-menu[open]').count(),0)
      }
    }
    console.log(width,'checked',quick?3:paths.length)
  }
  if(issues)process.exitCode=1
}finally{
  await browser?.close()
  await server.close()
}
