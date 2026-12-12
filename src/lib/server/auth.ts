import { createHash, randomBytes } from 'node:crypto'
import type { NextRequest, NextResponse } from 'next/server'
import { ObjectId } from 'mongodb'
import { getDatabase } from './db'

export type UserRole = 'user' | 'admin'

export type AuthUser = {
  id: string
  email: string
  role: UserRole
}

export type UserDocument = {
  _id: ObjectId
  email: string
  normalizedEmail: string
  passwordHash?: string
  googleId?: string
  role?: UserRole
  createdAt: Date
}

type SessionDocument = {
  _id: ObjectId
  userId: ObjectId
  tokenHash: string
  expiresAt: Date
}

export class ValidationError extends Error {}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function getEmail(value: unknown): string {
  if (typeof value !== 'string') throw new ValidationError('Email is required.')
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new ValidationError('Enter a valid email address.')
  }
  return email
}

export function getPassword(value: unknown): string {
  if (typeof value !== 'string' || value.length < 6) {
    throw new ValidationError('Password must be at least 6 characters.')
  }
  if (Buffer.byteLength(value, 'utf8') > 72) {
    throw new ValidationError('Password must be no more than 72 bytes.')
  }
  return value
}

export function requiredString(value: unknown, label: string, maximumLength = 400): string {
  if (typeof value !== 'string') throw new ValidationError(`${label} is required.`)
  const result = value.trim()
  if (!result || result.length > maximumLength) {
    throw new ValidationError(`${label} must be between 1 and ${maximumLength} characters.`)
  }
  return result
}

export function duplicateKey(error: unknown): boolean {
  return isRecord(error) && error.code === 11000
}

export function idFrom(value: string): ObjectId | null {
  return /^[\da-f]{24}$/i.test(value) ? new ObjectId(value) : null
}

export function publicUser(user: UserDocument): AuthUser {
  return { id: user._id.toHexString(), email: user.email, role: user.role ?? 'user' }
}

function tokenDigest(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function getAuthenticatedUser(request: NextRequest): Promise<AuthUser | null> {
  const token = request.cookies.get('garland_session')?.value
  if (!token) return null

  const database = await getDatabase()
  const sessions = database.collection<SessionDocument>('sessions')
  const session = await sessions.findOne({ tokenHash: tokenDigest(token), expiresAt: { $gt: new Date() } })
  if (!session) return null

  const users = database.collection<UserDocument>('users')
  const user = await users.findOne({ _id: session.userId })
  return user ? publicUser(user) : null
}

export async function createSession(user: UserDocument, response: NextResponse) {
  const database = await getDatabase()
  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  await database.collection<SessionDocument>('sessions').insertOne({
    _id: new ObjectId(),
    userId: user._id,
    tokenHash: tokenDigest(token),
    expiresAt,
  })
  response.cookies.set('garland_session', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  })
}

export function clearSessionCookie(response: NextResponse) {
  response.cookies.set('garland_session', '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  })
}

export async function enforceAuthRateLimit(request: NextRequest): Promise<boolean> {
  const database = await getDatabase()
  const windowMs = 15 * 60 * 1000
  const windowNumber = Math.floor(Date.now() / windowMs)
  const clientAddress = request.headers.get('x-forwarded-for')?.split(',')[0].trim() || 'unknown'
  const key = createHash('sha256').update(`${windowNumber}:${clientAddress}`).digest('hex')
  const document = await database.collection<{ _id: string; count: number; expiresAt: Date }>('auth_limits')
    .findOneAndUpdate(
      { _id: key },
      {
        $inc: { count: 1 },
        $setOnInsert: { expiresAt: new Date((windowNumber + 2) * windowMs) },
      },
      { upsert: true, returnDocument: 'after' },
    )
  return Boolean(document && document.count > 30)
}
