import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import * as vue from 'vue'
import * as ssr from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { appealStatuses, violationLabels } from '../src/composables/appealForm.js'

const base = {
  id: 70,
  violation_id: 50,
  status: 'submitted',
  version: 1,
  description: '工程模拟申诉说明',
  submitted_at: '2026-10-30T10:00:01+08:00',
  notification_basis: { id: 500, notified_at: '2026-10-30T10:00+08:00', deadline: '2026-11-06T10:00+08:00' },
  violation_snapshot: {
    id: 50,
    type: 'no_show',
    source: 'automatic',
    status: 'active',
    reservation_id: 44,
    occurred_at: '2026-10-29T10:00+08:00',
    registered_at: '2026-10-30T10:00+08:00',
    reason: '提交时保存的原公开事实'
  },
  attachments: [{ id: '00000000-0000-4000-8000-000000000001', display_name: 'evidence.png' }],
  events: [
    { id: 1, type: 'submitted', occurred_at: '2026-10-30T10:00:01+08:00', actor_display_name: '模拟申诉人' }
  ],
  review: null,
  current_eligibility: null
}

async function renderRecord(record, section) {
  const source = await readFile(new URL('../src/components/AppealRecord.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const compiled = compileTemplate({ source: descriptor.template.content, filename: 'AppealRecord.vue', id: 's24record', ssr: true, ssrCssVars: [] })
  assert.equal(compiled.errors.length, 0)
  const context = vm.createContext({})
  const module = new vm.SourceTextModule(compiled.code, { context })
  await module.link(specifier => {
    const values = specifier === 'vue' ? vue : ssr
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await module.evaluate()
  const app = vue.createSSRApp({
    props: ['record', 'section'],
    setup: () => ({ violationLabels, appealStatuses, eligibilityText: () => '当前资格', formatCampusDateTime: value => value == null ? '' : String(value) }),
    ssrRender: module.namespace.ssrRender
  }, { record, section })
  app.component('ProtectedAttachment', { render: () => null })
  app.component('AppealRecalculationSummary', { render: () => null })
  app.component('RestrictionRecord', { render: () => null })
  return ssr.renderToString(app)
}

test('AppealRecord original section keeps only submitted materials and snapshot', async () => {
  const html = await renderRecord(base, 'original')
  for (const text of ['提交时间', '工程模拟申诉说明', '违规记录与原申诉期限', '原申诉截止', '申诉照片（1 张）', '提交时保存的原公开事实']) {
    assert.match(html, new RegExp(text.replace(/[()（）]/g, '\$&')))
  }
  assert.doesNotMatch(html, /申诉 #70 ·|正在等待审核|审核结果|当前能否预约|处理记录/)
})

test('AppealRecord progress section keeps only review status, eligibility, recalculations and events', async () => {
  const html = await renderRecord(base, 'progress')
  for (const text of ['申诉 #70 · 待审核', '正在等待审核', '处理记录', '模拟申诉人']) assert.match(html, new RegExp(text))
  assert.doesNotMatch(html, /提交时间|工程模拟申诉说明|违规记录与原申诉期限|申诉照片|原申诉截止/)
})

test('AppealRecord default section remains the complete owner view', async () => {
  const html = await renderRecord(base, undefined)
  for (const text of ['申诉说明', '工程模拟申诉说明', '正在等待审核', '违规记录与原申诉期限', '申诉照片', '处理记录']) {
    assert.match(html, new RegExp(text))
  }
})

test('admin appeal detail splits original materials and review progress into matching tabs', async () => {
  const source = await readFile(new URL('../src/components/admin/AppealManagement.vue', import.meta.url), 'utf8')
  assert.match(source, /activeDetailTab=ref\('original'\)/)
  assert.match(source, /activeDetailTab\.value='original'/)
  assert.match(source, /aria-label="管理申诉详情分类"/)
  assert.match(source, />申诉原件</)
  assert.match(source, />审核进度</)
  const originalStart = source.indexOf('v-show="activeDetailTab===\'original\'"')
  const progressStart = source.indexOf('v-show="activeDetailTab===\'progress\'"')
  assert.ok(originalStart > 0 && progressStart > originalStart)
  const originalBlock = source.slice(originalStart, progressStart)
  const progressBlock = source.slice(progressStart)
  assert.match(originalBlock, /申诉人：/)
  assert.match(originalBlock, /<AppealRecord :record="detail" section="original" \/>/)
  assert.doesNotMatch(originalBlock, /管理核查来源|管理私有审核依据|审核本申诉|处理记录/)
  assert.match(progressBlock, /管理核查来源（当前）/)
  assert.match(progressBlock, /<AppealRecord :record="detail" section="progress" \/>/)
  assert.match(progressBlock, /管理私有审核依据/)
  assert.match(progressBlock, /审核本申诉/)
  assert.doesNotMatch(progressBlock, /违规记录与原申诉期限|申诉照片|section="original"/)
})
