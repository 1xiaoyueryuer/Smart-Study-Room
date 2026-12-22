import assert from 'node:assert/strict'
import test from 'node:test'
import { nextTick, ref } from 'vue'
import { useBookingEligibility } from '../src/composables/useBookingEligibility.js'
import { useBookingSeatQuery } from '../src/composables/useBookingSeatQuery.js'
import { validEligibility } from '../src/composables/restrictionForm.js'

test('seat query timer callbacks are not invoked as timer object methods', () => {
  const delays = []
  const cleared = []
  function fakeSetTimeout(callback, delay) {
    assert.equal(this, undefined)
    delays.push(delay)
    return 1
  }
  function fakeClearTimeout(id) {
    assert.equal(this, undefined)
    cleared.push(id)
  }
  const seatQuery = useBookingSeatQuery({
    roomId: ref(1),
    date: ref('2026-12-19'),
    policy: ref(null),
    strategy: ref('duration'),
    searchStart: ref(''),
    durationInput: ref(''),
    eligibilityLoading: ref(false),
    restricted: ref(false),
    submitting: ref(false),
    validateSearchCriteria: () => ({ startTime: '09:00', learningMinutes: 30 }),
    getAvailability: async () => ({ data: {} }),
    isAlive: () => true,
    notify: () => {},
    setTimeoutFn: fakeSetTimeout,
    clearTimeoutFn: fakeClearTimeout
  })
  assert.doesNotThrow(() => {
    seatQuery.invalidateQuery()
    seatQuery.queueSeatSearch()
    seatQuery.dispose()
  })
  assert.deepEqual(delays, [350])
  assert.deepEqual(cleared, [undefined, undefined, 1])
})

test('eligibility poll timer callbacks are not invoked as timer object methods', async () => {
  const delays = []
  function fakeSetInterval(callback, delay) {
    assert.equal(this, undefined)
    delays.push(delay)
    return 7
  }
  function fakeClearInterval(id) {
    assert.equal(this, undefined)
    assert.equal(id, 7)
  }
  const eligibility = useBookingEligibility({
    getBookingEligibility: async () => ({
      data: {
        can_book: false,
        blocked_by: 'restrictions',
        active_restrictions: [{ reason: '15天内累计两次违规', ends_at: '2026-12-31T18:45:00+08:00', violations: [] }],
        server_now: '2026-12-19T10:00:00+08:00'
      }
    }),
    validEligibility,
    isAlive: () => true,
    canRecheck: () => true,
    documentRef: { hidden: false, addEventListener() {}, removeEventListener() {} },
    setIntervalFn: fakeSetInterval,
    clearIntervalFn: fakeClearInterval
  })
  await eligibility.loadEligibility()
  await nextTick()
  assert.equal(eligibility.restricted.value, true)
  assert.doesNotThrow(() => eligibility.dispose())
  assert.deepEqual(delays, [9000])
})
