import { computed, ref } from 'vue'

export function useMyReservationsView({
  router, route, reviewReservationParam, checkinDeadlineOf,
  listMyReservations, getReservation, cancelReservation, abandonReservation, checkoutReservation,
  message, confirmDialog, useMyReservationsActions, createRecordPager, recordFields, getReviewEditor
}) {
  const linkedReservation = ref(null), linkedLoading = ref(false), linkedError = ref('')
  let linkedAlive = true, linkedSequence = 0
  const pager = createRecordPager(listMyReservations, { initial: { record_type: 'reservation' }, blocked: () => busyId.value !== null }), fields = recordFields('reservation')
  const { items: list, loading, error, filters, snapshot, snapshotQuery } = pager

  const statusMeta = {
    pending: { text: '待签到', type: 'warning' },
    checked_in: { text: '使用中', type: 'success' },
    completed: { text: '已结束', type: '' },
    cancelled: { text: '已取消', type: 'info' },
    unused_ended: { text: '未使用结束', type: 'info' },
    violation: { text: '历史违约', type: 'info' }
  }
  const sourceMeta = { manual: '手动选座', auto: '历史智能分配', waitlist: '历史候补递补' }
  const terminationLabels = { user_cancelled: '开始前自行取消', abandon: '开始后主动放弃', no_show: '超时未签到', legacy_violation: '历史违约，不另计违规', early_checkout: '提前签退', auto_end: '到期自动结束', legacy_unclassified: '历史预约已结束', demo_completed: '演示预约已结束', temp_leave_timeout: '历史预约因暂离结束', admin_resource_change: '因自习室调整取消，不扣分', admin_restriction: '因预约受限取消，不扣分' }

  function deadlineOf(row) { return checkinDeadlineOf(row) }
  const pendingRows = computed(() => list.value.filter(row => row.status === 'pending' && deadlineOf(row)).slice(0, 3))

  async function getReservationDetails(id) {
    const { data } = await getReservation(id)
    if (data?.id !== id || typeof data.status !== 'string' || !Array.isArray(data.allowed_actions)) throw new Error('预约详情不完整')
    return data
  }

  async function readLinkedReservation() {
    const id = reviewReservationParam(route.query.reservation_id)
    const ticket = ++linkedSequence
    linkedReservation.value = null
    linkedError.value = ''
    if (id === null) {
      linkedLoading.value = false
      return
    }
    linkedLoading.value = true
    try {
      const data = await getReservationDetails(id)
      if (!linkedAlive || ticket !== linkedSequence) return
      linkedReservation.value = data
    } catch (failure) {
      if (linkedAlive && ticket === linkedSequence) {
        linkedError.value = failure.status === 403 || failure.status === 404 ? '这笔预约无法查看。' : '暂时无法加载这笔预约。'
      }
    } finally {
      if (linkedAlive && ticket === linkedSequence) linkedLoading.value = false
    }
  }
  function closeLinkedReservation() { linkedSequence++; linkedReservation.value = null; linkedError.value = ''; const query = { ...route.query }; delete query.reservation_id; void router.replace({ query }) }

  const {
    actionError, busyId, showViolationRecord, actionResultId, actionResult,
    actionsOf, refreshAll, readActionResult, requestOccupationHelp, doAction
  } = useMyReservationsActions({
    router, pager, list, loading, error,
    linkedReservation,
    refreshLinked: readLinkedReservation,
    getReservationDetails,
    isAlive: () => linkedAlive,
    statusMeta,
    message, confirmDialog,
    cancelReservation, abandonReservation, checkoutReservation
  })

  function setFilters(value) { filters.value = value }
  function openReview(id) { return getReviewEditor()?.open(id) }

  const actionVariant = {
    primary: 'primary',
    danger: 'soft-danger',
    warning: 'soft-warn',
    success: 'soft-success',
    info: 'soft'
  }

  const filtered = list, pageItems = list
  function dispose() { pager.dispose(); linkedAlive = false; linkedSequence++ }

  return {
    pager, fields, list, loading, error, filters, snapshot, snapshotQuery,
    statusMeta, sourceMeta, terminationLabels, deadlineOf, pendingRows,
    linkedReservation, linkedLoading, linkedError, readLinkedReservation, closeLinkedReservation, getReservationDetails,
    actionError, busyId, showViolationRecord, actionResultId, actionResult,
    actionsOf, refreshAll, readActionResult, requestOccupationHelp, doAction,
    setFilters, openReview, actionVariant, filtered, pageItems, dispose
  }
}
