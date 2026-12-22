import { computed, ref, watch } from 'vue'
import { formatCampusDateTime } from './campusDateTime.js'

export const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

export function useDatePickerCalendar({ props, emit, dialogOpen, hide }) {
  function parseISO(v) {
    const d = v ? new Date(`${v}T00:00:00`) : null
    return d && !Number.isNaN(d.getTime()) ? d : todayDate()
  }
  function toISO(d) {
    const p = (n) => String(n).padStart(2, '0')
    return `${String(d.getFullYear()).padStart(4, '0')}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  function todayDate() {
    const now = new Date()
    if (!props.dialogTitle) return now
    const campusDay = formatCampusDateTime(now.toISOString()).slice(0, 10)
    return new Date(`${campusDay}T00:00:00`)
  }

  const viewDate = ref(parseISO(props.modelValue))
  watch(() => props.modelValue, (v) => {
    viewDate.value = parseISO(v)
  })

  const viewLabel = computed(() => `${viewDate.value.getFullYear()} 年 ${viewDate.value.getMonth() + 1} 月`)
  const previousMonthBlocked = computed(() => viewDate.value.getFullYear() === 1 && viewDate.value.getMonth() === 0)
  const nextMonthBlocked = computed(() => viewDate.value.getFullYear() === 9999 && viewDate.value.getMonth() === 11)

  const cells = computed(() => {
    const m = viewDate.value.getMonth()
    const first = new Date(viewDate.value)
    first.setDate(1)
    // 周一为一周起点
    const offset = (first.getDay() + 6) % 7
    const todayISO = toISO(todayDate())

    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(first)
      d.setDate(1 - offset + i)
      const iso = toISO(d)
      return {
        date: d,
        iso,
        day: d.getDate(),
        inMonth: d.getMonth() === m,
        isToday: iso === todayISO,
        isSelected: iso === props.modelValue,
        disabled: d.getFullYear() < 1 || d.getFullYear() > 9999 || props.disabledDate?.(d) === true
      }
    })
  })

  function moveMonth(step) {
    const d = new Date(viewDate.value)
    d.setMonth(d.getMonth() + step, 1)
    viewDate.value = d
  }

  function select(value) {
    emit('update:modelValue', value)
    emit('change', value)
    dialogOpen.value = false
    hide()
  }

  function pick(cell) {
    if (!cell.disabled) select(cell.iso)
  }

  function pickToday() {
    const today = todayDate()
    if (props.disabledDate?.(today) === true) return
    viewDate.value = today
    select(toISO(today))
  }

  return {
    WEEKDAYS,
    parseISO,
    toISO,
    todayDate,
    viewDate,
    viewLabel,
    previousMonthBlocked,
    nextMonthBlocked,
    cells,
    moveMonth,
    select,
    pick,
    pickToday
  }
}
