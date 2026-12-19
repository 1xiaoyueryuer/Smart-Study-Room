import { computed, ref } from 'vue'
import { validOverview, ratioText } from './statsForm.js'
import { formatCampusDateTime } from './campusDateTime.js'

export function useHomeStats({ auth, createStatsRefresh, getOverview }) {
  const statsOverview = ref(null)
  const statsError = ref('')
  const statsLoading = ref(false)
  const statsVisible = ref(true)

  const openAvailableSeats = computed(() => statsOverview.value?.current.open_available_seats ?? null)
  const inUseNow = computed(() => statsOverview.value?.current.in_use_now ?? null)
  const complaintTodoCount = computed(() => statsOverview.value?.current.complaint_todo_count ?? null)
  const currentUsageText = computed(() => statsOverview.value ? ratioText(statsOverview.value.current.usage_ratio) : '尚未读取')
  const statsSnapshotText = computed(() => statsOverview.value ? formatCampusDateTime(statsOverview.value.snapshot_at) : '')

  const statsRefresh = createStatsRefresh({ onVisibility: visible => { statsVisible.value = visible }, resources: { overview: {
    read: async () => {
      if (!auth.isAdmin) return null
      const actor = auth.user?.id
      try { const response = await getOverview(); return { actor, data: response.data } }
      catch (error) { if (!auth.isAdmin || auth.user?.id !== actor) return null; throw error }
    },
    success: result => {
      if (!result || !auth.isAdmin || auth.user?.id !== result.actor) return null
      if (!validOverview(result.data)) throw new Error('统计回执不完整，请重新读取')
      statsOverview.value = result.data; return result.data
    },
    failure: error => { statsError.value = error.message || '统计读取失败' },
    loading: value => { statsLoading.value = value; if (value) statsError.value = '' }
  } } })

  function loadStats() {
    if (auth.isAdmin) return statsRefresh.refresh('overview')
  }
  function start() {
    if (auth.isAdmin) {
      statsRefresh.select('overview', {})
      statsRefresh.start()
    }
  }
  function stop() {
    statsRefresh.stop()
  }

  return {
    statsOverview,
    statsError,
    statsLoading,
    statsVisible,
    openAvailableSeats,
    inUseNow,
    complaintTodoCount,
    currentUsageText,
    statsSnapshotText,
    statsRefresh,
    loadStats,
    start,
    stop
  }
}
