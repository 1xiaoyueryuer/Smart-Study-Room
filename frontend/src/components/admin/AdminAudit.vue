<script setup>
import {onMounted,onBeforeUnmount} from 'vue'
import {listAuditEvents,getAuditEvent} from '../../api/audit'
import {formatCampusDateTime} from '../../composables/campusDateTime.js'
import { auditObjectText, auditReason } from '../../composables/auditPresentation.js'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SDialog from '../ui/SDialog.vue'
import { useAdminAudit } from '../../composables/useAdminAudit.js'

const {
  fields, actionText, objectText, actorText, validRedaction, validMeta, queryForAudit,
  pager, items, loading, error, filters, snapshot, snapshotQuery,
  selected, detail, detailLoading, detailError, open, closeDetail, presentation, mount, dispose
} = useAdminAudit({ listAuditEvents, getAuditEvent })
onMounted(() => mount())
onBeforeUnmount(() => { dispose() })
defineExpose({ refresh: pager.refresh })
</script>
<template>
  <section class="audit-query">
    <section class="card">
      <h3>管理操作记录</h3>
      <RecordFilters v-model="filters" :config="{ fields, splitDates: true, disabled: loading }" @apply="pager.apply"/>
      <SBanner v-if="error" type="error" :title="error"/>
      <p v-if="loading" role="status">正在读取操作记录…</p>
      <p v-if="snapshot && !items.length && !loading && !error">没有符合条件的操作记录。</p>
      <article v-for="item in items" :key="item.id" class="audit-item">
        <header class="audit-item-head">
          <h4>{{ actionText(item.action) }}</h4>
          <b>{{ formatCampusDateTime(item.occurred_at) }}</b>
        </header>
        <div class="audit-meta">
          <p><span>操作者</span>{{ actorText(item) }}</p>
          <p><span>操作对象</span>{{ auditObjectText(item, objectText) }}</p>
        </div>
        <SButton size="sm" @click="open(item.id)">查看详情</SButton>
        <p v-if="auditReason(item)" class="audit-reason"><b>操作理由</b>{{ auditReason(item) }}</p>
      </article>
      <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="loading" @page="pager.turn"/>
    </section>
    <SDialog :model-value="!!selected" title="操作详情" width="640px" @update:model-value="value => { if (!value) closeDetail() }">
      <p v-if="detailLoading" role="status">正在读取详情…</p>
      <SBanner v-if="detailError" type="error" :title="detailError"><SButton size="sm" @click="open(selected, true)">重新读取</SButton></SBanner>
      <div v-if="detail" class="audit-detail">
        <div class="audit-meta">
          <p><span>操作</span>{{ actionText(detail.action) }}</p>
          <p><span>操作者</span>{{ actorText(detail) }}</p>
          <p><span>操作时间</span>{{ formatCampusDateTime(detail.occurred_at) }}</p>
          <p><span>操作对象</span>{{ auditObjectText(detail, objectText) }}</p>
          <p v-if="presentation.target"><span>{{ presentation.target.label }}</span>{{ presentation.target.time }}</p>
        </div>
        <p v-if="auditReason(detail)" class="audit-reason"><b>操作理由</b>{{ auditReason(detail) }}</p>
        <details v-if="presentation.changes.length" class="audit-changes">
          <summary>查看变更记录</summary>
          <table class="table audit-change-table">
            <thead><tr><th scope="col">项目</th><th scope="col">操作前</th><th scope="col">操作后</th></tr></thead>
            <tbody>
              <tr v-for="change in presentation.changes" :key="change.label">
                <td>{{ change.label }}</td><td>{{ change.before }}</td><td>{{ change.after }}</td>
              </tr>
            </tbody>
          </table>
        </details>
        <p v-if="presentation.limited" class="audit-limited">部分内容已省略或脱敏。</p>
      </div>
    </SDialog>
  </section>
</template>
<style scoped>
.audit-query,
.audit-query .card,
.audit-detail { display: grid; gap: 16px; min-width: 0; overflow-wrap: anywhere; }
.audit-item {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px 18px;
  align-items: start;
  padding: 16px;
  border: 1px solid var(--border-strong);
  border-radius: var(--r-lg);
  background: var(--surface-2);
}

.audit-item-head {
  grid-column: 1 / -1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.audit-item-head h4,
.audit-item-head b { margin: 0; }
.audit-item-head b { color: var(--text-2); font-size: var(--fs-caption); }
.audit-meta { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr)); gap: 10px 18px; }
.audit-meta p { display: grid; gap: 3px; margin: 0; }
.audit-meta span,
.audit-limited { font-size: var(--fs-caption); color: var(--text-3); }
.audit-reason {
  grid-column: 1 / -1;
  display: grid;
  gap: 5px;
  margin: 0;
  padding: 10px 12px;
  background: var(--surface);
  border: 1px solid var(--hairline);
  border-radius: var(--r-md);
  white-space: pre-wrap;
}

.audit-changes > summary { cursor: pointer; font-weight: 600; color: var(--text-1); }
.audit-change-table { margin-top: 10px; }
.audit-detail .audit-limited { margin: 0; }

@media (max-width: 680px) {
  .audit-item { grid-template-columns: 1fr; }
}
</style>
