<script setup>
import PageHelp from '../components/PageHelp.vue'
import {createRecordPager,recordFields} from '../composables/recordPage.js'
import { useMyReservationsActions } from '../composables/useMyReservationsActions.js'

import { ref, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import {hasCompletedReviewUsage as showReviewEntry, reviewReservationParam} from '../composables/reviewManagement.js'
import {checkinDeadlineOf} from '../composables/checkinDeadline.js'
import { message, confirmDialog } from '../components/ui/feedback'
import {
  listMyReservations, cancelReservation, abandonReservation,
  checkoutReservation, getReservation
} from '../api/reservation'
import SButton from '../components/ui/SButton.vue'
import STag from '../components/ui/STag.vue'
import ReviewEditor from '../components/ReviewEditor.vue'
import ReservationRecordsTable from '../components/ReservationRecordsTable.vue'
import ReservationLinkedCard from '../components/ReservationLinkedCard.vue'
import { useMyReservationsView } from '../composables/useMyReservationsView.js'

const router = useRouter()
const route=useRoute()
const reviewEditor=ref(null)
const {
  pager,fields,list,loading,error,filters,snapshot,snapshotQuery,
  statusMeta,sourceMeta,terminationLabels,deadlineOf,pendingRows,
  linkedReservation,linkedLoading,linkedError,readLinkedReservation,closeLinkedReservation,
  actionError,busyId,actionResultId,actionResult,actionsOf,refreshAll,readActionResult,requestOccupationHelp,doAction,
  setFilters,openReview,actionVariant,filtered,pageItems,dispose
}=useMyReservationsView({
  router,route,reviewReservationParam,checkinDeadlineOf,
  listMyReservations,getReservation,cancelReservation,abandonReservation,checkoutReservation,
  message,confirmDialog,useMyReservationsActions,createRecordPager,recordFields,
  getReviewEditor:()=>reviewEditor.value
})
watch(()=>route.query.reservation_id,readLinkedReservation)
onBeforeUnmount(()=>{dispose()})
onMounted(async()=>{await refreshAll();const target=reviewReservationParam(route.query.review_reservation_id);if(target!==null)await reviewEditor.value?.open(target)})
</script>

<template>
  <div v-reveal class="page-view">
    <header class="view-heading has-page-help"><div class="heading-copy" data-page-title>
      <h1>我的预约</h1>
    </div><PageHelp title="预约帮助">
        <ul class="tips">
          <li>到场后，在预约卡片显示的截止时间前扫描座位二维码。</li>
          <li>开始前取消不扣分。开始后放弃或超时未签到会扣 10 分。</li>
          <li>提前离开时可以签退，把座位留给下一位。</li>
        </ul>
      </PageHelp></header>
    <!-- 我的预约：页面级双栏 = 左状态筛选 | 右列表 -->
    <div class="mine-stack">
      <section v-if="pendingRows.length" class="pending-strip" aria-label="待签到预约">
        <article v-for="row in pendingRows" :key="row.id" class="pending-card">
          <div class="pending-head">
            <STag type="warning" dot>待签到</STag>
            <span class="pending-room">{{ row.room_name }} · {{ row.seat_no }}</span>
          </div>
          <div class="pending-time">{{ row.res_date }} {{ row.start_time.slice(0, 5) }}—{{ row.end_time.slice(0, 5) }}</div>
          <div class="pending-deadline">
            签到截止 <b>{{ deadlineOf(row).text }}</b>
            <span v-if="deadlineOf(row).extended" class="ext-hint">已延期</span>
          </div>
          <div class="row-actions">
            <SButton v-for="a in actionsOf(row)" :key="a.key" size="sm" :variant="actionVariant[a.type]" :disabled="busyId !== null" @click="doAction(row, a.key)">{{ a.label }}</SButton>
            <SButton size="sm" variant="soft" :disabled="busyId !== null" @click="requestOccupationHelp(row)">座位被占求助</SButton>
          </div>
        </article>
      </section>

      <ReservationRecordsTable
        :page-items="pageItems"
        :has-items="filtered.length > 0"
        :loading="loading"
        :error="error"
        :action-error="actionError"
        :action-result="actionResult"
        :action-result-id="actionResultId"
        :show-violation-record="showViolationRecord"
        :busy-id="busyId"
        :filters="filters"
        :fields="fields"
        :snapshot="snapshot"
        :snapshot-query="snapshotQuery"
        :status-meta="statusMeta"
        :source-meta="sourceMeta"
        :termination-labels="terminationLabels"
        :action-variant="actionVariant"
        :deadline-of="deadlineOf"
        :actions-of="actionsOf"
        :do-action="doAction"
        :request-occupation-help="requestOccupationHelp"
        :show-review-entry="showReviewEntry"
        :open-review="openReview"
        :read-action-result="readActionResult"
        @refresh="refreshAll"
        @update:filters="setFilters"
        @apply="pager.apply"
        @page="pager.turn"
      />

      <ReservationLinkedCard
        v-if="route.query.reservation_id"
        :linked-reservation="linkedReservation"
        :linked-loading="linkedLoading"
        :linked-error="linkedError"
        :busy-id="busyId"
        :status-meta="statusMeta"
        :termination-labels="terminationLabels"
        :deadline-of="deadlineOf"
        :actions-of="actionsOf"
        :show-review-entry="showReviewEntry"
        :read-linked-reservation="readLinkedReservation"
        :close-linked-reservation="closeLinkedReservation"
        :do-action="doAction"
        :open-review="openReview"
      />

      <ReviewEditor ref="reviewEditor"/>
    </div>
  </div>
</template>

<style scoped>
.mine-stack { display: flex; flex-direction: column; gap: 16px; }
.pending-strip { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
.pending-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px 20px;
  background: linear-gradient(160deg, #fffdf8, #faf3e4);
  border: 1px solid var(--border);
  border-radius: var(--r-xl);
  box-shadow: var(--shadow-1);
}
.pending-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.pending-room { color: var(--text-2); font-size: var(--fs-body-sm); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pending-time { font-family: var(--font-display); font-size: 20px; color: var(--text-1); }
.pending-deadline { color: var(--text-2); font-size: var(--fs-body-sm); display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; }
.pending-deadline b { font-family: var(--font-display); font-size: 24px; color: var(--primary); font-variant-numeric: tabular-nums; }
.ext-tag { background: var(--amber-weak); color: var(--amber-strong); border-radius: var(--r-full); padding: 2px 8px; font-size: 11px; }
.ext-hint { color: var(--text-4); font-size: 11px; }
.pending-card .row-actions { margin-top: auto; }
</style>
