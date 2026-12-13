import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canManageOrderData,
  getLocalDateTimeForDate,
  getLocalReportDateRange,
  getMonthlyReportDateRange,
  matchesConfiguredAdminCredentials,
  resolveApiAccess,
  selectDataOwner,
} from './authorization.js'

const userId = '64b000000000000000000001'
const otherUserId = '64b000000000000000000002'

test('ordinary accounts are scoped to their own data', () => {
  assert.deepEqual(selectDataOwner(userId, 'user', undefined), { ok: true, ownerId: userId })
  assert.deepEqual(selectDataOwner(userId, 'user', otherUserId), {
    ok: false,
    status: 403,
    error: 'You cannot access another account.',
  })
})

test('admins can select a valid account but cannot select malformed IDs', () => {
  assert.deepEqual(selectDataOwner(userId, 'admin', otherUserId), { ok: true, ownerId: otherUserId })
  assert.deepEqual(selectDataOwner(userId, 'admin', 'not-an-object-id'), {
    ok: false,
    status: 400,
    error: 'Invalid account ID.',
  })
})

test('only public report reads and admin authentication/data routes are allowed', () => {
  assert.equal(resolveApiAccess(['daily-summary'], 'GET'), 'daily-summary')
  assert.equal(resolveApiAccess(['daily-summary'], 'POST'), 'method-not-allowed')
  assert.equal(resolveApiAccess(['monthly-report'], 'GET'), 'monthly-report')
  assert.equal(resolveApiAccess(['monthly-report'], 'POST'), 'method-not-allowed')
  assert.equal(resolveApiAccess(['auth', 'login'], 'POST'), 'admin-auth')
  assert.equal(resolveApiAccess(['auth', 'signup'], 'POST'), 'not-found')
  assert.equal(resolveApiAccess(['data'], 'GET'), 'admin-data')
  assert.equal(resolveApiAccess(['orders'], 'DELETE'), 'admin-data')
  assert.equal(resolveApiAccess(['orders', '64b000000000000000000003'], 'DELETE'), 'admin-data')
  assert.equal(resolveApiAccess(['orders', '64b000000000000000000003'], 'PATCH'), 'admin-data')
  assert.equal(resolveApiAccess(['orders'], 'PATCH'), 'method-not-allowed')
  assert.equal(resolveApiAccess(['admin', 'users'], 'GET'), 'not-found')
})

test('only administrator roles can manage order data', () => {
  assert.equal(canManageOrderData('admin'), true)
  assert.equal(canManageOrderData('user'), false)
})

test('configured admin credentials must both match', () => {
  assert.equal(matchesConfiguredAdminCredentials('admin@example.com', 'correct-horse', 'Admin@example.com', 'correct-horse'), true)
  assert.equal(matchesConfiguredAdminCredentials('admin@example.com', 'wrong-password', 'Admin@example.com', 'correct-horse'), false)
  assert.equal(matchesConfiguredAdminCredentials('other@example.com', 'correct-horse', 'Admin@example.com', 'correct-horse'), false)
  assert.equal(matchesConfiguredAdminCredentials('admin@example.com', 'correct-horse', undefined, 'correct-horse'), false)
})

test('monthly report ranges use India local month boundaries', () => {
  const range = getMonthlyReportDateRange('2024-02')
  assert.ok(range)
  assert.equal(range.start.toISOString(), '2024-01-31T18:30:00.000Z')
  assert.equal(range.end.toISOString(), '2024-02-29T18:30:00.000Z')
  assert.equal(getMonthlyReportDateRange('2024-13'), null)
  assert.equal(getMonthlyReportDateRange(null), null)
})

test('custom report ranges include both India-local date boundaries', () => {
  const range = getLocalReportDateRange('2024-02-29', '2024-03-01')
  assert.ok(range)
  assert.equal(range.start.toISOString(), '2024-02-28T18:30:00.000Z')
  assert.equal(range.end.toISOString(), '2024-03-01T18:30:00.000Z')
  assert.equal(getLocalReportDateRange('2024-02-30', '2024-03-01'), null)
  assert.equal(getLocalReportDateRange('2024-03-02', '2024-03-01'), null)
  assert.equal(getLocalReportDateRange('2024-03-01', null), null)
})

test('admin-selected order dates preserve the current India-local time', () => {
  const createdAt = getLocalDateTimeForDate('2024-02-29', new Date('2024-03-01T10:15:30.456Z'))
  assert.ok(createdAt)
  assert.equal(createdAt.toISOString(), '2024-02-29T10:15:30.456Z')
  assert.equal(getLocalDateTimeForDate('2024-02-30'), null)
})
