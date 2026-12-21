import { roles } from '../models/user.model.js'

export function requireRole(...allowed) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Login required' })
    if (!roles.includes(req.user.role) || !allowed.includes(req.user.role)) {
      return res.status(403).json({ error: 'Access denied' })
    }
    return next()
  }
}
