// Branded SES email templates for daysidestation.dev.
// Run: node email/templates.mjs  -> writes email/dist/<name>.json (SES CreateEmailTemplate input)
// Upload: aws sesv2 create-email-template --cli-input-json file://email/dist/<name>.json
//   (or update-email-template once it exists). Profile `default`, region us-west-2.
//
// One shell, three templates. Colours, type and radii come from email/tokens.mjs, which
// tools/tokens/build.mjs generates from tokens.json (playbook design 3.9).
import fs from 'node:fs';
import path from 'node:path';
import { C as TC, F as TF, T, R } from './tokens.mjs';

const C = {
  ink: TC.ink, muted: TC.muted, subtle: TC.subtle, paper: TC.paper, tile: TC.white, line: TC.line,
  accent: TC.accent, onAccent: TC.onAccent,
  // the logo's own colours, in the mark's order: sun rays, sun disc, sky, field
  ray: TC.sunRed, disc: TC.sunYellow, sky: TC.skyBlue, field: TC.fieldGreen,
};
const F = {
  display: TF.display, support: TF.support, body: TF.body,
  mono: "ui-monospace,SFMono-Regular,Menlo,Consolas,'Liberation Mono',monospace",
};
// Clients that load web fonts (Apple Mail, iOS Mail) get the brand faces; the rest use the fallbacks.
const FONTS = `@font-face{font-family:'Gabarito';font-weight:400 900;src:url(https://daysidestation.dev/assets/fonts/gabarito-latin-wght-normal.woff2) format('woff2');}
  @font-face{font-family:'Newsreader';font-style:italic;font-weight:400;src:url(https://daysidestation.dev/assets/fonts/newsreader-latin-400-italic.woff2) format('woff2');}`;
const SITE = 'https://daysidestation.dev';
const MARK = 'https://daysidestation.dev/assets/email/logo-192.png';
const WORDMARK = 'https://daysidestation.dev/assets/email/wordmark-560.png';
const SLOGAN = 'A self-hosted operating system<br>for your household and lifestyle.';

const button = (url, label) => `
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 0;">
  <tr><td bgcolor="${C.accent}" style="border-radius:${R.pill}px;background:${C.accent};">
    <a href="${url}" style="display:inline-block;padding:13px 24px;font:600 ${T[0]}px/1 ${F.display};color:${C.onAccent};text-decoration:none;border-radius:${R.pill}px;">${label}</a>
  </td></tr>
</table>`;

// Sunrise strip: four solid cells, so it survives clients that drop gradients.
const strip = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;"><tr>
  <td height="5" bgcolor="${C.ray}" style="border-top-left-radius:${R.lg - 1}px;height:5px;line-height:5px;font-size:0;background:${C.ray};">&nbsp;</td>
  <td height="5" bgcolor="${C.disc}" style="height:5px;line-height:5px;font-size:0;background:${C.disc};">&nbsp;</td>
  <td height="5" bgcolor="${C.sky}" style="height:5px;line-height:5px;font-size:0;background:${C.sky};">&nbsp;</td>
  <td height="5" bgcolor="${C.field}" style="border-top-right-radius:${R.lg - 1}px;height:5px;line-height:5px;font-size:0;background:${C.field};">&nbsp;</td>
</tr></table>`;

const shell = ({ preheader, inner, footer }) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>Dayside Station</title>
<style>
  ${FONTS}
  @media (max-width:620px){ .pad{padding-left:24px !important;padding-right:24px !important;} .h1{font-size:${T[2]}px !important;} .code{font-size:${T[3]}px !important;} }
</style>
</head>
<body style="margin:0;padding:0;background:${C.tile};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.tile}" style="background:${C.tile};">
<tr><td align="center" style="padding:24px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td bgcolor="${C.paper}" style="background:${C.paper};border:1px solid ${C.line};border-radius:${R.lg}px;overflow:hidden;">
      ${strip}
      <div class="pad" style="padding:34px 40px 38px;font:${T[0]}px/1.6 ${F.body};color:${C.ink};text-wrap:pretty;">
${inner}
      </div>
    </td></tr>
    <tr><td align="center" style="padding:44px 4px 0;">
      <!-- footer pyramid: mark, then wordmark a little wider, then the tagline widest -->
      <a href="${SITE}" style="text-decoration:none;"><img src="${MARK}" width="84" height="84" alt="" style="display:block;border:0;outline:none;width:84px;height:84px;"></a>
    </td></tr>
    <tr><td align="center" style="padding:12px 4px 0;">
      <a href="${SITE}" style="text-decoration:none;"><img src="${WORDMARK}" width="176" height="25" alt="Dayside Station" style="display:block;border:0;outline:none;width:176px;height:auto;font:600 20px ${F.display};color:${C.ink};"></a>
    </td></tr>
    <tr><td align="center" style="padding:12px 4px 0;">
      <p style="margin:0;font:italic 400 ${T[1]}px/1.4 ${F.support};color:${C.subtle};">${SLOGAN}</p>
    </td></tr>
    <tr><td align="center" style="padding:22px 12px 0;">
      <table role="presentation" width="48" cellpadding="0" cellspacing="0" border="0"><tr><td height="1" bgcolor="${C.line}" style="height:1px;line-height:1px;font-size:0;background:${C.line};">&nbsp;</td></tr></table>
    </td></tr>
    <tr><td align="center" style="padding:18px 12px 0;font:${T[-1]}px/1.6 ${F.body};color:${C.muted};text-wrap:pretty;">
${footer}
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

const h1 = text => `<h1 class="h1" style="margin:0 0 14px;font:800 ${T[3]}px/1.15 ${F.display};letter-spacing:-0.015em;color:${C.ink};">${text}</h1>`;
const heading = h1('{{heading}}');
const link = (href, text) => `<a href="${href}" style="color:${C.muted};text-decoration:underline;">${text}</a>`;

// Service mail always goes out, but every email still offers a way to stop updates.
// The sender passes unsubscribe_url (a signed link from the waitlist API).
const transactionalFooter = `      This is a service message about your Dayside Station account.<br>
      It is sent even if you have unsubscribed from updates.<br>
      {{#if unsubscribe_url}}${link('{{unsubscribe_url}}', 'Unsubscribe from updates')} &middot; {{/if}}${link(SITE, 'daysidestation.dev')}`;

const marketingFooter = `      You subscribed to Dayside Station updates. ${link('{{amazonSESUnsubscribeUrl}}', 'Unsubscribe')}<br>
      {{mailing_address}}<br>
      ${link(SITE, 'daysidestation.dev')}`;

const templates = {
  // General service message: notices, receipts, account changes.
  // Vars: subject, preheader, heading, body_html, body_text, [cta_url, cta_label, unsubscribe_url]
  'daylight-notice': {
    Subject: '{{subject}}',
    Html: shell({
      preheader: '{{preheader}}',
      inner: `${heading}
<div style="margin:0;">{{{body_html}}}</div>
{{#if cta_url}}${button('{{cta_url}}', '{{cta_label}}')}{{/if}}`,
      footer: transactionalFooter,
    }),
    Text: `{{heading}}\n\n{{body_text}}\n{{#if cta_url}}\n{{cta_label}}: {{cta_url}}\n{{/if}}\n--\nDayside Station\nhttps://daysidestation.dev\nThis is a service message about your account.{{#if unsubscribe_url}}\nUnsubscribe from updates: {{unsubscribe_url}}{{/if}}`,
  },

  // Sign-in / verification code.
  // Vars: code, minutes, [purpose, unsubscribe_url]
  'daylight-code': {
    Subject: 'Your Dayside Station code: {{code}}',
    Html: shell({
      preheader: 'Your code is {{code}}. It expires in {{minutes}} minutes.',
      inner: `${h1('Your sign-in code')}
<p style="margin:0 0 22px;color:${C.muted};">Enter it to {{#if purpose}}{{purpose}}{{else}}sign in{{/if}}. It expires in {{minutes}} minutes.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
  <td align="center" bgcolor="${C.tile}" style="background:${C.tile};border:1px solid ${C.line};border-radius:${R.md}px;padding:20px 12px;">
    <span class="code" style="font:600 ${T[4]}px/1 ${F.body};letter-spacing:0.14em;font-variant-numeric:tabular-nums;color:${C.ink};">{{code}}</span>
  </td>
</tr></table>
<p style="margin:22px 0 0;color:${C.muted};font-size:${T[-1]}px;">Didn't ask for this? You can ignore it. Nobody can sign in without the code.</p>`,
      footer: transactionalFooter,
    }),
    Text: `Your Dayside Station code: {{code}}\n\nEnter it to {{#if purpose}}{{purpose}}{{else}}sign in{{/if}}. It expires in {{minutes}} minutes.\nIf you did not ask for this, ignore this email.\n\n--\nDayside Station\nhttps://daysidestation.dev{{#if unsubscribe_url}}\nUnsubscribe from updates: {{unsubscribe_url}}{{/if}}`,
  },

  // Newsletter / product update. Send with config set daylight-marketing and
  // ListManagementOptions {ContactListName: daylight, TopicName: ...} so the
  // unsubscribe URL and the one-click List-Unsubscribe header are filled in.
  // Vars: subject, preheader, eyebrow, heading, body_html, body_text, [cta_url, cta_label], mailing_address
  'daylight-update': {
    Subject: '{{subject}}',
    Html: shell({
      preheader: '{{preheader}}',
      inner: `{{#if eyebrow}}<p style="margin:0 0 8px;font:700 ${T[-1]}px/1 ${F.display};letter-spacing:0.08em;text-transform:uppercase;color:${C.accent};">{{eyebrow}}</p>{{/if}}
${heading}
<div style="margin:0;">{{{body_html}}}</div>
{{#if cta_url}}${button('{{cta_url}}', '{{cta_label}}')}{{/if}}`,
      footer: marketingFooter,
    }),
    Text: `{{heading}}\n\n{{body_text}}\n{{#if cta_url}}\n{{cta_label}}: {{cta_url}}\n{{/if}}\n--\nDayside Station - https://daysidestation.dev\n{{mailing_address}}\nUnsubscribe: {{amazonSESUnsubscribeUrl}}`,
  },
};

// No single word alone on the last line: tie the last two words of every text run
// with a no-break space. Works in every client; text-wrap:pretty covers what clients
// that support it can do for the variable content.
export const tieLastWords = html => html.replace(/<(style|title)[\s\S]*?<\/\1>|>([^<>]+)</g, (m, tag, text) => {
  if (tag || !text || text.trim().split(/\s+/).length < 4) return m;
  return '>' + text.replace(/ +(\S+)(\s*)$/, '&nbsp;$1$2') + '<';
});

const out = path.join(path.dirname(new URL(import.meta.url).pathname), 'dist');
fs.mkdirSync(out, { recursive: true });
for (const [name, content] of Object.entries(templates)) {
  const input = { TemplateName: name, TemplateContent: { ...content, Html: tieLastWords(content.Html) } };
  fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify(input, null, 2));
  console.log(`wrote email/dist/${name}.json`);
}
