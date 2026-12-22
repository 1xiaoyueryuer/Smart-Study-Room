import test from 'node:test'
import assert from 'node:assert/strict'
import { ROLE_LABELS, ZONE_LABELS, roleLabel } from '../src/composables/domainLabels.js'
import { roleLabel as lanRoleLabel } from '../src/composables/lanBoard.js'
import { zoneName } from '../src/components/seat3d/seatPresentation.js'

test('shared role labels keep exact labels and fallback semantics', () => {
  assert.deepEqual({ ...ROLE_LABELS }, { student: '学生', staff: '教职工', admin: '管理员' })
  assert.equal(roleLabel('student'), '学生')
  assert.equal(roleLabel('staff'), '教职工')
  assert.equal(roleLabel('admin'), '管理员')
  assert.equal(roleLabel('guest'), 'guest')
  assert.equal(roleLabel(undefined, '未知'), '未知')
  assert.equal(lanRoleLabel('student'), '学生')
  assert.equal(lanRoleLabel('guest'), 'guest')
  assert.equal(lanRoleLabel(''), '未知')
})

test('shared zone labels are single frozen source reused by seat and view modules', () => {
  assert.equal(Object.isFrozen(ZONE_LABELS), true)
  assert.deepEqual({ ...ZONE_LABELS }, { quiet: '静音区', regular: '普通区', discussion: '研讨区', computer: '机房区' })
  assert.equal(zoneName, ZONE_LABELS)
})
