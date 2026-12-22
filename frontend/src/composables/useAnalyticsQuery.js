import { computed, ref } from 'vue'
import { statsQuery, validOverview, validHeatmap, usageHours } from './statsForm.js'
import { formatCampusDateTime } from './campusDateTime.js'

export function useAnalyticsQuery({ getRooms, getOverview, getHeatmap, createStatsRefresh, renderOverview, renderHeatmap }) {
  const rooms = ref([]), roomsError = ref(''), roomId = ref(null), date = ref(''), formError = ref('')
  const roomOptions = computed(() => [{ id: null, name: '全校' }, ...rooms.value])
  const overview = ref(null), heatmap = ref(null), overviewError = ref(''), heatError = ref('')
  const overviewLoading = ref(false), heatLoading = ref(false), attemptedQuery = ref(null), heatQuery = ref(null), statsVisible = ref(true)
  let disposed = false, selectionSequence = 0, roomsRequest = 0, heatCompletion = Promise.resolve(null), autoDate = null

  function roomName(id) {
    return id ? rooms.value.find(room => room.id === id)?.name ?? `空间 #${id}` : '全校'
  }
  const scopeText = computed(() => overview.value ? `${roomName(overview.value.scope.room_id)} · ${overview.value.scope.selected_date}` : '')
  const attemptedText = computed(() => attemptedQuery.value ? `${roomName(attemptedQuery.value.room_id)} · ${attemptedQuery.value.date || '今天'}` : '')
  const heatAttemptedText = computed(() => heatQuery.value ? `${roomName(heatQuery.value.room_id)} · ${heatQuery.value.date}` : attemptedText.value)
  const dayMetrics = computed(() => overview.value ? [
    { label: '新建预约', value: overview.value.day.created_count },
    { label: '取消预约', value: overview.value.day.cancelled_count },
    { label: '签到人次', value: overview.value.day.checkin_count },
    { label: '使用时长（人·小时）', text: usageHours(overview.value.day.usage_seconds).toFixed(2) },
    { label: '有效违规', value: overview.value.day.active_violation_count }
  ] : [])
  function snapshotText(value) { return value ? formatCampusDateTime(value) : '尚未读取' }

  async function loadRooms() {
    const sequence = ++roomsRequest; roomsError.value = ''
    try { const response = await getRooms(); if (disposed || sequence !== roomsRequest) return; rooms.value = response.data || [] }
    catch (error) { if (!disposed && sequence === roomsRequest) roomsError.value = error.message || '空间读取失败' }
  }

  function selectHeat(query) {
    heatQuery.value = query ? { ...query } : null
    heatCompletion = statsRefresh.select('heat', query, { refresh: false })
    return heatCompletion
  }

  const statsRefresh = createStatsRefresh({ onVisibility: visible => { statsVisible.value = visible }, resources: {
    overview: {
      read: query => getOverview(query),
      success: async (response, query) => {
        if (!validOverview(response.data, query)) throw new Error('统计回执不完整或与查询不符，请重新读取')
        overview.value = response.data
        // An omitted date remains server-campus-today on later refreshes and midnight rollover.
        if (!query.date) { const selected = response.data.scope.selected_date; if (!date.value || date.value === autoDate) date.value = selected; autoDate = selected; if (query.room_id) selectHeat({ ...query, date: selected }) }
        await renderOverview(); return response.data
      },
      failure: error => { overviewError.value = error.message || '统计读取失败' },
      loading: value => { overviewLoading.value = value; if (value) overviewError.value = '' }
    },
    heat: {
      read: query => getHeatmap(query.room_id, query.date),
      success: async (response, query) => { if (!validHeatmap(response.data, query)) throw new Error('热力图回执不完整或与查询不符，请重新读取'); heatmap.value = response.data; await renderHeatmap(); return response.data },
      failure: error => { heatError.value = error.message || '热力图读取失败' },
      loading: value => { heatLoading.value = value; if (value) heatError.value = '' }
    }
  } })

  async function applyQuery(query) {
    const selection = ++selectionSequence
    attemptedQuery.value = { ...query }; overviewError.value = ''; heatError.value = ''
    const completion = statsRefresh.select('overview', query)
    const initialHeat = selectHeat(query.room_id && query.date ? query : null)
    if (query.room_id && query.date) await statsRefresh.refresh('heat')
    const result = await completion
    if (disposed || selection !== selectionSequence) return
    if (query.room_id && !query.date && result) await heatCompletion
    else await initialHeat
  }
  function applyFilters() { formError.value = ''; try { return applyQuery(statsQuery({ room_id: roomId.value, date: date.value })) } catch (error) { formError.value = error.message } }
  function retryOverview() { return statsRefresh.refresh('overview') }
  function retryHeat() { return statsRefresh.refresh('heat') }

  function dispose() {
    disposed = true
    ++selectionSequence
    ++roomsRequest
    statsRefresh.stop()
  }

  return {
    rooms, roomsError, roomOptions, roomId, date, formError,
    overview, heatmap, overviewError, heatError, overviewLoading, heatLoading,
    attemptedQuery, heatQuery, statsVisible,
    scopeText, attemptedText, heatAttemptedText, dayMetrics, snapshotText,
    statsRefresh, loadRooms, selectHeat, applyQuery, applyFilters, retryOverview, retryHeat, dispose
  }
}
