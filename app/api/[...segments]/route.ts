import type { NextRequest } from 'next/server'
import { handleApiRequest, methodNotAllowed } from '../../../src/lib/server/api'

export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ segments: string[] }> }

async function handle(request: NextRequest, { params }: RouteContext) {
  const { segments } = await params
  return handleApiRequest(request, segments)
}

export const GET = handle
export const POST = handle
export const PATCH = handle
export const PUT = handle
export const DELETE = handle
export const OPTIONS = methodNotAllowed
