import { computed, ref } from 'vue'
import { shortfallText, buildBrowseWindowRows } from './availabilitySelection.js'
import { seatType, zoneName, getWindowSides, seatPreferenceCount, matchesSeatPreferences } from '../components/seat3d/seatPresentation.js'

export function useBookingSeatPresentation({
  room,
  seats,
  results,
  availability,
  selected,
  start,
  end,
  restricted,
  queryDirty,
  filterApplied,
  submitting,
  eligibilityLoading,
  loading,
  hasWindows,
  hoverTip
}) {
  const preferences = ref([])
  const preferenceOptions = [{ value: 'window', label: '靠窗' }, { value: 'power', label: '插座' }]
  function togglePreference(value) {
    if (submitting.value) return
    preferences.value = preferences.value.includes(value) ? preferences.value.filter(item => item !== value) : [...preferences.value, value]
  }
  function clearPreferences() {
    preferences.value = []
  }
  function isPreferredSeat(seat) { return matchesSeatPreferences(seat, preferences.value) }

  const seatById = computed(() => new Map(seats.value.map(seat => [seat.id, seat])))
  const browseWindows = computed(() => buildBrowseWindowRows(seats.value, room.value?.enabled))
  const readOnlyBrowse = computed(() => restricted.value || queryDirty.value || !filterApplied.value)
  const rankedResults = computed(() => {
    if (!preferences.value.length) return results.value
    return [...results.value].sort((left, right) => seatPreferenceCount(seatById.value.get(right.seat_id), preferences.value) - seatPreferenceCount(seatById.value.get(left.seat_id), preferences.value))
  })
  const shortfall = computed(() => shortfallText(availability.value?.learning_minutes, start.value, end.value))

  const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${room.value?.seat_cols || 8}, minmax(76px, 1fr))`,
    gap: '10px'
  }))
  const frameStyle = computed(() => {
    const cols = room.value?.seat_cols || 8
    const contentMin = cols * 76 + (cols - 1) * 10 + 24 + 36
    return { minWidth: `${Math.max(480, contentMin)}px` }
  })
  const windowSides = computed(() => getWindowSides(room.value, seats.value))

  function nearWindowSide(s) {
    const sides = windowSides.value
    const rows = room.value?.seat_rows || 0
    const cols = room.value?.seat_cols || 0
    if (sides.right && s.col_no === cols) return 'seat-near-window-right'
    if (sides.left && s.col_no === 1) return 'seat-near-window-left'
    if (sides.top && s.row_no === 1) return 'seat-near-window-top'
    if (sides.bottom && s.row_no === rows) return 'seat-near-window-bottom'
    return ''
  }

  function seatClass(s) {
    let cls
    if (!room.value?.enabled || s.status !== 'available') cls = 'seat seat-disabled'
    else if (!hasWindows(s)) cls = 'seat seat-filtered-out'
    else if (selected.value?.id === s.id) cls = 'seat seat-selected'
    else cls = 'seat seat-free'
    if (!queryDirty.value && isPreferredSeat(s) && s.status === 'available' && hasWindows(s)) cls += ' seat-preferred'
    if (s.near_window) {
      const side = nearWindowSide(s)
      if (side) cls += ' ' + side
    }
    return cls
  }

  function seatTip(s) {
    const free = s.all_windows || s.available_windows || []
    const conflict = filterApplied.value && !queryDirty.value && s.status === 'available' && !hasWindows(s) ? ' · 所选时段已有预约或不连续' : ''
    return `${s.seat_no} · ${seatType(s)} · ${zoneName[s.zone] || s.zone}${s.near_window ? ' · 靠窗' : ''}${s.has_power ? ' · 插座' : ''} · ${s.row_no}行${s.col_no}列${s.resource_reason ? ' · 原因：' + s.resource_reason : ''}${s.closed_reasons?.length ? ' · ' + s.closed_reasons.join('；') : ''} · ${free.length ? `全部空闲时段：${free.map(item => `${item.available_start}–${item.available_end}`).join('、')}` : '无空闲时段'}${s.status !== 'available' ? ' · ' + (s.status === 'maintenance' ? '维护中' : '停用') : ''}${conflict}`
  }

  function onGridOver(e) {
    const seatEl = e.target.closest('.seat')
    if (!seatEl) return
    const s = seats.value.find((x) => String(x.id) === seatEl.dataset.id)
    if (!s) return
    const rect = seatEl.getBoundingClientRect()
    hoverTip.value = {
      text: seatTip(s),
      x: Math.min(Math.max(rect.left + rect.width / 2, 90), window.innerWidth - 90),
      y: rect.top
    }
  }
  function onGridLeave() {
    hoverTip.value = null
  }

  function seatDisabled(s) {
    return eligibilityLoading.value || restricted.value || !room.value?.enabled || !hasWindows(s) || s.status !== 'available' || loading.value || submitting.value || queryDirty.value
  }

  return {
    preferences,
    preferenceOptions,
    togglePreference,
    clearPreferences,
    isPreferredSeat,
    seatById,
    browseWindows,
    readOnlyBrowse,
    rankedResults,
    shortfall,
    gridStyle,
    frameStyle,
    windowSides,
    seatClass,
    seatTip,
    seatDisabled,
    onGridOver,
    onGridLeave
  }
}
