import { NextResponse } from 'next/server';

const NO_STORE = { 'Cache-Control': 'no-store' };

/**
 * Catch-all API 404 handler so unknown `/api/*` paths return JSON with `no-store`
 * instead of falling through to Next.js's HTML 404 page without proxy CSP headers.
 */
function notFound() {
  return NextResponse.json({ error: 'Not found.' }, { status: 404, headers: NO_STORE });
}

export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
export const HEAD = notFound;
export const OPTIONS = notFound;
