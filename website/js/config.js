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
  const mail = 'rising.oncologistsalliance@gmail.com';
  return `<p style="margin:0 0 12px">ROAR is taking concerns by text and phone call. You and your institution are never named without your written consent. Please leave out patient details.</p>`
    + (num ? `<div style="display:flex;flex-wrap:wrap;gap:10px"><a class="btn btn-primary small" href="tel:${num}">Call ${shown}</a><a class="btn btn-glass small" href="sms:${num}">Send a text</a></div>`
      : `<p style="margin:0">Email <a href="mailto:${mail}?subject=Please%20call%20me">${mail}</a> with your phone number, and we will text or call you. You don't need to describe the problem in the email.</p>`);
};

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
