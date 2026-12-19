<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { getCampusComplaintPhoto, getCampusComplaintThumbnail, listCampusComplaints, listMyComplaints, getComplaint } from '../api/complaint'
import { useServiceTargetClock } from '../composables/useServiceTargetClock.js'
import { complaintStatuses, complaintNumber } from '../composables/complaintForm.js'
import ComplaintForm from '../components/ComplaintForm.vue'
import ComplaintCampusCard from '../components/ComplaintCampusCard.vue'
import ComplaintListPanel from '../components/ComplaintListPanel.vue'
import ComplaintDetailPanel from '../components/ComplaintDetailPanel.vue'
import SButton from '../components/ui/SButton.vue'
import SBanner from '../components/ui/SBanner.vue'
import SEmpty from '../components/ui/SEmpty.vue'
import RecordPageControls from '../components/RecordPageControls.vue'
import { useComplaintsWorkspace } from '../composables/useComplaintsWorkspace.js'

const route = useRoute()
const formComponent = ref(null)
const {
  pager, campusPager, campusItems, campusLoading, campusLoaded, campusError, campusSnapshot,
  audience, fields, items, loading, loaded, error, filters, snapshot, snapshotQuery, formOpen,
  category, selectedId, detail, detailLoading, detailError, categories, visibleItems,
  categoryOf, roomOf, titleOf, timeOf, selectCategory, selectItem, closeDetail, created,
  toggleForm, showAudience, load, targetClock, dispose
} = useComplaintsWorkspace({
  route, formComponent, getComplaint, listMyComplaints, listCampusComplaints, useServiceTargetClock
})
onMounted(load)
onBeforeUnmount(dispose)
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
