<script setup>
import SInput from './ui/SInput.vue'
import SButton from './ui/SButton.vue'

defineProps({
  status: { type: Object, required: true },
  form: { type: Object, required: true }
})
defineEmits(['update:field', 'submit', 'cancel'])
</script>

<template>
  <section class="auth-card auth-card--solo">
    <div class="auth-form-col">
      <header class="auth-heading"><h2>首次使用设置</h2><p>请设置联系电话并修改初始登录密码，完成后才能进入系统。</p></header>
      <form class="auth-form" @submit.prevent="$emit('submit')">
        <p v-if="status.error" role="alert" class="form-error">{{ status.error }}</p>
        <div class="form-field">
          <label class="form-label" for="setup-current">当前密码 <span class="req">*</span></label>
          <SInput id="setup-current" :model-value="form.current_password" type="password" size="lg" placeholder="当前登录密码" show-password autocomplete="current-password" @update:model-value="$emit('update:field', 'current_password', $event)" />
        </div>
        <div class="form-field">
          <label class="form-label" for="setup-phone">联系电话 <span class="req">*</span></label>
          <SInput id="setup-phone" :model-value="form.phone" type="tel" size="lg" maxlength="30" placeholder="请输入联系电话" autocomplete="tel" @update:model-value="$emit('update:field', 'phone', $event)" />
        </div>
        <div class="form-field">
          <label class="form-label" for="setup-new">新密码 <span class="req">*</span></label>
          <SInput id="setup-new" :model-value="form.new_password" type="password" size="lg" placeholder="6至64个字符" show-password autocomplete="new-password" @update:model-value="$emit('update:field', 'new_password', $event)" />
        </div>
        <div class="form-field">
          <label class="form-label" for="setup-confirm">确认新密码 <span class="req">*</span></label>
          <SInput id="setup-confirm" :model-value="form.confirm_password" type="password" size="lg" placeholder="再次输入新密码" show-password autocomplete="new-password" @update:model-value="$emit('update:field', 'confirm_password', $event)" />
        </div>
        <div class="form-field">
          <label class="form-label" for="setup-email">邮箱（选填）</label>
          <SInput id="setup-email" :model-value="form.email" type="email" size="lg" maxlength="254" placeholder="选填" autocomplete="email" @update:model-value="$emit('update:field', 'email', $event)" />
        </div>
        <SButton type="submit" variant="primary" size="lg" block :loading="status.saving">
          完成设置并进入系统
        </SButton>
      </form>
      <p class="auth-tips"><button type="button" class="setup-logout" @click="$emit('cancel')">退出登录</button></p>
    </div>
  </section>
</template>

<style scoped>
.auth-card {
  width: clamp(680px, 50vw, 860px);
  display: grid;
  grid-template-columns: minmax(0, 1.02fr) minmax(0, .98fr);
  align-items: stretch;
  border-radius: 28px;
  background: linear-gradient(to top left, #d2c7b4 0%, #eae5db 55%, #fbf9f4 100%);
  box-shadow: 0 32px 80px rgba(38, 32, 20, .3);
  overflow: hidden;
}
.auth-card--solo {
  width: min(560px, 94vw);
  grid-template-columns: 1fr;
}
.auth-form-col {
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  padding: 40px 40px;
}
.auth-heading h2 {
  font-family: var(--font-display);
  font-size: clamp(26px, 2.1vw, 32px);
  font-weight: 600;
  color: #1e2a26;
  text-align: center;
}
.auth-heading p {
  margin-top: 12px;
  font-size: 14.5px;
  color: #5f5b53;
  text-align: center;
}
.auth-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin-top: 28px;
}
.form-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.form-label {
  font-size: 13px;
  font-weight: 600;
  color: #4a463e;
  letter-spacing: .02em;
}
.req { color: var(--red); margin-left: 2px; }
.form-error {
  margin: 0;
  color: var(--red);
  font-size: 13px;
  line-height: 1.5;
}
.auth-form .s-btn {
  margin-top: 4px;
  height: 48px;
  font-size: 15.5px;
  border-radius: 12px;
}
.auth-tips {
  margin-top: 18px;
  display: grid;
  gap: 7px;
  text-align: center;
  font-size: 12px;
  color: #8b8579;
  line-height: 1.6;
}
.auth-tips p { margin: 0; }
.setup-logout {
  all: unset;
  color: #7b6f58;
  font-size: var(--fs-caption);
  cursor: pointer;
}
.setup-logout:hover { text-decoration: underline; }
@media (max-width: 900px) {
  .auth-card {
    width: min(480px, 100%);
    grid-template-columns: 1fr;
    border-radius: 24px;
  }
  .auth-form-col { padding: 34px 24px 30px; }
}
@media (max-width: 480px) {
  .auth-form-col { padding: 28px 18px 24px; }
}
</style>
