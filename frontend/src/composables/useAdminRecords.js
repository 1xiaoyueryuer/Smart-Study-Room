import { computed, ref, watch } from 'vue'
import { createRecordPager, recordFields } from './recordPage.js'

export function useAdminRecords({
  props, emit,
  listUsers, getRooms, listRoomSeats, listAdminReservations, listAdminViolations, getAdminReservation
}) {
  const reservation = props.kind === 'reservation'
  const baseFields = recordFields(props.kind, true)
  const pager = createRecordPager(reservation ? listAdminReservations : listAdminViolations, { initial: reservation ? { record_type: 'reservation' } : {} })
  const { items, filters, snapshot, snapshotQuery, loading, error } = pager
  const detail = ref(null), detailError = ref(''), selected = ref(null), detailLoading = ref(false)
  let alive = true, ticket = 0
  const roomOptions = ref([])
  const seatOptions = ref([])
  const userOptions = ref([])
  const optionErrors = ref({})
  const seatsLoading = ref(false)
  let optionTicket = 0
  let seatTicket = 0
  const fields = computed(() => baseFields.map(field => {
    if (field.key === 'user_id') return {
      ...field, label: '校园账号', options: [{ value: '', label: '全部账号' }, ...userOptions.value], searchable: true
    }
    if (field.key === 'room_id') return {
      ...field, label: '自习室', options: [{ value: '', label: '全部自习室' }, ...roomOptions.value]
    }
    if (field.key === 'seat_no') return {
      ...field, label: '座位', disabled: !filters.value.room_id || seatsLoading.value,
      options: [{ value: '', label: filters.value.room_id ? '全部座位' : '请先选择自习室' }, ...seatOptions.value],
      searchable: true
    }
    return field
  }))

  async function loadFilterOptions() {
    const request = ++optionTicket
    optionErrors.value = {}
    const [users, rooms] = await Promise.allSettled([listUsers(), reservation ? getRooms() : []])
    if (!alive || request !== optionTicket) return
    if (users.status === 'fulfilled') userOptions.value = users.value.data.map(user => ({
      value: user.id,
      label: [user.real_name, user.campus_id || user.username].filter(Boolean).join(' · '),
      searchText: user.username
    }))
    else optionErrors.value.users = '校园账号选项加载失败'
    if (reservation) {
      if (rooms.status === 'fulfilled') roomOptions.value = rooms.value.data.map(room => ({ value: room.id, label: room.name }))
      else optionErrors.value.rooms = '自习室选项加载失败'
    }
  }

  async function loadSeats(roomId = filters.value.room_id) {
    const request = ++seatTicket
    seatOptions.value = []
    optionErrors.value.seats = ''
    seatsLoading.value = Boolean(roomId)
    if (!roomId) return
    try {
      const { data } = await listRoomSeats(roomId)
      if (!alive || request !== seatTicket) return
      seatOptions.value = data.seats.map(seat => ({ value: seat.seat_no, label: seat.seat_no }))
    } catch {
      if (alive && request === seatTicket) optionErrors.value.seats = '座位选项加载失败'
    } finally {
      if (alive && request === seatTicket) seatsLoading.value = false
    }
  }

  if (reservation) watch(() => filters.value.room_id, roomId => {
    filters.value = { ...filters.value, seat_no: '' }
    void loadSeats(roomId)
  })

  async function open(id) {
    const current = ++ticket; selected.value = id; detailLoading.value = true; detailError.value = ''; detail.value = null
    try { const { data } = await getAdminReservation(id); if (!alive || current !== ticket) return; if (data?.reservation?.id !== id) throw new Error('管理预约详情不完整'); detail.value = data }
    catch (e) { if (alive && current === ticket) detailError.value = e.message }
    finally { if (alive && current === ticket) detailLoading.value = false }
  }
  function closeDetail() { ticket++; selected.value = null; detail.value = null; detailError.value = ''; detailLoading.value = false }
  function startCorrection() { if (!detail.value?.can_correct) return; const id = selected.value; closeDetail(); emit('correct', id) }
  function mount() { void pager.refresh(); void loadFilterOptions() }
  function dispose() { alive = false; ticket++; pager.dispose() }

  return {
    reservation, pager, items, filters, snapshot, snapshotQuery, loading, error, fields,
    detail, detailError, selected, detailLoading, optionErrors, seatsLoading,
    loadFilterOptions, loadSeats, open, closeDetail, startCorrection, mount, dispose
  }
}
