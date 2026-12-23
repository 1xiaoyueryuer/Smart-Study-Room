import { computed, ref } from 'vue'

export function useOpeningManagement({ props, emit, getRoomSchedule, listUnavailability, listRoomSeats, operationReason }) {
  const loading = ref(false), error = ref(''), formError = ref(''), success = ref(''), saving = ref(false)
  const version = ref(null), weekly = ref([]), exceptions = ref([]), blocks = ref([]), seats = ref([])
  const mode = ref('weekday'), weekday = ref(1), date = ref(''), windows = ref([]), scheduleReason = ref('')
  const blockId = ref(null), blockForm = ref({ seat_id: null, start_at: '', end_at: '', reason: '' })
  const cancellation = ref(null), cancelReason = ref(''), changeConfirm = ref(null)
  let loadSequence = 0, alive = true

  const weekdays = Array.from({ length: 7 }, (_, index) => ({ value: index + 1, label: `星期${['一','二','三','四','五','六','日'][index]}` }))
  const scopes = computed(() => [{ value: null, label: '整个空间' }, ...seats.value.map(seat => ({ value: seat.id, label: `座位 ${seat.seat_no}` }))])
  const existingException = computed(() => exceptions.value.some(item => item.date === date.value))
  function failureText(failure) { return failure.status === 409 ? `${failure.message}。输入保留，请重新加载版本并核对影响后再提交。` : failure.status === 403 ? `无管理权限：${failure.message}` : failure.message }

  async function loadAll() {
    const ticket = ++loadSequence
    loading.value = true
    error.value = ''
    try {
      const [schedule, unavailability, resources] = await Promise.all([getRoomSchedule(props.roomId), listUnavailability(props.roomId), listRoomSeats(props.roomId)])
      if (!alive || ticket !== loadSequence) return false
      if (new Set([schedule.data.room_version, unavailability.data.room_version, resources.data.room.version]).size !== 1) throw new Error('读取期间资源版本已变化，请重新加载核对')
      version.value = resources.data.room.version
      weekly.value = schedule.data.weekly
      exceptions.value = schedule.data.exceptions
      blocks.value = unavailability.data.items
      seats.value = resources.data.seats
      return true
    } catch (failure) { if (alive && ticket === loadSequence) error.value = failureText(failure); return false }
    finally { if (alive && ticket === loadSequence) loading.value = false }
  }

  function chooseExceptionDate(value) { date.value = value; loadSelection() }
  function loadSelection() {
    const selected = mode.value === 'weekday' ? weekly.value.find(item => item.weekday === weekday.value) : exceptions.value.find(item => item.date === date.value)
    windows.value = (selected?.windows || []).map(window => ({ ...window }))
    scheduleReason.value = ''
    formError.value = ''
  }
  function addWindow() { windows.value.push({ start: '08:00', end: '22:00' }) }

  async function afterWrite() {
    const refreshed = await loadAll()
    emit('changed')
    if (!refreshed) success.value = '变更已确认写入，重新读取安排失败，结果待刷新核对；请重试读取，不要再次确认同一变更。'
    return refreshed
  }

  async function saveSchedule(remove = false) {
    if (saving.value) return
    formError.value = ''; success.value = ''
    let reason
    try { reason = operationReason(scheduleReason.value) } catch (failure) { formError.value = failure.message; return }
    if (mode.value === 'date' && !date.value) { formError.value = '请选择日期例外的日期'; return }
    saving.value = true
    try {
      const target = mode.value === 'weekday' ? { weekday: weekday.value } : { date: date.value }
      const payload = remove ? { date: date.value, version: version.value, reason } : { ...target, windows: windows.value.map(window => ({ start: window.start, end: window.end })), version: version.value, reason }
      const result = await changeConfirm.value.run({ change_type: remove ? 'opening.delete_exception' : 'opening.save', target_id: props.roomId, payload })
      if (!result) return
      success.value = remove ? '日期例外已删除，恢复星期安排' : '开放安排已保存'
      await afterWrite()
      if (!error.value) loadSelection()
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }

  function editBlock(block = null) {
    if (saving.value) return
    blockId.value = block?.id ?? null
    blockForm.value = block ? { seat_id: block.seat_id, start_at: block.start_at.slice(0, 16), end_at: block.end_at.slice(0, 16), reason: '' } : { seat_id: null, start_at: '', end_at: '', reason: '' }
    formError.value = ''; success.value = ''
  }

  async function saveBlock() {
    if (saving.value) return
    formError.value = ''; success.value = ''
    let reason
    try { reason = operationReason(blockForm.value.reason) } catch (failure) { formError.value = failure.message; return }
    if (!blockForm.value.start_at || !blockForm.value.end_at) { formError.value = '请填写停用起止时间'; return }
    saving.value = true
    try {
      const body = { ...blockForm.value, version: version.value, reason }
      const result = await changeConfirm.value.run({ change_type: blockId.value === null ? 'block.create' : 'block.update', target_id: blockId.value === null ? props.roomId : blockId.value, payload: body })
      if (!result) return
      success.value = '停用区间已保存'
      await afterWrite()
      if (!error.value) { blockId.value = null; blockForm.value = { seat_id: null, start_at: '', end_at: '', reason: '' } }
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }

  function openCancellation(block) { cancellation.value = block; cancelReason.value = ''; formError.value = ''; success.value = '' }
  async function cancelBlock() {
    if (saving.value || !cancellation.value) return
    formError.value = ''; success.value = ''
    let reason
    try { reason = operationReason(cancelReason.value) } catch (failure) { formError.value = failure.message; return }
    saving.value = true
    try {
      const result = await changeConfirm.value.run({ change_type: 'block.cancel', target_id: cancellation.value.id, payload: { version: version.value, reason } })
      if (!result) return
      cancellation.value = null
      success.value = '该停用记录已撤销，其他重叠停用记录保持生效'
      await afterWrite()
    } catch (failure) { formError.value = failureText(failure) }
    finally { saving.value = false }
  }

  function dispose() { alive = false; loadSequence++ }

  return {
    loading, error, formError, success, saving, version, weekly, exceptions, blocks, seats,
    mode, weekday, date, windows, scheduleReason, blockId, blockForm, cancellation, cancelReason, changeConfirm,
    weekdays, scopes, existingException,
    loadAll, chooseExceptionDate, loadSelection, addWindow, afterWrite,
    saveSchedule, editBlock, saveBlock, openCancellation, cancelBlock, dispose
  }
}
