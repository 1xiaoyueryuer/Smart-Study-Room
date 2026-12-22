import { ref } from 'vue'

export function useAppealDetail({ getId, getAppeal, validAppealDetail }) {
  const record = ref(null), loading = ref(false), error = ref('')
  let alive = true, sequence = 0

  async function load() {
    const ticket = ++sequence, id = getId()
    loading.value = true
    error.value = ''
    record.value = null
    try {
      const response = await getAppeal(id)
      if (!alive || ticket !== sequence) return
      if (validAppealDetail(response.data) && String(response.data.id) === String(id)) {
        record.value = response.data
      } else {
        error.value = '暂时无法显示这条申诉。'
      }
    } catch (failure) {
      if (alive && ticket === sequence) {
        error.value = failure.status === 404 ? '找不到这条申诉。' : '暂时无法加载申诉详情。'
      }
    } finally {
      if (alive && ticket === sequence) loading.value = false
    }
  }
  function dispose() {
    alive = false
    sequence++
  }

  return { record, loading, error, load, dispose }
}
