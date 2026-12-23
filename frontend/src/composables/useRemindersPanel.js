import { ref } from 'vue'

export function useRemindersPanel({ listMyReminders }) {
  const items = ref([]), loading = ref(false), loaded = ref(false), error = ref('')
  let sequence = 0, alive = true

  async function load() {
    const ticket = ++sequence
    loading.value = true
    error.value = ''
    try {
      const response = await listMyReminders()
      if (alive && ticket === sequence) {
        if (!Array.isArray(response.data)) throw new Error('提醒记录返回不完整')
        items.value = response.data
        loaded.value = true
      }
    } catch (failure) {
      if (alive && ticket === sequence) error.value = failure.message
    } finally {
      if (alive && ticket === sequence) loading.value = false
    }
  }
  function dispose() {
    alive = false
    sequence++
  }

  return { items, loading, loaded, error, load, dispose }
}
