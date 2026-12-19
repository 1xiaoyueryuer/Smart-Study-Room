import { ref } from 'vue'
import { windowKey } from './availabilitySelection.js'
import { minuteValue, minuteText, validateAvailabilitySnapshot } from './bookingPolicy.js'

export function useBookingSeatQuery({
  roomId,
  date,
  policy,
  strategy,
  searchStart,
  durationInput,
  eligibilityLoading,
  restricted,
  submitting,
  validateSearchCriteria,
  getAvailability,
  isAlive,
  notify,
  setTimeoutFn,
  clearTimeoutFn
}) {
  const room = ref(null)
  const seats = ref([])
  const loading = ref(false)
  const selected = ref(null)
  const selectedWindow = ref(null)
  const results = ref([])
  const availability = ref(null)
  const filterApplied = ref(false)
  const queryDirty = ref(true)
  const mapError = ref(false)
  const mapErrorText = ref('')
  const inputError = ref('')
  const start = ref('')
  const end = ref('')
  const hoverTip = ref(null)
  const timers = {
    set: setTimeoutFn ? (callback, delay) => setTimeoutFn(callback, delay) : (callback, delay) => setTimeout(callback, delay),
    clear: clearTimeoutFn ? timer => clearTimeoutFn(timer) : timer => clearTimeout(timer)
  }
  let mapRequest = 0
  let seatSearchTimer

  function hasSearchInputs() {
    return Boolean(searchStart.value.trim() && durationInput.value.trim())
  }

  function clearSelection() {
    selected.value = null
    selectedWindow.value = null
    start.value = ''
    end.value = ''
  }

  function hasWindows(seat) {
    const windows = filterApplied.value && !queryDirty.value ? seat?.matching_windows : seat?.all_windows
    return Array.isArray(windows) && windows.length > 0
  }

  function invalidateQuery() {
    timers.clear(seatSearchTimer)
    mapRequest++
    queryDirty.value = true
    loading.value = false
    clearSelection()
    results.value = []
    availability.value = null
    hoverTip.value = null
    inputError.value = ''
    mapError.value = false
    mapErrorText.value = ''
  }

  function refreshSeatMap(preserveSelection = false) {
    timers.clear(seatSearchTimer)
    if (!roomId.value || !date.value || !policy.value) return
    if (!hasSearchInputs() || eligibilityLoading.value || restricted.value) return loadInitialLayout()
    return loadAvailability(preserveSelection)
  }

  function queueSeatSearch() {
    timers.clear(seatSearchTimer)
    seatSearchTimer = timers.set(() => {
      if (!submitting.value && !eligibilityLoading.value && !restricted.value) void refreshSeatMap()
    }, 350)
  }

  function changeSearchInput(field, value) {
    if (submitting.value || field.value === value) return
    const hadSearchInputs = hasSearchInputs()
    field.value = value
    if (!hadSearchInputs && !hasSearchInputs()) return
    invalidateQuery()
    if (hasSearchInputs()) queueSeatSearch()
    else void refreshSeatMap()
  }

  function changeDuration(value) { changeSearchInput(durationInput, value) }
  function changeSearchStart(value) { changeSearchInput(searchStart, value) }

  function currentQueryMatches(query) {
    if (roomId.value !== query.room_id || date.value !== query.date || strategy.value !== query.strategy) return false
    try {
      const { startTime, learningMinutes } = validateSearchCriteria()
      return startTime === query.filter_start_time && learningMinutes === query.learning_minutes
    } catch {
      return false
    }
  }

  function chooseWindow(window) {
    if (queryDirty.value || loading.value || mapError.value || submitting.value || eligibilityLoading.value || restricted.value || !room.value?.enabled) return
    const seat = seats.value.find(item => item.id === window.seat_id && item.status === 'available')
    const actual = seat?.matching_windows?.find(item => windowKey(item) === windowKey(window))
    if (!actual) return
    selected.value = seat
    selectedWindow.value = actual
    inputError.value = ''
    start.value = actual.suggested_start
    end.value = actual.suggested_end
  }

  async function loadInitialLayout() {
    const requestId = ++mapRequest
    if (!roomId.value || !date.value) return
    loading.value = true
    queryDirty.value = true
    mapError.value = false
    mapErrorText.value = ''
    try {
      if (!policy.value?.dates.includes(date.value)) throw new Error('这一天已不能预约。')
      const response = await getAvailability(roomId.value, date.value, 'earliest')
      if (!isAlive() || requestId !== mapRequest) return
      const value = response.data
      if (roomId.value !== value?.room?.id || date.value !== value?.date || !Array.isArray(value?.seats) || value.seats.some(seat => !Array.isArray(seat.all_windows))) throw new Error('暂时无法显示座位图。')
      filterApplied.value = false
      room.value = value.room
      seats.value = value.seats
      results.value = []
      availability.value = value
    } catch {
      if (isAlive() && requestId === mapRequest) {
        mapError.value = true
        mapErrorText.value = '暂时无法显示座位图。'
      }
    } finally {
      if (isAlive() && requestId === mapRequest) loading.value = false
    }
  }

  async function loadAvailability(preserveSelection = false) {
    if (eligibilityLoading.value || restricted.value) return
    const requestId = ++mapRequest
    const query = { roomId: roomId.value, date: date.value, strategy: strategy.value, requiredMinutes: null }
    let criteria
    try {
      criteria = validateSearchCriteria()
      inputError.value = ''
    } catch (failure) {
      inputError.value = failure.message
      loading.value = false
      queryDirty.value = true
      clearSelection()
      return
    }
    const previous = preserveSelection === true && selectedWindow.value
      ? { key: windowKey(selectedWindow.value), start: start.value, end: end.value }
      : null
    clearSelection()
    results.value = []
    hoverTip.value = null
    if (!query.roomId || !query.date) {
      loading.value = false
      return
    }
    loading.value = true
    queryDirty.value = true
    mapError.value = false
    mapErrorText.value = ''
    inputError.value = ''
    try {
      if (!policy.value?.dates.includes(query.date)) throw new Error('这一天已不能预约。')
      query.requiredMinutes = query.strategy === 'duration' ? criteria.learningMinutes : null
      query.learningMinutes = criteria.learningMinutes
      query.startTime = criteria.startTime
      const response = await getAvailability(query.roomId, query.date, query.strategy, query.requiredMinutes, query.startTime, query.learningMinutes)
      if (!isAlive() || requestId !== mapRequest || !currentQueryMatches({room_id: query.roomId, date: query.date, strategy: query.strategy, filter_start_time: query.startTime, learning_minutes: query.learningMinutes})) return
      const value = response.data
      if (!value || value.room?.id !== query.roomId || value.date !== query.date || value.strategy !== query.strategy || value.required_minutes !== query.requiredMinutes || value.learning_minutes !== query.learningMinutes || value.start_time !== query.startTime || value.campus_zone !== 'Asia/Shanghai' || !value.server_now || !value.computed_at || !Array.isArray(value.seats) || !Array.isArray(value.results) || value.seats.some(seat => !Array.isArray(seat.available_windows) || !Array.isArray(seat.all_windows) || !Array.isArray(seat.matching_windows))) throw new Error('连续空档响应不完整，请重新查询')
      try {
        validateAvailabilitySnapshot(query.date, criteria.startTime, criteria.learningMinutes, value)
      } catch (failure) {
        room.value = value.room
        seats.value = value.seats
        results.value = []
        availability.value = value
        filterApplied.value = false
        clearSelection()
        inputError.value = failure.message.replace('当前服务端时刻', '当前时间').replace('请调整后重新查询', '请选择更晚的开始时间')
        queryDirty.value = true
        mapError.value = false
        mapErrorText.value = ''
        return
      }
      const windows = value.seats.flatMap(seat => seat.matching_windows)
      const keys = new Set(windows.map(windowKey))
      const byKey = new Map(windows.map(window => [windowKey(window), window]))
      if (windows.length !== value.results.length || keys.size !== windows.length || value.results.some(window => !keys.has(windowKey(window)) || ['duration_minutes','wait_minutes','seat_no','row_no','col_no','suggested_start','suggested_end'].some(key => window[key] !== byKey.get(windowKey(window))[key])) || value.seats.some(seat => seat.all_windows.some(window => window.seat_id !== seat.id || window.room_id !== query.roomId || minuteValue(window.available_end, true) - minuteValue(window.available_start) !== window.duration_minutes || !Number.isInteger(window.wait_minutes) || window.wait_minutes < 0) || seat.matching_windows.some(window => window.seat_id !== seat.id || window.room_id !== query.roomId || window.duration_minutes < query.learningMinutes || minuteValue(window.suggested_start) < minuteValue(query.startTime) || minuteValue(window.suggested_end, true) - minuteValue(window.suggested_start) !== query.learningMinutes || minuteValue(window.suggested_end, true) > minuteValue(window.available_end, true)))) throw new Error('图与列表空档数据不一致，请重新查询')
      // 本页流程要求严格从所选开始时间起连续满足学习时长；后端“可稍晚开始”的候选不进入可选集合。
      const requestedEnd = minuteText(minuteValue(query.startTime) + query.learningMinutes)
      for (const seat of value.seats) seat.matching_windows = seat.matching_windows.filter(window => window.suggested_start === query.startTime && window.suggested_end === requestedEnd)
      value.results = value.results.filter(window => window.suggested_start === query.startTime && window.suggested_end === requestedEnd)
      queryDirty.value = false
      filterApplied.value = true
      room.value = value.room
      seats.value = value.seats
      results.value = value.results
      availability.value = value
      if (previous) {
        const window = results.value.find(item => windowKey(item) === previous.key)
        if (window && room.value.enabled) {
          selected.value = seats.value.find(item => item.id === window.seat_id && item.status === 'available') || null
          if (selected.value) {
            selectedWindow.value = window
            start.value = previous.start
            end.value = previous.end
          }
        }
        if (!selectedWindow.value) notify?.('原座位在这段时间已不可选，请换个座位。')
      }
    } catch {
      if (isAlive() && requestId === mapRequest) {
        mapError.value = true
        mapErrorText.value = '暂时查不到可用座位。'
        clearSelection()
        if (previous) {
          start.value = previous.start
          end.value = previous.end
        }
      }
    } finally {
      if (isAlive() && requestId === mapRequest) loading.value = false
    }
  }

  function dispose() {
    timers.clear(seatSearchTimer)
    mapRequest++
    hoverTip.value = null
  }

  return {
    room,
    seats,
    loading,
    selected,
    selectedWindow,
    results,
    availability,
    filterApplied,
    queryDirty,
    mapError,
    mapErrorText,
    inputError,
    start,
    end,
    hoverTip,
    hasSearchInputs,
    clearSelection,
    hasWindows,
    invalidateQuery,
    refreshSeatMap,
    queueSeatSearch,
    changeDuration,
    changeSearchStart,
    currentQueryMatches,
    chooseWindow,
    loadInitialLayout,
    loadAvailability,
    dispose
  }
}
