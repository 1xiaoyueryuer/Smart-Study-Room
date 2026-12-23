<script setup>
import { ref, computed } from 'vue'
import BookingRestrictionNotice from '../BookingRestrictionNotice.vue'
import SButton from '../ui/SButton.vue'
import { matchesSeatPreferences, rankSeatsByPreference, seatState, stateLabels, stateColors } from './seatPresentation'
import { useSeatExplorerShell } from '../../composables/useSeatExplorerShell.js'

const props = defineProps({
  shell: { type: Object, required: true },
  roomData: { type: Object, required: true },
  schedule: { type: Object, required: true },
  policy: { type: Object, required: true }
})
const emit = defineEmits(['select', 'update:start', 'update:end', 'submit', 'closed'])
const panel = ref(null), backdrop = ref(null), content = ref(null), snapshot = ref(null)
const selected = computed(() => props.roomData.seats.find(s => s.id === props.roomData.selectedId))
const rankedSeats = computed(() => rankSeatsByPreference(props.roomData.seats, props.roomData.preferences))
const legendLabels = computed(() => ({
  ...stateLabels,
  available: props.policy.browsingOnly ? '当天有空档' : stateLabels.available,
  no_window: props.policy.browsingOnly ? '当天无空档' : stateLabels.no_window,
}))
const sceneRef = ref(null)
const { Scene,error,ready,view,canExperience,busy,close }=useSeatExplorerShell({
  props,emit,panel,backdrop,content,snapshot,getSelected:()=>selected.value
})
defineExpose({ close: () => close(true) })
function chooseFromList(e) { const s = props.roomData.seats.find(s => String(s.id) === e.target.value); if (s) emit('select', s) }
</script>

<template>
  <Teleport to="body">
    <div class="seat-explorer">
      <div ref="backdrop" class="explorer-backdrop" @click="close()" />
      <section ref="panel" class="explorer-panel" role="dialog" aria-modal="true" aria-labelledby="explorer-title" tabindex="-1">
        <div ref="snapshot" class="explorer-snapshot" aria-hidden="true" />
        <div ref="content" class="explorer-content">
          <header class="explorer-head">
            <div>
              <h3 id="explorer-title">{{ roomData.room?.name || '自习室' }} <span>{{ policy.browsingOnly ? '3D 浏览' : '3D 选座' }}</span></h3>
              <p>{{ schedule.date }}<template v-if="schedule.selectedWindow"> · {{ schedule.start }}–{{ schedule.end }}</template></p>
            </div>
            <button class="explorer-close" aria-label="关闭 3D 选座" :disabled="shell.submitting" @click="close()">×</button>
          </header>
          <div class="explorer-toolbar">
            <div class="view-switch" aria-label="切换视角">
              <button :class="{ active: view === 'overview' }" :disabled="busy" @click="view = 'overview'">◈ 总览</button>
              <button :class="{ active: view === 'top' }" :disabled="busy" @click="view = 'top'">▦ 俯视</button>
              <button :class="{ active: view === 'firstPerson' }" :disabled="busy || !canExperience" :title="canExperience ? '从所选座位环视室内' : '请先选择有连续空档的座位'" @click="view = 'firstPerson'">坐席体验</button>
            </div>
            <div class="explorer-legend"><span v-for="(label, state) in Object.fromEntries(Object.entries(legendLabels).filter(([state]) => state !== 'occupied'))" :key="state"><i :style="{ background: stateColors[state] }" />{{ label }}</span></div>
          </div>
          <div class="explorer-stage" :aria-busy="!ready || shell.loading">
            <component :is="Scene" v-if="Scene && !error && roomData.room" ref="sceneRef" :room="roomData.room" :seats="roomData.seats" :preferences="roomData.preferences" :selected-id="roomData.selectedId" :view="view" :blocked="busy || !roomData.room?.enabled" :selection-enabled="!policy.browsingOnly && !shell.loading && !shell.submitting" :browsing-only="policy.browsingOnly" @select="emit('select', $event)" @ready="ready = true" @error="error = $event" @manual-view="view = ''" @exit-first-person="view = 'overview'" />
            <div v-if="error || !ready || shell.loading" class="scene-message">
              <strong role="status">{{ error ? '暂时无法显示 3D' : shell.loading ? '正在更新座位…' : '正在加载 3D…' }}</strong>
              <SButton v-if="error" @click="close()">返回座位平面图</SButton>
            </div>
            <div v-if="ready && !error && view === 'firstPerson'" class="seated-tools"><span aria-live="polite">正在体验 {{ selected?.seat_no }}</span><button :disabled="busy" @click="sceneRef?.resetLook()">回正视线</button></div>
            <div v-if="ready && !error" class="scene-hint">
              <template v-if="policy.browsingOnly">拖动旋转 · 滚轮 / 双指缩放<span v-if="!policy.restrictionRecords.length"> · 填写预约条件后可选座</span></template>
              <template v-else-if="view === 'firstPerson'">拖动 / 方向键环视 · 点击总览退出体验</template>
              <template v-else>拖动旋转 · 滚轮 / 双指缩放 · 点击桌椅选座</template>
            </div>
          </div>
          <p v-if="policy.shortfall" role="status" class="explorer-shortfall">{{ policy.shortfall }}</p>
          <div v-if="policy.submitError" class="explorer-submit-error">
            <span role="alert">{{ policy.submitError }}</span>
            <RouterLink v-if="policy.checkBookingResult" :to="{ name: 'mine' }">查看我的预约</RouterLink>
          </div>
          <BookingRestrictionNotice v-if="policy.restrictionRecords.length" class="explorer-restrictions" :records="policy.restrictionRecords" :checked-at="policy.eligibilityCheckedAt" />
          <footer class="explorer-footer">
            <label class="seat-list"><span class="sr-only">按编号选择座位</span><select :value="roomData.selectedId ?? ''" :disabled="busy || !!error || policy.browsingOnly" @change="chooseFromList"><option value="" disabled>按编号选座</option><option v-for="s in rankedSeats" :key="s.id" :value="s.id" :disabled="policy.browsingOnly || s.status !== 'available' || !s.matching_windows?.length">{{ s.seat_no }} · {{ legendLabels[seatState(s, roomData.selectedId, roomData.preferences, policy.browsingOnly)] }}{{ matchesSeatPreferences(s, roomData.preferences) ? ' · 偏好' : '' }}</option></select></label>
            <div class="explorer-submit-group">
              <SButton variant="primary" size="lg" :disabled="!policy.policyReady || !roomData.room?.enabled || !selected || !schedule.selectedWindow || busy || !!error || !!policy.restrictionRecords.length" :loading="shell.submitting" :aria-describedby="policy.restrictionRecords.length ? 'explorer-disabled-reason' : undefined" @click="emit('submit')">提交预约</SButton>
              <p v-if="policy.restrictionRecords.length" id="explorer-disabled-reason" class="explorer-disabled-reason">预约暂停期间无法提交。</p>
            </div>
          </footer>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.explorer-shortfall { color: var(--amber-strong); padding: 8px 20px; font-size: var(--fs-caption); }
.explorer-restrictions { margin: 12px 20px 8px; max-height: 165px; overflow: auto; }
.explorer-submit-group { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.explorer-disabled-reason { margin: 0; font-size: var(--fs-caption); }
.explorer-submit-error { display: flex; flex-wrap: wrap; gap: 6px 12px; color: var(--red-strong); padding: 10px 20px; font-size: var(--fs-caption); }
.seat-explorer { position: fixed; inset: 0; z-index: var(--z-dialog); display: grid; place-items: center; }
.explorer-backdrop { position: absolute; inset: 0; background: rgb(20 29 43 / 35%); }
.explorer-panel { position: relative; width: min(1280px, calc(100vw - 48px)); height: min(850px, calc(100dvh - 48px)); background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-xl); box-shadow: var(--shadow-4); overflow: hidden; outline: none; box-sizing: border-box; transform-origin: 0 0; transition: none; }
.explorer-content { position: absolute; inset: 0; display: flex; flex-direction: column; min-height: 0; }
.explorer-snapshot { position: absolute; inset: 0; pointer-events: none; overflow: hidden; }
.explorer-head { padding: 22px 26px 16px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.explorer-head h3 { margin: 0; font-size: 21px; color: var(--text-1); }
.explorer-head h3 span { font-size: 12px; font-weight: 500; padding: 4px 8px; border: 1px solid var(--border); border-radius: 6px; margin-left: 8px; white-space: nowrap; }
.explorer-head p { color: var(--text-3); font-size: 12px; margin: 7px 0 0; }
.explorer-close { flex-shrink: 0; border: 1px solid var(--border); width: 36px; height: 36px; border-radius: 50%; background: var(--surface); color: var(--text-2); font-size: 25px; cursor: pointer; }
.explorer-toolbar { padding: 0 26px 14px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.view-switch { display: flex; padding: 3px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px; }
.view-switch button { border: 0; background: transparent; color: var(--text-3); border-radius: 7px; padding: 7px 14px; font: inherit; font-size: 12px; cursor: pointer; }
.view-switch button.active { background: var(--surface); color: var(--text-1); box-shadow: var(--shadow-1); }
.explorer-legend { display: flex; gap: 12px; flex-wrap: wrap; color: var(--text-3); font-size: 11px; }
.explorer-legend span { display: flex; align-items: center; gap: 5px; }
.explorer-legend i { width: 8px; height: 8px; border-radius: 3px; }
.explorer-stage { flex: 1; min-height: 120px; position: relative; overflow: hidden; border-block: 1px solid var(--border); background: var(--surface-2); }
.scene-message { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 12px; padding: 20px; text-align: center; background: var(--surface-2); color: var(--text-2); z-index: 3; }
.scene-hint { position: absolute; bottom: 15px; left: 50%; transform: translateX(-50%); padding: 7px 12px; border: 1px solid var(--border); border-radius: 20px; background: var(--surface); color: var(--text-3); font-size: 11px; white-space: nowrap; pointer-events: none; }
.seated-tools { position: absolute; top: 12px; left: 14px; right: 14px; display: flex; align-items: center; justify-content: space-between; pointer-events: none; gap: 8px; }
.seated-tools span, .seated-tools button { padding: 8px 12px; background: var(--surface); border: 1px solid var(--border); border-radius: 9px; color: var(--text-2); font: inherit; font-size: 12px; }
.seated-tools button { pointer-events: auto; cursor: pointer; }
.explorer-footer { display: flex; align-items: center; gap: 16px; padding: 18px 26px; }
.seat-list select { max-width: 170px; border: 1px solid var(--border); border-radius: 8px; padding: 9px; background: var(--surface); color: var(--text-2); font: inherit; font-size: 12px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
button:disabled { opacity: .5; cursor: default; }
@media (max-width: 640px) {
  .explorer-panel { width: calc(100vw - 24px); height: calc(100dvh - 24px); }
  .explorer-head { padding: 16px; }.explorer-head h3 { font-size: 17px; }
  .explorer-toolbar { padding: 0 16px 12px; gap: 9px; }.explorer-legend { gap: 8px; }
  .explorer-footer { padding: 12px 16px; flex-wrap: wrap; gap: 10px; }
  .seat-list { flex: 1; }.seat-list select { width: 100%; max-width: none; }.scene-hint { font-size: 10px; }
}
</style>
