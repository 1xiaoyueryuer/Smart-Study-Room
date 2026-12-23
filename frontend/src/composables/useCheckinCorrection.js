import { ref } from 'vue'

export function useCheckinCorrection({
  request, crypto, correctionIntent, validCorrectionDetail, validCorrectionReceipt
}) {
  const id = ref(''), detail = ref(null), busy = ref(false), error = ref(''), success = ref('')
  const dialog = ref(false), pending = ref(null), stale = ref(false)
  const blank = now => ({ checkin_at: now, reason: '', verification_note: '', facts_confirmed: false })
  const form = ref(blank('')), drafts = new Map()
  let alive = true, sequence = 0, selected = null

  function remember() {
    if (selected !== null) drafts.set(selected, JSON.parse(JSON.stringify(form.value)))
  }
  async function load() {
    if (busy.value || pending.value) return
    const target = Number(id.value)
    if (!Number.isSafeInteger(target) || target < 1) {
      error.value = '请输入正整数预约编号'
      return
    }
    remember()
    const ticket = ++sequence
    selected = target
    busy.value = true
    error.value = ''
    success.value = ''
    detail.value = null
    stale.value = false
    try {
      const { data } = await request.get(`/admin/reservations/${target}/checkin-correction`, { silent: true })
      if (!alive || ticket !== sequence) return
      if (!validCorrectionDetail(data, target)) throw new Error('管理预约详情不完整')
      detail.value = data
      form.value = drafts.has(target) ? JSON.parse(JSON.stringify(drafts.get(target))) : blank(data.server_now)
    } catch (e) {
      if (alive && ticket === sequence) error.value = e.message
    } finally {
      if (alive && ticket === sequence) busy.value = false
    }
  }
  function preview() {
    error.value = ''
    if (!detail.value?.can_correct || stale.value || busy.value || pending.value) return
    try {
      correctionIntent(form.value)
      dialog.value = true
    } catch (e) {
      error.value = e.message
    }
  }
  async function submit() {
    if (busy.value) return
    if (!pending.value) {
      if (!detail.value?.can_correct || stale.value || !dialog.value) return
      try {
        pending.value = {
          id: detail.value.reservation.id,
          body: { ...correctionIntent(form.value), operation_id: crypto.randomUUID() }
        }
      } catch (e) {
        error.value = e.message
        return
      }
    }
    const frozen = pending.value
    const ticket = sequence
    busy.value = true
    error.value = ''
    try {
      const { data } = await request.post(`/admin/reservations/${frozen.id}/correct-checkin`, frozen.body, { silent: true, timeout: 120000 })
      if (!alive || ticket !== sequence) return
      if (!validCorrectionReceipt(data, frozen)) throw new Error('回执不完整，请保持原请求核对')
      detail.value = data
      pending.value = null
      dialog.value = false
      drafts.delete(frozen.id)
      form.value = blank('')
      success.value = `预约#${frozen.id}补签已保存；以真实使用记录为准。`
    } catch (e) {
      if (!alive || ticket !== sequence) return
      error.value = e.message
      if (e.status >= 400 && e.status < 500) {
        remember()
        pending.value = null
        dialog.value = false
        stale.value = true
      }
    } finally {
      if (alive && ticket === sequence) busy.value = false
    }
  }
  async function openReservation(value) {
    if (busy.value || pending.value) return
    id.value = String(value)
    await load()
  }
  function dispose() {
    alive = false
    sequence++
    drafts.clear()
  }

  return {
    id, detail, busy, error, success, dialog, pending, stale, form,
    load, preview, submit, openReservation, dispose
  }
}
