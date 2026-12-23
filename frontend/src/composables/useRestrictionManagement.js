import { computed, h, ref } from 'vue'
import { formatCampusDateTime } from './campusDateTime.js'
import { recordQuery, validRecordPage, recordFields } from './recordPage.js'

export function useRestrictionManagement({
  listUsers, listAdminRestrictions, getAdminRestriction, createRestriction, releaseRestriction,
  restrictionPayload, validEligibility, offsetInstant, confirmDialog, crypto
}) {
  const snapshot = ref(null), snapshotQuery = ref(null), fields = recordFields('restriction', true)
  const users = ref([]), usersError = ref(''), items = ref([]), loaded = ref(false), loading = ref(false), error = ref(''), filters = ref({ user_id: null, status: null }), applied = ref(null)
  const blank = () => ({ reason: '', verification_note: '', facts_confirmed: false })
  const form = ref({ ...blank(), user_id: null, ends_at: '' }), releaseForm = ref(blank()), selected = ref(null), submitting = ref(false), unknown = ref(false), readPending = ref(false), pending = ref(null), actionError = ref(''), receipt = ref(null)
  const selectedDetails = ref(null), detailLoading = ref(false), detailMode = ref('release'), createOpen = ref(false)
  let selectionSequence = 0
  const busy = computed(() => submitting.value || unknown.value || readPending.value || detailLoading.value)

  function closeDetail() { if (busy.value) return; selected.value = null; selectedDetails.value = null; detailMode.value = 'release'; releaseForm.value = blank(); actionError.value = '' }
  function openCreate() { if (busy.value) return; actionError.value = ''; createOpen.value = true }
  function closeCreate() { if (busy.value) return; createOpen.value = false }
  const userOptions = computed(() => [{ value: null, label: '明确选择普通用户' }, ...users.value.filter(user => ['student', 'staff'].includes(user.role)).map(user => ({ value: user.id, label: user.campus_id || user.username }))])
  const filterUserOptions = computed(() => [{ value: null, label: '全部账号记录（含历史余效）' }, ...users.value.map(user => ({ value: user.id, label: `#${user.id} ${user.real_name} / ${user.username}${user.role === 'admin' ? '（管理员历史记录）' : ''}` }))])
  const copy = value => JSON.parse(JSON.stringify(value))
  let alive = true, sequence = 0

  async function loadUsers() { usersError.value = ''; try { const response = await listUsers(); if (alive) users.value = response.data } catch (failure) { if (alive) usersError.value = failure.message } }

  async function loadList({ afterWrite = false, useApplied = true, allowDuringWrite = false, page } = {}) {
    if ((submitting.value || unknown.value) && !afterWrite && !allowDuringWrite) return false
    const ticket = ++sequence, source = useApplied && applied.value ? applied.value : filters.value
    let query
    try { query = recordQuery(source, useApplied ? page || snapshot.value?.page || 1 : 1) }
    catch (e) { error.value = e.message; return false }
    loading.value = true; error.value = ''
    try {
      const response = await listAdminRestrictions(query)
      if (!alive || ticket !== sequence) return false
      if (!validRecordPage(response.data, query)) throw new Error('管理限制分页返回不完整')
      items.value = response.data.items; applied.value = copy(source); snapshot.value = response.data; snapshotQuery.value = { ...query }; loaded.value = true
      if (selected.value) selected.value = items.value.find(item => item.id === selected.value.id) || { ...selected.value, unverified: true }
      if (afterWrite) { if (pending.value?.action === 'create') form.value = { ...blank(), user_id: form.value.user_id, ends_at: '' }; else releaseForm.value = blank(); readPending.value = false; pending.value = null }
      return true
    } catch (failure) {
      if (alive && ticket === sequence) error.value = afterWrite ? '操作已保存。列表更新失败，请刷新列表。' : failure.message
      return false
    } finally { if (alive && ticket === sequence) loading.value = false }
  }

  async function choose(record, { keepDraft = false, viewOnly = false } = {}) {
    if (busy.value) return; const ticket = ++selectionSequence; detailMode.value = viewOnly ? 'view' : 'release'; selected.value = { ...record, unverified: true }; selectedDetails.value = null
    if (!keepDraft) releaseForm.value = blank(); actionError.value = ''; detailLoading.value = true
    try {
      const { data } = await getAdminRestriction(record.id)
      if (!alive || ticket !== selectionSequence) return
      if (data?.id !== record.id || !Number.isSafeInteger(data.subject?.id)) throw new Error('管理限制详情不完整')
      selected.value = data; selectedDetails.value = data
    } catch (e) { if (alive && ticket === selectionSequence) actionError.value = e.message }
    finally { if (alive && ticket === selectionSequence) detailLoading.value = false }
  }

  function validReceipt(value, operation) {
    const record = value?.restriction, effects = value?.effects
    return value?.operation_id === operation.body.operation_id && Number.isSafeInteger(record?.id) && record.id > 0 && record.subject?.id === operation.user_id && Number.isInteger(record.version) && ['active', 'expired', 'released'].includes(record.status) && validEligibility(value.eligibility) && Array.isArray(effects?.cancelled_pending) && Number.isSafeInteger(effects.settled_unused_count) && effects.settled_unused_count >= 0 && Number.isSafeInteger(effects.continued_checked_in_count) && effects.continued_checked_in_count >= 0 && effects.cancelled_pending.every(row => Number.isSafeInteger(row.reservation_id) && row.reservation_id > 0 && row.status === 'cancelled' && row.termination_reason === 'admin_restriction') && (operation.action === 'create' ? record.source === 'manual' && offsetInstant(record.starts_at) !== null && record.reason === operation.body.reason && offsetInstant(record.ends_at) !== null && offsetInstant(record.ends_at) === offsetInstant(operation.body.ends_at) && Number.isSafeInteger(record.notification_id) && record.notification_id > 0 && offsetInstant(record.notified_at) !== null : record.id === operation.id && record.status === 'released' && offsetInstant(record.released_at) !== null && record.release_reason === operation.body.reason && Number.isSafeInteger(record.release_notification_id) && record.release_notification_id > 0 && offsetInstant(record.release_notified_at) !== null)
  }

  async function sendPending() {
    const operation = copy(pending.value); actionError.value = ''
    try {
      const response = await (operation.action === 'create' ? createRestriction(operation.body) : releaseRestriction(operation.id, operation.body))
      if (!alive) return
      if (!validReceipt(response.data, operation)) throw new Error('暂时无法确认操作结果')
      receipt.value = response.data; unknown.value = false; readPending.value = true; await loadList({ afterWrite: true, useApplied: true }); if (operation.action === 'create') createOpen.value = false
    } catch (failure) {
      if (!alive) return; unknown.value = failure.status == null || failure.status === 408 || failure.status >= 500
      actionError.value = unknown.value ? '暂时无法确认结果。可以重试确认本次操作，已填写的内容会保留。' : failure.message
      if (!unknown.value && failure.status === 409) { actionError.value = actionError.value.replace(/[。.!！?？]+$/u, '') + '。请核对更新后的记录，已填写的内容会保留。'; await loadList({ useApplied: true, allowDuringWrite: true }) }
    }
  }

  async function act(action) {
    if (busy.value || loading.value) return
    let payload, user, record
    try {
      if (action === 'create') { payload = restrictionPayload(form.value); user = users.value.find(item => item.id === payload.user_id && ['student', 'staff'].includes(item.role)); if (!user) throw new Error('请先读取并明确选择真实普通账号') }
      else { record = selected.value; if (!record || record.status !== 'active' || record.unverified) return; payload = { ...restrictionPayload(releaseForm.value, true), version: record.version }; user = record.subject }
    } catch (failure) { actionError.value = failure.message; return }
    pending.value = { action, id: record?.id || null, user_id: user.id, body: { ...payload, operation_id: crypto.randomUUID() } }; submitting.value = true; actionError.value = ''; receipt.value = null
    const operation = copy(pending.value)
    const creating = action === 'create'
    const summary = h('div', [
      h('p', `${user.real_name || user.username} · ${user.campus_id || user.username}`),
      h('p', creating
        ? `暂停新预约，立即生效，截止 ${formatCampusDateTime(payload.ends_at)}。`
        : '解除当前这条预约限制。该账号的其他限制仍然有效。'),
      h('p', creating
        ? '仍可签到的预约会被取消，使用中的预约继续。'
        : '已取消的预约需要重新预约。'),
      h('p', `公开原因：${payload.reason}`),
      h('details', [
        h('summary', '查看核实依据和处理规则'),
        h('p', `私有核实依据：${payload.verification_note}`),
        h('p', creating
          ? '已过签到期限的预约按原规则结算。因本次限制取消的预约不会新增违规。'
          : '解除全部限制后，如累计违规达到限制条件，系统可能立即开始新的预约限制。')
      ])
    ])
    try {
      try { await confirmDialog(summary, creating ? '确认暂停预约' : '确认解除限制', { type: 'warning', confirmButtonText: creating ? '暂停预约' : '解除限制' }) } catch { return }
      if (alive && pending.value?.body.operation_id === operation.body.operation_id) await sendPending()
    } finally { if (alive) submitting.value = false }
  }

  async function retryUnknown() { if (!unknown.value || submitting.value || !pending.value) return; submitting.value = true; try { await sendPending() } finally { if (alive) submitting.value = false } }
  function refresh() { return loadList({ afterWrite: readPending.value, useApplied: true }) }
  function dispose() { alive = false; sequence++; selectionSequence++ }

  return {
    snapshot, snapshotQuery, fields, users, usersError, items, loaded, loading, error, filters, applied,
    form, releaseForm, selected, submitting, unknown, readPending, pending, actionError, receipt,
    selectedDetails, detailLoading, detailMode, createOpen, busy, userOptions, filterUserOptions,
    loadUsers, loadList, choose, act, retryUnknown, refresh, openCreate, closeCreate, closeDetail, dispose
  }
}
