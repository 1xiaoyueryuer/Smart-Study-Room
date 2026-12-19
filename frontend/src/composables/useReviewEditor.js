import { ref } from 'vue'

export function useReviewEditor({
  emit, getMyReview, createMyReview, updateMyReview,
  reviewIntent, validReviewDetail, validReviewReceipt, crypto
}) {
  const visible = ref(false), target = ref(null), detail = ref(null), loading = ref(false), submitting = ref(false), error = ref(''), receipt = ref(null), pending = ref(null), readPending = ref(false), editing = ref(false), stale = ref(false)
  const usageLabel = ref('')
  const form = ref({ rating: null, content: '' }), base = ref(null), drafts = new Map()
  let alive = true, sequence = 0

  function remember() { if (target.value && editing.value) drafts.set(target.value, { form: JSON.parse(JSON.stringify(form.value)), base: base.value && JSON.parse(JSON.stringify(base.value)) }) }
  function initialize(value) { base.value = value.review ? { id: value.review.id, version: value.review.version } : null; form.value = value.review ? { rating: value.review.rating, content: value.review.content } : { rating: null, content: '' } }
  async function open(id, label = '') {
    if (submitting.value || pending.value || readPending.value || !Number.isSafeInteger(id) || id < 1) return false
    remember()
    target.value = id
    usageLabel.value = label
    detail.value = null
    error.value = ''
    receipt.value = null
    stale.value = false
    const saved = drafts.get(id)
    form.value = saved ? JSON.parse(JSON.stringify(saved.form)) : { rating: null, content: '' }
    base.value = saved?.base || null
    editing.value = Boolean(saved)
    visible.value = true
    await load()
    return true
  }
  async function load() {
    if (submitting.value || pending.value) return; const ticket = ++sequence, id = target.value; loading.value = true; error.value = ''
    try {
      const { data } = await getMyReview(id)
      if (!alive || ticket !== sequence) return
      if (!validReviewDetail(data, id) || readPending.value && (!data.review || data.review.id !== receipt.value.review.id || data.review.version < receipt.value.review.version)) throw new Error('本人评价详情不完整，请重试读取')
      detail.value = data
      const saved = drafts.get(id)
      if (readPending.value) { readPending.value = false; initialize(data); editing.value = false }
      else if (saved) { form.value = JSON.parse(JSON.stringify(saved.form)); base.value = saved.base; editing.value = true; stale.value = (saved.base?.version ?? null) !== (data.review?.version ?? null) }
      else { initialize(data); editing.value = data.review === null }
    } catch (e) { if (alive && ticket === sequence) error.value = (readPending.value ? '评价已保存，当前详情读取失败；请只重试读取：' : '') + e.message }
    finally { if (alive && ticket === sequence) loading.value = false }
  }
  function edit() { if (loading.value || submitting.value || pending.value || readPending.value || !detail.value?.eligibility.can_review) return; initialize(detail.value); editing.value = true; stale.value = false; error.value = '' }
  function adoptVersion() { if (!detail.value || pending.value || readPending.value) return; base.value = detail.value.review ? { id: detail.value.review.id, version: detail.value.review.version } : null; stale.value = false }
  function close() { if (submitting.value || pending.value || readPending.value) return; remember(); visible.value = false; sequence++ }
  async function save() {
    if (loading.value || submitting.value || readPending.value || stale.value) return
    if (!pending.value) {
      if (!editing.value || !detail.value?.eligibility.can_review) return
      try { const body = { ...reviewIntent(form.value), operation_id: crypto.randomUUID() }; if (base.value) body.version = base.value.version; pending.value = { id: target.value, action: base.value ? 'update' : 'create', reviewId: base.value?.id, body } }
      catch (e) { error.value = e.message; return }
    }
    const frozen = pending.value, ticket = sequence; submitting.value = true; error.value = ''
    try {
      const { data } = await (frozen.action === 'create' ? createMyReview : updateMyReview)(frozen.id, frozen.body)
      if (!alive || ticket !== sequence) return
      if (!validReviewReceipt(data, frozen)) throw new Error('评价回执不完整，请保留原请求核对')
      receipt.value = data
      pending.value = null
      drafts.delete(frozen.id)
      editing.value = false
      readPending.value = true
      emit('saved')
    } catch (e) { if (!alive || ticket !== sequence) return; error.value = e.message; if (e.status >= 400 && e.status < 500) { pending.value = null; remember(); detail.value = null; stale.value = true } }
    finally { if (alive && ticket === sequence) submitting.value = false }
    if (alive && ticket === sequence && readPending.value) await load()
  }
  function dispose() { alive = false; sequence++; drafts.clear() }

  return {
    visible, target, detail, loading, submitting, error, receipt, pending, readPending, editing, stale,
    usageLabel, form, base, open, load, edit, adoptVersion, close, save, dispose
  }
}
