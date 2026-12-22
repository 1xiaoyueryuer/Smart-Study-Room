<script setup>
import { ref } from 'vue'
import { seatType, seatState, stateLabels, zoneName } from './seatPresentation'
import { useSeatScene3D } from '../../composables/useSeatScene3D.js'

const props = defineProps({ room: Object, seats: Array, selectedId: Number, preferences: Array, view: String, blocked: Boolean, selectionEnabled: Boolean, browsingOnly: Boolean })
const emit = defineEmits(['select', 'error', 'ready', 'manual-view', 'exit-first-person'])
const host = ref(null)
const tip = ref(null)
const { resetLook, onKey, onDown, onMove, onUp, cancel } = useSeatScene3D({ props, emit, host, tip })
defineExpose({ resetLook })
function seatLabel(seat) {
  const state = seatState(seat, props.selectedId, props.preferences, props.browsingOnly)
  if (props.browsingOnly && state === 'available') return '当天有空档'
  if (props.browsingOnly && state === 'no_window') return '当天无空档'
  return stateLabels[state]
}
</script>

<template>
  <div ref="host" class="scene-host" tabindex="0" :aria-label="selectionEnabled ? '三维座位场景，可拖动旋转和点击选座' : '三维座位场景，只读浏览；可拖动旋转'" @keydown="onKey" @pointerdown="onDown" @pointermove="onMove" @pointerup="onUp" @pointercancel="cancel" @pointerleave="cancel">
    <div v-if="tip" class="model-tip" :style="{ left: `${tip.x}px`, top: `${tip.y}px` }">
      <strong>{{ tip.seat.seat_no }} · {{ seatLabel(tip.seat) }}</strong>
      <span>{{ seatType(tip.seat) }} · {{ zoneName[tip.seat.zone] }}</span>
      <span v-if="tip.seat.near_window">靠窗座位</span>
      <span>全部空闲时间：{{ tip.seat.all_windows?.map(window => `${window.available_start}–${window.available_end}`).join('、') || '无' }}</span>
    </div>
  </div>
</template>

<style scoped>
.scene-host { position: absolute; inset: 0; overflow: hidden; touch-action: none; }
.scene-host :deep(canvas) { display: block; width: 100%; height: 100%; }
.model-tip { position: absolute; z-index: 2; display: grid; gap: 5px; max-width: 220px; padding: 12px 15px; border: 1px solid var(--border); border-radius: 12px; background: var(--surface); color: var(--text-1); box-shadow: var(--shadow-3); pointer-events: none; font-size: 12px; }
.model-tip span { color: var(--text-3); }
</style>
