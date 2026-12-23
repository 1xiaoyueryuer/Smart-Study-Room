<script setup>
import { useBookingTimeMenus } from '../composables/useBookingTimeMenus.js'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SInput from './ui/SInput.vue'

const props = defineProps({
  form: { type: Object, required: true },
  status: { type: Object, required: true },
  selection: { type: Object, required: true }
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

const {
  timePicker, timeToggle, durationPicker, durationToggle,
  openTimeMenu, pickerHour, pickerMinute, durationHour, durationMinute,
  pickerMinutes, durationMinuteOptions,
  applyPickedDuration, normalizeDurationInput, normalizeSearchStart,
  toggleTimeMenu, toggleDurationMenu, applyPickedTime
} = useBookingTimeMenus({ props, emit })
</script>
<template>
  <section class="card responsive-compact booking-filter-card">
    <div class="card-title-row">
      <h3>预约条件</h3>
    </div>
    <p v-if="status.policyLoading" role="status">正在加载可约日期…</p>
    <SBanner v-if="status.policyError" type="error" :title="status.policyError"><SButton size="sm" :disabled="status.submitting || status.policyLoading" @click="emit('retry-policy')">重新加载日期</SButton></SBanner>
    <SBanner v-if="status.inputError" type="error" :title="status.inputError" />
    <p v-if="status.roomsLoading" role="status">正在加载自习室…</p>
    <SBanner v-if="status.roomsError" type="error" :title="status.roomsError"><SButton size="sm" :disabled="status.submitting || status.roomsLoading" @click="emit('retry-rooms')">重新加载自习室</SButton></SBanner>
    <div class="filter-group">
      <div class="filter-row">
        <label for="booking-start-time">开始时间（08:00—22:00，24小时制）</label>
        <div ref="timePicker" class="time-picker">
          <SInput id="booking-start-time" :model-value="form.searchStart" inputmode="text" maxlength="5" placeholder="9、9:00 或 09:00" :disabled="status.submitting || !form.policy" @update:model-value="emit('change-start', $event)" @focus="openTimeMenu = ''" @blur="normalizeSearchStart" />
          <button ref="timeToggle" class="time-picker__toggle" type="button" :disabled="status.submitting || !form.policy" :aria-expanded="openTimeMenu === 'start'" aria-label="展开开始时间选项" aria-controls="booking-start-time-options" @click="toggleTimeMenu">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div v-if="openTimeMenu === 'start'" id="booking-start-time-options" class="time-picker__menu" role="group" aria-label="开始时间选项">
            <label class="time-picker__part">小时
              <select v-model="pickerHour" @change="applyPickedTime">
                <option disabled value="">请选择</option>
                <option v-for="hour in form.hourOptions" :key="hour" :value="hour">{{ hour }}</option>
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
            :model-value="form.durationInput"
            inputmode="text"
            maxlength="5"
            placeholder="例如 01:30"
            :disabled="status.submitting || !form.policy"
            @update:model-value="emit('change-duration', $event)"
            @focus="openTimeMenu = ''"
            @blur="normalizeDurationInput"
          />
          <button
            ref="durationToggle"
            class="time-picker__toggle"
            type="button"
            :disabled="status.submitting || !form.policy"
            :aria-expanded="openTimeMenu === 'duration'"
            aria-label="展开学习时长选项"
            aria-controls="booking-duration-options"
            @click="toggleDurationMenu"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <div v-if="openTimeMenu === 'duration'" id="booking-duration-options" class="time-picker__menu" role="group" aria-label="学习时长选项">
            <label class="time-picker__part">小时
              <select v-model="durationHour" :disabled="status.submitting" @change="applyPickedDuration">
                <option disabled value="">请选择</option>
                <option v-for="hour in form.durationHourOptions" :key="hour" :value="hour">{{ hour }}</option>
              </select>
            </label>
            <label class="time-picker__part">分钟
              <select v-model="durationMinute" :disabled="!durationHour || status.submitting" @change="applyPickedDuration">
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
          <button v-for="option in form.preferenceOptions" :key="option.value" type="button" class="pref-chip" :class="{ active: form.preferences.includes(option.value) }" :aria-pressed="form.preferences.includes(option.value)" :disabled="status.submitting || !form.policy" @click="emit('toggle-preference', option.value)">{{ option.label }}</button>
          <button v-if="form.preferences.length" type="button" class="pref-chip pref-chip--clear" :disabled="status.submitting" @click="emit('clear-preferences')">不限</button>
        </div>
      </div>
      <SBanner v-if="status.shortfall" type="warning" :title="status.shortfall" />
    </div>
    <!-- 提交预约固定在卡片底部（与参考图一致） -->
    <div class="panel-submit">
      <SButton variant="primary" :disabled="status.eligibilityLoading || status.restricted || !form.policy || status.policyLoading || !selection.room?.enabled || !selection.selected || !selection.selectedWindow || status.loading || status.mapError || status.queryDirty" :loading="status.submitting" :aria-describedby="status.restricted ? 'booking-disabled-reason' : undefined" @click="emit('submit')">提交预约</SButton>
      <p v-if="status.restricted" id="booking-disabled-reason" class="booking-disabled-reason">预约暂停期间无法提交。</p>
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
