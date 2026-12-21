import test from 'node:test'
import assert from 'node:assert/strict'
import {point,forecast,earthquakes} from '../controllers/conditions.controller.js'

test('coordinates are bounded, rounded and reject duplicate query values',()=>{
  assert.deepEqual(point('28.614','-77.218'),{latitude:'28.61',longitude:'-77.22'})
  for(const lat of ['','-91','Infinity',['2'],'abc'])assert.equal(point(lat,'20'),null)
  assert.equal(point('0','181'),null)
})
test('forecast excludes past slots and preserves unavailable rainfall',()=>{
  const data={timezone:'Asia/Kolkata',current:{time:150,temperature_2m:18},hourly:{
    time:[100,200,300],temperature_2m:[18,19,20],rain:[0,5,null],showers:[0,6,0],
    weather_code:[1,2,3],precipitation_probability:[0,30,10],wind_gusts_10m:[12,23,10]}}
  assert.deepEqual(forecast(data).hours.map(h=>h.rain),[11,null])
  assert.throws(()=>forecast({}))
})
test('USGS longitude first and only earthquakes M2.5+ accepted',()=>{
  const event={id:'example',geometry:{coordinates:[77,28,12]},properties:{mag:3.1,type:'earthquake',time:100}}
  const result=earthquakes({metadata:{generated:200},features:[event,{...event,properties:{...event.properties,type:'quarry blast'}}]})
  assert.equal(result.events.length,1)
  assert.equal(result.events[0].latitude,28)
  assert.equal(result.events[0].depth,12)
})
