import test from 'node:test'
import assert from 'node:assert/strict'
import { useLazyVisibility } from '../src/composables/useLazyVisibility.js'

test('lazy visibility shows preview content immediately without creating an observer', () => {
  let created = 0
  const lazy = useLazyVisibility({ preview: true, createObserver: () => { created++; return null } })
  assert.equal(lazy.visible.value, true)
  lazy.start()
  assert.equal(created, 0)
  assert.equal(lazy.visible.value, true)
})

test('lazy visibility falls back to visible when observer support is unavailable', () => {
  const lazy = useLazyVisibility({ preview: false, createObserver: () => null })
  assert.equal(lazy.visible.value, false)
  lazy.start()
  assert.equal(lazy.visible.value, true)
})

test('lazy visibility observes until intersecting, disconnects and stops on cleanup', () => {
  let callback, observed = 0, disconnected = 0
  const lazy = useLazyVisibility({
    preview: false,
    createObserver: cb => {
      callback = cb
      return { observe: () => observed++, disconnect: () => disconnected++ }
    }
  })
  lazy.start()
  assert.equal(observed, 1)
  assert.equal(lazy.visible.value, false)
  callback([{ isIntersecting: false }])
  assert.equal(lazy.visible.value, false)
  callback([{ isIntersecting: true }])
  assert.equal(lazy.visible.value, true)
  assert.equal(disconnected, 1)
  lazy.stop()
  assert.equal(disconnected, 1)
})

test('lazy visibility stops an in-flight observer when leaving before intersection', () => {
  let disconnected = 0
  const lazy = useLazyVisibility({
    preview: false,
    createObserver: () => ({ observe() {}, disconnect: () => disconnected++ })
  })
  lazy.start()
  lazy.stop()
  assert.equal(lazy.visible.value, false)
  assert.equal(disconnected, 1)
})
