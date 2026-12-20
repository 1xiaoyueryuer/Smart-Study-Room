<script setup>
import { onBeforeUnmount,onMounted,watch } from 'vue'
import { useRoute } from 'vue-router'
import { listMyRestrictions,getBookingEligibility,getMyRestriction } from '../api/restriction'
import { validEligibility } from '../composables/restrictionForm.js'
import RestrictionRecord from './RestrictionRecord.vue'
import BookingRestrictionNotice from './BookingRestrictionNotice.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'
import SEmpty from './ui/SEmpty.vue'
import {createRecordPager,recordFields} from '../composables/recordPage.js'
import RecordFilters from '../components/RecordFilters.vue'
import RecordPageControls from '../components/RecordPageControls.vue'
import { useRestrictionsPanel } from '../composables/useRestrictionsPanel.js'
const route=useRoute()
const {
  pager,fields,items,loaded,loading,error,filters,snapshot,snapshotQuery,
  eligibility,eligibilityError,eligibilityLoading,linkedError,
  bookingStatus,linkedId,linkedRecord,
  focusLinked,readLinked,readEligibility,refresh,dispose
}=useRestrictionsPanel({
  route,listMyRestrictions,getBookingEligibility,getMyRestriction,
  createRecordPager,recordFields,validEligibility
})
watch(linkedId,async()=>{await readLinked();await focusLinked()})
onMounted(refresh)
onBeforeUnmount(()=>{dispose()})
defineExpose({refresh})
</script>
<template>
  <section id="restrictions" class="card restrictions-panel">
    <div class="card-title-row"><h3>预约状态</h3><SButton size="sm" :loading="loading || eligibilityLoading" @click="refresh">刷新</SButton></div>
    <SBanner v-if="linkedError" type="error" title="暂时无法打开这条预约限制">
      <SButton size="sm" :disabled="loading || eligibilityLoading" @click="refresh">重新查看</SButton>
    </SBanner>
    <section v-if="linkedRecord" :id="`restriction-${linkedRecord.id}`" tabindex="-1" class="record-box">
      <h4>这条消息对应的预约限制</h4>
      <RestrictionRecord :record="linkedRecord"/>
    </section>
    <p v-if="eligibilityLoading" role="status">正在查询预约状态…</p>
    <SBanner v-else-if="eligibilityError" type="error" title="暂时无法确认你能否预约">
      <SButton size="sm" :loading="eligibilityLoading" @click="readEligibility">重新查询</SButton>
    </SBanner>
    <div v-else-if="eligibility" class="row-actions">
      <p v-if="!eligibility.active_restrictions.length" role="status">{{ bookingStatus }}</p>
      <RouterLink v-if="eligibility.can_book" :to="{ name: 'booking' }">去预约</RouterLink>
    </div>
    <BookingRestrictionNotice v-if="eligibility && !eligibilityError && !eligibilityLoading && eligibility.active_restrictions.length" :records="eligibility.active_restrictions" :checked-at="eligibility.server_now" />
    <h4>限制记录</h4>
    <RecordFilters v-model="filters" :config="{ fields, splitDates: true, disabled: loading }" @apply="pager.apply"/>
    <p v-if="loading" role="status">正在加载限制记录…</p>
    <SBanner v-if="error" type="error" :title="error"><SButton size="sm" @click="refresh">重新查询记录</SButton></SBanner>
    <div v-if="loaded" class="record-box">
      <div v-for="record in items" :key="record.id" :id="record.id===linkedId?`restriction-page-${record.id}`:`restriction-${record.id}`" tabindex="-1" :class="{'linked-restriction':record.id===linkedId}">
        <RestrictionRecord :record="record" collapse-details/>
      </div>
      <SEmpty v-if="!items.length&&!error&&!loading" description="没有符合筛选条件的限制记录" />
    </div>
    <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="loading" @page="pager.turn"/>
  </section>
</template>
<style scoped>
.restrictions-panel{display:grid;gap:16px;min-width:0}
.record-box{border:1px solid var(--border);border-radius:var(--r-lg);padding:16px;display:grid;gap:12px;min-width:0;min-height:120px}
.linked-restriction{outline:2px solid var(--primary);outline-offset:2px;border-radius:var(--r-md)}
</style>
