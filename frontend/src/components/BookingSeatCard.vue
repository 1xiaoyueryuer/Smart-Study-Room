<script setup>
import { ref } from 'vue'
import { windowKey } from '../composables/availabilitySelection.js'
import BookingSeatGrid from './BookingSeatGrid.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import STag from './ui/STag.vue'

defineProps({
  roomState: { type: Object, required: true },
  seatData: { type: Object, required: true },
  seatPresentation: { type: Object, required: true }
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
            <h3>{{ roomState.selectedRoom?.name || '选择座位' }}</h3>
            <SButton v-if="roomState.selectedRoom" size="sm" variant="soft" aria-haspopup="dialog" @click="$emit('open-reviews')">查看评价</SButton>
          </div>
          <span v-if="roomState.room" class="room-brief">开放 {{ showWindows(roomState.room.opening_windows) }}</span>
        </div>
        <div class="row-actions">
          <SButton size="sm" :variant="roomState.presentation === 'map' ? 'primary' : 'secondary'" @click="$emit('update:presentation', 'map')">平面图</SButton>
          <SButton size="sm" :disabled="roomState.submitting || !roomState.room || roomState.loading || roomState.mapError || !seatData.seats.length" aria-label="打开 3D 座位浏览" @click="$emit('open-3d')">3D</SButton>
          <SButton size="sm" :variant="roomState.presentation === 'list' ? 'primary' : 'secondary'" @click="$emit('update:presentation', 'list')">空档列表</SButton>
          <SButton size="sm" :disabled="roomState.submitting || !roomState.roomId || !roomState.policy || roomState.loading" @click="$emit('refresh')">刷新</SButton>
        </div>
      </div>
    </div>

    <SBanner v-if="roomState.zoneNotice" type="warning" :title="roomState.zoneNotice" />
    <SBanner v-if="roomState.room?.closed_reasons?.length" type="warning" :title="roomState.room.closed_reasons.join('；')" />
    <SBanner v-if="roomState.room && !roomState.room.enabled" type="warning" title="这间自习室暂不可预约。">{{ roomState.room.resource_reason }}</SBanner>
    <SBanner v-if="roomState.mapError && !roomState.inputError" type="error" :title="roomState.mapErrorText || '暂时查不到可用座位。'">
      <SButton size="sm" :disabled="roomState.submitting || roomState.policyLoading" @click="$emit('retry-policy')">重新查座</SButton>
    </SBanner>
    <p v-if="!roomState.loading && !roomState.mapError && !roomState.readOnlyBrowse && seatData.availability && !seatData.results.length" role="status">这个时段没有可约座位，试试其他时间或自习室。</p>
    <p v-if="roomState.loading" role="status">正在查找座位…</p>
    <p v-else-if="roomState.roomId && roomState.date && !roomState.hasSearchInputs && !roomState.restricted && !roomState.mapError" role="status">填写开始时间和学习时长后即可选座。</p>
    <p v-if="roomState.presentation === 'list' && roomState.room && !roomState.loading && !roomState.mapError && roomState.readOnlyBrowse && !seatData.browseWindows.length" role="status">这间自习室当天没有空档。</p>
    <div v-if="roomState.presentation === 'list' && !roomState.loading && !roomState.mapError && (roomState.readOnlyBrowse ? seatData.browseWindows.length : seatData.results.length)" class="table-wrap">
      <div class="table-scroll" tabindex="0" aria-label="空档列表，可左右滑动">
        <table class="table availability-table">
          <thead>
            <tr>
              <th v-if="!roomState.readOnlyBrowse">顺序</th>
              <th>座位</th>
              <th>位置</th>
              <th>空档时间</th>
              <th>连续时长</th>
              <th v-if="roomState.readOnlyBrowse">状态</th>
              <th v-else>选择</th>
            </tr>
          </thead>
          <tbody v-if="roomState.readOnlyBrowse">
            <tr v-for="window in seatData.browseWindows" :key="windowKey(window)">
              <td>{{ window.seat_no }}</td>
              <td>{{ window.row_no }}行{{ window.col_no }}列</td>
              <td>{{ window.available_start }}–{{ window.available_end }}</td>
              <td>{{ window.duration_minutes }}分钟</td>
              <td>当天有空档</td>
            </tr>
          </tbody>
          <tbody v-else>
            <tr v-for="(window, index) in seatData.rankedResults" :key="windowKey(window)" :class="{ 'earliest-row': index === 0, 'chosen-row': windowKey(window) === windowKey(seatData.selectedWindow) }">
              <td>{{ index + 1 }}</td>
              <td>{{ window.seat_no }}<STag v-if="index === 0">首选</STag><STag v-if="seatPresentation.isPreferredSeat(seatData.seatById.get(window.seat_id))" type="warning">偏好</STag></td>
              <td>{{ window.row_no }}行{{ window.col_no }}列</td>
              <td>{{ window.available_start }}–{{ window.available_end }}</td>
              <td>{{ window.duration_minutes }}分钟<div>建议{{ window.suggested_start }}–{{ window.suggested_end }}</div></td>
              <td><SButton size="sm" :disabled="roomState.submitting || roomState.restricted" @click="$emit('choose-window', window)">选择该片段</SButton></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <BookingSeatGrid
      v-if="roomState.presentation === 'map'"
      :loading="roomState.loading"
      :room="roomState.room"
      :seats="seatData.seats"
      :selected="seatData.selected"
      :ranked-results="seatData.rankedResults"
      :query-dirty="roomState.queryDirty"
      :frame-style="seatPresentation.frameStyle"
      :grid-style="seatPresentation.gridStyle"
      :window-sides="seatPresentation.windowSides"
      :seat-class="seatPresentation.seatClass"
      :seat-tip="seatPresentation.seatTip"
      :seat-disabled="seatPresentation.seatDisabled"
      :is-preferred-seat="seatPresentation.isPreferredSeat"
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
