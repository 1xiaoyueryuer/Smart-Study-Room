import { h, ref } from 'vue'
import { bookingRestrictionDetails } from './restrictionForm.js'
import { validateWindowSlot } from './availabilitySelection.js'

export function useBookingSubmission({
  isAlive,
  policy,
  room,
  selected,
  selectedWindow,
  availability,
  date,
  start,
  end,
  submitting,
  eligibilityLoading,
  restricted,
  queryDirty,
  loading,
  mapError,
  hasWindows,
  validateSearchCriteria,
  loadPolicy,
  createReservation,
  confirmDialog,
  message,
  clearSelection,
  currentQueryMatches,
  loadAvailability,
  restrictionFailure,
  ConfirmationSummary,
  getExplorer
}) {
  const bookingError = ref('')
  const checkBookingResult = ref(false)

  async function confirmBooking() {
    const selectedSeat = selected.value
    if (eligibilityLoading.value || restricted.value || queryDirty.value || !policy.value || !room.value?.enabled || !selectedSeat || submitting.value || loading.value || mapError.value || !selectedWindow.value || selectedSeat.status !== 'available' || !hasWindows(selectedSeat)) return
    if (selectedWindow.value.seat_id !== selectedSeat.id || selectedWindow.value.room_id !== room.value.id) {
      checkBookingResult.value = false
      bookingError.value = '这个座位已不能预约，请重新选座。'
      return
    }
    const { startTime, learningMinutes } = validateSearchCriteria()
    const attempt = {
      room_id: room.value.id,
      seat_id: selectedSeat.id,
      date: date.value,
      start_time: start.value,
      end_time: end.value,
      filter_start_time: startTime,
      learning_minutes: learningMinutes,
      room_name: room.value.name,
      seat_no: selectedSeat.seat_no,
      window: { ...selectedWindow.value },
      computed_at: availability.value?.computed_at,
      strategy: availability.value?.strategy,
      required_minutes: availability.value?.required_minutes
    }
    submitting.value = true
    bookingError.value = ''
    restrictionFailure.value = null
    checkBookingResult.value = false
    let reservationRequested = false
    try {
      try {
        const minutes = validateWindowSlot(policy.value, attempt.date, attempt.start_time, attempt.end_time, attempt.window)
        await confirmDialog(h(ConfirmationSummary, {
          booking: {
            roomName: attempt.room_name,
            seatNo: attempt.seat_no,
            date: attempt.date,
            start: attempt.start_time,
            end: attempt.end_time,
            minutes
          }
        }), '预约确认', { confirmButtonText: '确认预约', cancelButtonText: '再想想' })
      } catch (failure) {
        if (failure?.message) bookingError.value = failure.message
        return
      }
      if (!isAlive() || !await loadPolicy(false)) return
      validateWindowSlot(policy.value, attempt.date, attempt.start_time, attempt.end_time, attempt.window)
      reservationRequested = true
      const response = await createReservation({ seat_id: attempt.seat_id, date: attempt.date, start_time: attempt.start_time, end_time: attempt.end_time })
      if (!isAlive()) return
      message.success(`预约成功：${response.data.room_name} ${response.data.seat_no}`)
      clearSelection()
      if (currentQueryMatches({ room_id: attempt.room_id, date: attempt.date, strategy: attempt.strategy, filter_start_time: attempt.filter_start_time, learning_minutes: attempt.learning_minutes })) await loadAvailability()
      getExplorer?.()?.close()
    } catch (failure) {
      if (!isAlive()) return
      restrictionFailure.value = bookingRestrictionDetails(failure)
      const outcomeUnknown = reservationRequested && (failure.status == null || failure.status === 408 || failure.status >= 500)
      const ownConflict = failure.status === 409 && failure.message === '您在同一时段已有其他预约'
      checkBookingResult.value = outcomeUnknown || ownConflict
      bookingError.value = restrictionFailure.value ? '' : outcomeUnknown ? '暂时无法确认预约结果。请先查看我的预约。' : failure.message
      if (outcomeUnknown) clearSelection()
      if (currentQueryMatches({ room_id: attempt.room_id, date: attempt.date, strategy: attempt.strategy, filter_start_time: attempt.filter_start_time, learning_minutes: attempt.learning_minutes })) await loadAvailability(!outcomeUnknown)
    } finally {
      if (isAlive()) submitting.value = false
    }
  }

  return { bookingError, checkBookingResult, confirmBooking }
}
