import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import { readFile } from 'node:fs/promises'
import * as vue from 'vue'
import * as ssr from 'vue/server-renderer'
import { compileTemplate, parse } from '@vue/compiler-sfc'
import { formatCampusDateTime } from '../src/composables/campusDateTime.js'
import { reservationStatuses } from '../src/composables/complaintForm.js'
import { appealStatuses, violationLabels } from '../src/composables/appealForm.js'

const scriptImports = {
  '../composables/campusDateTime.js': { formatCampusDateTime },
  '../composables/complaintForm.js': { reservationStatuses },
  '../composables/appealForm.js': { appealStatuses, violationLabels }
}

async function loadScript(file, exports, props = {}) {
  const source = (await readFile(new URL(file, import.meta.url), 'utf8')).split('<script setup>')[1].split('</script>')[0]
  const context = vm.createContext({ defineProps: () => props })
  const module = new vm.SourceTextModule(source + `\nexport {${exports}}`, { context })
  await module.link(specifier => {
    const values = specifier.endsWith('.vue') ? { default: {} } : scriptImports[specifier]
    assert.ok(values, specifier)
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await module.evaluate()
  return module.namespace
}

async function renderSummaryCard(props) {
  const source = await readFile(new URL('../src/components/RecordSummaryCard.vue', import.meta.url), 'utf8')
  const { descriptor } = parse(source)
  const context = vm.createContext({ defineProps: () => props })
  const scriptModule = new vm.SourceTextModule(descriptor.scriptSetup.content, { context })
  await scriptModule.link(() => {})
  await scriptModule.evaluate()
  const compiled = compileTemplate({ source: descriptor.template.content, filename: 'RecordSummaryCard.vue', id: 's23card', ssr: true, ssrCssVars: [] })
  const module = new vm.SourceTextModule(compiled.code, { context })
  await module.link(specifier => {
    const values = specifier === 'vue' ? vue : ssr
    return new vm.SyntheticModule(Object.keys(values), function () {
      for (const [key, value] of Object.entries(values)) this.setExport(key, value)
    }, { context })
  })
  await module.evaluate()
  return ssr.renderToString(vue.createSSRApp({
    props: ['card'],
    setup: () => scriptModule.namespace,
    ssrRender: module.namespace.ssrRender
  }, { card: props }))
}

test('shared summary card renders the title, status pill and label-value rows used by restriction and violation cards', async () => {
  const html = await renderSummaryCard({
    title: '预约 #558',
    status: '待签到',
    statusTone: 'warning',
    rows: [
      { label: '姓名', value: '林晓雨' },
      { label: '说明', value: '第一行\n第二行', wrap: true }
    ]
  })
  assert.match(html, /<h4>预约 #558<\/h4>/)
  assert.match(html, /record-status--warning[^>]*>\s*待签到/)
  assert.match(html, /姓名<\/th><td[^>]*>林晓雨<\/td>/)
  assert.match(html, /说明<\/th><td class="public-reason">第一行\n第二行<\/td>/)
})

test('reservation summary rows use real reservation fields and keep usage record below the table', async () => {
  const page = await loadScript('../src/components/ReservationRecord.vue', 'statusTones,rows')
  const record = {
    id: 558,
    real_name: '林晓雨',
    username: '202600001',
    res_date: '2026-12-16',
    start_time: '18:00:00',
    end_time: '20:00:00',
    room_name: '静阅自习室',
    seat_no: 'A-01',
    status: 'pending',
    usage_record: null
  }
  assert.deepEqual(JSON.parse(JSON.stringify(page.rows(record))), [
    { label: '姓名', value: '林晓雨' },
    { label: '校园账号', value: '202600001' },
    { label: '预约日期', value: '2026-12-16' },
    { label: '预约时段', value: '18:00:00—20:00:00' },
    { label: '自习室', value: '静阅自习室' },
    { label: '座位', value: 'A-01' }
  ])
  assert.equal(page.statusTones.unused_ended, 'danger')
  assert.equal(page.statusTones.checked_in, 'success')
  const source = await readFile(new URL('../src/components/ReservationRecord.vue', import.meta.url), 'utf8')
  assert.match(source, /<UsageRecordSummary :record="record\.usage_record" \/>/)
  assert.match(source, /title: `预约 #\$\{record\.id\}`/)
  assert.match(source, /reservationStatuses\[record\.status\]/)
})

test('review summary rows show reviewer identity, rating, content and room without reservation or update time', async () => {
  const page = await loadScript('../src/components/ReviewRecord.vue', 'rows')
  const rows = JSON.parse(JSON.stringify(page.rows({
    id: 8,
    rating: 4,
    content: '环境安静，座位舒适。',
    updated_at: '2026-12-16T18:00:00+08:00',
    room_name: '静阅自习室',
    reservation_id: 70,
    hidden: false,
    subject: { id: 2, username: '202600001', real_name: '林晓雨', campus_id: '202600001' }
  })))
  const labels = rows.map(row => row.label)
  assert.deepEqual(labels, ['姓名', '学号', '评分', '评价内容', '自习室'])
  assert.equal(rows[0].value, '林晓雨')
  assert.equal(rows[1].value, '202600001')
  assert.equal(rows[2].value, '4 星')
  assert.equal(rows[3].value, '环境安静，座位舒适。')
  assert.equal(rows[3].wrap, true)
  assert.equal(rows[4].value, '静阅自习室')
  const source = await readFile(new URL('../src/components/ReviewRecord.vue', import.meta.url), 'utf8')
  assert.doesNotMatch(source, /关联预约|更新时间|formatCampusDateTime/)
  assert.match(source, /:card="\{[\s\S]*?status: record\.hidden \? '已隐藏' : '公开'/)
  assert.match(source, /:card="\{[\s\S]*?statusTone: record\.hidden \? 'warning' : 'success'/)
})

test('appeal summary rows show subject, linked violation, type, submitted time and description', async () => {
  const page = await loadScript('../src/components/AppealSummaryRecord.vue', 'statusTones,rows')
  const rows = JSON.parse(JSON.stringify(page.rows({
    id: 70,
    violation_id: 50,
    status: 'submitted',
    submitted_at: '2026-12-16T18:00:00+08:00',
    description: '当日有紧急事项，已提前离场。',
    subject: { id: 2, username: '202600001', real_name: '林晓雨', campus_id: '202600001' },
    violation_snapshot: { type: 'no_show' }
  })))
  assert.deepEqual(rows.map(row => row.label), ['姓名', '学号', '关联违规', '违规类型', '提交时间', '申诉说明'])
  assert.equal(rows[0].value, '林晓雨')
  assert.equal(rows[1].value, '202600001')
  assert.equal(rows[2].value, '违规 #50')
  assert.equal(rows[3].value, '超时未签到')
  assert.equal(rows[4].value, '2026-12-16 18:00:00')
  assert.equal(rows[5].value, '当日有紧急事项，已提前离场。')
  assert.equal(rows[5].wrap, true)
  assert.equal(page.statusTones.approved, 'success')
  assert.equal(page.statusTones.submitted, 'warning')
})

test('reservation admin page uses summary cards only while review and appeal keep their detail actions', async () => {
  const adminRecords = await readFile(new URL('../src/components/admin/AdminRecords.vue', import.meta.url), 'utf8')
  assert.match(adminRecords, /<ReservationRecord v-for="item in items" :key="item.id" :record="item" \/>/)
  assert.doesNotMatch(adminRecords, /<h4>预约#\{\{item\.id\}\}/)
  assert.doesNotMatch(adminRecords, /查看预约详情/)
  const adminRecordsLogic = await readFile(new URL('../src/composables/useAdminRecords.js', import.meta.url), 'utf8')
  assert.match(adminRecordsLogic, /async function open\(id\)/)

  const review = await readFile(new URL('../src/components/admin/ReviewManagement.vue', import.meta.url), 'utf8')
  assert.match(review, /<ReviewRecord :record="item" \/>/)
  assert.doesNotMatch(review, /评价#\{\{item\.id\}\} ·/)
  assert.match(review, /查看评价详情/)

  const appeal = await readFile(new URL('../src/components/admin/AppealManagement.vue', import.meta.url), 'utf8')
  assert.match(appeal, /<AppealSummaryRecord :record="item" \/>/)
  assert.doesNotMatch(appeal, /申诉#\{\{item\.id\}\} · 违规#/)
  assert.doesNotMatch(appeal, /class="appeal-list"/)
  assert.match(appeal, /查看原件和进度/)

  for (const source of [review, appeal]) {
    assert.match(source, /\.record-actions\{[^}]*margin-top:16px/)
  }
})
