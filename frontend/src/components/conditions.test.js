import test from 'node:test'
import assert from 'node:assert/strict'
import {reports,watch,condition} from './conditions.js'

test('signals include boundary readings without duplicate alerts or false zero values',()=>{
  const current={temperature_2m:40,weather_code:95}
  const hours=[{time:10,temp:41,rain:10,gust:60,code:99},{time:20,temp:null}]
  assert.deepEqual(watch({current,hours}).map(e=>e.key),['rain','heat','gust','storm'])
  assert.deepEqual(watch({current:{},hours:[{temp:0,time:2}]}),[{key:'cold',time:2,value:0}])
  assert.equal(condition(96),'storm')
  assert.equal(condition(null),'unknown')
})
test('time window excludes future and expired earthquakes',()=>{
  const point={latitude:28,longitude:77}
  const now=90000000
  const events=[now-10,now+1,now-86400001].map(time=>({...point,time}))
  assert.deepEqual(reports(events,point,now),[{...events[0],km:0}])
})
