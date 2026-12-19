<script setup>
import SBanner from './ui/SBanner.vue'
import SButton from './ui/SButton.vue'
import ComplaintRecord from './ComplaintRecord.vue'

defineProps({
  receipt: { type: Object, required: true },
  record: { type: Object, default: null },
  reading: Boolean,
  readError: { type: String, default: '' },
  pendingCheckin: { type: Object, default: null },
  contextId: { type: [Number, String], default: null },
  complaintNumber: { type: Function, required: true },
  complaintStatuses: { type: Object, required: true }
})
defineEmits(['reload', 'reset'])
</script>

<template>
  <SBanner type="success" :title="`${complaintNumber(receipt.id)} 已提交，${complaintStatuses[receipt.status] || receipt.status}`" />
  <SBanner v-if="pendingCheckin" type="info" :title="`请于 ${pendingCheckin.text} 前签到`">
    <RouterLink :to="{ name: 'checkin', params: { id: contextId } }">前往签到</RouterLink>
  </SBanner>
  <p v-if="reading" role="status">正在加载详情…</p>
  <SBanner v-if="readError" type="error" :title="readError"><SButton :loading="reading" @click="$emit('reload')">重新加载详情</SButton></SBanner>
  <ComplaintRecord :record="record || receipt" compact />
  <div class="actions">
    <RouterLink :to="`/complaints/${receipt.id}`">查看处理进度</RouterLink>
    <SButton :disabled="reading" @click="$emit('reset')">新建求助</SButton>
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
</style>
