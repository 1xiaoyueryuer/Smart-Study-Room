<script setup>
defineProps({
  weekdays: { type: Array, default: () => [] },
  viewLabel: { type: String, default: '' },
  previousMonthBlocked: Boolean,
  nextMonthBlocked: Boolean,
  cells: { type: Array, default: () => [] },
  todayIso: { type: String, default: '' },
  dialogTitle: { type: String, default: '' }
})
defineEmits(['prev-month', 'next-month', 'pick', 'pick-today', 'clear'])
</script>

<template>
  <div class="s-date__head">
    <button type="button" class="s-date__nav" aria-label="上个月" :disabled="previousMonthBlocked" @click="$emit('prev-month')">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 5-7 7 7 7" /></svg>
    </button>
    <span class="s-date__month">{{ viewLabel }}</span>
    <button type="button" class="s-date__nav" aria-label="下个月" :disabled="nextMonthBlocked" @click="$emit('next-month')">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 5 7 7-7 7" /></svg>
    </button>
  </div>

  <div class="s-date__week">
    <span v-for="w in weekdays" :key="w">{{ w }}</span>
  </div>

  <div class="s-date__grid">
    <button
      v-for="c in cells"
      :key="c.iso"
      type="button"
      class="s-date__cell"
      :class="{
        'out-month': !c.inMonth,
        today: c.isToday,
        selected: c.isSelected,
        disabled: c.disabled
      }"
      :disabled="c.disabled"
      :aria-label="c.iso"
      :aria-pressed="c.isSelected"
      @click="$emit('pick', c)"
    >
      {{ c.day }}
    </button>
  </div>

  <div class="s-date__foot">
    <span class="s-date__today-hint">今天 {{ todayIso }}</span>
    <div class="s-date__foot-actions">
      <button v-if="dialogTitle" type="button" class="s-date__today-btn" @click="$emit('clear')">清空</button>
      <button type="button" class="s-date__today-btn" @click="$emit('pick-today')">跳到今天</button>
    </div>
  </div>
</template>

<style scoped>
.s-date__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}
.s-date__month {
  font-size: var(--fs-body-sm);
  font-weight: 600;
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.s-date__nav {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border: 0;
  border-radius: var(--r-sm);
  background: transparent;
  color: var(--text-3);
  transition: background var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.s-date__nav:hover {
  background: var(--surface-3);
  color: var(--text-1);
}
.s-date__nav:disabled {
  opacity: .45;
}
.s-date__week {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  margin-bottom: 4px;
}
.s-date__week span {
  text-align: center;
  font-size: 11px;
  color: var(--text-4);
  line-height: 24px;
}
.s-date__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  gap: 2px;
}
.s-date__cell {
  all: unset;
  display: grid;
  place-items: center;
  height: 28px;
  border-radius: var(--r-sm);
  font-size: var(--fs-caption);
  font-variant-numeric: tabular-nums;
  color: var(--text-2);
  cursor: pointer;
  transition: background var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.s-date__cell:hover:not(.disabled) {
  background: var(--surface-hover);
  color: var(--text-1);
}
.s-date__cell:focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: -2px;
}
.s-date__cell.out-month {
  color: var(--text-4);
  opacity: .55;
}
.s-date__cell.today {
  color: var(--primary-active);
  font-weight: 700;
  box-shadow: inset 0 0 0 1px var(--primary-weak);
}
.s-date__cell.selected {
  background: var(--primary);
  color: var(--text-inverse);
  font-weight: 600;
}
.s-date__cell.selected.today {
  box-shadow: none;
}
.s-date__cell.disabled {
  color: var(--text-4);
  opacity: .38;
  cursor: not-allowed;
  text-decoration: line-through;
}
.s-date__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: 10px;
  padding-top: 10px;
  border-top: 1px solid var(--hairline);
}
.s-date__foot-actions {
  display: flex;
  gap: 4px;
}
.s-date__today-hint {
  font-size: 11px;
  color: var(--text-4);
  font-variant-numeric: tabular-nums;
}
.s-date__today-btn {
  border: 0;
  background: transparent;
  color: var(--primary);
  font-size: var(--fs-caption);
  font-weight: 500;
  padding: 3px 8px;
  border-radius: var(--r-sm);
  transition: background var(--dur-1) var(--ease);
}
.s-date__today-btn:hover {
  background: var(--primary-faint);
}
</style>
