<script setup>
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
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
    <p v-if="query.appliedSummary" class="muted">{{ query.appliedSummary }}</p>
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
              <th v-for="column in sorting.columns" :key="column.key" :aria-sort="sorting.sort.key===column.key?(sorting.sort.direction==='asc'?'ascending':'descending'):'none'">
                <button type="button" class="sort-button" :disabled="status.busy||status.listLoading" :aria-label="sorting.buttonLabel(column)" @click="$emit('sort', column.key)">{{ column.label }} <span aria-hidden="true">{{ sorting.indicator(column.key) }}</span></button>
              </th>
              <th>详情</th>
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
.management-table { min-width: 1120px; }
.management-table th, .management-table td { padding-left: 12px; padding-right: 12px; }
.management-table th:nth-child(1) { width: 10%; }
.management-table th:nth-child(2) { width: 14%; }
.management-table th:nth-child(3) { width: 8%; }
.management-table th:nth-child(4) { width: 9%; }
.management-table th:nth-child(5) { width: 14%; }
.management-table th:nth-child(6) { width: 13%; }
.management-table th:nth-child(7) { width: 25%; }
.management-table th:nth-child(8) { width: 7%; }
.sort-button { padding: 0; border: 0; background: transparent; color: inherit; font: inherit; font-weight: inherit; white-space: nowrap; cursor: pointer; }
.sort-button:hover { color: var(--primary-active); }
.sort-button:focus-visible { outline: 2px solid var(--primary); outline-offset: 3px; border-radius: 2px; }
.sort-button:disabled { cursor: wait; opacity: .7; }
.sort-button span { margin-left: 3px; color: var(--text-3); font-size: .9em; }
</style>
