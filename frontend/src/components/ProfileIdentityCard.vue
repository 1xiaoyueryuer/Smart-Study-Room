<script setup>
import { computed, ref, watch } from 'vue'
import SButton from './ui/SButton.vue'
import { useAuthStore } from '../stores/auth'
import { useAvatarStore } from '../stores/avatar'

const auth = useAuthStore()
const avatarStore = useAvatarStore()
const avatarInput = ref(null)
const avatarError = ref('')
const avatarInitial = computed(() => (auth.user?.real_name || '?').slice(0, 1))
watch(() => auth.user?.id, () => avatarStore.load(), { immediate: true })

function pickAvatar() {
  avatarError.value = ''
  avatarInput.value?.click()
}
function onAvatarFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { avatarError.value = '请选择 PNG、JPEG 或 WebP 图片'; return }
  if (file.size > 2 * 1024 * 1024) { avatarError.value = '头像不能超过 2MB'; return }
  const reader = new FileReader()
  reader.onload = () => {
    const value = String(reader.result || '')
    if (!value.startsWith('data:image/')) { avatarError.value = '图片读取失败'; return }
    avatarStore.setAvatar(value)
  }
  reader.onerror = () => { avatarError.value = '图片读取失败' }
  reader.readAsDataURL(file)
}
function resetAvatar() {
  avatarStore.reset()
  avatarError.value = ''
}
</script>

<template>
  <section class="card profile-card responsive-compact">
    <div class="avatar-lg">
      <img v-if="avatarStore.data" :src="avatarStore.data" alt="本人头像" />
      <span v-else>{{ avatarInitial }}</span>
    </div>
    <div class="profile-name">{{ auth.user?.real_name || '未登记' }}</div>
    <div style="margin-top: 10px">
      <span class="role-pill" :class="auth.isAdmin ? 'role-pill--admin' : 'role-pill--student'">
        {{ auth.roleLabel }}
      </span>
    </div>
    <div class="avatar-actions">
      <SButton size="sm" @click="pickAvatar">更换头像</SButton>
      <SButton v-if="avatarStore.data" size="sm" variant="ghost" @click="resetAvatar">恢复默认</SButton>
    </div>
    <input ref="avatarInput" class="sr-only" type="file" accept="image/png,image/jpeg,image/webp" @change="onAvatarFile" />
    <p v-if="avatarError" class="avatar-error">{{ avatarError }}</p>
  </section>
</template>

<style scoped>
.profile-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  background: radial-gradient(120% 100% at 50% 0%, var(--primary-faint) 0%, var(--surface-2) 72%);
  padding: 28px 20px;
}
.avatar-lg {
  width: 104px;
  height: 104px;
  border-radius: 26px;
  background: var(--primary-weak);
  color: var(--primary-active);
  display: grid;
  place-items: center;
  font-size: 42px;
  font-weight: 700;
  margin: 0 0 18px;
  overflow: hidden;
  box-shadow: 0 0 0 6px var(--surface), 0 0 0 7px var(--primary-weak), var(--shadow-2);
}
.avatar-lg img { width: 100%; height: 100%; object-fit: cover; display: block; }
.avatar-actions { display: flex; justify-content: center; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
.avatar-error { color: var(--red-strong); font-size: var(--fs-caption); margin-top: 8px; }
.profile-name {
  font-size: 20px;
  font-weight: 650;
  color: var(--text-1);
  letter-spacing: -.01em;
}
.role-pill {
  display: inline-flex;
  font-size: 11px;
  font-weight: 500;
  line-height: 1;
  padding: 4px 10px;
  border-radius: var(--r-full);
}
.role-pill--student {
  background: var(--primary-weak);
  color: var(--primary-active);
}
.role-pill--admin {
  background: var(--red-weak);
  color: var(--red-strong);
}
</style>
