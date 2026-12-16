import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('complaint management keeps formal feedback primary and moves verification/repair progress into optional details', async () => {
  const source = await readFile(new URL('../src/components/admin/ComplaintManagement.vue', import.meta.url), 'utf8')
  const feedbackIndex = source.indexOf('class="verification-form formal-feedback"')
  const detailsIndex = source.indexOf('<details v-if="detail.status===\'processing\'" class="optional-actions">')
  assert.ok(feedbackIndex > 0, 'formal feedback form must exist')
  assert.ok(detailsIndex > feedbackIndex, 'optional actions must follow the primary formal feedback form')
  const detailsEnd = source.indexOf('</details>', detailsIndex)
  assert.ok(detailsEnd > detailsIndex, 'optional actions details must be closed')
  const optional = source.slice(detailsIndex, detailsEnd)
  assert.match(optional, /act\('verification'\)/, 'verification form stays available as an optional action')
  assert.match(optional, /act\('service_progress'\)/, 'repair progress form stays available as an optional action')
  assert.doesNotMatch(optional, /variant="primary"/, 'optional actions must not use primary button styling')
  assert.match(source.slice(0, detailsIndex), /发出正式反馈并等待确认/)
  assert.match(source.slice(0, detailsIndex), /普通报修可直接填写下方正式反馈/)
  assert.match(source.slice(0, detailsIndex), /受理并开始核查/)
  assert.match(optional, /更多处理记录（选填/)
  assert.match(source, /\.optional-actions\{/)

  const detailsStart = source.indexOf("v-show=\"activeDetailTab==='details'\"")
  const progressStart = source.indexOf("v-show=\"activeDetailTab==='progress'\"")
  assert.ok(detailsStart > 0 && progressStart > detailsStart, 'detail modal must contain 诉求详情 and 进度详情 tabs')
  assert.match(source, /aria-label="投诉详情分类"/)
  assert.match(source, />诉求详情</)
  assert.match(source, />进度详情</)
  assert.ok(feedbackIndex > progressStart, 'admin actions must live in the 进度详情 tab')
  assert.match(source.slice(detailsStart, progressStart), /hide-progress/, '诉求详情 must not duplicate the progress list')
  assert.match(source.slice(progressStart), /complaint-timeline/, '进度详情 must render the vertical timeline')
  assert.match(source, /adminEventType/)

  const record = await readFile(new URL('../src/components/ComplaintRecord.vue', import.meta.url), 'utf8')
  assert.match(record, /hideProgress: Boolean/)
  assert.match(record, /!hideProgress && record\.events/)
})
