<script setup>
import SDialog from './ui/SDialog.vue'
import SBanner from './ui/SBanner.vue'
import SButton from './ui/SButton.vue'

defineProps({
  modelValue: Boolean,
  loading: Boolean,
  error: { type: String, default: '' },
  seats: { type: Array, default: () => [] },
  selectedSeat: { type: Object, default: null },
  columns: { type: Number, default: 1 }
})
defineEmits(['update:modelValue', 'retry', 'choose'])
</script>

<template>
  <SDialog :model-value="modelValue" title="选择问题所在座位" width="640px" @update:model-value="$emit('update:modelValue', $event)">
    <p v-if="loading" role="status">正在加载座位图…</p>
    <SBanner v-else-if="error" type="error" :title="error"><SButton size="sm" @click="$emit('retry')">重试</SButton></SBanner>
    <div v-else-if="seats.length" class="location-map-scroll">
      <div class="location-map" :style="{ '--seat-columns': columns }" aria-label="房间座位图">
        <SButton v-for="seat in seats" :key="seat.id" size="sm" :variant="selectedSeat?.id === seat.id ? 'primary' : 'secondary'"
          :aria-label="`座位 ${seat.seat_no}`" :aria-pressed="selectedSeat?.id === seat.id" :style="{ gridRow: seat.row_no, gridColumn: seat.col_no }" @click="$emit('choose', seat)">{{ seat.seat_no }}</SButton>
      </div>
    </div>
    <p v-else class="muted">该空间没有可选座位。</p>
  </SDialog>
</template>

<style scoped>
.location-map-scroll { overflow: auto; }
.location-map {
  display: grid;
  grid-template-columns: repeat(var(--seat-columns), minmax(52px, 1fr));
  gap: 8px;
  padding: 4px;
  min-width: max-content;
}
</style>
