import { databaseReady } from '../config/db.js'

export function getHealth(req, res) {
  res.json({ status: 'ok' })
}

export function getReadiness(req, res) {
  const ready = databaseReady()
  res.status(ready ? 200 : 503).json({ database: ready ? 'ready' : 'unavailable' })
}
