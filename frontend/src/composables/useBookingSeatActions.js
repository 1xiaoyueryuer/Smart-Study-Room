export function useBookingSeatActions({
  room,
  seats,
  selected,
  queryDirty,
  loading,
  mapError,
  submitting,
  eligibilityLoading,
  restricted,
  hasWindows,
  clearSelection,
  chooseWindow,
  message,
  hoverTip,
  show3D
}) {
  function open3D() {
    if (submitting.value || !room.value || loading.value || mapError.value || !seats.value.length) return
    hoverTip.value = null
    show3D.value = true
  }

  function onSeatClick(s) {
    if (queryDirty.value || loading.value || mapError.value || submitting.value || eligibilityLoading.value || restricted.value) return
    if (!room.value?.enabled) { message.info(`空间已停用：${room.value?.resource_reason || '请查看资源说明'}`); return }
    if (s.status !== 'available') {
      message.info(`${s.status === 'maintenance' ? '该座位维护中' : '该座位已停用'}：${s.resource_reason || '未提供原因'}`)
      return
    }
    if (!hasWindows(s)) { message.info((s.closed_reasons || []).join('；') || '该座位在所选日期无满足条件的连续空档'); return }
    if (selected.value?.id !== s.id) clearSelection()
    selected.value = s
    const first = s.matching_windows?.[0] || s.available_windows?.[0]
    if (first) chooseWindow(first)
  }

  return { open3D, onSeatClick }
}
