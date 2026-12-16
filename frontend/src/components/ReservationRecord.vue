<script setup>
import { reservationStatuses } from '../composables/complaintForm.js'
import UsageRecordSummary from './UsageRecordSummary.vue'
import RecordSummaryCard from './RecordSummaryCard.vue'
defineProps({
  record: { type: Object, required: true }
})
const statusTones = {
  pending: 'warning',
  checked_in: 'success',
  completed: 'muted',
  cancelled: 'muted',
  unused_ended: 'danger',
  violation: 'danger',
  temp_leave: 'muted'
}
function rows(record) {
  return [
    { label: '姓名', value: record.real_name || record.username || '未登记' },
    { label: '校园账号', value: record.username || '未登记' },
    { label: '预约日期', value: record.res_date },
    { label: '预约时段', value: `${record.start_time}—${record.end_time}` },
    { label: '自习室', value: record.room_name || '未登记' },
    { label: '座位', value: record.seat_no || '未登记' }
  ]
}
</script>
<template>
  <RecordSummaryCard
    :title="`预约 #${record.id}`"
    :status="reservationStatuses[record.status] || record.status"
    :status-tone="statusTones[record.status] || 'muted'"
    :rows="rows(record)"
  >
    <template #extra>
      <div class="record-extra"><UsageRecordSummary :record="record.usage_record" /></div>
    </template>
  </RecordSummaryCard>
</template>
<style scoped>
.record-extra {
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
</style>
