import { NextRequest } from 'next/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readWixMemberProfile } from '@/lib/wix/member-profile';

describe('Round-11 ponytail-audit security fixes (#10a, #10b, #19)', () => {
  afterEach(() => {
    vi.doUnmock('@wix/sdk');
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('#10a: contact-only fallback email never inherits loginEmailVerified === true', () => {
    const contactOnly = readWixMemberProfile({
      _id: 'wix-member-contact-only',
      loginEmailVerified: true,
      contact: { emails: ['contact-only@example.test'] },
    });
    expect(contactOnly).toMatchObject({
      id: 'wix-member-contact-only',
      email: 'contact-only@example.test',
      emailVerified: false,
    });

    const verifiedLogin = readWixMemberProfile({
      _id: 'wix-member-login-email',
      loginEmail: 'login@example.test',
      loginEmailVerified: true,
      contact: { emails: ['contact-only@example.test'] },
    });
    expect(verifiedLogin).toMatchObject({
      id: 'wix-member-login-email',
      email: 'login@example.test',
      emailVerified: true,
    });
  });

  it('#10b: getWixMemberAccessToken rejects non-member refresh tokens without calling renewToken', async () => {
    vi.resetModules();
    vi.stubEnv('NEXT_PUBLIC_WIX_CLIENT_ID', 'wix-test-client-id');
    vi.stubEnv('NODE_ENV', 'test');

    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      sessionStorage: {
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => store.set(key, value),
        removeItem: (key: string) => store.delete(key),
      },
    });

    const renewToken = vi.fn();
    vi.doMock('@wix/sdk', () => ({
      OAuthStrategy: (options: unknown) => options,
      createClient: (config: { auth: { tokenStorage: { getTokens(): unknown; setTokens(value: unknown): void } } }) => ({
        auth: {
          getTokens: () => config.auth.tokenStorage.getTokens(),
          setTokens: (tokens: unknown) => config.auth.tokenStorage.setTokens(tokens),
          renewToken,
        },
      }),
    }));

    const memberClient = await import('@/lib/wix/member-client');
    const client = memberClient.getWixMemberClient();

    // Expired access token with visitor refresh token must NOT call renewToken.
    client.auth.setTokens({
      accessToken: { value: 'expired-visitor-token', expiresAt: 1 },
      refreshToken: { value: 'visitor-refresh-token', role: 'visitor' },
    } as never);
    await expect(memberClient.getWixMemberAccessToken()).resolves.toBeNull();
    expect(renewToken).not.toHaveBeenCalled();

    // Unexpired access token with visitor refresh token is also refused.
    client.auth.setTokens({
      accessToken: { value: 'live-visitor-token', expiresAt: Math.floor(Date.now() / 1_000) + 600 },
      refreshToken: { value: 'visitor-refresh-token', role: 'visitor' },
    } as never);
    await expect(memberClient.getWixMemberAccessToken()).resolves.toBeNull();
    expect(renewToken).not.toHaveBeenCalled();
  });

  it('#19: POST /api/subscriptions/checkout handles mixed-case and uppercase Content-Type headers', async () => {
    const wixModule = await import('@/lib/wix');
    vi.spyOn(wixModule, 'resolveWixPlanId').mockResolvedValue(null);
    const { POST } = await import('@/app/api/subscriptions/checkout/route');

    const jsonRes = await POST(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'Application/JSON; Charset=UTF-8',
          Accept: 'text/html, application/json',
          Origin: 'https://simdream.co.il',
        },
        body: JSON.stringify({ planId: 'flight-foundations-5x60', language: 'en' }),
      })
    );
    expect(jsonRes.status).toBe(200);
    const jsonBody = (await jsonRes.json()) as { planId: string; checkoutUrl: string };
    expect(jsonBody.planId).toBe('flight-foundations-5x60');
    expect(jsonBody.checkoutUrl).toContain('/en/contact?');

    const formRes = await POST(
      new NextRequest('https://simdream.co.il/api/subscriptions/checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'APPLICATION/X-WWW-FORM-URLENCODED; CHARSET=UTF-8',
          Accept: 'application/json',
          Origin: 'https://simdream.co.il',
        },
        body: new URLSearchParams({ planId: 'flight-foundations-5x60', language: 'fr' }).toString(),
      })
    );
    expect(formRes.status).toBe(200);
    const formBody = (await formRes.json()) as { planId: string; checkoutUrl: string };
    expect(formBody.planId).toBe('flight-foundations-5x60');
    expect(formBody.checkoutUrl).toContain('/fr/contact?');
  });
});
