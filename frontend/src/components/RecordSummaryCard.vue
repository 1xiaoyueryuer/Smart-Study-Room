<script setup>
defineProps({
  title: { type: String, required: true },
  status: { type: String, default: '' },
  statusTone: { type: String, default: '' },
  rows: { type: Array, default: () => [] }
})
</script>
<template>
  <article class="summary-record">
    <header class="record-heading">
      <div class="record-title">
        <h4>{{ title }}</h4>
        <span v-if="status" class="record-status" :class="statusTone ? `record-status--${statusTone}` : null">
          {{ status }}
        </span>
      </div>
    </header>
    <table class="record-table summary-table">
      <tbody>
        <tr v-for="row in rows" :key="row.label">
          <th>{{ row.label }}</th>
          <td :class="{ 'public-reason': row.wrap }">{{ row.value }}</td>
        </tr>
      </tbody>
    </table>
    <slot name="extra" />
  </article>
</template>
<style scoped>
.summary-record {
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
.summary-record :is(h4, p, table) { margin: 0; }
.record-status {
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--fs-caption);
  font-weight: 600;
}
.record-status--warning {
  background: var(--amber-weak);
  color: var(--amber-strong);
}
.record-status--success {
  background: var(--green-weak);
  color: var(--green-strong);
}
.record-status--danger {
  background: var(--red-weak);
  color: var(--red-strong);
}
.record-status--muted {
  background: var(--surface-3);
  color: var(--text-2);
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
@media (max-width: 560px) {
  .record-table th { width: 88px; padding-right: 8px; white-space: normal; }
  .summary-record { padding: 12px; }
}
</style>
