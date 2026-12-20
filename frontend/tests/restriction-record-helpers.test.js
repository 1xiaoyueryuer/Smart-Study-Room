import test from 'node:test'
import assert from 'node:assert/strict'
import { restrictionSources, durationText, completeEvaluation } from '../src/composables/restrictionRecord.js'

test('restriction record source labels and duration text stay explicit', () => {
  assert.deepEqual(restrictionSources, {
    automatic: '因累计违规暂停预约',
    legacy: '历史限制',
    manual: '管理员设置'
  })
  assert.equal(durationText(24), '1 天')
  assert.equal(durationText(360), '15 天')
  assert.equal(durationText(15), '15 小时')
  assert.equal(durationText(0), '—')
  assert.equal(durationText(-24), '—')
  assert.equal(durationText('24'), '—')
  assert.equal(durationText(NaN), '—')
})

test('restriction automatic evaluation requires complete source and policy evidence', () => {
  const sources = [
    { id: 1, status: 'active', occurred_at: '2026-12-01T10:00', registered_at: '2026-12-02T10:00' },
    { id: 2, status: 'revoked', occurred_at: '2026-12-03T10:00', registered_at: '2026-12-04T10:00' }
  ]
  const value = {
    policy_version: 'credit_round_v1',
    threshold: 2,
    duration_hours: 360,
    window_start_inclusive: true,
    window_end_inclusive: true,
    evaluated_at: '2026-12-05T10:00',
    window_start: '2026-11-05T10:00',
    window_end: '2026-12-05T10:00',
    source_violations: sources
  }
  assert.equal(completeEvaluation(value), true)
  assert.equal(completeEvaluation({ ...value, policy_version: undefined, threshold: 3, duration_hours: 168 }), false)
  for (const patch of [
    { threshold: 3 },
    { duration_hours: 24 },
    { window_start_inclusive: false },
    { window_end_inclusive: false },
    { evaluated_at: '' },
    { source_violations: sources.slice(0, 1) },
    { source_violations: [sources[0], { ...sources[1], id: 1 }] },
    { source_violations: [sources[0], { ...sources[1], status: 'pending' }] },
    { source_violations: [sources[0], { ...sources[1], registered_at: null }] }
  ]) assert.equal(completeEvaluation({ ...value, ...patch }), false)
  assert.equal(completeEvaluation(null), false)
})
