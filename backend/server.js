import { attachLive } from './services/live.js'
import { purgeExpiredLocations } from './controllers/family.controller.js'
import { port } from './config/env.js'
import { connectDB } from './config/db.js'
import app from './app.js'
import { startDispatch } from './services/dispatch.js'

async function startDatabase(delay = 5000) {
  if (!process.env.MONGODB_URI) {
    console.error('Missing MONGODB_URI in backend/.env. Set it and restart the server.')
    return
  }

  try {
    await connectDB()
    startDispatch(app)
    const sweep=()=>purgeExpiredLocations().catch(()=>console.error('Family GPS cleanup will retry.'))
    void sweep()
    setInterval(sweep,300000).unref()
    console.log('MongoDB connected. Accounts ready.')
  } catch (error) {
    const servers = error.reason?.servers?.values() ?? []
    const cause = Array.from(servers).find(server => server.error)?.error
    const code = cause?.cause?.code || cause?.code || error.code || error.name
    if (error.code === 18 || (error.code === 8000 && /bad auth|authentication failed/i.test(error.message))) {
      console.error('Atlas rejected the database login. Check Database Access and MONGODB_URI in backend/.env, then restart the backend.')
    }
    console.error(`MongoDB unavailable (${code}). Retrying in ${delay / 1000}s.`)
    setTimeout(startDatabase, delay, Math.min(delay * 2, 60000)).unref()
  }
}

const server=app.listen(port, () => {
  console.log(`RescueSync API listening on port ${port}`)
  void startDatabase()
})

attachLive(server,app)
