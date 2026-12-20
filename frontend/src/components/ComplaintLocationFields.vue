<script setup>
import SButton from './ui/SButton.vue'
import SSelect from './ui/SSelect.vue'

defineProps({
  reservation: { type: Object, required: true },
  location: { type: Object, required: true }
})
defineEmits(['select-reservation', 'change-reservation', 'load-choices', 'change-room', 'load-rooms', 'open-seat-dialog', 'choose-seat'])
</script>

<template>
  <section v-if="reservation.useReservation" class="reservation-field" aria-label="关联预约">
    <div class="reservation-heading">
      <span>关联预约</span>
      <RouterLink v-if="!reservation.reservationFromEntry || reservation.contextError" :to="{ name: 'mine' }" class="form-link">查看我的预约</RouterLink>
    </div>
    <p v-if="reservation.contextLoading" role="status">正在加载预约…</p>
    <div v-if="reservation.contextError" class="actions">
      <p role="alert">{{ reservation.contextError }}</p>
      <SButton size="sm" :disabled="reservation.locked" @click="$emit('select-reservation', reservation.reservationId)">重试</SButton>
    </div>
    <div v-if="reservation.context" class="context reservation-context">
      <div>
        <strong>{{ reservation.context.room_name }} · 座位 {{ reservation.context.seat_no }}</strong>
        <p>{{ reservation.reservationSlot(reservation.context) }} · {{ reservation.reservationStatuses[reservation.context.status] || reservation.context.status }}</p>
        <p v-if="(location.roomId && location.roomId !== reservation.context.room_id) || (location.selectedSeat && location.selectedSeat.id !== reservation.context.seat_id)">地点以这笔预约为准。</p>
      </div>
      <div v-if="!reservation.reservationFromEntry" class="actions">
        <SButton size="sm" :disabled="reservation.locked || reservation.choosingReservation" @click="$emit('change-reservation')">更换</SButton>
        <SButton size="sm" variant="ghost" :disabled="reservation.locked" @click="$emit('select-reservation', null)">取消关联</SButton>
      </div>
    </div>
    <div v-if="!reservation.reservationFromEntry && reservation.choosingReservation" class="reservation-choices">
      <p v-if="reservation.choicesLoading" role="status">正在加载最近预约…</p>
      <div v-else-if="reservation.choicesError" class="actions">
        <p role="alert">{{ reservation.choicesError }}</p>
        <SButton size="sm" :disabled="reservation.locked" @click="$emit('load-choices')">重试</SButton>
      </div>
      <p v-else-if="!reservation.choices.length" class="muted">还没有预约记录。</p>
      <SButton v-for="row in reservation.choices" v-else :key="row.id" class="reservation-choice" size="sm" :disabled="reservation.locked || row.id === reservation.context?.id" @click="$emit('select-reservation', row.id)">
        {{ row.room_name }} · {{ row.seat_no }} · {{ reservation.reservationSlot(row) }} · {{ reservation.reservationStatuses[row.status] || row.status }}
      </SButton>
    </div>
    <SButton v-else-if="!reservation.reservationFromEntry && !reservation.context && !reservation.contextLoading" size="sm" class="reservation-select" :disabled="reservation.locked" @click="$emit('change-reservation')">选择预约</SButton>
  </section>
  <template v-else>
    <label>问题地点<SSelect :model-value="location.roomId" :options="location.roomOptions" :disabled="reservation.locked" @update:model-value="$emit('change-room', $event)" /></label>
    <p v-if="location.roomsLoading" role="status">正在加载地点…</p>
    <p v-if="location.roomsError" role="alert">暂时无法加载地点。 <SButton size="sm" :disabled="reservation.locked" @click="$emit('load-rooms')">重新加载地点</SButton></p>
    <div v-if="location.roomId" class="actions">
      <span v-if="location.selectedSeat">座位 {{ location.selectedSeat.seat_no }}</span>
      <SButton size="sm" :disabled="reservation.locked" @click="$emit('open-seat-dialog')">{{ location.selectedSeat ? '更换座位' : '从座位图选座（选填）' }}</SButton>
      <SButton v-if="location.selectedSeat" size="sm" variant="ghost" :disabled="reservation.locked" @click="$emit('choose-seat', null)">取消座位</SButton>
    </div>
  </template>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
.context { padding: 12px; background: var(--surface-2); border-radius: var(--r-md); overflow-wrap: anywhere; }
.reservation-field, .reservation-choices { display: grid; gap: 8px; min-width: 0; }
.reservation-heading, .reservation-context { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; }
.reservation-heading, .reservation-context p { font-size: var(--fs-caption); color: var(--text-2); }
.reservation-context p { margin: 4px 0 0; }
.reservation-select { justify-self: start; }
.reservation-choice { justify-content: flex-start; text-align: left; white-space: normal; height: auto; min-height: 28px; padding-block: 5px; }
.form-link { color: var(--primary); text-decoration: none; font-weight: 600; }
.form-link:hover, .form-link:focus-visible { text-decoration: underline; }
</style>
