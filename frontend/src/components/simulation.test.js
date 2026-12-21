import test from 'node:test'
import assert from 'node:assert/strict'
import {buildDrill,duration,position,route,sharedResponse} from './simulation.js'

const frames=buildDrill()
const fixed=buildDrill('fixed')
test('team activity partitions elapsed minutes and excludes future outcomes',async()=>{
  const {workload}=await import('./simulation.js')
  for(const history of [fixed,frames]){
    for(const frame of history){
      const rows=workload(history,frame.time)
      for(const r of rows)assert.equal(r.offered+r.travel+r.onsite+r.idle,frame.time)
      assert.equal(rows.reduce((sum,r)=>sum+r.resolved,0),frame.resolved)
    }
    assert.deepEqual(workload(history,9)[0],{id:'A',offered:2,travel:7,onsite:0,idle:0,resolved:0})
  }
})
test('paired averages include only calls reached under both policies',()=>{
  assert.deepEqual(sharedResponse(fixed[4],frames[4]),{count:0,means:[null,null]})
  assert.deepEqual(sharedResponse(fixed[10],frames[10]),{count:2,means:[7,7]})
  assert.deepEqual(sharedResponse(fixed[50],frames[50]),{count:9,means:[179/9,174/9]})
})
test('both plans see identical reports, service durations, teams and detours',()=>{
  const reports=f=>f.cases.map(({id,createdAt,priority,skill,service})=>[id,createdAt,priority,skill,service])
  assert.deepEqual(fixed[0],frames[0])
  assert.deepEqual(fixed[2].cases[0].trip,frames[2].cases[0].trip)
  for(const f of fixed){
    assert.equal(f.closed,frames[f.time].closed)
    assert.deepEqual(reports(f),reports(frames[f.time]))
    for(const team of f.teams.filter(t=>t.job!=null)){
      assert.equal(f.cases[team.job].skill,team.skill)
      assert.equal(f.cases[team.job].team,team.id)
    }
  }
})
test('fixed plan keeps specialty queues in report order without preemption',()=>{
  const log=fixed.at(-1).log
  assert(!log.some(e=>e.type==='released'))
  for(const team of fixed[0].teams){
    const queue=fixed[0].cases.filter(c=>c.skill===team.skill)
    assert.deepEqual(log.filter(e=>e.team===team.id&&e.type==='assigned').map(e=>e.job),queue.map(c=>c.id))
  }
})
test('comparison excludes future arrivals and counts in-transit incidents as unserved',()=>{
  for(const p of [frames,fixed]){
    assert.equal(p[4].criticalAverage,null)
    for(const f of p){
      const arrivals=f.log.filter(e=>e.type==='arrived')
      assert.equal(f.reached,arrivals.length)
      assert.equal(f.unserved,(f.time?10:9)-arrivals.length)
    }
  }
  const a=frames.at(-1),b=fixed.at(-1)
  assert.equal(b.cases[7].status,'travel')
  assert.deepEqual([b.unserved,b.resolved,b.average,b.criticalAverage],[1,9,179/9,40/3])
  assert.deepEqual([a.unserved,a.resolved,a.average,a.criticalAverage],[0,10,22.1,22/3])
})
test('simulation keeps ten incidents and three teams with exclusive assignments',()=>{
  assert.equal(frames.length,duration+1)
  for(const frame of frames){
    assert.equal(frame.cases.length,10)
    assert.equal(frame.teams.length,3)
    const busy=frame.teams.filter(t=>t.job!==null)
    assert.equal(busy.length,new Set(busy.map(t=>t.job)).size)
    for(const c of frame.cases.filter(c=>['offered','travel','onsite'].includes(c.status))){
      assert.equal(busy.find(t=>t.id===c.team)?.job,c.id)
    }
    for(const team of frame.teams){
      assert(position(team,frame.cases[team.job],frame.time+.5).every(Number.isFinite))
    }
  }
})
test('new critical case takes the pending fire offer, displaced case gets served later',()=>{
  assert.equal(frames[0].cases[9].status,'scheduled')
  assert.equal(frames[0].teams[2].job,2)
  assert.equal(frames[1].teams[2].job,9)
  assert.equal(frames[1].cases[2].status,'waiting')
  assert.equal(frames.at(-1).cases[2].status,'resolved')
})
test('closure diverts the west team and reopened road becomes usable again',()=>{
  assert.equal(frames[0].cases[0].trip.minutes,3)
  assert.deepEqual(frames[2].cases[0].trip.path.map(p=>p.node),[10,3,0])
  assert.equal(frames[2].cases[0].arrival,9)
  assert.equal(frames[18].closed,false)
  assert.equal(route(10,0,frames[18].closed).minutes,3)
})
test('response metrics count reports only after release, and service starts on arrival',()=>{
  assert.equal(frames[0].average,null)
  assert.equal(frames[0].unserved,9)
  assert.equal(frames[1].unserved,10)
  assert.equal(frames[5].average,5)
  assert.equal(frames[5].resolved,0)
  assert.equal(frames[9].average,(5+9+8)/3)
  assert.equal(frames.at(-1).unserved,0)
  assert.equal(frames.at(-1).resolved,10)
  assert.deepEqual(buildDrill(),frames)
})
