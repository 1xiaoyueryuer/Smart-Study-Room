import { computed, ref, watch } from 'vue'
import { activeBookingRestrictions, isBookingRestricted } from './restrictionForm.js'

export function useBookingEligibility({
  getBookingEligibility,
  validEligibility,
  isAlive,
  canRecheck,
  onRestricted,
  onSettled,
  documentRef,
  setIntervalFn,
  clearIntervalFn,
  pollInterval = 9000
}) {
  const eligibility = ref(null)
  const eligibilityLoading = ref(false)
  const eligibilityError = ref('')
  const restrictionFailure = ref(null)
  const activeRestrictions = computed(() => activeBookingRestrictions(eligibility.value, restrictionFailure.value))
  const restricted = computed(() => isBookingRestricted(eligibility.value, restrictionFailure.value))
  const eligibilityCheckedAt = computed(() => restrictionFailure.value?.server_now || eligibility.value?.server_now)
  const timers = {
    set: setIntervalFn ? (callback, delay) => setIntervalFn(callback, delay) : (callback, delay) => setInterval(callback, delay),
    clear: clearIntervalFn ? timer => clearIntervalFn(timer) : timer => clearInterval(timer)
  }
  let eligibilityTimer
  let checkingEligibility = false

  async function loadEligibility({ background = false } = {}) {
    if (!isAlive() || checkingEligibility) return
    checkingEligibility = true
    if (!background) {
      eligibilityLoading.value = true
      eligibilityError.value = ''
    }
    try {
      const { data } = await getBookingEligibility()
      if (!validEligibility(data)) throw new Error('预约状态返回不完整')
      if (isAlive()) {
        eligibility.value = data
        restrictionFailure.value = null
        eligibilityError.value = ''
      }
    } catch {
      if (isAlive() && !background) eligibilityError.value = '暂时查不到你的预约资格。'
    } finally {
      checkingEligibility = false
      if (isAlive()) {
        eligibilityLoading.value = false
        onSettled?.()
      }
    }
  }

  function recheckRestriction() {
    if (restricted.value && canRecheck?.() !== false && !documentRef?.hidden) void loadEligibility({ background: true })
  }

  function clearTimer() {
    if (eligibilityTimer !== undefined) {
      timers.clear(eligibilityTimer)
      eligibilityTimer = undefined
    }
  }

  watch(restricted, blocked => {
    clearTimer()
    if (blocked) {
      onRestricted?.()
      eligibilityTimer = timers.set(recheckRestriction, pollInterval)
    }
  })

  function start() {
    documentRef?.addEventListener?.('visibilitychange', recheckRestriction)
  }

  function dispose() {
    clearTimer()
    documentRef?.removeEventListener?.('visibilitychange', recheckRestriction)
  }

  return {
    eligibility,
    eligibilityLoading,
    eligibilityError,
    restrictionFailure,
    activeRestrictions,
    restricted,
    eligibilityCheckedAt,
    loadEligibility,
    recheckRestriction,
    start,
    dispose
  }
}
