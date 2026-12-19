<script setup>
import SInput from './ui/SInput.vue'
import SButton from './ui/SButton.vue'

defineProps({
  loading: Boolean,
  error: { type: String, default: '' },
  username: { type: String, default: '' },
  password: { type: String, default: '' }
})
defineEmits(['update:username', 'update:password', 'submit'])
</script>

<template>
  <section class="auth-card">
    <figure class="auth-illustration">
      <img src="/images/login-bear.png?v=1" alt="一只小熊坐着安静看书" />
    </figure>
    <div class="auth-form-col">
      <header class="auth-heading"><h2>欢迎回来</h2><p>为今天的学习，留一个好位置。</p></header>
      <form class="auth-form" @submit.prevent="$emit('submit')">
        <p v-if="error" role="alert" class="form-error">{{ error }}</p>
        <div class="form-field">
          <label class="form-label" for="login-username">账号</label>
          <SInput id="login-username" :model-value="username" size="lg" placeholder="请输入校园账号" autocomplete="username" @update:model-value="$emit('update:username', $event)" />
        </div>
        <div class="form-field">
          <label class="form-label" for="login-password">密码</label>
          <SInput
            id="login-password"
            :model-value="password"
            type="password"
            size="lg"
            placeholder="请输入密码"
            show-password
            autocomplete="current-password"
            @update:model-value="$emit('update:password', $event)"
          />
        </div>
        <SButton type="submit" variant="primary" size="lg" block :loading="loading">
          登录
        </SButton>
      </form>

      <div class="auth-tips">
        <p>校园账号由管理员维护，暂不支持自助注册。</p>
        <p>信息安全：请妥善保管账号安全</p>
      </div>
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
.auth-illustration {
  margin: 0;
  display: grid;
  place-items: center;
  padding: 10px 6px 8px;
}
.auth-illustration img {
  display: block;
  width: 100%;
  max-width: 460px;
  max-height: min(560px, 64vh);
  object-fit: contain;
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
@media (max-width: 900px) {
  .auth-card {
    width: min(480px, 100%);
    grid-template-columns: 1fr;
    border-radius: 24px;
  }
  .auth-illustration { display: none; }
  .auth-form-col { padding: 34px 24px 30px; }
}
@media (max-width: 480px) {
  .auth-form-col { padding: 28px 18px 24px; }
}
</style>
