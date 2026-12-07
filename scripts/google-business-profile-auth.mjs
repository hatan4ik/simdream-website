#!/usr/bin/env node
/**
 * One-time local OAuth2 helper for the SimDream owner to obtain a Google Business Profile API
 * refresh token, Account ID, and Location ID so GET /api/reviews can paginate all Google reviews.
 *
 * Usage:
 *   GOOGLE_BUSINESS_PROFILE_CLIENT_ID=... \
 *   GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET=... \
 *   node scripts/google-business-profile-auth.mjs
 *
 * Prerequisites (Google Cloud Console):
 *   1. Request and receive Google Business Profile API access for your Google Cloud project.
 *   2. Enable "My Business Account Management API", "My Business Business Information API",
 *      and "Google My Business API" (v4 reviews).
 *   3. Create an OAuth 2.0 Client ID (Desktop app or Web app with http://127.0.0.1:4387/callback
 *      authorized as a redirect URI).
 *
 * Nothing is written to disk; copy the printed values straight into `wix env set`.
 */
import crypto from 'node:crypto';
import http from 'node:http';

const CALLBACK_HOST = '127.0.0.1';
const CALLBACK_PORT = Number(process.env.GBP_OAUTH_PORT || 4387);
const REDIRECT_URI = `http://${CALLBACK_HOST}:${CALLBACK_PORT}/callback`;
const OAUTH_SCOPE = 'https://www.googleapis.com/auth/business.manage';

if (process.argv.includes('--help') || process.argv.includes('-h')) {
  console.log(`Usage:
  GOOGLE_BUSINESS_PROFILE_CLIENT_ID=... \\
  GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET=... \\
  node scripts/google-business-profile-auth.mjs

Optional: GBP_OAUTH_PORT=4387 (default 4387; register http://127.0.0.1:<port>/callback in Google Cloud OAuth client).`);
  process.exit(0);
}

const clientId = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_ID?.trim();
const clientSecret = process.env.GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET?.trim();
if (!clientId || !clientSecret) {
  console.error('Missing GOOGLE_BUSINESS_PROFILE_CLIENT_ID or GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET.');
  process.exit(1);
}

const state = crypto.randomBytes(24).toString('hex');
const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
authUrl.searchParams.set('client_id', clientId);
authUrl.searchParams.set('redirect_uri', REDIRECT_URI);
authUrl.searchParams.set('response_type', 'code');
authUrl.searchParams.set('scope', OAUTH_SCOPE);
authUrl.searchParams.set('access_type', 'offline');
authUrl.searchParams.set('prompt', 'consent');
authUrl.searchParams.set('state', state);

function waitForAuthCode() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const reqUrl = new URL(req.url || '/', `http://${CALLBACK_HOST}:${CALLBACK_PORT}`);
      if (reqUrl.pathname !== '/callback') {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Not found');
        return;
      }
      const receivedState = reqUrl.searchParams.get('state');
      const error = reqUrl.searchParams.get('error');
      const code = reqUrl.searchParams.get('code');
      if (error || !code || receivedState !== state) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end(`Authorization failed: ${error || 'invalid state or missing code'}`);
        server.close();
        reject(new Error(`OAuth callback failed: ${error || 'invalid state or missing code'}`));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('SimDream Google Business Profile authorization received. You may close this tab and return to your terminal.');
      server.close();
      resolve(code);
    });
    server.on('error', reject);
    server.listen(CALLBACK_PORT, CALLBACK_HOST, () => {
      console.log('\n1. Open this URL in your browser and sign in with the SimDream Google Business Profile owner account:\n');
      console.log(authUrl.toString());
      console.log(`\n2. Waiting for callback on ${REDIRECT_URI} ...\n`);
    });
  });
}

async function fetchJson(url, init) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${new URL(url).hostname}: ${JSON.stringify(body)}`);
  }
  return body;
}

const code = await waitForAuthCode();

const tokenPayload = await fetchJson('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT_URI,
    grant_type: 'authorization_code',
  }).toString(),
});

const accessToken = tokenPayload.access_token;
const refreshToken = tokenPayload.refresh_token;
if (!accessToken || !refreshToken) {
  throw new Error('Google did not return a refresh_token. Revoke prior app consent at https://myaccount.google.com/permissions and retry.');
}

const authHeaders = { Authorization: `Bearer ${accessToken}`, Accept: 'application/json' };
const accountsPayload = await fetchJson('https://mybusinessaccountmanagement.googleapis.com/v1/accounts', {
  headers: authHeaders,
});
const accounts = Array.isArray(accountsPayload.accounts) ? accountsPayload.accounts : [];

console.log('Authorized successfully!\n');
console.log('Discovered Google Business Profile accounts and locations:');
for (const account of accounts) {
  const accountName = String(account.name || '');
  const accountId = accountName.replace(/^accounts\//, '');
  console.log(`  Account: ${account.accountName || '(unnamed)'} -> GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID=${accountId}`);
  try {
    const locPayload = await fetchJson(
      `https://mybusinessbusinessinformation.googleapis.com/v1/${accountName}/locations?readMask=name,title,storeCode`,
      { headers: authHeaders }
    );
    const locations = Array.isArray(locPayload.locations) ? locPayload.locations : [];
    for (const loc of locations) {
      const locationId = String(loc.name || '').replace(/^locations\//, '');
      console.log(`    Location: ${loc.title || '(untitled)'} -> GOOGLE_BUSINESS_PROFILE_LOCATION_ID=${locationId}`);
    }
  } catch (err) {
    console.warn(`    Could not list locations for ${accountName}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

console.log('\nSet these five server-only secrets on Wix Managed Hosting (never commit them to git):');
console.log(`  GOOGLE_BUSINESS_PROFILE_CLIENT_ID=${clientId}`);
console.log('  GOOGLE_BUSINESS_PROFILE_CLIENT_SECRET=<your client secret>');
console.log(`  GOOGLE_BUSINESS_PROFILE_REFRESH_TOKEN=${refreshToken}`);
console.log('  GOOGLE_BUSINESS_PROFILE_ACCOUNT_ID=<account id from above>');
console.log('  GOOGLE_BUSINESS_PROFILE_LOCATION_ID=<location id from above>\n');
