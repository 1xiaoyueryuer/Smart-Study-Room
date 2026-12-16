<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import {onBeforeUnmount,onMounted,ref} from 'vue'
import {listAdminAppeals,getAdminAppeal} from '../../api/appeal'
import { complaintNumber } from '../../composables/complaintForm.js'
import {validAppealDetail,violationLabels,appealStatuses,reviewIntent} from '../../composables/appealForm.js'
import AppealReviewConfirm from './AppealReviewConfirm.vue'
import SInput from '../ui/SInput.vue'
import AppealRecord from '../AppealRecord.vue'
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
    <SDialog :model-value="!!selectedId" :title="selectedId?`管理申诉详情#${selectedId}`:'申诉详情'" width="960px" :show-close="!reviewing&&!readPending" :close-on-click-modal="!reviewing&&!readPending" :close-on-escape="!reviewing&&!readPending" @update:model-value="value=>{if(!value)closeDetail()}">
      <p v-if="detailLoading" role="status">正在鉴权读取原申诉与材料…</p>
      <SBanner v-else-if="detailError" type="error" :title="detailError"/>
      <template v-if="detail&&!detailLoading&&!detailError">
        <div class="detail-tabs" role="tablist" aria-label="管理申诉详情分类">
          <button type="button" role="tab" :aria-selected="activeDetailTab==='original'" :class="{active:activeDetailTab==='original'}" @click="activeDetailTab='original'">申诉原件</button>
          <button type="button" role="tab" :aria-selected="activeDetailTab==='progress'" :class="{active:activeDetailTab==='progress'}" @click="activeDetailTab='progress'">审核进度</button>
        </div>
        <div v-show="activeDetailTab==='original'" class="detail-section original-tab">
          <p>申诉人：#{{detail.subject.id}} {{detail.subject.real_name}} / {{detail.subject.username}} · {{detail.subject.campus_id||'校园编号未登记'}} · {{detail.subject.role==='staff'?'教职工':detail.subject.role==='student'?'学生':'管理员'}} · {{detail.subject.status==='active'?'启用':'停用'}}</p>
          <AppealRecord :record="detail" section="original" />
        </div>
        <div v-show="activeDetailTab==='progress'" class="detail-section progress-tab">
          <section class="management-context">
          <h4>管理核查来源（当前）</h4>
          <template v-if="detail.management_context?.violation">
            <p>当前违规#{{detail.management_context.violation.id}} · 主体账号#{{detail.management_context.violation.user_id}} · {{violationLabels[detail.management_context.violation.type]||detail.management_context.violation.type}} · {{detail.management_context.violation.source==='manual'?'管理员核实后登记':detail.management_context.violation.source==='automatic'?'系统自动事件':detail.management_context.violation.source}} · 当前{{detail.management_context.violation.status==='active'?'有效':detail.management_context.violation.status==='revoked'?'已撤销':detail.management_context.violation.status}}</p>
            <p>发生：{{ formatCampusDateTime(detail.management_context.violation.occurred_at) }}；登记：{{ formatCampusDateTime(detail.management_context.violation.registered_at) }}</p>
            <p class="source-reason">当前公开事实依据：{{detail.management_context.violation.reason}}</p>
            <div class="row-actions">
              <SButton v-if="detail.management_context.violation.reservation_id" size="sm" :disabled="reviewing||readPending" @click="openSource('reservation',detail.management_context.violation.reservation_id)">查看预约 #{{detail.management_context.violation.reservation_id}}</SButton>
              <SButton v-if="detail.management_context.source_complaint_id" size="sm" :disabled="reviewing||readPending" @click="openSource('complaint',detail.management_context.source_complaint_id)">查看工单 {{complaintNumber(detail.management_context.source_complaint_id)}}</SButton>
              <SButton v-if="detail.management_context.source_complaint_id && detail.management_context.violation.source_event_id" size="sm" :disabled="reviewing||readPending" @click="openSource('complaint',detail.management_context.source_complaint_id,detail.management_context.violation.source_event_id)">查看核实记录</SButton>
            </div>
            <p v-if="detail.management_context.violation.registrant_id">登记人账号 #{{detail.management_context.violation.registrant_id}}</p>
          </template>
          <p v-else>管理来源未返回，请刷新。</p>
        </section>
          <AppealRecord :record="detail" section="progress" />
          <section v-if="detail.review">
          <p class="source-reason">管理私有审核依据：{{detail.review.verification_note}}</p>
          <p>管理员核实自报：{{detail.review.facts_confirmed===true?'已确认':'未提供'}}</p>
        </section>
        <form v-if="detail.status==='submitted'" class="review-form" @submit.prevent="review">
          <h4>审核本申诉</h4>
          <p>7天是申请提交期，已经及时提交的待审记录不因此失效。公开理由供本人查看，私有核实依据单独保留。</p>
          <label>审核决定<SSelect v-model="reviewForm.decision" :options="[{value:'approved',label:'同意申诉'},{value:'rejected',label:'驳回申诉'}]" :disabled="reviewing||readPending"/></label>
          <label>公开审核理由<SInput v-model="reviewForm.reason" type="textarea" maxlength="1000" :disabled="reviewing||readPending"/></label>
          <label>管理私有核实依据<SInput v-model="reviewForm.verification_note" type="textarea" maxlength="2000" :disabled="reviewing||readPending" placeholder="填写核实依据"/></label>
          <label><span><input v-model="reviewForm.facts_confirmed" type="checkbox" :disabled="reviewing||readPending"/> 管理员自报已核实审核依据</span></label>
          <SButton type="submit" variant="primary" :disabled="reviewing||readPending">只读预览审核影响</SButton>
        </form>
        </div>
      </template>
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
.detail-tabs{display:flex;gap:6px;border-bottom:1px solid var(--border);margin:0 0 2px}
.detail-tabs button{border:0;background:transparent;color:var(--text-3);padding:8px 16px;font:inherit;font-weight:600;border-bottom:2px solid transparent;cursor:pointer}
.detail-tabs button.active{color:var(--primary-active);border-bottom-color:var(--primary)}
.detail-tabs button[aria-selected="true"]{color:var(--primary-active);border-bottom-color:var(--primary)}
.detail-section{display:grid;gap:16px;min-width:0}
.detail-section>p{margin:0}
.review-form{display:grid;gap:16px}
.review-form label{display:grid;gap:8px}
.management-context{display:grid;gap:12px;padding:14px;background:var(--surface-2);border-radius:var(--r-md)}
.source-reason{white-space:pre-wrap}
.record-actions{display:flex;gap:10px;flex-wrap:wrap;align-items:center;margin-top:16px}
</style>
