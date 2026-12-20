<script setup>
import {onMounted,onBeforeUnmount} from 'vue'
import {listAuditEvents,getAuditEvent} from '../../api/audit'
import {formatCampusDateTime} from '../../composables/campusDateTime.js'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SDialog from '../ui/SDialog.vue'
import { useAdminAudit } from '../../composables/useAdminAudit.js'

const {
  fields, actionText, objectText, actorText, validRedaction, validMeta, queryForAudit,
  pager, items, loading, error, filters, snapshot, snapshotQuery,
  selected, detail, detailLoading, detailError, open, closeDetail, pretty, mount, dispose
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
          <p><span>操作对象</span>{{ objectText(item.object_type) }} · {{ item.object_id }}</p>
        </div>
        <SButton size="sm" @click="open(item.id)">查看详情</SButton>
        <p v-if="item.reason" class="audit-reason"><b>操作理由</b>{{ item.reason }}</p>
      </article>
      <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="loading" @page="pager.turn"/>
    </section>
    <SDialog :model-value="!!selected" title="操作详情" width="900px" @update:model-value="value => { if (!value) closeDetail() }">
      <p v-if="detailLoading" role="status">正在读取详情…</p>
      <SBanner v-if="detailError" type="error" :title="detailError"/>
      <div v-if="detail" class="audit-detail">
        <div class="audit-meta">
          <p><span>操作</span>{{ actionText(detail.action) }}</p>
          <p><span>操作者</span>{{ actorText(detail) }}</p>
          <p><span>操作时间</span>{{ formatCampusDateTime(detail.occurred_at) }}</p>
          <p><span>操作对象</span>{{ objectText(detail.object_type) }} · {{ detail.object_id }}</p>
        </div>
        <p v-if="detail.reason" class="audit-reason"><b>操作理由</b>{{ detail.reason }}</p>
        <details class="audit-redaction">
          <summary>查看变更记录</summary>
          <div class="audit-values-grid">
            <section><h4>操作前</h4><pre class="audit-values">{{ pretty(detail.before_values) }}</pre></section>
            <section><h4>操作后</h4><pre class="audit-values">{{ pretty(detail.after_values) }}</pre></section>
          </div>
          <p>记录编号 {{ detail.id }} · 操作 {{ detail.action }} · 对象 {{ detail.object_type }}</p>
          <p>省略字段{{ detail.redaction.omitted_fields }} · 截断值{{ detail.redaction.truncated_values }} · 脱敏值{{ detail.redaction.redacted_values }} · 省略数组项{{ detail.redaction.omitted_items }}</p>
          <p>{{ detail.redaction.notice }}</p>
        </details>
      </div>
    </SDialog>
  </section>
</template>
<style scoped>.audit-query,.audit-query .card,.audit-detail{display:grid;gap:16px;min-width:0;overflow-wrap:anywhere}.audit-item{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:12px 18px;align-items:start;padding:16px;border:1px solid var(--border-strong);border-radius:var(--r-lg);background:var(--surface-2)}.audit-item-head{grid-column:1/-1;display:flex;align-items:baseline;justify-content:space-between;gap:14px;flex-wrap:wrap}.audit-item-head h4,.audit-item-head b{margin:0}.audit-item-head b{color:var(--text-2);font-size:var(--fs-caption)}.audit-meta{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:8px 18px;min-width:0}.audit-meta p{display:grid;gap:3px;margin:0;overflow-wrap:anywhere}.audit-meta span{font-size:var(--fs-caption);color:var(--text-3)}.audit-reason{grid-column:1/-1;display:grid;gap:5px;margin:0;padding:10px 12px;background:var(--surface);border-radius:var(--r-md);white-space:pre-wrap;overflow-wrap:anywhere}.audit-redaction{grid-column:1/-1;color:var(--text-3);font-size:var(--fs-caption)}.audit-redaction summary{cursor:pointer}.audit-redaction p{margin:8px 0 0;overflow-wrap:anywhere}.audit-values-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.audit-values-grid section{min-width:0}.audit-values{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;max-width:100%;font-size:var(--fs-caption);padding:12px;background:var(--surface-2);border-radius:var(--r-md)}@media(max-width:680px){.audit-item{grid-template-columns:1fr}.audit-item-head,.audit-reason,.audit-redaction{grid-column:auto}.audit-values-grid{grid-template-columns:1fr}}</style>
