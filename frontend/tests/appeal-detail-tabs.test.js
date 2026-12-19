import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

test('admin appeal detail keeps complaint-style original and progress tabs with matching content', async () => {
  const source = (await Promise.all(['../src/components/admin/AppealManagement.vue','../src/composables/useAppealManagement.js'].map(file=>readFile(new URL(file,import.meta.url),'utf8')))).join(' ')
  assert.match(source, /activeDetailTab=ref\('original'\)/)
  assert.match(source, /activeDetailTab\.value='original'/)
  assert.match(source, /aria-label="申诉详情分类"/)
  assert.match(source, />申诉原件</)
  assert.match(source, />审核进度</)
  assert.match(source, /function subjectText/)
  assert.match(source, /return `\$\{name\} \/ \$\{campus\}`/)
  assert.doesNotMatch(source.slice(source.indexOf('function subjectText'), source.indexOf('function timelineTime')), /role|status|学生|教职工|启用|停用/)

  const originalStart = source.indexOf('v-show="activeDetailTab===\'original\'"')
  const progressStart = source.indexOf('v-show="activeDetailTab===\'progress\'"')
  assert.ok(originalStart > 0 && progressStart > originalStart)
  const originalBlock = source.slice(originalStart, progressStart)
  const progressBlock = source.slice(progressStart)

  for (const text of ['申诉信息', '申诉编号', '申诉人', '当前状态', '提交时间', '申诉说明', '违规记录与原申诉期限', '原通知时间', '原申诉截止', 'ProtectedAttachment']) {
    assert.match(originalBlock, new RegExp(text), `申诉原件 should contain ${text}`)
  }
  assert.doesNotMatch(originalBlock, /审核处理|审核结果|管理核查来源|当前能否预约|管理私有审核依据|进度时间线|审核本申诉/)

  for (const text of ['审核处理', '审核本申诉', '审核结果', '预约限制调整详情', '管理私有审核依据', '进度时间线', 'appeal-timeline']) {
    assert.match(progressBlock, new RegExp(text), `审核进度 should contain ${text}`)
  }
  assert.doesNotMatch(progressBlock, /申诉信息|申诉说明|违规记录与原申诉期限|ProtectedAttachment|section="original"/)
  assert.doesNotMatch(progressBlock, /管理核查来源|当前能否预约|查看预约|查看工单|查看核实记录|management_context|openSource/)

  assert.match(originalBlock, /record-section request-info/)
  assert.match(originalBlock, /record-meta ruled/)
  assert.match(progressBlock, /record-section request-info/)
  assert.match(progressBlock, /timeline-time/)
  assert.match(progressBlock, /timeline-rail/)
})
