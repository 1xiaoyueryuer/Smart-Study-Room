import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

const component = file => readFile(new URL(`../src/components/admin/${file}.vue`, import.meta.url), 'utf8')

test('one dialog keeps the request, acceptance, processing and timeline together', async () => {
  const source = await component('ComplaintManagement')
  const info = source.indexOf('class="request-info"')
  const acceptance = source.indexOf('id="complaint-acceptance"')
  const progress = source.indexOf('class="optional-actions repair-progress-panel"')
  const feedback = source.indexOf('class="verification-form formal-feedback"')
  const timeline = source.indexOf('class="timeline-section"')
  assert.ok(info >= 0 && info < acceptance && acceptance < progress && progress < feedback && feedback < timeline)
  assert.match(source, /id="complaint-acceptance"[^>]*@submit\.prevent="act\('accept'\)"/)
  assert.match(source, /form="complaint-acceptance"[^>]*>确认受理/)
  assert.match(source.slice(info, acceptance), /userFacingComplaintDescription\(detail\)/)
  assert.match(source.slice(info, acceptance), /关联预约/)
  assert.match(source.slice(progress, feedback), /act\('service_progress'\)/)
  assert.match(source.slice(feedback, timeline), /act\('feedback'\)/)
  assert.match(source.slice(feedback, timeline), /补充核实记录[\s\S]*?act\('verification'\)/)
  assert.match(source.slice(timeline), /complaint-source-event-\$\{event\.id\}/)
  assert.doesNotMatch(source, /activeDetailTab|受理并开始核查/)
})

test('complaint and repair data columns use the accessible header while details remain an action', async () => {
  const [management, list, header, logic] = await Promise.all([
    component('ComplaintManagement'),
    component('ComplaintAdminList'),
    component('SortableTableHeader'),
    readFile(new URL('../src/composables/useComplaintManagement.js', import.meta.url), 'utf8')
  ])
  for (const key of ['ticket_no', 'type', 'priority', 'status', 'submitted_at', 'reporter', 'service_target']) {
    assert.match(logic, new RegExp(`key:'${key}'`))
  }
  assert.match(list, /<SortableTableHeader[^>]+@sort="\$emit\('sort', \$event\)"/)
  assert.match(header, /<th scope="col" :aria-sort="ariaSort">/)
  assert.match(header, /<button type="button"[^>]+:aria-label="buttonLabel"/)
  assert.match(list, /<th scope="col">详情<\/th>/)
  assert.match(list, /item\.initial_priority\?item\.initial_priority\+'级':'—'/)
  assert.doesNotMatch(list, /已应用|appliedFilterText/)
  assert.match(management, /@sort="changeSort"/)
})
