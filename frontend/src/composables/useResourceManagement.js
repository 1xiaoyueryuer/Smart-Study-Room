import { ref } from 'vue'
import { usePagination } from './usePagination.js'
import { useTableSort } from './useTableSort.js'
import { ZONE_LABELS } from './domainLabels.js'

export function useResourceManagement({
  getRooms,
  createRoom,
  deleteRoom,
  batchGenSeats,
  listRoomSeats,
  createSeat,
  deleteSeat,
  batchGenerateSeatCodes,
  operationReason,
  message,
  emit,
  changeConfirm
}) {
  const codeDialog = ref(false), codeSeat = ref(null), codeBusy = ref(false)
  const batchCodeDialog = ref(false), batchCodeReason = ref(''), batchCodeError = ref('')
  function openSeatCode(seat) { codeSeat.value = seat; codeDialog.value = true }
  const openingDialog = ref(false), openingRoom = ref(null)
  function openSchedule(room) { openingRoom.value = room; openingDialog.value = true }
  const rooms = ref([]), loading = ref(false), error = ref('')
  const roomDialog = ref(false), editingRoom = ref(null), roomForm = ref({})
  const seatsDialog = ref(false), seatRoom = ref(null), seats = ref([]), seatLoading = ref(false), seatError = ref('')
  const seatDialog = ref(false), editingSeat = ref(null), seatForm = ref({})
  const batchDialog = ref(false), batchForm = ref({})
  const deleteDialog = ref(false), deleteForm = ref({}), deletingSeat = ref(false)
  const saving = ref(false), formError = ref(''), writeNotice = ref('')
  const zoneLabels = ZONE_LABELS
  const stateLabels = { available: '可用', maintenance: '维护中', disabled: '停用' }
  const roomColumns = [
    { key: 'name', label: '空间 / 位置', sortBy: '空间名称' },
    { key: 'bookable_capacity', label: '座位 / 容量 / 可约', sortBy: '可约座位数' },
    { key: 'layout', label: '布局', sortBy: '行数、列数', value: room => `${room.seat_rows} / ${room.seat_cols}` },
    { key: 'enabled', label: '状态' },
    { key: 'version', label: '版本' }
  ]
  const seatColumns = [
    { key: 'seat_no', label: '编号' },
    { key: 'position', label: '行 / 列', value: seat => `${seat.row_no} / ${seat.col_no}` },
    { key: 'zone', label: '区域', value: seat => zoneLabels[seat.zone] },
    { key: 'has_power', label: '电源 / 靠窗', sortBy: '是否有电源' },
    { key: 'status', label: '状态', value: seat => stateLabels[seat.status] },
    { key: 'version', label: '版本' }
  ]
  const { sort: roomSort, sortedItems: sortedRooms, changeSort: sortRooms } = useTableSort(rooms, roomColumns)
  const { page: roomPage, pages: roomPages, pageItems: roomPageItems } = usePagination(sortedRooms, roomSort, 10)
  const { sort: seatSort, sortedItems: sortedSeats, changeSort: sortSeats } = useTableSort(seats, seatColumns)
  const zones = Object.entries(zoneLabels).map(([value, label]) => ({ value, label }))
  const states = Object.entries(stateLabels).map(([value, label]) => ({ value, label }))
  let loadSequence = 0
  let seatSequence = 0
  function failureText(failure) {
    return failure.status === 409 ? `${failure.message}。当前输入已保留；若版本过期，请关闭表单、刷新资源后重新核对编辑。` : failure.status === 403 ? `无资源管理权限：${failure.message}` : failure.message
  }
  function changeNotice(cancelledCount) {
    return cancelledCount > 0 ? `资源变更已保存，已取消 ${cancelledCount} 条受影响的预约。` : '资源变更已保存。'
  }
  async function loadRooms() {
    const sequence = ++loadSequence
    loading.value = true
    error.value = ''
    try {
      const response = await getRooms()
      if (sequence !== loadSequence) return
      rooms.value = response.data
      emit('summary', { total: rooms.value.length, seats: rooms.value.reduce((sum, room) => sum + room.seat_count, 0), capacity: rooms.value.reduce((sum, room) => sum + room.bookable_capacity, 0) })
      return true
    } catch (failure) {
      if (sequence !== loadSequence) return
      error.value = failureText(failure)
      emit('summary', null)
      return false
    } finally { if (sequence === loadSequence) loading.value = false }
  }
  function openCreate() {
    if (saving.value) return
    editingRoom.value = null
    roomForm.value = { name: '', building: '', floor: '', location: '', enabled: true, seat_rows: 1, seat_cols: 1, description: '', reason: '' }
    formError.value = ''
    roomDialog.value = true
  }
  function openEdit(room) {
    if (saving.value) return
    editingRoom.value = room.id
    roomForm.value = { ...room, building: room.building || '', floor: room.floor || '', location: room.location || '', description: room.description || '', reason: '' }
    formError.value = ''
    roomDialog.value = true
  }
  async function saveRoom() {
    if (saving.value) return
    formError.value = ''
    let reason
    try { reason = operationReason(roomForm.value.reason) } catch (failure) { formError.value = failure.message; return }
    const { name, building, floor, location, enabled, seat_rows, seat_cols, description, version } = roomForm.value
    if (!name.trim()) { formError.value = '请填写空间名称'; return }
    saving.value = true
    writeNotice.value = ''
    try {
      const body = { name: name.trim(), building, floor, location, enabled, seat_rows, seat_cols, description, version, reason }
      if (editingRoom.value === null) await createRoom(body)
      else {
        const result = await changeConfirm.value.run({change_type:'room.update',target_id:editingRoom.value,payload:body})
        if (!result) return
        writeNotice.value = changeNotice(result.cancelled_count)
      }
      roomDialog.value = false
      message.success('空间已保存')
      const refreshed = await loadRooms()
      if (!refreshed) writeNotice.value = '空间已保存。列表更新失败，请刷新列表。'
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }
  async function loadSeats() {
    if (!seatRoom.value) return
    const sequence = ++seatSequence
    seatLoading.value = true
    seatError.value = ''
    try {
      const response = await listRoomSeats(seatRoom.value.id)
      if (sequence !== seatSequence) return
      seatRoom.value = response.data.room
      seats.value = response.data.seats
      return true
    } catch (failure) { if (sequence === seatSequence) seatError.value = failureText(failure); return false }
    finally { if (sequence === seatSequence) seatLoading.value = false }
  }
  async function openSeats(room) {
    seatRoom.value = room
    seats.value = []
    seatsDialog.value = true
    await loadSeats()
  }
  function editSeat(seat = null) {
    if (saving.value || seatLoading.value) return
    editingSeat.value = seat?.id ?? null
    seatForm.value = seat ? { ...seat, reason: '' } : { seat_no: '', row_no: 1, col_no: 1, zone: 'regular', has_power: false, near_window: false, status: 'available', version: seatRoom.value.version, reason: '' }
    formError.value = ''
    seatDialog.value = true
  }
  async function saveSeat() {
    if (saving.value) return
    formError.value = ''
    let reason
    try { reason = operationReason(seatForm.value.reason) } catch (failure) { formError.value = failure.message; return }
    const { seat_no, row_no, col_no, zone, has_power, near_window, status, version } = seatForm.value
    if (!seat_no.trim()) { formError.value = '请填写座位编号'; return }
    writeNotice.value = ''
    saving.value = true
    try {
      const body = { seat_no: seat_no.trim(), row_no, col_no, zone, has_power, near_window, status, version, reason }
      if (editingSeat.value === null) await createSeat(seatRoom.value.id, body)
      else {
        const result = await changeConfirm.value.run({change_type:'seat.update',target_id:editingSeat.value,payload:body})
        if (!result) return
        writeNotice.value = changeNotice(result.cancelled_count)
      }
      seatDialog.value = false
      message.success('座位已保存')
      const refreshed = await Promise.all([loadRooms(), loadSeats()])
      if (refreshed.some(value => !value)) writeNotice.value = '座位已保存。列表更新失败，请刷新资源或座位列表。'
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }
  function openBatch(room) {
    if (saving.value) return
    batchForm.value = { room_id: room.id, seat_rows: room.seat_rows, seat_cols: room.seat_cols, version: room.version, reason: '' }
    formError.value = ''
    batchDialog.value = true
  }
  async function saveBatch() {
    if (saving.value) return
    formError.value = ''
    let reason
    try { reason = operationReason(batchForm.value.reason) } catch (failure) { formError.value = failure.message; return }
    saving.value = true
    try {
      const { room_id, seat_rows, seat_cols, version } = batchForm.value
      const response = await batchGenSeats(room_id, { seat_rows, seat_cols, version, reason })
      batchDialog.value = false
      message.success(`已生成${response.data.created}个座位`)
      await loadRooms()
      if (seatRoom.value?.id === room_id) await loadSeats()
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }
  function openBatchCodes() {
    if (saving.value) return
    batchCodeReason.value = ''
    batchCodeError.value = ''
    batchCodeDialog.value = true
  }
  async function saveBatchCodes() {
    if (saving.value) return
    batchCodeError.value = ''
    let reason
    try { reason = operationReason(batchCodeReason.value) } catch (failure) { batchCodeError.value = failure.message; return }
    saving.value = true
    writeNotice.value = ''
    try {
      const response = await batchGenerateSeatCodes({ reason })
      const generated = Number(response.data?.generated) || 0
      const skipped = Number(response.data?.skipped) || 0
      batchCodeDialog.value = false
      message.success(`已为${generated}个座位生成二维码，跳过${skipped}个已有码座位`)
      writeNotice.value = `批量座位码完成：新生成${generated}个，跳过${skipped}个已有码座位。`
    } catch (failure) {
      batchCodeError.value = failure.status === 403 ? `无资源管理权限：${failure.message}` : failure.message
    } finally { saving.value = false }
  }
  function removeResource(target, isSeat = false) {
    if (saving.value) return
    deleteForm.value = { id: target.id, version: target.version, label: target.seat_no || target.name, reason: '' }
    deletingSeat.value = isSeat
    formError.value = ''
    deleteDialog.value = true
  }
  async function saveDelete() {
    if (saving.value) return
    formError.value = ''
    let reason
    try { reason = operationReason(deleteForm.value.reason) } catch (failure) { formError.value = failure.message; return }
    saving.value = true
    try {
      const target = deleteForm.value
      if (deletingSeat.value) await deleteSeat(target.id, { version: target.version, reason })
      else await deleteRoom(target.id, { version: target.version, reason })
      deleteDialog.value = false
      message.success('资源已删除')
      await loadRooms()
      if (deletingSeat.value) await loadSeats()
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }
  return {
    codeDialog, codeSeat, codeBusy, batchCodeDialog, batchCodeReason, batchCodeError,
    openSeatCode, openingDialog, openingRoom, openSchedule,
    rooms, loading, error, roomPage, roomPages, roomPageItems, roomSort, roomColumns, sortRooms,
    roomDialog, editingRoom, roomForm,
    seatsDialog, seatRoom, seats, sortedSeats, seatSort, seatColumns, sortSeats, seatLoading, seatError,
    seatDialog, editingSeat, seatForm,
    batchDialog, batchForm, deleteDialog, deleteForm, deletingSeat,
    saving, formError, writeNotice, zoneLabels, stateLabels, zones, states,
    loadRooms, openCreate, openEdit, saveRoom, loadSeats, openSeats, editSeat, saveSeat,
    openBatch, saveBatch, openBatchCodes, saveBatchCodes, removeResource, saveDelete
  }
}
