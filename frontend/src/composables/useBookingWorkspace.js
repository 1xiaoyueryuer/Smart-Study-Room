import { computed, ref } from 'vue'

export function useBookingWorkspace({
  route, message, confirmDialog,
  getRooms, getBookingPolicy, getAvailability, getBookingEligibility, createReservation,
  validEligibility, BookingConfirmationSummary,
  useBookingLocation, useBookingSearchOptions, useBookingEligibility, useBookingSeatQuery,
  useBookingPolicy, useBookingSeatPresentation, useBookingSeatActions, useBookingSubmission,
  documentRef, setIntervalFn, clearIntervalFn, setTimeoutFn, clearTimeoutFn,
  getExplorer
}) {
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
    documentRef,
    setIntervalFn,
    clearIntervalFn,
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
    setTimeoutFn,
    clearTimeoutFn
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
    getExplorer
  })

  function dispose() {
    alive = false
    disposePolicy()
    disposeLocation()
    disposeEligibility()
    disposeSeatQuery()
  }

  return {
    showRoomReviews, show3D, submitting, strategy, durationInput, searchStart, hasSearchInputs, presentation,
    policy, policyLoading, policyError,
    rooms, roomsLoading, roomsError, zoneNotice, selectedBuilding, selectedFloor,
    buildingOptions, floorOptions, zoneRooms, zoneOptions, selectedRoom,
    roomId, date, dateSelectOptions, dateLabel, selectLocation, pickBuilding,
    pickFloor, setRoom, pickRoom, pickDate, loadRooms, isRoomsLoaded,
    hourOptions, minuteOptions, minLearningDuration, maxLearningDuration,
    durationHourOptions, lastDurationHour, normalizeStartValue, normalizeDurationValue, validateSearchCriteria,
    eligibility, eligibilityLoading, eligibilityError, restrictionFailure,
    activeRestrictions, restricted, eligibilityCheckedAt, loadEligibility, startEligibility,
    room, seats, loading, selected, selectedWindow, results, availability,
    filterApplied, queryDirty, mapError, mapErrorText, inputError,
    start, end, hoverTip, clearSelection, hasWindows, invalidateQuery,
    refreshSeatMap, queueSeatSearch, changeDuration, changeSearchStart,
    currentQueryMatches, chooseWindow, loadInitialLayout, loadAvailability,
    loadPolicy, refreshPolicy,
    preferences, preferenceOptions, togglePreference, clearPreferences, isPreferredSeat,
    seatById, browseWindows, readOnlyBrowse, rankedResults, shortfall,
    gridStyle, frameStyle, windowSides, seatClass, seatTip, seatDisabled, onGridOver, onGridLeave,
    open3D, onSeatClick, bookingError, checkBookingResult, confirmBooking, dispose
  }
}
