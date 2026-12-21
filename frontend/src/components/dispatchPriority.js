import {localReport} from './intelligence.js'

const order = ['critical', 'high', 'normal', 'low']

// Initial classification only. Once stored, an admin's decision takes precedence.
export function initialPriority({kind, details = ''}) {
  if (kind === 'sos' || kind === 'fire') return 'critical'
  const signal = localReport(details, kind).priority
  if (signal === 'critical' || signal === 'high') return signal
  return 'normal'
}

export function priority(row) {
  if (order.includes(row.priority)) return row.priority
  return row.kind === 'sos' ? 'critical' : 'normal'
}

export function compareUrgency(a, b) {
  return order.indexOf(priority(a)) - order.indexOf(priority(b)) ||
    new Date(a.createdAt) - new Date(b.createdAt) ||
    String(a._id).localeCompare(String(b._id))
}
