<script setup>
import { onBeforeUnmount, watch } from 'vue'
import { getCampusComplaintPhoto, getCampusComplaintThumbnail, getComplaint, withdrawComplaint, confirmComplaintFeedback, objectComplaintFeedback, updateComplaintVisibility } from '../api/complaint'
import { useServiceTargetClock } from '../composables/useServiceTargetClock.js'
import { visibilityLabels } from '../composables/complaintVisibility.js'
import { confirmDialog } from '../components/ui/feedback'
import ComplaintRecord from '../components/ComplaintRecord.vue'
import ComplaintCampusCard from '../components/ComplaintCampusCard.vue'
import ComplaintVisibilityFields from '../components/ComplaintVisibilityFields.vue'
import SButton from '../components/ui/SButton.vue'
import SInput from '../components/ui/SInput.vue'
import SBanner from '../components/ui/SBanner.vue'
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
  actions,
  busy,
  currentVisibility,
  publicationCategory,
  publicationRoom,
  actionLabels,
  targetClock,
  load,
  act,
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
      <SBanner v-if="actionError" :type="unknown ? 'warning' : 'error'" :title="actionError">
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
        <template v-if="actions.includes('object')">
          <label>异议说明<SInput v-model="description" type="textarea" maxlength="2000" :rows="4" :disabled="busy" placeholder="请说明哪里还需要处理，最多 2000 字" /></label>
          <SButton :disabled="busy" @click="act('object')">{{ actionLabels.object }}</SButton>
        </template>
      </section>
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
.owner-visibility { display: grid; gap: 12px; min-width: 0; width: 100%; }
.visibility-heading { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 10px; }
.visibility-heading p { margin: 4px 0 0; }
.visibility-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; margin-left: auto; }
</style>
