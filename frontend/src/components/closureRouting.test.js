import {test} from 'node:test'
import assert from 'node:assert/strict'
import {blocked,createPlanner,halfway} from './closureRouting.js'

const a={latitude:22,longitude:75}, b={latitude:22,longitude:75.04}
const original=[[22,75],[22,75.04]]
const around=[[22,75],[22.008,75.02],[22,75.04]]
const zone={...halfway(original),radius:150}
const route=(path,seconds=200)=>({
  geometry:{coordinates:path.map(([lat,lon])=>[lon,lat])},distance:4500,duration:seconds
})
const signal=new AbortController().signal
const response=(routes,n=2)=>({ok:true,json:async()=>({code:'Ok',routes,waypoints:Array(n).fill({distance:1})})})

test('closures intersect long road segments even when neither end is inside',()=>{
  assert.equal(blocked({path:original},[zone]),true)
  assert.equal(blocked({path:around},[zone]),false)
  assert.equal(blocked({path:around},[zone,{...halfway(around),radius:75}]),true)
  assert.equal(blocked({path:original},[]),false)
})
test('uses the fastest clear alternative and restores the original from cache',async t=>{
  const request=t.mock.fn(async()=>response([route(around,360),route(original),route(around,310)]))
  const plan=createPlanner({request,interval:0})
  const detour=await plan(a,b,[zone],signal)
  assert.equal(detour.status,'detour')
  assert.equal(detour.current.seconds,310)
  assert.equal((await plan(a,b,[],signal)).current.seconds,200)
  assert.equal((await plan(a,b,[{...a,radius:75}],signal)).status,'inside')
  assert.equal(request.mock.callCount(),1)
})
test('checks waypoint detours and rejects paths snapped back onto the closed road',async()=>{
  let calls=0
  const plan=createPlanner({interval:0,request:async()=>{
    calls++
    return response([route(calls===3?around:original)],calls===1?2:3)
  }})
  assert.equal((await plan(a,b,[zone],signal)).status,'detour')
  assert.equal(calls,3)
})
test('no clear alternative does not promote the blocked original to current',async()=>{
  const plan=createPlanner({interval:0,request:async url=>response([route(original)],url.includes('alternatives')?2:3)})
  const result=await plan(a,b,[zone],signal)
  assert.equal(result.status,'blocked')
  assert.equal(result.current,undefined)
})
test('distinguishes provider failure from a missing route',async()=>{
  const fail=createPlanner({interval:0,request:async()=>{throw Error('offline')}})
  await assert.rejects(fail(a,b,[zone],signal),/offline/)
  const missing=createPlanner({request:async()=>({ok:false,json:async()=>({code:'NoRoute'})})})
  assert.equal((await missing(a,b,[],signal)).status,'missing')
})
