<script setup>
import { pageMotion } from '../composables/motion'
import { computed, ref, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { gsap } from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { message } from '../components/ui/feedback'
import { useAuthStore } from '../stores/auth'
import { useNotificationStore } from '../stores/notification'
import { useThemeStore } from '../stores/theme'
import { useAvatarStore } from '../stores/avatar'
import { logout as logoutApi } from '../api/auth'
import MobileTopbar from '../components/MobileTopbar.vue'
import DesktopTopbar from '../components/DesktopTopbar.vue'
import MobileSidebar from '../components/MobileSidebar.vue'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
const notifStore = useNotificationStore()
const themeStore = useThemeStore()
const avatarStore = useAvatarStore()
const narrowMediaQuery = window.matchMedia('(max-width: 1024px)')
const isNarrowScreen = ref(narrowMediaQuery.matches)
const isSidebarCollapsed = ref(narrowMediaQuery.matches)
const isAtTop = ref(true)
const mobileTitleProgress = ref(0)
const mobilePageTitle = ref('')
const contentRef = ref(null)
let titleMedia = null
let timer = null

const unread = computed(() => notifStore.unread)
const displayName = computed(() => auth.user?.real_name || auth.user?.username || '我的')
const avatarText = computed(() => (displayName.value || '?').slice(0, 1))
watch(() => auth.user?.id, () => avatarStore.load(), { immediate: true })

const menus = computed(() => auth.isAdmin
  ? [
      { index: '/', title: '首页', icon: 'home' },
      { index: '/analytics', title: '热力图统计', icon: 'analytics' },
      { index: '/admin', title: '管理端', icon: 'admin' },
      { index: '/lan', title: '局域网', icon: 'lan' },
      { index: '/notifications', title: '消息', icon: 'notification-empty' }
    ]
  : [
      { index: '/', title: '首页', icon: 'home' },
      { index: '/booking', title: '座位预约', icon: 'booking' },
      { index: '/complaints', title: '求助与投诉', icon: 'ticket' },
      { index: '/notifications', title: '消息', icon: 'notification-empty' }
    ])

const userLinks = computed(() => auth.isAdmin
  ? [{ index: '/profile', title: '个人中心', icon: 'profile' }]
  : [
      { index: '/mine', title: '我的预约', icon: 'reservations' },
      { index: '/room-reviews', title: '空间评价', icon: 'ticket' },
      { index: '/profile', title: '个人中心', icon: 'profile' }
    ])

function refreshUnread() {
  notifStore.refresh()
}

function isActive(index) {
  if (index === '/') return route.path === '/'
  return route.path === index || route.path.startsWith(index + '/')
}

async function go(index) {
  if (route.path !== index) await router.push(index)
  if (isNarrowScreen.value) closeSidebar()
}

function onLogout() {
  const token = auth.token
  if (token) void logoutApi(token).catch(() => {})
  auth.logout()
  message.success('已退出登录')
  router.push('/login')
}

function setTheme(mode) {
  themeStore.setMode(mode)
}

function openSidebar() { isSidebarCollapsed.value = false }
function closeSidebar() { isSidebarCollapsed.value = true }

function onNarrowChange(event) {
  isNarrowScreen.value = event.matches
  isSidebarCollapsed.value = event.matches
  isAtTop.value = event.matches ? (contentRef.value?.scrollTop || 0) <= 1 : true
  nextTick(setupMobileTitleAnimation)
}

function onContentScroll(event) {
  if (!isNarrowScreen.value) return
  isAtTop.value = event.currentTarget.scrollTop <= 1
}

function onKeydown(event) {
  if (event.key === 'Escape' && isNarrowScreen.value && !isSidebarCollapsed.value) closeSidebar()
}

function cleanupMobileTitleAnimation() {
  titleMedia?.revert()
  titleMedia = null
  mobileTitleProgress.value = 0
}

function setupMobileTitleAnimation() {
  cleanupMobileTitleAnimation()
  const scroller = contentRef.value
  const heading = scroller?.querySelector('[data-page-title]')
  if (!scroller || !heading) return
  mobilePageTitle.value = heading.querySelector('h1')?.textContent?.trim() || heading.textContent?.trim() || route.meta?.title || ''

  titleMedia = gsap.matchMedia()
  titleMedia.add(
    {
      isNarrow: '(max-width: 1024px)',
      reduceMotion: '(prefers-reduced-motion: reduce)'
    },
    (context) => {
      const { isNarrow, reduceMotion } = context.conditions
      if (!isNarrow) return

      if (reduceMotion) {
        const trigger = ScrollTrigger.create({
          trigger: heading,
          scroller,
          start: 'top 66px',
          onEnter: () => {
            gsap.set(heading, { autoAlpha: 0, y: 0 })
            mobileTitleProgress.value = 1
          },
          onLeaveBack: () => {
            gsap.set(heading, { autoAlpha: 1, y: 0 })
            mobileTitleProgress.value = 0
          }
        })
        return () => trigger.kill()
      }

      const tween = gsap.fromTo(
        heading,
        { autoAlpha: 1, y: 0 },
        {
          autoAlpha: 0,
          y: -12,
          ease: 'none',
          scrollTrigger: {
            trigger: heading,
            scroller,
            start: 'top 86px',
            end: 'top 46px',
            scrub: 0.18,
            invalidateOnRefresh: true,
            onUpdate: (self) => { mobileTitleProgress.value = self.progress }
          }
        }
      )
      return () => tween.kill()
    },
    scroller
  )
  ScrollTrigger.refresh()
}

watch(() => route.fullPath, async () => {
  cleanupMobileTitleAnimation()
  mobilePageTitle.value = ''
  if (contentRef.value) contentRef.value.scrollTop = 0
  await nextTick()
  setupMobileTitleAnimation()
})

onMounted(() => {
  narrowMediaQuery.addEventListener('change', onNarrowChange)
  window.addEventListener('keydown', onKeydown)
  if (auth.isOrdinary || auth.isAdmin) {
    refreshUnread()
    timer = setInterval(refreshUnread, 60000)
  }
  nextTick(setupMobileTitleAnimation)
})
onUnmounted(() => {
  cleanupMobileTitleAnimation()
  narrowMediaQuery.removeEventListener('change', onNarrowChange)
  window.removeEventListener('keydown', onKeydown)
  if (timer) clearInterval(timer)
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
