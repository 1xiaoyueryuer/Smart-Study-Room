<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import AppIcon from './AppIcon.vue'

const props = defineProps({
  displayName: { type: String, default: '' },
  avatarText: { type: String, default: '?' },
  avatarData: { type: String, default: '' },
  userLinks: { type: Array, required: true },
  roleLabel: { type: String, default: '' },
  themeMode: { type: String, default: 'light' },
  routeKey: { type: String, default: '' }
})
const emit = defineEmits(['navigate', 'logout', 'theme'])

const userMenuRef = ref(null)
const userMenuOpen = ref(false)

function navigate(index) {
  userMenuOpen.value = false
  emit('navigate', index)
}

function logout() {
  userMenuOpen.value = false
  emit('logout')
}

function onDocumentClick(event) {
  if (userMenuOpen.value && userMenuRef.value && !userMenuRef.value.contains(event.target)) userMenuOpen.value = false
}

function onKeydown(event) {
  if (event.key === 'Escape' && userMenuOpen.value) userMenuOpen.value = false
}

watch(() => props.routeKey, () => { userMenuOpen.value = false })

onMounted(() => {
  document.addEventListener('click', onDocumentClick)
  window.addEventListener('keydown', onKeydown)
})
onUnmounted(() => {
  document.removeEventListener('click', onDocumentClick)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div ref="userMenuRef" class="user-menu">
    <button type="button" class="user-chip" :aria-expanded="userMenuOpen" @click.stop="userMenuOpen = !userMenuOpen">
      <span class="avatar"><img v-if="avatarData" :src="avatarData" alt="本人头像" /><template v-else>{{ avatarText }}</template></span>
      <span class="user-chip-name">{{ displayName }}</span>
      <span class="caret" aria-hidden="true">▾</span>
    </button>
    <div v-if="userMenuOpen" class="user-pop">
      <div class="user-pop-head">
        <span class="avatar"><img v-if="avatarData" :src="avatarData" alt="本人头像" /><template v-else>{{ avatarText }}</template></span>
        <div><b>{{ displayName }}</b><small>{{ roleLabel }}</small></div>
      </div>
      <button v-for="m in userLinks" :key="m.index" type="button" class="pop-item" @click="navigate(m.index)">
        <AppIcon :name="m.icon" :size="17" /> {{ m.title }}
      </button>
      <div class="pop-theme">
        <span>主题</span>
        <div class="theme-switch" role="radiogroup" aria-label="主题模式选择">
          <button type="button" :class="{ active: themeMode === 'light' }" @click="$emit('theme', 'light')">浅色</button>
          <button type="button" :class="{ active: themeMode === 'dark' }" @click="$emit('theme', 'dark')">深色</button>
        </div>
      </div>
      <button type="button" class="pop-item pop-danger" @click="logout">
        <AppIcon name="logout" :size="17" /> 退出登录
      </button>
    </div>
  </div>
</template>

<style scoped>
.user-menu { position: relative; }
.user-chip {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 4px 10px 4px 4px;
  border-radius: var(--r-full);
  cursor: pointer;
  color: #23372d;
  transition: background var(--dur-1) var(--ease);
}
.user-chip:hover { background: rgba(20, 40, 32, .06); }
.avatar {
  width: 34px;
  height: 34px;
  flex: 0 0 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--primary-weak);
  color: var(--primary-active);
  font-family: var(--font-display);
  font-weight: 600;
  font-size: 15px;
  overflow: hidden;
}
.avatar img { width: 100%; height: 100%; object-fit: cover; display: block; }
.user-chip-name { font-size: 14px; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.caret { color: #7b877d; font-size: 11px; }
.user-pop {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  width: 232px;
  padding: 8px;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--r-lg);
  box-shadow: var(--shadow-3);
  z-index: var(--z-popover);
}
.user-pop-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 12px;
  border-bottom: 1px solid var(--hairline);
  margin-bottom: 6px;
}
.user-pop-head b { display: block; font-size: 14px; color: var(--text-1); }
.user-pop-head small { color: var(--text-3); font-size: var(--fs-caption); }
.pop-item {
  all: unset;
  width: 100%;
  box-sizing: border-box;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 10px;
  border-radius: var(--r-sm);
  color: var(--text-2);
  font-size: 14px;
  cursor: pointer;
}
.pop-item:hover { background: var(--surface-2); color: var(--text-1); }
.pop-danger { color: var(--red-strong); }
.pop-danger:hover { background: var(--red-weak); color: var(--red-strong); }
.pop-theme {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px;
  margin-top: 4px;
  border-top: 1px solid var(--hairline);
  color: var(--text-3);
  font-size: var(--fs-caption);
}
.theme-switch { display: inline-flex; gap: 2px; padding: 2px; background: var(--surface-3); border-radius: var(--r-sm); }
.theme-switch button {
  all: unset;
  padding: 4px 7px;
  border-radius: 5px;
  font-size: 11px;
  color: var(--text-3);
  cursor: pointer;
}
.theme-switch button.active { background: var(--surface); color: var(--text-1); box-shadow: var(--shadow-1); }

@media (max-width: 1100px) {
  .user-chip-name { display: none; }
}
</style>
