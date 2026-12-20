<script setup>
import AppIcon from './AppIcon.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import STag from './ui/STag.vue'
import SSelect from './ui/SSelect.vue'
import SEmpty from './ui/SEmpty.vue'
import SPagination from './ui/SPagination.vue'

defineProps({
  boardData: { type: Object, required: true },
  controls: { type: Object, required: true },
  status: { type: Object, required: true },
  page: { type: Number, default: 1 }
})
defineEmits(['refresh', 'pick-date', 'change-start', 'change-end', 'update:page'])
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>共享座位看板 <span class="muted">{{ boardData.campusDateLabel(boardData.board?.date) }} {{ boardData.board?.start_time }}–{{ boardData.board?.end_time }}</span></h3>
      <SButton size="sm" variant="secondary" :loading="status.loading" @click="$emit('refresh')">
        <AppIcon name="refresh" :size="14" />刷新
      </SButton>
    </div>
    <div class="lan-board-controls">
      <div class="chips" role="group" aria-label="看板日期">
        <button
          v-for="chip in controls.dateChips"
          :key="chip.date"
          type="button"
          class="lan-chip"
          :class="{ active: controls.boardWindow.date === chip.date }"
          @click="$emit('pick-date', chip.date)"
        >{{ chip.label }}</button>
      </div>
      <label class="lan-field">
        <span>开始时间</span>
        <SSelect :model-value="controls.boardWindow.start" :options="controls.startOptions" size="sm" @update:model-value="$emit('change-start', $event)" />
      </label>
      <label class="lan-field">
        <span>结束时间</span>
        <SSelect :model-value="controls.boardWindow.end" :options="controls.endOptions" size="sm" @update:model-value="$emit('change-end', $event)" />
      </label>
    </div>
    <SBanner v-if="status.error" type="error" :title="status.error" />
    <div v-else class="table-wrap">
      <div class="table-scroll" v-loading="status.loading" tabindex="0" aria-label="共享座位看板表格，可左右滑动">
        <table class="table lan-board-table">
          <thead>
            <tr>
              <th style="min-width:180px">空间</th>
              <th style="width:90px">开放</th>
              <th style="width:96px">可约座位</th>
              <th style="width:96px">已约座位</th>
              <th style="width:96px">座位总数</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="room in boardData.items" :key="room.room_id">
              <td class="ellip">{{ room.name }}<span class="muted small"> {{ [room.building, room.floor].filter(Boolean).join(' · ') }}</span></td>
              <td>
                <STag :type="room.open ? 'success' : 'warning'" :title="(room.closed_reasons || []).join('；')">{{ room.open ? '开放' : '未开放' }}</STag>
              </td>
              <td class="num">{{ room.available_seats }}</td>
              <td class="num">{{ room.booked_seats }}</td>
              <td class="num">{{ room.total_seats }}</td>
            </tr>
          </tbody>
        </table>
        <SEmpty v-if="!boardData.rooms.length" description="当前没有可显示的空间" />
        <SPagination :model-value="page" :pages="boardData.pages" :total="boardData.rooms.length" @update:model-value="$emit('update:page', $event)" />
      </div>
    </div>
    <p v-if="boardData.board" class="muted small">
      近 10 分钟新增预约 <b>{{ boardData.board.recent_bookings_10m }}</b> 条；{{ boardData.board.shared_note }}
    </p>
  </section>
</template>

<style scoped>
.chips { display: flex; gap: 8px; flex-wrap: wrap; }
.lan-chip {
  all: unset; padding: 7px 14px; border-radius: var(--r-full);
  background: var(--surface-2); color: var(--text-2); font-size: 13px; cursor: pointer;
  transition: background var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.lan-chip:hover { background: var(--surface-3); color: var(--text-1); }
.lan-chip.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }
.lan-board-controls { display: flex; align-items: flex-end; gap: 12px; flex-wrap: wrap; margin-bottom: 12px; }
.lan-field { display: flex; flex-direction: column; gap: 6px; min-width: 120px; }
.lan-field span { color: var(--text-3); font-size: 12px; }
.lan-board-table { min-width: 640px; }
.small { font-size: 12.5px; }
</style>
