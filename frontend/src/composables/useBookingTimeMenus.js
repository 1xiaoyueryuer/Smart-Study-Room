import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { minuteText, normalizeStartTime, parseLearningDuration } from './bookingPolicy.js'

export function useBookingTimeMenus({ props, emit }) {
  const timePicker = ref(null)
  const timeToggle = ref(null)
  const durationPicker = ref(null)
  const durationToggle = ref(null)
  const openTimeMenu = ref('')
  const pickerHour = ref('')
  const pickerMinute = ref('')
  const durationHour = ref('')
  const durationMinute = ref('')
  const pickerMinutes = computed(() => pickerHour.value === '22' ? ['00'] : props.form.minuteOptions)
  const durationMinuteOptions = computed(() => {
    if (durationHour.value === '00') return props.form.minuteOptions.slice(props.form.minLearningDuration)
    if (durationHour.value === props.form.lastDurationHour) return props.form.minuteOptions.slice(0, 1)
    return props.form.minuteOptions
  })

  function applyPickedDuration() {
    if (durationHour.value === props.form.lastDurationHour) durationMinute.value = '00'
    else if (durationMinute.value && !durationMinuteOptions.value.includes(durationMinute.value)) {
      durationMinute.value = durationMinuteOptions.value[0]
    }
    if (durationHour.value && durationMinute.value) emit('change-duration', `${durationHour.value}:${durationMinute.value}`)
  }
  function normalizeDurationInput() {
    if (!props.form.durationInput.trim()) return
    try {
      const normalized = minuteText(parseLearningDuration(props.form.durationInput, props.form.minLearningDuration, props.form.maxLearningDuration))
      if (normalized !== props.form.durationInput) emit('normalize-duration', normalized)
    } catch { /* 保留原输入，供用户按提示修改。 */ }
  }
  function normalizeSearchStart() {
    if (!props.form.searchStart.trim()) return
    try {
      const normalized = normalizeStartTime(props.form.searchStart)
      if (normalized !== props.form.searchStart) emit('normalize-start', normalized)
    } catch { /* 保留原输入，供用户按提示修改。 */ }
  }
  function toggleTimeMenu() {
    if (props.status.submitting || !props.form.policy) return
    if (openTimeMenu.value === 'start') {
      openTimeMenu.value = ''
      return
    }
    pickerHour.value = ''
    pickerMinute.value = ''
    try {
      const [hour, minute] = normalizeStartTime(props.form.searchStart).split(':')
      if (props.form.hourOptions.includes(hour) && (hour !== '22' || minute === '00')) {
        pickerHour.value = hour
        pickerMinute.value = minute
      }
    } catch { /* 未填完整时由用户选择小时和分钟。 */ }
    openTimeMenu.value = 'start'
  }
  function toggleDurationMenu() {
    if (props.status.submitting || !props.form.policy) return
    if (openTimeMenu.value === 'duration') {
      openTimeMenu.value = ''
      return
    }
    durationHour.value = ''
    durationMinute.value = ''
    try {
      const minutes = parseLearningDuration(props.form.durationInput, props.form.minLearningDuration, props.form.maxLearningDuration)
      const [hour, minute] = minuteText(minutes).split(':')
      durationHour.value = hour
      durationMinute.value = minute
    } catch { /* 未填完整时由用户选择小时和分钟。 */ }
    openTimeMenu.value = 'duration'
  }
  function applyPickedTime() {
    if (pickerHour.value === '22') pickerMinute.value = '00'
    if (pickerHour.value && pickerMinute.value) emit('change-start', `${pickerHour.value}:${pickerMinute.value}`)
  }
  function closeTimeMenuOnOutside(event) {
    if (!openTimeMenu.value) return
    const picker = openTimeMenu.value === 'start' ? timePicker : durationPicker
    if (!picker.value?.contains(event.target)) openTimeMenu.value = ''
  }
  function closeTimeMenuOnKey(event) {
    if (event.key !== 'Escape' || !openTimeMenu.value) return
    const isStart = openTimeMenu.value === 'start'
    const picker = isStart ? timePicker : durationPicker
    const toggle = isStart ? timeToggle : durationToggle
    openTimeMenu.value = ''
    if (picker.value?.contains(event.target)) toggle.value?.focus()
  }

  onMounted(() => {
    document.addEventListener('pointerdown', closeTimeMenuOnOutside)
    document.addEventListener('keydown', closeTimeMenuOnKey)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', closeTimeMenuOnOutside)
    document.removeEventListener('keydown', closeTimeMenuOnKey)
  })

  return {
    timePicker,
    timeToggle,
    durationPicker,
    durationToggle,
    openTimeMenu,
    pickerHour,
    pickerMinute,
    durationHour,
    durationMinute,
    pickerMinutes,
    durationMinuteOptions,
    applyPickedDuration,
    normalizeDurationInput,
    normalizeSearchStart,
    toggleTimeMenu,
    toggleDurationMenu,
    applyPickedTime
  }
}
