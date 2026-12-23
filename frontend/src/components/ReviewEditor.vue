<script setup>
import {onBeforeUnmount} from 'vue'
import {getMyReview,createMyReview,updateMyReview} from '../api/review'
import {reviewIntent,validReviewDetail,validReviewReceipt,reviewBlockedText} from '../composables/reviewForm.js'
import SDialog from './ui/SDialog.vue'
import SButton from './ui/SButton.vue'
import SInput from './ui/SInput.vue'
import SBanner from './ui/SBanner.vue'
import { useReviewEditor } from '../composables/useReviewEditor.js'
const emit = defineEmits(['saved'])
const {
  visible,target,detail,loading,submitting,error,receipt,pending,readPending,editing,stale,
  usageLabel,form,base,open,load,edit,adoptVersion,close,save,dispose
}=useReviewEditor({emit,getMyReview,createMyReview,updateMyReview,reviewIntent,validReviewDetail,validReviewReceipt,crypto})
onBeforeUnmount(()=>{dispose()})
defineExpose({open})
</script>
<template><SDialog :model-value="visible" @update:model-value="close" title="本人使用评价" width="560px" :show-close="!submitting&&!pending&&!readPending" :close-on-click-modal="!submitting&&!pending&&!readPending" :close-on-escape="!submitting&&!pending&&!readPending"><section class="review-editor"><h4>{{ usageLabel || `预约 #${target}` }}</h4><SBanner v-if="error" type="error" :title="error"/><p v-if="loading" role="status">正在加载评价…</p><p v-else-if="receipt && !readPending && !editing" role="status">评价已保存</p>
<template v-if="detail&&!loading"><section v-if="detail.review"><h4>当前本人评价 · {{detail.review.rating}}星</h4><p class="content">{{detail.review.content}}</p><section v-if="detail.review.admin_reply"><h4>管理回复</h4><p class="content">{{detail.review.admin_reply}}</p></section><section v-if="detail.review.hidden"><h4>该评价已隐藏</h4><p class="content">隐藏理由：{{detail.review.hidden_reason}}</p><p>本人仍可修改自己的评分和文字，修改不会自动恢复公开。</p></section><SButton v-if="!editing&&detail.eligibility.can_review" class="modify-btn" :disabled="submitting||!!pending||readPending" @click="edit">修改本人评价</SButton></section><p v-else-if="!detail.eligibility.can_review">{{reviewBlockedText(detail.eligibility.blocked_by)}}</p></template>
<form v-if="editing&&detail?.eligibility.can_review" @submit.prevent="save"><fieldset :disabled="loading||submitting||!!pending||readPending"><legend>评分（1至5星）</legend><div class="stars"><label v-for="star in 5" :key="star"><input v-model="form.rating" type="radio" :value="star" :name="'review-rating-'+target"/>{{star}}星</label></div></fieldset><label>评价文字<SInput v-model="form.content" type="textarea" maxlength="100" :disabled="loading||submitting||!!pending||readPending"/></label><p v-if="stale">当前版本或条件需重新核对；草稿保留，请先刷新核对当前记录后继续。</p><SButton v-if="stale&&detail&&!loading" type="button" :disabled="!!pending||readPending" @click="adoptVersion">核对当前版本并保留草稿继续编辑</SButton><SButton type="submit" variant="primary" :disabled="loading||submitting||readPending||stale||!!pending">{{base?'保存本人修改':'创建本人评价'}}</SButton></form><section v-if="pending"><p>提交结果尚需核对；保留原目标、评分、文字和操作标识，仅主动按原请求核对。</p><SButton variant="primary" :disabled="submitting" @click="save">按原请求核对评价</SButton></section><SButton v-if="readPending||stale" :disabled="loading||submitting" @click="load">{{readPending?'重试读取已保存评价':'刷新当前评价和资格'}}</SButton></section></SDialog></template>
<style scoped>.review-editor,.review-editor form,.review-editor form>label{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere}.review-editor fieldset{display:grid;gap:12px;border:none;padding:0;margin:0;min-width:0}.review-editor fieldset legend{padding:0}.review-editor .stars{display:flex;flex-wrap:wrap;gap:15px}.review-editor .modify-btn{margin-top:8px}.content{white-space:pre-wrap}</style>
