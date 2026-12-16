<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import RecordSummaryCard from './RecordSummaryCard.vue'
defineProps({
  record: { type: Object, required: true }
})
function rows(record) {
  const subject = record.subject || {}
  return [
    { label: '姓名', value: subject.real_name || subject.username || '未登记' },
    { label: '学号', value: subject.campus_id || subject.username || '未登记' },
    { label: '评分', value: `${record.rating} 星` },
    { label: '评价内容', value: record.content, wrap: true },
    { label: '自习室', value: record.room_name || '未登记' },
    { label: '关联预约', value: `预约 #${record.reservation_id}` },
    { label: '更新时间', value: formatCampusDateTime(record.updated_at) }
  ]
}
</script>
<template>
  <RecordSummaryCard
    :title="`评价 #${record.id}`"
    :status="record.hidden ? '已隐藏' : '公开'"
    :status-tone="record.hidden ? 'warning' : 'success'"
    :rows="rows(record)"
  />
</template>
