import { computed, nextTick, ref } from 'vue'

export function useRestrictionsPanel({
  route, listMyRestrictions, getBookingEligibility, getMyRestriction,
  createRecordPager, recordFields, validEligibility
}) {
  const pager = createRecordPager(listMyRestrictions), fields = recordFields('restriction')
  const { items, loaded, loading, error, filters, snapshot, snapshotQuery } = pager
  const eligibility = ref(null), eligibilityError = ref(''), eligibilityLoading = ref(false), linked = ref(null), linkedError = ref('')
  const bookingStatus = computed(() => {
    if (!eligibility.value) return ''
    if (eligibility.value.can_book) return '你可以预约座位'
    return {
      role: '当前账号无法预约',
      disabled: '账号已停用',
      restrictions: '暂时无法预约座位'
    }[eligibility.value.blocked_by] || '当前无法预约'
  })
  const linkedId = computed(() => { const text = String(route.query.restriction_id || ''); return /^[1-9]\d*$/.test(text) && Number.isSafeInteger(Number(text)) ? Number(text) : null })
  const linkedRecord = computed(() => linked.value)
  let alive = true, sequence = 0, eligibilitySequence = 0

  async function focusLinked() {
    if (!linkedRecord.value) return
    await nextTick()
    if (!alive || typeof document === 'undefined') return
    const element = document.getElementById(`restriction-${linkedId.value}`)
    element?.scrollIntoView({ block: 'center' }); element?.focus({ preventScroll: true })
  }
  async function readLinked() {
    const id = linkedId.value, ticket = ++sequence
    linked.value = null; linkedError.value = ''
    if (!id) return
    try {
      const { data } = await getMyRestriction(id)
      if (!alive || ticket !== sequence) return
      if (data?.id !== id) throw new Error('关联限制返回不完整')
      linked.value = data
    } catch (e) { if (alive && ticket === sequence) linkedError.value = e.message }
  }
  async function readEligibility() {
    const ticket = ++eligibilitySequence
    eligibilityLoading.value = true
    eligibilityError.value = ''
    try {
      const { data } = await getBookingEligibility()
      if (!alive || ticket !== eligibilitySequence) return
      if (!validEligibility(data)) throw new Error('当前资格返回不完整')
      eligibility.value = data
    } catch (failure) {
      if (alive && ticket === eligibilitySequence) eligibilityError.value = failure.message
    } finally {
      if (alive && ticket === eligibilitySequence) eligibilityLoading.value = false
    }
  }
  async function refresh() { await Promise.all([pager.refresh(), readLinked(), readEligibility()]); await focusLinked() }
  function dispose() { alive = false; sequence++; pager.dispose() }

  return {
    pager, fields, items, loaded, loading, error, filters, snapshot, snapshotQuery,
    eligibility, eligibilityError, eligibilityLoading, linkedError,
    bookingStatus, linkedId, linkedRecord,
    focusLinked, readLinked, readEligibility, refresh, dispose
  }
}
