<script setup>
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import { formatCampusDateTime } from '../composables/campusDateTime.js'

const props = defineProps({
  overview: { type: Object, default: null },
  creditHintOpen: Boolean,
  creditChange: { type: Number, default: 0 },
  creditLoading: Boolean,
  creditError: { type: String, default: '' }
})
const emit = defineEmits(['update:creditHintOpen', 'refresh'])

function setHint(value) {
  emit('update:creditHintOpen', value)
}
</script>

<template>
  <div class="info-row credit-row">
    <div class="credit-label">
      <span>{{ overview?.history_only ? '历史信誉分' : '当前信誉分' }}</span>
      <div
        v-if="overview && !overview.history_only"
        class="credit-help"
        @pointerenter="$event.pointerType !== 'touch' && setHint(true)"
        @pointerleave="$event.pointerType !== 'touch' && setHint(false)"
      >
        <button
          type="button"
          class="credit-help-button"
          aria-label="信誉分温馨提示"
          :aria-describedby="creditHintOpen ? 'profile-credit-help' : undefined"
          @focus="$event.target.matches(':focus-visible') && setHint(true)"
          @blur="setHint(false)"
          @click="setHint($event.pointerType === 'touch' ? !creditHintOpen : true)"
          @keydown.esc.stop="setHint(false)"
        >!</button>
        <div v-show="creditHintOpen" id="profile-credit-help" class="credit-help-popup" role="tooltip">
          <p>本轮有效违规 {{ overview.violation_count }} 次，每次扣 {{ overview.deduction_per_violation }} 分。</p>
          <p v-if="overview.reset_at">
            当前预计恢复满分时间
            <time :datetime="overview.reset_at">{{ formatCampusDateTime(overview.reset_at) }}</time>
          </p>
          <p v-else>暂无待恢复的扣分。</p>
        </div>
      </div>
    </div>
    <div class="credit-inline">
      <div class="credit-score">
        <b class="credit-score-value">{{ overview?.score ?? '—' }}</b>
        <div class="credit-feedback-live" role="status">
          <Transition name="credit-reaction">
            <div v-if="creditChange" class="credit-feedback" :class="creditChange > 0 ? 'credit-feedback--up' : 'credit-feedback--down'">
              <span class="credit-emoji" aria-hidden="true">{{ creditChange > 0 ? '🎉' : '😢' }}</span>
              <strong>信誉分{{ creditChange > 0 ? '增加' : '减少' }} {{ Math.abs(creditChange) }} 分</strong>
            </div>
          </Transition>
        </div>
      </div>
      <SButton v-if="!creditError" size="sm" variant="ghost" :loading="creditLoading" @click="$emit('refresh')">刷新</SButton>
    </div>
  </div>
  <SBanner v-if="creditError" type="error" role="alert" title="暂时无法显示信誉分">
    <SButton size="sm" @click="$emit('refresh')">重新查询</SButton>
  </SBanner>
</template>

<style scoped>
.info-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px solid var(--hairline);
  font-size: var(--fs-body-sm);
}
.info-row span { color: var(--text-3); }
.info-row b { color: var(--text-1); font-weight: 600; }
.credit-row { position: relative; gap: 8px; }
.credit-label, .credit-inline { display: inline-flex; align-items: center; gap: 8px; }
.credit-help-button {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-full);
  background: var(--surface-2);
  color: var(--primary-active);
  font: inherit;
  font-weight: 700;
  cursor: help;
}
.credit-help-button:hover, .credit-help-button:focus-visible {
  background: var(--primary-weak);
}
.credit-help-button:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; }
.credit-help-popup {
  position: absolute;
  z-index: var(--z-popover);
  inset-block-start: calc(50% + 12px);
  inset-inline-start: 0;
  width: min(280px, 100%);
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface);
  box-shadow: var(--shadow-3);
  color: var(--text-2);
  font-size: var(--fs-caption);
  line-height: 1.6;
}
.credit-help-popup p { margin: 0; }
.credit-help-popup p + p { margin-top: 6px; }
.credit-help-popup time { display: block; color: var(--text-1); font-variant-numeric: tabular-nums; }
.credit-score { position: relative; }
.info-row .credit-score-value {
  display: grid;
  place-items: center;
  min-width: 56px;
  min-height: 36px;
  padding-inline: 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-md);
  background: linear-gradient(155deg, var(--surface) 10%, var(--primary-weak));
  box-shadow: inset 0 0 0 2px var(--surface);
  color: var(--primary-active);
  font-size: 20px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.credit-feedback {
  position: absolute;
  z-index: var(--z-popover);
  inset-block-end: calc(100% + 8px);
  inset-inline-end: -32px;
  display: flex;
  align-items: center;
  gap: 8px;
  width: max-content;
  padding: 7px 12px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-3);
  font-size: var(--fs-caption);
  pointer-events: none;
}
.credit-feedback--up { color: var(--green-strong); background: var(--green-faint); }
.credit-feedback--down { color: var(--red-strong); background: var(--red-faint); }
.credit-feedback .credit-emoji { font-size: 25px; line-height: 1.2; }
.credit-reaction-enter-active, .credit-reaction-leave-active {
  transition: opacity var(--dur-2) var(--ease-out), transform var(--dur-2) var(--ease-out);
}
.credit-reaction-enter-from, .credit-reaction-leave-to { opacity: 0; transform: translateY(6px) scale(.9); }
@media (prefers-reduced-motion: reduce) {
  .credit-reaction-enter-active, .credit-reaction-leave-active { transition: none; }
}
</style>
