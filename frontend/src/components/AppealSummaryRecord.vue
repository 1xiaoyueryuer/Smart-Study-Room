<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import { appealStatuses, violationLabels } from '../composables/appealForm.js'
import RecordSummaryCard from './RecordSummaryCard.vue'
defineProps({
  record: { type: Object, required: true }
})
const statusTones = { submitted: 'warning', approved: 'success', rejected: 'muted' }
function rows(record) {
  const subject = record.subject || {}
  const violation = record.violation_snapshot || {}
  return [
    { label: '姓名', value: subject.real_name || subject.username || '未登记' },
    { label: '学号', value: subject.campus_id || subject.username || '未登记' },
    { label: '关联违规', value: `违规 #${record.violation_id}` },
    { label: '违规类型', value: violationLabels[violation.type] || violation.type || '未记录' },
    { label: '提交时间', value: formatCampusDateTime(record.submitted_at) },
    { label: '申诉说明', value: record.description, wrap: true }
  ]
}
</script>
<template>
  <RecordSummaryCard
    :title="`申诉 #${record.id}`"
    :status="appealStatuses[record.status] || record.status"
    :status-tone="statusTones[record.status] || 'muted'"
    :rows="rows(record)"
  />
</template>
