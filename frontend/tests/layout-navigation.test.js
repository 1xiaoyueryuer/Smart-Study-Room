import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { nextTick, reactive, ref, watch } from 'vue'
import * as userMenuLogic from '../src/composables/useUserMenu.js'
import * as navigationPath from '../src/composables/navigationPath.js'

const flush = async () => { await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

async function loadComponent(file, props, exports, extra = {}) {
  const emits = []
  const listeners = { document: new Map(), window: new Map() }
  const target = prefix => ({
    addEventListener(event, callback) { listeners[prefix].set(event, callback) },
    removeEventListener(event) { listeners[prefix].delete(event) }
  })
  const source = (await readFile(new URL(file, import.meta.url), 'utf8')).split('<script setup>')[1].split('</script>')[0]
  const context = vm.createContext({
    document: target('document'),
    window: target('window'),
    ...extra
  })
  const module = new vm.SourceTextModule(source + `\nexport {${exports}}`, { context })
  await module.link(specifier => {
    const values = specifier === 'vue'
      ? { ref, watch, onMounted: extra.onMounted, onUnmounted: extra.onUnmounted }
      : specifier.endsWith('/useUserMenu.js')
        ? userMenuLogic
        : specifier.endsWith('/navigationPath.js')
          ? navigationPath
          : { default: {} }
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  context.defineProps = () => props
  context.defineEmits = () => (event, ...args) => emits.push([event, ...args])
  await module.evaluate()
  return { page: module.namespace, emits, listeners }
}

test('desktop navigation closes its user menu on navigation, route change, outside click, escape and unmount', async () => {
  let mounted, unmounted
  const props = reactive({
    account: {
      userLinks: [],
      routeKey: '/',
      displayName: '测试用户',
      avatarText: '测',
      avatarData: '',
      roleLabel: '学生',
      themeMode: 'light'
    }
  })
  const { page, emits, listeners } = await loadComponent(
    '../src/components/UserMenu.vue',
    props,
    'userMenuOpen,userMenuRef,navigate,logout,onDocumentClick,onKeydown',
    {
      onMounted: callback => { mounted = callback },
      onUnmounted: callback => { unmounted = callback }
    }
  )
  mounted()
  assert.equal(listeners.document.size, 1)
  assert.equal(listeners.window.size, 1)
  page.userMenuOpen.value = true
  page.navigate('/booking')
  assert.equal(page.userMenuOpen.value, false)
  assert.deepEqual(emits, [['navigate', '/booking']])
  page.userMenuOpen.value = true
  page.logout()
  assert.equal(page.userMenuOpen.value, false)
  assert.deepEqual(emits.at(-1), ['logout'])
  page.userMenuOpen.value = true
  props.account.routeKey = '/booking'
  await flush()
  assert.equal(page.userMenuOpen.value, false)
  page.userMenuOpen.value = true
  const outside = {}
  page.userMenuRef.value = { contains: target => target === outside }
  page.onDocumentClick({ target: {} })
  assert.equal(page.userMenuOpen.value, false)
  page.userMenuOpen.value = true
  page.onDocumentClick({ target: outside })
  assert.equal(page.userMenuOpen.value, true)
  page.onKeydown({ key: 'Escape' })
  assert.equal(page.userMenuOpen.value, false)
  unmounted()
  assert.equal(listeners.document.size, 0)
  assert.equal(listeners.window.size, 0)
})

test('mobile navigation marks the active route from its current path prop', async () => {
  const props = reactive({ layout: { currentPath: '/profile', menus: [], userLinks: [], isCollapsed: true } })
  const { page } = await loadComponent('../src/components/MobileSidebar.vue', props, 'isActive')
  assert.equal(page.isActive('/profile'), true)
  assert.equal(page.isActive('/'), false)
  props.layout.currentPath = '/'
  assert.equal(page.isActive('/'), true)
  assert.equal(page.isActive('/admin/users'), false)
})
