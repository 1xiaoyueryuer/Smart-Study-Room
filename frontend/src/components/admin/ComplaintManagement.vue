<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { listAdminComplaints, getAdminComplaint, acceptComplaint, recordComplaintVerification, feedbackComplaint, recordComplaintServiceProgress } from '../../api/complaint'
import { registerEventViolation } from '../../api/violation'
import { listUsers } from '../../api/admin'
import { getRooms } from '../../api/room'
import { complaintStatuses, verificationOutcomes, complaintDisplayType, complaintNumber, impactScopeText, userFacingComplaintDescription, reservationStatuses } from '../../composables/complaintForm.js'
import { confirmDialog } from '../ui/feedback'
import { useServiceTargetClock } from '../../composables/useServiceTargetClock.js'
import ComplaintAdminList from './ComplaintAdminList.vue'
import ProtectedAttachment from '../ProtectedAttachment.vue'
import SSelect from '../ui/SSelect.vue'
import SInput from '../ui/SInput.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SDialog from '../ui/SDialog.vue'
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { useComplaintManagement } from '../../composables/useComplaintManagement.js'

const emit = defineEmits(['refreshed'])
const {
  sortableColumns, sort, changeSort, snapshot, snapshotQuery, fields, filters,
  items, loaded, listLoading, listError, repairScope,
  selectedId, detail, detailLoading, detailError, optionsError,
  sourceEventId, submitting, unknown, readPending, actionError, writeNotice, pending, busy,
  form, feedbackForm, triageForm, repairProgressForm, violationReasons,
  requiresInitialArrangement, repairHandoff, outcomeOptions, occupancy, subjectOptions,
  timelineTime, timelineDate, adminEventType, locationText, targetClock,
  loadOptions, loadList, openDetail, changeOutcome, changeSubject,
  act, actViolation, retryUnknown, refreshDetail, closeDetail, setLevel, setFilters, dispose
} = useComplaintManagement({
  listAdminComplaints,
  getAdminComplaint,
  acceptComplaint,
  recordComplaintVerification,
  feedbackComplaint,
  recordComplaintServiceProgress,
  registerEventViolation,
  listUsers,
  getRooms,
  confirmDialog,
  useServiceTargetClock,
  emit,
  crypto,
  documentRef: typeof document !== 'undefined' ? document : null
})

watch(() => filters.value.scope, scope => {
  if (scope !== 'facility_repair' && filters.value.priority !== null) filters.value = { ...filters.value, priority: null }
})
onMounted(() => { void loadOptions(); void loadList() })
onBeforeUnmount(dispose)
defineExpose({ loadList, openDetail })
</script>
<template>
  <section class="complaint-management">
    <ComplaintAdminList
      :query="{ repairScope, filters, fields, optionsError, loaded }"
      :status="{ busy, listLoading, listError }"
      :records="{ items, snapshot, snapshotQuery, progress: targetClock.progress }"
      :sorting="{ columns: sortableColumns, sort }"
      @update:filters="setFilters"
      @apply="loadList(false)"
      @refresh="loadList(true)"
      @load-options="loadOptions"
      @page="loadList(true, $event)"
      @open-detail="openDetail"
      @set-level="setLevel"
      @sort="changeSort"
    />
    <SDialog :model-value="!!selectedId" :title="selectedId ? `工单详情 · ${complaintNumber(selectedId)}` : '工单详情'" width="880px" :show-close="!busy" :close-on-click-modal="!busy" :close-on-escape="!busy" @update:model-value="value => { if (!value) closeDetail() }">
      <div class="detail-stack">
        <p v-if="detailLoading" role="status">正在读取工单…</p>
        <SBanner v-if="detailError" type="error" :title="detailError" />
        <SBanner v-if="writeNotice" type="info" :title="writeNotice" />
        <SBanner v-if="actionError" type="error" :title="actionError" />
        <SButton v-if="unknown" class="retry-action" :loading="submitting" @click="retryUnknown">核对刚才的操作</SButton>
        <template v-if="detail">
          <section class="request-info">
            <h4>诉求信息</h4>
            <div class="record-meta">
              <div><span>诉求类型</span><b>{{ complaintDisplayType(detail) }}</b></div>
              <div><span>诉求人</span><b>{{ detail.reporter?.real_name || detail.reporter?.username || '未提供' }} · {{ detail.reporter?.campus_id || detail.reporter?.username || '校园编号未登记' }}</b></div>
              <div><span>当前状态</span><b>{{ complaintStatuses[detail.status] || detail.status }}</b></div>
              <div><span>提交时间</span><b>{{ formatCampusDateTime(detail.submitted_at) }}</b></div>
              <div><span>关联位置</span><b>{{ locationText(detail) }}</b></div>
              <div v-if="detail.handler"><span>受理人</span><b>{{ detail.handler.display_name }}</b></div>
            </div>
            <p class="request-description">{{ userFacingComplaintDescription(detail) || '未填写详细说明' }}</p>
            <div v-if="detail.current_context?.reservation" class="related-reservation">
              <span>关联预约</span>
              <b>{{ detail.current_context.reservation.date }} {{ detail.current_context.reservation.start_time }}–{{ detail.current_context.reservation.end_time }}</b>
              <span>{{ reservationStatuses[detail.current_context.reservation.status] }}</span>
            </div>
          </section>
          <section v-if="detail.service_kind==='facility_repair'" class="request-info">
            <h4>报修信息</h4>
            <div class="record-meta">
              <div><span>故障类型</span><b>{{ detail.fault_type || '未填写' }}</b></div>
              <div><span>影响范围</span><b>{{ impactScopeText(detail.impact_scope) }}</b></div>
              <div><span>安全风险</span><b>{{ detail.safety_risk ? '存在' : '无' }}<template v-if="detail.unsafe_area"> · 区域暂不可安全使用</template></b></div>
              <div><span>当前优先级</span><b>{{ detail.initial_priority ? (detail.initial_priority + '级') : '待定级' }}</b></div>
            </div>
          </section>
          <details v-if="detail.attachment_count || detail.attachments?.length" class="optional-actions">
            <summary>提交照片（{{ detail.attachment_count || detail.attachments.length }}）</summary>
            <div v-if="detail.attachments?.length" class="optional-actions-body request-photos">
              <ProtectedAttachment v-for="(attachment, index) in detail.attachments" :key="attachment.id" :source="{ attachment }" :display="{ photoNumber: index + 1 }" />
            </div>
            <p v-else class="optional-actions-body muted">{{ detail.status === 'submitted' ? '受理后可查看照片。' : '照片由受理人查看。' }}</p>
          </details>
          <section v-if="['submitted','processing'].includes(detail.status)" class="detail-section current-action">
            <h4>{{ detail.status === 'submitted' ? '受理工单' : '处理工单' }}</h4>
            <form v-if="detail.status==='submitted'" id="complaint-acceptance" class="acceptance-form" @submit.prevent="act('accept')">
              <label v-if="requiresInitialArrangement" for="complaint-initial-arrangement">
                下一步安排 <span class="cell-dim">（将发送给诉求人）</span>
                <SInput id="complaint-initial-arrangement" v-model="triageForm.initialArrangement" type="textarea" maxlength="1000" :disabled="busy" required
                  :placeholder="detail.service_kind==='facility_repair' ? '例如：联系后勤维修，确认后更新进度。' : '例如：联系对应服务负责人，核对情况后回复。'" />
              </label>
              <p v-else class="muted">接单后根据关联预约和现有记录处理，需要现场协助时联系值班人员。</p>
            </form>
            <div v-if="detail.status==='processing'" class="processing-workspace">
              <p v-if="detail.type === 'occupation'" class="muted">先查看关联预约和处理记录。需要现场协助时，联系自习室值班人员。</p>
              <details v-if="detail.service_kind==='facility_repair'" class="optional-actions repair-progress-panel">
                <summary>{{ repairHandoff ? '更新维修进度' : '记录维修交接' }}</summary>
                <form class="verification-form optional-actions-body" @submit.prevent="act('service_progress')">
                  <p>需要维修人员处理时，先联系现有渠道，再记录交接情况。进度发给诉求人，工单保持处理中。</p>
                  <label>维修渠道<SInput v-model="repairProgressForm.maintenance_channel" maxlength="150" :disabled="busy||!!repairHandoff" placeholder="例如：后勤报修平台、物业维修电话" required /></label>
                  <label>交接时间<SInput v-model="repairProgressForm.handed_off_at" type="datetime-local" step="0.000001" :disabled="busy||!!repairHandoff" required /></label>
                  <label>公开维修进度<SInput v-model="repairProgressForm.public_note" type="textarea" maxlength="1000" :disabled="busy" required /></label>
                  <SButton type="submit" :disabled="busy||detailLoading||!!detailError" :loading="submitting">保存维修进度</SButton>
                </form>
              </details>
              <form v-if="detail.admin_allowed_actions?.includes('feedback')" class="verification-form formal-feedback" @submit.prevent="act('feedback')">
                <h4>发送处理结果</h4>
                <p>结果将发送给诉求人，工单随即标为已处理。诉求人可在七天内反馈。</p>
                <label>处理结果<SInput v-model="feedbackForm.result" type="textarea" maxlength="2000" :disabled="busy" required /></label>
                <label>处理说明（请勿填写私有资料）<SInput v-model="feedbackForm.basis" type="textarea" maxlength="2000" :disabled="busy" required /></label>
                <SButton type="submit" variant="primary" :disabled="busy||detailLoading||!!detailError" :loading="submitting">发送处理结果</SButton>
              </form>
            </div>
            <details v-if="detail.status==='processing'" class="optional-actions">
              <summary>补充核实记录</summary>
              <div class="optional-actions-body">
                <form class="verification-form" @submit.prevent="act('verification')">
                  <label>核实结果<SSelect :model-value="form.outcome" :options="outcomeOptions" :disabled="busy" @update:model-value="changeOutcome" /></label>
                  <label>事实发生时间（校园时间）<SInput v-model="form.occurred_at" type="datetime-local" step="0.000001" :disabled="busy" required /></label>
                  <label>公开进度<SInput v-model="form.public_note" type="textarea" maxlength="1000" :disabled="busy" required /></label>
                  <label>私有核实说明<SInput v-model="form.private_note" type="textarea" maxlength="2000" :disabled="busy" required placeholder="填写核实依据" /></label>
                  <label><span><input v-model="form.facts_confirmed" type="checkbox" :disabled="busy" /> 已核实所述事实</span></label>
                  <label v-if="occupancy"><span><input v-model="form.valid_reservation_confirmed" type="checkbox" :disabled="busy" /> 事发时存在有效预约使用权</span></label>
                  <SBanner v-if="optionsError" type="error" :title="optionsError">
                    <SButton size="sm" :disabled="busy" @click="loadOptions">重试账号和空间选项</SButton>
                  </SBanner>
                  <label v-if="form.outcome!=='identity_pending'">{{ form.outcome==='verified_refusal'?'已核实主体账号（本结果必填，不得是投诉人）':'已核实主体账号（可未知，不默认投诉人）' }}<SSelect :model-value="form.subject_user_id" :options="subjectOptions" :disabled="busy" @update:model-value="changeSubject" /></label>
                  <template v-if="form.subject_user_id">
                    <label><span><input v-model="form.identity_confirmed" type="checkbox" :disabled="busy" /> 已核实该账号对应的身份</span></label>
                    <label>身份核实依据（仅管理可见）<SInput v-model="form.identity_basis" type="textarea" maxlength="1000" :disabled="busy" required /></label>
                  </template>
                  <p>配合纠正仅生成提醒，不计违规；其他分支也不会在本次操作自动记违规或处罚。私有依据不发送给投诉人。</p>
                  <SButton type="submit" :disabled="busy||detailLoading||!!detailError" :loading="submitting">追加核实记录</SButton>
                </form>
              </div>
            </details>
          </section>
          <section class="timeline-section">
            <h4>进度时间线</h4>
            <p v-if="!detail.admin_events.length" class="muted">暂无处理记录。</p>
            <ol v-else class="complaint-timeline">
              <li v-for="event in detail.admin_events" :key="event.id" :class="{ 'source-event': sourceEventId === event.id }">
                <div class="timeline-time"><strong>{{ timelineTime(event.created_at) }}</strong><span>{{ timelineDate(event.created_at) }}</span></div>
                <div class="timeline-rail" aria-hidden="true"><span></span></div>
                <article :id="`complaint-source-event-${event.id}`" class="timeline-item timeline-content">
                  <div class="timeline-head"><span class="timeline-badge">{{ adminEventType(event) }}</span><span class="cell-dim">{{ event.source==='system'?'系统':event.actor_display_name || '记录人未提供' }} · {{ formatCampusDateTime(event.created_at) }}</span></div>
                  <p v-if="event.initial_arrangement">下一步安排：{{ event.initial_arrangement }}</p>
                  <p v-if="event.service_progress_stage">维修渠道：{{ event.maintenance_channel }}；交接时间：{{ formatCampusDateTime(event.handoff_at) }}；公开进度：{{ event.public_note }}</p>
                  <p v-if="event.outcome">结果：{{ verificationOutcomes[event.outcome] || event.outcome }}</p>
                  <p v-if="event.occurred_at">事实发生时间：{{ formatCampusDateTime(event.occurred_at) }}</p>
                  <p v-if="event.type==='verification' && event.public_note">公开说明：{{ event.public_note }}</p>
                  <p v-if="event.private_note">私有事实：{{ event.private_note }}</p>
                  <p v-if="event.identity_basis">身份依据（管理员自报）：{{ event.identity_basis }}</p>
                  <p v-if="event.type==='verification'">核实对象：{{ event.subject ? '#'+event.subject.id+' '+event.subject.real_name+' / '+event.subject.username : '未知或未关联账号' }}</p>
                  <p v-if="event.type==='verification'">身份自报确认：{{ event.identity_confirmed===true?'是':event.identity_confirmed===false?'否':'未记录' }}；事实自报确认：{{ event.facts_confirmed===true?'是':event.facts_confirmed===false?'否':'未记录' }}；发生时有效预约权利自报确认：{{ event.valid_reservation_confirmed===true?'是':event.valid_reservation_confirmed===false?'否':'未记录' }}。</p>
                  <p v-if="event.result"><b>处理结果：</b>{{ event.result }}</p>
                  <p v-if="event.basis"><b>回复说明：</b>{{ event.basis }}</p>
                  <p v-if="event.feedback_deadline">用户反馈截止：{{ formatCampusDateTime(event.feedback_deadline) }}</p>
                  <p v-if="event.description">用户说明：{{ event.description }}</p>
                  <p v-if="event.response_rating">处理体验评分：{{ event.response_rating }} 星</p>
                  <p v-if="event.public_note && !['verification','accepted'].includes(event.type) && !event.service_progress_stage">{{ event.public_note }}</p>
                  <section v-if="event.outcome==='verified_refusal'" class="violation-registration">
                    <h5>独立违规登记</h5>
                    <template v-if="event.violation_registration?.existing_violation">
                      <p>已有违规#{{ event.violation_registration.existing_violation.id }} · {{ event.violation_registration.existing_violation.status==='revoked'?'已撤销（仍保留同一事实登记历史，不可重登）':'已登记' }} · 登记{{ formatCampusDateTime(event.violation_registration.existing_violation.registered_at) }} · {{ event.violation_registration.existing_violation.registrant_display_name || '登记人未提供' }}。</p>
                      <p v-if="violationReasons[event.id]?.trim()" class="preserved-public-draft">本次未提交的公开依据草稿：<span>{{ violationReasons[event.id] }}</span></p>
                    </template>
                    <template v-else-if="event.violation_registration?.eligible">
                      <p>被登记者：#{{ event.subject?.id }} {{ event.subject?.real_name }} / {{ event.subject?.username }}；原预约#{{ detail.reservation_id }}；事实发生{{ formatCampusDateTime(event.occurred_at) }}。主体和事实固定取自此核实事件。</p>
                      <label>面向被登记者的公开事实依据<SInput v-model="violationReasons[event.id]" type="textarea" maxlength="1000" :disabled="busy" placeholder="独立填写1至1000字；勿复制管理私有记录、身份依据或投诉人资料" /></label>
                      <SButton variant="danger" size="sm" :disabled="busy||detailLoading||!!detailError" :loading="submitting&&pending?.event_id===event.id" @click="actViolation(event)">从此核实事件登记违规</SButton>
                    </template>
                    <p v-else>{{ event.violation_registration?.ineligible_reason || '尚未读取本事件的登记资格，请刷新详情核对' }}</p>
                  </section></article>
              </li>
            </ol>
          </section>
        </template>
      </div>
      <template #footer>
        <SButton :loading="detailLoading" :disabled="submitting||unknown" @click="refreshDetail">{{ readPending?'重试读取已保存结果':'刷新详情' }}</SButton>
        <SButton :disabled="busy" @click="closeDetail">关闭</SButton>
        <SButton v-if="detail?.status === 'submitted'" type="submit" form="complaint-acceptance" variant="primary" :disabled="busy || detailLoading || !!detailError" :loading="submitting">确认受理</SButton>
      </template>
    </SDialog>
  </section>
</template>
<style scoped>
.complaint-management,
.detail-stack,
.request-info,
.detail-section,
.processing-workspace,
.acceptance-form,
.verification-form,
.timeline-section {
  display: grid;
  min-width: 0;
}

.detail-stack { gap: 16px; }
.retry-action { justify-self: start; }
.request-info,
.detail-section,
.processing-workspace,
.verification-form { gap: 12px; }

.request-info > h4,
.detail-section > h4,
.timeline-section > h4,
.formal-feedback > h4 {
  margin: 0;
  color: var(--text-1);
  font-size: 15px;
}

.record-meta {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px 16px;
}

.record-meta > div { display: grid; gap: 4px; min-width: 0; }
.record-meta > div > span,
.related-reservation > span,
.verification-form label { color: var(--text-2); font-size: var(--fs-caption); }
.record-meta b { font-weight: 500; overflow-wrap: anywhere; }
.request-description,
.related-reservation {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--r-md);
  background: var(--surface-2);
  overflow-wrap: anywhere;
}

.request-description { white-space: pre-wrap; }
.related-reservation { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px 12px; }
.detail-section,
.timeline-section { border-top: 1px solid var(--hairline); padding-top: 16px; }
.timeline-section,
.acceptance-form { gap: 10px; }
.verification-form > p,
.processing-workspace > p { margin: 0; }
.acceptance-form label,
.verification-form label,
.violation-registration label { display: grid; gap: 6px; }
.optional-actions {
  min-width: 0;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: var(--r-md);
}

.optional-actions > summary { cursor: pointer; font-weight: 600; color: var(--text-1); }
.optional-actions-body { padding-top: 12px; }
.request-photos { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 160px), 1fr)); gap: 8px; }
.complaint-timeline { list-style: none; margin: 0; padding: 0; }
.complaint-timeline > li { display: grid; grid-template-columns: 56px 18px minmax(0, 1fr); gap: 10px; padding-bottom: 18px; }
.complaint-timeline > li:last-child { padding-bottom: 0; }
.timeline-time { display: grid; gap: 2px; text-align: right; align-content: start; padding-top: 1px; font-variant-numeric: tabular-nums; }
.timeline-time strong { font-size: 14px; color: var(--text-1); }
.timeline-time span { font-size: 11px; color: var(--text-3); }
.timeline-rail { position: relative; display: flex; justify-content: center; }
.timeline-rail::before { content: ''; position: absolute; top: 14px; bottom: -18px; width: 2px; background: var(--border); }
.complaint-timeline > li:last-child .timeline-rail::before { display: none; }
.timeline-rail span { width: 10px; height: 10px; border-radius: 50%; background: var(--primary); margin-top: 5px; position: relative; box-shadow: 0 0 0 3px var(--surface); }
.timeline-content { display: grid; gap: 6px; min-width: 0; padding: 12px; background: var(--surface-2); border-radius: var(--r-md); overflow-wrap: anywhere; }
.timeline-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.timeline-badge { display: inline-block; padding: 2px 10px; border-radius: 999px; background: var(--surface); border: 1px solid var(--border); font-size: 12px; color: var(--text-2); }
.timeline-content p { margin: 0; line-height: 1.55; }
.source-event .timeline-content { outline: 2px solid var(--primary); }
.violation-registration { display: grid; gap: 8px; margin-top: 12px; padding-top: 12px; border-top: 1px solid var(--border); }
.preserved-public-draft { white-space: pre-wrap; user-select: text; }

@media (max-width: 560px) {
  .record-meta { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .complaint-timeline > li { grid-template-columns: 48px 14px minmax(0, 1fr); gap: 6px; }
  .timeline-content { padding: 10px; }
}
</style>
