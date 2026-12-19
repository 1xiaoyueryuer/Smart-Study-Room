<script setup>
import SButton from './ui/SButton.vue'
import SSelect from './ui/SSelect.vue'

defineProps({
  useReservation: Boolean,
  locked: Boolean,
  reservationFromEntry: Boolean,
  contextLoading: Boolean,
  contextError: { type: String, default: '' },
  context: { type: Object, default: null },
  reservationId: { type: [Number, String], default: null },
  choosingReservation: Boolean,
  choicesLoading: Boolean,
  choicesError: { type: String, default: '' },
  choices: { type: Array, default: () => [] },
  roomId: { type: [Number, String], default: null },
  selectedSeat: { type: Object, default: null },
  roomOptions: { type: Array, default: () => [] },
  roomsLoading: Boolean,
  roomsError: { type: String, default: '' },
  reservationStatuses: { type: Object, required: true },
  reservationSlot: { type: Function, required: true }
})
defineEmits(['select-reservation', 'change-reservation', 'load-choices', 'change-room', 'load-rooms', 'open-seat-dialog', 'choose-seat'])
</script>

<template>
  <section v-if="useReservation" class="reservation-field" aria-label="关联预约">
    <div class="reservation-heading">
      <span>关联预约</span>
      <RouterLink v-if="!reservationFromEntry || contextError" :to="{ name: 'mine' }" class="form-link">查看我的预约</RouterLink>
    </div>
    <p v-if="contextLoading" role="status">正在加载预约…</p>
    <div v-if="contextError" class="actions">
      <p role="alert">{{ contextError }}</p>
      <SButton size="sm" :disabled="locked" @click="$emit('select-reservation', reservationId)">重试</SButton>
    </div>
    <div v-if="context" class="context reservation-context">
      <div>
        <strong>{{ context.room_name }} · 座位 {{ context.seat_no }}</strong>
        <p>{{ reservationSlot(context) }} · {{ reservationStatuses[context.status] || context.status }}</p>
        <p v-if="(roomId && roomId !== context.room_id) || (selectedSeat && selectedSeat.id !== context.seat_id)">地点以这笔预约为准。</p>
      </div>
      <div v-if="!reservationFromEntry" class="actions">
        <SButton size="sm" :disabled="locked || choosingReservation" @click="$emit('change-reservation')">更换</SButton>
        <SButton size="sm" variant="ghost" :disabled="locked" @click="$emit('select-reservation', null)">取消关联</SButton>
      </div>
    </div>
    <div v-if="!reservationFromEntry && choosingReservation" class="reservation-choices">
      <p v-if="choicesLoading" role="status">正在加载最近预约…</p>
      <div v-else-if="choicesError" class="actions">
        <p role="alert">{{ choicesError }}</p>
        <SButton size="sm" :disabled="locked" @click="$emit('load-choices')">重试</SButton>
      </div>
      <p v-else-if="!choices.length" class="muted">还没有预约记录。</p>
      <SButton v-for="row in choices" v-else :key="row.id" class="reservation-choice" size="sm" :disabled="locked || row.id === context?.id" @click="$emit('select-reservation', row.id)">
        {{ row.room_name }} · {{ row.seat_no }} · {{ reservationSlot(row) }} · {{ reservationStatuses[row.status] || row.status }}
      </SButton>
    </div>
    <SButton v-else-if="!reservationFromEntry && !context && !contextLoading" size="sm" class="reservation-select" :disabled="locked" @click="$emit('change-reservation')">选择预约</SButton>
  </section>
  <template v-else>
    <label>问题地点<SSelect :model-value="roomId" :options="roomOptions" :disabled="locked" @update:model-value="$emit('change-room', $event)" /></label>
    <p v-if="roomsLoading" role="status">正在加载地点…</p>
    <p v-if="roomsError" role="alert">暂时无法加载地点。 <SButton size="sm" :disabled="locked" @click="$emit('load-rooms')">重新加载地点</SButton></p>
    <div v-if="roomId" class="actions">
      <span v-if="selectedSeat">座位 {{ selectedSeat.seat_no }}</span>
      <SButton size="sm" :disabled="locked" @click="$emit('open-seat-dialog')">{{ selectedSeat ? '更换座位' : '从座位图选座（选填）' }}</SButton>
      <SButton v-if="selectedSeat" size="sm" variant="ghost" :disabled="locked" @click="$emit('choose-seat', null)">取消座位</SButton>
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
