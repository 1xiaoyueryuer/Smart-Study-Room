import { computed, ref } from 'vue'

export function useHomeReservations({ auth, listMyReservations, listNotifications }) {
  // 本人最近一条有效预约：报告只要求本人记录，不做学习时长/排名等个人统计。
  const reservations = ref([])
  const reservationsLoading = ref(false)
  const reservationsError = ref('')
  const activeReservations = computed(() => reservations.value.filter(row => ['pending','checked_in'].includes(row.status)))

  // 学生个人概览指标
  const pendingCount = computed(() => reservations.value.filter(row => row.status === 'pending').length)
  const checkedInCount = computed(() => reservations.value.filter(row => row.status === 'checked_in').length)
  const completedCount = computed(() => reservations.value.filter(row => row.status === 'completed').length)
  const totalCount = computed(() => reservations.value.length)

  // 管理取消登录提示卡：只展示服务端真实通知，不伪造确认状态。
  const cancellations = ref([])
  async function loadCancellations() {
    if (!auth.isOrdinary) return
    try {
      const response = await listNotifications({ page: 1, page_size: 3, type: 'management_cancelled' })
      cancellations.value = (response.data?.items || []).filter(item => item.type === 'management_cancelled')
    } catch { cancellations.value = [] }
  }

  async function loadReservations() {
    if (!auth.isOrdinary) return
    reservationsLoading.value = true
    reservationsError.value = ''
    try {
      const response = await listMyReservations({ page: 1, page_size: 20 })
      reservations.value = response.data?.items || []
    } catch (error) {
      reservationsError.value = error.message
    } finally {
      reservationsLoading.value = false
    }
  }

  return {
    reservations,
    reservationsLoading,
    reservationsError,
    activeReservations,
    pendingCount,
    checkedInCount,
    completedCount,
    totalCount,
    cancellations,
    loadReservations,
    loadCancellations
  }
}
