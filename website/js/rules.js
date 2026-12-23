// ROAR membership rules from the constitution, in one place.
// The database (supabase/schema.sql) enforces the same rules; keep the two in step.
window.ROAR_RULES = (function () {
  const FEES = { annual: 500, lifetime: 5000, founding: 1500, mentor: 4500 };   // founding: the most per month, for up to two years
  const FOUNDING_FEE_MAX = 36000;     // founding: two years at the most per month
  const FOUNDING_FEE_TEXT = 'Up to ₹1,500 a month, for up to two years, depending on ROAR\'s funding';
  const MENTOR_FEE_TEXT = '₹4,500, paid once, for life';
  const MENTOR_YEARS = 6;             // Mentors: at least this long after completing PG
  // What Mentors are asked when they register: [key, question, short label]. Answers are kept in members.mentor_form
  const MENTOR_QUESTIONS = [
    ['mentoring', 'Are you willing to mentor junior residents?', 'Mentoring junior residents'],
    ['community', 'Would you take an active part in ROAR Community and connect with radiation oncologists across India?', 'Active in ROAR Community'],
    ['observership', 'Are you willing to offer observerships at your institute?', 'Observerships at their institute'],
    ['classes', 'Are you willing to take classes for residents?', 'Classes for residents'],
    ['research', 'Are you willing to offer research advice and collaborations?', 'Research advice and collaborations'],
  ];
  const mentorEligible = (pg_completion, today = todayIST()) => !!pg_completion && addMonths(pg_completion, MENTOR_YEARS * 12) <= today;
  const feeFor = m => (m.plan === 'founding' && m.fee_amount) || FEES[m.plan] || 0;
  const FOUNDING_LIMIT = 20;          // Article 9
  const MAX_PAUSE_MONTHS = 24;        // Article 11: pause on the 6-year clock
  const PG_YEARS_ESTIMATE = 3;        // MD/DNB length, used until the completion date is known
  const VERIFY_DAYS = 30;             // Article 10
  const ENROL_BEFORE_ELECTION_DAYS = 60; // Article 23

  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  const parse = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
  const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

  // Add months the way Postgres does (31 Jan + 1 month = 28/29 Feb)
  function addMonths(s, months) {
    const d = parse(s);
    const y = d.getUTCFullYear(), m = d.getUTCMonth() + months, day = d.getUTCDate();
    const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    return iso(new Date(Date.UTC(y, m, Math.min(day, last))));
  }
  // End of the Indian financial year (31 March) that contains the date
  function fyEnd(s) {
    const d = parse(s);
    const y = d.getUTCMonth() >= 3 ? d.getUTCFullYear() + 1 : d.getUTCFullYear();
    return `${y}-03-31`;
  }

  // Article 5 and 11: voting from 1 year after PG start until the end of the financial year
  // in which 6 years after completion (plus any approved pause) falls.
  function votingWindow({ pg_start, pg_completion, clock_pause_months }) {
    if (!pg_start) return null;
    const pause = Math.min(Math.max(+clock_pause_months || 0, 0), MAX_PAUSE_MONTHS);
    const completion = pg_completion || addMonths(pg_start, PG_YEARS_ESTIMATE * 12);
    return {
      from: addMonths(pg_start, 12),
      until: fyEnd(addMonths(completion, 72 + pause)),
      estimated: !pg_completion,
      completion,
    };
  }

  // Which category an applicant falls in, from what they told us
  function category({ applying_as, pg_completion }, today = todayIST()) {
    if (applying_as === 'mentor') return 'mentor';
    if (applying_as === 'honorary') return 'honorary';
    if (!pg_completion || pg_completion > today) return 'resident';
    const w = votingWindow({ pg_start: '1900-01-01', pg_completion });
    return today <= w.until ? 'young_ro' : 'senior';
  }

  const CATEGORY_LABEL = {
    resident: 'Ordinary – Resident', young_ro: 'Ordinary – Young Radiation Oncologist',
    senior: 'Senior Member (non-voting)', honorary: 'Honorary Member (non-voting)', mentor: 'Mentor (non-voting)',
  };
  const PLAN_LABEL = { annual: 'Annual', lifetime: 'Lifetime', founding: 'Founding Member', mentor: 'Mentor' };   // annual and lifetime amounts stay off the site until they are announced
  const STATUS_LABEL = { submitted: 'Submitted', under_review: 'Under verification', approved: 'Approved', rejected: 'Not approved', lapsed: 'Lapsed' };

  function isCurrent(m, today = todayIST()) {
    // Lifetime, Founding and Mentor plans count once the Treasurer has recorded the payment
    if (m.fee_deferred) return true;
    if (['lifetime', 'founding', 'mentor'].includes(m.plan)) return !!m.payment_ref;
    return !!m.paid_until && m.paid_until >= today;
  }

  // Can this member vote in this ballot? Mirrors public.member_can_vote() in the database.
  function canVote(m, e, { isFounder = false, today = todayIST() } = {}) {
    if (!m || m.status !== 'approved') return { ok: false, reason: 'Your membership is not approved yet.' };
    if (isFounder) return { ok: true, reason: "Founders' Council: voting rights for life (Article 15A)." };
    if (!['resident', 'young_ro'].includes(m.category)) return { ok: false, reason: m.category === 'mentor' ? 'Mentors guide ROAR in an advisory role and do not vote.' : 'Senior and Honorary Members do not vote.' };
    if (!isCurrent(m, today)) return { ok: false, reason: m.plan === 'annual' && m.paid_until ? 'Your annual membership needs renewing.' : 'Your payment has not been recorded yet.' };
    const w = votingWindow(m);
    if (!w || today < w.from) return { ok: false, reason: `Your vote starts on ${w ? w.from : '—'}, 1 year after your PG start date.` };
    if (today > w.until) return { ok: false, reason: 'You have passed the 6-year voting limit.' };
    if (e && e.kind === 'election') {
      const cutoff = addMonths(String(e.opens_at).slice(0, 10), 0);
      const enrolBy = iso(new Date(parse(cutoff).getTime() - ENROL_BEFORE_ELECTION_DAYS * 864e5));
      if (!m.approved_at || String(m.approved_at).slice(0, 10) > enrolBy) return { ok: false, reason: 'You joined less than 60 days before polling (Article 23).' };
      if (!m.redeclared_at || m.redeclared_at < e.created_at) return { ok: false, reason: 'Confirm your PG dates first (Article 11).', needsRedeclare: true };
    }
    return { ok: true, reason: 'You are on the electoral roll.' };
  }

  const STATES = ['Andaman & Nicobar', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chandigarh', 'Chhattisgarh', 'Dadra & Nagar Haveli and Daman & Diu', 'Delhi', 'Goa', 'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu & Kashmir', 'Jharkhand', 'Karnataka', 'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal'];

  // Membership certificate number in demo mode. The live number comes from the database
  // (public.membership_certificate_no), with an md5 check code instead of this hash.
  function demoCertificateNo(m) {
    if (!m || !m.member_no) return null;
    let h = 0x811c9dc5;
    const s = String(m.id) + ':' + m.member_no;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
    return 'ROAR-M' + m.member_no.slice(5) + '-' + h.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
  }

  // Quarterly ROAR digest: sent on the 1st of these months. The Founders' Council is
  // reminded from one month before each date. Change the months here if the schedule changes.
  const DIGEST_MONTHS = [1, 4, 7, 10];
  function nextDigest(today = todayIST()) {
    const y = +today.slice(0, 4);
    for (const yy of [y, y + 1]) for (const mm of DIGEST_MONTHS) {
      const s = `${yy}-${String(mm).padStart(2, '0')}-01`;
      if (s >= today) return s;
    }
    return null;
  }
  const digestReminderFrom = sendOn => addMonths(sendOn, -1);
  const digestLabel = sendOn => new Date(sendOn + 'T00:00:00Z').toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });

  // A phone number: 10 to 15 digits, with an optional + and spaces, dots, dashes or brackets
  function phoneOk(p) {
    const v = String(p || '').trim();
    return /^\+?[0-9 ().-]+$/.test(v) && v.length <= 40 && /^[0-9]{10,15}$/.test(v.replace(/[^0-9]/g, ''));
  }

  return { MENTOR_FEE_TEXT, MENTOR_YEARS, MENTOR_QUESTIONS, mentorEligible, phoneOk, STATES, FEES, FOUNDING_FEE_TEXT, FOUNDING_FEE_MAX, feeFor, FOUNDING_LIMIT, MAX_PAUSE_MONTHS, VERIFY_DAYS, addMonths, fyEnd, votingWindow, category, isCurrent, canVote, todayIST, CATEGORY_LABEL, PLAN_LABEL, STATUS_LABEL,
    demoCertificateNo, DIGEST_MONTHS, nextDigest, digestReminderFrom, digestLabel };
})();
