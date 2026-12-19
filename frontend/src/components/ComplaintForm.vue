<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import { createComplaint, getComplaint, getComplaintAttachment, getComplaintRoomSeats, uploadComplaintAttachment } from '../api/complaint'
import { getRooms } from '../api/room'
import { getReservation, listMyReservations } from '../api/reservation'
import { complaintStatuses, reservationStatuses, complaintNumber } from '../composables/complaintForm.js'
import { checkinDeadlineOf } from '../composables/checkinDeadline.js'
import { useEvidenceUploadQueue } from '../composables/useEvidenceUploadQueue.js'
import { useComplaintForm } from '../composables/useComplaintForm.js'
import EvidenceUploadQueue from './EvidenceUploadQueue.vue'
import ComplaintRecord from './ComplaintRecord.vue'
import ComplaintVisibilityFields from './ComplaintVisibilityFields.vue'
import ComplaintSeatPicker from './ComplaintSeatPicker.vue'
import ComplaintReceiptPanel from './ComplaintReceiptPanel.vue'
import ComplaintLocationFields from './ComplaintLocationFields.vue'
import SInput from './ui/SInput.vue'
import SSelect from './ui/SSelect.vue'
import SButton from './ui/SButton.vue'
import SCheckbox from './ui/SCheckbox.vue'
import SBanner from './ui/SBanner.vue'

const props = defineProps({ initialType: { type: String, default: 'service' }, initialReservationId: { type: [String, Number], default: null } })
const emit = defineEmits(['created'])
const {
  type, description, reservationId, roomId, context,
  serviceKind, repair, unsafeArea, otherRequestType, customRequestType, customType,
  rooms, choices, roomsError, choicesError, contextError, contextLoading, roomsLoading, choicesLoading,
  choosingReservation, reservationFromEntry, useReservation,
  selectedVisibility, publicSummary, publicDetails, previewOpen, publicPhotoIds, visibility, previewRoom, previewCategory,
  roomSeats, selectedSeat, seatDialog, seatsLoading, seatsError, seatColumns,
  submitting, uncertain, error, receipt, record, reading, readError, locked, targetReadBlocked,
  typeOptions, serviceKindOptions, faultTypeOptions, impactOptions, safetyOptions, unsafeAreaOptions, otherRequestOptions,
  priorityPreview, priorityPreviewText, pendingCheckin, roomOptions,
  items, uploading, expiredCount, uploadItem, selectFiles, removeItem,
  currentPhotos, hasUnfinishedPhotos, uploadedPhotoIds, selectedPublicPhotoIds,
  togglePublicPhoto, loadRooms, changeRoom, openSeatDialog, chooseSeat, reservationSlot,
  loadChoices, changeReservation, selectReservation, changeType, refreshCreated, submit,
  confirmSubmission, reset, applyInitial, dispose
} = useComplaintForm({
  props,
  emit,
  createComplaint,
  getComplaint,
  getComplaintAttachment,
  getComplaintRoomSeats,
  uploadComplaintAttachment,
  getRooms,
  getReservation,
  listMyReservations,
  checkinDeadlineOf,
  useEvidenceUploadQueue,
  crypto
})

defineExpose({ targetReadBlocked })
watch(uploadedPhotoIds, () => { publicPhotoIds.value = selectedPublicPhotoIds.value })
watch(() => [props.initialType, props.initialReservationId], applyInitial, { immediate: true })
onMounted(() => { void loadRooms() })
onBeforeUnmount(dispose)
</script>
<template>
  <section class="card complaint-form">
    <template v-if="!receipt"><h3>新建求助</h3>
      <SBanner v-if="error" type="error" :title="error" />
      <form class="fields" @submit.prevent="submit">
        <label v-if="!reservationFromEntry">事项类型<SSelect :model-value="type" :options="typeOptions" :disabled="locked" @update:model-value="changeType" /></label>
        <template v-if="type==='service'">
          <label>具体类型<SSelect v-model="serviceKind" :options="serviceKindOptions" :disabled="locked" /></label>
          <template v-if="serviceKind==='facility'">
            <div class="field-grid">
              <label>故障类型<SSelect v-model="repair.faultType" :options="faultTypeOptions" :disabled="locked" placeholder="请选择故障类型" /></label>
              <label>影响范围<SSelect v-model="repair.impactScope" :options="impactOptions" :disabled="locked" placeholder="请选择实际影响范围" /></label>
            </div>
            <label>安全风险<SSelect v-model="repair.safetyRisk" :options="safetyOptions" :disabled="locked" /></label>
            <label>区域安全使用情况<SSelect v-model="unsafeArea" :options="unsafeAreaOptions" :disabled="locked" /></label>
            <div v-if="priorityPreview" class="priority-preview">
              <div class="priority-head"><span>报修优先级</span><b>{{ priorityPreview }}级</b></div>
              <p>{{ priorityPreviewText }}</p>
            </div>
          </template>
          <template v-else>
            <label>问题类型<SSelect v-model="otherRequestType" :options="otherRequestOptions" :disabled="locked" placeholder="请选择问题类型" /></label>
            <label v-if="otherRequestType === customType">自定义类型<SInput v-model="customRequestType" maxlength="100" :disabled="locked" /></label>
          </template>
        </template>
        <ComplaintLocationFields
          :use-reservation="useReservation"
          :locked="locked"
          :reservation-from-entry="reservationFromEntry"
          :context-loading="contextLoading"
          :context-error="contextError"
          :context="context"
          :reservation-id="reservationId"
          :choosing-reservation="choosingReservation"
          :choices-loading="choicesLoading"
          :choices-error="choicesError"
          :choices="choices"
          :room-id="roomId"
          :selected-seat="selectedSeat"
          :room-options="roomOptions"
          :rooms-loading="roomsLoading"
          :rooms-error="roomsError"
          :reservation-statuses="reservationStatuses"
          :reservation-slot="reservationSlot"
          @select-reservation="selectReservation"
          @change-reservation="changeReservation"
          @load-choices="loadChoices"
          @change-room="changeRoom"
          @load-rooms="loadRooms"
          @open-seat-dialog="openSeatDialog"
          @choose-seat="chooseSeat"
        />
        <label>情况说明<SInput v-model="description" type="textarea" :rows="5" required maxlength="2000" :disabled="locked" placeholder="请描述遇到的问题" /></label>
        <p class="muted">{{ description.trim().length }}/2000字</p>
        <ComplaintVisibilityFields :visibility="visibility" v-model:summary="publicSummary" v-model:details="publicDetails" v-model:preview-open="previewOpen"
          :room-name="previewRoom" :category="previewCategory" :selected-photo-ids="selectedPublicPhotoIds"
          :disabled="locked || uploading" confirm-label="确认公开并提交" @update:visibility="selectedVisibility = $event" @confirm="confirmSubmission" />
        <p v-if="type==='service'&&serviceKind==='other'&&currentPhotos.length" class="muted">移除已选照片后即可提交此类求助。</p>
        <EvidenceUploadQueue v-if="type==='occupation'||serviceKind==='facility'||items.length" :items="items" :disabled="locked" :upload-disabled="type==='service'&&serviceKind==='other'" :uploading="uploading"
          complaint-privacy :campus-photo-selection="visibility === 'campus'" @select="selectFiles" @retry="uploadItem" @remove="removeItem">
          <template #photo-visibility="{ item, index }">
            <SCheckbox v-if="visibility === 'campus' && item.phase === 'uploaded'" class="public-photo-choice"
              :model-value="selectedPublicPhotoIds.includes(item.metadata.id)" :disabled="locked || uploading"
              @update:model-value="togglePublicPhoto(item.metadata.id, $event)">公开照片 {{ index + 1 }}</SCheckbox>
          </template>
        </EvidenceUploadQueue>
        <div class="submit-actions">
          <p v-if="expiredCount" role="status" class="muted">{{ expiredCount }} 张照片已失效</p>
          <SButton type="submit" variant="primary" :loading="submitting" :disabled="uploading || (!uncertain && hasUnfinishedPhotos)">{{ uncertain ? '确认提交结果' : visibility === 'campus' ? '预览并提交' : '提交求助' }}</SButton>
        </div>
      </form>
    </template>
    <template v-else>
      <ComplaintReceiptPanel
        :receipt="receipt"
        :record="record"
        :reading="reading"
        :read-error="readError"
        :pending-checkin="pendingCheckin"
        :context-id="context?.id"
        :complaint-number="complaintNumber"
        :complaint-statuses="complaintStatuses"
        @reload="refreshCreated"
        @reset="reset"
      />
    </template>
    <ComplaintSeatPicker
      v-model="seatDialog"
      :loading="seatsLoading"
      :error="seatsError"
      :seats="roomSeats"
      :selected-seat="selectedSeat"
      :columns="seatColumns"
      @retry="openSeatDialog"
      @choose="chooseSeat"
    />
  </section>
</template>
<style scoped>.complaint-form,.fields{display:grid;gap:14px;min-width:0}.fields label{display:grid;gap:7px;font-size:var(--fs-caption)}.fields input[type=file]{max-width:100%;min-width:0}.field-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.fields .public-photo-choice{display:inline-flex}
.submit-actions{display:grid;gap:6px}
.priority-preview{padding:14px 16px;border-radius:var(--r-md);background:var(--primary-faint);border:1px solid var(--primary-weak)}
.priority-head{display:flex;align-items:baseline;justify-content:space-between;gap:10px;color:var(--text-2);font-size:var(--fs-caption)}
.priority-head b{font-family:var(--font-display);font-size:26px;color:var(--primary);line-height:1}
.priority-preview p{margin-top:6px;color:var(--text-1);font-size:var(--fs-body-sm)}
@media(max-width:620px){.field-grid{grid-template-columns:1fr}}</style>
