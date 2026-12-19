import { computed, ref, watch } from 'vue'

export function useRecordDateFilter({ props, emit }) {
  const parts = [
    { label: '年', length: 4 },
    { label: '月', length: 2 },
    { label: '日', length: 2 }
  ]
  const draft = ref(splitDate(props.modelValue))

  function splitDate(value) {
    const [year = '', month = '', day = ''] = value.split('-')
    return [year, month, day]
  }

  const dateValue = computed(() => {
    const [year, month, day] = draft.value
    if (!year && !month && !day) return ''
    if (year.length !== 4 || Number(year) === 0 || !month || !day) return null

    const value = [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-')
    const date = new Date(`${value}T00:00:00Z`)
    return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : null
  })
  const error = computed(() => {
    if (dateValue.value !== null) return ''
    if (draft.value[0].length !== 4 || draft.value.some(part => !part)) return '请填写四位年份及月、日'
    return '请输入有效日期'
  })

  function publishDate() {
    emit('validity-change', !error.value)
    if (dateValue.value !== null) emit('update:modelValue', dateValue.value)
  }

  function updatePart(index, length, event) {
    const input = event.target
    const value = input.value.normalize('NFKC').replace(/\D/g, '').slice(0, length)
    if (input.value !== value) input.value = value
    draft.value[index] = value
    publishDate()
  }

  function chooseDate(value) {
    draft.value = splitDate(value)
    publishDate()
  }

  watch(() => props.modelValue, value => {
    if (value === dateValue.value) return
    draft.value = splitDate(value)
    emit('validity-change', !error.value)
  }, { immediate: true })

  return { parts, draft, dateValue, error, publishDate, updatePart, chooseDate }
}
