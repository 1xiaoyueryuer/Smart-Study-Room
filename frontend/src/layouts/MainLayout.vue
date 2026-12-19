<script setup>
import { pageMotion } from '../composables/motion'
import { ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { message } from '../components/ui/feedback'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useThemeStore } from '../stores/theme'
import { useAvatarStore } from '../stores/avatar'
import { logout as logoutApi } from '../api/auth'
import MobileTopbar from '../components/MobileTopbar.vue'
import DesktopTopbar from '../components/DesktopTopbar.vue'
import MobileSidebar from '../components/MobileSidebar.vue'
import { useMobileTitleAnimation } from '../composables/useMobileTitleAnimation.js'
import { useLayoutNavigation } from '../composables/useLayoutNavigation.js'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const notifStore = useNotificationStore()
const themeStore = useThemeStore()
const avatarStore = useAvatarStore()
const narrowMediaQuery = window.matchMedia('(max-width: 1024px)')
const mobileTitleProgress = ref(0)
const mobilePageTitle = ref('')
const contentRef = ref(null)
const { setup: setupMobileTitleAnimation, cleanup: cleanupMobileTitleAnimation } = useMobileTitleAnimation({
  route, contentRef, mobilePageTitle, mobileTitleProgress
})
const {
  isNarrowScreen, isSidebarCollapsed, isAtTop, unread, displayName, avatarText, menus, userLinks,
  isActive, go, onLogout, setTheme, openSidebar, closeSidebar, onContentScroll, mount, dispose
} = useLayoutNavigation({
  router, route, auth, notifStore, themeStore, narrowMediaQuery, windowRef: window, logoutApi, message,
  getContentTop: () => contentRef.value?.scrollTop || 0,
  onNarrowChangeComplete: () => nextTick(setupMobileTitleAnimation),
  setIntervalFn: (callback, delay) => setInterval(callback, delay),
  clearIntervalFn: timer => clearInterval(timer)
})
watch(() => auth.user?.id, () => avatarStore.load(), { immediate: true })
onMounted(() => {
  mount()
  nextTick(setupMobileTitleAnimation)
})
onUnmounted(() => {
  cleanupMobileTitleAnimation()
  dispose()
})
</script>

<template>
  <div class="shell">
    <!-- 全站背景：与座位预约页同一张阅览室照片，70% 不透明度 -->
    <div class="app-bg" aria-hidden="true"></div>
    <MobileTopbar
      v-if="isNarrowScreen"
      :sidebar-collapsed="isSidebarCollapsed"
      :at-top="isAtTop"
      :menus="menus"
      :current-path="route.path"
      :page-title="mobilePageTitle"
      :title-progress="mobileTitleProgress"
      @open-sidebar="openSidebar"
      @navigate="go"
    />

    <DesktopTopbar
      v-if="!isNarrowScreen"
      :menus="menus"
      :user-links="userLinks"
      :unread="unread"
      :current-path="route.path"
      :route-key="route.fullPath"
      :display-name="displayName"
      :avatar-text="avatarText"
      :avatar-data="avatarStore.data"
      :is-admin="auth.isAdmin"
      :role-label="auth.roleLabel"
      :theme-mode="themeStore.mode"
      @navigate="go"
      @logout="onLogout"
      @theme="setTheme"
    />
    <MobileSidebar
      v-if="isNarrowScreen"
      :is-collapsed="isSidebarCollapsed"
      :menus="menus"
      :user-links="userLinks"
      :unread="unread"
      :current-path="route.path"
      :display-name="displayName"
      :avatar-text="avatarText"
      :avatar-data="avatarStore.data"
      :role-label="auth.roleLabel"
      @close="closeSidebar"
      @navigate="go"
      @logout="onLogout"
    />

    <section ref="contentRef" class="content" @scroll="onContentScroll">
      <main class="page-body">
        <router-view v-slot="{ Component }">
          <Transition :css="false" mode="out-in" @enter="pageMotion.enter" @leave="pageMotion.leave" @enter-cancelled="pageMotion.cancel" @leave-cancelled="pageMotion.cancel" @after-enter="setupMobileTitleAnimation">
            <div :key="route.path" class="route-surface"><component :is="Component" /></div>
          </Transition>
        </router-view>
      </main>
    </section>
  </div>
</template>

<style scoped>
.shell {
  position: relative;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--canvas);
}
/* 全站页面背景：阅览室照片固定铺满视口，60% 透明（即 40% 不透明度） */
.app-bg {
  position: fixed;
  inset: 0;
  z-index: 0;
  background: url('/images/booking-bg.jpg') center / cover no-repeat;
  opacity: .4;
  pointer-events: none;
}

/* ============ 内容区 ============ */
.content {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}
.page-body { min-height: 100%; }
</style>
