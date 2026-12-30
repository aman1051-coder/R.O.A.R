// send-email: sends what is waiting in public.email_outbox through ROAR's own mailbox (noreply@roarin.org, GoDaddy).
// Called by the database (schema PART 35): at once when an email is queued, and every ten minutes for anything left.
// It checks the shared secret kept in Supabase Vault. Deploy with "Verify JWT" off.
// The one thing to add by hand: Edge Functions -> Secrets -> SMTP_PASS, the mailbox password. Until then nothing is
// sent and messages wait. Optional: SMTP_HOST, SMTP_USER, EMAIL_FROM, SITE_URL.
// Port 465 on purpose: Supabase blocks 25 and 587.
// Mail leaves through GoDaddy, which roarin.org's SPF, DKIM and DMARC records already name, so it passes those checks.
import nodemailer from 'npm:nodemailer@6.9.16';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const env = (k: string, d = '') => (Deno.env.get(k) || '').trim() || d;
const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const USER = env('SMTP_USER', 'noreply@roarin.org');
const FROM = env('EMAIL_FROM', `ROAR <${USER}>`);
const SITE = env('SITE_URL', 'https://roarin.org/').replace(/\/?$/, '/');
const CONTACT = 'rising.oncologistsalliance@gmail.com';
let secret = '';

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
// [words](https://link) and bare links become hyperlinks
const LINK = /\[([^\]\n]{1,160})\]\((https?:\/\/[^\s<>)]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
function toHtml(s: string) {
  let out = '', i = 0;
  for (const m of s.matchAll(LINK)) {
    const url = m[2] || m[3];
    out += esc(s.slice(i, m.index)) + `<a href="${esc(url)}" style="color:#b4500d">${esc(m[1] || url)}</a>`;
    i = m.index! + m[0].length;
  }
  return (out + esc(s.slice(i))).split(/\n{2,}/).map(p => `<p style="margin:0 0 16px">${p.replace(/\n/g, '<br>')}</p>`).join('');
}
const toText = (s: string) => s.replace(/\[([^\]\n]{1,160})\]\((https?:\/\/[^\s<>)]+)\)/g, '$1: $2');

// deno-lint-ignore no-explicit-any
function message(m: any) {
  const own = m.kind === 'membership' || m.kind === 'test';   // about the person's own membership, so no "unsubscribe"
  const why = own ? 'This message is about your ROAR membership.' : 'You get this email because of your notification settings in My ROAR.';
  const settings = `${SITE}portal/#settings`;
  const link = m.link ? SITE + String(m.link).replace(/^\//, '') : SITE;
  const button = own ? '' : `<p style="margin:0 0 16px"><a href="${esc(link)}" style="display:inline-block;background:#b4500d;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none">Open in ROAR</a></p>`;
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(m.subject)}</title></head>
<body style="margin:0;padding:24px 12px;background:#f3f5f9"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:580px;background:#ffffff;border:1px solid #dfe4ec;border-radius:8px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.6;color:#15233f">
<tr><td style="padding:22px 28px 0;font-size:14px;color:#4a5872"><b style="color:#15233f">ROAR</b><br>Rising Oncologists' Alliance in Radiation Oncology</td></tr>
<tr><td style="padding:18px 28px 8px"><h1 style="font-size:21px;line-height:1.35;margin:0 0 16px">${esc(m.subject)}</h1>${toHtml(m.body)}${button}</td></tr>
<tr><td style="padding:14px 28px 22px;border-top:1px solid #dfe4ec;font-size:13px;color:#4a5872">${why}${own ? '' : ` <a href="${esc(settings)}" style="color:#4a5872">Change them</a>.`} This address does not take replies. Write to <a href="mailto:${CONTACT}" style="color:#4a5872">${CONTACT}</a>.</td></tr>
</table></td></tr></table></body></html>`;
  const text = `${toText(m.body)}\n\n${own ? '' : link + '\n\n'}--\n${why}${own ? '' : ' Change them: ' + settings}\nThis address does not take replies. Write to ${CONTACT}.`;
  return { from: FROM, to: m.to_email, subject: m.subject, html, text, headers: { 'Auto-Submitted': 'auto-generated', 'X-Auto-Response-Suppress': 'All', ...(own ? {} : { 'List-Unsubscribe': `<${settings}>` }) } };
}

const state = (s: string, note = '') => db.from('email_state').update({ state: s, note: note.slice(0, 300) || null, checked_at: new Date().toISOString() }).eq('id', true);

async function run(check: boolean) {
  const pass = env('SMTP_PASS');
  if (!pass && !check) { await state('no_password'); return; }
  const mail = nodemailer.createTransport({
    host: env('SMTP_HOST', 'smtpout.secureserver.net'), port: 465, secure: true, pool: true, maxConnections: 1,
    auth: pass ? { user: USER, pass } : undefined, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
  });
  try {
    try { await mail.verify(); } catch (e) {
      const err = e as { code?: string; message?: string };
      await state(err.code === 'EAUTH' ? 'refused' : 'unreachable', err.message || String(e));
      return;
    }
    if (!pass) { await state('no_password', 'The mail server answers; only the password is missing.'); return; }
    await state('ready');
    const until = Date.now() + 100_000;   // the function may run for 150 seconds
    while (Date.now() < until) {
      const { data: rows, error } = await db.rpc('claim_emails', { p_max: 5 });
      if (error) { console.error(error.message); return; }
      if (!rows?.length) return;
      for (const m of rows) {
        try {
          await mail.sendMail(message(m));
          await db.from('email_outbox').update({ sent_at: new Date().toISOString() }).eq('id', m.id);
        } catch (e) {
          const err = e as { responseCode?: number; message?: string };
          console.error('send failed', m.id, err.responseCode, err.message);
          // 5xx is a final refusal (for example, no such mailbox); anything else is tried again, six times in all
          if ((err.responseCode && err.responseCode >= 500) || m.attempts >= 6)
            await db.from('email_outbox').update({ error: String(err.message || e).slice(0, 500) }).eq('id', m.id);
        }
      }
    }
  } finally { mail.close(); }
}

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  if (!secret) { const { data } = await db.rpc('mail_secret'); secret = data || ''; }
  if (!secret || req.headers.get('x-roar-hook') !== secret) return new Response('Forbidden', { status: 403 });
  const { check } = await req.json().catch(() => ({ check: false }));
  // Answer at once and carry on sending: the database does not wait
  // deno-lint-ignore no-explicit-any
  (globalThis as any).EdgeRuntime.waitUntil(run(!!check).catch(e => console.error(e)));
  return new Response('ok', { status: 202 });
});
