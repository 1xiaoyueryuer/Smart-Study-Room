import { computed, ref, toValue } from 'vue'

const collator = new Intl.Collator('zh-CN', { numeric: true, sensitivity: 'base' })

export function nextTableSort(sort, key) {
  return { key, direction: sort?.key === key && sort.direction === 'asc' ? 'desc' : 'asc' }
}

function isEmpty(value) {
  return value == null || value === '' || Number.isNaN(value)
}

function compare(left, right, direction) {
  if (isEmpty(left)) return isEmpty(right) ? 0 : 1
  if (isEmpty(right)) return -1
  const result = typeof left === typeof right && (typeof left === 'number' || typeof left === 'boolean')
    ? Number(left) - Number(right)
    : collator.compare(left, right)
  return direction === 'asc' ? result : -result
}

export function useTableSort(items, columns) {
  const sort = ref(null)
  const sortedItems = computed(() => {
    if (!sort.value) return items.value
    const { key, direction } = sort.value
    const column = toValue(columns).find(column => column.key === key)
    if (!column) return items.value
    const value = column.value || (item => item[key])
    return items.value
      .map(item => ({ item, value: value(item) }))
      .sort((a, b) => compare(a.value, b.value, direction))
      .map(entry => entry.item)
  })

  function changeSort(key) {
    if (toValue(columns).some(column => column.key === key)) sort.value = nextTableSort(sort.value, key)
  }

  return { sort, sortedItems, changeSort }
}
