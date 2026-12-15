#!/usr/bin/env node
// Deploys api/ as the data deletion Lambda and rewrites /privacy/delete to it.
// Run it with: DEPLOY=deletion deploy/run.sh
//
// Required env: AWS_REGION, DEPLOY_ROLE_ARN, DELETION_FUNCTION_NAME, DELETION_ROLE_ARN,
//   SITE_AMPLIFY_APP_ID, STATION_ORIGIN (the main site's https origin)
// Optional: META_APP_SECRET. Without it the instructions page works and Meta's POST gets a 503.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const REQUIRED = ['AWS_REGION', 'DEPLOY_ROLE_ARN', 'DELETION_FUNCTION_NAME', 'DELETION_ROLE_ARN', 'SITE_AMPLIFY_APP_ID', 'STATION_ORIGIN'];
const missing = REQUIRED.filter(k => !process.env[k]);
if (missing.length) { console.error(`missing env: ${missing.join(', ')}`); process.exit(1); }
const E = process.env;
const fn = E.DELETION_FUNCTION_NAME;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');

let creds = {};
const childEnv = () => { const e = { ...process.env, ...creds }; if (creds.AWS_SESSION_TOKEN) delete e.AWS_PROFILE; return e; };
const aws = (args, { quiet = false } = {}) => {
  try {
    const out = execFileSync('aws', [...args, '--region', E.AWS_REGION, '--output', 'json'], { env: childEnv(), encoding: 'utf8', stdio: ['ignore', 'pipe', quiet ? 'ignore' : 'pipe'] });
    return out.trim() ? JSON.parse(out) : {};
  } catch (e) {
    if (quiet) return null;
    throw new Error(`aws ${args.slice(0, 2).join(' ')} failed: ${(e.stderr || e.message).trim()}`);
  }
};

const s = aws(['sts', 'assume-role', '--role-arn', E.DEPLOY_ROLE_ARN, '--role-session-name', `deletion-${os.userInfo().username}`]).Credentials;
creds = { AWS_ACCESS_KEY_ID: s.AccessKeyId, AWS_SECRET_ACCESS_KEY: s.SecretAccessKey, AWS_SESSION_TOKEN: s.SessionToken };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'deletion-'));
try {
  const zip = path.join(dir, 'fn.zip');
  execFileSync('zip', ['-q', '-j', zip, path.join(root, 'api/index.mjs'), path.join(root, 'api/data-deletion.html')]);
  const envFile = path.join(dir, 'env.json');
  fs.writeFileSync(envFile, JSON.stringify({ Variables: { SITE_ORIGIN: E.STATION_ORIGIN.replace(/\/$/, ''), META_APP_SECRET: E.META_APP_SECRET || '' } }), { mode: 0o600 });
  const config = ['--role', E.DELETION_ROLE_ARN, '--environment', `file://${envFile}`, '--timeout', '5', '--memory-size', '128'];
  if (!aws(['lambda', 'get-function', '--function-name', fn], { quiet: true })) {
    aws(['lambda', 'create-function', '--function-name', fn, '--runtime', 'nodejs22.x', '--architectures', 'arm64', '--handler', 'index.handler', '--zip-file', `fileb://${zip}`, ...config]);
    aws(['lambda', 'wait', 'function-active-v2', '--function-name', fn]);
  } else {
    aws(['lambda', 'update-function-code', '--function-name', fn, '--zip-file', `fileb://${zip}`]);
    aws(['lambda', 'wait', 'function-updated-v2', '--function-name', fn]);
    aws(['lambda', 'update-function-configuration', '--function-name', fn, ...config]);
    aws(['lambda', 'wait', 'function-updated-v2', '--function-name', fn]);
  }
  aws(['lambda', 'put-function-concurrency', '--function-name', fn, '--reserved-concurrent-executions', '2']);
  aws(['logs', 'create-log-group', '--log-group-name', `/aws/lambda/${fn}`], { quiet: true });
  aws(['logs', 'put-retention-policy', '--log-group-name', `/aws/lambda/${fn}`, '--retention-in-days', '14'], { quiet: true });
  console.log('- function deployed');

  // Public function URL, reached only through the site's rewrite.
  const url = aws(['lambda', 'get-function-url-config', '--function-name', fn], { quiet: true })
    || aws(['lambda', 'create-function-url-config', '--function-name', fn, '--auth-type', 'NONE']);
  aws(['lambda', 'add-permission', '--function-name', fn, '--statement-id', 'public-url', '--action', 'lambda:InvokeFunctionUrl', '--principal', '*', '--function-url-auth-type', 'NONE'], { quiet: true });
  aws(['lambda', 'add-permission', '--function-name', fn, '--statement-id', 'public-url-invoke', '--action', 'lambda:InvokeFunction', '--principal', '*'], { quiet: true });

  const sources = ['/privacy/delete', '/privacy/delete/'];
  const app = aws(['amplify', 'get-app', '--app-id', E.SITE_AMPLIFY_APP_ID]).app;
  const rules = [
    ...sources.map(source => ({ source, target: url.FunctionUrl, status: '200' })),
    ...(app.customRules || []).filter(r => !sources.includes(r.source)),
  ];
  const rulesFile = path.join(dir, 'rules.json');
  fs.writeFileSync(rulesFile, JSON.stringify(rules), { mode: 0o600 });
  aws(['amplify', 'update-app', '--app-id', E.SITE_AMPLIFY_APP_ID, '--custom-rules', `file://${rulesFile}`]);
  console.log('- /privacy/delete now reaches the function');
  if (!E.META_APP_SECRET) console.log('- META_APP_SECRET is not set: Meta callbacks get 503 until it is added and this is run again');
} finally {
  fs.rmSync(dir, { recursive: true, force: true });
}
