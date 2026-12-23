import { watch } from 'vue'

function isValidDate(value) {
  if (!value) return true
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000-')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function useRecordDateFilter({ props, emit }) {
  function chooseDate(value) {
    const valid = isValidDate(value)
    emit('validity-change', valid)
    if (valid) emit('update:modelValue', value)
  }

  watch(() => props.modelValue, value => emit('validity-change', isValidDate(value)), { immediate: true })

  return { chooseDate }
}
