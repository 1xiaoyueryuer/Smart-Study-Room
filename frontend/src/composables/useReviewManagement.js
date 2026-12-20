import { ref } from 'vue'

export function useReviewManagement({
  listAdminReviews, getAdminReview, replyReview, hideReview, getRooms,
  validAdminReview, validReviewPage, moderationIntent, validModerationReceipt, crypto
}) {
  const items = ref(null), page = ref(1), room = ref(''), hidden = ref(''), rooms = ref([])
  const roomsLoading = ref(false), roomsError = ref(''), loading = ref(false), listError = ref('')
  const selected = ref(null), detail = ref(null), detailLoading = ref(false), error = ref('')
  const draft = ref({ reply: '', reason: '' }), dialog = ref(false), action = ref(null), pending = ref(null)
  const submitting = ref(false), readPending = ref(false), receipt = ref(null), stale = ref(false)
  let alive = true, listTicket = 0, detailTicket = 0
  const drafts = new Map(), copy = x => JSON.parse(JSON.stringify(x))

  function locked() { return submitting.value || pending.value || readPending.value }
  async function loadRooms() {
    roomsLoading.value = true
    roomsError.value = ''
    try {
      const { data } = await getRooms()
      if (!alive) return
      if (!Array.isArray(data)) throw new Error('空间列表不完整')
      rooms.value = data
    } catch (e) {
      if (alive) roomsError.value = e.message
    } finally {
      if (alive) roomsLoading.value = false
    }
  }
  async function loadList(next = 1) {
    if (locked()) return
    if (!Number.isSafeInteger(next) || next < 1) {
      listError.value = '页码须为正整数'
      return
    }
    const request = { page: next, page_size: 10 }
    if (room.value) {
      const id = Number(room.value)
      if (!Number.isSafeInteger(id) || id < 1) {
        listError.value = '空间编号须为正整数'
        return
      }
      request.room_id = id
    }
    if (hidden.value !== '') request.hidden = hidden.value
    const ticket = ++listTicket
    loading.value = true
    listError.value = ''
    try {
      const { data } = await listAdminReviews(request)
      if (!alive || ticket !== listTicket) return
      if (!validReviewPage(data, request, validAdminReview)) throw new Error('管理评价列表不完整')
      items.value = data
      page.value = next
    } catch (e) {
      if (alive && ticket === listTicket) listError.value = e.message
    } finally {
      if (alive && ticket === listTicket) loading.value = false
    }
  }
  async function open(id, internal = false) {
    if (locked() && !internal) return
    if (selected.value !== id) {
      if (selected.value) drafts.set(selected.value, copy(draft.value))
      draft.value = copy(drafts.get(id) || { reply: '', reason: '' })
      receipt.value = null
      selected.value = id
    }
    const ticket = ++detailTicket
    detailLoading.value = true
    error.value = ''
    stale.value = false
    if (!internal) detail.value = null
    const recovering = readPending.value
    try {
      const { data } = await getAdminReview(id)
      if (!alive || ticket !== detailTicket) return
      if (!validAdminReview(data) || data.id !== id || readPending.value && data.version < receipt.value.review.version) {
        throw new Error('管理评价详情不完整')
      }
      detail.value = data
      readPending.value = false
      if (recovering) await loadList(page.value)
    } catch (e) {
      if (alive && ticket === detailTicket) error.value = (readPending.value ? '操作已保存，仅重试读取最新详情：' : '') + e.message
    } finally {
      if (alive && ticket === detailTicket) detailLoading.value = false
    }
  }
  function closeDetail() {
    if (locked()) return
    selected.value = null
    detail.value = null
    error.value = ''
    receipt.value = null
    stale.value = false
  }
  function prepare(kind) {
    if (locked() || detailLoading.value || stale.value || !detail.value) return
    try {
      moderationIntent(kind, kind === 'reply' ? draft.value.reply : draft.value.reason, detail.value.version)
      action.value = kind
      dialog.value = true
      error.value = ''
    } catch (e) {
      error.value = e.message
    }
  }
  function close() {
    if (!locked()) dialog.value = false
  }
  async function confirm() {
    if (submitting.value || detailLoading.value || readPending.value || stale.value) return
    if (!pending.value) {
      if (!dialog.value || !detail.value) return
      try {
        pending.value = {
          id: detail.value.id,
          action: action.value,
          original: copy(detail.value),
          body: {
            ...moderationIntent(action.value, action.value === 'reply' ? draft.value.reply : draft.value.reason, detail.value.version),
            operation_id: crypto.randomUUID()
          }
        }
      } catch (e) {
        error.value = e.message
        return
      }
    }
    const frozen = pending.value, ticket = detailTicket
    submitting.value = true
    error.value = ''
    try {
      const { data } = await (frozen.action === 'reply' ? replyReview : hideReview)(frozen.id, frozen.body)
      if (!alive || ticket !== detailTicket) return
      if (!validModerationReceipt(data, frozen)) throw new Error('回执不完整，请保留原请求核对')
      receipt.value = data
      pending.value = null
      dialog.value = false
      readPending.value = true
      drafts.delete(frozen.id)
      draft.value = { reply: '', reason: '' }
    } catch (e) {
      if (!alive || ticket !== detailTicket) return
      error.value = e.message
      if (e.status >= 400 && e.status < 500) {
        pending.value = null
        dialog.value = false
        stale.value = true
      }
    } finally {
      if (alive && ticket === detailTicket) submitting.value = false
    }
    if (alive && ticket === detailTicket && readPending.value) await open(frozen.id, true)
  }
  function dispose() {
    alive = false
    listTicket++
    detailTicket++
    drafts.clear()
  }

  return {
    items, page, room, hidden, rooms, roomsLoading, roomsError, loading, listError,
    selected, detail, detailLoading, error, draft, dialog, action, pending,
    submitting, readPending, receipt, stale, locked,
    loadRooms, loadList, open, closeDetail, prepare, close, confirm, dispose
  }
}
