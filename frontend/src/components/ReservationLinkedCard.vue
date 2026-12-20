<script setup>
import SButton from './ui/SButton.vue'
import STag from './ui/STag.vue'
import SBanner from './ui/SBanner.vue'
import UsageRecordSummary from './UsageRecordSummary.vue'

defineProps({
  linked: { type: Object, required: true },
  meta: { type: Object, required: true },
  actions: { type: Object, required: true }
})
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>预约详情</h3>
      <div class="row-actions">
        <SButton v-if="linked.linkedReservation" size="sm" :disabled="linked.linkedLoading || meta.busyId !== null" @click="actions.readLinkedReservation">更新详情</SButton>
        <SButton size="sm" @click="actions.closeLinkedReservation">关闭详情</SButton>
      </div>
    </div>
    <p v-if="linked.linkedLoading" role="status">正在加载预约详情…</p>
    <SBanner v-if="linked.linkedError" type="error" :title="linked.linkedError">
      <SButton size="sm" :disabled="linked.linkedLoading || meta.busyId !== null" @click="actions.readLinkedReservation">重新加载详情</SButton>
    </SBanner>
    <template v-if="linked.linkedReservation">
      <h4>{{ linked.linkedReservation.room_name }} · {{ linked.linkedReservation.seat_no }}</h4>
      <p>{{ linked.linkedReservation.res_date }} {{ linked.linkedReservation.start_time }}—{{ linked.linkedReservation.end_time }}</p>
      <STag :type="meta.statusMeta[linked.linkedReservation.status]?.type">{{ meta.statusMeta[linked.linkedReservation.status]?.text || linked.linkedReservation.status }}</STag>
      <p v-if="meta.deadlineOf(linked.linkedReservation)" class="linked-deadline">
        签到截止 <b>{{ meta.deadlineOf(linked.linkedReservation).text }}</b>
        <span v-if="meta.deadlineOf(linked.linkedReservation).extended">（已延期，原 {{ meta.deadlineOf(linked.linkedReservation).baseText }}）</span>
      </p>
      <p v-if="linked.linkedReservation.termination_reason">{{ meta.terminationLabels[linked.linkedReservation.termination_reason] || linked.linkedReservation.termination_reason }}</p>
      <UsageRecordSummary :record="linked.linkedReservation.usage_record" />
      <div class="row-actions">
        <SButton v-for="action in actions.actionsOf(linked.linkedReservation)" :key="action.key" :disabled="meta.busyId !== null" @click="actions.doAction(linked.linkedReservation, action.key)">{{ action.label }}</SButton>
        <SButton v-if="actions.showReviewEntry(linked.linkedReservation)" variant="soft" :disabled="meta.busyId !== null" @click="actions.openReview(linked.linkedReservation.id)">评价这次使用</SButton>
      </div>
    </template>
  </section>
</template>

<style scoped>
.linked-deadline { color: var(--text-2); font-size: var(--fs-body-sm); }
.linked-deadline b { color: var(--amber-strong); font-variant-numeric: tabular-nums; }
</style>
