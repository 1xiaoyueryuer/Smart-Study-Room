import { violationLabels } from './appealForm.js'
import { offsetInstant } from './restrictionForm.js'

export const CREDIT_ROSTER_POLICY = Object.freeze({
  full_score: 100,
  deduction_per_violation: 10,
  threshold: 2,
  duration_hours: 360,
  warning_score: 90,
  restricted_score: 80,
})

export function violationTypeText(type) {
  return violationLabels[type] || type || '—'
}

export function validCreditRoster(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  if (value.campus_zone !== 'Asia/Shanghai' || offsetInstant(value.server_now) === null) return false
  const policy = value.policy
  if (!policy || Object.entries(CREDIT_ROSTER_POLICY).some(([key, expected]) => policy[key] !== expected)) return false
  if (!Array.isArray(value.restricted) || !Array.isArray(value.warning)) return false
  return value.restricted.every(entry => validEntry(entry, true)) && value.warning.every(entry => validEntry(entry, false))
}

function validEntry(entry, restricted) {
  const user = entry?.user
  if (!user || !Number.isSafeInteger(user.id) || user.id <= 0) return false
  if (typeof user.username !== 'string' || !user.username) return false
  if (!['student', 'staff'].includes(user.role)) return false
  if (!['active', 'disabled'].includes(user.status)) return false
  if (!Number.isInteger(entry.score) || entry.score < 0 || entry.score > 100) return false
  if (!Number.isInteger(entry.violation_count) || entry.violation_count < 0) return false
  if (entry.deduction_per_violation !== CREDIT_ROSTER_POLICY.deduction_per_violation) return false
  if (entry.reset_at !== null && offsetInstant(entry.reset_at) === null) return false
  if (entry.latest_violation !== null) {
    const latest = entry.latest_violation
    if (!Number.isSafeInteger(latest?.id) || latest.id <= 0 || typeof latest.type !== 'string') return false
    if (offsetInstant(latest.occurred_at) === null || offsetInstant(latest.registered_at) === null || offsetInstant(latest.effective_at) === null) return false
  }
  if (restricted) {
    const restriction = entry.restriction
    if (!restriction || !Number.isSafeInteger(restriction.id) || restriction.id <= 0) return false
    if (restriction.source !== 'automatic' || !Number.isInteger(restriction.version)) return false
    if (offsetInstant(restriction.starts_at) === null || offsetInstant(restriction.ends_at) === null) return false
    if (typeof restriction.reason !== 'string' || !restriction.reason.trim()) return false
  }
  return true
}

export function rosterTabRows(data, tab, keyword = '') {
  const list = tab === 'warning' ? data?.warning : data?.restricted
  if (!Array.isArray(list)) return []
  const term = String(keyword || '').trim().toLowerCase()
  if (!term) return list
  return list.filter(entry => [entry.user?.campus_id, entry.user?.username, entry.user?.real_name]
    .some(value => String(value ?? '').toLowerCase().includes(term)))
}

export function rosterCounts(data) {
  return {
    restricted: Array.isArray(data?.restricted) ? data.restricted.length : 0,
    warning: Array.isArray(data?.warning) ? data.warning.length : 0,
  }
}
