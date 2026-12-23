import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { nextTick, reactive } from 'vue'
import * as recordDateFilterLogic from '../src/composables/useRecordDateFilter.js'

const flush = async () => { await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }

async function loadDateFilter(overrides = {}) {
  const events = []
  const props = reactive({ modelValue: '', label: '开始日期', disabled: false, ...overrides })
  const source = (await readFile(new URL('../src/components/RecordDateFilter.vue', import.meta.url), 'utf8')).split('<script setup>')[1].split('</script>')[0]
  const context = vm.createContext({ console })
  const module = new vm.SourceTextModule(source + '\nexport {chooseDate}', { context })
  await module.link(specifier => {
    const exports = specifier === 'vue'
      ? {}
      : specifier === './ui/SDatePicker.vue'
        ? { default: {} }
        : specifier.endsWith('/useRecordDateFilter.js')
          ? { useRecordDateFilter: recordDateFilterLogic.useRecordDateFilter }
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

test('invalid parent dates disable the filter and valid or empty dates remain enabled', async () => {
  const invalid = await loadDateFilter({ modelValue: '2026-13-45' })
  assert.deepEqual(invalid.events, [['validity-change', false]])

  const valid = await loadDateFilter({ modelValue: '2026-11-27' })
  assert.deepEqual(valid.events, [['validity-change', true]])

  const empty = await loadDateFilter()
  assert.deepEqual(empty.events, [['validity-change', true]])
})

test('changing and clearing the parent date reports its validity', async () => {
  const { props, events } = await loadDateFilter({ modelValue: '2026-11-27' })
  props.modelValue = '2026-13-45'
  await flush()
  assert.deepEqual(events.at(-1), ['validity-change', false])

  props.modelValue = ''
  await flush()
  assert.deepEqual(events.at(-1), ['validity-change', true])
})

test('the calendar picker publishes valid ISO dates and clears an existing filter', async () => {
  const { page, events } = await loadDateFilter()
  page.chooseDate('2026-02-28')
  assert.deepEqual(events.slice(-2), [['validity-change', true], ['update:modelValue', '2026-02-28']])

  page.chooseDate('2026-02-30')
  assert.deepEqual(events.at(-1), ['validity-change', false])
  page.chooseDate('0000-02-29')
  assert.deepEqual(events.at(-1), ['validity-change', false])
  assert.equal(events.filter(([event]) => event === 'update:modelValue').length, 1)

  page.chooseDate('')
  assert.deepEqual(events.slice(-2), [['validity-change', true], ['update:modelValue', '']])
})

test('admin date filters render one full-width shared date picker control', async () => {
  const filter = await readFile(new URL('../src/components/RecordDateFilter.vue', import.meta.url), 'utf8')
  const picker = await readFile(new URL('../src/components/ui/SDatePicker.vue', import.meta.url), 'utf8')
  assert.match(filter, /<SDatePicker[^>]*:placeholder="`选择\$\{label\}`"[^>]*:dialog-title="asDialog \? label : ''"[^>]*clearable/)
  assert.doesNotMatch(filter, /record-date-filter__part|type="text"/)
  assert.match(picker, /<span class="s-date__label">\{\{ modelValue \|\| placeholder \}\}<\/span>/)
  assert.doesNotMatch(picker, /.s-date--dialog \.s-date__trigger/)
})
