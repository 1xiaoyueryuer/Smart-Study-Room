<script setup>
import SButton from './ui/SButton.vue'
import STag from './ui/STag.vue'
import SBanner from './ui/SBanner.vue'
import SEmpty from './ui/SEmpty.vue'
import RecordFilters from './RecordFilters.vue'
import RecordPageControls from './RecordPageControls.vue'
import UsageRecordSummary from './UsageRecordSummary.vue'
import { formatCampusDateTime } from '../composables/campusDateTime.js'

defineProps({
  records: { type: Object, required: true },
  actions: { type: Object, required: true }
})
defineEmits(['refresh', 'update:filters', 'apply', 'page'])
</script>

<template>
  <section class="card mine-card">
    <div class="card-title-row">
      <h3>预约与使用记录</h3>
      <SButton size="sm" :disabled="records.loading||actions.busyId!==null" @click="$emit('refresh')">刷新</SButton>
    </div>
    <RecordFilters :model-value="records.filters" :config="{ fields: records.fields, splitDates: true, disabled: records.loading||actions.busyId!==null }" @update:model-value="$emit('update:filters', $event)" @apply="$emit('apply')" />

    <p v-if="records.loading" role="status">正在更新预约…</p>
    <SBanner v-if="records.error" type="error" :title="records.error"><SButton size="sm" :disabled="records.loading || actions.busyId !== null" @click="$emit('refresh')">重新加载预约</SButton></SBanner>
    <SBanner v-if="actions.actionError" type="error" :title="actions.actionError">
      <RouterLink v-if="actions.showViolationRecord" to="/profile#violations">查看违规记录</RouterLink>
      <SButton v-if="actions.actionResultId !== null" size="sm" :disabled="records.loading || actions.busyId !== null" @click="actions.readActionResult">查询预约状态</SButton>
    </SBanner>
    <p v-if="actions.actionResult" role="status">{{ actions.actionResult }}</p>
    <div v-list-motion="records.pageItems.map(row => row.id + row.status).join()" class="table-wrap mine-table-wrap">
      <div class="table-scroll no-x" v-loading="records.loading" aria-label="预约记录">
        <table class="table mine-table">
          <colgroup>
            <col style="width:11%" />
            <col style="width:14%" />
            <col style="width:8%" />
            <col style="width:18%" />
            <col style="width:30%" />
            <col style="width:19%" />
          </colgroup>
          <thead>
            <tr>
              <th>日期 / 时段</th>
              <th>自习室 / 座位</th>
              <th>来源</th>
              <th>状态</th>
              <th>使用记录</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in records.pageItems" :key="row.id">
              <td class="num"><b>{{ row.res_date }}</b><div class="time-line">{{ row.start_time.slice(0, 5) }}–{{ row.end_time.slice(0, 5) }}</div></td>
              <td class="room-cell"><div class="room-name" :title="row.room_name">{{ row.room_name }}</div><div class="seat-line">座位 {{ row.seat_no }}</div></td>
              <td><STag>{{ records.sourceMeta[row.source] || row.source }}</STag></td>
              <td class="status-cell">
                <STag :type="records.statusMeta[row.status]?.type" dot :line="row.status === 'cancelled'">{{ records.statusMeta[row.status]?.text || row.status }}</STag>
                <div v-if="actions.deadlineOf(row) && ['pending','checked_in'].includes(row.status)" class="deadline-line" :class="{ extended: actions.deadlineOf(row).extended }">
                  签到截止 <b>{{ actions.deadlineOf(row).text }}</b>
                  <span v-if="actions.deadlineOf(row).extended">（原 {{ actions.deadlineOf(row).baseText }}，已延期）</span>
                </div>
                <div class="termination-detail">{{ records.terminationLabels[row.termination_reason] || row.termination_reason || '—' }}</div>
                <div v-if="['admin_resource_change','admin_restriction'].includes(row.termination_reason) && row.termination_note" class="termination-detail">取消原因：{{ row.termination_note }}</div>
                <div v-if="row.ended_at" class="termination-detail">结束：{{ formatCampusDateTime(row.ended_at) }}</div>
                <div v-if="row.legacy_status === 'temp_leave'" class="termination-detail">历史预约曾登记暂离。</div>
              </td>
              <td class="usage-cell">
                <UsageRecordSummary :record="row.usage_record" />
                <div v-if="row.legacy_status === 'temp_leave' && row.leave_at" class="termination-detail">暂离时间：{{ formatCampusDateTime(row.leave_at) }}</div>
              </td>
              <td class="actions-cell">
                <span class="row-actions">
                  <SButton v-for="a in actions.actionsOf(row)" :key="a.key" size="sm" :variant="records.actionVariant[a.type]" :disabled="records.loading || !!records.error || actions.busyId !== null" :loading="actions.busyId === row.id" @click="actions.doAction(row, a.key)">{{ a.label }}</SButton>
                  <SButton v-if="actions.showReviewEntry(row)" size="sm" variant="soft" :disabled="records.loading || !!records.error || actions.busyId !== null" @click="actions.openReview(row.id)">评价这次使用</SButton>
                  <SButton size="sm" variant="soft" :disabled="records.loading || !!records.error || actions.busyId !== null" @click="actions.requestOccupationHelp(row)">座位被占求助</SButton>
                </span>
              </td>
            </tr>
          </tbody>
        </table>
        <SEmpty v-if="!records.hasItems && !records.loading && !records.error" description="当前筛选条件下暂无预约记录" />
      </div>
    </div>
    <RecordPageControls :snapshot="records.snapshot" :query="records.snapshotQuery" :fields="records.fields" :disabled="records.loading||actions.busyId!==null" @page="$emit('page', $event)"/>
  </section>
</template>

<style scoped>
.mine-card { min-width: 0; }
.mine-table-wrap { margin-top: 20px; overflow: hidden; }
.mine-table-wrap .table-scroll { overflow-x: hidden; }
.mine-table { width: 100%; table-layout: fixed; }
.mine-table th, .mine-table td { padding: 10px; vertical-align: top; font-size: 13px; }
.mine-table thead th { font-size: 11px; }
.mine-table .num b { display: block; color: var(--text-1); font-weight: 600; font-variant-numeric: tabular-nums; }
.time-line { color: var(--text-3); font-size: 12px; margin-top: 3px; }
.room-cell { min-width: 0; }
.room-name { color: var(--text-1); font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.seat-line { color: var(--text-3); font-size: 12px; margin-top: 3px; }
.status-cell, .usage-cell { min-width: 0; }
.status-cell .termination-detail { max-width: none; }
.actions-cell .row-actions { display: flex; flex-wrap: wrap; gap: 6px; white-space: normal; }
.actions-cell :deep(.s-btn) { font-size: 11px; }
.deadline-line { margin-top: 6px; color: var(--text-3); font-size: var(--fs-caption); white-space: nowrap; }
.deadline-line b { color: var(--text-1); font-variant-numeric: tabular-nums; }
.deadline-line.extended b { color: var(--amber-strong); }
.termination-detail { font-size:var(--fs-caption); max-width:240px; overflow-wrap:anywhere; color:var(--text-3); margin-top:5px; }
</style>
