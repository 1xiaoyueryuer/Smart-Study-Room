<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { getCampusComplaintPhoto, getCampusComplaintThumbnail, listCampusComplaints, listMyComplaints, getComplaint } from '../api/complaint'
import { complaintStatuses, complaintCategory, complaintNumber, isFacilityRepair, parseRepair } from '../composables/complaintForm.js'
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import { useServiceTargetClock } from '../composables/useServiceTargetClock.js'
import ComplaintForm from '../components/ComplaintForm.vue'
import ComplaintCampusCard from '../components/ComplaintCampusCard.vue'
import ComplaintListPanel from '../components/ComplaintListPanel.vue'
import ComplaintDetailPanel from '../components/ComplaintDetailPanel.vue'
import SButton from '../components/ui/SButton.vue'
import SBanner from '../components/ui/SBanner.vue'
import SEmpty from '../components/ui/SEmpty.vue'
import {createRecordPager,recordFields} from '../composables/recordPage.js'
import RecordPageControls from '../components/RecordPageControls.vue'

const route = useRoute()
const pager = createRecordPager(listMyComplaints, { initial: { type: '' } })
const campusPager = createRecordPager(listCampusComplaints, {
  validRow: row => !!row && (row.room_name === null || typeof row.room_name === 'string') &&
    typeof row.public_summary === 'string' && Object.hasOwn(complaintStatuses, row.status) &&
    (row.category == null || typeof row.category === 'string') &&
    (row.public_details == null || typeof row.public_details === 'string') &&
    (row.public_attachment_ids == null || (Array.isArray(row.public_attachment_ids) &&
      row.public_attachment_ids.every(id => typeof id === 'string')))
})
const { items: campusItems, loading: campusLoading, loaded: campusLoaded, error: campusError, snapshot: campusSnapshot } = campusPager
const audience = ref('mine')
const fields = recordFields('complaint')
const {items, loading, loaded, error, filters, snapshot, snapshotQuery} = pager
const formComponent = ref(null)
const formOpen = ref(false)
const category = ref('all')
const selectedId = ref(null)
const detail = ref(null)
const detailLoading = ref(false)
const detailError = ref('')
let detailSequence = 0, alive = true

const targetClock = useServiceTargetClock({records: items, blocked: computed(() => loading.value || !!formComponent.value?.targetReadBlocked), onDue: () => load()})
const load = () => pager.refresh()

const categories = [
  {key: 'all', label: '全部'},
  {key: 'occupation', label: '预约与座位'},
  {key: 'facility', label: '设施报修'},
  {key: 'other', label: '其他服务'}
]

const visibleItems = computed(() => {
  if (category.value === 'all') return items.value
  if (category.value === 'occupation') return items.value.filter(item => item.type === 'occupation')
  if (category.value === 'facility') return items.value.filter(item => item.type === 'service' && isFacilityRepair(item))
  return items.value.filter(item => item.type === 'service' && !isFacilityRepair(item))
})

function categoryOf(item) { return complaintCategory(item.type, item.description, item.service_kind) }
function roomOf(item) { return item.context_snapshot?.room_name || (item.room_id ? `空间#${item.room_id}` : '未关联空间') }
function titleOf(item) {
  const repair = parseRepair(item.description)
  if (repair) return `${repair.faultType || '设施'}故障`
  if (item.service_kind === 'other_service' && item.service_topic) return item.service_topic
  const first = String(item.description || '').split(/\r?\n/).find(line => line.trim() && !line.startsWith('【')) || '求助与投诉'
  return first.length > 24 ? first.slice(0, 24) + '…' : first
}
function timeOf(item) {
  return formatCampusDateTime(item.submitted_at)
}

function selectCategory(key) {
  if (loading.value) return
  category.value = key
  filters.value = {...filters.value, type: key === 'occupation' ? 'occupation' : (key === 'facility' || key === 'other') ? 'service' : ''}
  pager.apply()
}

async function selectItem(item) {
  selectedId.value = item.id
  const ticket = ++detailSequence
  detailLoading.value = true
  detailError.value = ''
  detail.value = null
  try {
    const response = await getComplaint(item.id)
    if (!alive || ticket !== detailSequence) return
    if (response.data?.id !== item.id) throw new Error('详情返回不完整')
    detail.value = response.data
  } catch (failure) {
    if (alive && ticket === detailSequence) detailError.value = failure.message
  } finally {
    if (alive && ticket === detailSequence) detailLoading.value = false
  }
}

function closeDetail() {
  selectedId.value = null
  detail.value = null
  detailError.value = ''
  // 取消在途详情的加载状态：sequence 递增后响应会被丢弃，避免一直停在「正在读取」
  detailLoading.value = false
  detailSequence++
}

function created(id) {
  formOpen.value = false
  audience.value = 'mine'
  return load().then(() => {
    const target = items.value.find(item => item.id === id)
    if (target) selectItem(target)
  })
}

function toggleForm() {
  if (!formOpen.value) audience.value = 'mine'
  formOpen.value = !formOpen.value
}

function showAudience(value) {
  if (audience.value === value) return
  audience.value = value
  if (value === 'campus') void campusPager.refresh()
}

// 选中项跟随当前分类的可见记录：分类下没有记录时清空右侧详情，而不是保留别的分类的记录
watch(visibleItems, (value) => {
  if (!value.length) { closeDetail(); return }
  if (!selectedId.value || !value.some(item => item.id === selectedId.value)) selectItem(value[0])
}, {immediate: true})

watch(() => route.query, (query) => {
  if (query.reservation_id || query.type) {
    audience.value = 'mine'
    formOpen.value = true
  }
}, {immediate: true})

onMounted(load)
onBeforeUnmount(() => { alive = false; detailSequence++; pager.dispose(); campusPager.dispose() })
</script>

<template>
  <div class="page-view complaints-page">
    <header class="view-heading with-action" data-page-title>
      <div class="heading-copy">
        <h1>求助与投诉</h1>
      </div>
      <SButton variant="primary" @click="toggleForm">{{ formOpen ? '收起表单' : '＋ 新建求助' }}</SButton>
    </header>

    <section v-if="formOpen" class="card form-panel">
      <ComplaintForm ref="formComponent" :initial-type="String(route.query.type || 'service')" :initial-reservation-id="route.query.reservation_id || null" @created="created" />
    </section>

    <nav class="complaint-audiences" aria-label="求助可见范围">
      <SButton :variant="audience === 'mine' ? 'primary' : 'secondary'" :aria-pressed="audience === 'mine'" @click="showAudience('mine')">我的求助</SButton>
      <SButton :variant="audience === 'campus' ? 'primary' : 'secondary'" :aria-pressed="audience === 'campus'" @click="showAudience('campus')">校园公开</SButton>
    </nav>

    <section v-if="audience === 'campus'" class="card campus-list" aria-label="校园公开求助">
      <SBanner v-if="campusError" type="error" title="暂时无法加载校园公开求助">
        <SButton size="sm" @click="campusPager.refresh()">重新加载</SButton>
      </SBanner>
      <p v-if="campusLoading" role="status">正在加载校园公开求助…</p>
      <template v-else-if="!campusError">
        <ComplaintCampusCard v-for="(item, index) in campusItems" :key="index" :room-name="item.room_name" :category="item.category"
          :summary="item.public_summary" :details="item.public_details" :status="item.status"
          :photo-ids="item.public_attachment_ids" :load-photo="getCampusComplaintPhoto" :load-thumbnail="getCampusComplaintThumbnail" />
        <SEmpty v-if="campusLoaded && !campusItems.length" :description="campusSnapshot.total ? '这一页暂无公开求助' : '暂无校园公开求助'" />
      </template>
      <RecordPageControls v-if="!campusError && campusSnapshot && (campusSnapshot.page > 1 || campusSnapshot.total > campusSnapshot.page_size)"
        :snapshot="campusSnapshot" :disabled="campusLoading" @page="campusPager.turn" />
    </section>

    <div v-else class="complaint-workbench">
      <ComplaintListPanel
        :categories="categories"
        :category="category"
        :loading="loading"
        :error="error"
        :visible-items="visibleItems"
        :selected-id="selectedId"
        :loaded="loaded"
        :statuses="complaintStatuses"
        :complaint-number="complaintNumber"
        :title-of="titleOf"
        :category-of="categoryOf"
        :room-of="roomOf"
        :time-of="timeOf"
        :snapshot="snapshot"
        :snapshot-query="snapshotQuery"
        :fields="fields"
        @select-category="selectCategory"
        @reload="load"
        @select-item="selectItem"
        @page="pager.turn"
      />

      <ComplaintDetailPanel
        :selected-id="selectedId"
        :detail="detail"
        :empty-list="!visibleItems.length"
        :detail-loading="detailLoading"
        :detail-error="detailError"
        :target-progress="detail && !detailLoading ? targetClock.progress(detail) : null"
        @close="closeDetail"
        @retry="selectItem({id:selectedId})"
      />
    </div>
  </div>
</template>

<style scoped>
.complaints-page { max-width: 1480px; }
.view-heading.with-action { display: flex; align-items: flex-end; justify-content: space-between; gap: 18px; }
.form-panel { margin-bottom: 20px; }
.complaint-audiences { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 14px; }
.campus-list { display: grid; gap: 10px; }
.complaints-page>.card,.complaint-workbench>.card{border:1px solid var(--border-strong);box-shadow:0 3px 14px rgba(50,45,34,.055)}
/* 两栏等高：由较高的一侧撑开行高，另一侧拉伸到同一底线 */
.complaint-workbench { display: grid; grid-template-columns: minmax(300px, 380px) minmax(0, 1fr); gap: 20px; align-items: stretch; }
@media (max-width: 960px) {
  .complaint-workbench { grid-template-columns: 1fr; }
  .view-heading.with-action { align-items: flex-start; flex-direction: column; }
}
</style>
