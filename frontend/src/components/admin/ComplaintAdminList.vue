<script setup>
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SortableTableHeader from './SortableTableHeader.vue'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import ServiceTargetSummary from '../ServiceTargetSummary.vue'
import { complaintNumber, complaintDisplayType, complaintStatuses } from '../../composables/complaintForm.js'
import { formatCampusDateTime } from '../../composables/campusDateTime.js'

defineProps({
  query: { type: Object, required: true },
  status: { type: Object, required: true },
  records: { type: Object, required: true },
  sorting: { type: Object, required: true }
})
defineEmits(['update:filters', 'apply', 'refresh', 'load-options', 'page', 'open-detail', 'set-level', 'sort'])
</script>

<template>
  <section class="card">
    <div class="card-title-row">
      <h3>投诉与报修</h3>
      <SButton size="sm" :loading="status.listLoading" :disabled="status.busy" @click="$emit('refresh')">刷新工单</SButton>
    </div>
    <div v-if="query.repairScope" class="level-tabs" role="tablist" aria-label="报修级别">
      <button v-for="level in [null,1,2,3,4,5]" :key="String(level)" type="button" :class="{active:query.filters.priority===level}" :aria-selected="query.filters.priority===level" @click="$emit('set-level', level)">{{ level ? level+'级' : '全部' }}</button>
    </div>
    <RecordFilters :model-value="query.filters" :config="{ fields: query.fields, splitDates: true, disabled: status.busy||status.listLoading }" @update:model-value="$emit('update:filters', $event)" @apply="$emit('apply')" />
    <SBanner v-if="query.optionsError" type="warning" title="自习室和校园账号选项加载失败">
      <SButton size="sm" @click="$emit('load-options')">重试加载选项</SButton>
    </SBanner>
    <p v-if="status.listLoading" role="status">正在读取管理列表…</p>
    <SBanner v-if="status.listError" type="error" :title="status.listError" />
    <p v-if="!query.loaded&&!status.listLoading&&!status.listError">尚未读取管理列表。</p>
    <p v-if="query.loaded&&!status.listLoading&&!status.listError&&!records.items.length">当前条件暂无记录</p>
    <p v-if="query.loaded&&status.listError">下列保留上次成功读取的列表快照，不代表本次筛选或当前状态，请重试核对。</p>
    <div v-if="query.loaded&&!status.listLoading" class="table-wrap">
      <div class="table-scroll" tabindex="0" aria-label="管理投诉列表，可横向滚动">
        <table class="table management-table">
          <thead>
            <tr>
              <SortableTableHeader v-for="column in sorting.columns" :key="column.key" :column="column" :sort="sorting.sort" :disabled="status.busy || status.listLoading" @sort="$emit('sort', $event)" />
              <th scope="col">详情</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="item in records.items" :key="item.id">
              <td>{{ complaintNumber(item.id) }}</td>
              <td>{{ complaintDisplayType(item) }}</td>
              <td>{{ item.service_kind==='facility_repair'&&item.initial_priority?item.initial_priority+'级':'—' }}</td>
              <td>{{ complaintStatuses[item.status] || item.status }}</td>
              <td>{{ formatCampusDateTime(item.submitted_at) }}</td>
              <td>{{ item.reporter?.real_name || item.reporter?.username || '未提供' }}<div class="cell-dim">{{ item.reporter?.campus_id || item.reporter?.username || '' }}</div></td>
              <td><ServiceTargetSummary :record="item" :progress="records.progress(item)" compact /></td>
              <td><SButton size="sm" :disabled="status.busy" @click="$emit('open-detail', item.id)">打开详情</SButton></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <RecordPageControls :snapshot="records.snapshot" :query="records.snapshotQuery" :fields="query.fields" :disabled="status.busy||status.listLoading" @page="$emit('page', $event)" />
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
.management-table { min-width: 920px; }
.management-table th, .management-table td { padding-left: 12px; padding-right: 12px; }
.management-table th:nth-child(1) { width: 10%; }
.management-table th:nth-child(2) { width: 13%; }
.management-table th:nth-child(3) { width: 8%; }
.management-table th:nth-child(4) { width: 9%; }
.management-table th:nth-child(5) { width: 14%; }
.management-table th:nth-child(6) { width: 14%; }
.management-table th:nth-child(7) { width: 20%; }
.management-table th:nth-child(8) { width: 12%; }
.management-table :is(th, td):last-child { position: sticky; right: 0; z-index: 2; background: var(--surface); box-shadow: -1px 0 var(--border); }
.management-table th:last-child { background: var(--surface-2); }
</style>
