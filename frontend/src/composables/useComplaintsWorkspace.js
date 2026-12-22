import { computed, ref, watch } from 'vue'
import { complaintStatuses, complaintCategory, parseRepair, isFacilityRepair } from './complaintForm.js'
import { formatCampusDateTime } from './campusDateTime.js'
import { createRecordPager, recordFields } from './recordPage.js'

export function useComplaintsWorkspace({
  route,
  formComponent,
  getComplaint,
  listMyComplaints,
  listCampusComplaints,
  useServiceTargetClock
}) {
  const pager = createRecordPager(listMyComplaints, { initial: { type: '' } })
  const campusPager = createRecordPager(listCampusComplaints, {
    validRow: row => !!row && (row.room_name === null || typeof row.room_name === 'string') &&
      typeof row.public_summary === 'string' && Object.hasOwn(complaintStatuses, row.status) &&
      (row.category == null || typeof row.category === 'string') &&
      (row.public_details == null || typeof row.public_details === 'string') &&
      (row.public_attachment_ids == null || (Array.isArray(row.public_attachment_ids) &&
        row.public_attachment_ids.every(id => typeof id === 'string')))
  })
  const { items: campusItems, loading: campusLoading, loaded: campusLoaded, error: campusError, snapshot: campusSnapshot } = campusPager
  const audience = ref('mine')
  const fields = recordFields('complaint')
  const { items, loading, loaded, error, filters, snapshot, snapshotQuery } = pager
  const formOpen = ref(false)
  const category = ref('all')
  const selectedId = ref(null)
  const detail = ref(null)
  const detailLoading = ref(false)
  const detailError = ref('')
  let detailSequence = 0, alive = true

  const targetClock = useServiceTargetClock({ records: items, blocked: computed(() => loading.value || !!formComponent.value?.targetReadBlocked), onDue: () => load() })
  const load = () => pager.refresh()

  const categories = [
    { key: 'all', label: '全部' },
    { key: 'occupation', label: '预约与座位' },
    { key: 'facility', label: '设施报修' },
    { key: 'other', label: '其他服务' }
  ]

  const visibleItems = computed(() => {
    if (category.value === 'all') return items.value
    if (category.value === 'occupation') return items.value.filter(item => item.type === 'occupation')
    if (category.value === 'facility') return items.value.filter(item => item.type === 'service' && isFacilityRepair(item))
    return items.value.filter(item => item.type === 'service' && !isFacilityRepair(item))
  })

  function categoryOf(item) { return complaintCategory(item.type, item.description, item.service_kind) }
  function roomOf(item) { return item.context_snapshot?.room_name || (item.room_id ? `空间#${item.room_id}` : '未关联空间') }
  function titleOf(item) {
    const repair = parseRepair(item.description)
    if (repair) return `${repair.faultType || '设施'}故障`
    if (item.service_kind === 'other_service' && item.service_topic) return item.service_topic
    const first = String(item.description || '').split(/\r?\n/).find(line => line.trim() && !line.startsWith('【')) || '求助与投诉'
    return first.length > 24 ? first.slice(0, 24) + '…' : first
  }
  function timeOf(item) {
    return formatCampusDateTime(item.submitted_at)
  }

  function selectCategory(key) {
    if (loading.value) return
    category.value = key
    filters.value = { ...filters.value, type: key === 'occupation' ? 'occupation' : (key === 'facility' || key === 'other') ? 'service' : '' }
    pager.apply()
  }

  async function selectItem(item) {
    selectedId.value = item.id
    const ticket = ++detailSequence
    detailLoading.value = true
    detailError.value = ''
    detail.value = null
    try {
      const response = await getComplaint(item.id)
      if (!alive || ticket !== detailSequence) return
      if (response.data?.id !== item.id) throw new Error('详情返回不完整')
      detail.value = response.data
    } catch (failure) {
      if (alive && ticket === detailSequence) detailError.value = failure.message
    } finally {
      if (alive && ticket === detailSequence) detailLoading.value = false
    }
  }

  function closeDetail() {
    selectedId.value = null
    detail.value = null
    detailError.value = ''
    // 取消在途详情的加载状态：sequence 递增后响应会被丢弃，避免一直停在「正在读取」
    detailLoading.value = false
    detailSequence++
  }

  function created(id) {
    formOpen.value = false
    audience.value = 'mine'
    return load().then(() => {
      const target = items.value.find(item => item.id === id)
      if (target) selectItem(target)
    })
  }

  function toggleForm() {
    if (!formOpen.value) audience.value = 'mine'
    formOpen.value = !formOpen.value
  }

  function showAudience(value) {
    if (audience.value === value) return
    audience.value = value
    if (value === 'campus') void campusPager.refresh()
  }

  // 选中项跟随当前分类的可见记录：分类下没有记录时清空右侧详情，而不是保留别的分类的记录
  watch(visibleItems, (value) => {
    if (!value.length) { closeDetail(); return }
    if (!selectedId.value || !value.some(item => item.id === selectedId.value)) selectItem(value[0])
  }, { immediate: true })

  watch(() => route.query, (query) => {
    if (query.reservation_id || query.type) {
      audience.value = 'mine'
      formOpen.value = true
    }
  }, { immediate: true })

  function dispose() {
    alive = false
    detailSequence++
    pager.dispose()
    campusPager.dispose()
  }

  return {
    pager,
    campusPager,
    campusItems,
    campusLoading,
    campusLoaded,
    campusError,
    campusSnapshot,
    audience,
    fields,
    items,
    loading,
    loaded,
    error,
    filters,
    snapshot,
    snapshotQuery,
    formOpen,
    category,
    selectedId,
    detail,
    detailLoading,
    detailError,
    categories,
    visibleItems,
    categoryOf,
    roomOf,
    titleOf,
    timeOf,
    selectCategory,
    selectItem,
    closeDetail,
    created,
    toggleForm,
    showAudience,
    load,
    targetClock,
    dispose
  }
}
