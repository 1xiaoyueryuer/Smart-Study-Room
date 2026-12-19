<script setup>
import { formatCampusDateTime } from '../composables/campusDateTime.js'
import {onBeforeUnmount,watch} from 'vue'
import {useRoute} from 'vue-router'
import {getAppealEligibility,createAppeal,getAppeal,uploadAppealAttachment} from '../api/appeal'
import {appealBlockedText,appealPayload,validAppealDetail,validAppealEligibility,violationLabels,appealStatuses} from '../composables/appealForm.js'
import {offsetInstant} from '../composables/restrictionForm.js'
import {positiveId} from '../composables/complaintForm.js'
import {useEvidenceUploadQueue} from '../composables/useEvidenceUploadQueue.js'
import EvidenceUploadQueue from '../components/EvidenceUploadQueue.vue'
import AppealRecord from '../components/AppealRecord.vue'
import SInput from '../components/ui/SInput.vue'
import SButton from '../components/ui/SButton.vue'
import SBanner from '../components/ui/SBanner.vue'
import { useAppealCreate } from '../composables/useAppealCreate.js'
const route=useRoute()
const {
  violation,eligibility,loading,loadError,description,submitting,unknown,error,receipt,record,reading,readError,
  violationId,locked,canSubmit,items,uploading,uploadItem,selectFiles,removeItem,
  loadEligibility,refreshCreated,submit,resetForRoute,getFrozen,dispose
}=useAppealCreate({
  route,getAppealEligibility,createAppeal,getAppeal,uploadAppealAttachment,
  appealPayload,validAppealDetail,validAppealEligibility,offsetInstant,positiveId,
  useEvidenceUploadQueue,crypto
})
watch(()=>route.query.violation_id,()=>resetForRoute(),{immediate:true})
onBeforeUnmount(()=>{dispose()})
</script>
<template>
  <div class="page-view appeal-create">
    <header class="view-heading" data-page-title>
      <h1>违规申诉</h1>
      <RouterLink v-if="!violation || receipt" class="appeal-link" to="/profile#violations">返回违规记录</RouterLink>
    </header>
    <section class="card">
      <p v-if="loading" role="status">正在加载申诉信息…</p>
      <SBanner v-if="loadError" type="error" :title="loadError">
        <SButton v-if="violationId" size="sm" :loading="loading" :disabled="locked" @click="loadEligibility">重新加载申诉信息</SButton>
      </SBanner>
      <section v-if="violation && !receipt" class="appeal-violation">
        <div class="appeal-violation-heading">
          <h2>{{ violationLabels[violation.type] || violation.type }}</h2>
          <RouterLink class="appeal-link" :to="{ name: 'profile', query: { violation_id: violation.id }, hash: '#violations' }">
            查看这条违规
          </RouterLink>
        </div>
        <p class="muted">{{ formatCampusDateTime(violation.occurred_at) }}</p>
        <p v-if="violation.reason && violation.reason !== '签到期限到达仍未签到'" class="text">{{ violation.reason }}</p>
        <p v-if="eligibility?.blocked_by === 'before_notification' && eligibility.notified_at">
          <strong>申诉开放时间</strong> {{ formatCampusDateTime(eligibility.notified_at) }}
        </p>
        <p v-if="eligibility?.deadline"><strong>申诉截止</strong> {{ formatCampusDateTime(eligibility.deadline) }}</p>
        <SBanner v-if="eligibility && !eligibility.can_submit && !loadError" type="warning" :title="appealBlockedText[eligibility.blocked_by] || '当前无法提交申诉。'">
          <RouterLink v-if="eligibility.existing_appeal?.id" :to="`/appeals/${eligibility.existing_appeal.id}`">查看申诉进度</RouterLink>
        </SBanner>
      </section>
      <SBanner v-if="error" :type="unknown ? 'warning' : 'error'" :title="error">
        <SButton v-if="unknown" size="sm" :loading="submitting" @click="submit">重试上次提交</SButton>
      </SBanner>
      <form v-if="violation && !receipt && (canSubmit || unknown || description || items.length)" class="appeal-fields" @submit.prevent="submit">
        <label>申诉说明<SInput v-model="description" type="textarea" :rows="5" maxlength="2000" :disabled="locked || !canSubmit" placeholder="说明你希望核查的情况，最多 2000 字" /></label>
        <EvidenceUploadQueue :items="items" :disabled="locked || !canSubmit" :uploading="uploading" @select="selectFiles" @retry="uploadItem" @remove="removeItem" />
        <p v-if="!canSubmit && !unknown && (description || items.length)" class="muted">你填写的说明和选择的照片仍可查看。</p>
        <div v-if="canSubmit && !unknown">
          <SButton type="submit" variant="primary" :loading="submitting" :disabled="uploading">提交申诉</SButton>
        </div>
      </form>
      <section v-if="receipt" class="appeal-violation">
        <SBanner type="success" :title="`申诉已提交 · ${appealStatuses[record?.status || receipt.status] || '已受理'}`">
          <RouterLink :to="`/appeals/${receipt.id}`">查看申诉进度</RouterLink>
        </SBanner>
        <SBanner v-if="readError" type="warning" :title="readError">
          <SButton size="sm" :loading="reading" @click="refreshCreated">重新加载进度</SButton>
        </SBanner>
        <AppealRecord v-if="record" :record="record" />
      </section>
    </section>
  </div>
</template>
<style scoped>
.appeal-create { max-width: 1100px; }
.appeal-create > .card, .appeal-fields, .appeal-violation { display: grid; gap: 16px; min-width: 0; }
.appeal-fields label { display: grid; gap: 7px; }
.appeal-violation-heading { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 8px 16px; }
.appeal-violation h2 { margin: 0; font-size: var(--fs-h3, 20px); }
.appeal-link { color: inherit; text-decoration: underline; text-underline-offset: 3px; }
.text { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
