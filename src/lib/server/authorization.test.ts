import assert from 'node:assert/strict'
import test from 'node:test'
import { selectDataOwner } from './authorization.js'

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
