export const restrictionSources = {
  automatic: '因累计违规暂停预约',
  legacy: '历史限制',
  manual: '管理员设置'
}

export function durationText(hours) {
  return Number.isFinite(hours) && hours > 0
    ? (hours % 24 === 0 ? `${hours / 24} 天` : `${hours} 小时`)
    : '—'
}

export function completeEvaluation(value) {
  if (!value) return false
  const { threshold, duration_hours, source_violations: sources } = value
  const validPolicy = value.policy_version === 'credit_round_v1'
    ? threshold === 2 && duration_hours === 360
    : threshold === 3 && duration_hours === 168
  const validTime = time => typeof time === 'string' && time.length > 0
  return validPolicy &&
    value.window_start_inclusive === true && value.window_end_inclusive === true &&
    [value.evaluated_at, value.window_start, value.window_end].every(validTime) &&
    Array.isArray(sources) && sources.length === threshold &&
    new Set(sources.map(item => item?.id)).size === threshold &&
    sources.every(item => item && Number.isSafeInteger(item.id) && item.id > 0 &&
      ['active', 'revoked'].includes(item.status) && validTime(item.occurred_at) && validTime(item.registered_at))
}
