<script setup>
import SBanner from './ui/SBanner.vue'
import SButton from './ui/SButton.vue'
import ComplaintRecord from './ComplaintRecord.vue'

defineProps({
  result: { type: Object, required: true },
  context: { type: Object, required: true }
})
defineEmits(['reload', 'reset'])
</script>

<template>
  <SBanner type="success" :title="`${context.complaintNumber(result.receipt.id)} 已提交，${context.complaintStatuses[result.receipt.status] || result.receipt.status}`" />
  <SBanner v-if="result.pendingCheckin" type="info" :title="`请于 ${result.pendingCheckin.text} 前签到`">
    <RouterLink :to="{ name: 'checkin', params: { id: context.contextId } }">前往签到</RouterLink>
  </SBanner>
  <p v-if="result.reading" role="status">正在加载详情…</p>
  <SBanner v-if="result.readError" type="error" :title="result.readError"><SButton :loading="result.reading" @click="$emit('reload')">重新加载详情</SButton></SBanner>
  <ComplaintRecord :record="result.record || result.receipt" :view="{ compact: true }" />
  <div class="actions">
    <RouterLink :to="`/complaints/${result.receipt.id}`">查看处理进度</RouterLink>
    <SButton :disabled="result.reading" @click="$emit('reset')">新建求助</SButton>
  </div>
</template>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; }
</style>
