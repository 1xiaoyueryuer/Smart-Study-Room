import test from 'node:test'
import assert from 'node:assert/strict'
import { reactive } from 'vue'
import { useNumberInput } from '../src/composables/useNumberInput.js'

function setup(overrides = {}) {
  const events = []
  const props = reactive({ modelValue: 5, min: 1, max: 10, step: 2, disabled: false, ...overrides })
  const emit = (event, value) => events.push([event, value])
  const input = useNumberInput({ props, emit })
  return { props, input, events }
}

test('number input commits truncated clamped values and resets non-finite input', () => {
  const { input, events } = setup()
  const target = { value: '7.9' }
  input.commit({ target })
  assert.equal(target.value, '7')
  assert.deepEqual(events, [['update:modelValue', 7], ['change', 7]])

  events.length = 0
  const unchanged = { value: '5' }
  input.commit({ target: unchanged })
  assert.equal(unchanged.value, '5')
  assert.deepEqual(events, [])

  const invalid = { value: 'abc' }
  input.commit({ target: invalid })
  assert.equal(invalid.value, '5')
  assert.deepEqual(events, [])

  const clamped = { value: '99' }
  input.commit({ target: clamped })
  assert.equal(clamped.value, '10')
  assert.deepEqual(events, [['update:modelValue', 10], ['change', 10]])
})

test('number input steps by configured step, respects bounds and ignores disabled input', () => {
  const { props, input, events } = setup()
  input.stepBy(2)
  assert.deepEqual(events, [['update:modelValue', 7], ['change', 7]])
  events.length = 0
  props.modelValue = 10
  input.stepBy(2)
  assert.deepEqual(events, [])
  props.modelValue = 4
  props.disabled = true
  input.stepBy(-2)
  assert.deepEqual(events, [])
})

test('number input handles arrow keys with preventDefault', () => {
  const { props, input, events } = setup({ modelValue: 5, step: 1 })
  const prevented = []
  const event = { key: 'ArrowUp', preventDefault: () => prevented.push('prevent') }
  input.onKeydown(event)
  assert.deepEqual(prevented, ['prevent'])
  assert.deepEqual(events, [['update:modelValue', 6], ['change', 6]])
  events.length = 0
  props.modelValue = 6
  input.onKeydown({ key: 'ArrowDown', preventDefault: () => prevented.push('prevent') })
  assert.deepEqual(events, [['update:modelValue', 5], ['change', 5]])
  events.length = 0
  input.onKeydown({ key: 'Enter', preventDefault: () => prevented.push('prevent') })
  assert.equal(events.length, 0)
})
