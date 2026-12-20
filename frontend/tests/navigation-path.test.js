import test from 'node:test'
import assert from 'node:assert/strict'
import { isActivePath } from '../src/composables/navigationPath.js'

test('navigation path keeps the home route exact and matches nested routes by segment', () => {
  assert.equal(isActivePath('/', '/'), true)
  assert.equal(isActivePath('/profile', '/'), false)
  assert.equal(isActivePath('/profile', '/profile'), true)
  assert.equal(isActivePath('/admin/users', '/admin'), true)
  assert.equal(isActivePath('/administrator', '/admin'), false)
})
