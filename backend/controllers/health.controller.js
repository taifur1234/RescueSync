import { databaseReady } from '../config/db.js'

export function getHealth(req, res) {
  const revision = process.env.RENDER_GIT_COMMIT
  if (/^[a-f0-9]{40}$/i.test(revision || '')) res.set('X-RescueSync-Revision', revision.slice(0,12))
  res.json({ status: 'ok' })
}

export function getReadiness(req, res) {
  const ready = databaseReady()
  res.status(ready ? 200 : 503).json({ database: ready ? 'ready' : 'unavailable' })
}
