<script setup>
import { onBeforeUnmount, watch } from 'vue'
import { getCampusComplaintPhoto, getCampusComplaintThumbnail, getComplaint, withdrawComplaint, confirmComplaintFeedback, objectComplaintFeedback, respondComplaintFeedback, updateComplaintVisibility } from '../api/complaint'
import { useServiceTargetClock } from '../composables/useServiceTargetClock.js'
import { visibilityLabels } from '../composables/complaintVisibility.js'
import { confirmDialog } from '../components/ui/feedback'
import ComplaintRecord from '../components/ComplaintRecord.vue'
import ComplaintCampusCard from '../components/ComplaintCampusCard.vue'
import ComplaintVisibilityFields from '../components/ComplaintVisibilityFields.vue'
import SButton from '../components/ui/SButton.vue'
import SInput from '../components/ui/SInput.vue'
import SBanner from '../components/ui/SBanner.vue'
import SDialog from '../components/ui/SDialog.vue'
import { useComplaintDetail } from '../composables/useComplaintDetail.js'

const props = defineProps({ id: { type: [String, Number], required: true } })
const {
  record,
  loading,
  error,
  description,
  submitting,
  unknown,
  readPending,
  pending,
  actionError,
  writeNotice,
  visibilityDraft,
  visibilityPreview,
  visibilityError,
  responseDialogOpen,
  responseOutcome,
  responseRating,
  actions,
  busy,
  currentVisibility,
  publicationCategory,
  publicationRoom,
  actionLabels,
  targetClock,
  load,
  act,
  openResponseDialog,
  closeResponseDialog,
  retryUnknown,
  refresh,
  editVisibility,
  cancelVisibility,
  saveVisibility,
  confirmVisibility,
  onIdChange,
  dispose
} = useComplaintDetail({
  props,
  getComplaint,
  withdrawComplaint,
  confirmComplaintFeedback,
  objectComplaintFeedback,
  respondComplaintFeedback,
  updateComplaintVisibility,
  confirmDialog,
  useServiceTargetClock,
  crypto
})

watch(() => props.id, onIdChange, { immediate: true })
onBeforeUnmount(dispose)
</script>
<template>
  <div class="page-view complaint-detail">
    <header class="view-heading" data-page-title>
      <h1>求助与投诉详情</h1>
      <RouterLink to="/complaints">返回投诉列表</RouterLink>
    </header>
    <section class="card">
      <p v-if="loading" role="status">正在查看处理进度…</p>
      <SBanner v-if="error" type="error" :title="error">
        <SButton :disabled="submitting || unknown" @click="refresh">{{ readPending ? '查看最新进度' : '重新加载详情' }}</SButton>
      </SBanner>
      <SBanner v-if="actionError && !responseDialogOpen" :type="unknown ? 'warning' : 'error'" :title="actionError">
        <SButton v-if="unknown" :loading="submitting" @click="retryUnknown">重试上次操作</SButton>
      </SBanner>
      <SBanner v-if="writeNotice" type="success" :title="writeNotice" />
      <ComplaintRecord v-if="record && !loading" :record="record" :view="{ targetProgress: targetClock.progress(record), compact: true }" />
      <section v-if="record && !loading" class="owner-visibility" aria-label="可见范围">
        <div class="visibility-heading">
          <div><h3>可见范围</h3><p class="muted">{{ visibilityLabels[visibilityDraft ? visibilityDraft.visibility : currentVisibility] }}</p></div>
          <div class="visibility-actions">
            <template v-if="visibilityDraft && record.status !== 'withdrawn'">
              <SButton type="button" variant="primary" :loading="submitting" :disabled="busy || !!error" @click="saveVisibility()">{{ visibilityDraft.visibility === 'campus' ? '预览并保存' : '保存' }}</SButton>
              <SButton type="button" :disabled="busy" @click="cancelVisibility">取消</SButton>
            </template>
            <SButton v-else-if="!visibilityDraft && record.status !== 'withdrawn'" size="sm" :disabled="busy || !!error" @click="editVisibility">修改可见范围</SButton>
          </div>
        </div>
        <ComplaintCampusCard v-if="!visibilityDraft && currentVisibility === 'campus' && record.public_summary"
          :key="`published:${record.version}`"
          :content="{ roomName: publicationRoom, category: publicationCategory, status: record.status, summary: record.public_summary, details: record.public_details, photoIds: record.public_attachment_ids }"
          :media="{ loadPhoto: getCampusComplaintPhoto, loadThumbnail: getCampusComplaintThumbnail }" />
        <form v-if="visibilityDraft && record.status !== 'withdrawn'" class="owner-visibility" @submit.prevent="saveVisibility">
          <SBanner v-if="visibilityError" type="error" :title="visibilityError" />
          <ComplaintVisibilityFields v-model:visibility="visibilityDraft.visibility" v-model:summary="visibilityDraft.summary"
            v-model:details="visibilityDraft.details" v-model:selected-photo-ids="visibilityDraft.photoIds"
            v-model:preview-open="visibilityPreview"
            :content="{ roomName: publicationRoom, category: publicationCategory, status: record.status, photos: record.attachments }"
            :options="{ disabled: busy || !!error, confirmLabel: '确认公开并保存', hideLegend: true }"
            @confirm="confirmVisibility" />
        </form>
      </section>
      <section v-if="record && !loading && !error && actions.length" class="owner-actions">
        <SButton v-if="actions.includes('withdraw')" :disabled="busy" @click="act('withdraw')">{{ actionLabels.withdraw }}</SButton>
        <SButton v-if="actions.includes('confirm')" variant="primary" :disabled="busy" @click="act('confirm')">{{ actionLabels.confirm }}</SButton>
        <SButton v-if="actions.includes('respond')" variant="primary" :disabled="busy" @click="openResponseDialog">反馈处理结果</SButton>
        <template v-if="actions.includes('object')">
          <label>异议说明<SInput v-model="description" type="textarea" maxlength="2000" :rows="4" :disabled="busy" placeholder="请说明哪里还需要处理，最多 2000 字" /></label>
          <SButton :disabled="busy" @click="act('object')">{{ actionLabels.object }}</SButton>
        </template>
      </section>
      <SDialog :model-value="responseDialogOpen" title="反馈处理结果" width="560px" @update:model-value="value=>{if(!value)closeResponseDialog()}">
        <section v-if="record?.current_feedback" class="response-form">
          <p class="muted">请告诉我们本次处理是否解决了问题。七天内可以反馈，稍后也能从工单详情再次打开。</p>
          <div class="response-result"><b>处理结果</b><p>{{ record.current_feedback.result }}</p><b>处理说明</b><p>{{ record.current_feedback.basis }}</p></div>
          <fieldset :disabled="busy"><legend>问题目前是否已解决</legend>
            <label><input v-model="responseOutcome" type="radio" value="resolved" name="complaint-response-outcome" /> 已解决</label>
            <label><input v-model="responseOutcome" type="radio" value="unresolved" name="complaint-response-outcome" /> 仍未解决</label>
          </fieldset>
          <fieldset v-if="responseOutcome==='resolved'" :disabled="busy"><legend>处理体验评分（可跳过）</legend>
            <label><input v-model="responseRating" type="radio" :value="null" name="complaint-response-rating" /> 不评分</label>
            <label v-for="star in 5" :key="star"><input v-model="responseRating" type="radio" :value="star" name="complaint-response-rating" /> {{ star }} 星</label>
          </fieldset>
          <label v-if="responseOutcome==='unresolved'">还需要处理什么<SInput v-model="description" type="textarea" maxlength="2000" :rows="4" :disabled="busy" placeholder="写明尚未解决的部分" /></label>
          <SBanner v-if="actionError" :type="unknown ? 'warning' : 'error'" :title="actionError" />
        </section>
        <template #footer>
          <SButton v-if="unknown" :loading="submitting" @click="retryUnknown">以原请求核对结果</SButton>
          <SButton :disabled="busy" @click="closeResponseDialog">稍后再说</SButton>
          <SButton variant="primary" :disabled="busy||!responseOutcome" :loading="submitting" @click="act('respond')">提交反馈</SButton>
        </template>
      </SDialog>
      <div v-if="record && !error && !unknown && !loading">
        <SButton size="sm" :disabled="submitting" @click="refresh">查看最新进度</SButton>
      </div>
    </section>
  </div>
</template>
<style scoped>
.complaint-detail { max-width: 1100px; }
.complaint-detail > .card { display: grid; gap: 16px; min-width: 0; }
.owner-actions { display: grid; justify-items: start; gap: 16px; min-width: 0; width: 100%; }
.owner-actions label { display: grid; gap: 8px; width: 100%; }
.response-form { display: grid; gap: 16px; }
.response-form fieldset { display: flex; flex-wrap: wrap; gap: 12px 18px; min-width: 0; margin: 0; padding: 12px; border: 1px solid var(--border); border-radius: var(--r-md); }
.response-form legend { padding: 0 5px; font-weight: 600; }
.response-form fieldset label { display: inline-flex; align-items: center; gap: 6px; }
.response-result { display: grid; gap: 6px; padding: 12px; border-radius: var(--r-md); background: var(--surface-2); }
.response-result p { white-space: pre-wrap; }
.owner-visibility { display: grid; gap: 12px; min-width: 0; width: 100%; }
.visibility-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.visibility-heading p { margin: 4px 0 0; }
.visibility-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-left: auto; }
</style>
