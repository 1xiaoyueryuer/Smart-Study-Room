import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('complaint management keeps repair progress and final result visible as separate primary actions', async () => {
  const source = await readFile(new URL('../src/components/admin/ComplaintManagement.vue', import.meta.url), 'utf8')
  const feedbackIndex = source.indexOf('class="verification-form formal-feedback"')
  const repairIndex = source.indexOf('class="verification-form repair-progress-panel"')
  const detailsIndex = source.indexOf('<details v-if="detail.status===\'processing\'" class="optional-actions">')
  assert.ok(feedbackIndex > 0, 'formal feedback form must exist')
  assert.ok(repairIndex > 0 && repairIndex < feedbackIndex, 'facility repair progress must be visible before the final result form')
  assert.ok(detailsIndex > feedbackIndex, 'optional actions must follow the primary formal feedback form')
  const detailsEnd = source.indexOf('</details>', detailsIndex)
  assert.ok(detailsEnd > detailsIndex, 'optional actions details must be closed')
  const optional = source.slice(detailsIndex, detailsEnd)
  assert.match(optional, /act\('verification'\)/, 'verification form stays available as an optional action')
  assert.doesNotMatch(optional, /act\('service_progress'\)/, 'repair progress is no longer hidden in optional details')
  assert.doesNotMatch(optional, /variant="primary"/, 'optional actions must not use primary button styling')
  assert.match(source.slice(0, detailsIndex), /发送处理结果/)
  assert.match(source.slice(repairIndex, feedbackIndex), /工单会保持处理中/)
  assert.match(source.slice(feedbackIndex, detailsIndex), /不再等待用户确认/)
  assert.doesNotMatch(source, /普通报修可直接填写下方正式反馈/)
  assert.match(source.slice(0, detailsIndex), /受理并开始核查/)
  assert.match(optional, /更多处理记录（选填：核实记录）/)
  assert.match(source, /\.optional-actions\{/)

  const detailsStart = source.indexOf("v-show=\"activeDetailTab==='details'\"")
  const progressStart = source.indexOf("v-show=\"activeDetailTab==='progress'\"")
  assert.ok(detailsStart > 0 && progressStart > detailsStart, 'detail modal must contain 诉求详情 and 进度详情 tabs')
  assert.match(source, /aria-label="投诉详情分类"/)
  assert.match(source, />诉求详情</)
  assert.match(source, />进度详情</)
  assert.ok(feedbackIndex > progressStart, 'admin actions must live in the 进度详情 tab')
  const detailsBlock = source.slice(detailsStart, progressStart)
  for (const label of ['诉求单号', '诉求人', '当前状态', '提交时间', '关联位置', '诉求内容', '报修信息', '故障类型', '影响范围', '安全风险', '当前优先级']) {
    assert.match(detailsBlock, new RegExp(label), `诉求详情 must show ${label}`)
  }
  assert.doesNotMatch(detailsBlock, /系统自动/, '诉求详情 must not show 系统自动 note')
  assert.doesNotMatch(detailsBlock, /等级用于处理排序/)
  assert.doesNotMatch(detailsBlock, /不代表维修期限/)
  assert.doesNotMatch(detailsBlock, /ComplaintRecord/)
  assert.doesNotMatch(detailsBlock, /最新正式回复/)
  assert.match(detailsBlock, /v-if="detail\.service_kind==='facility_repair'"[^>]*>[\s\S]*?报修信息/, '报修信息 only shows for facility repairs')
  const fieldOrder = ['诉求单号', '诉求人', '当前状态', '提交时间', '关联位置', '诉求内容'].map(label => detailsBlock.indexOf(label))
  assert.deepEqual(fieldOrder, [...fieldOrder].sort((a, b) => a - b), '诉求信息 fields must follow the requested order')
  assert.match(source.slice(progressStart), /complaint-timeline/, '进度详情 must render the vertical timeline')
  assert.match(source, /adminEventType/)
  assert.match(source, /\.progress-tab>section>h4\{[^}]*background:var\(--surface-2\)/, '进度详情 section headings share the 诉求信息 light background')
})

test('complaint management exposes accessible sorting on every data column and keeps the details action separate', async () => {
  const source = await readFile(new URL('../src/components/admin/ComplaintManagement.vue', import.meta.url), 'utf8')
  for (const key of ['ticket_no', 'type', 'priority', 'status', 'submitted_at', 'reporter', 'service_target']) {
    assert.match(source, new RegExp(`key:'${key}'`), `${key} must have an explicit sort key`)
  }
  assert.match(source, /:aria-sort="sort\.key===column\.key/)
  assert.match(source, /:aria-label="sortButtonLabel\(column\)"/)
  assert.match(source, /@click="changeSort\(column\.key\)"/)
  assert.match(source, /<th>详情<\/th>/, 'details stays an action column without a sort key')
  assert.match(source, /key:'priority',label:'优先级'/, 'repair priority is available as its own visible column')
  assert.match(source, /item\.initial_priority\?item\.initial_priority\+'级':'—'/)
})
