<script setup>
import { h, ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteUpdate, useRoute } from 'vue-router'
import SeatExplorer from '../components/seat3d/SeatExplorer.vue'
import BookingConfirmationSummary from '../components/BookingConfirmationSummary.vue'
import { seatType, zoneName, getWindowSides, seatPreferenceCount, matchesSeatPreferences } from '../components/seat3d/seatPresentation'
import { message, confirmDialog } from '../components/ui/feedback'
import { getRooms } from '../api/room'
import { createReservation, getBookingPolicy } from '../api/reservation'
import { getAvailability } from '../api/availability'
import { getBookingEligibility } from '../api/restriction'
import { windowKey, validateWindowSlot, shortfallText, buildBrowseWindowRows } from '../composables/availabilitySelection.js'
import { MISSING_LOCATION, locationValue, locationOptions, bookingZone, findRoomInZone } from '../composables/bookingLocation.js'
import { bookingRestrictionDetails, validEligibility } from '../composables/restrictionForm.js'
import BookingRestrictionNotice from '../components/BookingRestrictionNotice.vue'
import BookingLocationBar from '../components/BookingLocationBar.vue'
import BookingFilterPanel from '../components/BookingFilterPanel.vue'
import BookingSeatCard from '../components/BookingSeatCard.vue'
import { useBookingEligibility } from '../composables/useBookingEligibility.js'
import { useBookingSeatQuery } from '../composables/useBookingSeatQuery.js'
import SButton from '../components/ui/SButton.vue'
import SDialog from '../components/ui/SDialog.vue'
import RoomReviewsView from './RoomReviewsView.vue'
import SBanner from '../components/ui/SBanner.vue'
import { minuteValue, normalizeStartTime, parseLearningDuration, serverStartMinute } from '../composables/bookingPolicy.js'

// ---- 条件区状态 ----
const route = useRoute()
const rooms = ref([])
const roomsLoading = ref(false)
const roomsError = ref('')
const zoneNotice = ref('')
let roomsLoaded = false
function floorLabel(value) { if (!value) return ''; return /^[0-9]+$/.test(String(value)) ? `${value}层` : String(value) }
function zoneLabel(room) {
  const zone = bookingZone(room)
  return zone ? `${zone}区` : (room?.name || '区域')
}
const selectedBuilding = ref('')
const selectedFloor = ref('')
const buildingOptions = computed(() => {
  const options = locationOptions(rooms.value, 'building', '楼栋未登记', value => value)
  return options.length ? options : [{ value: '', label: '全部空间' }]
})
const floorOptions = computed(() => {
  const buildingRooms = rooms.value.filter(room => locationValue(room.building) === selectedBuilding.value)
  return locationOptions(buildingRooms, 'floor', '楼层未登记', floorLabel)
})
const zoneRooms = computed(() => rooms.value.filter(room =>
  locationValue(room.building) === selectedBuilding.value && locationValue(room.floor) === selectedFloor.value
))
const zoneOptions = computed(() => zoneRooms.value.map(room => ({ value: room.id, label: locationValue(room.floor) === MISSING_LOCATION ? room.name : zoneLabel(room) })))
function selectLocation(zone) {
  zoneNotice.value = ''
  const target = findRoomInZone(rooms.value, zone)
  if (target) {
    selectedBuilding.value = locationValue(target.building)
    selectedFloor.value = locationValue(target.floor)
    setRoom(target.id)
    return
  }

  if (!buildingOptions.value.some(option => option.value === selectedBuilding.value)) selectedBuilding.value = buildingOptions.value[0]?.value ?? ''
  if (!floorOptions.value.some(option => option.value === selectedFloor.value)) selectedFloor.value = floorOptions.value[0]?.value ?? ''
  if (zone !== undefined) {
    const label = typeof zone === 'string' && /^[A-D]$/i.test(zone) ? `${zone.toUpperCase()}区` : '链接中的区域'
    zoneNotice.value = `未找到${label}，请选择其他区域。`
    setRoom(null)
  } else if (!zoneRooms.value.some(room => room.id === roomId.value)) {
    setRoom(zoneRooms.value[0]?.id ?? null)
  }
}
function pickBuilding(value) {
  if (submitting.value || selectedBuilding.value === value) return
  selectedBuilding.value = value
  selectedFloor.value = floorOptions.value[0]?.value ?? ''
  const first = zoneRooms.value[0]
  return pickRoom(first?.id ?? null)
}
function pickFloor(value) {
  if (submitting.value || selectedFloor.value === value) return
  selectedFloor.value = value
  const first = zoneRooms.value[0]
  return pickRoom(first?.id ?? null)
}
const roomId = ref(null)
const selectedRoom = computed(() => zoneRooms.value.find(item => item.id === roomId.value))
const showRoomReviews = ref(false)
const submitting = ref(false)
const strategy = ref('duration'), durationInput = ref(''), searchStart = ref('')
const hasSearchInputs = computed(() => Boolean(searchStart.value.trim() && durationInput.value.trim()))
// 座位偏好是时间与时长满足后的次级排序条件，不隐藏任何可约座位。
const preferences = ref([])
const preferenceOptions = [{value:'window',label:'靠窗'},{value:'power',label:'插座'}]
function togglePreference(value) {
  if (submitting.value) return
  preferences.value = preferences.value.includes(value) ? preferences.value.filter(item => item !== value) : [...preferences.value, value]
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
const date = ref('')
const timePart = value => String(value).padStart(2, '0')
const openingHour = 8, lastStartHour = 22
const hourOptions = Array.from({ length: lastStartHour - openingHour + 1 }, (_, index) => timePart(index + openingHour))
const minuteOptions = Array.from({ length: 60 }, (_, index) => timePart(index))
const minLearningDuration = 30
const maxDurationHours = lastStartHour - openingHour
const maxLearningDuration = maxDurationHours * 60
const durationHourOptions = Array.from({ length: maxDurationHours + 1 }, (_, index) => timePart(index))
const lastDurationHour = timePart(maxDurationHours)
const presentation = ref('map')
let alive = true, policyRequest = 0, roomsRequest = 0
const policy = ref(null), policyLoading = ref(false), policyError = ref(''), bookingError = ref('')
const checkBookingResult = ref(false)
let seatQuery
const eligibilityState = useBookingEligibility({
  getBookingEligibility,
  validEligibility,
  isAlive: () => alive,
  canRecheck: () => !submitting.value,
  documentRef: document,
  setIntervalFn: setInterval,
  clearIntervalFn: clearInterval,
  onRestricted: () => {
    if (seatQuery) {
      seatQuery.clearSelection()
      seatQuery.queryDirty.value = true
    }
  },
  onSettled: () => {
    if (seatQuery && seatQuery.queryDirty.value && hasSearchInputs.value && roomId.value && !restricted.value) seatQuery.queueSeatSearch()
  }
})
const {
  eligibility, eligibilityLoading, eligibilityError, restrictionFailure,
  activeRestrictions, restricted, eligibilityCheckedAt,
  loadEligibility, start: startEligibility, dispose: disposeEligibility
} = eligibilityState
const seatQueryState = useBookingSeatQuery({
  roomId, date, policy, strategy, searchStart, durationInput,
  eligibilityLoading, restricted, submitting,
  validateSearchCriteria, getAvailability,
  isAlive: () => alive,
  notify: text => message.info(text),
  setTimeoutFn: setTimeout,
  clearTimeoutFn: clearTimeout
})
seatQuery = seatQueryState
const {
  room, seats, loading, selected, selectedWindow, results, availability,
  filterApplied, queryDirty, mapError, mapErrorText, inputError,
  start, end, hoverTip, clearSelection, hasWindows, invalidateQuery,
  refreshSeatMap, queueSeatSearch, changeDuration, changeSearchStart,
  currentQueryMatches, chooseWindow, loadInitialLayout, loadAvailability,
  dispose: disposeSeatQuery
} = seatQueryState
function normalizeStartValue(value) { searchStart.value = value }
function normalizeDurationValue(value) { durationInput.value = value }
const dateSelectOptions = computed(() => (policy.value?.dates || []).map(value => {
  const label = dateLabel(value)
  return { value, label: [label.top, label.sub].filter(Boolean).join(' ') }
}))
function setRoom(id) {
  if (roomId.value === id) return
  roomId.value = id
  show3D.value = false
  showRoomReviews.value = false
  room.value = null
  seats.value = []
  invalidateQuery()
}
function pickRoom(id) {
  if (submitting.value || roomId.value === id) return
  zoneNotice.value = ''
  setRoom(id)
  return refreshSeatMap()
}
function pickDate(value) {
  if (submitting.value || date.value === value) return
  date.value = value
  invalidateQuery()
  return refreshSeatMap()
}
function dateLabel(value) {
  const today = policy.value?.campus_today
  const index = (policy.value?.dates || []).indexOf(value)
  const weekday = new Date(value + 'T00:00:00Z').getUTCDay()
  const week = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'][weekday] || ''
  const sub = value ? value.slice(5).replace('-', '/') + ' ' + week : ''
  if (!today) return { top: sub, sub: '' }
  if (value === today) return { top: '今天', sub }
  if (index === 1) return { top: '明天', sub }
  if (index === 2) return { top: '后天', sub }
  return { top: week, sub }
}
async function loadPolicy(initialize = false) {
  const ticket = ++policyRequest
  policyLoading.value = true
  policyError.value = ''
  try {
    const response = await getBookingPolicy()
    if (!alive || ticket !== policyRequest) return false
    const value = response.data
    if (!value || !Array.isArray(value.dates) || !value.dates.includes(value.campus_today) || value.min_duration_minutes !== 30) throw new Error('预约政策返回不完整')
    serverStartMinute(value)
    policy.value = value
    if (initialize) {
      date.value = value.campus_today; clearSelection()
    }
    return true
  } catch {
    if (!alive || ticket !== policyRequest) return false
    policy.value = null
    policyError.value = '暂时无法加载可约日期。'
    return false
  } finally { if (alive && ticket === policyRequest) policyLoading.value = false }
}

async function refreshPolicy() {
  if (submitting.value || policyLoading.value) return
  if (!await loadPolicy(!date.value)) return
  if (!policy.value.dates.includes(date.value)) {
    date.value = policy.value.campus_today
    invalidateQuery()
    message.info('原日期已不能预约，已切换到今天。')
  }
  if (!rooms.value.length) await loadRooms()
  else await refreshSeatMap(true)
}

// ---- 平面图 ----
function validateSearchCriteria() {
  const startTime = normalizeStartTime(searchStart.value)
  const startMinute = minuteValue(startTime)
  if (startMinute < openingHour * 60 || startMinute > lastStartHour * 60) throw new Error('开始时间须在08:00—22:00之间')
  const learningMinutes = parseLearningDuration(durationInput.value, minLearningDuration, maxLearningDuration)
  return { startTime, learningMinutes }
}

const seatPanel = ref(null)
const seatCard = computed(() => seatPanel.value?.seatCard || seatPanel.value?.$el || null)
const explorer = ref(null)
const show3D = ref(false)
function open3D() {
  if (submitting.value || !room.value || loading.value || mapError.value || !seats.value.length) return
  hoverTip.value = null
  show3D.value = true
}

async function loadRooms() {
  const ticket = ++roomsRequest
  roomsLoading.value = true
  roomsError.value = ''
  try {
    const response = await getRooms()
    if (!alive || ticket !== roomsRequest) return
    rooms.value = response.data
    selectLocation(!roomsLoaded || zoneNotice.value ? route.query.zone : undefined)
    roomsLoaded = true
    await refreshSeatMap()
  } catch { if (alive && ticket === roomsRequest) roomsError.value = '暂时无法加载自习室。' }
  finally { if (alive && ticket === roomsRequest) roomsLoading.value = false }
}
// 行列网格（座位区）
const gridStyle = computed(() => ({
  gridTemplateColumns: `repeat(${room.value?.seat_cols || 8}, minmax(76px, 1fr))`,
  gap: '10px'
}))

// 房间框架（墙/窗包裹座位区），最小宽度保证小容器可横向滚动
const frameStyle = computed(() => {
  const cols = room.value?.seat_cols || 8
  const contentMin = cols * 76 + (cols - 1) * 10 + 24 + 36
  return { minWidth: `${Math.max(480, contentMin)}px` }
})

// 靠窗方位：某条边只有当其全部座位连续靠窗时才判定为窗（避免角落座位误判两条边）
const windowSides = computed(() => getWindowSides(room.value, seats.value))

// 靠窗座位旁的窗条方向：仅在该侧边确认为窗时渲染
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

// 座位悬浮提示（共享单例，fixed 定位避免被滚动容器裁剪）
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

function onSeatClick(s) {
  if (queryDirty.value || loading.value || mapError.value || submitting.value || eligibilityLoading.value || restricted.value) return
  if (!room.value?.enabled) { message.info(`空间已停用：${room.value?.resource_reason || '请查看资源说明'}`); return }
  if (s.status !== 'available') {
    message.info(`${s.status === 'maintenance' ? '该座位维护中' : '该座位已停用'}：${s.resource_reason || '未提供原因'}`)
    return
  }
  if (!hasWindows(s)) { message.info((s.closed_reasons || []).join('；') || '该座位在所选日期无满足条件的连续空档'); return }
  if (selected.value?.id !== s.id) clearSelection()
  selected.value = s
  const first = s.matching_windows?.[0] || s.available_windows?.[0]
  if (first) chooseWindow(first)
}

function seatDisabled(s) {
  return eligibilityLoading.value || restricted.value || !room.value?.enabled || !hasWindows(s) || s.status !== 'available' || loading.value || submitting.value || queryDirty.value
}

async function confirmBooking() {
  const selectedSeat = selected.value
  if (eligibilityLoading.value || restricted.value || queryDirty.value || !policy.value || !room.value?.enabled || !selectedSeat || submitting.value || loading.value || mapError.value || !selectedWindow.value || selectedSeat.status !== 'available' || !hasWindows(selectedSeat)) return
  if (selectedWindow.value.seat_id !== selectedSeat.id || selectedWindow.value.room_id !== room.value.id) {
    checkBookingResult.value = false
    bookingError.value = '这个座位已不能预约，请重新选座。'
    return
  }
  const { startTime, learningMinutes } = validateSearchCriteria()
  const attempt = {room_id:room.value.id, seat_id:selectedSeat.id, date:date.value, start_time:start.value, end_time:end.value, filter_start_time:startTime, learning_minutes:learningMinutes, room_name:room.value.name, seat_no:selectedSeat.seat_no, window:{...selectedWindow.value}, computed_at:availability.value?.computed_at, strategy:availability.value?.strategy, required_minutes:availability.value?.required_minutes}
  submitting.value = true
  bookingError.value = ''; restrictionFailure.value = null
  checkBookingResult.value = false
  let reservationRequested = false
  try {
    try {
      const minutes = validateWindowSlot(policy.value,attempt.date,attempt.start_time,attempt.end_time,attempt.window)
      await confirmDialog(h(BookingConfirmationSummary, {
        roomName: attempt.room_name,
        seatNo: attempt.seat_no,
        date: attempt.date,
        start: attempt.start_time,
        end: attempt.end_time,
        minutes
      }), '预约确认', { confirmButtonText: '确认预约', cancelButtonText: '再想想' })
    } catch (failure) {
      if (failure?.message) bookingError.value = failure.message
      return
    }
    if (!alive || !await loadPolicy(false)) return
    validateWindowSlot(policy.value,attempt.date,attempt.start_time,attempt.end_time,attempt.window)
    reservationRequested = true
    const response = await createReservation({ seat_id:attempt.seat_id,date:attempt.date,start_time:attempt.start_time,end_time:attempt.end_time })
    if (!alive) return
    message.success(`预约成功：${response.data.room_name} ${response.data.seat_no}`)
    clearSelection()
    if (currentQueryMatches({room_id:attempt.room_id,date:attempt.date,strategy:attempt.strategy,filter_start_time:attempt.filter_start_time,learning_minutes:attempt.learning_minutes})) await loadAvailability()
    explorer.value?.close()
  } catch (failure) {
    if (!alive) return
    restrictionFailure.value = bookingRestrictionDetails(failure)
    const outcomeUnknown = reservationRequested && (failure.status == null || failure.status === 408 || failure.status >= 500)
    const ownConflict = failure.status === 409 && failure.message === '您在同一时段已有其他预约'
    checkBookingResult.value = outcomeUnknown || ownConflict
    bookingError.value = restrictionFailure.value ? '' : outcomeUnknown ? '暂时无法确认预约结果。请先查看我的预约。' : failure.message
    if (outcomeUnknown) clearSelection()
    if (currentQueryMatches({room_id:attempt.room_id,date:attempt.date,strategy:attempt.strategy,filter_start_time:attempt.filter_start_time,learning_minutes:attempt.learning_minutes})) await loadAvailability(!outcomeUnknown)
  } finally { if (alive) submitting.value = false }
}

// 统计右栏实时数据
const seatStats = computed(() => {
  const total = seats.value.length
  const down = seats.value.filter(seat => !room.value?.enabled || seat.status !== 'available').length
  const free = seats.value.filter(seat => room.value?.enabled && seat.status === 'available' && hasWindows(seat)).length
  return { total, free, occ: total - down - free, down }
})
onBeforeUnmount(() => {
  alive = false; policyRequest++; roomsRequest++
  disposeEligibility()
  disposeSeatQuery()
})

onBeforeRouteUpdate(to => {
  if (submitting.value && to.query.zone !== route.query.zone) return false
})
watch(() => route.query.zone, zone => {
  if (!roomsLoaded) return
  selectLocation(zone)
  void refreshSeatMap()
})

onMounted(async () => {
  startEligibility()
  void loadEligibility()
  if (await loadPolicy(true)) await loadRooms()
})
</script>

<template>
  <div v-reveal class="page-view">
    <header class="view-heading" data-page-title>
      <h1>座位预约</h1>
    </header>
    <BookingRestrictionNotice v-if="restricted" class="booking-restriction-notice" :records="activeRestrictions" :checked-at="eligibilityCheckedAt" />

    <BookingLocationBar
      v-if="policy"
      :selected-building="selectedBuilding"
      :selected-floor="selectedFloor"
      :room-id="roomId"
      :date="date"
      :building-options="buildingOptions"
      :floor-options="floorOptions"
      :zone-options="zoneOptions"
      :date-select-options="dateSelectOptions"
      :submitting="submitting"
      :rooms-loading="roomsLoading"
      @select-building="pickBuilding"
      @select-floor="pickFloor"
      @select-room="pickRoom"
      @select-date="pickDate"
    />

    <!-- 预约条件、紧凑信息条、座位图 -->
    <div class="split booking-split">
    <!-- 筛选与统计操作区 -->
    <div class="split-left">
      <BookingFilterPanel
        :policy="policy"
        :policy-loading="policyLoading"
        :policy-error="policyError"
        :input-error="inputError"
        :rooms-loading="roomsLoading"
        :rooms-error="roomsError"
        :submitting="submitting"
        :search-start="searchStart"
        :duration-input="durationInput"
        :preferences="preferences"
        :preference-options="preferenceOptions"
        :hour-options="hourOptions"
        :minute-options="minuteOptions"
        :duration-hour-options="durationHourOptions"
        :min-learning-duration="minLearningDuration"
        :max-learning-duration="maxLearningDuration"
        :last-duration-hour="lastDurationHour"
        :shortfall="shortfall"
        :eligibility-loading="eligibilityLoading"
        :restricted="restricted"
        :room="room"
        :selected="selected"
        :selected-window="selectedWindow"
        :loading="loading"
        :map-error="mapError"
        :query-dirty="queryDirty"
        @retry-policy="refreshPolicy"
        @retry-rooms="loadRooms"
        @change-start="changeSearchStart"
        @normalize-start="normalizeStartValue"
        @change-duration="changeDuration"
        @normalize-duration="normalizeDurationValue"
        @toggle-preference="togglePreference"
        @clear-preferences="preferences = []"
        @submit="confirmBooking"
      />
      <SBanner v-if="bookingError && !restricted" type="error" :title="bookingError">
        <RouterLink v-if="checkBookingResult" :to="{ name: 'mine' }">查看我的预约</RouterLink>
      </SBanner>
      <SBanner v-if="eligibilityError" type="warning" :title="eligibilityError"><SButton size="sm" :disabled="eligibilityLoading" @click="loadEligibility">重新检查</SButton></SBanner>
    </div>

    <!-- 右栏：座位平面图 -->
    <div class="split-right">
      <BookingSeatCard
        ref="seatPanel"
        :selected-room="selectedRoom"
        :room="room"
        :zone-notice="zoneNotice"
        :map-error="mapError"
        :input-error="inputError"
        :map-error-text="mapErrorText"
        :submitting="submitting"
        :policy-loading="policyLoading"
        :loading="loading"
        :read-only-browse="readOnlyBrowse"
        :browse-windows="browseWindows"
        :has-search-inputs="hasSearchInputs"
        :restricted="restricted"
        :room-id="roomId"
        :date="date"
        :policy="policy"
        :presentation="presentation"
        :ranked-results="rankedResults"
        :results="results"
        :availability="availability"
        :seat-by-id="seatById"
        :selected-window="selectedWindow"
        :seats="seats"
        :selected="selected"
        :query-dirty="queryDirty"
        :frame-style="frameStyle"
        :grid-style="gridStyle"
        :window-sides="windowSides"
        :seat-class="seatClass"
        :seat-tip="seatTip"
        :seat-disabled="seatDisabled"
        :is-preferred-seat="isPreferredSeat"
        @open-reviews="showRoomReviews = true"
        @open-3d="open3D"
        @update:presentation="presentation = $event"
        @refresh="refreshSeatMap(true)"
        @retry-policy="refreshPolicy"
        @choose-window="chooseWindow"
        @grid-over="onGridOver"
        @grid-leave="onGridLeave"
        @seat-click="onSeatClick"
      />
    </div>
  </div>

  <SDialog v-model="showRoomReviews" :title="selectedRoom ? `${selectedRoom.name} · 空间评价` : '空间评价'" width="560px">
    <RoomReviewsView v-if="selectedRoom" :key="selectedRoom.id" :room-id="selectedRoom.id" />
  </SDialog>
  <SeatExplorer v-if="show3D" ref="explorer" :origin="seatCard" :room="room" :seats="seats" :preferences="preferences" :selected-id="selected?.id" :selected-window="selectedWindow" :date="date" :start="start" :end="end" :loading="loading" :submitting="submitting" :browsing-only="readOnlyBrowse" :submit-error="restricted ? '' : bookingError || policyError" :restriction-records="activeRestrictions" :eligibility-checked-at="eligibilityCheckedAt" :policy-ready="!!policy && !policyLoading && !queryDirty" :check-booking-result="checkBookingResult" :shortfall="shortfall" @select="onSeatClick" @submit="confirmBooking" @closed="show3D = false" />

  <!-- 座位悬浮提示 -->
  <Teleport to="body">
    <div
      v-if="hoverTip"
      class="seat-hover-tip"
      :style="{ left: `${hoverTip.x}px`, top: `${hoverTip.y}px` }"
      aria-hidden="true"
    >
      {{ hoverTip.text }}
    </div>
  </Teleport>


  </div>
</template>

<style scoped>
.booking-restriction-notice { margin-bottom: 16px; }
/* 背景层是 z-index:0 的定位元素，正文块同样进入定位层以绘制在其上 */
.view-heading,
.booking-split {
  position: relative;
}
.booking-split { grid-template-columns: 360px minmax(0, 1fr); align-items: stretch; }
.booking-split .split-left { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
@media (max-width: 1100px) { .booking-split { grid-template-columns: minmax(0, 1fr); } }
.booking-split > .split-right { align-self: start; }
/* 座位悬浮提示 */
.seat-hover-tip {
  position: fixed;
  z-index: var(--z-popover);
  transform: translate(-50%, calc(-100% - 10px));
  background: var(--seat-tip-bg);
  color: var(--seat-tip-text);
  font-size: var(--fs-caption);
  padding: 5px 10px;
  border-radius: var(--r-sm);
  pointer-events: none;
  white-space: nowrap;
  box-shadow: var(--shadow-2);
}
.seat-hover-tip::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -4px;
  width: 8px;
  height: 8px;
  transform: translateX(-50%) rotate(45deg);
  background: var(--seat-tip-bg);
}
</style>
