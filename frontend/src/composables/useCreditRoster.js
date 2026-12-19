import { computed, ref } from 'vue'

export function useCreditRoster({ getCreditRoster, rosterCounts, rosterTabRows, validCreditRoster }) {
  const data = ref(null)
  const loading = ref(false)
  const error = ref('')
  const activeTab = ref('restricted')
  const keyword = ref('')
  let alive = true
  let sequence = 0

  const counts = computed(() => rosterCounts(data.value))
  const tabs = computed(() => [
    { key: 'restricted', label: '限制名单', count: counts.value.restricted },
    { key: 'warning', label: '预警名单', count: counts.value.warning },
  ])
  const rows = computed(() => rosterTabRows(data.value, activeTab.value, keyword.value))
  const emptyDescription = computed(() => {
    const term = keyword.value.trim()
    if (activeTab.value === 'restricted') return term ? '没有符合筛选条件的限制学生' : '当前没有生效中的 BR-15 自动限制'
    return term ? '没有符合筛选条件的预警学生' : '当前没有 90 分预警学生'
  })

  function roleLabel(role) {
    return role === 'staff' ? '教职工' : role === 'student' ? '学生' : role
  }

  async function load() {
    if (loading.value || !alive) return
    const ticket = ++sequence
    loading.value = true
    error.value = ''
    try {
      const response = await getCreditRoster()
      if (!alive || ticket !== sequence) return
      if (!validCreditRoster(response.data)) throw new Error('信誉名单数据不完整，请重新读取')
      data.value = response.data
    } catch (failure) {
      if (alive && ticket === sequence) error.value = failure.message || '信誉名单读取失败'
    } finally {
      if (alive && ticket === sequence) loading.value = false
    }
  }
  function dispose() { alive = false; sequence++ }

  return {
    data, loading, error, activeTab, keyword, counts, tabs, rows, emptyDescription,
    roleLabel, load, dispose
  }
}
