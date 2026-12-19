<script setup>
import { ref } from 'vue'
import { windowKey } from '../composables/availabilitySelection.js'
import BookingSeatGrid from './BookingSeatGrid.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import STag from './ui/STag.vue'

defineProps({
  selectedRoom: { type: Object, default: null },
  room: { type: Object, default: null },
  zoneNotice: { type: String, default: '' },
  mapError: Boolean,
  inputError: { type: String, default: '' },
  mapErrorText: { type: String, default: '' },
  submitting: Boolean,
  policyLoading: Boolean,
  loading: Boolean,
  readOnlyBrowse: Boolean,
  browseWindows: { type: Array, default: () => [] },
  hasSearchInputs: Boolean,
  restricted: Boolean,
  roomId: { type: [String, Number], default: null },
  date: { type: [String, Number], default: '' },
  policy: { type: Object, default: null },
  presentation: { type: String, default: 'map' },
  rankedResults: { type: Array, default: () => [] },
  results: { type: Array, default: () => [] },
  availability: { type: Object, default: null },
  seatById: { type: Map, default: () => new Map() },
  selectedWindow: { type: Object, default: null },
  seats: { type: Array, default: () => [] },
  selected: { type: Object, default: null },
  queryDirty: Boolean,
  frameStyle: { type: Object, default: () => ({}) },
  gridStyle: { type: Object, default: () => ({}) },
  windowSides: { type: Object, default: () => ({}) },
  seatClass: { type: Function, required: true },
  seatTip: { type: Function, required: true },
  seatDisabled: { type: Function, required: true },
  isPreferredSeat: { type: Function, required: true }
})
defineEmits([
  'open-reviews',
  'open-3d',
  'update:presentation',
  'refresh',
  'retry-policy',
  'choose-window',
  'grid-over',
  'grid-leave',
  'seat-click'
])

const seatCard = ref(null)

function showWindows(windows) {
  return windows?.length ? windows.map(window => `${window.start}–${window.end}`).join('、') : '无开放时段'
}

defineExpose({ seatCard })
</script>
<template>
  <section ref="seatCard" class="card seat-card">
    <div class="card-title-row">
      <div class="seat-heading">
        <div class="seat-space">
          <div class="seat-room-heading">
            <h3>{{ selectedRoom?.name || '选择座位' }}</h3>
            <SButton v-if="selectedRoom" size="sm" variant="soft" aria-haspopup="dialog" @click="$emit('open-reviews')">查看评价</SButton>
          </div>
          <span v-if="room" class="room-brief">开放 {{ showWindows(room.opening_windows) }}</span>
        </div>
        <div class="row-actions">
          <SButton size="sm" :variant="presentation === 'map' ? 'primary' : 'secondary'" @click="$emit('update:presentation', 'map')">平面图</SButton>
          <SButton size="sm" :disabled="submitting || !room || loading || mapError || !seats.length" aria-label="打开 3D 座位浏览" @click="$emit('open-3d')">3D</SButton>
          <SButton size="sm" :variant="presentation === 'list' ? 'primary' : 'secondary'" @click="$emit('update:presentation', 'list')">空档列表</SButton>
          <SButton size="sm" :disabled="submitting || !roomId || !policy || loading" @click="$emit('refresh')">刷新</SButton>
        </div>
      </div>
    </div>

    <SBanner v-if="zoneNotice" type="warning" :title="zoneNotice" />
    <SBanner v-if="room?.closed_reasons?.length" type="warning" :title="room.closed_reasons.join('；')" />
    <SBanner v-if="room && !room.enabled" type="warning" title="这间自习室暂不可预约。">{{ room.resource_reason }}</SBanner>
    <SBanner v-if="mapError && !inputError" type="error" :title="mapErrorText || '暂时查不到可用座位。'">
      <SButton size="sm" :disabled="submitting || policyLoading" @click="$emit('retry-policy')">重新查座</SButton>
    </SBanner>
    <p v-if="!loading && !mapError && !readOnlyBrowse && availability && !results.length" role="status">这个时段没有可约座位，试试其他时间或自习室。</p>
    <p v-if="loading" role="status">正在查找座位…</p>
    <p v-else-if="roomId && date && !hasSearchInputs && !restricted && !mapError" role="status">填写开始时间和学习时长后即可选座。</p>
    <p v-if="presentation === 'list' && room && !loading && !mapError && readOnlyBrowse && !browseWindows.length" role="status">这间自习室当天没有空档。</p>
    <div v-if="presentation === 'list' && !loading && !mapError && (readOnlyBrowse ? browseWindows.length : results.length)" class="table-wrap">
      <div class="table-scroll" tabindex="0" aria-label="空档列表，可左右滑动">
        <table class="table availability-table">
          <thead>
            <tr>
              <th v-if="!readOnlyBrowse">顺序</th>
              <th>座位</th>
              <th>位置</th>
              <th>空档时间</th>
              <th>连续时长</th>
              <th v-if="readOnlyBrowse">状态</th>
              <th v-else>选择</th>
            </tr>
          </thead>
          <tbody v-if="readOnlyBrowse">
            <tr v-for="window in browseWindows" :key="windowKey(window)">
              <td>{{ window.seat_no }}</td>
              <td>{{ window.row_no }}行{{ window.col_no }}列</td>
              <td>{{ window.available_start }}–{{ window.available_end }}</td>
              <td>{{ window.duration_minutes }}分钟</td>
              <td>当天有空档</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="(window, index) in rankedResults" :key="windowKey(window)" :class="{ 'earliest-row': index === 0, 'chosen-row': windowKey(window) === windowKey(selectedWindow) }">
              <td>{{ index + 1 }}</td>
              <td>{{ window.seat_no }}<STag v-if="index === 0">首选</STag><STag v-if="isPreferredSeat(seatById.get(window.seat_id))" type="warning">偏好</STag></td>
              <td>{{ window.row_no }}行{{ window.col_no }}列</td>
              <td>{{ window.available_start }}–{{ window.available_end }}</td>
              <td>{{ window.duration_minutes }}分钟<div>建议{{ window.suggested_start }}–{{ window.suggested_end }}</div></td>
              <td><SButton size="sm" :disabled="submitting || restricted" @click="$emit('choose-window', window)">选择该片段</SButton></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <BookingSeatGrid
      v-if="presentation === 'map'"
      :loading="loading"
      :room="room"
      :seats="seats"
      :selected="selected"
      :ranked-results="rankedResults"
      :query-dirty="queryDirty"
      :frame-style="frameStyle"
      :grid-style="gridStyle"
      :window-sides="windowSides"
      :seat-class="seatClass"
      :seat-tip="seatTip"
      :seat-disabled="seatDisabled"
      :is-preferred-seat="isPreferredSeat"
      @grid-over="$emit('grid-over', $event)"
      @grid-leave="$emit('grid-leave')"
      @seat-click="$emit('seat-click', $event)"
    />
  </section>
</template>
<style scoped>
.seat-card {
  flex: 0 0 auto;
  min-height: 0;
  /* 选座卡片：与左侧「预约条件」一致的白磨砂卡 */
  border-color: rgba(255, 255, 255, .55);
  background: rgba(255, 255, 255, .72);
  backdrop-filter: blur(18px);
}
.seat-card .seat-heading { width: 100%; display: flex; align-items: center; gap: 10px 16px; flex-wrap: wrap; }
.seat-space { display: grid; gap: 3px; min-width: 0; overflow-wrap: anywhere; }
.seat-room-heading { display: flex; align-items: center; flex-wrap: wrap; gap: 4px 10px; }
.seat-card .seat-heading h3,
.seat-card .card-title-row h3 { color: #1e2a26; }
.room-brief { color: var(--text-3); font-size: var(--fs-caption); overflow-wrap: anywhere; }
.seat-card .room-brief { color: #5c6862; }
.seat-card p[role='status'] { color: #5c6862; }
.availability-table { min-width: 680px; }
.earliest-row { background: var(--primary-weak); }
.chosen-row { outline: 1px solid var(--primary); }
@media (max-width: 720px) {
  .seat-card { overflow: hidden; }
}
</style>
