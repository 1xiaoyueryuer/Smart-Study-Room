<script setup>
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import ServiceTargetSummary from '../ServiceTargetSummary.vue'
import { complaintNumber, complaintDisplayType, complaintStatuses } from '../../composables/complaintForm.js'
import { formatCampusDateTime } from '../../composables/campusDateTime.js'

defineProps({
  repairScope: Boolean,
  filters: { type: Object, required: true },
  fields: { type: Array, default: () => [] },
  busy: Boolean,
  listLoading: Boolean,
  optionsError: { type: String, default: '' },
  appliedSummary: { type: String, default: '' },
  listError: { type: String, default: '' },
  loaded: Boolean,
  items: { type: Array, default: () => [] },
  snapshot: { type: Object, default: null },
  snapshotQuery: { type: Object, default: null },
  progress: { type: Function, required: true }
})
defineEmits(['update:filters', 'apply', 'refresh', 'load-options', 'page', 'open-detail', 'set-level'])
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>投诉与报修</h3>
      <SButton size="sm" :loading="listLoading" :disabled="busy" @click="$emit('refresh')">刷新工单</SButton>
    </div>
    <div v-if="repairScope" class="level-tabs" role="tablist" aria-label="报修级别">
      <button v-for="level in [null,1,2,3,4,5]" :key="String(level)" type="button" :class="{active:filters.priority===level}" :aria-selected="filters.priority===level" @click="$emit('set-level', level)">{{ level ? level+'级' : '全部' }}</button>
    </div>
    <RecordFilters :model-value="filters" :fields="fields" split-dates :disabled="busy||listLoading" @update:model-value="$emit('update:filters', $event)" @apply="$emit('apply')" />
    <SBanner v-if="optionsError" type="warning" title="自习室和校园账号选项加载失败">
      <SButton size="sm" @click="$emit('load-options')">重试加载选项</SButton>
    </SBanner>
    <p v-if="appliedSummary" class="muted">{{ appliedSummary }}</p>
    <p v-if="listLoading" role="status">正在读取管理列表…</p>
    <SBanner v-if="listError" type="error" :title="listError" />
    <p v-if="!loaded&&!listLoading&&!listError">尚未读取管理列表。</p>
    <p v-if="loaded&&!listLoading&&!listError&&!items.length">当前条件暂无记录</p>
    <p v-if="loaded&&listError">下列保留上次成功读取的列表快照，不代表本次筛选或当前状态，请重试核对。</p>
    <div v-if="loaded&&!listLoading" class="table-wrap">
      <div class="table-scroll" tabindex="0" aria-label="管理投诉列表，可横向滚动">
        <table class="table management-table">
          <thead>
            <tr><th>工单编号</th><th>类型</th><th>状态</th><th>提交时间</th><th>申请人</th><th>服务目标</th><th>详情</th></tr>
          </thead>
          <tbody>
            <tr v-for="item in items" :key="item.id">
              <td>{{ complaintNumber(item.id) }}</td>
              <td>{{ complaintDisplayType(item) }}<template v-if="item.service_kind==='facility_repair' && item.initial_priority"> · {{ item.initial_priority }}级</template></td>
              <td>{{ complaintStatuses[item.status] || item.status }}</td>
              <td>{{ formatCampusDateTime(item.submitted_at) }}</td>
              <td>{{ item.reporter?.real_name || item.reporter?.username || '未提供' }}<div class="cell-dim">{{ item.reporter?.campus_id || item.reporter?.username || '' }}</div></td>
              <td><ServiceTargetSummary :record="item" :progress="progress(item)" compact /></td>
              <td><SButton size="sm" :disabled="busy" @click="$emit('open-detail', item.id)">打开详情</SButton></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="busy||listLoading" @page="$emit('page', $event)" />
  </section>
</template>

<style scoped>
.card { display: grid; gap: 16px; }
.card > h3 { margin: 0; }
.card > .card-title-row { margin: 0; }
.level-tabs { display: flex; gap: 10px; flex-wrap: wrap; }
.level-tabs button { all: unset; padding: 7px 16px; border: 1px solid var(--border); border-radius: 999px; font-size: var(--fs-body-sm); color: var(--text-2); cursor: pointer; }
.level-tabs button:hover { border-color: var(--border-strong); }
.level-tabs button.active { border-color: var(--primary); background: var(--primary-faint); color: var(--primary-active); font-weight: 600; }
.management-table { min-width: 1040px; }
.management-table th, .management-table td { padding-left: 12px; padding-right: 12px; }
.management-table th:nth-child(1) { width: 11%; }
.management-table th:nth-child(2) { width: 12%; }
.management-table th:nth-child(3) { width: 8%; }
.management-table th:nth-child(4) { width: 14%; }
.management-table th:nth-child(5) { width: 13%; }
.management-table th:nth-child(6) { width: 29%; }
.management-table th:nth-child(7) { width: 13%; }
</style>
