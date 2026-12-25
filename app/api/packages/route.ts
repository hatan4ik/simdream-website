import { NextResponse } from 'next/server';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';
import { throttleRequest } from '@/lib/security/throttle';

const CATALOG_CACHE_HEADERS = { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600' };
const NO_STORE = { 'Cache-Control': 'no-store' };

export async function GET(request: Request) {
  const throttled = await throttleRequest(request, 'packages-read-ip', {
    tooManyMessage: 'Too many catalog requests. Please wait and try again.',
  });
  if (throttled) return throttled;

  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const slug = searchParams.get('slug');

  if (slug) {
    const pkg = SIMULATOR_PACKAGES.find((item) => item.slug === slug);
    if (!pkg) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404, headers: NO_STORE });
    }
    return NextResponse.json(pkg, { headers: CATALOG_CACHE_HEADERS });
  }

  const packages = category ? SIMULATOR_PACKAGES.filter((p) => p.category === category) : [...SIMULATOR_PACKAGES];
  return NextResponse.json(packages, { headers: CATALOG_CACHE_HEADERS });
}
