<script setup>
import SInput from './ui/SInput.vue'
import SButton from './ui/SButton.vue'
import SBanner from './ui/SBanner.vue'

defineProps({
  loading: Boolean,
  error: { type: String, default: '' },
  phone: { type: String, default: '' },
  email: { type: String, default: '' },
  contactError: { type: String, default: '' },
  contactSuccess: { type: String, default: '' },
  savingContacts: Boolean
})
defineEmits(['update:phone', 'update:email', 'retry', 'submit', 'open-password'])
</script>

<template>
  <div class="profile-edit">
    <p v-if="loading" class="muted" role="status">正在读取最新资料…</p>
    <SBanner v-else-if="error" type="error" title="暂时无法加载个人资料"><SButton size="sm" @click="$emit('retry')">重新加载</SButton></SBanner>
    <form v-else id="profile-form" class="contact-form" @submit.prevent="$emit('submit')">
      <div class="password-field">
        <div class="password-row">
          <span class="field-label">密码 <span class="req">*</span><span class="field-hint-inline">（初次使用必须修改，之后可在此再次修改）</span></span>
          <SButton size="sm" type="button" @click="$emit('open-password')">修改密码</SButton>
        </div>
      </div>
      <label><span class="field-label">联系电话 <span class="req">*</span></span><SInput :model-value="phone" type="tel" maxlength="30" autocomplete="tel" @update:model-value="$emit('update:phone', $event)" /></label>
      <label>邮箱（选填）<SInput :model-value="email" type="email" maxlength="254" autocomplete="email" @update:model-value="$emit('update:email', $event)" /></label>
      <p v-if="contactError" role="alert" class="contact-error">{{ contactError }}</p>
      <p v-if="contactSuccess" role="status">{{ contactSuccess }}</p>
    </form>
  </div>
</template>

<style scoped>
.contact-form { display: grid; gap: 0; }
.contact-form > label, .password-field { padding: 8px 0 12px; border-bottom: 1px solid var(--hairline); }
.contact-form > label:last-of-type { border-bottom: none; }
.contact-form label { display: grid; gap: 7px; font-size: var(--fs-body-sm); color: var(--text-2); }
.profile-edit { min-width: 0; }
.password-field { display: grid; gap: 7px; }
.field-label { font-size: var(--fs-body-sm); color: var(--text-2); }
.password-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
.field-hint-inline { color: var(--text-4); font-size: var(--fs-caption); font-weight: 400; }
.req { color: var(--red); }
.contact-error { color: var(--red-strong); }
</style>
