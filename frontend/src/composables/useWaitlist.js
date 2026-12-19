import { computed, ref } from 'vue'

export function useWaitlist({ listMyWaitlist, cancelWaitlist, message, confirmDialog, usePagination }) {
  const list = ref([])
  const loading = ref(false)
  const error = ref('')
  const cancelling = ref(null)
  const filterStatus = ref('all')

  const statusMeta = {
    waiting: { text: '历史等待', type: 'warning' },
    promoted: { text: '历史已递补', type: 'success' },
    cancelled: { text: '已取消', type: 'info' },
    expired: { text: '已过期', type: 'info' }
  }
  const zoneName = { quiet: '静音区', regular: '普通区', discussion: '研讨区', computer: '机房区' }

  async function load() {
    loading.value = true
    error.value = ''
    try {
      const resp = await listMyWaitlist()
      list.value = resp.data || []
    } catch (failure) {
      error.value = failure.message
    } finally {
      loading.value = false
    }
  }

  async function doCancel(row) {
    if (cancelling.value !== null) return
    try { await confirmDialog('确认退出这条历史等待记录？停止递补后不会产生新预约。', '退出历史候补', { type: 'warning' }) }
    catch { return }
    cancelling.value = row.id
    error.value = ''
    try {
      await cancelWaitlist(row.id)
      message.success('已退出历史候补')
      await load()
    } catch (failure) { error.value = failure.message }
    finally { cancelling.value = null }
  }

  function prefText(row) {
    const ps = []
    if (row.zone) ps.push(zoneName[row.zone] || row.zone)
    if (row.has_power) ps.push('电源')
    if (row.near_window) ps.push('靠窗')
    return ps.length ? ps.join(' / ') : '不限'
  }

  const buckets = computed(() => {
    const b = { all: list.value.length, waiting: 0, promoted: 0, cancelled: 0, expired: 0 }
    list.value.forEach((r) => { if (b[r.status] !== undefined) b[r.status]++ })
    return b
  })
  const filtered = computed(() => {
    if (filterStatus.value === 'all') return list.value
    return list.value.filter((r) => r.status === filterStatus.value)
  })
  const nav = [
    { key: 'all', label: '全部候补', icon: 'waitlist' },
    { key: 'waiting', label: '历史等待', icon: 'circle-wait' },
    { key: 'promoted', label: '历史已递补', icon: 'circle-success' },
    { key: 'expired', label: '已过期', icon: 'circle-muted' },
    { key: 'cancelled', label: '已取消', icon: 'circle-muted' }
  ]
  const { page, pages, pageItems } = usePagination(filtered, filterStatus)

  return {
    list, loading, error, cancelling, filterStatus, statusMeta, zoneName,
    buckets, filtered, nav, page, pages, pageItems,
    load, doCancel, prefText
  }
}
