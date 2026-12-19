import { computed, nextTick, ref } from 'vue'

export function useViolationsPanel({
  route, listMyViolations, getMyViolation, createRecordPager, recordFields, getDocument
}) {
  const pager = createRecordPager(listMyViolations), fields = recordFields('violation')
  const { items, loading, error, loaded, filters, snapshot, snapshotQuery } = pager
  const linked = ref(null), linkedError = ref('')
  const linkedId = computed(() => { const value = String(route.query.violation_id || ''); return /^[1-9]\d*$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null })
  const linkedRecord = computed(() => linked.value)
  const displayItems = computed(() => items.value)
  let sequence = 0, alive = true

  async function focusLinked() {
    if (!linkedRecord.value) return
    await nextTick()
    if (!alive) return
    const documentRef = getDocument()
    if (!documentRef) return
    const element = documentRef.getElementById(`violation-${linkedId.value}`)
    element?.scrollIntoView({ block: 'center' }); element?.focus({ preventScroll: true })
  }
  async function readLinked() {
    const id = linkedId.value, ticket = ++sequence
    linked.value = null; linkedError.value = ''
    if (!id) return
    try {
      const { data } = await getMyViolation(id)
      if (!alive || ticket !== sequence) return
      if (data?.id !== id) throw new Error('关联违规返回不完整')
      linked.value = data
    } catch (e) { if (alive && ticket === sequence) linkedError.value = e.message }
  }
  async function refresh() { await Promise.all([pager.refresh(), readLinked()]); await focusLinked() }
  function dispose() { alive = false; sequence++; pager.dispose() }

  return {
    pager, fields, items, loading, error, loaded, filters, snapshot, snapshotQuery,
    linkedError, linkedId, linkedRecord, displayItems,
    focusLinked, readLinked, refresh, dispose
  }
}
