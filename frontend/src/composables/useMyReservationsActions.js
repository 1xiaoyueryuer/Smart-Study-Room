import { ref } from 'vue'

export function useMyReservationsActions({
  router,
  pager,
  list,
  loading,
  error,
  linkedReservation,
  refreshLinked,
  getReservationDetails,
  isAlive,
  statusMeta,
  message,
  confirmDialog,
  cancelReservation,
  abandonReservation,
  checkoutReservation
}) {
  const actionError = ref('')
  const busyId = ref(null)
  const showViolationRecord = ref(false)
  const actionResultId = ref(null)
  const actionResult = ref('')

  const actionDefinitions = {
    checkin: { key: 'checkin', label: '扫码签到', type: 'primary' },
    cancel: { key: 'cancel', label: '开始前取消', type: 'danger' },
    abandon: { key: 'abandon', label: '开始后放弃', type: 'danger' },
    checkout: { key: 'checkout', label: '提前签退', type: 'primary' }
  }
  const apiMap = { cancel: cancelReservation, abandon: abandonReservation, checkout: checkoutReservation }

  function actionsOf(row) {
    return Array.isArray(row.allowed_actions) ? row.allowed_actions.map(key => actionDefinitions[key]).filter(Boolean) : []
  }

  async function refreshAll() {
    const [listLoaded] = await Promise.all([pager.refresh(true), refreshLinked()])
    return listLoaded
  }

  async function readActionResult() {
    const id = actionResultId.value
    if (id === null || busyId.value !== null) return
    busyId.value = id
    try {
      const listLoaded = await refreshAll()
      const row = (listLoaded && list.value.find(reservation => reservation.id === id))
        || (linkedReservation.value?.id === id ? linkedReservation.value : await getReservationDetails(id))
      if (!isAlive()) return
      actionResultId.value = null
      if (row.termination_reason === 'no_show') {
        actionError.value = '预约已因超时未签到结束，记一次违规。'
        showViolationRecord.value = true
        return
      }
      actionError.value = ''
      actionResult.value = statusMeta[row.status]?.text ? `这笔预约当前状态为「${statusMeta[row.status].text}」。` : '已查询这笔预约的最新状态。'
    } catch {
      if (isAlive()) actionError.value = '暂时查不到这笔预约的最新状态。'
    } finally {
      if (isAlive()) busyId.value = null
    }
  }

  function requestOccupationHelp(row) {
    if (!loading.value && !error.value && busyId.value === null) return router.push({ name: 'complaints', query: { type: 'occupation', reservation_id: String(row.id) } })
  }

  async function doAction(row, key) {
    if (loading.value || error.value || busyId.value !== null || !actionsOf(row).some(action => action.key === key)) return
    if (key === 'checkin') { await router.push({ name: 'checkin', params: { id: row.id } }); return }
    const reservationId = row.id
    busyId.value = reservationId
    actionError.value = ''
    showViolationRecord.value = false
    actionResultId.value = null
    actionResult.value = ''
    try {
      if (key === 'cancel' || key === 'abandon') {
        try {
          await confirmDialog(key === 'cancel' ? '开始前取消不扣信用分。' : '放弃后会释放座位，并登记一次违规，扣 10 分。', key === 'cancel' ? '取消预约' : '放弃预约', { confirmButtonText: key === 'cancel' ? '确认取消' : '确认放弃', type: 'warning' })
        } catch { return }
      }
      if (key === 'checkout') {
        try { await confirmDialog('签退后，座位会立即释放。这次签退不扣分。', '提前签退', { confirmButtonText: '确认签退', type: 'warning' }) }
        catch { return }
      }
      try {
        await apiMap[key](reservationId)
        message.success(`${actionDefinitions[key].label}成功`)
      } catch (failure) {
        if (failure.status === 409 && failure.details?.termination_reason === 'no_show') {
          actionError.value = '预约已因超时未签到结束，记一次违规。'
          showViolationRecord.value = true
        } else if (failure.status === 409 && failure.details?.status === 'completed') {
          actionError.value = '预约已结束，可在这笔预约下查看使用记录。'
        } else if (failure.status === 409) {
          actionError.value = '这笔预约的状态已变化。'
        } else if (failure.status == null || failure.status === 408 || failure.status >= 500) {
          actionError.value = '暂时无法确认这次操作的结果。'
          actionResultId.value = reservationId
        } else {
          actionError.value = failure.message
        }
      }
      if (actionResultId.value === null) await refreshAll()
    } finally { busyId.value = null }
    if (isAlive() && actionResultId.value === reservationId) await readActionResult()
  }

  return {
    actionError,
    busyId,
    showViolationRecord,
    actionResultId,
    actionResult,
    actionsOf,
    refreshAll,
    readActionResult,
    requestOccupationHelp,
    doAction
  }
}
