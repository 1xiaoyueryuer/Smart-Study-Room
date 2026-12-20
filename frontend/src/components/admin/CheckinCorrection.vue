<script setup>
import { formatCampusDateTime } from '../../composables/campusDateTime.js'
import { reservationStatuses } from '../../composables/complaintForm.js'
import {onBeforeUnmount} from 'vue'
import request from '../../api/request'
import {correctionIntent,validCorrectionDetail,validCorrectionReceipt} from '../../composables/checkinCorrection.js'
import {useCheckinCorrection} from '../../composables/useCheckinCorrection.js'
import UsageRecordSummary from '../UsageRecordSummary.vue'
import SInput from '../ui/SInput.vue'
import SButton from '../ui/SButton.vue'
import SDialog from '../ui/SDialog.vue'
import SBanner from '../ui/SBanner.vue'
const {
  id,detail,busy,error,success,dialog,pending,stale,form,
  load,preview,submit,openReservation,dispose
}=useCheckinCorrection({request,crypto,correctionIntent,validCorrectionDetail,validCorrectionReceipt})
onBeforeUnmount(dispose)
defineExpose({openReservation})
</script>
<template><section class="card correction"><h3>核实补签</h3><p>按预约编号查询；符合条件的待签到预约可补签。</p><form class="correction-query" @submit.prevent="load"><label>预约编号<SInput v-model="id" :disabled="busy||!!pending" inputmode="numeric" /></label><SButton type="submit" :disabled="busy||!!pending">查询管理详情</SButton></form><SBanner v-if="error" type="error" :title="error"/><SBanner v-if="success" type="success" :title="success"/>
<template v-if="detail"><h4>预约#{{detail.reservation.id}} · {{detail.reservation.username}} · {{detail.reservation.room_name}} / {{detail.reservation.seat_no}}</h4><p>{{detail.reservation.res_date}} {{detail.reservation.start_time}}—{{detail.reservation.end_time}} · {{reservationStatuses[detail.reservation.status]||detail.reservation.status}}</p><p>服务端核对：{{ formatCampusDateTime(detail.server_now) }}；原签到截止：{{ formatCampusDateTime(detail.deadline) }}</p><UsageRecordSummary :record="detail.reservation.usage_record"/><p v-if="detail.management_correction" class="reason">私有核实依据：{{detail.management_correction.correction_note}}</p><p v-if="!detail.can_correct">{{detail.blocked_reason}}</p>
<form v-else @submit.prevent="preview"><p v-if="stale">请求被拒绝，请重新查询。</p><label>签到时刻<SInput v-model="form.checkin_at" :disabled="busy||!!pending"/></label><label>公开补签理由<SInput v-model="form.reason" type="textarea" maxlength="1000" :disabled="busy||!!pending"/></label><label>私有核实依据<SInput v-model="form.verification_note" type="textarea" maxlength="2000" :disabled="busy||!!pending"/></label><label><span><input v-model="form.facts_confirmed" type="checkbox" :disabled="busy||!!pending"/>已核实事实与预约权利（自报）</span></label><SButton type="submit" :disabled="busy||!!pending||stale">核对补签内容</SButton></form></template>
<SDialog v-model="dialog" title="确认核实补签" :show-close="!busy&&!pending" :close-on-click-modal="!busy&&!pending" :close-on-escape="!busy&&!pending"><p>预约#{{pending?.id||detail?.reservation.id}}；业务签到：{{ formatCampusDateTime(pending?.body.checkin_at||form.checkin_at) }}</p><p class="reason">公开理由：{{pending?.body.reason||form.reason}}</p><p class="reason">私有核实依据：{{pending?.body.verification_note||form.verification_note}}</p><p>服务端记录时间，提交时重新校验；自报不等于现场核验。</p><p v-if="pending">结果待核对，可用原操作重试。</p><SBanner v-if="error" type="error" :title="error"/><template #footer><SButton v-if="!pending" :disabled="busy" @click="dialog=false">返回草稿</SButton><SButton variant="primary" :disabled="busy" @click="submit">{{pending?'按原请求核对':'确认补签'}}</SButton></template></SDialog></section></template>
<style scoped>.correction .correction-query{display:flex;align-items:flex-end;gap:12px}.correction .correction-query label{flex:1;min-width:0}.correction,.correction form,.correction label{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere}.reason{white-space:pre-wrap}</style>
