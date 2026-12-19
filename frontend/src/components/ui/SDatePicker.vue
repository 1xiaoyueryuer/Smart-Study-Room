<script setup>
import { Transition, computed, ref } from 'vue'
import { useDatePickerCalendar } from '../../composables/useDatePickerCalendar.js'
import SDialog from './SDialog.vue'
import DatePickerCalendar from './DatePickerCalendar.vue'
import { usePopover } from './usePopover'

const props = defineProps({
  modelValue: { type: String, default: '' },
  placeholder: { type: String, default: '选择日期' },
  disabledDate: { type: Function, default: null },
  disabled: Boolean,
  dialogTitle: { type: String, default: '' }
})

const emit = defineEmits(['update:modelValue', 'change'])

const triggerRef = ref(null)
const popupRef = ref(null)
const { open, popupStyle, hide, toggle } = usePopover(triggerRef, popupRef)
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
} = useDatePickerCalendar({ props, emit, dialogOpen, hide })

function openCalendar() {
  if (!props.dialogTitle) {
    toggle()
    return
  }
  viewDate.value = parseISO(props.modelValue)
  dialogOpen.value = true
}

function onTriggerKeydown(e) {
  if (e.key === 'Escape' && open.value) {
    e.stopPropagation()
    hide()
  }
}
</script>

<template>
  <div class="s-date" :class="{ 's-date--dialog': dialogTitle }" @keydown="onTriggerKeydown">
    <button
      ref="triggerRef"
      type="button"
      class="s-date__trigger"
      :class="{ 'is-open': calendarOpen, 'has-value': modelValue }"
      :aria-expanded="calendarOpen"
      :aria-label="dialogTitle ? `选择${dialogTitle}` : undefined"
      :aria-haspopup="dialogTitle ? 'dialog' : undefined"
      :disabled="disabled"
      @keydown.enter.stop
      @click="openCalendar"
    >
      <span class="s-date__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
          <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
          <path d="M8 3v4M16 3v4M3.5 10.5h17" />
        </svg>
      </span>
      <span v-if="!dialogTitle" class="s-date__label">{{ modelValue || placeholder }}</span>
      <span v-if="!dialogTitle" class="s-date__chevron" :class="{ 'is-open': open }" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </span>
    </button>

    <Teleport to="body" :disabled="Boolean(dialogTitle)">
      <component :is="dialogTitle ? SDialog : Transition" v-bind="calendarContainer">
        <div v-if="calendarOpen" ref="popupRef" :class="{ 's-date__popup': !dialogTitle }" :style="dialogTitle ? undefined : popupStyle">
          <DatePickerCalendar
            :weekdays="WEEKDAYS"
            :view-label="viewLabel"
            :previous-month-blocked="previousMonthBlocked"
            :next-month-blocked="nextMonthBlocked"
            :cells="cells"
            :today-iso="toISO(todayDate())"
            :dialog-title="dialogTitle"
            @prev-month="moveMonth(-1)"
            @next-month="moveMonth(1)"
            @pick="pick"
            @pick-today="pickToday"
            @clear="select('')"
          />
        </div>
      </component>
    </Teleport>
  </div>
</template>

<style scoped>
.s-date {
  width: 100%;
  min-width: 0;
}

.s-date--dialog {
  width: auto;
  flex: none;
}

.s-date--dialog .s-date__trigger {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  padding: 0;
}

.s-date__trigger {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 34px;
  padding: 0 10px 0 12px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-md);
  font-size: var(--fs-body);
  font-variant-numeric: tabular-nums;
  text-align: left;
  transition: border-color var(--dur-1) var(--ease), box-shadow var(--dur-1) var(--ease);
}

.s-date__trigger:hover {
  border-color: var(--border-strong);
}

.s-date__trigger.is-open {
  border-color: var(--primary);
  box-shadow: var(--ring);
}

.s-date__trigger:not(.has-value) .s-date__label {
  color: var(--text-4);
  font-variant-numeric: normal;
}

.s-date__icon {
  display: grid;
  place-items: center;
  color: var(--text-4);
  flex: 0 0 auto;
}

.s-date__label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--text-1);
}

.s-date__chevron {
  display: grid;
  place-items: center;
  color: var(--text-4);
  flex: 0 0 auto;
  transition: transform var(--dur-2) var(--ease);
}

.s-date__chevron.is-open {
  transform: rotate(180deg);
}

.s-date__popup {
  z-index: var(--z-popover);
  width: 272px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-3);
  padding: 14px;
}


/* 过渡（与 SSelect 一致） */
.s-pop-enter-active,
.s-pop-leave-active {
  transition: opacity var(--dur-1) var(--ease), transform var(--dur-2) var(--ease-out);
}

.s-pop-enter-from,
.s-pop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
