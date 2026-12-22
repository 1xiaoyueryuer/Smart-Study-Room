import { computed, ref } from 'vue'
import { formatCampusDateTime } from './campusDateTime.js'

export function useResourceChangeConfirm({ previewResourceChange, confirmResourceChange, crypto }) {
  const visible = ref(false), loading = ref(false), submitting = ref(false), uncertain = ref(false), stale = ref(false)
  const preview = ref(null), error = ref(''), operationId = ref(''), coordinationConfirmed = ref(false), coordinationNote = ref('')
  const locked = computed(() => submitting.value || uncertain.value)
  const impactCount = computed(() => preview.value ? preview.value.pending.length + preview.value.in_use.length : 0)
  const changeLabels = { 'room.update': '编辑空间', 'seat.update': '编辑座位', 'opening.save': '保存开放安排', 'opening.delete_exception': '删除日期例外', 'block.create': '新增临时停用', 'block.update': '编辑临时停用', 'block.cancel': '撤销临时停用' }
  const changeSummary = computed(() => {
    if (!preview.value) return []
    const { change_type, payload: p } = preview.value.normalized_proposal
    if (change_type === 'room.update') return [`名称：${p.name}`, `位置：${p.building || '楼栋未登记'} · ${p.floor || '楼层未登记'} · ${p.location || '详细位置未登记'}`, `空间状态：${p.enabled ? '启用' : '停用'}；布局${p.seat_rows}行×${p.seat_cols}列`, `说明：${p.description || '未填写'}`]
    if (change_type === 'seat.update') return [`新编号：${p.seat_no}；位置：${p.row_no}行${p.col_no}列`, `状态：${({ available: '可用', maintenance: '维护中', disabled: '停用' })[p.status] || p.status}`, `区域：${({ regular: '普通区', quiet: '静音区', discussion: '研讨区', computer: '机房区' })[p.zone] || p.zone}；${p.has_power ? '有电源' : '无电源'}；${p.near_window ? '靠窗' : '非靠窗'}`]
    if (change_type === 'opening.save') return [`安排：${p.date || '星期' + ['', '一', '二', '三', '四', '五', '六', '日'][p.weekday]}`, `开放：${p.windows.length ? p.windows.map(window => `${window.start}–${window.end}`).join('、') : '整日闭馆（空窗口）'}`]
    if (change_type === 'opening.delete_exception') return [`删除${p.date}的日期例外，恢复该日星期安排`]
    if (change_type === 'block.create' || change_type === 'block.update') return [`停用范围：${p.seat_id ? '单个座位' : '整个自习室'}`, `停用时段：${formatCampusDateTime(p.start_at)} 至 ${formatCampusDateTime(p.end_at)}`]
    if (change_type === 'block.cancel') return ['撤销所选临时停用安排，其他停用安排继续生效。']
    return []
  })
  let proposal = null, confirmBody = null, resolveRun = null, sequence = 0, alive = true
  const copy = value => JSON.parse(JSON.stringify(value))

  function finish(result) {
    submitting.value = false; uncertain.value = false; loading.value = false; visible.value = false; sequence++
    const resolve = resolveRun; resolveRun = null; resolve?.(result)
  }
  function cancel() { if (locked.value) return; loading.value = false; finish(false) }
  function onVisibility(value) { if (!value) cancel() }
  function run(value) {
    if (!alive || locked.value) return Promise.reject(new Error('已有提交结果尚未确认，请先以当前操作ID核对，不要新建变更'))
    if (resolveRun) finish(false)
    proposal = copy(value); preview.value = null; confirmBody = null; error.value = ''; operationId.value = ''; stale.value = false; uncertain.value = false; coordinationConfirmed.value = false; coordinationNote.value = ''; visible.value = true
    const result = new Promise(resolve => { resolveRun = resolve })
    void loadPreview()
    return result
  }

  async function loadPreview() {
    if (!alive || !visible.value || locked.value || !proposal) return
    const ticket = ++sequence
    loading.value = true; error.value = ''; stale.value = true; preview.value = null; confirmBody = null; operationId.value = ''; coordinationConfirmed.value = false
    try {
      const response = await previewResourceChange(copy(proposal))
      if (!alive || ticket !== sequence) return
      const value = response.data
      if (!value?.normalized_proposal || !value.impact_hash || !value.versions || !Array.isArray(value.pending) || !Array.isArray(value.in_use) || value.summary?.immediate_termination !== true) throw new Error('影响预览数据不完整，请重试；尚未执行变更')
      preview.value = copy(value); operationId.value = crypto.randomUUID(); stale.value = false
    } catch (failure) { if (alive && ticket === sequence) error.value = `${failure.message}。尚未确认写入；若资源版本已变化，请返回表单刷新并重新核对，原输入保留。` }
    finally { if (alive && ticket === sequence) loading.value = false }
  }

  async function confirm() {
    if (!alive || !visible.value || submitting.value || loading.value || !preview.value || stale.value) return
    error.value = ''
    if (!uncertain.value) {
      if (preview.value.in_use.length && (!coordinationConfirmed.value || !coordinationNote.value.trim() || coordinationNote.value.trim().length > 1000)) { error.value = '请确认已现场协调，并填写不超过 1000 字的协调情况。'; return }
      confirmBody = copy({ proposal: preview.value.normalized_proposal, impact_hash: preview.value.impact_hash, operation_id: operationId.value, ...(preview.value.in_use.length ? { coordination: { confirmed: true, note: coordinationNote.value.trim() } } : {}) })
    }
    const ticket = sequence
    submitting.value = true
    try {
      const response = await confirmResourceChange(copy(confirmBody))
      if (!alive || ticket !== sequence) return
      if (response.data?.operation_id !== confirmBody.operation_id || !Number.isInteger(response.data?.cancelled_count) || response.data.cancelled_count < 0) throw new Error('变更回执不完整，需以原操作ID核对')
      uncertain.value = false
      finish(response.data)
    } catch (failure) {
      if (!alive || ticket !== sequence) return
      uncertain.value = failure.status == null || failure.status === 408 || failure.status >= 500
      if (uncertain.value) error.value = '提交结果尚未确认。请保留当前操作，以同一操作ID主动重试核对；不要重新创建变更，也不要据此认定资源或预约未改变。'
      else if (failure.status === 409) { stale.value = true; error.value = `${failure.message}。当前预览已失效，本次未执行新变更；请重新预览并核对清单，不能沿用旧清单确认。` }
      else error.value = failure.status === 403 ? `无资源变更权限：${failure.message}` : failure.message
    } finally { if (alive && ticket === sequence) submitting.value = false }
  }

  function dispose() {
    alive = false; sequence++
    const resolve = resolveRun; resolveRun = null; resolve?.(false)
  }

  return {
    visible, loading, submitting, uncertain, stale, preview, error, operationId,
    coordinationConfirmed, coordinationNote, locked, impactCount, changeLabels, changeSummary,
    run, cancel, onVisibility, loadPreview, confirm, dispose
  }
}
