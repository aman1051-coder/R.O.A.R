// ROAR site configuration.
// Paste your Supabase project's URL and "anon public" key here (Supabase -> Project Settings -> API).
// The anon key is designed to be public; the database's security rules protect the data.
// While these are empty, the website uses Netlify Forms and the Founders' console runs in DEMO mode.
window.ROAR_CONFIG = {
  supabaseUrl: 'https://yngnekccjfhgtpbaifdl.supabase.co',
  // Public half of the web-push key pair (the private half is in Supabase Vault). Safe to publish.
  vapidPublicKey: 'BLbAHhmlGbttiBpB53WDua9e2IV6JB5aDU3LUnnwceV56bB-R1_du7s4y9OBLdREVg8bf5QDpZJhqI78fJdb-Hs',
  supabaseAnonKey: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InluZ25la2NjamZoZ3RwYmFpZmRsIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTQzMzQ4MjUsImV4cCI6MjEwOTkxMDgyNX0.ktEhUS_AqMNJY2U0CusSeNLZ0WrgRlJAKPfJlUx1Y58',
  // Founders sign in with a username; this is the domain of their Supabase login address (see SETUP.md)
  founderLoginDomain: 'founders.roar.invalid',
  // Founder IDs FC-01 ... FC-09, in order. Founders can sign in anywhere on the site with their username or Founder ID.
  // Online payment: paste Razorpay's public "Key ID" here once ROAR has a Razorpay account (see SETUP.md).
  // While it is empty, members see the Treasurer's manual payment instructions instead.
  payments: { razorpayKeyId: '' },
  founderUsernames: ['akash.bellige', 'aman.gupta', 'kratika.bhatia', 'shriya.dhingra', 'deepika.sharma', 'arshida.p', 'arsheya.gupta', 'honey.sharma', 'abhishek.bhadri']
};

// How members raise a welfare concern: by text or phone call. Fill in the number here once (with the country code,
// e.g. '+91 98765 43210') and every page shows Call and Text buttons. While it is empty, people are asked to email for it.
window.ROAR_CONFIG.concernsPhone = '';
window.ROAR_CONCERNS = () => {
  const shown = window.ROAR_CONFIG.concernsPhone, num = shown.replace(/[^+\d]/g, '');
  const mail = window.ROAR_CONCERNS.mail;
  return `<p style="margin:0 0 12px">ROAR is taking concerns by text and phone call. You and your institution are never named without your written consent. Please leave out patient details.</p>`
    + (num ? `<div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn btn-primary small" href="tel:${num}">Call ${shown}</a><a class="btn btn-glass small" href="sms:${num}">Send a text</a></div>`
      : `<p style="margin:0">Email <a href="mailto:${mail}?subject=Please%20call%20me">${mail}</a> with your phone number, and we will text or call you. You don't need to describe the problem in the email.</p>`);
};
window.ROAR_CONCERNS.mail = 'rising.oncologistsalliance@gmail.com';

// Demo mode (sample data kept in the browser) runs only on your own computer, or on the hosted site
// when someone opens a page with ?demo in the address, e.g. https://…/council/?demo
// Ordinary visitors to the public site never see the demo console or portal.
window.ROAR_DEMO_OK = (function () {
  try {
    if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return true;
    if (new URLSearchParams(location.search).has('demo')) sessionStorage.setItem('roar-demo', '1');
    return sessionStorage.getItem('roar-demo') === '1';
  } catch (e) { return false; }
})();

// Developers only: on your own computer, add ?offline to the address to use the demo data
// instead of the live database (e.g. http://localhost:8790/portal/?offline).
if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname) && /[?&]offline\b/.test(location.search)) {
  window.ROAR_CONFIG.supabaseUrl = ''; window.ROAR_CONFIG.supabaseAnonKey = '';
}

// The one connection to the database for signed-in people (My ROAR, the Founders' console, the survey and the pages
// that show members' content). Pages call this instead of supabase.createClient, because a sign-in lasts an hour and
// is then renewed by the device's own clock: on a computer whose clock is a few minutes slow, the database refused
// the sign-in ("JWT expired") before the computer thought it was time to renew it. So:
//   1. a new sign-in is timed from the moment it arrives, on the device's clock, not by the server's time of day;
//   2. if the database still says it has expired, it is renewed and the request is sent once more;
//   3. a connection that drops for a moment (common on phones) is no reason for an empty page: a request that only
//      reads is sent up to twice more. Nothing that writes is ever repeated. READS: functions marked stable in schema.sql.
window.ROAR_CLIENT = () => {
  const cfg = window.ROAR_CONFIG;
  if (window.ROAR_CLIENT.sb) return window.ROAR_CLIENT.sb;
  const EXPIRED = /jwt expired|invalid jwt|token is expired|exp\W+claim/i;
  const say = (res, message) => new Response(JSON.stringify({ message, code: 'signed_out' }), { status: res.status, headers: { 'content-type': 'application/json' } });
  const READS = new Set('am_i_founder can_learn can_message case_list community_badges_for community_now community_reputation community_trending council_report dept_review_summary dm_inbox dm_unread election_stats exam_group_board founding_places_left frac_get frac_list group_counts hall_view image_question_list member_directory mentor_registration_open mentorship_contacts my_membership_certificate my_referrals my_tools my_year pair_home pay_survey_results pay_trend post_poll_results recording_quiz registration_mode rsvp_counts sit_home sit_now sit_view tea_home top_contributors treat_get treat_list'.split(' '));
  async function ask(url, init = {}) {
    const how = (init.method || 'GET').toUpperCase(), fn = /\/rest\/v1\/rpc\/([a-z_0-9]+)/.exec(url), safe = how === 'GET' || how === 'HEAD' || (fn && READS.has(fn[1])) || String(url).includes('/storage/v1/object/sign/');
    for (let n = 1; ; n++) {
      const last = !safe || n > 2;
      try { const res = await fetch(url, init); if (last || ![502, 503, 504, 520, 522, 524].includes(res.status)) return res; }
      catch (e) { if (last || (init.signal && init.signal.aborted)) throw e; }
      await new Promise(r => setTimeout(r, 500 * n));
    }
  }
  async function send(url, init) {
    const res = await ask(url, init), at = String(url);
    if (at.includes('/auth/v1/token') && res.ok) {
      const { expires_at, ...session } = await res.json();   // left out, so the library works it out from expires_in
      return new Response(JSON.stringify(session), { status: res.status, headers: res.headers });
    }
    if (at.includes('/auth/v1/') || ![400, 401, 403].includes(res.status) || !EXPIRED.test(await res.clone().text())) return res;
    const headers = new Headers(init.headers), used = headers.get('Authorization');
    if (used === 'Bearer ' + cfg.supabaseAnonKey) return res;   // nobody is signed in, so there is nothing to renew
    let { data: { session }, error } = await sb.auth.getSession();
    if (session && used === 'Bearer ' + session.access_token) ({ data: { session }, error } = await sb.auth.refreshSession());   // not already renewed by another request
    if (!session) return say(res, error && error.name === 'AuthRetryableFetchError' ? "We couldn't renew your sign-in. Check your connection and try again." : 'Your sign-in has expired. Please sign in again.');
    headers.set('Authorization', 'Bearer ' + session.access_token);
    return fetch(url, { ...init, headers });
  }
  const sb = window.ROAR_CLIENT.sb = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, { global: { fetch: send } });
  return sb;
};
