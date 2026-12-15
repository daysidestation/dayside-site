import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { handler } from './index.mjs';

process.env.META_APP_SECRET = 'test-secret';
process.env.SITE_ORIGIN = 'https://example.test';
const signed = (payload, secret = 'test-secret') => {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${crypto.createHmac('sha256', secret).update(body).digest('base64url')}.${body}`;
};
const post = v => handler({ requestContext: { http: { method: 'POST' } }, body: new URLSearchParams({ signed_request: v }).toString() });
const get = q => handler({ requestContext: { http: { method: 'GET' } }, queryStringParameters: q });
const ok = { algorithm: 'HMAC-SHA256', user_id: '123', issued_at: 1 };

const r = await post(signed(ok));
assert.equal(r.statusCode, 200);
const o = JSON.parse(r.body);
assert.equal(o.url, `https://example.test/privacy/delete?code=${o.confirmation_code}`);
assert.match((await get({ code: o.confirmation_code })).body, /complete/);
assert.doesNotMatch((await get({ code: '<script>' })).body, /<script>Request|complete\./);
assert.equal((await post(signed(ok, 'wrong'))).statusCode, 400);
assert.equal((await post('garbage')).statusCode, 400);
delete process.env.META_APP_SECRET;
assert.equal((await post(signed(ok))).statusCode, 503);
assert.equal((await get()).statusCode, 200);
console.log('all passed');
