import { describe, expect, it } from 'vitest';
import { isReceivingOrigin } from '@/lib/security/same-origin';

describe('isReceivingOrigin', () => {
  it('rejects cross-subdomain same-site preview Origin while allowing same-origin Wix preview Origin', () => {
    const canonicalHost = 'headless-ciwstxzqhgf-hatan4ik-1408.wix-site-host.com';
    const previewOrigin = `https://9prbxd-${canonicalHost}`;

    const sameSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-site',
      },
    });
    expect(isReceivingOrigin(sameSiteReq, previewOrigin)).toBe(false);

    const noFetchSiteReq = new Request(`https://${canonicalHost}/api/bookings`, {
      method: 'PATCH',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
      },
    });
    expect(isReceivingOrigin(noFetchSiteReq, previewOrigin)).toBe(false);

    const sameOriginReq = new Request(`https://${canonicalHost}/api/subscriptions/checkout`, {
      method: 'POST',
      headers: {
        host: canonicalHost,
        origin: previewOrigin,
        'sec-fetch-site': 'same-origin',
      },
    });
    expect(isReceivingOrigin(sameOriginReq, previewOrigin)).toBe(true);
  });
});

describe('POST /api/checkout CSRF and content-type enforcement', () => {
  it('rejects cross-origin and text/plain POST probes', async () => {
    const { POST } = await import('@/app/api/checkout/route');

    const crossOrigin = await POST(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { Origin: 'https://evil.example', 'Content-Type': 'application/json' },
        body: '{}',
      })
    );
    expect(crossOrigin.status).toBe(403);

    const textPlain = await POST(
      new Request('https://simdream.co.il/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: '{}',
      })
    );
    expect(textPlain.status).toBe(415);
  });
});
