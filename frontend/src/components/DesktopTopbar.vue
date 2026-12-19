<script setup>
import AppIcon from './AppIcon.vue'
import UserMenu from './UserMenu.vue'

const props = defineProps({
  menus: { type: Array, required: true },
  userLinks: { type: Array, required: true },
  unread: { type: Number, default: 0 },
  currentPath: { type: String, default: '/' },
  routeKey: { type: String, default: '' },
  displayName: { type: String, default: '' },
  avatarText: { type: String, default: '?' },
  avatarData: { type: String, default: '' },
  isAdmin: Boolean,
  roleLabel: { type: String, default: '' },
  themeMode: { type: String, default: 'light' }
})
const emit = defineEmits(['navigate', 'logout', 'theme'])

function isActive(index) {
  if (index === '/') return props.currentPath === '/'
  return props.currentPath === index || props.currentPath.startsWith(index + '/')
}

function navigate(index) {
  emit('navigate', index)
}

function logout() {
  emit('logout')
}
</script>

<template>
  <header class="topnav">
    <div class="topnav-inner">
      <button type="button" class="brand" aria-label="返回首页" @click="navigate('/')">
        <span class="brand-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M12 6.4c-1.8-1.4-4.2-2-7.2-2v13.2c3 0 5.4.6 7.2 2 1.8-1.4 4.2-2 7.2-2V4.4c-3 0-5.4.6-7.2 2Z" />
            <path d="M12 6.4v13.2" />
          </svg>
        </span>
        <span class="brand-name">静阅自习室</span>
      </button>

      <nav class="topnav-links" aria-label="主导航">
        <button v-for="m in menus" :key="m.index" type="button" class="nav-link" :class="{ active: isActive(m.index) }" @click="navigate(m.index)">
          {{ m.title }}
          <span v-if="m.index === '/notifications' && unread > 0" class="nav-unread">{{ unread > 99 ? '99+' : unread }}</span>
        </button>
      </nav>

      <div class="topnav-actions">
        <button v-if="!isAdmin" type="button" class="icon-btn bell-btn" title="消息中心" aria-label="消息中心" @click="navigate('/notifications')">
          <AppIcon name="notification-empty" :size="21" />
          <span v-if="unread > 0" class="bell-dot" aria-hidden="true" />
        </button>

        <UserMenu
          :display-name="displayName"
          :avatar-text="avatarText"
          :avatar-data="avatarData"
          :user-links="userLinks"
          :role-label="roleLabel"
          :theme-mode="themeMode"
          :route-key="routeKey"
          @navigate="navigate"
          @logout="logout"
          @theme="$emit('theme', $event)"
        />
      </div>
    </div>
  </header>
</template>

<style scoped>
.topnav {
  position: sticky;
  top: 0;
  z-index: var(--z-nav);
  flex: 0 0 auto;
  /* 白色磨砂玻璃，与预约页浅色卡片一致 */
  background: rgba(255, 255, 255, .72);
  backdrop-filter: blur(18px) saturate(1.1);
  border-bottom: 1px solid rgba(255, 255, 255, .6);
  box-shadow: 0 1px 0 rgba(20, 40, 32, .06);
}
.topnav-inner {
  width: 100%;
  max-width: 1560px;
  height: 82px;
  margin: 0 auto;
  padding: 0 40px;
  display: flex;
  align-items: center;
  gap: 28px;
}
.brand {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  cursor: pointer;
  color: #23372d;
  flex: 0 0 auto;
}
.brand-mark { color: #2f5d46; display: grid; place-items: center; }
.brand-name {
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 600;
  letter-spacing: .06em;
  white-space: nowrap;
  color: #23372d;
}
.topnav-links {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
}
.nav-link {
  all: unset;
  position: relative;
  padding: 10px 18px;
  border-radius: var(--r-md);
  color: #4f5f54;
  font-size: 15px;
  cursor: pointer;
  white-space: nowrap;
  transition: color var(--dur-1) var(--ease), background var(--dur-1) var(--ease);
}
.nav-link:hover { color: #23372d; background: rgba(20, 40, 32, .06); }
.nav-link.active { color: #2f5d46; font-weight: 600; }
.nav-link.active::after {
  content: '';
  position: absolute;
  left: 22%;
  right: 22%;
  bottom: 2px;
  height: 2px;
  border-radius: var(--r-full);
  background: #2f5d46;
}
.nav-unread {
  display: inline-grid;
  place-items: center;
  min-width: 18px;
  height: 18px;
  margin-left: 6px;
  padding: 0 5px;
  border-radius: var(--r-full);
  background: #2f5d46;
  color: #ffffff;
  font-size: 11px;
  line-height: 1;
  vertical-align: 2px;
}
.topnav-actions { display: flex; align-items: center; gap: 8px; flex: 0 0 auto; }
.icon-btn {
  all: unset;
  width: 40px;
  height: 40px;
  border-radius: var(--r-full);
  display: grid;
  place-items: center;
  color: #4f5f54;
  cursor: pointer;
  position: relative;
  transition: background var(--dur-1) var(--ease), color var(--dur-1) var(--ease);
}
.icon-btn:hover { background: rgba(20, 40, 32, .06); color: #23372d; }
.bell-dot {
  position: absolute;
  top: 8px;
  right: 8px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--red);
  border: 2px solid var(--canvas);
}

@media (max-width: 1100px) {
  .topnav-inner { padding: 0 22px; gap: 14px; }
  .nav-link { padding: 10px 12px; }
}
</style>
