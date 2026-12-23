import { computed, nextTick, ref } from 'vue'
import { overviewChartOptions, heatChartOption, roomBarOption } from './statsCharts.js'

export function useAnalyticsCharts({
  overview, heatmap, roomId, date, rooms, chartTab, themeStore,
  getOverview, validOverview, echarts, motionMedia,
  getHeatEl, getTrendEl, getPeakEl, getTopEl, getRoomBarEl
}) {
  let heatChart, trendChart, peakChart, topChart, roomBarChart
  const roomBars = ref([]), roomBarsLoading = ref(false), roomBarsError = ref('')
  let roomBarSequence = 0
  const disposed = ref(false)
  const animateCharts = () => !motionMedia.matches
  const CHART = computed(() => { const dark = themeStore.isDark; return { axisLine: dark ? '#33453a' : '#d7cab2', splitLine: dark ? '#24312a' : '#efe7d8', label: dark ? '#8d9c90' : '#7b877d', title: dark ? '#f1f5ee' : '#4f5f54', tooltipBg: dark ? '#1a241e' : '#23372d', heatRange: dark ? ['#202c25', '#7fb391'] : ['#f3ecdd', '#2f5d46'], heatBorder: dark ? '#1a241e' : '#fffdf8' } })
  function createChart(element, height = 320) { if (!element?.clientWidth) return null; return echarts.init(element, null, { width: element.clientWidth, height: element.clientHeight || height }) }
  async function renderOverview() {
    const data = overview.value
    if (!data) return
    await nextTick()
    if (disposed.value || data !== overview.value) return
    const options = overviewChartOptions(data, CHART.value, animateCharts())
    if (!trendChart) trendChart = createChart(getTrendEl())
    if (!peakChart) peakChart = createChart(getPeakEl())
    if (!topChart) topChart = createChart(getTopEl(), 340)
    trendChart?.setOption(options.trend, true); peakChart?.setOption(options.peak, true); topChart?.setOption(options.top, true)
    resizeAll()
  }
  async function renderHeatmap() {
    const data = heatmap.value
    if (!data) return
    await nextTick()
    if (disposed.value || data !== heatmap.value) return
    if (!heatChart) heatChart = createChart(getHeatEl(), 380)
    heatChart?.setOption(heatChartOption(data, CHART.value, animateCharts()), true)
    resizeAll()
  }
  async function loadRoomBars() {
    const sequence = ++roomBarSequence
    const targets = (roomId.value ? rooms.value.filter(room => room.id === roomId.value) : rooms.value.filter(room => room.enabled !== false))
    roomBarsLoading.value = true; roomBarsError.value = ''
    try {
      const settled = await Promise.allSettled(targets.map(async room => {
        const query = { room_id: room.id, ...(date.value ? { date: date.value } : {}) }
        const { data } = await getOverview(query)
        if (!validOverview(data, query)) throw new Error(`${room.name} 统计回执不完整`)
        return { id: room.id, name: room.name, usage_seconds: data.day.usage_seconds, checkin_count: data.day.checkin_count, created_count: data.day.created_count, snapshot_at: data.snapshot_at, selected_date: data.scope.selected_date }
      }))
      if (disposed.value || sequence !== roomBarSequence) return
      roomBars.value = settled.filter(result => result.status === 'fulfilled').map(result => result.value)
      const failed = settled.filter(result => result.status === 'rejected')
      if (!roomBars.value.length) roomBarsError.value = '暂时无法加载空间对比'
      else if (failed.length) roomBarsError.value = `${failed.length} 个空间的数据暂时无法加载`
      await renderRoomBars()
    } finally { if (!disposed.value && sequence === roomBarSequence) roomBarsLoading.value = false }
  }
  async function renderRoomBars() {
    await nextTick()
    if (disposed.value || !getRoomBarEl()?.clientWidth) return
    if (!roomBarChart) roomBarChart = echarts.init(getRoomBarEl(), null, { width: getRoomBarEl().clientWidth, height: getRoomBarEl().clientHeight || 340 })
    roomBarChart.setOption(roomBarOption(roomBars.value, CHART.value, animateCharts()), true)
    resizeAll()
  }
  function resizeAll() { for (const chart of [heatChart, trendChart, peakChart, topChart, roomBarChart]) { const element = chart?.getDom(); if (element?.clientWidth && element.clientHeight) chart.resize({ width: element.clientWidth, height: element.clientHeight }) } }
  function redraw() { renderOverview(); renderHeatmap(); if (chartTab.value === 'rooms') loadRoomBars() }
  function dispose() {
    disposed.value = true
    ++roomBarSequence
    for (const chart of [heatChart, trendChart, peakChart, topChart, roomBarChart]) chart?.dispose()
  }
  return {
    roomBars, roomBarsLoading, roomBarsError, disposed,
    loadRoomBars, renderOverview, renderHeatmap, renderRoomBars, resizeAll, redraw, dispose
  }
}
