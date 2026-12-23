<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { listAdminComplaints, getAdminComplaint, acceptComplaint, recordComplaintVerification, feedbackComplaint, recordComplaintServiceProgress } from '../../api/complaint'
import { registerEventViolation } from '../../api/violation'
import { listUsers } from '../../api/admin'
import { getRooms } from '../../api/room'
import { complaintStatuses, verificationOutcomes, complaintDisplayType, complaintNumber, positiveId, verificationPayload, feedbackPayload, serviceProgressPayload, impactScopeText } from '../../composables/complaintForm.js'
import { confirmDialog } from '../ui/feedback'
import { useServiceTargetClock } from '../../composables/useServiceTargetClock.js'
import ComplaintAdminList from './ComplaintAdminList.vue'
import SSelect from '../ui/SSelect.vue'
import SInput from '../ui/SInput.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SDialog from '../ui/SDialog.vue'
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { useComplaintManagement } from '../../composables/useComplaintManagement.js'

const emit = defineEmits(['refreshed'])
const {
  scopeOptions, sortableColumns, sort, sortIndicator, sortButtonLabel, changeSort,
  baseFields, snapshot, snapshotQuery, fields, filters, appliedFilters,
  items, loaded, listLoading, listError, repairScope, appliedSummary,
  selectedId, detail, detailLoading, detailError, users, rooms, optionsError,
  sourceEventId, activeDetailTab, submitting, unknown, readPending, actionError, writeNotice, pending, busy,
  form, feedbackForm, triageForm, repairProgressForm, violationReasons,
  repairHandoff, outcomeOptions, occupancy, subjectOptions, roomOptions,
  timelineTime, timelineDate, adminEventType, locationText, explicitInstant, targetClock,
  loadOptions, loadList, readDetail, serviceProgressDraft, openDetail, changeOutcome, changeSubject,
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
      :query="{ repairScope, filters, fields, optionsError, appliedSummary, loaded }"
      :status="{ busy, listLoading, listError }"
      :records="{ items, snapshot, snapshotQuery, progress: targetClock.progress }"
      :sorting="{ columns: sortableColumns, sort, indicator: sortIndicator, buttonLabel: sortButtonLabel }"
      @update:filters="setFilters"
      @apply="loadList(false)"
      @refresh="loadList(true)"
      @load-options="loadOptions"
      @page="loadList(true, $event)"
      @open-detail="openDetail"
      @set-level="setLevel"
      @sort="changeSort"
    />
    <SDialog :model-value="!!selectedId" :title="selectedId?`管理详情 · ${complaintNumber(selectedId)}`:'管理详情'" width="1000px" :show-close="!busy" :close-on-click-modal="!busy" :close-on-escape="!busy" @update:model-value="value=>{if(!value)closeDetail()}">
      <div class="detail-stack">
        <p v-if="detailLoading" role="status">正在读取管理详情及当前关联…</p>
        <SBanner v-if="detailError" type="error" :title="detailError" />
        <SBanner v-if="writeNotice" type="info" :title="writeNotice" />
        <SBanner v-if="actionError" type="error" :title="actionError" />
        <div v-if="unknown" class="unknown">
          <p>原操作ID：{{ pending?.body.operation_id }}</p>
          <SButton :loading="submitting" @click="retryUnknown">以原操作ID重试核对</SButton>
        </div>
        <template v-if="detail">
          <div class="detail-tabs" role="tablist" aria-label="投诉详情分类">
            <button type="button" role="tab" :aria-selected="activeDetailTab==='details'" :class="{active:activeDetailTab==='details'}" @click="activeDetailTab='details'">诉求详情</button>
            <button type="button" role="tab" :aria-selected="activeDetailTab==='progress'" :class="{active:activeDetailTab==='progress'}" @click="activeDetailTab='progress'">进度详情</button>
          </div>
          <div v-show="activeDetailTab==='details'" class="detail-section details-tab">
            <section class="record-section request-info">
              <h4>诉求信息</h4>
              <div class="record-meta ruled">
                <div><span>诉求单号</span><b>{{ complaintNumber(detail.id) }}</b></div>
                <div><span>诉求人</span><b>{{ detail.reporter?.real_name || detail.reporter?.username || '未提供' }} · {{ detail.reporter?.campus_id || detail.reporter?.username || '校园编号未登记' }}</b></div>
                <div><span>当前状态</span><b>{{ complaintStatuses[detail.status] || detail.status }}</b></div>
                <div><span>提交时间</span><b>{{ formatCampusDateTime(detail.submitted_at) }}</b></div>
                <div><span>关联位置</span><b>{{ locationText(detail) }}</b></div>
                <div><span>诉求内容</span><b>{{ detail.description }}</b></div>
              </div>
            </section>
            <section v-if="detail.service_kind==='facility_repair'" class="record-section request-info">
              <h4>报修信息</h4>
              <div class="record-meta ruled">
                <div><span>故障类型</span><b>{{ detail.fault_type || '未填写' }}</b></div>
                <div><span>影响范围</span><b>{{ impactScopeText(detail.impact_scope) }}</b></div>
                <div><span>安全风险</span><b>{{ detail.safety_risk ? '存在' : '无' }}<template v-if="detail.unsafe_area"> · 区域暂不可安全使用</template></b></div>
                <div><span>当前优先级</span><b>{{ detail.initial_priority ? (detail.initial_priority + '级') : '待定级' }}</b></div>
              </div>
            </section>
          </div>
          <div v-show="activeDetailTab==='progress'" class="detail-section progress-tab">
            <section class="detail-section">
              <h4>当前处理</h4>
              <p v-if="!['submitted','processing'].includes(detail.status)" class="muted">当前记录没有可执行的处理动作。</p>
              <section v-if="detail.status==='submitted' && ['facility_repair','other_service'].includes(detail.service_kind)" class="triage-form">
                <h4>服务问题受理记录</h4>
                <p>初步安排会公开展示给投诉人，不代表维修完成。</p>
                <label>公开初步安排<SInput v-model="triageForm.initialArrangement" type="textarea" maxlength="1000" :disabled="busy" placeholder="例如：先核对现场，再联系现有维修渠道" /></label>
              </section>
              <SButton v-if="detail.status==='submitted'" variant="primary" :disabled="busy||detailLoading||!!detailError" :loading="submitting" @click="act('accept')">受理并开始核查</SButton>
              <div v-if="detail.status==='processing'" class="processing-workspace">
                <form v-if="detail.service_kind==='facility_repair'" class="verification-form repair-progress-panel" @submit.prevent="act('service_progress')">
                  <h4>{{ repairHandoff ? '持续更新维修进度' : '维修渠道与进度' }}</h4>
                  <p>维修仍在进行时记录当前渠道和公开进度，工单会保持处理中。最终结果通过下方单独发送。</p>
                  <label>进度类型<SSelect v-model="repairProgressForm.stage" :options="[{value:'handoff',label:'首次交接维修渠道'},{value:'progress',label:'追加公开进度'}]" :disabled="busy||!!repairHandoff" /></label>
                  <label>现有维修渠道<SInput v-model="repairProgressForm.maintenance_channel" maxlength="150" :disabled="busy||!!repairHandoff" placeholder="例如：后勤报修平台、物业维修电话" /></label>
                  <label>交接时间（Asia/Shanghai）<SInput v-model="repairProgressForm.handed_off_at" type="datetime-local" step="0.000001" :disabled="busy||!!repairHandoff" /></label>
                  <label>公开维修进度<SInput v-model="repairProgressForm.public_note" type="textarea" maxlength="1000" :disabled="busy" placeholder="只填写可公开的进度，不填私有核实信息" /></label>
                  <SButton type="submit" :disabled="busy||detailLoading||!!detailError" :loading="submitting">保存维修进度</SButton>
                </form>
                <form v-if="detail.admin_allowed_actions?.includes('feedback')" class="verification-form formal-feedback" @submit.prevent="act('feedback')">
                  <h4>发送处理结果</h4>
                  <p>以下结果与依据将公开给投诉人。发送后工单标记为已处理，不再等待用户确认；用户可在七天内反馈是否解决，未回应时系统会注明未收到回应后结案。</p>
                  <label>公开处理结果<SInput v-model="feedbackForm.result" type="textarea" maxlength="2000" :disabled="busy" required /></label>
                  <label>公开处理依据（勿复制私有身份或核实资料）<SInput v-model="feedbackForm.basis" type="textarea" maxlength="2000" :disabled="busy" required /></label>
                  <SButton type="submit" variant="primary" :disabled="busy||detailLoading||!!detailError" :loading="submitting">发送处理结果</SButton>
                </form>
              </div>
              <details v-if="detail.status==='processing'" class="optional-actions">
                <summary>更多处理记录（选填：核实记录）</summary>
                <div class="optional-actions-body">
                  <form class="verification-form" @submit.prevent="act('verification')">
                    <h4>追加核实事件（不改变工单阶段）</h4>
                    <p>管理员据实自报，不代表系统核验现场。</p>
                    <label>核实结果<SSelect :model-value="form.outcome" :options="outcomeOptions" :disabled="busy" @update:model-value="changeOutcome" /></label>
                    <label>事实发生时刻（Asia/Shanghai）<SInput v-model="form.occurred_at" type="datetime-local" step="0.000001" :disabled="busy" required /></label>
                    <label>公开进度<SInput v-model="form.public_note" type="textarea" maxlength="1000" :disabled="busy" required /></label>
                    <label>私有核实说明<SInput v-model="form.private_note" type="textarea" maxlength="2000" :disabled="busy" required placeholder="填写核实依据" /></label>
                    <label><span><input v-model="form.facts_confirmed" type="checkbox" :disabled="busy" /> 已核实所述事实（自报）</span></label>
                    <label v-if="occupancy"><span><input v-model="form.valid_reservation_confirmed" type="checkbox" :disabled="busy" /> 事发时存在有效预约使用权</span></label>
                    <SBanner v-if="optionsError" type="error" :title="optionsError">
                      <SButton size="sm" :disabled="busy" @click="loadOptions">重试账号和空间选项</SButton>
                    </SBanner>
                    <label v-if="form.outcome!=='identity_pending'">{{ form.outcome==='verified_refusal'?'已核实主体账号（本结果必填，不得是投诉人）':'已核实主体账号（可未知，不默认投诉人）' }}<SSelect :model-value="form.subject_user_id" :options="subjectOptions" :disabled="busy" @update:model-value="changeSubject" /></label>
                    <template v-if="form.subject_user_id">
                      <label><span><input v-model="form.identity_confirmed" type="checkbox" :disabled="busy" /> 管理员自报已核实该账号对应的身份</span></label>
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
              <p v-if="!detail.admin_events.length" class="muted">尚无管理事件。</p>
              <ol v-else class="complaint-timeline">
                <li v-for="event in detail.admin_events" :key="event.id" :class="{ 'source-event': sourceEventId === event.id }">
                  <div class="timeline-time"><strong>{{ timelineTime(event.created_at) }}</strong><span>{{ timelineDate(event.created_at) }}</span></div>
                  <div class="timeline-rail" aria-hidden="true"><span></span></div>
                  <article :id="`complaint-source-event-${event.id}`" class="timeline-item timeline-content">
                    <div class="timeline-head"><span class="timeline-badge">{{ adminEventType(event) }}</span><span class="cell-dim">{{ event.source==='system'?'系统':event.actor_display_name || '记录人未提供' }} · {{ formatCampusDateTime(event.created_at) }}</span></div>
                    <p v-if="event.initial_arrangement">初步安排（公开）：{{ event.initial_arrangement }}</p>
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
                    <p v-if="event.public_note && event.type!=='verification' && !event.service_progress_stage">{{ event.public_note }}</p>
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
          </div>
        </template>
      </div>
      <template #footer>
        <SButton :loading="detailLoading" :disabled="submitting||unknown" @click="refreshDetail">{{ readPending?'重试读取已保存结果':'刷新详情' }}</SButton>
        <SButton :disabled="busy" @click="closeDetail">关闭</SButton>
      </template>
    </SDialog>
  </section>
</template>
<style scoped>.complaint-management,.management-detail,.verification-form,.triage-form{display:grid;gap:18px;min-width:0}.complaint-management>.card{display:grid;gap:16px}.complaint-management>.card>h3{margin:0}.complaint-management>.card>.card-title-row{margin:0}.detail-stack{display:grid;gap:20px;min-width:0}.detail-stack>p{margin:0}.processing-workspace{display:grid;gap:16px}.repair-progress-panel{padding:14px;border:1px solid var(--border);border-radius:var(--r-md);background:var(--surface-2)}.filter-fields{display:flex;flex-wrap:wrap;gap:16px;align-items:end}.filter-fields label{min-width:130px;flex:1}.verification-form label,.triage-form label,.filter-fields label{display:grid;gap:8px;font-size:var(--fs-caption)}.management-table{min-width:1040px}.management-table th,.management-table td{padding-left:12px;padding-right:12px}.management-table th:nth-child(1){width:11%}.management-table th:nth-child(2){width:12%}.management-table th:nth-child(3){width:8%}.management-table th:nth-child(4){width:14%}.management-table th:nth-child(5){width:13%}.management-table th:nth-child(6){width:29%}.management-table th:nth-child(7){width:13%}.current-context,.private-event,.triage-form{padding:14px;background:var(--surface-2);border-radius:var(--r-md);overflow-wrap:anywhere}.private-event{margin:14px 0}.source-event .timeline-content{border:2px solid var(--primary)}.violation-registration{display:grid;gap:12px;margin-top:14px;padding-top:14px;border-top:1px solid var(--border)}.violation-registration label{display:grid;gap:8px}.preserved-public-draft{white-space:pre-wrap;user-select:text}.unknown{overflow-wrap:anywhere}.current-context{display:grid;gap:10px}.detail-section{display:grid;gap:16px;min-width:0}.detail-section>h4{margin:0;font-size:15px}.event-log{background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:14px}.event-log>summary{cursor:pointer;font-weight:600;color:var(--text-1)}.event-log-body{display:grid;gap:14px;padding-top:14px}.current-context h5{margin:0;font-size:13px;color:var(--text-2)}.level-tabs{display:flex;gap:10px;flex-wrap:wrap}.level-tabs button{all:unset;padding:7px 16px;border:1px solid var(--border);border-radius:999px;font-size:var(--fs-body-sm);color:var(--text-2);cursor:pointer}.level-tabs button:hover{border-color:var(--border-strong)}.level-tabs button.active{border-color:var(--primary);background:var(--primary-faint);color:var(--primary-active);font-weight:600}.optional-actions{background:var(--surface-2);border:1px solid var(--border);border-radius:var(--r-md);padding:14px}.optional-actions>summary{cursor:pointer;font-weight:600;color:var(--text-1)}.optional-actions-body{display:grid;gap:18px;padding-top:14px}.progress-tab>section>h4{margin:0;padding:7px 12px;border-radius:var(--r-sm);background:var(--surface-2);font-size:15px;color:var(--text-1)}.detail-tabs{display:flex;gap:6px;border-bottom:1px solid var(--border);margin:0 0 2px}.detail-tabs button{border:0;background:transparent;color:var(--text-3);padding:8px 16px;font:inherit;font-weight:600;border-bottom:2px solid transparent;cursor:pointer}.detail-tabs button.active{color:var(--primary-active);border-bottom-color:var(--primary)}.details-tab :deep(.record-section h4){padding:7px 12px;border-top:0;border-radius:var(--r-sm);background:var(--surface-2)}.request-info{display:grid;gap:8px}.request-info h4{margin:0;padding:7px 12px;border-radius:var(--r-sm);background:var(--surface-2);font-size:15px;color:var(--text-1)}.request-info .record-meta>div{display:flex;justify-content:space-between;gap:24px;padding:8px 0}.request-info .record-meta>div>span{color:var(--text-1);font-weight:600;font-size:14px}.request-info .record-meta b{font-weight:400;text-align:right}.timeline-section{display:grid;gap:10px;min-width:0}.timeline-section>h4{margin:0;font-size:15px}.complaint-timeline{list-style:none;margin:0;padding:0}.complaint-timeline>li{display:grid;grid-template-columns:56px 18px minmax(0,1fr);gap:10px;padding-bottom:18px}.complaint-timeline>li:last-child{padding-bottom:0}.timeline-time{display:grid;gap:2px;text-align:right;align-content:start;padding-top:1px;font-variant-numeric:tabular-nums}.timeline-time strong{font-size:14px;color:var(--text-1)}.timeline-time span{font-size:11px;color:var(--text-3)}.timeline-rail{position:relative;display:flex;justify-content:center}.timeline-rail::before{content:"";position:absolute;top:14px;bottom:-18px;width:2px;background:var(--border)}.complaint-timeline>li:last-child .timeline-rail::before{display:none}.timeline-rail span{width:10px;height:10px;border-radius:50%;background:var(--primary);margin-top:5px;position:relative;z-index:1;box-shadow:0 0 0 3px var(--surface)}.timeline-content{display:grid;gap:6px;min-width:0;padding:12px;background:var(--surface-2);border-radius:var(--r-md);overflow-wrap:anywhere}.timeline-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.timeline-badge{display:inline-block;padding:2px 10px;border-radius:999px;background:var(--surface);border:1px solid var(--border);font-size:12px;color:var(--text-2)}.timeline-content p{margin:0;line-height:1.55}@media(max-width:560px){.complaint-timeline>li{grid-template-columns:48px 14px minmax(0,1fr);gap:6px}.timeline-content{padding:10px}}</style>
