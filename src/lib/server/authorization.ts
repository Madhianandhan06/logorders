export type AccessRole = 'user' | 'admin'

export type OwnerSelection =
  | { ok: true; ownerId: string }
  | { ok: false; status: 400 | 403; error: string }

export function selectDataOwner(
  sessionOwnerId: string,
  role: AccessRole,
  requestedOwnerId: unknown,
): OwnerSelection {
  if (requestedOwnerId === undefined) return { ok: true, ownerId: sessionOwnerId }
  if (role !== 'admin') {
    return { ok: false, status: 403, error: 'You cannot access another account.' }
  }
  if (typeof requestedOwnerId !== 'string' || !/^[\da-f]{24}$/i.test(requestedOwnerId)) {
    return { ok: false, status: 400, error: 'Invalid account ID.' }
  }
  return { ok: true, ownerId: requestedOwnerId.toLowerCase() }
}
