<script setup>
import SeatPlanDesk from './SeatPlanDesk.vue'

defineProps({
  loading: Boolean,
  room: { type: Object, default: null },
  seats: { type: Array, default: () => [] },
  selected: { type: Object, default: null },
  rankedResults: { type: Array, default: () => [] },
  queryDirty: Boolean,
  frameStyle: { type: Object, default: () => ({}) },
  gridStyle: { type: Object, default: () => ({}) },
  windowSides: { type: Object, default: () => ({}) },
  seatClass: { type: Function, required: true },
  seatTip: { type: Function, required: true },
  seatDisabled: { type: Function, required: true },
  isPreferredSeat: { type: Function, required: true }
})
defineEmits(['grid-over', 'grid-leave', 'seat-click'])
</script>
<template>
  <div class="responsive-scroll" tabindex="0" aria-label="座位平面图，可左右滑动">
    <div v-loading="loading" class="seat-grid-wrap" @mouseover="$emit('grid-over', $event)" @mouseleave="$emit('grid-leave')">
      <div v-if="!room" class="empty-tip muted">请先选择自习室和日期</div>
      <div v-else :style="frameStyle" class="room-frame">
        <!-- 顶部：窗或墙 -->
        <div class="wall wall-top" :class="{ window: windowSides.top }" aria-hidden="true"></div>
        <!-- 左：窗或墙 -->
        <div class="wall wall-left" :class="{ window: windowSides.left }" aria-hidden="true"></div>
        <!-- 座位网格 -->
        <div :style="gridStyle" class="seat-grid">
          <button
            v-for="s in seats"
            :key="s.id"
            :class="seatClass(s)"
            :data-id="s.id"
            type="button"
            :style="{ gridRow: s.row_no, gridColumn: s.col_no }"
            :aria-label="seatTip(s)"
            :aria-pressed="selected?.id === s.id"
            :aria-disabled="seatDisabled(s)"
            :disabled="seatDisabled(s)"
            @click="$emit('seat-click', s)"
          >
            <SeatPlanDesk :computer="s.zone === 'computer'" :power="s.has_power" />
            <span class="seat-no">{{ s.seat_no }}<span v-if="!queryDirty && rankedResults[0]?.seat_id === s.id"> · 首选</span></span>
            <span v-if="!queryDirty && s.matching_windows?.length && isPreferredSeat(s)" class="seat-preference">偏好</span>
          </button>
        </div>
        <!-- 右：窗或墙 -->
        <div class="wall wall-right" :class="{ window: windowSides.right }" aria-hidden="true"></div>
        <!-- 底部：窗或墙（有门时底部为墙） -->
        <div class="wall wall-bottom" :class="{ window: windowSides.bottom }">
          <template v-if="!windowSides.bottom">
            <span class="wall-seg" aria-hidden="true"></span>
            <span class="door" aria-hidden="true"></span>
            <span class="wall-seg" aria-hidden="true"></span>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.seat-free.seat-preferred { box-shadow: inset 0 0 0 2px var(--amber-strong), 0 2px 3px #0000000a; }
.seat-preference { font-size: 11px; color: var(--text-2); }
.seat-grid-wrap {
  margin-top: 8px;
  padding: 12px;
  background: var(--surface-2);
  border: 1px solid var(--hairline);
  border-radius: var(--r-lg);
  min-height: 0;
  display: grid;
  place-items: start stretch;
}
.empty-tip {
  padding: 60px 0;
  font-size: var(--fs-body);
}
/* 房间框架：墙 + 窗 + 门 包裹座位区 */
.room-frame {
  width: 100%;
  display: grid;
  grid-template-columns: 18px minmax(0, 1fr) 18px;
  grid-template-rows: 18px auto 18px;
  border-radius: var(--r-lg);
  overflow: hidden;
}
.wall { background: linear-gradient(135deg, #ffffff12, #00000010), var(--wall-solid); box-shadow: inset 0 1px 0 #ffffff12, inset 0 -2px 3px #0002; }
.wall-top { grid-column: 1 / -1; grid-row: 1; }
.wall-left { grid-column: 1; grid-row: 2; }
.wall-right { grid-column: 3; grid-row: 2; }
.wall-bottom { grid-column: 1 / -1; grid-row: 3; display: flex; align-items: stretch; }
.wall-seg { flex: 1 1 auto; }
/* 窗户：水平墙（顶/底）竖窗棂，竖直墙（左/右）横窗棂 */
.wall-top.window,
.wall-bottom.window {
  background:
    linear-gradient(180deg, var(--window-glass-hi), transparent 60%),
    repeating-linear-gradient(90deg, var(--window-frame) 0 3px, var(--window-glass) 3px 22px);
}
.wall-left.window,
.wall-right.window {
  background:
    linear-gradient(90deg, var(--window-glass-hi), transparent 60%),
    repeating-linear-gradient(180deg, var(--window-frame) 0 3px, var(--window-glass) 3px 22px);
}
.wall.window { box-shadow: inset 0 0 0 1px var(--window-frame), inset 3px 0 8px #d0f3ff22, 0 0 12px #95d5ff15; }
/* 门：底墙中间开口 */
.door {
  flex: 0 0 46px;
  position: relative;
  background: var(--door);
  border: 2px solid var(--door-frame);
  border-bottom: none;
  border-radius: 6px 6px 0 0;
}
.door::after {
  content: '';
  position: absolute;
  right: 7px;
  top: 6px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--door-frame);
}
/* 座位区 */
.seat-grid {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  display: grid;
  padding: 12px;
  background: linear-gradient(125deg, #d5e6ef0c, transparent 65%), repeating-linear-gradient(0deg, transparent 0 43px, #87999d12 43px 44px), repeating-linear-gradient(90deg, transparent 0 87px, #87999d12 87px 88px), var(--room-floor);
  box-shadow: inset 0 2px 8px #00000012;
}
.seat {
  min-height: 62px;
  min-width: 0;
  padding: 6px 3px;
  appearance: none;
  font-family: inherit;
  border-radius: var(--r-md);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 5px;
  font-variant-numeric: tabular-nums;
  letter-spacing: .02em;
  cursor: pointer;
  position: relative;
  transition: transform var(--dur-1) var(--ease), box-shadow var(--dur-1) var(--ease),
    background var(--dur-1) var(--ease), border-color var(--dur-1) var(--ease);
  user-select: none;
  border: 1px solid transparent;
}
.seat:hover { transform: translateY(-1px); }
.seat:focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; z-index: 1; }
.seat[aria-disabled='true']:hover { transform: none; }
.seat-no {
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  opacity: 1;
}
.seat-no::before { content: ''; width: 5px; height: 5px; border-radius: 50%; background: currentColor; box-shadow: 0 0 5px currentColor; }
/* 靠窗座位：桌面靠窗一侧淡蓝窗条（方向随数据） */
.seat-near-window-right::after,
.seat-near-window-left::after {
  content: '';
  position: absolute;
  top: 7px;
  bottom: 7px;
  width: 3px;
  border-radius: 2px;
  background: var(--window-frame);
}
.seat-near-window-right::after { right: 3px; }
.seat-near-window-left::after { left: 3px; }
.seat-near-window-top::after,
.seat-near-window-bottom::after {
  content: '';
  position: absolute;
  left: 7px;
  right: 7px;
  height: 3px;
  border-radius: 2px;
  background: var(--window-frame);
}
.seat-near-window-top::after { top: 3px; }
.seat-near-window-bottom::after { bottom: 3px; }
.seat-free {
  background: linear-gradient(145deg, #ffffff09, transparent), color-mix(in srgb, var(--seat-free-bg) 55%, transparent);
  color: var(--seat-free-color);
  border-color: var(--seat-free-border);
  box-shadow: inset 0 1px 0 #ffffff0c, 0 2px 3px #0000000a;
}
.seat-free:hover { background: var(--seat-free-hover-bg); border-color: var(--seat-free-hover-border); }
.seat-selected {
  background: linear-gradient(135deg, #ffffff22, transparent), var(--primary);
  color: #fff;
  border-color: var(--primary-active);
  box-shadow: 0 0 0 3px var(--primary-ring), 0 4px 12px rgba(59, 102, 218, .32);
}
.seat-occupied {
  background: var(--seat-occupied-bg);
  color: var(--seat-occupied-color);
  border-color: var(--seat-occupied-border);
  cursor: not-allowed;
}
.seat-disabled {
  background: repeating-linear-gradient(135deg, var(--surface-3) 0 5px, var(--seat-disabled-stripe) 5px 9px);
  color: var(--text-4);
  border-color: var(--border);
  cursor: not-allowed;
  text-decoration: line-through;
  text-decoration-color: var(--text-4);
}
.seat.seat-filtered-out,
.seat:disabled.seat-filtered-out {
  background: color-mix(in srgb, var(--surface-3) 82%, var(--text-4) 18%);
  color: var(--text-4);
  border-color: var(--border);
  filter: grayscale(1);
  opacity: .68;
  cursor: not-allowed;
  box-shadow: none;
  text-decoration: none;
}
.seat.seat-filtered-out :deep(.plan-desk) { filter: grayscale(1) saturate(.15); opacity: .55; }
.seat-disabled :deep(.plan-desk), .seat-occupied :deep(.plan-desk) { filter: saturate(.4) brightness(.85); }
@media (prefers-reduced-motion: reduce) { .seat { transition: none; } .seat:hover { transform: none; } }
@media (max-width: 720px) {
  .seat-grid-wrap { padding: 10px; min-width: max-content; }
  .seat-grid { padding: 8px; }
  .seat { border-radius: var(--r-sm); font-size: 10px; }
}
</style>
