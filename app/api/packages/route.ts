import { NextResponse } from 'next/server';
import { SIMULATOR_PACKAGES } from '@/lib/catalog/flight-catalog';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get('category');
  const slug = searchParams.get('slug');

  if (slug) {
    const pkg = SIMULATOR_PACKAGES.find((item) => item.slug === slug);
    if (!pkg) {
      return NextResponse.json({ error: 'Package not found' }, { status: 404 });
    }
    return NextResponse.json(pkg);
  }

  const packages = category ? SIMULATOR_PACKAGES.filter((p) => p.category === category) : [...SIMULATOR_PACKAGES];
  return NextResponse.json(packages);
}
