<script setup>
import SButton from './ui/SButton.vue'

defineProps({
  notice: { type: Object, required: true }
})
defineEmits(['navigate'])
</script>

<template>
  <section class="cancel-notice">
    <div class="cancel-copy">
      <span class="pill pill-warning">预约已取消</span>
      <h3>{{ notice.title }}</h3>
      <p>{{ notice.content }}</p>
      <p class="cancel-meta">本次取消不扣信用分，无需到场。</p>
    </div>
    <div class="cancel-actions">
      <SButton variant="primary" @click="$emit('navigate', '/notifications')">查看通知</SButton>
      <SButton variant="soft" @click="$emit('navigate', '/booking')">重新选座</SButton>
      <SButton variant="soft" @click="$emit('navigate', { name: 'complaints', query: { type: 'service' } })">需要协助</SButton>
    </div>
  </section>
</template>

<style scoped>
.cancel-notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 22px;
  padding: 18px 22px;
  border: 1px solid var(--amber-weak);
  border-radius: var(--r-xl);
  background: var(--amber-faint);
}
.cancel-copy { min-width: 0; }
.cancel-copy h3 { margin: 8px 0 4px; font-size: 20px; color: var(--text-1); }
.cancel-copy p { color: var(--text-2); font-size: var(--fs-body-sm); line-height: 1.6; }
.cancel-meta { color: var(--text-3) !important; font-size: 11px !important; margin-top: 6px; }
.cancel-actions { display: flex; flex-wrap: wrap; gap: 8px; flex: 0 0 auto; }
@media (max-width: 760px) { .cancel-notice { flex-direction: column; align-items: flex-start; } }
</style>
