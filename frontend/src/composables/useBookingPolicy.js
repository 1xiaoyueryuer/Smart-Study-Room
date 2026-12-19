import { serverStartMinute } from './bookingPolicy.js'

export function useBookingPolicy({
  getBookingPolicy,
  policy,
  policyLoading,
  policyError,
  date,
  rooms,
  submitting,
  isAlive,
  clearSelection,
  invalidateQuery,
  loadRooms,
  refreshSeatMap,
  message
}) {
  let policyRequest = 0

  async function loadPolicy(initialize = false) {
    const ticket = ++policyRequest
    policyLoading.value = true
    policyError.value = ''
    try {
      const response = await getBookingPolicy()
      if (!isAlive() || ticket !== policyRequest) return false
      const value = response.data
      if (!value || !Array.isArray(value.dates) || !value.dates.includes(value.campus_today) || value.min_duration_minutes !== 30) throw new Error('预约政策返回不完整')
      serverStartMinute(value)
      policy.value = value
      if (initialize) {
        date.value = value.campus_today; clearSelection()
      }
      return true
    } catch {
      if (!isAlive() || ticket !== policyRequest) return false
      policy.value = null
      policyError.value = '暂时无法加载可约日期。'
      return false
    } finally { if (isAlive() && ticket === policyRequest) policyLoading.value = false }
  }

  async function refreshPolicy() {
    if (submitting.value || policyLoading.value) return
    if (!await loadPolicy(!date.value)) return
    if (!policy.value.dates.includes(date.value)) {
      date.value = policy.value.campus_today
      invalidateQuery()
      message.info('原日期已不能预约，已切换到今天。')
    }
    if (!rooms.value.length) await loadRooms()
    else await refreshSeatMap(true)
  }

  function dispose() {
    policyRequest++
  }

  return { loadPolicy, refreshPolicy, dispose }
}
