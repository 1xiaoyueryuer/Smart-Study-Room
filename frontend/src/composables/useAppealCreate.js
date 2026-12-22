import { computed, ref } from 'vue'

export function useAppealCreate({
  route, getAppealEligibility, createAppeal, getAppeal, uploadAppealAttachment,
  appealPayload, validAppealDetail, validAppealEligibility, offsetInstant, positiveId,
  useEvidenceUploadQueue, crypto
}) {
  const violation = ref(null), eligibility = ref(null), loading = ref(false), loadError = ref(''), description = ref(''), submitting = ref(false), unknown = ref(false), error = ref(''), receipt = ref(null), record = ref(null), reading = ref(false), readError = ref('')
  const violationId = ref(null)
  const locked = computed(() => submitting.value || unknown.value || !!receipt.value), canSubmit = computed(() => !!eligibility.value?.can_submit && !loading.value && !loadError.value)
  let alive = true, scope = 0, sequence = 0, readSequence = 0, frozen = null, frozenBasis = null, fingerprint = ''
  const queue = useEvidenceUploadQueue({ uploadFile: uploadAppealAttachment, isLocked: () => locked.value || !canSubmit.value, isActive: () => alive, setError: text => { error.value = text } })
  const { items, uploading, uploadItem, selectFiles, removeItem } = queue

  async function loadEligibility() {
    if (locked.value) return; const ticket = ++sequence, id = violationId.value; loading.value = true; loadError.value = ''
    if (!id) { loading.value = false; loadError.value = '请先选择要申诉的违规记录。'; return }
    try {
      const response = await getAppealEligibility(id)
      if (!alive || ticket !== sequence) return
      if (!validAppealEligibility(response.data, id)) throw new Error('暂时无法查看能否申诉。')
      violation.value = response.data.violation; eligibility.value = response.data.eligibility
    } catch (failure) { if (alive && ticket === sequence) loadError.value = failure.message }
    finally { if (alive && ticket === sequence) loading.value = false }
  }
  async function refreshCreated() {
    if (!receipt.value) return; const ticket = ++readSequence, id = receipt.value.id; reading.value = true; readError.value = ''
    try {
      const response = await getAppeal(id)
      if (!alive || ticket !== readSequence) return
      if (!validAppealDetail(response.data) || response.data.id !== id) throw new Error('申诉详情返回不完整')
      record.value = response.data
    } catch (failure) { if (alive && ticket === readSequence) readError.value = '申诉已保存，暂时无法加载进度。' }
    finally { if (alive && ticket === readSequence) reading.value = false }
  }
  async function submit() {
    if (submitting.value || uploading.value || receipt.value || (!unknown.value && !canSubmit.value)) return; error.value = ''
    if (!unknown.value) {
      try {
        const body = appealPayload(description.value, items.value), signature = JSON.stringify(body)
        if (!frozen || fingerprint !== signature) { frozen = { ...body, operation_id: crypto.randomUUID() }; frozenBasis = { id: eligibility.value.notification_id, notified_at: eligibility.value.notified_at, deadline: eligibility.value.deadline }; fingerprint = signature }
      } catch (failure) { error.value = failure.message; return }
    }
    const ticket = scope, id = violationId.value, body = JSON.parse(JSON.stringify(frozen)); submitting.value = true
    try {
      const response = await createAppeal(id, body)
      if (!alive || ticket !== scope) return
      const value = response.data, detail = value?.appeal
      if (value?.operation_id !== body.operation_id || !validAppealDetail(detail) || detail.violation_id !== id || !(detail.status === 'submitted' || (value.replayed === true && ['approved', 'rejected'].includes(detail.status))) || detail.notification_basis.id !== frozenBasis?.id || offsetInstant(detail.notification_basis.notified_at) !== offsetInstant(frozenBasis.notified_at) || offsetInstant(detail.notification_basis.deadline) !== offsetInstant(frozenBasis.deadline) || detail.description !== body.description || detail.attachments.length !== body.attachment_ids.length || new Set(detail.attachments.map(item => item.id)).size !== body.attachment_ids.length || detail.attachments.some(item => !body.attachment_ids.includes(item.id))) throw new Error('申诉回执不完整，请以原操作ID核对')
      unknown.value = false; receipt.value = detail; record.value = null; await refreshCreated()
    } catch (failure) {
      if (!alive || ticket !== scope) return; unknown.value = failure.status == null || failure.status === 408 || failure.status >= 500
      error.value = unknown.value ? '暂时无法确认申诉是否已提交。' : failure.message
      if (!unknown.value && failure.status === 409) {
        if (failure.details?.code === 'appeal_pending' && Number.isSafeInteger(failure.details.existing_appeal?.id)) {
          eligibility.value = { ...eligibility.value, can_submit: false, blocked_by: 'pending', existing_appeal: failure.details.existing_appeal }
        } else if (failure.details?.code === 'appeal_not_eligible' && typeof failure.details.eligibility?.can_submit === 'boolean') {
          eligibility.value = failure.details.eligibility
        }
        error.value = eligibility.value?.can_submit ? '申诉未提交，你填写的内容已保留。' : ''
      }
    } finally { if (alive && ticket === scope) submitting.value = false }
  }
  function resetForRoute() {
    scope++; sequence++; readSequence++; queue.reset(); violation.value = null; eligibility.value = null; receipt.value = null; record.value = null; description.value = ''; error.value = ''; readError.value = ''; unknown.value = false; submitting.value = false; reading.value = false; frozen = null; frozenBasis = null; fingerprint = ''
    try { violationId.value = positiveId(route.query.violation_id) } catch { violationId.value = null }
    void loadEligibility()
  }
  function getFrozen() { return frozen }
  function dispose() { alive = false; scope++; sequence++; readSequence++; queue.dispose() }

  return {
    violation, eligibility, loading, loadError, description, submitting, unknown, error, receipt, record, reading, readError,
    violationId, locked, canSubmit, items, uploading, uploadItem, selectFiles, removeItem,
    loadEligibility, refreshCreated, submit, resetForRoute, getFrozen, dispose
  }
}
