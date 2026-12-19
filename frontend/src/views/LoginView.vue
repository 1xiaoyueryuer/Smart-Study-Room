<script setup>
import { useRouter, useRoute } from 'vue-router'
import { message } from '../components/ui/feedback'
import { login, updateProfile, changePassword } from '../api/auth'
import { useAuthStore } from '../stores/auth'
import AppIcon from '../components/AppIcon.vue'
import LoginAccessCard from '../components/LoginAccessCard.vue'
import LoginFirstSetupCard from '../components/LoginFirstSetupCard.vue'
import { SYSTEM_NAME, SYSTEM_NAME_ZH } from '../config/branding'
import { useLoginFlow } from '../composables/useLoginFlow.js'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const {
  loading,
  loginError,
  setupError,
  showSetup,
  loginForm,
  setupForm,
  setupSaving,
  onLogin,
  cancelSetup,
  onFirstSetup
} = useLoginFlow({ router, route, auth, login, updateProfile, changePassword, message })

function setSetupField(field, value) {
  setupForm[field] = value
}

const features = [
  { icon: 'seat', title: '可视化选座' },
  { icon: 'booking', title: '分钟预约' },
  { icon: 'check', title: '扫码签到' },
  { icon: 'reservations', title: '本人记录' }
]
</script>

<template>
  <div v-reveal class="auth-shell">
    <div class="auth-photo" aria-hidden="true"></div>

    <header class="auth-brand">
      <div class="brand-mark"><AppIcon name="book" :size="26" /></div>
      <div class="brand-copy">
        <div class="brand-name">{{ SYSTEM_NAME_ZH }}</div>
        <div class="brand-sub">{{ SYSTEM_NAME }}</div>
      </div>
    </header>

    <main class="auth-main">
      <LoginAccessCard
        v-if="!showSetup"
        :loading="loading"
        :error="loginError"
        :username="loginForm.username"
        :password="loginForm.password"
        @update:username="loginForm.username = $event"
        @update:password="loginForm.password = $event"
        @submit="onLogin"
      />
      <LoginFirstSetupCard
        v-else
        :saving="setupSaving"
        :error="setupError"
        :form="setupForm"
        @update:field="setSetupField"
        @submit="onFirstSetup"
        @cancel="cancelSetup"
      />
    </main>
  </div>
</template>

<style scoped>
/* 登录页固定浅色外观：照片背景 + 米白渐层卡片，不随深色主题翻转 */
.auth-shell {
  --surface: #fbfefd;
  --surface-2: #f3faf8;
  --surface-3: #eaf4f1;
  --surface-hover: #eef8f5;
  --border: #d9e9e3;
  --border-strong: #c3dbd3;
  --hairline: #e6f1ee;
  --text-1: #23372d;
  --text-2: #4f5f54;
  --text-3: #7b877d;
  --text-4: #a3ab9f;
  --primary: #52966d;
  --primary-hover: #478a62;
  --primary-active: #3f7b57;
  --primary-weak: #e4efe8;
  --primary-faint: #f2f7f3;
  --primary-ring: rgba(82, 150, 109, .25);
  --ring: 0 0 0 3px var(--primary-ring);
  --red: #b9544b;

  position: relative;
  min-height: 100%;
  display: grid;
  place-items: center;
  padding: 104px 28px 52px;
  background: #f2efe6;
  overflow: hidden;
}

/* 背景照片：参考图，50% 透明，轻微虚化让卡片浮起来 */
.auth-photo {
  position: absolute;
  inset: -8px;
  background: url('/images/login-bg.jpg') center / cover no-repeat;
  opacity: .5;
  filter: blur(3px) saturate(1.04);
  pointer-events: none;
}

/* 左上角品牌：沿用现有书本站标，名称改为黑色 */
.auth-brand {
  position: absolute;
  top: 42px;
  left: 52px;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 14px;
}
.brand-mark {
  width: 54px;
  height: 54px;
  border-radius: 14px;
  background: #2f5d46;
  color: #fff;
  display: grid;
  place-items: center;
  box-shadow: 0 6px 16px rgba(23, 43, 32, .3);
}
.brand-name {
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 700;
  color: #111;
  letter-spacing: .01em;
}
.brand-sub {
  margin-top: 2px;
  font-size: 10.5px;
  font-weight: 500;
  color: #111;
  letter-spacing: .16em;
  text-transform: uppercase;
}

.auth-main {
  position: relative;
  z-index: 1;
  width: 100%;
  display: grid;
  place-items: center;
}

@media (max-width: 900px) {
  .auth-shell { padding: 92px 18px 40px; }
  .auth-brand { top: 22px; left: 22px; gap: 10px; }
  .brand-mark { width: 44px; height: 44px; border-radius: 12px; }
  .brand-name { font-size: 17px; }
  .brand-sub { font-size: 9px; letter-spacing: .12em; }
}
@media (max-width: 480px) {
  .auth-shell { padding-top: 84px; }
}
</style>
