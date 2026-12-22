import { computed, ref } from 'vue'
import { createRecordPager } from './recordPage.js'
import { hasCompletedReviewUsage, validReviewPage, validPublicReview } from './reviewManagement.js'

export function useRoomReviews({
  props, auth, getRooms, listMyReservations, listRoomReviews, listAllRoomReviews, getReviewEditor
}) {
  const singleRoom = computed(() => props.roomId !== null)
  const showUsagePicker = ref(false)
  const usagePager = createRecordPager(listMyReservations, { initial: { record_type: 'usage' } })
  const { items: usageRows, snapshot: usagePage, loading: usageLoading, error: usageError } = usagePager
  const reviewableUsage = computed(() => usageRows.value.filter(hasCompletedReviewUsage))
  const hasMoreUsage = computed(() => Boolean(usagePage.value && usagePage.value.page * usagePage.value.page_size < usagePage.value.total))
  const requestedUsagePage = ref(1)

  function loadUsagePage(page) {
    requestedUsagePage.value = page
    return usagePager.turn(page)
  }

  function toggleUsagePicker() {
    if (singleRoom.value || !auth.isOrdinary) return
    showUsagePicker.value = !showUsagePicker.value
    if (showUsagePicker.value) return loadUsagePage(1)
  }

  function openUsageReview(reservation) {
    if (!reviewableUsage.value.includes(reservation) || usageLoading.value || usageError.value) return
    return getReviewEditor()?.open(reservation.id, `${reservation.room_name} · ${reservation.seat_no}`)
  }

  const rooms = ref([]), room = ref(null), snapshot = ref(null), snapshotKey = ref(undefined), loading = ref(false), roomLoading = ref(false), error = ref(''), roomError = ref('')
  let alive = true, ticket = 0
  const roomOptions = computed(() => rooms.value.map(r => ({ value: r.id, label: r.name })))
  const currentKey = () => {
    const selected = props.roomId ?? room.value
    return selected === null || selected === 'all' ? 'all' : Number(selected)
  }
  async function loadRooms() {
    roomLoading.value = true; roomError.value = ''
    try {
      const { data } = await getRooms()
      if (!alive) return
      if (!Array.isArray(data) || !data.every(r => Number.isSafeInteger(r.id) && r.id > 0 && typeof r.name === 'string')) throw new Error('空间列表不完整')
      rooms.value = data
      if (snapshot.value === null) await load(1)
    } catch (e) { if (alive) roomError.value = e.message }
    finally { if (alive) roomLoading.value = false }
  }
  async function load(page = 1) {
    const key = currentKey()
    if (key !== 'all' && (!Number.isSafeInteger(key) || key < 1)) {
      error.value = '请先选择自习室'
      return
    }
    const current = ++ticket
    const params = { page, page_size: 10 }
    loading.value = true
    error.value = ''
    try {
      const { data } = await (key === 'all' ? listAllRoomReviews(params) : listRoomReviews(key, params))
      if (!alive || current !== ticket) return
      if (!validReviewPage(data, params, validPublicReview)) throw new Error('空间评价响应不完整')
      snapshot.value = data
      snapshotKey.value = key
    } catch (failure) {
      if (alive && current === ticket) error.value = failure.message
    } finally {
      if (alive && current === ticket) loading.value = false
    }
  }
  async function refreshAll() { await loadRooms(); await load(1) }
  function dispose() { alive = false; ticket++; usagePager.dispose() }

  return {
    singleRoom, showUsagePicker, usageRows, usagePage, usageLoading, usageError,
    reviewableUsage, hasMoreUsage, requestedUsagePage,
    rooms, room, snapshot, snapshotKey, loading, roomLoading, error, roomError, roomOptions,
    currentKey, loadUsagePage, toggleUsagePicker, openUsageReview, loadRooms, load, refreshAll, dispose
  }
}
