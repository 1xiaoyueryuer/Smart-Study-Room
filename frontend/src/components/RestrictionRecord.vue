<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import { restrictionStatuses } from '../composables/restrictionForm.js'
defineProps({
  record: { type: Object, required: true },
  collapseDetails: Boolean,
  summaryOnly: Boolean
})
const violationTypeLabels={abandon:'开始后主动放弃',no_show:'超时未签到',occupation_refusal:'核实拒不配合占座'}
const restrictionSources = {
  automatic: '因累计违规暂停预约',
  legacy: '历史限制',
  manual: '管理员设置'
}
function durationText(hours) {
  return Number.isFinite(hours) && hours > 0
    ? (hours % 24 === 0 ? `${hours / 24} 天` : `${hours} 小时`)
    : '—'
}
function completeEvaluation(value) {
  if (!value) return false
  const { threshold, duration_hours, source_violations: sources } = value
  const validPolicy = value.policy_version === 'credit_round_v1'
    ? threshold === 2 && duration_hours === 360
    : threshold === 3 && duration_hours === 168
  const validTime = time => typeof time === 'string' && time.length > 0
  return validPolicy &&
    value.window_start_inclusive === true && value.window_end_inclusive === true &&
    [value.evaluated_at, value.window_start, value.window_end].every(validTime) &&
    Array.isArray(sources) && sources.length === threshold &&
    new Set(sources.map(item => item?.id)).size === threshold &&
    sources.every(item => item && Number.isSafeInteger(item.id) && item.id > 0 &&
      ['active', 'revoked'].includes(item.status) && validTime(item.occurred_at) && validTime(item.registered_at))
}
</script>
<template>
  <article class="restriction-record">
    <header class="record-heading">
      <div class="record-title">
        <h4>预约限制 #{{ record.id }}</h4>
        <span class="record-status" :class="{ 'record-status--active': record.status === 'active' }">
          {{ restrictionStatuses[record.status] || record.status }}
        </span>
      </div>
      <p v-if="restrictionSources[record.source]" class="record-source">{{ restrictionSources[record.source] }}</p>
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
        <tr class="record-reason">
          <th>限制原因</th>
          <td class="public-reason">{{ record.legacy_remaining_only ? '原限制原因未记录' : record.reason }}</td>
        </tr>
        <tr>
          <th>{{ record.legacy_remaining_only ? '历史记录开始时间' : '生效时间' }}</th>
          <td>{{ formatCampusDateTime(record.starts_at) }}</td>
        </tr>
        <tr>
          <th>截止时间</th>
          <td>{{ formatCampusDateTime(record.ends_at) }}</td>
        </tr>
        <tr v-if="record.legacy_remaining_only">
          <td colspan="2" class="record-note">原生效时间未记录，以上为后来补录的限制期限。</td>
        </tr>
      </tbody>
    </table>
    <component v-if="!summaryOnly" :is="collapseDetails ? 'details' : 'div'" class="record-details">
      <summary v-if="collapseDetails">限制详情</summary>
      <div class="record-detail-content">
        <table class="record-table detail-table">
          <tbody>
            <tr>
              <th>记录时间</th>
              <td>{{ formatCampusDateTime(record.created_at) }}<span v-if="record.creator_display_name"> · {{ record.creator_display_name }}</span></td>
            </tr>
            <tr v-if="record.effects_applied_at">
              <th>预约调整时间</th>
              <td>{{ formatCampusDateTime(record.effects_applied_at) }}</td>
            </tr>
            <template v-if="record.released_at">
              <tr>
                <th>解除时间</th>
                <td>{{ formatCampusDateTime(record.released_at) }}<span v-if="record.releaser_display_name"> · {{ record.releaser_display_name }}</span></td>
              </tr>
              <tr v-if="record.release_reason">
                <th>解除原因</th>
                <td class="public-reason">{{ record.release_reason }}</td>
              </tr>
              <tr>
                <td colspan="2" class="record-note">如需使用已取消的座位，请重新预约。</td>
              </tr>
            </template>
            <tr v-if="record.notified_at">
              <th>通知时间</th>
              <td>{{ formatCampusDateTime(record.notified_at) }}</td>
            </tr>
            <tr v-if="record.release_notified_at">
              <th>解除通知</th>
              <td>{{ formatCampusDateTime(record.release_notified_at) }}</td>
            </tr>
          </tbody>
        </table>
        <section v-if="record.source==='automatic'" class="automatic-evaluation">
          <h5>触发限制的违规记录</h5>
          <template v-if="record.automatic_evaluation">
            <table class="record-table detail-table">
              <tbody>
                <tr>
                  <th>累计情况</th>
                  <td>累计 {{ record.automatic_evaluation.threshold }} 次有效违规，暂停预约 {{ durationText(record.automatic_evaluation.duration_hours) }}。</td>
                </tr>
                <tr>
                  <th>决定时间</th>
                  <td>{{ formatCampusDateTime(record.automatic_evaluation.evaluated_at) }}</td>
                </tr>
                <tr>
                  <th>统计时间</th>
                  <td>{{ formatCampusDateTime(record.automatic_evaluation.window_start) }} 至 {{ formatCampusDateTime(record.automatic_evaluation.window_end) }}</td>
                </tr>
              </tbody>
            </table>
          </template>
          <p v-if="!completeEvaluation(record.automatic_evaluation)" role="alert" class="record-note">暂时无法显示完整的违规记录。</p>
          <div v-if="Array.isArray(record.automatic_evaluation?.source_violations)" class="violation-table-wrap">
            <table class="violation-table">
              <thead>
                <tr><th>违规记录</th><th>发生时间</th><th>登记时间</th><th>说明</th></tr>
              </thead>
              <tbody>
                <template v-for="(item, index) in record.automatic_evaluation.source_violations" :key="item?.id || 'missing-' + index">
                  <tr v-if="item">
                    <td><strong>违规 #{{ item.id }} · {{ violationTypeLabels[item.type] || '其他违规' }} · {{ item.status==='revoked'?'已撤销':item.status==='active'?'有效':item.status }}</strong></td>
                    <td>{{ formatCampusDateTime(item.occurred_at) }}</td>
                    <td>{{ formatCampusDateTime(item.registered_at) }}<span v-if="item.source==='manual'"> · 管理员登记</span><span v-else-if="item.source==='automatic'"> · 系统登记</span></td>
                    <td>
                      <span class="public-reason">{{ item.reason }}</span>
                      <span v-if="item.source!=='manual' && item.reservation_id" class="record-reservation">关联预约 #{{ item.reservation_id }}</span>
                    </td>
                  </tr>
                  <tr v-else>
                    <td colspan="4">这条违规记录暂时无法显示。</td>
                  </tr>
                </template>
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </component>
  </article>
</template>
<style scoped>
.restriction-record {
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
.restriction-record :is(h4, h5, p, table) { margin: 0; }
.record-status {
  padding: 2px 8px;
  border-radius: var(--r-full);
  background: var(--surface-3);
  color: var(--text-2);
  font-size: var(--fs-caption);
  font-weight: 600;
}
.record-status--active {
  background: var(--amber-weak);
  color: var(--amber-strong);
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
.record-note {
  color: var(--text-2);
  font-size: var(--fs-caption);
  line-height: 1.6;
}
.record-details { border-top: 1px solid var(--border); }
.record-details > summary {
  width: fit-content;
  padding-top: 8px;
  color: var(--primary);
  font-weight: 600;
  cursor: pointer;
}
.record-detail-content {
  display: grid;
  gap: 12px;
  padding-top: 10px;
  color: var(--text-2);
}
.automatic-evaluation {
  display: grid;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid var(--border);
}
.automatic-evaluation h5 {
  color: var(--text-1);
  font-size: 14px;
}
.violation-table-wrap {
  overflow-x: auto;
  border: 1px solid var(--border);
  border-radius: var(--r-sm);
  background: var(--surface);
}
.violation-table {
  width: 100%;
  min-width: 640px;
  border-collapse: collapse;
  font-size: var(--fs-caption);
}
.violation-table th {
  padding: 8px 10px;
  background: var(--surface-3);
  color: var(--text-2);
  font-weight: 600;
  text-align: left;
  white-space: nowrap;
}
.violation-table td {
  padding: 8px 10px;
  border-top: 1px solid var(--border);
  vertical-align: top;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.violation-table td:first-child { min-width: 190px; }
.record-reservation {
  display: block;
  margin-top: 2px;
  color: var(--text-3);
}
@media (max-width: 560px) {
  .record-table th { width: 88px; padding-right: 8px; white-space: normal; }
  .restriction-record { padding: 12px; }
}
</style>
