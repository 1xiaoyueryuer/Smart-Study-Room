<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { onBeforeUnmount, onMounted } from 'vue'
import { listRoomSeats, listUsers } from '../../api/admin'
import { getRooms } from '../../api/room'
import {listAdminReservations,getAdminReservation} from '../../api/reservation'
import {listAdminViolations} from '../../api/violation'
import {reservationStatuses} from '../../composables/complaintForm.js'
import RecordFilters from '../RecordFilters.vue'
import RecordPageControls from '../RecordPageControls.vue'
import UsageRecordSummary from '../UsageRecordSummary.vue'
import ReservationRecord from '../ReservationRecord.vue'
import ViolationRecord from '../ViolationRecord.vue'
import SButton from '../ui/SButton.vue'
import SBanner from '../ui/SBanner.vue'
import SEmpty from '../ui/SEmpty.vue'
import SDialog from '../ui/SDialog.vue'
import { useAdminRecords } from '../../composables/useAdminRecords.js'
const props=defineProps({kind:{type:String,required:true}}),emit=defineEmits(['correct'])
const {
  reservation,pager,items,filters,snapshot,snapshotQuery,loading,error,fields,
  detail,detailError,selected,detailLoading,optionErrors,
  loadFilterOptions,loadSeats,open,closeDetail,startCorrection,mount,dispose
}=useAdminRecords({
  props,emit,listUsers,getRooms,listRoomSeats,listAdminReservations,listAdminViolations,getAdminReservation
})
onMounted(()=>{mount()})
onBeforeUnmount(()=>{dispose()})
defineExpose({refresh:pager.refresh,open})
</script>
<template>
  <section class="admin-records">
    <section class="card">
      <div class="card-title-row"><h3>{{reservation?'预约与使用记录':'违规记录'}}</h3><SButton size="sm" :loading="loading" @click="pager.refresh()">刷新</SButton></div>
      <RecordFilters v-model="filters" :config="{ fields, splitDates: true, disabled: loading }" @apply="pager.apply"/>
      <SBanner v-if="optionErrors.rooms || optionErrors.users" type="warning" :title="[optionErrors.rooms, optionErrors.users].filter(Boolean).join('，')">
        <SButton size="sm" @click="loadFilterOptions">重试加载选项</SButton>
      </SBanner>
      <SBanner v-if="optionErrors.seats" type="warning" :title="optionErrors.seats">
        <SButton size="sm" @click="loadSeats()">重试加载座位</SButton>
      </SBanner>
      <SBanner v-if="error" type="error" :title="error"/>
      <p v-if="loading">正在读取真实记录…</p>
      <div class="record-box">
        <template v-if="reservation">
          <ReservationRecord v-for="item in items" :key="item.id" :record="item" />
        </template>
        <template v-else>
          <ViolationRecord v-for="item in items" :key="item.id" :record="item" />
        </template>
        <SEmpty v-if="snapshot&&!items.length&&!loading&&!error" description="该次查询无记录"/>
        <p v-else-if="!snapshot&&!loading&&!error">尚未读取记录。</p>
      </div>
      <RecordPageControls :snapshot="snapshot" :query="snapshotQuery" :fields="fields" :disabled="loading" @page="pager.turn"/>
    </section>
    <SDialog :model-value="!!selected" :title="selected?`管理预约#${selected}`:'管理预约'" width="720px" @update:model-value="value=>{if(!value)closeDetail()}">
      <SBanner v-if="detailError" type="error" :title="detailError"/>
      <p v-if="detailLoading">正在读取单条…</p>
      <template v-if="detail">
        <p>{{detail.reservation.room_name}} / {{detail.reservation.seat_no}} · {{reservationStatuses[detail.reservation.status]||detail.reservation.status}}</p>
        <p>{{detail.reservation.res_date}} {{detail.reservation.start_time}}—{{detail.reservation.end_time}}</p>
        <UsageRecordSummary :record="detail.reservation.usage_record"/>
        <p v-if="detail.can_correct">签到截止 {{ formatCampusDateTime(detail.deadline) }}，可核实补签。</p>
        <p v-else-if="detail.blocked_reason">{{ detail.blocked_reason }}</p>
      </template>
      <template #footer>
        <SButton @click="closeDetail">关闭</SButton>
        <SButton v-if="detail?.can_correct" variant="primary" @click="startCorrection">核实补签</SButton>
      </template>
    </SDialog>
  </section>
</template>
<style scoped>
.admin-records,.admin-records .card{display:grid;gap:18px;min-width:0;overflow-wrap:anywhere}
.record-box{border:1px solid var(--border);border-radius:var(--r-lg);padding:18px;display:grid;gap:16px;min-height:120px}
</style>
