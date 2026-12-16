import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import * as vue from 'vue'
import * as ssr from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { formatCampusDateTime } from '../src/composables/campusDateTime.js'
import { violationLabels } from '../src/composables/appealForm.js'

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

async function renderViolation(recordValue, summaryOnly = false) {
  const source = await readFile(new URL('../src/components/ViolationRecord.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const context = vm.createContext({ defineProps: () => ({ record: recordValue, summaryOnly }) })
  const scriptModule = new vm.SourceTextModule(
    descriptor.scriptSetup.content + '\nexport { violationStatuses, sourceLabels, typeLabel, sourceLabel, registrantText, formatCampusDateTime, violationLabels }',
    { context }
  )
  await scriptModule.link(specifier => {
    const values = specifier.endsWith('/campusDateTime.js')
      ? { formatCampusDateTime }
      : specifier.endsWith('/appealForm.js')
        ? { violationLabels }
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
    { props: ['record', 'summaryOnly'], setup: () => scriptModule.namespace, ssrRender: module.namespace.ssrRender },
    { record: recordValue, summaryOnly }
  ))
}

test('admin violation summary card follows the restriction table layout', async () => {
  const html = await renderViolation(record(), true)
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
  assert.doesNotMatch(html, /登记人|通知时间|关联预约|撤销原因/)
})

test('violation detail keeps source, reservation, notification and revocation facts', async () => {
  const automaticHtml = await renderViolation(record())
  assert.match(automaticHtml, /关联预约<\/th><td>预约 #558/)
  assert.match(automaticHtml, /登记人<\/th><td>系统/)
  assert.match(automaticHtml, /通知时间<\/th><td[^>]*>2026-12-16 18:45:06/)

  const revokedHtml = await renderViolation(record({
    status: 'revoked',
    source: 'manual',
    type: 'occupation_refusal',
    reservation_id: null,
    registrant_display_name: '管理员甲',
    reason: '经核实拒不配合清理占座物品。',
    revocation: {
      reason: '申诉成立，撤销原违规。',
      revoked_at: '2026-12-17T10:00:00+08:00',
      revoker_display_name: '管理员乙'
    }
  }))
  assert.match(revokedHtml, /已撤销/)
  assert.match(revokedHtml, /管理员核实登记/)
  assert.match(revokedHtml, /违规类型<\/th><td>核实拒不配合占座<\/td>/)
  assert.match(revokedHtml, /登记人<\/th><td>管理员甲<\/td>/)
  assert.match(revokedHtml, /撤销时间<\/th><td[^>]*>2026-12-17 10:00:00[^<]*<span[^>]*> · 管理员乙<\/span>/)
  assert.match(revokedHtml, /撤销原因<\/th><td[^>]*>申诉成立，撤销原违规。/)
  assert.doesNotMatch(revokedHtml, /关联预约/)
})

test('admin violation list uses the summary card and opens full details from the list', async () => {
  const admin = await readFile(new URL('../src/components/admin/AdminRecords.vue', import.meta.url), 'utf8')
  assert.match(admin, /<ViolationRecord :record="item" summary-only \/>/)
  assert.match(admin, /<SButton size="sm" @click="openViolation\(item\)">查看详情<\/SButton>/)
  assert.match(admin, /<ViolationRecord v-if="selectedViolation" :record="selectedViolation" \/>/)
  assert.match(admin, /违规记录 #\$\{selectedViolation\.id\} 详情/)
  assert.doesNotMatch(admin, /主体#|发生：\{\{ formatCampusDateTime\(item\.occurred_at\) \}\}；登记：/)
})
