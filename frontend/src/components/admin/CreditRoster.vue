<script setup>
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { getCreditRoster } from '../../api/creditRoster'
import { campusDateTimeMillis, formatCampusDateTime } from '../../composables/campusDateTime.js'
import { rosterCounts, rosterTabRows, validCreditRoster, violationTypeText } from '../../composables/creditRoster.js'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SEmpty from '../ui/SEmpty.vue'
import SInput from '../ui/SInput.vue'
import SortableTableHeader from './SortableTableHeader.vue'
import { useCreditRoster } from '../../composables/useCreditRoster.js'
import { useTableSort } from '../../composables/useTableSort.js'

const {
  data,loading,error,activeTab,keyword,counts,tabs,rows,emptyDescription,roleLabel,load,dispose
}=useCreditRoster({getCreditRoster,rosterCounts,rosterTabRows,validCreditRoster})
const creditColumns = computed(() => [
  { key: 'campus_id', label: '校园编号', value: entry => entry.user.campus_id || entry.user.username },
  { key: 'real_name', label: '姓名', value: entry => entry.user.real_name || entry.user.username },
  { key: 'role', label: '角色', value: entry => roleLabel(entry.user.role) },
  { key: 'score', label: '当前信誉分' },
  { key: 'violation_count', label: '有效违规' },
  activeTab.value === 'restricted'
    ? { key: 'deadline', label: '限制截止', value: entry => campusDateTimeMillis(entry.restriction?.ends_at) }
    : { key: 'deadline', label: '分数恢复时间', value: entry => campusDateTimeMillis(entry.reset_at) },
  { key: 'latest_violation', label: '最近有效违规', sortBy: '违规发生时间', value: entry => campusDateTimeMillis(entry.latest_violation?.occurred_at) }
])
const { sort, sortedItems: sortedRows, changeSort } = useTableSort(rows, creditColumns)
onMounted(load)
onBeforeUnmount(() => { dispose() })
defineExpose({ load })
</script>

<template>
  <section class="credit-roster">
    <section class="card">
      <div class="card-title-row">
        <h3>信誉名单</h3>
        <SButton size="sm" :loading="loading" :disabled="loading" @click="load">刷新</SButton>
      </div>
      <SBanner v-if="error" type="error" :title="error">
        <span v-if="data">以下为上次成功读取的名单，本次结果尚未更新。</span>
      </SBanner>
      <div class="roster-toolbar">
        <div class="roster-tabs" role="tablist" aria-label="信誉名单分类">
          <button v-for="tab in tabs" :key="tab.key" type="button" role="tab" :aria-selected="activeTab === tab.key"
            :class="{ active: activeTab === tab.key }" :disabled="loading && !data" @click="activeTab = tab.key">
            {{ tab.label }}<span class="roster-count">{{ tab.count }}</span>
          </button>
        </div>
        <SInput v-model="keyword" class="roster-search" placeholder="按学号/工号或姓名筛选" aria-label="筛选信誉名单" :disabled="!data" />
      </div>
      <p v-if="loading && !data" role="status" class="muted">正在读取信誉名单…</p>
      <div v-else-if="data" class="table-wrap">
        <div class="table-scroll" tabindex="0" aria-label="信誉名单，可左右滑动">
          <table class="table">
            <thead>
              <tr>
                <SortableTableHeader v-for="column in creditColumns" :key="column.key" :column="column" :sort="sort" @sort="changeSort" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in sortedRows" :key="entry.user.id">
                <td class="cell-strong">{{ entry.user.campus_id || entry.user.username }}</td>
                <td>{{ entry.user.real_name || entry.user.username }}</td>
                <td>{{ roleLabel(entry.user.role) }}</td>
                <td class="num"><strong>{{ entry.score }}</strong></td>
                <td class="num">{{ entry.violation_count }}</td>
                <td v-if="activeTab === 'restricted'">{{ formatCampusDateTime(entry.restriction.ends_at) }}</td>
                <td v-else>{{ formatCampusDateTime(entry.reset_at) }}</td>
                <td>
                  <template v-if="entry.latest_violation">
                    {{ violationTypeText(entry.latest_violation.type) }}<br />
                    <span class="cell-dim">{{ formatCampusDateTime(entry.latest_violation.occurred_at) }}</span>
                  </template>
                  <template v-else>—</template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <SEmpty v-if="!rows.length" :description="emptyDescription" />
      </div>
      <p v-else-if="!loading && !error" role="status" class="muted">尚未读取信誉名单。</p>
    </section>
  </section>
</template>

<style scoped>
.credit-roster .card-title-row { margin-bottom: 8px; }
.roster-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; margin-bottom: 10px; }
.roster-tabs { display: flex; gap: 4px; padding: 3px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 10px; }
.roster-tabs button { border: 0; background: transparent; color: var(--text-3); border-radius: 7px; padding: 7px 14px; font: inherit; font-size: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 6px; }
.roster-tabs button.active { background: var(--surface); color: var(--text-1); box-shadow: var(--shadow-1); }
.roster-tabs button:disabled { opacity: .5; cursor: default; }
.roster-count { padding: 1px 7px; border-radius: 999px; background: var(--primary-faint); color: var(--primary-active); font-size: 11px; font-variant-numeric: tabular-nums; }
.roster-search { max-width: 240px; }
@media (max-width: 640px) {
  .roster-toolbar { align-items: stretch; }
  .roster-search { max-width: none; }
  .roster-tabs { width: 100%; }
  .roster-tabs button { flex: 1; justify-content: center; }
}
</style>
