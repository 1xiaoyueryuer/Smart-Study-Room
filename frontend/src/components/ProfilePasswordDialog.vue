<script setup>
import SDialog from './ui/SDialog.vue'
import SInput from './ui/SInput.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'

defineProps({
  modelValue: Boolean,
  status: { type: Object, required: true },
  form: { type: Object, required: true }
})
const emit = defineEmits(['update:modelValue', 'update:field', 'submit'])
</script>

<template>
  <SDialog
    :model-value="modelValue"
    title="修改登录密码"
    width="420px"
    :show-close="!status.saving"
    :close-on-click-modal="!status.saving"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <form id="password-form" class="password-form" @submit.prevent="$emit('submit')">
      <label>当前密码<SInput :model-value="form.current_password" type="password" show-password autocomplete="current-password" @update:model-value="$emit('update:field', 'current_password', $event)" /></label>
      <label>新密码<SInput :model-value="form.new_password" type="password" show-password autocomplete="new-password" @update:model-value="$emit('update:field', 'new_password', $event)" /></label>
      <label>确认新密码<SInput :model-value="form.confirm_password" type="password" show-password autocomplete="new-password" @update:model-value="$emit('update:field', 'confirm_password', $event)" /></label>
      <SBanner v-if="status.error" type="error" :title="status.error" />
    </form>
    <template #footer>
      <SButton :disabled="status.saving" @click="$emit('update:modelValue', false)">取消</SButton>
      <SButton type="submit" form="password-form" variant="primary" :loading="status.saving">保存新密码</SButton>
    </template>
  </SDialog>
</template>

<style scoped>
.password-form { display: grid; gap: 12px; }
.password-form label { display: grid; gap: 7px; }
</style>
