import { NextResponse, type NextRequest } from 'next/server'

function cors(request: NextRequest): Record<string, string> {
  const origin = request.headers.get('origin') ?? ''
  const allowed = origin === 'atelier://' || /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)
  if (!allowed) return {}
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'content-type, cookie, authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, OPTIONS',
    Vary: 'Origin',
  }
}

export function middleware(request: NextRequest) {
  const headers = cors(request)
  if (request.method === 'OPTIONS') return new NextResponse(null, { headers })
  const response = NextResponse.next()
  for (const [key, value] of Object.entries(headers)) response.headers.set(key, value)
  return response
}

export const config = { matcher: '/api/:path*' }
