import { computed, ref } from 'vue'

export function useAppealReviewConfirm({ previewAppealReview, confirmAppealReview, validAppealDetail, validEligibility, crypto }) {
  const visible = ref(false), loading = ref(false), submitting = ref(false), unknown = ref(false), stale = ref(true), preview = ref(null), error = ref(''), operationId = ref('')
  const targetId = ref(null)
  const locked = computed(() => submitting.value || unknown.value)
  let intent = null, body = null, expected = null, resolver = null, alive = true, sequence = 0
  const copy = value => JSON.parse(JSON.stringify(value))

  function finish(result) { submitting.value = false; unknown.value = false; loading.value = false; visible.value = false; sequence++; const resolve = resolver; resolver = null; resolve?.(result) }
  function cancel() { if (locked.value) return; loading.value = false; finish(false) }
  function run(id, value) {
    if (locked.value) throw new Error('原审核结果未确认，请先以原操作ID核对')
    if (resolver) finish(false)
    targetId.value = id; intent = copy(value); preview.value = null; body = null; expected = null; unknown.value = false; error.value = ''; operationId.value = ''; visible.value = true
    const pending = new Promise(resolve => { resolver = resolve }); void loadPreview(); return pending
  }
  async function loadPreview() {
    if (!alive || !visible.value || locked.value) return; const ticket = ++sequence; loading.value = true; stale.value = true; error.value = ''; preview.value = null; body = null; expected = null; operationId.value = ''
    try {
      const response = await previewAppealReview(targetId.value, copy(intent))
      if (!alive || ticket !== sequence) return
      const value = response.data
      if (value?.appeal_id !== targetId.value || value.appeal_version !== intent.version || !value.normalized_intent || ['version', 'decision', 'reason', 'verification_note', 'facts_confirmed'].some(key => value.normalized_intent[key] !== intent[key]) || !value.impact_hash || !Number.isSafeInteger(value.violation_change?.id) || value.violation_change.id <= 0 || !(intent.decision === 'approved' ? ['revoked', 'already_revoked'].includes(value.violation_change.action) : value.violation_change.action === 'unchanged') || !Array.isArray(value.automatic_recalculations) || !Array.isArray(value.other_active_restrictions)) throw new Error('审核预览返回不完整，请重新核对，尚未确认写入')
      preview.value = copy(value); operationId.value = crypto.randomUUID(); stale.value = false
    } catch (failure) { if (alive && ticket === sequence) error.value = failure.message }
    finally { if (alive && ticket === sequence) loading.value = false }
  }
  async function confirm() {
    if (!alive || !visible.value || submitting.value || loading.value || !preview.value || stale.value) return
    if (!unknown.value) { body = copy({ ...preview.value.normalized_intent, impact_hash: preview.value.impact_hash, operation_id: operationId.value }); expected = { violation_id: preview.value.violation_change.id, version: preview.value.appeal_version + 1, violation_action: preview.value.violation_change.action } }
    const ticket = sequence; submitting.value = true; error.value = ''
    try {
      const response = await confirmAppealReview(targetId.value, copy(body))
      if (!alive || ticket !== sequence) return
      const value = response.data
      if (value?.operation_id !== body.operation_id || !validAppealDetail(value.appeal) || value.appeal.id !== targetId.value || value.appeal.violation_id !== expected.violation_id || value.appeal.version !== expected.version || value.appeal.status !== body.decision || value.review?.violation_action !== expected.violation_action || value.effects?.violation_action !== expected.violation_action || value.appeal.review?.decision !== value.review?.decision || value.appeal.review?.reason !== value.review?.reason || value.appeal.review?.violation_action !== value.review?.violation_action || value.review?.decision !== body.decision || value.review.reason !== body.reason || value.appeal.review?.id !== value.review.id || value.review.verification_note !== body.verification_note || value.review.facts_confirmed !== true || !Number.isSafeInteger(value.review.id) || !Array.isArray(value.effects?.automatic_recalculations) || !validEligibility(value.eligibility)) throw new Error('审核回执不完整，请以原操作ID核对')
      unknown.value = false; finish(value)
    } catch (failure) {
      if (!alive || ticket !== sequence) return; unknown.value = failure.status == null || failure.status === 408 || failure.status >= 500
      error.value = unknown.value ? '审核结果尚未确认，原审核内容、预览指纹和操作ID已锁定；请主动以原请求重试核对，不要新建审核。' : failure.message
      if (!unknown.value && failure.status === 409) { stale.value = true; error.value = error.value.replace(/[。.!！?？]+$/u, '') + '。本次未确认审结；当前预览不可继续确认，请重新预览，原审核草稿保留。' }
    } finally { if (alive && ticket === sequence) submitting.value = false }
  }
  function dispose() { alive = false; sequence++; resolver?.(false); resolver = null }

  return {
    visible, loading, submitting, unknown, stale, preview, error, operationId, targetId, locked,
    run, loadPreview, confirm, cancel, dispose
  }
}
