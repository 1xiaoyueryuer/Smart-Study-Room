<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import { violationLabels } from '../composables/appealForm.js'
defineProps({
  record: { type: Object, required: true },
  summaryOnly: Boolean
})
const violationStatuses = { active: '有效', revoked: '已撤销' }
const sourceLabels = { automatic: '系统登记', manual: '管理员核实登记' }
function typeLabel(value) {
  return violationLabels[value] || value || '未记录'
}
function sourceLabel(value) {
  return sourceLabels[value] || value || '来源未记录'
}
function registrantText(record) {
  return record.registrant_display_name || (record.source === 'automatic' ? '系统' : '未记录')
}
</script>
<template>
  <article class="violation-record">
    <header class="record-heading">
      <div class="record-title">
        <h4>违规记录 #{{ record.id }}</h4>
        <span class="record-status" :class="{ 'record-status--active': record.status === 'active' }">
          {{ violationStatuses[record.status] || record.status }}
        </span>
      </div>
      <p class="record-source">{{ sourceLabel(record.source) }}</p>
    </header>
    <table class="record-table summary-table">
      <tbody>
        <tr v-if="record.subject">
          <th>姓名</th>
          <td>{{ record.subject.real_name || record.subject.username || '未登记' }}</td>
        </tr>
        <tr v-if="record.subject">
          <th>学号</th>
          <td>{{ record.subject.campus_id || record.subject.username || '未登记' }}</td>
        </tr>
        <tr>
          <th>违规类型</th>
          <td>{{ typeLabel(record.type) }}</td>
        </tr>
        <tr>
          <th>发生时间</th>
          <td>{{ formatCampusDateTime(record.occurred_at) }}</td>
        </tr>
        <tr>
          <th>登记时间</th>
          <td>{{ formatCampusDateTime(record.registered_at) }}</td>
        </tr>
        <tr class="record-reason">
          <th>违规说明</th>
          <td class="public-reason">{{ record.reason }}</td>
        </tr>
      </tbody>
    </table>
    <div v-if="!summaryOnly" class="record-details">
      <table class="record-table detail-table">
        <tbody>
          <tr v-if="record.reservation_id">
            <th>关联预约</th>
            <td>预约 #{{ record.reservation_id }}</td>
          </tr>
          <tr>
            <th>登记人</th>
            <td>{{ registrantText(record) }}</td>
          </tr>
          <tr>
            <th>通知时间</th>
            <td>{{ record.notified_at ? formatCampusDateTime(record.notified_at) : '未记录' }}</td>
          </tr>
          <template v-if="record.revocation">
            <tr>
              <th>撤销时间</th>
              <td>{{ formatCampusDateTime(record.revocation.revoked_at) }}<span v-if="record.revocation.revoker_display_name"> · {{ record.revocation.revoker_display_name }}</span></td>
            </tr>
            <tr>
              <th>撤销原因</th>
              <td class="public-reason">{{ record.revocation.reason }}</td>
            </tr>
          </template>
        </tbody>
      </table>
    </div>
  </article>
</template>
<style scoped>
.violation-record {
  display: grid;
  gap: 12px;
  min-width: 0;
  padding: 14px;
  overflow-wrap: anywhere;
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  background: var(--surface-2);
}
.record-heading {
  display: grid;
  gap: 4px;
}
.record-title {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.record-heading h4 { font-size: 18px; }
.violation-record :is(h4, p, table) { margin: 0; }
.record-status {
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--fs-caption);
  font-weight: 600;
}
.record-status--active {
  background: var(--red-weak);
  color: var(--red-strong);
}
.record-source {
  color: var(--text-2);
  font-size: var(--fs-caption);
}
.record-table {
  width: 100%;
  border-collapse: collapse;
  table-layout: fixed;
}
.record-table th,
.record-table td {
  padding: 8px 0;
  text-align: left;
  vertical-align: top;
  line-height: 1.6;
}
.record-table tr + tr th,
.record-table tr + tr td {
  border-top: 1px solid var(--border);
}
.record-table th {
  width: 104px;
  padding-right: 12px;
  color: var(--text-2);
  font-size: var(--fs-caption);
  font-weight: 600;
  white-space: nowrap;
}
.record-table td {
  color: var(--text-1);
  font-variant-numeric: tabular-nums;
}
.public-reason { white-space: pre-wrap; }
.record-details {
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
@media (max-width: 560px) {
  .record-table th { width: 88px; padding-right: 8px; white-space: normal; }
  .violation-record { padding: 12px; }
}
</style>
