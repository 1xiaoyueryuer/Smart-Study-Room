import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { nextTick, reactive, watch } from 'vue'

const flush = async () => { await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

async function loadDateFilter(overrides = {}) {
  const events = []
  const props = reactive({ modelValue: '', label: '开始日期', disabled: false, ...overrides })
  const source = (await readFile(new URL('../src/components/RecordDateFilter.vue', import.meta.url), 'utf8')).split('<script setup>')[1].split('</script>')[0]
  const context = vm.createContext({ console })
  const module = new vm.SourceTextModule(source + '\nexport {isValidDate,chooseDate}', { context })
  await module.link(specifier => {
    const exports = specifier === 'vue'
      ? { watch }
      : specifier === './ui/SDatePicker.vue'
        ? { default: {} }
        : null
    assert.ok(exports, `Unmocked import: ${specifier}`)
    return new vm.SyntheticModule(Object.keys(exports), function () {
      for (const [name, value] of Object.entries(exports)) this.setExport(name, value)
    }, { context })
  })
  context.defineProps = () => props
  context.defineEmits = () => (event, ...args) => events.push([event, ...args])
  await module.evaluate()
  return { page: module.namespace, props, events }
}

test('an invalid date already passed by the parent disables the filter', async () => {
  const { events } = await loadDateFilter({ modelValue: '2026-13-45' })
  assert.deepEqual(events, [['validity-change', false]], '初始非法日期必须在挂载时通知父组件')
})

test('valid and empty initial dates are valid', async () => {
  const { events } = await loadDateFilter({ modelValue: '2026-11-27' })
  assert.deepEqual(events, [['validity-change', true]])
  const empty = await loadDateFilter()
  assert.deepEqual(empty.events, [['validity-change', true]])
})

test('changing the parent value to an invalid date disables the filter', async () => {
  const { props, events } = await loadDateFilter({ modelValue: '2026-11-27' })
  props.modelValue = '2026-13-45'
  await flush()
  assert.deepEqual(events.at(-1), ['validity-change', false])
})

test('clearing an invalid value re-enables the filter', async () => {
  const { props, events } = await loadDateFilter({ modelValue: '2026-13-45' })
  props.modelValue = ''
  await flush()
  assert.deepEqual(events.at(-1), ['validity-change', true])
})

test('the calendar picker publishes only valid ISO dates and clears an existing filter', async () => {
  const { page, events } = await loadDateFilter()
  page.chooseDate('2026-02-28')
  assert.deepEqual(events.slice(-2), [['validity-change', true], ['update:modelValue', '2026-02-28']])
  page.chooseDate('2026-02-30')
  assert.deepEqual(events.at(-1), ['validity-change', false])
  page.chooseDate('')
  assert.deepEqual(events.slice(-2), [['validity-change', true], ['update:modelValue', '']])
})

test('admin date filters render one full-width shared date picker control', async () => {
  const filter = await readFile(new URL('../src/components/RecordDateFilter.vue', import.meta.url), 'utf8')
  const picker = await readFile(new URL('../src/components/ui/SDatePicker.vue', import.meta.url), 'utf8')
  assert.match(filter, /<SDatePicker[^>]*:placeholder="`选择\$\{label\}`"[^>]*:dialog-title="label"/)
  assert.doesNotMatch(filter, /record-date-filter__part|type="text"/)
  assert.match(picker, /<span class="s-date__label">\{\{ modelValue \|\| placeholder \}\}<\/span>/)
  assert.doesNotMatch(picker, /\.s-date--dialog \.s-date__trigger/)
})
