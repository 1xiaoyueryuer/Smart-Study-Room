import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import * as vue from 'vue'
import * as ssr from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { formatCampusDateTime } from '../src/composables/campusDateTime.js'
import { violationLabels, violationStatuses } from '../src/composables/recordLabels.js'

const record = (extra = {}) => ({
  id: 9,
  type: 'no_show',
  source: 'automatic',
  status: 'active',
  occurred_at: '2026-12-16T18:45:00+08:00',
  registered_at: '2026-12-16T18:45:06+08:00',
  reason: '签到期限到达仍未签到',
  reservation_id: 558,
  registrant_display_name: null,
  notified_at: '2026-12-16T18:45:06+08:00',
  revocation: null,
  subject: { id: 2, username: '202600001', real_name: '林晓雨', campus_id: '202600001' },
  ...extra
})

async function renderViolation(recordValue) {
  const source = await readFile(new URL('../src/components/ViolationRecord.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const context = vm.createContext({ defineProps: () => ({ record: recordValue }) })
  const scriptModule = new vm.SourceTextModule(
    descriptor.scriptSetup.content + String.fromCharCode(10) + 'export { violationStatuses, sourceLabels, typeLabel, sourceLabel, formatCampusDateTime, violationLabels }',
    { context }
  )
  await scriptModule.link(specifier => {
    const values = specifier.endsWith('/campusDateTime.js')
      ? { formatCampusDateTime }
      : specifier.endsWith('/recordLabels.js')
        ? { violationLabels, violationStatuses }
        : null
    assert.ok(values, specifier)
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await scriptModule.evaluate()
  const compiled = compileTemplate({ source: descriptor.template.content, filename: 'ViolationRecord.vue', id: 's21record', ssr: true, ssrCssVars: [] })
  const module = new vm.SourceTextModule(compiled.code, { context })
  await module.link(specifier => {
    const values = specifier === 'vue' ? vue : ssr
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await module.evaluate()
  return ssr.renderToString(vue.createSSRApp(
    { props: ['record'], setup: () => scriptModule.namespace, ssrRender: module.namespace.ssrRender },
    { record: recordValue }
  ))
}

test('admin violation summary card follows the restriction table layout', async () => {
  const html = await renderViolation(record())
  assert.match(html, /违规记录 #9/)
  assert.match(html, /record-status--active[^>]*>\s*有效/)
  assert.match(html, /系统登记/)
  assert.match(html, /姓名<\/th><td>林晓雨<\/td>/)
  assert.match(html, /学号<\/th><td>202600001<\/td>/)
  assert.match(html, /违规类型<\/th><td>超时未签到<\/td>/)
  assert.match(html, /发生时间<\/th><td[^>]*>2026-12-16 18:45:00/)
  assert.match(html, /登记时间<\/th><td[^>]*>2026-12-16 18:45:06/)
  assert.match(html, /违规说明<\/th><td[^>]*>签到期限到达仍未签到/)
  assert.doesNotMatch(html, /主体#|202600001 \/ 202600001/)
  assert.doesNotMatch(html, /关联预约|登记人|通知时间|撤销原因|查看详情/)
})

test('admin violation list has no detail action and keeps the summary cards only', async () => {
  const admin = await readFile(new URL('../src/components/admin/AdminRecords.vue', import.meta.url), 'utf8')
  assert.match(admin, /<ViolationRecord v-for="item in items" :key="item.id" :record="item" \/>/)
  assert.doesNotMatch(admin, /查看详情|openViolation|selectedViolation|summary-only/)
  assert.doesNotMatch(admin, /主体#|发生：\{\{ formatCampusDateTime\(item\.occurred_at\) \}\}；登记：/)
})
