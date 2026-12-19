<script setup>
import SButton from './ui/SButton.vue'
import STag from './ui/STag.vue'
import SBanner from './ui/SBanner.vue'
import UsageRecordSummary from './UsageRecordSummary.vue'

defineProps({
  linkedReservation: { type: Object, default: null },
  linkedLoading: Boolean,
  linkedError: { type: String, default: '' },
  busyId: { type: [Number, String], default: null },
  statusMeta: { type: Object, required: true },
  terminationLabels: { type: Object, required: true },
  deadlineOf: { type: Function, required: true },
  actionsOf: { type: Function, required: true },
  showReviewEntry: { type: Function, required: true },
  readLinkedReservation: { type: Function, required: true },
  closeLinkedReservation: { type: Function, required: true },
  doAction: { type: Function, required: true },
  openReview: { type: Function, required: true }
})
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>预约详情</h3>
      <div class="row-actions">
        <SButton v-if="linkedReservation" size="sm" :disabled="linkedLoading || busyId !== null" @click="readLinkedReservation">更新详情</SButton>
        <SButton size="sm" @click="closeLinkedReservation">关闭详情</SButton>
      </div>
    </div>
    <p v-if="linkedLoading" role="status">正在加载预约详情…</p>
    <SBanner v-if="linkedError" type="error" :title="linkedError">
      <SButton size="sm" :disabled="linkedLoading || busyId !== null" @click="readLinkedReservation">重新加载详情</SButton>
    </SBanner>
    <template v-if="linkedReservation">
      <h4>{{ linkedReservation.room_name }} · {{ linkedReservation.seat_no }}</h4>
      <p>{{ linkedReservation.res_date }} {{ linkedReservation.start_time }}—{{ linkedReservation.end_time }}</p>
      <STag :type="statusMeta[linkedReservation.status]?.type">{{ statusMeta[linkedReservation.status]?.text || linkedReservation.status }}</STag>
      <p v-if="deadlineOf(linkedReservation)" class="linked-deadline">
        签到截止 <b>{{ deadlineOf(linkedReservation).text }}</b>
        <span v-if="deadlineOf(linkedReservation).extended">（已延期，原 {{ deadlineOf(linkedReservation).baseText }}）</span>
      </p>
      <p v-if="linkedReservation.termination_reason">{{ terminationLabels[linkedReservation.termination_reason] || linkedReservation.termination_reason }}</p>
      <UsageRecordSummary :record="linkedReservation.usage_record" />
      <div class="row-actions">
        <SButton v-for="action in actionsOf(linkedReservation)" :key="action.key" :disabled="busyId !== null" @click="doAction(linkedReservation, action.key)">{{ action.label }}</SButton>
        <SButton v-if="showReviewEntry(linkedReservation)" variant="soft" :disabled="busyId !== null" @click="openReview(linkedReservation.id)">评价这次使用</SButton>
      </div>
    </template>
  </section>
</template>

<style scoped>
.linked-deadline { color: var(--text-2); font-size: var(--fs-body-sm); }
.linked-deadline b { color: var(--amber-strong); font-variant-numeric: tabular-nums; }
</style>
