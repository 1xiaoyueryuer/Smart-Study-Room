import { computed, ref, watch } from 'vue'
import { formatCampusDateTime } from './campusDateTime.js'

export function useBookingRestrictionNotice({ props, getAppealEligibility, validAppealEligibility }) {
  const expanded = ref(false)
  const appealStatus = ref({})
  const violations = computed(() => {
    const unique = new Map()
    for (const record of props.records) {
      for (const item of record.violations || record.automatic_evaluation?.source_violations || []) {
        if (Number.isSafeInteger(item?.id) && item.id > 0) unique.set(item.id, item)
      }
    }
    return [...unique.values()].sort((a, b) => Date.parse(b.occurred_at) - Date.parse(a.occurred_at))
  })
  const visibleViolations = computed(() => violations.value.slice(0, 3))
  const latestEnd = computed(() => props.records.reduce((latest, { ends_at }) =>
    Number.isFinite(Date.parse(ends_at)) && (!latest || Date.parse(ends_at) > Date.parse(latest)) ? ends_at : latest, ''))
  const violationList = { name: 'profile', hash: '#violations' }
  const publicReasons = computed(() => [...new Set(props.records.map(record =>
    record.reason?.trim().replace(/有效违规/g, '违规')).filter(Boolean))])
  const summaryReason = computed(() => {
    if (publicReasons.value.length !== 1) return ''
    const [reason] = publicReasons.value
    const characters = [...reason]
    return characters.length <= 25 ? reason : `${characters.slice(0, 24).join('')}…`
  })
  const showFullReasons = computed(() => publicReasons.value.some(reason => reason !== summaryReason.value))

  function minute(value) {
    const formatted = formatCampusDateTime(value)
    return formatted === '—' ? formatted : formatted.slice(5, 16)
  }

  function appealLabel(item) {
    const status = appealStatus.value[item.id]
    if (status === undefined) return '正在查询申诉状态…'
    if (status === null) return '暂时无法查询申诉状态'
    if (status.can_submit) return '可申诉'
    return ({
      pending: '审核中',
      revoked: '违规已撤销',
      deadline_passed: '申诉已截止',
      before_notification: '申诉尚未开放'
    })[status.blocked_by] || '当前无法申诉'
  }

  watch([expanded, () => visibleViolations.value.map(item => item.id).join(','), () => props.checkedAt],
    async ([open], _, onCleanup) => {
      if (!open) return
      let current = true
      onCleanup(() => { current = false })
      const statuses = await Promise.all(visibleViolations.value.map(async ({ id }) => {
        try {
          const { data } = await getAppealEligibility(id)
          return [id, validAppealEligibility(data, id) ? data.eligibility : null]
        } catch {
          return [id, null]
        }
      }))
      if (current) appealStatus.value = Object.fromEntries(statuses)
    })

  return {
    expanded, appealStatus, violations, visibleViolations, latestEnd, violationList,
    publicReasons, summaryReason, showFullReasons, minute, appealLabel
  }
}
