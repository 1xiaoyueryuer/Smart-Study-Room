import test from 'node:test'
import assert from 'node:assert/strict'
import { nextTick } from 'vue'
import { useLanCopy } from '../src/composables/useLanCopy.js'

test('lan copy writes to clipboard, announces success and clears copied state after timeout', async () => {
  const calls = []
  let timer
  const { copied, copy } = useLanCopy({
    message: { success: text => calls.push(['success', text]) },
    getNavigator: () => ({ clipboard: { writeText: async text => calls.push(['clipboard', text]) } }),
    getDocument: () => { throw new Error('document should not be used for clipboard success') },
    setTimeoutFn: (callback, delay) => { calls.push(['timeout', delay]); timer = callback; return 1 }
  })
  await copy('http://192.168.1.5:8081')
  assert.deepEqual(calls.slice(0, 2), [['clipboard', 'http://192.168.1.5:8081'], ['success', '接入地址已复制']])
  assert.equal(copied.value, 'http://192.168.1.5:8081')
  assert.equal(calls[2][1], 2000)
  timer()
  await nextTick()
  assert.equal(copied.value, '')
})

test('lan copy falls back to a temporary textarea when clipboard is unavailable and ignores empty text', async () => {
  const calls = []
  const area = { value: '', style: {}, select() { calls.push(['select', this.value]) }, remove() { calls.push(['remove']) } }
  const document = {
    createElement: tag => { calls.push(['create', tag]); return area },
    body: { appendChild: node => calls.push(['append', node === area]) },
    execCommand: command => calls.push(['exec', command])
  }
  const { copied, copy } = useLanCopy({
    message: { success: text => calls.push(['success', text]) },
    getNavigator: () => ({ clipboard: { writeText: async () => { throw new Error('denied') } } }),
    getDocument: () => document,
    setTimeoutFn: () => 1
  })
  await copy('')
  assert.deepEqual(calls, [])
  assert.equal(copied.value, '')
  await copy('http://host:8081')
  assert.deepEqual(calls, [
    ['create', 'textarea'],
    ['append', true],
    ['select', 'http://host:8081'],
    ['exec', 'copy'],
    ['remove'],
    ['success', '接入地址已复制']
  ])
  assert.equal(area.style.position, 'fixed')
  assert.equal(area.style.opacity, '0')
  assert.equal(copied.value, 'http://host:8081')
})
