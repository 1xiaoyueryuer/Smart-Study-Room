import { computed, ref } from 'vue'

export function useLayoutNavigation({
  router, route, auth, notifStore, themeStore,
  narrowMediaQuery, windowRef, logoutApi, message,
  getContentTop, onNarrowChangeComplete,
  setIntervalFn, clearIntervalFn
}) {
  const isNarrowScreen = ref(narrowMediaQuery.matches)
  const isSidebarCollapsed = ref(narrowMediaQuery.matches)
  const isAtTop = ref(true)
  let timer = null

  const unread = computed(() => notifStore.unread)
  const displayName = computed(() => auth.user?.real_name || auth.user?.username || '我的')
  const avatarText = computed(() => (displayName.value || '?').slice(0, 1))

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
    isAtTop.value = event.matches ? getContentTop() <= 1 : true
    onNarrowChangeComplete?.()
  }
  function onContentScroll(event) {
    if (!isNarrowScreen.value) return
    isAtTop.value = event.currentTarget.scrollTop <= 1
  }
  function onKeydown(event) {
    if (event.key === 'Escape' && isNarrowScreen.value && !isSidebarCollapsed.value) closeSidebar()
  }

  function mount() {
    narrowMediaQuery.addEventListener('change', onNarrowChange)
    windowRef.addEventListener('keydown', onKeydown)
    if (auth.isOrdinary || auth.isAdmin) {
      refreshUnread()
      timer = setIntervalFn(refreshUnread, 60000)
    }
  }
  function dispose() {
    narrowMediaQuery.removeEventListener('change', onNarrowChange)
    windowRef.removeEventListener('keydown', onKeydown)
    if (timer) clearIntervalFn(timer)
    timer = null
  }

  return {
    isNarrowScreen, isSidebarCollapsed, isAtTop, unread, displayName, avatarText, menus, userLinks,
    refreshUnread, isActive, go, onLogout, setTheme, openSidebar, closeSidebar,
    onNarrowChange, onContentScroll, onKeydown, mount, dispose
  }
}
