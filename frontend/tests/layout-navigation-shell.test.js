import test from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { useLayoutNavigation } from '../src/composables/useLayoutNavigation.js'

function setup(overrides = {}) {
  const calls = { push: [], logout: [], success: [] }
  const listeners = { media: {}, window: {}, timerCleared: [] }
  const media = {
    matches: overrides.matches ?? false,
    addEventListener(event, callback) { listeners.media[event] = callback },
    removeEventListener(event) { delete listeners.media[event] }
  }
  const windowRef = {
    addEventListener(event, callback) { listeners.window[event] = callback },
    removeEventListener(event) { delete listeners.window[event] }
  }
  const route = reactive({ path: overrides.path ?? '/' })
  const router = { push: async target => { calls.push.push(target); route.path = target } }
  const auth = reactive({ isAdmin: overrides.isAdmin ?? false, isOrdinary: overrides.isOrdinary ?? true, token: 'token-1', user: overrides.user ?? { id: 7, real_name: '模拟用户' }, logout() { calls.logout.push('logout') } })
  const notifStore = reactive({ unread: overrides.unread ?? 4, refresh() { calls.unread = (calls.unread || 0) + 1 } })
  const themeStore = reactive({ mode: 'light', setMode(mode) { this.mode = mode } })
  const nav = useLayoutNavigation({
    router, route, auth, notifStore, themeStore, narrowMediaQuery: media, windowRef,
    logoutApi: async token => { calls.logout.push(token); if (overrides.logoutFailure) throw new Error('network') },
    message: { success: text => calls.success.push(text) },
    getContentTop: () => overrides.contentTop ?? 0,
    onNarrowChangeComplete: () => { calls.animation = (calls.animation || 0) + 1 },
    setIntervalFn: (callback, delay) => { calls.timer = { callback, delay }; return 9 },
    clearIntervalFn: id => { listeners.timerCleared.push(id) }
  })
  return { nav, calls, listeners, route, auth, notifStore, themeStore, media, windowRef }
}

test('layout navigation exposes role-specific menus, avatar and unread state', () => {
  const student = setup()
  assert.equal(student.nav.displayName.value, '模拟用户')
  assert.equal(student.nav.avatarText.value, '模')
  assert.equal(student.nav.unread.value, 4)
  assert.deepEqual(student.nav.menus.value.map(item => item.index), ['/', '/booking', '/complaints', '/notifications'])
  assert.deepEqual(student.nav.userLinks.value.map(item => item.index), ['/mine', '/room-reviews', '/profile'])

  const admin = setup({ isAdmin: true, isOrdinary: false, user: { id: 1, username: 'admin' }, unread: 0 })
  assert.deepEqual(admin.nav.menus.value.map(item => item.index), ['/', '/analytics', '/admin', '/lan', '/notifications'])
  assert.deepEqual(admin.nav.userLinks.value.map(item => item.index), ['/profile'])
  assert.equal(admin.nav.displayName.value, 'admin')
  assert.equal(admin.nav.avatarText.value, 'a')
})

test('layout navigation tracks active routes, navigates, controls sidebar and theme', async () => {
  const { nav, calls, route, themeStore } = setup({ matches: true, path: '/admin/users' })
  assert.equal(nav.isActive('/'), false)
  assert.equal(nav.isActive('/admin'), true)
  assert.equal(nav.isActive('/admin/users'), true)
  assert.equal(nav.isActive('/lan'), false)
  assert.equal(nav.isNarrowScreen.value, true)
  nav.openSidebar()
  assert.equal(nav.isSidebarCollapsed.value, false)
  await nav.go('/admin/users')
  assert.deepEqual(calls.push, [])
  assert.equal(nav.isSidebarCollapsed.value, true)
  await nav.go('/admin')
  assert.deepEqual(calls.push, ['/admin'])
  assert.equal(route.path, '/admin')
  assert.equal(nav.isSidebarCollapsed.value, true)
  nav.closeSidebar()
  nav.setTheme('dark')
  assert.equal(themeStore.mode, 'dark')
  nav.openSidebar()
  nav.onKeydown({ key: 'Escape' })
  assert.equal(nav.isSidebarCollapsed.value, true)
})

test('layout navigation logs out with token, clears auth, notifies and redirects', () => {
  const { nav, calls } = setup()
  nav.onLogout()
  assert.deepEqual(calls.logout, ['token-1', 'logout'])
  assert.deepEqual(calls.success, ['已退出登录'])
  assert.deepEqual(calls.push, ['/login'])
})

test('layout navigation mount registers listeners and unread polling only for authenticated roles, and dispose cleans up', () => {
  const { nav, calls, listeners, notifStore, auth } = setup({ matches: true })
  nav.openSidebar()
  nav.mount()
  assert.equal(typeof listeners.media.change, 'function')
  assert.equal(typeof listeners.window.keydown, 'function')
  assert.equal(calls.unread, 1)
  assert.equal(calls.timer.delay, 60000)
  assert.equal(calls.timer.callback, nav.refreshUnread)
  nav.onNarrowChange({ matches: false })
  assert.equal(nav.isNarrowScreen.value, false)
  assert.equal(nav.isSidebarCollapsed.value, false)
  assert.equal(nav.isAtTop.value, true)
  assert.equal(calls.animation, 1)
  nav.onNarrowChange({ matches: true })
  nav.onContentScroll({ currentTarget: { scrollTop: 30 } })
  assert.equal(nav.isAtTop.value, false)
  nav.onContentScroll({ currentTarget: { scrollTop: 0 } })
  assert.equal(nav.isAtTop.value, true)
  nav.onKeydown({ key: 'Escape' })
  assert.equal(nav.isSidebarCollapsed.value, true)
  nav.dispose()
  assert.equal(listeners.media.change, undefined)
  assert.equal(listeners.window.keydown, undefined)
  assert.deepEqual(listeners.timerCleared, [9])

  const guest = setup({ isAdmin: false, isOrdinary: false })
  guest.nav.mount()
  assert.equal(guest.calls.unread, undefined)
  assert.equal(guest.calls.timer, undefined)
  guest.nav.dispose()
  assert.equal(guest.auth.isOrdinary, false)
})
