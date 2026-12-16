<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { getCreditRoster } from '../../api/creditRoster'
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { rosterCounts, rosterTabRows, validCreditRoster, violationTypeText } from '../../composables/creditRoster.js'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SEmpty from '../ui/SEmpty.vue'
import SInput from '../ui/SInput.vue'

const data = ref(null)
const loading = ref(false)
const error = ref('')
const activeTab = ref('restricted')
const keyword = ref('')
let alive = true
let sequence = 0

const counts = computed(() => rosterCounts(data.value))
const tabs = computed(() => [
  { key: 'restricted', label: '限制名单', count: counts.value.restricted },
  { key: 'warning', label: '预警名单', count: counts.value.warning },
])
const rows = computed(() => rosterTabRows(data.value, activeTab.value, keyword.value))
const emptyDescription = computed(() => {
  const term = keyword.value.trim()
  if (activeTab.value === 'restricted') return term ? '没有符合筛选条件的限制学生' : '当前没有生效中的 BR-15 自动限制'
  return term ? '没有符合筛选条件的预警学生' : '当前没有 90 分预警学生'
})

function roleLabel(role) {
  return role === 'staff' ? '教职工' : role === 'student' ? '学生' : role
}

async function load() {
  if (loading.value || !alive) return
  const ticket = ++sequence
  loading.value = true
  error.value = ''
  try {
    const response = await getCreditRoster()
    if (!alive || ticket !== sequence) return
    if (!validCreditRoster(response.data)) throw new Error('信誉名单数据不完整，请重新读取')
    data.value = response.data
  } catch (failure) {
    if (alive && ticket === sequence) error.value = failure.message || '信誉名单读取失败'
  } finally {
    if (alive && ticket === sequence) loading.value = false
  }
}

onMounted(load)
onBeforeUnmount(() => { alive = false; sequence++ })
defineExpose({ load })
</script>

<template>
  <section class="credit-roster">
    <section class="card">
      <div class="card-title-row">
        <h3>信誉名单</h3>
        <SButton size="sm" :loading="loading" :disabled="loading" @click="load">刷新</SButton>
      </div>
      <p class="muted roster-policy">按 BR-15 规则：满分 100 分，每条有效违规扣 10 分；首条满 15 天恢复；15 天内出现第二条有效违规立即暂停新预约 15 天；90 分为预警。</p>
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
      <p v-if="data" class="muted" role="status">数据时间：{{ formatCampusDateTime(data.server_now) }} · 限制名单仅列出 BR-15 自动限制生效中的学生；预警名单为当前信誉分正好 90 分的学生。</p>
      <p v-if="loading && !data" role="status" class="muted">正在读取信誉名单…</p>
      <div v-else-if="data" class="table-wrap">
        <div class="table-scroll" tabindex="0" aria-label="信誉名单，可左右滑动">
          <table class="table">
            <thead>
              <tr v-if="activeTab === 'restricted'">
                <th>校园编号</th><th>姓名</th><th>角色</th><th>当前信誉分</th><th>有效违规</th><th>限制截止</th><th>最近有效违规</th>
              </tr>
              <tr v-else>
                <th>校园编号</th><th>姓名</th><th>角色</th><th>当前信誉分</th><th>有效违规</th><th>分数恢复时间</th><th>最近有效违规</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="entry in rows" :key="entry.user.id">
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
.roster-policy { margin: 0 0 12px; }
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
