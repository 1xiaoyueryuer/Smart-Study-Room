<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount } from 'vue'
import { onBeforeRouteUpdate, useRoute } from 'vue-router'
import SeatExplorer from '../components/seat3d/SeatExplorer.vue'
import BookingConfirmationSummary from '../components/BookingConfirmationSummary.vue'
import { message, confirmDialog } from '../components/ui/feedback'
import { getRooms } from '../api/room'
import { createReservation, getBookingPolicy } from '../api/reservation'
import { getAvailability } from '../api/availability'
import { getBookingEligibility } from '../api/restriction'
import { validEligibility } from '../composables/restrictionForm.js'
import BookingRestrictionNotice from '../components/BookingRestrictionNotice.vue'
import BookingLocationBar from '../components/BookingLocationBar.vue'
import BookingFilterPanel from '../components/BookingFilterPanel.vue'
import BookingSeatCard from '../components/BookingSeatCard.vue'
import { useBookingEligibility } from '../composables/useBookingEligibility.js'
import { useBookingSeatQuery } from '../composables/useBookingSeatQuery.js'
import { useBookingLocation } from '../composables/useBookingLocation.js'
import { useBookingSeatPresentation } from '../composables/useBookingSeatPresentation.js'
import { useBookingSubmission } from '../composables/useBookingSubmission.js'
import { useBookingPolicy } from '../composables/useBookingPolicy.js'
import { useBookingSearchOptions } from '../composables/useBookingSearchOptions.js'
import { useBookingSeatActions } from '../composables/useBookingSeatActions.js'
import SButton from '../components/ui/SButton.vue'
import SDialog from '../components/ui/SDialog.vue'
import RoomReviewsView from './RoomReviewsView.vue'
import SBanner from '../components/ui/SBanner.vue'

// ---- 条件区状态 ----
const route = useRoute()
const showRoomReviews = ref(false)
const show3D = ref(false)
const submitting = ref(false)
const strategy = ref('duration'), durationInput = ref(''), searchStart = ref('')
const hasSearchInputs = computed(() => Boolean(searchStart.value.trim() && durationInput.value.trim()))
let alive = true
const policy = ref(null), policyLoading = ref(false), policyError = ref('')
let seatQuery
const locationState = useBookingLocation({
  route,
  policy,
  submitting,
  getRooms,
  isAlive: () => alive,
  getSeatQuery: () => seatQuery,
  onRoomChange: () => {
    showRoomReviews.value = false
    show3D.value = false
  }
})
const {
  rooms, roomsLoading, roomsError, zoneNotice, selectedBuilding, selectedFloor,
  buildingOptions, floorOptions, zoneRooms, zoneOptions, selectedRoom,
  roomId, date, dateSelectOptions, dateLabel, selectLocation, pickBuilding,
  pickFloor, setRoom, pickRoom, pickDate, loadRooms, isRoomsLoaded,
  dispose: disposeLocation
} = locationState
const {
  hourOptions, minuteOptions, minLearningDuration, maxLearningDuration,
  durationHourOptions, lastDurationHour, normalizeStartValue,
  normalizeDurationValue, validateSearchCriteria
} = useBookingSearchOptions({ searchStart, durationInput })
const presentation = ref('map')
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
const { loadPolicy, refreshPolicy, dispose: disposePolicy } = useBookingPolicy({
  getBookingPolicy, policy, policyLoading, policyError, date, rooms, submitting,
  isAlive: () => alive, clearSelection, invalidateQuery, loadRooms, refreshSeatMap, message
})
const {
  preferences, preferenceOptions, togglePreference, clearPreferences, isPreferredSeat,
  seatById, browseWindows, readOnlyBrowse, rankedResults, shortfall,
  gridStyle, frameStyle, windowSides, seatClass, seatTip, seatDisabled,
  onGridOver, onGridLeave
} = useBookingSeatPresentation({
  room, seats, results, availability, selected, start, end, restricted,
  queryDirty, filterApplied, submitting, eligibilityLoading, loading, hasWindows, hoverTip
})
const seatPanel = ref(null)
const seatCard = computed(() => seatPanel.value?.seatCard || seatPanel.value?.$el || null)
const explorer = ref(null)
const { open3D, onSeatClick } = useBookingSeatActions({
  room, seats, selected, queryDirty, loading, mapError, submitting,
  eligibilityLoading, restricted, hasWindows, clearSelection, chooseWindow,
  message, hoverTip, show3D
})
const { bookingError, checkBookingResult, confirmBooking } = useBookingSubmission({
  isAlive: () => alive,
  policy, room, selected, selectedWindow, availability, date, start, end,
  submitting, eligibilityLoading, restricted, queryDirty, loading, mapError,
  hasWindows, validateSearchCriteria, loadPolicy, createReservation,
  confirmDialog, message, clearSelection, currentQueryMatches, loadAvailability,
  restrictionFailure,
  ConfirmationSummary: BookingConfirmationSummary,
  getExplorer: () => explorer.value
})
onBeforeUnmount(() => {
  alive = false
  disposePolicy()
  disposeLocation()
  disposeEligibility()
  disposeSeatQuery()
})

onBeforeRouteUpdate(to => {
  if (submitting.value && to.query.zone !== route.query.zone) return false
})
watch(() => route.query.zone, zone => {
  if (!isRoomsLoaded()) return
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
        @clear-preferences="clearPreferences"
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
