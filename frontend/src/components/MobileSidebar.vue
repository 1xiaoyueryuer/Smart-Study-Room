<script setup>
import AppIcon from './AppIcon.vue'
import SBadge from './ui/SBadge.vue'

const props = defineProps({
  isCollapsed: Boolean,
  menus: { type: Array, required: true },
  userLinks: { type: Array, required: true },
  unread: { type: Number, default: 0 },
  currentPath: { type: String, default: '/' },
  displayName: { type: String, default: '' },
  avatarText: { type: String, default: '?' },
  avatarData: { type: String, default: '' },
  roleLabel: { type: String, default: '' }
})
defineEmits(['close', 'navigate', 'logout'])

function isActive(index) {
  if (index === '/') return props.currentPath === '/'
  return props.currentPath === index || props.currentPath.startsWith(index + '/')
}
</script>

<template>
  <div v-if="!isCollapsed" class="drawer-backdrop" aria-hidden="true" @click="$emit('close')" @wheel.prevent @touchmove.prevent />
  <aside class="drawer" :class="{ collapsed: isCollapsed }" aria-label="主导航">
    <div class="drawer-brand">
      <span class="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
          <path d="M12 6.4c-1.8-1.4-4.2-2-7.2-2v13.2c3 0 5.4.6 7.2 2 1.8-1.4 4.2-2 7.2-2V4.4c-3 0-5.4.6-7.2 2Z" />
          <path d="M12 6.4v13.2" />
        </svg>
      </span>
      <div class="brand-copy">
        <div class="brand-name">静阅自习室</div>
        <div class="brand-sub">SMART STUDY ROOM</div>
      </div>
    </div>
    <nav class="drawer-menu">
      <button v-for="m in menus" :key="m.index" class="drawer-item" :class="{ active: isActive(m.index) }" @click="$emit('navigate', m.index)">
        <AppIcon :name="m.icon" :size="20" />
        <span>{{ m.title }}</span>
        <SBadge v-if="m.index === '/notifications' && unread > 0" :value="unread" :max="99" />
      </button>
      <button v-for="m in userLinks" :key="m.index" class="drawer-item" :class="{ active: isActive(m.index) }" @click="$emit('navigate', m.index)">
        <AppIcon :name="m.icon" :size="20" />
        <span>{{ m.title }}</span>
      </button>
    </nav>
    <div class="drawer-spacer" />
    <div class="drawer-user">
      <span class="avatar"><img v-if="avatarData" :src="avatarData" alt="本人头像" /><template v-else>{{ avatarText }}</template></span>
      <div class="drawer-user-meta">
        <b>{{ displayName }}</b>
        <small>{{ roleLabel }}</small>
      </div>
      <button type="button" class="icon-btn" title="退出登录" aria-label="退出登录" @click="$emit('logout')">
        <AppIcon name="logout" :size="18" />
      </button>
    </div>
  </aside>
</template>

<style scoped>
.drawer-backdrop {
  position: fixed;
  z-index: 40;
  inset: 0;
  background: var(--backdrop);
  backdrop-filter: blur(1px);
}
.drawer {
  position: fixed;
  z-index: 50;
  inset: 0 auto 0 0;
  width: 280px;
  min-height: 100%;
  display: flex;
  flex-direction: column;
  padding: 20px 14px 16px;
  background: var(--surface);
  border-right: 1px solid var(--border);
  box-shadow: 12px 0 32px rgba(35, 55, 45, .18);
  transition: transform var(--dur-3) var(--ease), visibility 0s linear 0s;
}
.drawer.collapsed {
  transform: translateX(-100%);
  visibility: hidden;
  transition: transform var(--dur-3) var(--ease), visibility 0s linear .24s;
}
.drawer-brand { display: flex; align-items: center; gap: 10px; padding: 6px 8px 20px; }
.brand-mark { color: #2f5d46; display: grid; place-items: center; }
.brand-name {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 600;
  letter-spacing: .06em;
  white-space: nowrap;
  color: #23372d;
}
.brand-sub { font-size: 9px; letter-spacing: .14em; color: var(--text-4); margin-top: 2px; }
.drawer-menu { display: flex; flex-direction: column; gap: 4px; }
.drawer-item {
  all: unset;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: var(--r-md);
  color: var(--text-2);
  font-size: 15px;
  cursor: pointer;
}
.drawer-item:hover { background: var(--surface-2); color: var(--text-1); }
.drawer-item.active { background: var(--primary-weak); color: var(--primary-active); font-weight: 600; }
.drawer-spacer { flex: 1; }
.drawer-user {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 10px;
  border-top: 1px solid var(--hairline);
}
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
.drawer-user-meta { flex: 1; min-width: 0; }
.drawer-user-meta b { display: block; font-size: 14px; color: var(--text-1); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.drawer-user-meta small { color: var(--text-3); font-size: var(--fs-caption); }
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
</style>
