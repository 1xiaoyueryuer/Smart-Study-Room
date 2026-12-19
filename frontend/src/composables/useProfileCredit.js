import { computed, ref } from 'vue'

export function useProfileCredit({
  auth,
  getCreditOverview,
  getRestrictionsPanel,
  getStorage,
  setTimeoutFn,
  clearTimeoutFn
}) {
  const overview = ref(null)
  const creditLoading = ref(false)
  const creditError = ref('')
  const creditHintOpen = ref(false)
  const creditChange = ref(0)
  let creditRefreshTimer
  let creditChangeTimer
  let lastCredit
  let active = true
  const setTimer = (callback, delay) => setTimeoutFn(callback, delay)
  const clearTimer = timer => clearTimeoutFn(timer)

  function rememberCredit(userId, score) {
    const key = `studyroom.profile-credit.${userId}`
    let previous = lastCredit?.key === key ? lastCredit.score : null
    try {
      const storage = getStorage?.()
      const stored = storage?.getItem(key)
      if (previous === null && stored !== null && stored !== undefined && Number.isFinite(Number(stored))) {
        previous = Number(stored)
      }
      storage?.setItem(key, String(score))
    } catch {
      // Continue comparing within this visit if browser storage is unavailable.
    }
    lastCredit = { key, score }
    return previous === null ? 0 : score - previous
  }

  function scheduleCreditRefresh(snapshot) {
    clearTimer(creditRefreshTimer)
    const delay = Date.parse(snapshot?.reset_at) - Date.parse(snapshot?.server_now)
    if (delay > 0) {
      creditRefreshTimer = setTimer(() => {
        void loadCredit(false)
        void getRestrictionsPanel?.()?.refresh?.()
      }, delay)
    }
  }

  async function loadCredit(announceChange = true) {
    if (!active || creditLoading.value) return
    const userId = auth.user?.id
    creditLoading.value = true
    creditError.value = ''
    clearTimer(creditChangeTimer)
    creditChange.value = 0
    try {
      const { data } = await getCreditOverview()
      if (!active || auth.user?.id !== userId) return
      overview.value = data
      if (userId != null && !data?.history_only && Number.isFinite(data?.score)) {
        const change = rememberCredit(userId, data.score)
        if (announceChange && change) {
          creditChange.value = change
          creditChangeTimer = setTimer(() => { creditChange.value = 0 }, 3600)
        }
      }
      scheduleCreditRefresh(data)
    } catch (failure) {
      if (!active || auth.user?.id !== userId) return
      overview.value = null
      creditHintOpen.value = false
      creditError.value = failure.message
    } finally {
      if (active) creditLoading.value = false
    }
  }

  function dispose() {
    active = false
    clearTimer(creditRefreshTimer)
    clearTimer(creditChangeTimer)
  }

  const creditLogs = computed(() => {
    const current = overview.value?.history_only ? [] : overview.value?.logs ?? []
    const historical = overview.value?.historical_logs ?? (overview.value?.history_only ? overview.value.logs ?? [] : [])
    return [
      ...current.map(row => ({ ...row, recordKey: `current:${row.id}`, historical: false })),
      ...historical.map(row => ({ ...row, recordKey: `historical:${row.id}`, historical: true }))
    ]
  })

  return {
    overview,
    creditLoading,
    creditError,
    creditHintOpen,
    creditChange,
    creditLogs,
    loadCredit,
    dispose
  }
}
