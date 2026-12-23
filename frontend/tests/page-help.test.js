import test from 'node:test'
import assert from 'node:assert/strict'
import { usePageHelp } from '../src/composables/usePageHelp.js'

function setup(initialMatches) {
  const listeners = new Map()
  let closeCount = 0
  const media = {
    matches: initialMatches,
    addEventListener(type, handler) { listeners.set(type, handler) },
    removeEventListener(type, handler) { if (listeners.get(type) === handler) listeners.delete(type) }
  }
  const panel = { close() { closeCount++ } }
  const help = usePageHelp({ getMedia: () => media, getPanel: () => panel })
  return { help, media, listeners, closes: () => closeCount }
}

test('page help starts narrow only when the media query matches', () => {
  assert.equal(setup(true).help.narrow.value, true)
  assert.equal(setup(false).help.narrow.value, false)
})

test('page help closes the header panel and updates narrow state when media changes', () => {
  const { help, media, closes } = setup(false)
  media.matches = true
  help.sync()
  assert.equal(help.narrow.value, true)
  assert.equal(closes(), 1)
})

test('page help registers the media change listener on start and removes it on stop', () => {
  const { help, media, listeners, closes } = setup(false)
  help.start()
  assert.equal(typeof listeners.get('change'), 'function')
  media.matches = true
  listeners.get('change')()
  assert.equal(help.narrow.value, true)
  assert.equal(closes(), 1)
  help.stop()
  assert.equal(listeners.has('change'), false)
})
