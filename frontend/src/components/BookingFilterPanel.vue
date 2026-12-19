<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { minuteText, normalizeStartTime, parseLearningDuration } from '../composables/bookingPolicy.js'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SInput from './ui/SInput.vue'

const props = defineProps({
  policy: { type: Object, default: null },
  policyLoading: Boolean,
  policyError: { type: String, default: '' },
  inputError: { type: String, default: '' },
  roomsLoading: Boolean,
  roomsError: { type: String, default: '' },
  submitting: Boolean,
  searchStart: { type: String, default: '' },
  durationInput: { type: String, default: '' },
  preferences: { type: Array, default: () => [] },
  preferenceOptions: { type: Array, default: () => [] },
  hourOptions: { type: Array, default: () => [] },
  minuteOptions: { type: Array, default: () => [] },
  durationHourOptions: { type: Array, default: () => [] },
  minLearningDuration: { type: Number, default: 30 },
  maxLearningDuration: { type: Number, default: 840 },
  lastDurationHour: { type: String, default: '14' },
  shortfall: { type: String, default: '' },
  eligibilityLoading: Boolean,
  restricted: Boolean,
  room: { type: Object, default: null },
  selected: { type: Object, default: null },
  selectedWindow: { type: Object, default: null },
  loading: Boolean,
  mapError: Boolean,
  queryDirty: Boolean
})
const emit = defineEmits([
  'retry-policy',
  'retry-rooms',
  'change-start',
  'normalize-start',
  'change-duration',
  'normalize-duration',
  'toggle-preference',
  'clear-preferences',
  'submit'
])

const timePicker = ref(null)
const timeToggle = ref(null)
const durationPicker = ref(null)
const durationToggle = ref(null)
const openTimeMenu = ref('')
const pickerHour = ref('')
const pickerMinute = ref('')
const durationHour = ref('')
const durationMinute = ref('')
const pickerMinutes = computed(() => pickerHour.value === '22' ? ['00'] : props.minuteOptions)
const durationMinuteOptions = computed(() => {
  if (durationHour.value === '00') return props.minuteOptions.slice(props.minLearningDuration)
  if (durationHour.value === props.lastDurationHour) return props.minuteOptions.slice(0, 1)
  return props.minuteOptions
})

function applyPickedDuration() {
  if (durationHour.value === props.lastDurationHour) durationMinute.value = '00'
  else if (durationMinute.value && !durationMinuteOptions.value.includes(durationMinute.value)) {
    durationMinute.value = durationMinuteOptions.value[0]
  }
  if (durationHour.value && durationMinute.value) emit('change-duration', `${durationHour.value}:${durationMinute.value}`)
}
function normalizeDurationInput() {
  if (!props.durationInput.trim()) return
  try {
    const normalized = minuteText(parseLearningDuration(props.durationInput, props.minLearningDuration, props.maxLearningDuration))
    if (normalized !== props.durationInput) emit('normalize-duration', normalized)
  } catch { /* 保留原输入，供用户按提示修改。 */ }
}
function normalizeSearchStart() {
  if (!props.searchStart.trim()) return
  try {
    const normalized = normalizeStartTime(props.searchStart)
    if (normalized !== props.searchStart) emit('normalize-start', normalized)
  } catch { /* 保留原输入，供用户按提示修改。 */ }
}
function toggleTimeMenu() {
  if (props.submitting || !props.policy) return
  if (openTimeMenu.value === 'start') {
    openTimeMenu.value = ''
    return
  }
  pickerHour.value = ''
  pickerMinute.value = ''
  try {
    const [hour, minute] = normalizeStartTime(props.searchStart).split(':')
    if (props.hourOptions.includes(hour) && (hour !== '22' || minute === '00')) {
      pickerHour.value = hour
      pickerMinute.value = minute
    }
  } catch { /* 未填完整时由用户选择小时和分钟。 */ }
  openTimeMenu.value = 'start'
}
function toggleDurationMenu() {
  if (props.submitting || !props.policy) return
  if (openTimeMenu.value === 'duration') {
    openTimeMenu.value = ''
    return
  }
  durationHour.value = ''
  durationMinute.value = ''
  try {
    const minutes = parseLearningDuration(props.durationInput, props.minLearningDuration, props.maxLearningDuration)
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
</script>
<template>
  <section class="card responsive-compact booking-filter-card">
    <div class="card-title-row">
      <h3>预约条件</h3>
    </div>
    <p v-if="policyLoading" role="status">正在加载可约日期…</p>
    <SBanner v-if="policyError" type="error" :title="policyError"><SButton size="sm" :disabled="submitting || policyLoading" @click="emit('retry-policy')">重新加载日期</SButton></SBanner>
    <SBanner v-if="inputError" type="error" :title="inputError" />
    <p v-if="roomsLoading" role="status">正在加载自习室…</p>
    <SBanner v-if="roomsError" type="error" :title="roomsError"><SButton size="sm" :disabled="submitting || roomsLoading" @click="emit('retry-rooms')">重新加载自习室</SButton></SBanner>
    <div class="filter-group">
      <div class="filter-row">
        <label for="booking-start-time">开始时间（08:00—22:00，24小时制）</label>
        <div ref="timePicker" class="time-picker">
          <SInput id="booking-start-time" :model-value="searchStart" inputmode="text" maxlength="5" placeholder="9、9:00 或 09:00" :disabled="submitting || !policy" @update:model-value="emit('change-start', $event)" @focus="openTimeMenu = ''" @blur="normalizeSearchStart" />
          <button ref="timeToggle" class="time-picker__toggle" type="button" :disabled="submitting || !policy" :aria-expanded="openTimeMenu === 'start'" aria-label="展开开始时间选项" aria-controls="booking-start-time-options" @click="toggleTimeMenu">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div v-if="openTimeMenu === 'start'" id="booking-start-time-options" class="time-picker__menu" role="group" aria-label="开始时间选项">
            <label class="time-picker__part">小时
              <select v-model="pickerHour" @change="applyPickedTime">
                <option disabled value="">请选择</option>
                <option v-for="hour in hourOptions" :key="hour" :value="hour">{{ hour }}</option>
              </select>
            </label>
            <label class="time-picker__part">分钟
              <select v-model="pickerMinute" :disabled="!pickerHour" @change="applyPickedTime">
                <option disabled value="">请选择</option>
                <option v-for="minute in pickerMinutes" :key="minute" :value="minute">{{ minute }}</option>
              </select>
            </label>
          </div>
        </div>
      </div>
      <div class="filter-row">
        <label for="booking-duration">学习时长</label>
        <div ref="durationPicker" class="time-picker">
          <SInput
            id="booking-duration"
            :model-value="durationInput"
            inputmode="text"
            maxlength="5"
            placeholder="例如 01:30"
            :disabled="submitting || !policy"
            @update:model-value="emit('change-duration', $event)"
            @focus="openTimeMenu = ''"
            @blur="normalizeDurationInput"
          />
          <button
            ref="durationToggle"
            class="time-picker__toggle"
            type="button"
            :disabled="submitting || !policy"
            :aria-expanded="openTimeMenu === 'duration'"
            aria-label="展开学习时长选项"
            aria-controls="booking-duration-options"
            @click="toggleDurationMenu"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div v-if="openTimeMenu === 'duration'" id="booking-duration-options" class="time-picker__menu" role="group" aria-label="学习时长选项">
            <label class="time-picker__part">小时
              <select v-model="durationHour" :disabled="submitting" @change="applyPickedDuration">
                <option disabled value="">请选择</option>
                <option v-for="hour in durationHourOptions" :key="hour" :value="hour">{{ hour }}</option>
              </select>
            </label>
            <label class="time-picker__part">分钟
              <select v-model="durationMinute" :disabled="!durationHour || submitting" @change="applyPickedDuration">
                <option v-if="!durationMinute" disabled value="">请选择</option>
                <option v-for="minute in durationMinuteOptions" :key="minute" :value="minute">{{ minute }}</option>
              </select>
            </label>
          </div>
        </div>
      </div>
      <div class="filter-row">
        <label>座位偏好（可选）</label>
        <div class="pref-chips" role="group" aria-label="座位偏好">
          <button v-for="option in preferenceOptions" :key="option.value" type="button" class="pref-chip" :class="{ active: preferences.includes(option.value) }" :aria-pressed="preferences.includes(option.value)" :disabled="submitting || !policy" @click="emit('toggle-preference', option.value)">{{ option.label }}</button>
          <button v-if="preferences.length" type="button" class="pref-chip pref-chip--clear" :disabled="submitting" @click="emit('clear-preferences')">不限</button>
        </div>
      </div>
      <SBanner v-if="shortfall" type="warning" :title="shortfall" />
    </div>
    <!-- 提交预约固定在卡片底部（与参考图一致） -->
    <div class="panel-submit">
      <SButton variant="primary" :disabled="eligibilityLoading || restricted || !policy || policyLoading || !room?.enabled || !selected || !selectedWindow || loading || mapError || queryDirty" :loading="submitting" :aria-describedby="restricted ? 'booking-disabled-reason' : undefined" @click="emit('submit')">提交预约</SButton>
      <p v-if="restricted" id="booking-disabled-reason" class="booking-disabled-reason">预约暂停期间无法提交。</p>
    </div>
  </section>
</template>
<style scoped>
.booking-disabled-reason { margin: 5px 0 0; font-size: var(--fs-caption); color: var(--text-2); }
.booking-filter-card {
  flex: 1 1 auto;
  display: flex;
  flex-direction: column;
  border-color: rgba(255, 255, 255, .55);
  background: rgba(255, 255, 255, .72);
  backdrop-filter: blur(18px);
  color: #2c3833;
}
.booking-split .split-left > .booking-filter-card:first-child .card-title-row { display: flex; margin-bottom: 4px; }
.booking-filter-card .card-title-row h3 { color: #1e2a26; }
.booking-filter-card .filter-row { color: #3a4642; }
.booking-filter-card .filter-row > label { font-size: inherit; font-weight: inherit; letter-spacing: inherit; color: inherit; }
.booking-filter-card p[role='status'] { color: #5c6862; }
.booking-filter-card .filter-group { display: grid; grid-template-columns: 1fr; gap: 14px; }
.booking-filter-card .panel-submit { margin-top: auto; padding-top: 32px; }
.booking-filter-card .panel-submit :deep(.s-btn) { width: 100%; }
.time-picker { position: relative; display: flex; align-items: center; gap: 8px; width: 100%; }
.time-picker :deep(.s-input) { flex: 1; min-width: 0; }
.time-picker__toggle {
  display: grid;
  place-items: center;
  flex: 0 0 38px;
  width: 38px;
  height: 34px;
  padding: 0;
  border: 0;
  border-radius: var(--r-md);
  background: transparent;
  color: #4f5b55;
  cursor: pointer;
  transition: background var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.time-picker__toggle:hover:not(:disabled) { background: var(--primary-faint); border-color: var(--primary); color: var(--primary); }
.time-picker__toggle:disabled { opacity: .55; cursor: not-allowed; }
.time-picker__toggle svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
.time-picker__menu {
  position: absolute;
  z-index: var(--z-popover);
  inset: calc(100% + 6px) 0 auto;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  background: var(--surface);
  box-shadow: var(--shadow-2);
}
.time-picker__part { display: grid; gap: 5px; min-width: 0; color: var(--text-2); }
.time-picker__part select {
  width: 100%;
  min-height: 36px;
  padding-inline: 8px;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--surface-2);
  color: var(--text-1);
  font: inherit;
  font-variant-numeric: tabular-nums;
}
.time-picker__part select:focus-visible { outline: 2px solid var(--primary); outline-offset: 1px; }
.time-picker__part select:disabled { opacity: .55; }
.pref-chips { display: flex; gap: 8px; flex-wrap: wrap; }
.pref-chip {
  padding: 7px 16px;
  border: 1px solid var(--border);
  border-radius: 999px;
  background: var(--surface);
  color: var(--text-2);
  font: inherit;
  font-size: var(--fs-body-sm);
  cursor: pointer;
  transition: border-color var(--dur-1) var(--ease), background var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.pref-chip:hover:not(:disabled) { border-color: var(--border-strong); }
.pref-chip.active { border-color: var(--amber-strong); background: var(--amber-weak, var(--primary-faint)); color: var(--amber-strong); font-weight: 600; }
.pref-chip:disabled { opacity: .55; cursor: not-allowed; }
.pref-chip--clear { border-style: dashed; color: var(--text-3); }
</style>
