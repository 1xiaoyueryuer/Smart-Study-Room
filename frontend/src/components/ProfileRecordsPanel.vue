<script setup>
import { computed, ref } from 'vue'
import { usePagination } from '../composables/usePagination'
import SPagination from './ui/SPagination.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SEmpty from './ui/SEmpty.vue'
import RestrictionsPanel from './RestrictionsPanel.vue'
import ViolationsPanel from './ViolationsPanel.vue'
import AppealsPanel from './AppealsPanel.vue'
import RemindersPanel from './RemindersPanel.vue'
import { formatCampusDateTime } from '../composables/campusDateTime.js'

const props = defineProps({
  tabState: { type: Object, required: true },
  credit: { type: Object, required: true }
})
defineEmits(['select-tab', 'refresh-credit'])

const restrictionsPanel = ref(null)
const creditItems = computed(() => props.credit.logs)
const { page, pages, pageItems } = usePagination(creditItems, null)
function refresh() {
  return restrictionsPanel.value?.refresh()
}
defineExpose({ refresh })
</script>

<template>
  <div class="split-right profile-records">
    <nav class="profile-tabs" role="tablist" aria-label="本人记录">
      <button v-for="tab in tabState.tabs" :key="tab.key" type="button" role="tab" :aria-selected="tabState.activeTab===tab.key" :class="{active:tabState.activeTab===tab.key}" :title="tab.title" @click="$emit('select-tab', tab.key)">{{tab.label}}</button>
    </nav>
    <RestrictionsPanel v-if="tabState.mountedTabs.has('restrictions')" v-show="tabState.activeTab==='restrictions'" ref="restrictionsPanel" />
    <ViolationsPanel v-if="tabState.mountedTabs.has('violations')" v-show="tabState.activeTab==='violations'" />
    <AppealsPanel v-if="tabState.mountedTabs.has('appeals')" v-show="tabState.activeTab==='appeals'" />
    <RemindersPanel v-if="tabState.mountedTabs.has('reminders')" v-show="tabState.activeTab==='reminders'" />
    <section v-if="tabState.mountedTabs.has('credit')" v-show="tabState.activeTab==='credit'" class="card">
      <div class="card-title-row">
        <h3>信誉分变动记录</h3>
        <SButton v-if="!credit.error" size="sm" :loading="credit.loading" @click="$emit('refresh-credit')">刷新</SButton>
      </div>
      <p v-if="credit.loading" role="status">正在加载信誉分记录…</p>
      <SBanner v-else-if="credit.error" type="error" title="暂时无法加载信誉分记录">
        <SButton size="sm" @click="$emit('refresh-credit')">重新加载</SButton>
      </SBanner>
      <div v-if="credit.logs.length" v-list-motion="pageItems.map(row => row.recordKey).join()" class="table-wrap">
        <div class="table-scroll" tabindex="0" aria-label="信誉分变动记录，可左右滑动">
          <table class="table credit-table">
            <thead>
              <tr>
                <th style="width:180px">时间</th>
                <th style="width:100px">变动</th>
                <th style="width:110px">变动后分数</th>
                <th style="min-width:220px">事由</th>
                <th style="width:110px">关联记录</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in pageItems" :key="row.recordKey">
                <td class="num">{{ formatCampusDateTime(row.created_at) }}</td>
                <td>
                  <span :class="{ up: row.delta > 0, down: row.delta < 0 }">
                    {{ row.delta > 0 ? '+' + row.delta : row.delta }}
                  </span>
                </td>
                <td class="num">{{ row.score_after ?? '—' }}</td>
                <td><span v-if="row.historical" class="muted">历史 · </span>{{ row.reason }}</td>
                <td class="num">{{ row.violation_id ? '违规 #' + row.violation_id : row.reservation_id ? '预约 #' + row.reservation_id : '—' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
      <SEmpty v-else-if="!credit.loading && !credit.error && credit.overview" description="尚无信誉分变动记录" />
      <SPagination v-model="page" :pages="pages" :total="credit.logs.length" />
    </section>
  </div>
</template>

<style scoped>
.profile-records { display: flex; flex-direction: column; gap: 16px; }
.profile-tabs { display: flex; flex-wrap: wrap; gap: 6px; padding: 6px; background: var(--surface); border: 1px solid var(--border); border-radius: var(--r-lg); }
.profile-tabs button {
  all: unset;
  flex: 1 1 0;
  box-sizing: border-box;
  text-align: center;
  padding: 9px 12px;
  border-radius: var(--r-md);
  color: var(--text-2);
  font-size: 13px;
  cursor: pointer;
  white-space: nowrap;
}
.profile-tabs button:hover { background: var(--surface-2); color: var(--text-1); }
.profile-tabs button.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }

.credit-table { min-width: 640px; }

.up   { color: var(--green-strong); font-weight: 700; font-variant-numeric: tabular-nums; }
.down { color: var(--red-strong); font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
