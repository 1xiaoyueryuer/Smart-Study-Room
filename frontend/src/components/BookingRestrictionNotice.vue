<script setup>
import { getAppealEligibility } from '../api/appeal'
import { validAppealEligibility, violationLabels } from '../composables/appealForm.js'
import SBanner from './ui/SBanner.vue'
import { useBookingRestrictionNotice } from '../composables/useBookingRestrictionNotice.js'

const props = defineProps({
  records: { type: Array, required: true },
  checkedAt: { type: String, default: '' }
})
const {
  expanded,appealStatus,violations,visibleViolations,latestEnd,violationList,
  publicReasons,summaryReason,showFullReasons,minute,appealLabel
}=useBookingRestrictionNotice({props,getAppealEligibility,validAppealEligibility})
</script>

<template>
  <SBanner type="warning" :title="latestEnd ? `你在 ${minute(latestEnd)} 前不能预约新座位` : '你暂时不能预约新座位'">
    <div class="restriction-notice">
      <p v-if="summaryReason">{{ summaryReason }}</p>
      <p v-if="records.length > 1">共 {{ records.length }} 条限制</p>
      <div class="restriction-actions"><RouterLink :to="violationList">查看违规记录</RouterLink></div>
      <details v-if="visibleViolations.length || showFullReasons" @toggle="expanded = $event.target.open">
        <summary>查看限制详情</summary>
        <ul v-if="expanded && showFullReasons">
          <li v-for="reason in publicReasons" :key="reason">{{ reason }}</li>
        </ul>
        <ul v-if="expanded && visibleViolations.length" class="restriction-violations">
          <li v-for="item in visibleViolations" :key="item.id">
            <span>{{ violationLabels[item.type] || '违规记录' }} · {{ minute(item.occurred_at) }}</span>
            <span>{{ appealLabel(item) }}</span>
            <RouterLink v-if="appealStatus[item.id]?.can_submit" :to="{ path: '/appeals/new', query: { violation_id: item.id } }">申诉</RouterLink>
            <RouterLink v-else-if="appealStatus[item.id]?.existing_appeal?.id" :to="`/appeals/${appealStatus[item.id].existing_appeal.id}`">查看进度</RouterLink>
          </li>
        </ul>
        <RouterLink v-if="expanded && violations.length > visibleViolations.length" :to="violationList">查看全部违规</RouterLink>
      </details>
    </div>
  </SBanner>
</template>

<style scoped>
.restriction-notice { display: grid; gap: 4px; }
.restriction-notice p, .restriction-notice ul { margin: 0; }
.restriction-notice summary { cursor: pointer; }
.restriction-notice a { color: inherit; font-weight: 600; text-underline-offset: 3px; }
.restriction-violations { padding: 5px 0 0; list-style: none; }
.restriction-violations li { display: flex; flex-wrap: wrap; gap: 2px 12px; }
</style>
