import { computed, nextTick, ref } from 'vue'

export function useDatePickerPopup({ props, emit, triggerRef, popupRef, usePopover, useDatePickerCalendar }) {
  const { open, popupStyle, hide, toggle } = usePopover(triggerRef, popupRef, 272)
  const dialogOpen = ref(false)
  const calendarOpen = computed(() => props.dialogTitle ? dialogOpen.value : open.value)
  const calendarContainer = computed(() => props.dialogTitle ? {
    modelValue: dialogOpen.value,
    title: props.dialogTitle,
    width: 'min(320px, calc(100vw - 48px))',
    'onUpdate:modelValue': value => { dialogOpen.value = value }
  } : { name: 's-pop' })

  const {
    WEEKDAYS, parseISO, toISO, todayDate, viewDate, viewLabel,
    previousMonthBlocked, nextMonthBlocked, cells,
    moveMonth, select, pick, pickToday
  } = useDatePickerCalendar({ props, emit, dialogOpen, hide: closePopover })

  function closePopover() {
    if (!open.value) return
    hide()
    triggerRef.value?.focus()
  }

  function openCalendar() {
    if (!props.dialogTitle) {
      toggle()
      if (open.value) {
        nextTick(() => {
          const panel = popupRef.value
          const day = panel?.querySelector('.selected:not([disabled])') || panel?.querySelector('.today:not([disabled])')
          ;(day || panel?.querySelector('button:not([disabled])'))?.focus()
        })
      }
      return
    }
    viewDate.value = parseISO(props.modelValue)
    dialogOpen.value = true
  }

  function onTriggerKeydown(e) {
    if (e.key === 'Escape' && open.value) {
      e.stopPropagation()
      closePopover()
    }
  }

  return {
    open, popupStyle, hide, dialogOpen, calendarOpen, calendarContainer,
    WEEKDAYS, parseISO, toISO, todayDate, viewDate, viewLabel,
    previousMonthBlocked, nextMonthBlocked, cells,
    moveMonth, select, pick, pickToday, openCalendar, onTriggerKeydown
  }
}
