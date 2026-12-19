<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import {onBeforeUnmount} from 'vue'
import {previewAppealReview,confirmAppealReview} from '../../api/appeal'
import {validAppealDetail,appealStatuses} from '../../composables/appealForm.js'
import {validEligibility} from '../../composables/restrictionForm.js'
import AppealRecalculationSummary from '../AppealRecalculationSummary.vue'
import RestrictionRecord from '../RestrictionRecord.vue'
import SDialog from '../ui/SDialog.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import { useAppealReviewConfirm } from '../../composables/useAppealReviewConfirm.js'
const {
  visible,loading,submitting,unknown,stale,preview,error,operationId,targetId,locked,
  run,loadPreview,confirm,cancel,dispose
}=useAppealReviewConfirm({previewAppealReview,confirmAppealReview,validAppealDetail,validEligibility,crypto})
onBeforeUnmount(()=>{dispose()})
defineExpose({run})
</script>
<template><SDialog :model-value="visible" title="审核影响预览与确认" width="940px" :show-close="!locked" :close-on-click-modal="!locked" :close-on-escape="!locked" @update:model-value="value=>{if(!value)cancel()}"><section class="review-preview"><p v-if="unknown" role="status">结果未确认，请用原操作ID核对。</p><p v-else-if="submitting" role="status">正在提交审核，请等待真实回执。</p><p v-else role="status">当前仅预览，尚未执行审核或纠错。</p><p v-if="loading" role="status">正在核对审核内容…</p><SBanner v-if="error" type="error" :title="error" /><template v-if="preview&&!loading"><h4>申诉#{{targetId}} · {{preview.normalized_intent.decision==='approved'?'拟同意申诉':'拟驳回申诉'}}</h4><p class="reason">公开审核理由：{{preview.normalized_intent.reason}}</p><p class="reason">管理私有核实依据：{{preview.normalized_intent.verification_note}}</p><p>依据由管理员自报；审核不受提交期限制。</p><p>违规#{{preview.violation_change.id}} · {{({revoked:'将撤销该违规',already_revoked:'已撤销，保留原撤销事实',unchanged:'保持原违规状态'})[preview.violation_change.action]||preview.violation_change.action}}。</p><AppealRecalculationSummary :items="preview.automatic_recalculations" preview /><h4>当前其他独立有效限制</h4><p v-if="!preview.other_active_restrictions.length">未列出其他有效限制；批准后资格以执行结果为准。</p><RestrictionRecord v-for="item in preview.other_active_restrictions" :key="item.id" :record="item" /><p v-if="preview.post_approval_recheck_required">批准后仍由服务端复核资格。</p><p>预览时刻{{ formatCampusDateTime(preview.server_now) }}（{{preview.campus_zone}}）；原版本{{preview.appeal_version}}；操作ID{{operationId}}</p><p v-if="stale">这是已失效预览，不能继续确认。</p></template></section><template #footer><SButton :disabled="locked" @click="cancel">返回原草稿</SButton><SButton :disabled="locked||loading" @click="loadPreview">重新预览</SButton><SButton variant="primary" :loading="submitting" :disabled="loading||stale||!preview" @click="confirm">{{unknown?'以原操作ID重试核对':'确认上述审核'}}</SButton></template></SDialog></template>
<style scoped>.review-preview{display:grid;gap:13px;min-width:0;overflow-wrap:anywhere}.reason{white-space:pre-wrap}</style>
