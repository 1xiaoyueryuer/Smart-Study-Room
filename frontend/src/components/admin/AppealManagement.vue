<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import {onBeforeUnmount,onMounted,ref} from 'vue'
import {listAdminAppeals,getAdminAppeal,getAppealAttachment} from '../../api/appeal'
import { complaintNumber } from '../../composables/complaintForm.js'
import { eligibilityText } from '../../composables/restrictionForm.js'
import {validAppealDetail,violationLabels,appealStatuses,reviewIntent} from '../../composables/appealForm.js'
import AppealReviewConfirm from './AppealReviewConfirm.vue'
import SInput from '../ui/SInput.vue'
import AppealRecord from '../AppealRecord.vue'
import ProtectedAttachment from '../ProtectedAttachment.vue'
import AppealRecalculationSummary from '../AppealRecalculationSummary.vue'
import RestrictionRecord from '../RestrictionRecord.vue'
import AppealSummaryRecord from '../AppealSummaryRecord.vue'
import SButton from '../ui/SButton.vue'
import SSelect from '../ui/SSelect.vue'
import SBanner from '../ui/SBanner.vue'
import SEmpty from '../ui/SEmpty.vue'
import {recordQuery,validRecordPage,recordFields} from '../../composables/recordPage.js'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import SDialog from '../ui/SDialog.vue'
const emit = defineEmits(['open-reservation', 'open-complaint', 'refreshed', 'reviewed'])
const filters=ref({status:'submitted'}),appliedFilters=ref(null),snapshot=ref(null),snapshotQuery=ref(null),fields=recordFields('appeal',true)
const items=ref([]),loaded=ref(false),loading=ref(false),error=ref(''),detail=ref(null),detailLoading=ref(false),detailError=ref(''),selectedId=ref(null),activeDetailTab=ref('original');let alive=true,listSequence=0,detailSequence=0
const blank=()=>({decision:'',reason:'',verification_note:'',facts_confirmed:false})
const drafts=new Map(),copyDraft=value=>JSON.parse(JSON.stringify(value))
const reviewForm=ref(blank()),reviewDialog=ref(null),reviewing=ref(false),readPending=ref(false),reviewError=ref(''),receipt=ref(null)
function subjectText(subject){
  const name=subject?.real_name||subject?.username||'未登记'
  const campus=subject?.campus_id||subject?.username||'未登记'
  const role=subject?.role==='staff'?'教职工':subject?.role==='student'?'学生':'管理员'
  const status=subject?.status==='active'?'启用':'停用'
  return `${name} / ${campus} · ${role} · ${status}`
}
function timelineTime(value){const part=formatCampusDateTime(value).split(' ')[1];return part?part.slice(0,5):'—'}
function timelineDate(value){const part=formatCampusDateTime(value).split(' ')[0];return part&&part!=='—'?part.slice(5):''}

async function loadList(force = true, next) {
  if ((reviewing.value || readPending.value) && force !== true) return false
  const source = { ...(force === false ? filters.value : appliedFilters.value || filters.value) }
  let query
  try {
    query = recordQuery(source, force === false ? 1 : next || snapshot.value?.page || 1)
  } catch (failure) {
    error.value = failure.message
    return false
  }
  const ticket = ++listSequence
  loading.value = true
  error.value = ''
  try {
    const { data } = await listAdminAppeals(query)
    if (!alive || ticket !== listSequence) return false
    if (!validRecordPage(data, query)) throw new Error('管理申诉分页返回不完整')
    items.value = data.items
    appliedFilters.value = source
    snapshot.value = data
    snapshotQuery.value = query
    loaded.value = true
    const { page, page_size, status, ...otherFilters } = query
    emit('refreshed', status === 'submitted' && !Object.keys(otherFilters).length ? data.total : null)
    return true
  } catch (failure) {
    if (alive && ticket === listSequence) error.value = failure.message
    return false
  } finally {
    if (alive && ticket === listSequence) loading.value = false
  }
}
async function openDetail(id,{afterWrite=false,internal=false}={}){if((reviewing.value||readPending.value)&&!afterWrite&&!internal)return false;
  if(selectedId.value!==id){
    if(selectedId.value!==null){if(receipt.value?.appeal.id===selectedId.value)drafts.delete(selectedId.value);else drafts.set(selectedId.value,copyDraft(reviewForm.value))}
    reviewForm.value=copyDraft(drafts.get(id)||blank());reviewError.value='';receipt.value=null;activeDetailTab.value='original'
  }
  const ticket=++detailSequence;selectedId.value=id;if(!afterWrite)detail.value=null;detailLoading.value=true;detailError.value='';try{const response=await getAdminAppeal(id);if(!alive||ticket!==detailSequence)return;if(!validAppealDetail(response.data)||response.data.id!==id||!Number.isSafeInteger(response.data.subject?.id))throw new Error('管理申诉详情返回不完整');detail.value=response.data;if(afterWrite){readPending.value=false;reviewForm.value=blank()}}catch(failure){if(alive&&ticket===detailSequence)detailError.value=(afterWrite?'审核已保存，详情读取失败，请只重试读取，不要重新审核：':'')+failure.message}finally{if(alive&&ticket===detailSequence)detailLoading.value=false}}
async function review(){if(reviewing.value||readPending.value||detailLoading.value||detailError.value||detail.value?.status!=='submitted')return
  let intent;try{intent=reviewIntent(reviewForm.value,detail.value.version)}catch(failure){reviewError.value=failure.message;return}
  const id=detail.value.id;reviewing.value=true;reviewError.value='';receipt.value=null
  try {
    const value = await reviewDialog.value.run(id, intent)
    if (!alive || !value) return
    receipt.value = value
    drafts.delete(id)
    if (selectedId.value === id) reviewForm.value = blank()
    readPending.value = true
    detail.value = value.appeal
    const listRefresh = loadList(true).then(refreshed => {
      if (alive && !refreshed) emit('reviewed')
    })
    await Promise.all([openDetail(id, { afterWrite: true }), listRefresh])
  }
  catch(failure){if(alive)reviewError.value=failure.message}
  finally{if(alive)reviewing.value=false}
}
function refreshDetail(){return openDetail(selectedId.value,{afterWrite:readPending.value})}
function closeDetail(){
  if(reviewing.value||readPending.value)return
  if(selectedId.value!==null){
    if(receipt.value?.appeal.id===selectedId.value)drafts.delete(selectedId.value)
    else drafts.set(selectedId.value,copyDraft(reviewForm.value))
  }
  detailSequence++;selectedId.value=null;detail.value=null;detailError.value='';detailLoading.value=false;reviewError.value='';receipt.value=null
}
function openSource(kind,id,eventId){
  if(reviewing.value||readPending.value)return
  closeDetail()
  if(kind==='reservation')emit('open-reservation',id)
  else emit('open-complaint',id,eventId)
}
onMounted(loadList);onBeforeUnmount(()=>{drafts.clear();alive=false;listSequence++;detailSequence++});defineExpose({loadList,openDetail})
</script>
<template>
  <section class="appeal-management">
    <section class="card">
      <div class="card-title-row"><h3>申诉待办</h3><SButton size="sm" :loading="loading" @click="loadList(true)">刷新</SButton></div>
      <RecordFilters v-model="filters" :fields="fields" split-dates :disabled="loading||reviewing||readPending" @apply="loadList(false)"/>
      <p v-if="loading" role="status">正在读取管理申诉列表…</p>
      <SBanner v-else-if="error" type="error" :title="error"><SButton @click="loadList">重试查询</SButton></SBanner>
      <div class="record-box">
        <template v-if="loaded&&items.length">
          <section v-for="item in items" :key="item.id" class="appeal-item">
            <AppealSummaryRecord :record="item" />
            <div class="record-actions">
              <SButton size="sm" :disabled="reviewing||readPending" @click="openDetail(item.id)">查看原件和进度</SButton>
            </div>
          </section>
        </template>
        <SEmpty v-else-if="loaded&&!error" description="当前条件暂无申诉"/>
        <p v-else-if="!loaded&&!loading&&!error">尚未读取管理申诉。</p>
      </div>
      <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="loading||reviewing||readPending" @page="loadList(true,$event)"/>
    </section>
    <SDialog :model-value="!!selectedId" :title="selectedId?`管理详情 · 申诉 #${selectedId}`:'管理详情'" width="1000px" :show-close="!reviewing&&!readPending" :close-on-click-modal="!reviewing&&!readPending" :close-on-escape="!reviewing&&!readPending" @update:model-value="value=>{if(!value)closeDetail()}">
      <div class="detail-stack">
        <p v-if="detailLoading" role="status">正在鉴权读取原申诉与材料…</p>
        <SBanner v-else-if="detailError" type="error" :title="detailError"/>
        <template v-if="detail&&!detailLoading&&!detailError">
          <div class="detail-tabs" role="tablist" aria-label="申诉详情分类">
            <button type="button" role="tab" :aria-selected="activeDetailTab==='original'" :class="{active:activeDetailTab==='original'}" @click="activeDetailTab='original'">申诉原件</button>
            <button type="button" role="tab" :aria-selected="activeDetailTab==='progress'" :class="{active:activeDetailTab==='progress'}" @click="activeDetailTab='progress'">审核进度</button>
          </div>
          <div v-show="activeDetailTab==='original'" class="detail-section original-tab">
            <section class="record-section request-info">
              <h4>申诉信息</h4>
              <div class="record-meta ruled">
                <div><span>申诉编号</span><b>申诉 #{{ detail.id }}</b></div>
                <div><span>申诉人</span><b>{{ subjectText(detail.subject) }}</b></div>
                <div><span>当前状态</span><b>{{ appealStatuses[detail.status] || detail.status }}</b></div>
                <div><span>提交时间</span><b>{{ formatCampusDateTime(detail.submitted_at) }}</b></div>
                <div><span>申诉说明</span><b class="source-reason">{{ detail.description }}</b></div>
              </div>
            </section>
            <section class="record-section request-info">
              <h4>违规记录与原申诉期限</h4>
              <div class="record-meta ruled">
                <div><span>违规记录</span><b>违规 #{{ detail.violation_id }} · {{ violationLabels[detail.violation_snapshot.type] || detail.violation_snapshot.type }} · {{ detail.violation_snapshot.source === 'manual' ? '管理员登记' : '系统登记' }} · 提交时{{ detail.violation_snapshot.status === 'active' ? '有效' : detail.violation_snapshot.status === 'revoked' ? '已撤销' : detail.violation_snapshot.status }}</b></div>
                <div><span>发生时间</span><b>{{ formatCampusDateTime(detail.violation_snapshot.occurred_at) }}</b></div>
                <div><span>登记时间</span><b>{{ formatCampusDateTime(detail.violation_snapshot.registered_at) }}</b></div>
                <div><span>公开事实依据</span><b class="source-reason">{{ detail.violation_snapshot.reason }}</b></div>
                <div v-if="detail.violation_snapshot.source !== 'manual' && detail.violation_snapshot.reservation_id"><span>关联预约</span><b>预约 #{{ detail.violation_snapshot.reservation_id }}</b></div>
                <div><span>原通知时间</span><b>{{ formatCampusDateTime(detail.notification_basis.notified_at) }}</b></div>
                <div><span>原申诉截止</span><b>{{ formatCampusDateTime(detail.notification_basis.deadline) }}</b></div>
              </div>
            </section>
            <section v-if="detail.attachments.length" class="record-section request-info">
              <h4>申诉照片（{{ detail.attachments.length }} 张）</h4>
              <div class="attachments">
                <ProtectedAttachment v-for="attachment in detail.attachments" :key="attachment.id" :attachment="attachment" :load-content="getAppealAttachment" />
              </div>
            </section>
          </div>
          <div v-show="activeDetailTab==='progress'" class="detail-section progress-tab">
            <section class="detail-section">
              <h4>审核处理</h4>
              <p v-if="detail.status!=='submitted'" class="muted">当前申诉已处理，没有可执行的审核动作。</p>
              <p v-else>正在等待审核。审核期间，已有的预约限制仍然有效。</p>
              <form v-if="detail.status==='submitted'" class="review-form" @submit.prevent="review">
                <h4>审核本申诉</h4>
                <p>7天是申请提交期，已经及时提交的待审记录不因此失效。公开理由供本人查看，私有核实依据单独保留。</p>
                <label>审核决定<SSelect v-model="reviewForm.decision" :options="[{value:'approved',label:'同意申诉'},{value:'rejected',label:'驳回申诉'}]" :disabled="reviewing||readPending"/></label>
                <label>公开审核理由<SInput v-model="reviewForm.reason" type="textarea" maxlength="1000" :disabled="reviewing||readPending"/></label>
                <label>管理私有核实依据<SInput v-model="reviewForm.verification_note" type="textarea" maxlength="2000" :disabled="reviewing||readPending" placeholder="填写核实依据"/></label>
                <label><span><input v-model="reviewForm.facts_confirmed" type="checkbox" :disabled="reviewing||readPending"/> 管理员自报已核实审核依据</span></label>
                <SButton type="submit" variant="primary" :disabled="reviewing||readPending">只读预览审核影响</SButton>
              </form>
            </section>
            <section v-if="detail.review" class="record-section request-info">
              <h4>审核结果</h4>
              <div class="record-meta ruled">
                <div><span>审核结果</span><b>{{ detail.review.decision === 'approved' ? '同意申诉' : detail.review.decision === 'rejected' ? '驳回申诉' : detail.review.decision }}</b></div>
                <div><span>公开审核理由</span><b class="source-reason">{{ detail.review.reason }}</b></div>
                <div><span>审核时间</span><b>{{ formatCampusDateTime(detail.review.reviewed_at) }}</b></div>
                <div><span>审核人</span><b>{{ detail.review.reviewer_display_name || '未提供' }}</b></div>
                <div><span>违规处理</span><b>{{ ({ revoked: '这条违规已撤销', already_revoked: '这条违规此前已撤销', unchanged: '这条违规的状态保持原样' })[detail.review.violation_action] || detail.review.violation_action }}</b></div>
              </div>
            </section>
            <section class="record-section request-info">
              <h4>管理核查来源（当前）</h4>
              <template v-if="detail.management_context?.violation">
                <div class="record-meta ruled">
                  <div><span>当前违规</span><b>违规 #{{ detail.management_context.violation.id }} · {{ violationLabels[detail.management_context.violation.type] || detail.management_context.violation.type }} · {{ detail.management_context.violation.source === 'manual' ? '管理员核实后登记' : detail.management_context.violation.source === 'automatic' ? '系统自动事件' : detail.management_context.violation.source }} · 当前{{ detail.management_context.violation.status === 'active' ? '有效' : detail.management_context.violation.status === 'revoked' ? '已撤销' : detail.management_context.violation.status }}</b></div>
                  <div><span>主体账号</span><b>#{{ detail.management_context.violation.user_id }}</b></div>
                  <div><span>发生时间</span><b>{{ formatCampusDateTime(detail.management_context.violation.occurred_at) }}</b></div>
                  <div><span>登记时间</span><b>{{ formatCampusDateTime(detail.management_context.violation.registered_at) }}</b></div>
                  <div><span>公开事实依据</span><b class="source-reason">{{ detail.management_context.violation.reason }}</b></div>
                  <div v-if="detail.management_context.violation.registrant_id"><span>登记人账号</span><b>#{{ detail.management_context.violation.registrant_id }}</b></div>
                </div>
                <div class="row-actions">
                  <SButton v-if="detail.management_context.violation.reservation_id" size="sm" :disabled="reviewing||readPending" @click="openSource('reservation',detail.management_context.violation.reservation_id)">查看预约 #{{ detail.management_context.violation.reservation_id }}</SButton>
                  <SButton v-if="detail.management_context.source_complaint_id" size="sm" :disabled="reviewing||readPending" @click="openSource('complaint',detail.management_context.source_complaint_id)">查看工单 {{ complaintNumber(detail.management_context.source_complaint_id) }}</SButton>
                  <SButton v-if="detail.management_context.source_complaint_id && detail.management_context.violation.source_event_id" size="sm" :disabled="reviewing||readPending" @click="openSource('complaint',detail.management_context.source_complaint_id,detail.management_context.violation.source_event_id)">查看核实记录</SButton>
                </div>
              </template>
              <p v-else>管理来源未返回，请刷新。</p>
            </section>
            <section v-if="detail.current_eligibility" class="record-section request-info">
              <h4>当前能否预约</h4>
              <p>{{ detail.current_eligibility.can_book ? '可以预约新座位。' : eligibilityText(detail.current_eligibility) }}</p>
              <RestrictionRecord v-for="item in detail.current_eligibility.active_restrictions" :key="item.id" :record="item" summary-only />
            </section>
            <section v-if="detail.review?.automatic_recalculations?.length" class="record-section request-info">
              <h4>预约限制调整详情</h4>
              <AppealRecalculationSummary :items="detail.review.automatic_recalculations" />
            </section>
            <section v-if="detail.review" class="record-section request-info">
              <h4>管理私有审核依据</h4>
              <div class="record-meta ruled">
                <div><span>私有审核依据</span><b class="source-reason">{{ detail.review.verification_note }}</b></div>
                <div><span>管理员核实自报</span><b>{{ detail.review.facts_confirmed === true ? '已确认' : '未提供' }}</b></div>
              </div>
            </section>
            <section class="timeline-section">
              <h4>进度时间线</h4>
              <p v-if="!detail.events.length" class="muted">尚无处理记录。</p>
              <ol v-else class="appeal-timeline">
                <li v-for="event in detail.events" :key="`${event.type}:${event.id}`">
                  <div class="timeline-time"><strong>{{ timelineTime(event.occurred_at) }}</strong><span>{{ timelineDate(event.occurred_at) }}</span></div>
                  <div class="timeline-rail" aria-hidden="true"><span></span></div>
                  <article class="timeline-content">
                    <div class="timeline-head"><span class="timeline-badge">{{ event.type === 'submitted' ? '已提交' : appealStatuses[event.type] || event.type }}</span><span class="cell-dim">{{ event.actor_display_name || '记录人未提供' }} · {{ formatCampusDateTime(event.occurred_at) }}</span></div>
                    <p v-if="event.reason" class="source-reason">{{ event.reason }}</p>
                  </article>
                </li>
              </ol>
            </section>
          </div>
        </template>
      </div>
      <template #footer>
        <SButton :loading="detailLoading" :disabled="reviewing" @click="refreshDetail">刷新原件</SButton>
        <SButton :disabled="reviewing||readPending" @click="closeDetail">关闭</SButton>
      </template>
    </SDialog>
    <SBanner v-if="reviewError" type="error" :title="reviewError"/>
    <section v-if="receipt&&receipt.appeal.id===selectedId" class="card">
      <p>申诉#{{receipt.appeal.id}}审核已保存：{{appealStatuses[receipt.appeal.status]||receipt.appeal.status}}；以真实结果和当前资格为准，不恢复原预约。</p>
      <p v-if="readPending">最新详情尚未读成功，仅重试读取，不重新审核。</p>
      <AppealRecord v-if="readPending" :record="receipt.appeal"/>
    </section>
    <AppealReviewConfirm ref="reviewDialog"/>
  </section>
</template>
<style scoped>
.record-box{border:1px solid var(--border);border-radius:var(--r-lg);padding:16px;display:grid;gap:12px;min-height:120px;min-width:0}
.appeal-management,.appeal-management>.card{display:grid;gap:16px;min-width:0;overflow-wrap:anywhere}
.detail-stack{display:grid;gap:20px;min-width:0}
.detail-stack>p{margin:0}
.detail-tabs{display:flex;gap:6px;border-bottom:1px solid var(--border);margin:0 0 2px}
.detail-tabs button{border:0;background:transparent;color:var(--text-3);padding:8px 16px;font:inherit;font-weight:600;border-bottom:2px solid transparent;cursor:pointer}
.detail-tabs button.active{color:var(--primary-active);border-bottom-color:var(--primary)}
.detail-section{display:grid;gap:16px;min-width:0}
.detail-section>p{margin:0}
.progress-tab>section>h4{margin:0;padding:7px 12px;border-radius:var(--r-sm);background:var(--surface-2);font-size:15px;color:var(--text-1)}
.request-info{display:grid;gap:8px}
.request-info h4{margin:0;padding:7px 12px;border-radius:var(--r-sm);background:var(--surface-2);font-size:15px;color:var(--text-1)}
.request-info .record-meta>div{display:flex;justify-content:space-between;gap:24px;padding:8px 0}
.request-info .record-meta>div>span{color:var(--text-1);font-weight:600;font-size:14px;flex:0 0 auto}
.request-info .record-meta b{font-weight:400;text-align:right;overflow-wrap:anywhere}
.attachments{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))}
.review-form{display:grid;gap:16px;padding:14px;background:var(--surface-2);border-radius:var(--r-md)}
.review-form h4{margin:0;font-size:15px;color:var(--text-1)}
.review-form label{display:grid;gap:8px}
.row-actions{display:flex;gap:10px;flex-wrap:wrap}
.source-reason{white-space:pre-wrap;overflow-wrap:anywhere}
.cell-dim{color:var(--text-3);font-size:var(--fs-caption)}
.timeline-section{display:grid;gap:10px;min-width:0}
.timeline-section>h4{margin:0;padding:7px 12px;border-radius:var(--r-sm);background:var(--surface-2);font-size:15px;color:var(--text-1)}
.appeal-timeline{list-style:none;margin:0;padding:0}
.appeal-timeline>li{display:grid;grid-template-columns:56px 18px minmax(0,1fr);gap:10px;padding-bottom:18px}
.appeal-timeline>li:last-child{padding-bottom:0}
.timeline-time{display:grid;gap:2px;text-align:right;align-content:start;padding-top:1px;font-variant-numeric:tabular-nums}
.timeline-time strong{font-size:14px;color:var(--text-1)}
.timeline-time span{font-size:11px;color:var(--text-3)}
.timeline-rail{position:relative;display:flex;justify-content:center}
.timeline-rail::before{content:"";position:absolute;top:14px;bottom:-18px;width:2px;background:var(--border)}
.appeal-timeline>li:last-child .timeline-rail::before{display:none}
.timeline-rail span{width:10px;height:10px;border-radius:50%;background:var(--primary);margin-top:5px;position:relative;z-index:1;box-shadow:0 0 0 3px var(--surface)}
.timeline-content{display:grid;gap:6px;min-width:0;padding:12px;background:var(--surface-2);border-radius:var(--r-md);overflow-wrap:anywhere}
.timeline-head{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.timeline-badge{display:inline-block;padding:2px 10px;border-radius:999px;background:var(--surface);border:1px solid var(--border);font-size:12px;color:var(--text-2)}
.timeline-content p{margin:0;line-height:1.55}
.management-context{display:grid;gap:12px;padding:14px;background:var(--surface-2);border-radius:var(--r-md)}
.record-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:16px}
@media(max-width:560px){.appeal-timeline>li{grid-template-columns:48px 14px minmax(0,1fr);gap:6px}.timeline-content{padding:10px}.request-info .record-meta>div{gap:12px}}
</style>
