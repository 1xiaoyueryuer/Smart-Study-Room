import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import { computed, ref } from 'vue'
import {
  CREDIT_ROSTER_POLICY,
  rosterCounts,
  rosterTabRows,
  validCreditRoster,
  violationTypeText,
} from '../src/composables/creditRoster.js'
import * as creditRosterLogic from '../src/composables/useCreditRoster.js'
import * as campusDateTime from '../src/composables/campusDateTime.js'
import * as tableSort from '../src/composables/useTableSort.js'

const sample = () => ({
  server_now: '2026-12-16T10:00:00+08:00',
  campus_zone: 'Asia/Shanghai',
  policy: { ...CREDIT_ROSTER_POLICY },
  restricted: [{
    user: { id: 22, username: '202500002', real_name: '被限学生', campus_id: '202500002', role: 'student', status: 'active' },
    score: 80,
    violation_count: 2,
    deduction_per_violation: 10,
    reset_at: '2026-12-31T12:15:00+08:00',
    latest_violation: { id: 8, type: 'no_show', occurred_at: '2026-12-16T12:00:00+08:00', registered_at: '2026-12-16T12:15:00+08:00', effective_at: '2026-12-16T12:15:00+08:00' },
    restriction: { id: 5, source: 'automatic', starts_at: '2026-12-16T12:15:00+08:00', ends_at: '2026-12-31T12:15:00+08:00', reason: '15天内累计两条有效违规，暂停新预约15天', version: 1 },
  }],
  warning: [{
    user: { id: 21, username: '202500001', real_name: '预警学生', campus_id: '202500001', role: 'student', status: 'active' },
    score: 90,
    violation_count: 1,
    deduction_per_violation: 10,
    reset_at: '2026-12-31T10:00:00+08:00',
    latest_violation: { id: 7, type: 'abandon', occurred_at: '2026-12-16T10:00:00+08:00', registered_at: '2026-12-16T10:00:00+08:00', effective_at: '2026-12-16T10:00:00+08:00' },
  }],
})

async function component(api) {
  const mounted = [], cleanup = []
  const source = (await readFile(new URL('../src/components/admin/CreditRoster.vue', import.meta.url), 'utf8'))
    .split('<script setup>')[1].split('</script>')[0]
  const context = vm.createContext({ console })
  context.defineExpose = () => {}
  const module = new vm.SourceTextModule(source + '\nexport {data,loading,error,activeTab,keyword,rows,tabs,load,emptyDescription,roleLabel,creditColumns,sortedRows,changeSort}', { context })
  await module.link(specifier => {
    const values = specifier === 'vue'
      ? { ref, computed, onMounted: fn => mounted.push(fn), onBeforeUnmount: fn => cleanup.push(fn) }
      : specifier.endsWith('/api/creditRoster') ? api
        : specifier.endsWith('/campusDateTime.js') ? campusDateTime
          : specifier.endsWith('/creditRoster.js') ? { rosterCounts, rosterTabRows, validCreditRoster, violationTypeText }
            : specifier.endsWith('/useCreditRoster.js') ? creditRosterLogic
              : specifier.endsWith('/useTableSort.js') ? tableSort : { default: {} }
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await module.evaluate()
  return { page: module.namespace, mounted, cleanup }
}

test('credit roster response requires exact BR-15 policy, timestamps and automatic restriction fields', () => {
  const value = sample()
  assert.equal(validCreditRoster(value), true)
  for (const mutate of [
    d => { d.policy.warning_score = 80 },
    d => { d.campus_zone = 'UTC' },
    d => { d.server_now = '2026-12-16 10:00:00' },
    d => { d.restricted[0].restriction.source = 'manual' },
    d => { d.restricted[0].restriction.ends_at = 'bad' },
    d => { d.restricted[0].score = 101 },
    d => { d.warning[0].latest_violation.effective_at = null },
    d => { d.warning[0].user.role = 'admin' },
  ]) {
    const changed = structuredClone(value)
    mutate(changed)
    assert.equal(validCreditRoster(changed), false)
  }
})

test('credit roster tabs stay separate and keyword matches campus id, username or real name', () => {
  const value = sample()
  assert.deepEqual(rosterCounts(value), { restricted: 1, warning: 1 })
  assert.equal(rosterTabRows(value, 'restricted').length, 1)
  assert.equal(rosterTabRows(value, 'warning')[0].user.id, 21)
  assert.equal(rosterTabRows(value, 'warning', '202500001').length, 1)
  assert.equal(rosterTabRows(value, 'warning', '202500002').length, 0)
  assert.equal(rosterTabRows(value, 'restricted', '预警学生').length, 0)
  assert.equal(rosterTabRows(value, 'restricted', '被限学生')[0].user.id, 22)
  assert.equal(violationTypeText('no_show'), '超时未签到')
  assert.equal(violationTypeText('unknown'), 'unknown')
})

test('admin navigation mounts credit roster under discipline and component loads validated data', async () => {
  const admin = await readFile(new URL('../src/views/admin/AdminView.vue', import.meta.url), 'utf8')
  const workspace = await readFile(new URL('../src/composables/useAdminWorkspace.js', import.meta.url), 'utf8')
  const componentSource = await readFile(new URL('../src/components/admin/CreditRoster.vue', import.meta.url), 'utf8')
  assert.match(admin, /label:'纪律'[\s\S]*key:'creditRoster',label:'信誉名单'/)
  assert.match(admin, /<CreditRoster v-if="creditRosterMounted"/)
  assert.match(workspace, /if\s*\(key\s*===\s*'creditRoster'\)\s*creditRosterMounted\.value\s*=\s*true/)
  assert.doesNotMatch(componentSource, /按 BR-15 规则/)
  assert.doesNotMatch(componentSource, /数据时间：/)

  const calls = [], value = sample()
  const { page, mounted } = await component({ getCreditRoster: async () => { calls.push('get'); return { data: value } } })
  assert.equal(mounted.length, 1)
  await mounted[0]()
  assert.equal(calls.length, 1)
  assert.deepEqual(JSON.parse(JSON.stringify(page.data.value)), value)
  assert.equal(page.loading.value, false)
  assert.equal(page.error.value, '')
  assert.deepEqual(JSON.parse(JSON.stringify(page.tabs.value.map(tab => [tab.key, tab.count]))), [['restricted', 1], ['warning', 1]])
  assert.equal(page.rows.value[0].user.id, 22)
  page.activeTab.value = 'warning'
  assert.equal(page.rows.value[0].user.id, 21)
  page.keyword.value = '不存在'
  assert.equal(page.rows.value.length, 0)
  assert.match(page.emptyDescription.value, /没有符合筛选条件的预警学生/)
})

test('credit roster read failure keeps the last successful snapshot and malformed payload is rejected', async () => {
  let response = { data: sample() }
  const api = { getCreditRoster: async () => response }
  const { page, mounted } = await component(api)
  await mounted[0]()
  const previous = page.data.value
  response = Promise.reject(new Error('503 unavailable'))
  await page.load()
  assert.equal(page.data.value, previous)
  assert.match(page.error.value, /503 unavailable/)
  assert.equal(page.loading.value, false)

  response = { data: { ...sample(), warning: [{ user: { id: 21 } }] } }
  const fresh = await component(api)
  await fresh.mounted[0]()
  assert.equal(fresh.page.data.value, null)
  assert.match(fresh.page.error.value, /数据不完整/)
})

test('the credit roster deadline column uses restriction expiry or score recovery according to the tab', async () => {
  const value = sample()
  const original = value.restricted[0]
  value.restricted.push({ ...original, user: { ...original.user, id: 23 }, restriction: { ...original.restriction, ends_at: '2026-12-30T12:15:00+08:00' } })
  const warning = value.warning[0]
  value.warning.push({ ...warning, user: { ...warning.user, id: 24 }, reset_at: '2026-12-30T10:00:00+08:00' })
  const { page, mounted } = await component({ getCreditRoster: async () => ({ data: value }) })
  await mounted[0]()
  page.changeSort('deadline')
  assert.equal(page.creditColumns.value.find(column => column.key === 'deadline').label, '限制截止')
  assert.deepEqual(page.sortedRows.value.map(entry => entry.user.id), [23, 22])
  page.activeTab.value = 'warning'
  assert.equal(page.creditColumns.value.find(column => column.key === 'deadline').label, '分数恢复时间')
  assert.deepEqual(page.sortedRows.value.map(entry => entry.user.id), [24, 21])
})
