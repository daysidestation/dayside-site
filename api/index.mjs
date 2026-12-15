// /privacy/delete for daysidestation.dev, reached through an Amplify rewrite set by deploy/deploy.mjs.
//   GET            -> the deletion instructions; with ?code=, the status of that request
//   POST           -> Meta's data deletion callback: signed_request in, {url, confirmation_code} out
// The project stores nothing received from Meta, so a request is complete as soon as it arrives.
// Env: META_APP_SECRET, SITE_ORIGIN.
import crypto from 'node:crypto';
import fs from 'node:fs';

const page = fs.readFileSync(new URL('./data-deletion.html', import.meta.url), 'utf8');

export function parseSignedRequest(signed, secret) {
  if (typeof signed !== 'string' || !secret) return null;
  const [sig, body, extra] = signed.split('.');
  if (!sig || !body || extra !== undefined) return null;
  const want = crypto.createHmac('sha256', secret).update(body).digest();
  const got = Buffer.from(sig, 'base64url');
  if (got.length !== want.length || !crypto.timingSafeEqual(got, want)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    return data?.algorithm === 'HMAC-SHA256' && data.user_id ? data : null;
  } catch { return null; }
}

const reply = (statusCode, type, body) => ({ statusCode, headers: { 'content-type': `${type}; charset=utf-8`, 'cache-control': 'no-store' }, body });
const json = (statusCode, o) => reply(statusCode, 'application/json', JSON.stringify(o));

export async function handler(event) {
  const method = event.requestContext?.http?.method || 'GET';
  if (method === 'GET' || method === 'HEAD') {
    const code = event.queryStringParameters?.code;
    const status = /^[a-f0-9]{16}$/.test(code || '')
      ? `<p><strong>Request ${code}: complete.</strong> There was no stored data to delete.</p>` : '';
    return reply(200, 'text/html', page.replace('<!-- status -->', status));
  }
  if (method !== 'POST') return json(405, { error: 'method not allowed' });
  const secret = process.env.META_APP_SECRET;
  if (!secret) return json(503, { error: 'not configured' });
  let raw = event.body || '';
  if (event.isBase64Encoded) raw = Buffer.from(raw, 'base64').toString('utf8');
  const data = parseSignedRequest(new URLSearchParams(raw).get('signed_request'), secret);
  if (!data) return json(400, { error: 'invalid signed_request' });
  const code = crypto.createHmac('sha256', secret).update(`delete:${data.user_id}:${data.issued_at}`).digest('hex').slice(0, 16);
  console.log(`deletion request ${code}`);
  return json(200, { url: `${process.env.SITE_ORIGIN}/privacy/delete?code=${code}`, confirmation_code: code });
}
