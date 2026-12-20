import test from 'node:test'
import assert from 'node:assert/strict'
import { useStudyTips } from '../src/composables/useStudyTips.js'

function setup() {
  const listeners = new Map()
  const documentRef = {
    addEventListener(type, handler) { listeners.set(type, handler) },
    removeEventListener(type, handler) { if (listeners.get(type) === handler) listeners.delete(type) }
  }
  const root = { contains: target => target === 'inside' }
  const trigger = { focused: [], focus(options) { this.focused.push(options) } }
  const tips = useStudyTips({ documentRef, getRoot: () => root, getTrigger: () => trigger })
  return { tips, listeners, trigger }
}

test('study tips toggles open and restores trigger focus on explicit close', () => {
  const { tips, trigger } = setup()
  tips.toggle()
  assert.equal(tips.open.value, true)
  tips.toggle()
  assert.equal(tips.open.value, false)
  tips.toggle()
  tips.close()
  assert.equal(tips.open.value, false)
  assert.deepEqual(trigger.focused, [{ preventScroll: true }])
})

test('study tips closes on outside pointerdown without stealing focus and ignores inside targets', () => {
  const { tips, listeners, trigger } = setup()
  tips.start()
  const handler = listeners.get('pointerdown')
  assert.equal(typeof handler, 'function')
  tips.toggle()
  handler({ target: 'inside' })
  assert.equal(tips.open.value, true)
  handler({ target: 'outside' })
  assert.equal(tips.open.value, false)
  assert.deepEqual(trigger.focused, [])
  tips.stop()
  assert.equal(listeners.has('pointerdown'), false)
})

test('study tips closes on focus leaving the root and stays open when focus moves inside', () => {
  const { tips } = setup()
  tips.toggle()
  tips.focusOut({ relatedTarget: null })
  assert.equal(tips.open.value, true)
  tips.focusOut({ relatedTarget: 'inside' })
  assert.equal(tips.open.value, true)
  tips.focusOut({ relatedTarget: 'outside' })
  assert.equal(tips.open.value, false)
})
