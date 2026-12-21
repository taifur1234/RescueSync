import { Server } from 'socket.io'
import {randomUUID} from 'node:crypto'
import cookieParser from 'cookie-parser'
import { clientOrigin } from '../config/env.js'
import { loadSession } from '../controllers/auth.controller.js'
import User from '../models/user.model.js'
import Rescue from '../models/rescue.model.js'

// Sockets only invalidate views. All private content is fetched via authenticated HTTP.
export function attachLive(server, app, session=loadSession) {
  const io=new Server(server,{
    path:'/api/socket.io', cors:{origin:clientOrigin,credentials:true},
    allowRequest:(req,done)=>{
      const origin=req.headers.origin
      done(null,!origin || origin===clientOrigin || origin==='http://'+req.headers.host || origin==='https://'+req.headers.host)
    },
  })
  // Netlify owns the session cookie. Exchange it for a single-use WebSocket ticket.
  const tickets=new Map()
  app.set('issueSocketTicket',req=>{
    const ticket=randomUUID()
    tickets.set(ticket,{id:req.user.id,cookie:req.cookies.rescuesync_session,expires:Date.now()+30000})
    setTimeout(()=>tickets.delete(ticket),30000).unref()
    return ticket
  })
  io.engine.use(cookieParser())
  io.use(async (socket,next)=>{
    const req=socket.request
    const deny=()=>next(new Error('Login required'))
    const ticket=socket.handshake.auth.ticket
    if(ticket!==undefined){
      const entry=tickets.get(ticket)
      tickets.delete(ticket)
      if(!entry||entry.expires<=Date.now()||entry.id!==socket.handshake.auth.account)return deny()
      req.cookies.rescuesync_session=entry.cookie
    }
    try {
      await session(req,{status:()=>({json:deny})},()=>{
        if (!req.user || req.user.id!==socket.handshake.auth.account) return deny()
        next()
      })
    } catch { deny() }
  })
  io.on('connection',socket=>{
    const {id,role}=socket.request.user
    socket.join(id)
    if (role==='admin') socket.join('admins')
  })
  const live={
    broadcast(type) { io.emit('refresh',type) },
    refresh(rooms,type='rescue') {
      const targets=rooms.filter(Boolean).map(String)
      if (targets.length) io.to(targets).emit('refresh',type)
    },
    disconnect(id) { io.in(String(id)).disconnectSockets(true) },
    async notify({kind,caseId,people=[],admins=false,actor}) {
      const ids=[...new Set(people.filter(Boolean).map(String))]
      const rooms=admins?[...ids,'admins']:ids
      const type=kind==='message'?'chat':caseId?'rescue':'account'
      live.refresh(rooms,type)
      const filter={$or:[{_id:{$in:ids}},...(admins?[{role:'admin'}]:[])]}
      if (actor) filter._id={$ne:actor}
      await User.updateMany(filter,{$push:{notices:{$each:[{kind,caseId,at:new Date(),read:false}],$slice:-60}}})
      live.refresh(rooms,'inbox')
    },
  }
  app.set('live',live)
  return io
}

export function notify(req,kind,people=[],caseId,admins=true) {
  const live=req.app?.get('live')
  if (!live) return
  live.notify({kind,people,caseId,admins,actor:req.user.id}).catch(()=>console.error('Notification storage unavailable'))
}

export async function notifyCase(req,kind,extra=[]) {
  if (!req.app?.get('live')) return
  try {
    const row=await Rescue.findById(req.params.id).select('owner activeVolunteer')
    if (row) notify(req,kind,[row.owner,row.activeVolunteer,...extra],row.id)
  } catch { console.error('Could not refresh rescue participants') }
}

