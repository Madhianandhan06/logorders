import { createHash, timingSafeEqual } from 'node:crypto'

export type AccessRole = 'user' | 'admin'

export type ApiAccess = 'daily-summary' | 'monthly-report' | 'admin-auth' | 'admin-data' | 'method-not-allowed' | 'not-found'

export type OwnerSelection =
  | { ok: true; ownerId: string }
  | { ok: false; status: 400 | 403; error: string }

export function matchesConfiguredAdminCredentials(
  email: string,
  password: string,
  configuredEmail: string | undefined,
  configuredPassword: string | undefined,
): boolean {
  if (!configuredEmail || !configuredPassword) return false
  const passwordDigest = createHash('sha256').update(password).digest()
  const configuredDigest = createHash('sha256').update(configuredPassword).digest()
  return email === configuredEmail.trim().toLowerCase() && timingSafeEqual(passwordDigest, configuredDigest)
}

export function canManageOrderData(role: AccessRole): boolean {
  return role === 'admin'
}

export function resolveApiAccess(path: string[], method: string): ApiAccess {
  const route = path.join('/')
  if (path.length === 1 && path[0] === 'orders' && method === 'DELETE') return 'admin-data'
  if (path.length === 2 && path[0] === 'orders') {
    return method === 'PATCH' || method === 'DELETE' ? 'admin-data' : 'method-not-allowed'
  }

  const allowedMethods: Record<string, { method: string; access: 'daily-summary' | 'monthly-report' | 'admin-auth' | 'admin-data' }> = {
    'daily-summary': { method: 'GET', access: 'daily-summary' },
    'monthly-report': { method: 'GET', access: 'monthly-report' },
    'auth/me': { method: 'GET', access: 'admin-auth' },
    'auth/login': { method: 'POST', access: 'admin-auth' },
    'auth/logout': { method: 'POST', access: 'admin-auth' },
    data: { method: 'GET', access: 'admin-data' },
    customers: { method: 'POST', access: 'admin-data' },
    orders: { method: 'POST', access: 'admin-data' },
  }
  const configuredRoute = allowedMethods[route]

  if (configuredRoute) return method === configuredRoute.method ? configuredRoute.access : 'method-not-allowed'
  if (path.length === 3 && path[0] === 'customers' && path[2] === 'employees') {
    return method === 'POST' ? 'admin-data' : 'method-not-allowed'
  }
  return 'not-found'
}

export function getMonthlyReportDateRange(month: string | null): { start: Date; end: Date } | null {
  if (!month || !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return null

  const [year, monthNumber] = month.split('-').map(Number)
  const istOffsetMs = (5 * 60 + 30) * 60 * 1000
  const getBoundary = (targetMonth: number) => {
    const boundary = new Date(0)
    boundary.setUTCFullYear(year, targetMonth, 1)
    boundary.setUTCHours(0, 0, 0, 0)
    return new Date(boundary.getTime() - istOffsetMs)
  }

  return { start: getBoundary(monthNumber - 1), end: getBoundary(monthNumber) }
}

export function getLocalReportDateRange(
  startDate: string | null,
  endDate: string | null,
): { start: Date; end: Date } | null {
  const isValidDateKey = (value: string | null): value is string => {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
    const date = new Date(`${value}T00:00:00.000Z`)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
  }
  if (!isValidDateKey(startDate) || !isValidDateKey(endDate) || startDate > endDate) return null

  const istOffsetMs = (5 * 60 + 30) * 60 * 1000
  const start = new Date(`${startDate}T00:00:00.000+05:30`)
  const endBoundary = new Date(`${endDate}T00:00:00.000Z`)
  endBoundary.setUTCDate(endBoundary.getUTCDate() + 1)
  return { start, end: new Date(endBoundary.getTime() - istOffsetMs) }
}

export function getLocalDateTimeForDate(dateKey: string | null, referenceTime = new Date()): Date | null {
  if (typeof dateKey !== 'string' || !getLocalReportDateRange(dateKey, dateKey)) return null

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(referenceTime)
  const readPart = (type: string) => timeParts.find((part) => part.type === type)?.value
  const hour = readPart('hour')
  const minute = readPart('minute')
  const second = readPart('second')
  if (!hour || !minute || !second) throw new Error('Could not determine the current India time.')

  const milliseconds = String(referenceTime.getUTCMilliseconds()).padStart(3, '0')
  return new Date(`${dateKey}T${hour}:${minute}:${second}.${milliseconds}+05:30`)
}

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
