<script setup>
import SSelect from './ui/SSelect.vue'

defineProps({
  selectedBuilding: { type: [String, Number], default: '' },
  selectedFloor: { type: [String, Number], default: '' },
  roomId: { type: [String, Number], default: null },
  date: { type: [String, Number], default: '' },
  buildingOptions: { type: Array, default: () => [] },
  floorOptions: { type: Array, default: () => [] },
  zoneOptions: { type: Array, default: () => [] },
  dateSelectOptions: { type: Array, default: () => [] },
  submitting: Boolean,
  roomsLoading: Boolean
})
defineEmits(['select-building', 'select-floor', 'select-room', 'select-date'])
</script>
<template>
  <section class="booking-top">
    <div class="picker-row">
      <div class="picker-field">
        <span class="picker-label">图书馆</span>
        <SSelect :model-value="selectedBuilding" :options="buildingOptions" size="lg" placeholder="请选择图书馆" :disabled="submitting || roomsLoading" @update:model-value="$emit('select-building', $event)" />
      </div>
      <div class="picker-field">
        <span class="picker-label">楼层</span>
        <SSelect :model-value="selectedFloor" :options="floorOptions" size="lg" placeholder="请选择楼层" :disabled="submitting || roomsLoading" @update:model-value="$emit('select-floor', $event)" />
      </div>
      <div class="picker-field">
        <span class="picker-label">区域</span>
        <SSelect :model-value="roomId" :options="zoneOptions" size="lg" placeholder="请选择区域" :disabled="submitting || roomsLoading" @update:model-value="$emit('select-room', $event)" />
      </div>
      <div class="picker-field">
        <span class="picker-label">预约日期</span>
        <SSelect :model-value="date" :options="dateSelectOptions" size="lg" placeholder="请选择日期" :disabled="submitting" @update:model-value="$emit('select-date', $event)" />
      </div>
    </div>
  </section>
</template>
<style scoped>
/* 顶部功能行：白磨砂卡（与左侧「预约条件」一致） */
.booking-top {
  position: relative;
  display: block;
  margin-bottom: 20px;
  padding: 18px 20px 20px;
  border: 1px solid rgba(255, 255, 255, .55);
  border-radius: var(--r-xl);
  background: rgba(255, 255, 255, .72);
  backdrop-filter: blur(18px);
}
.picker-row {
  display: grid;
  grid-template-columns: minmax(0, 1.2fr) minmax(0, .7fr) minmax(0, .7fr) minmax(0, 1.2fr);
  gap: 14px;
  align-items: end;
}
.picker-field { display: grid; gap: 6px; min-width: 0; }
.picker-label { font-size: var(--fs-caption); color: #3a4642; }
@media (max-width: 1000px) { .picker-row { grid-template-columns: 1fr 1fr; } }
@media (max-width: 640px) { .picker-row { grid-template-columns: 1fr; } }
</style>
