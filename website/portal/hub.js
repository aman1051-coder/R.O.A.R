// My ROAR: the members' hub in the portal.
//   #home        dashboard: membership, CME this year, mentorship, what's next, new openings, quick actions
//   #learning    check in to a ROAR session, certificates, personal CME log, learning library
//   #mentorship  find a mentor, my requests, mentoring others, become a mentor
//   #settings    email notifications and job alerts, password
// Live mode uses Supabase (schema PART 15). Demo mode keeps everything in this browser.
(() => {
  'use strict';
  const OFFERS = ['CV review', 'Fellowship guidance', 'Exam preparation', 'Research', 'Career planning', 'Observership', 'Wellbeing'];
  const CME_CATS = ['Conference', 'Workshop', 'Course', 'Webinar', 'Journal club', 'Teaching', 'Research', 'Other'];
  const JOB_KINDS = ['Job', 'Fellowship', 'Observership', 'Research', 'Scholarship'];
  const AREAS = ['Head & Neck', 'Breast', 'CNS', 'Thoracic', 'GI', 'GU', 'Gynae', 'Lymphoma & Haem', 'Paediatrics', 'Palliative', 'SBRT & SRS', 'Brachytherapy', 'Physics & Planning', 'Contouring', 'Research methods', 'Exams'];
  let ctx, D, uid;
  const esc = v => ctx.esc(v);
  const root = () => ctx.root;
  const $ = s => ctx.root.querySelector(s);
  const todayIST = () => new Date(Date.now() + 5.5 * 36e5).toISOString().slice(0, 10);
  const year = () => todayIST().slice(0, 4);
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const num = n => (Math.round((+n || 0) * 10) / 10).toString();
  const head = (eyebrow, title, lead) => `<div class="dash-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div></div>${lead ? `<p class="lead" style="margin-top:-8px">${lead}</p>` : ''}`;
  const tag = (t, cls) => `<span class="tag${cls ? ' ' + cls : ''}">${esc(t)}</span>`;
  const certUrl = no => `../certificate.html?no=${encodeURIComponent(no)}`;

  // ---------------------------------------------------------------- data layers
  function live(sb) {
    const get = async q => { const { data, error } = await q; if (error) throw error; return data || []; };
    const one = async q => { const { data, error } = await q; if (error) throw error; return data; };
    return {
      member: () => one(sb.from('members').select('*').eq('user_id', uid).maybeSingle()),
      events: () => get(sb.from('events').select('*').eq('published', true).gte('starts_on', new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10)).order('starts_on').limit(30)),
      recentRoarEvents: () => get(sb.from('events').select('id, title, kind, starts_on, cme_hours').eq('published', true).eq('roar_event', true).lte('starts_on', todayIST()).gte('starts_on', new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10)).order('starts_on', { ascending: false })),
      opportunities: () => get(sb.from('opportunities').select('*').eq('published', true).order('created_at', { ascending: false }).limit(20)),
      resources: () => get(sb.from('resources').select('*').eq('published', true)),
      attendance: () => get(sb.from('attendance').select('certificate_no, created_at, name_on_certificate, event:events(title, kind, starts_on, cme_hours)').eq('user_id', uid).order('created_at', { ascending: false })),
      checkin: async (eventId, code, name) => { const { data, error } = await sb.rpc('event_checkin', { p_event: eventId, p_code: code, p_name: name }); if (error) throw error; return data; },
      cme: () => get(sb.from('cme_entries').select('*').eq('user_id', uid).order('activity_date', { ascending: false })),
      addCme: r => one(sb.from('cme_entries').insert(r)),
      delCme: id => one(sb.from('cme_entries').delete().eq('id', id)),
      mentors: () => get(sb.from('mentors').select('*').eq('status', 'approved').order('updated_at', { ascending: false })),
      profilesOf: ids => get(sb.from('profiles').select('id, username, avatar_path').in('id', ids)),
      myMentor: () => one(sb.from('mentors').select('*').eq('user_id', uid).maybeSingle()),
      saveMentor: async (row, exists) => exists ? one(sb.from('mentors').update(row).eq('user_id', uid)) : one(sb.from('mentors').insert(row)),
      requestsOut: () => get(sb.from('mentorship_requests').select('*, mentor:mentors(display_name, headline)').eq('mentee_id', uid).order('created_at', { ascending: false })),
      requestsIn: () => get(sb.from('mentorship_requests').select('*').eq('mentor_id', uid).order('created_at', { ascending: false })),
      ask: r => one(sb.from('mentorship_requests').insert(r)),
      setRequest: (id, patch) => one(sb.from('mentorship_requests').update(patch).eq('id', id)),
      contacts: async id => { const { data } = await sb.rpc('mentorship_contacts', { p_request: id }); return data; },
      prefs: () => one(sb.from('alert_prefs').select('*').eq('user_id', uid).maybeSingle()),
      savePrefs: r => one(sb.from('alert_prefs').upsert({ ...r, user_id: uid, updated_at: new Date().toISOString() })),
      posts: async () => { const [rows, bl] = await Promise.all([get(sb.from('posts').select('id, title, body, kind, created_at, author_id, accepted_comment_id, author:profiles!posts_author_id_fkey(display_name, avatar_path), n:comments!comments_post_id_fkey(count)').eq('hidden', false).order('created_at', { ascending: false }).limit(12)), get(sb.from('user_blocks').select('blocked_id'))]); const no = new Set(bl.map(b => b.blocked_id)); return rows.filter(p => !no.has(p.author_id)).slice(0, 3); },
      photos: async paths => { const { data } = await sb.storage.from('community').createSignedUrls(paths, 3600); return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl])); },
      week: from => get(sb.from('academy_activity').select('day, answers, notes').eq('user_id', uid).gte('day', from)),
      newest: async () => { const [rows, bl] = await Promise.all([get(sb.from('profiles').select('id, username, display_name, avatar_path, stage, institution').order('created_at', { ascending: false }).limit(16)), get(sb.from('user_blocks').select('blocked_id'))]); const no = new Set(bl.map(b => b.blocked_id)); return rows.filter(p => !no.has(p.id)); },
      setPassword: async pw => { const { error } = await sb.auth.updateUser({ password: pw }); if (error) throw error; },
      digests: () => get(sb.from('digests').select('id, send_on, title, intro, body, status, queued_at').order('send_on', { ascending: false }).limit(12)),
      // Hiding the first steps is remembered in this browser and on the account, so they stay hidden on every device
      start: async () => {
        const key = 'roar-start-hidden-' + uid, here = localStorage.getItem(key) === '1';
        if (here && !ctx.sess.startHidden) { ctx.sess.startHidden = true; sb.auth.updateUser({ data: { start_hidden: true } }).catch(e => console.warn(e)); }
        const [q, p, pr, u] = await Promise.all([
          sb.from('quiz_progress').select('question_id', { count: 'exact', head: true }).eq('user_id', uid),
          sb.from('academy_prefs').select('exam_date').eq('user_id', uid).maybeSingle(),
          sb.from('profiles').select('username').eq('id', uid).maybeSingle(),
          ctx.sess.startHidden ? null : sb.auth.getUser().catch(() => null)]);   // hidden on another device since this one signed in?
        const hidden = ctx.sess.startHidden = ctx.sess.startHidden || !!(((u && u.data && u.data.user) || {}).user_metadata || {}).start_hidden;
        return { hidden, quiz: (q.count || 0) > 0, exam: !!(p.data && p.data.exam_date), profile: !!pr.data };
      },
    };
  }

  function demo() {
    const S = () => {
      const s = ctx.Demo.s;
      ['mentors', 'mentorship_requests', 'attendance', 'cme_entries', 'alert_prefs', 'event_checkins'].forEach(k => { s[k] = s[k] || []; });
      return s;
    };
    const save = () => ctx.Demo.save();
    const s0 = S();
    // Sample mentors and a check-in code so the demo has something to try
    if (!s0.mentors.length) {
      s0.mentors.push({ user_id: 'kabir@demo.roar', display_name: 'Dr. Kabir Rao', headline: 'Senior resident · SBRT and thoracic', areas: ['SBRT & SRS', 'Thoracic', 'Physics & Planning'], offers: ['Exam preparation', 'Research', 'CV review'], institution: 'Demo Cancer Centre', city: 'Pune', capacity: 3, bio: 'Happy to help with DNB exam prep, a first research project or planning questions.', status: 'approved', created_at: new Date().toISOString(), updated_at: new Date().toISOString() },
        { user_id: 'meera@demo.roar', display_name: 'Dr. Meera Iyer', headline: 'Consultant · Breast and gynae brachytherapy', areas: ['Breast', 'Gynae', 'Brachytherapy'], offers: ['Fellowship guidance', 'Career planning', 'Observership'], institution: 'Demo Institute', city: 'Chennai', capacity: 2, bio: 'Did a brachytherapy fellowship abroad; can guide applications and observerships.', status: 'approved', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
    }
    const roar = (s0.events || []).filter(e => e.published).sort((a, b) => a.starts_on.localeCompare(b.starts_on))[0];
    if (roar && !s0.event_checkins.length) s0.event_checkins.push({ event_id: roar.id, code: 'ROAR26' });
    save();
    const ev = id => (S().events || []).find(e => e.id === id) || {};
    return {
      member: async () => (S().members || []).find(m => m.email === ctx.sess.email) || null,
      events: async () => (S().events || []).filter(e => e.published && (e.ends_on || e.starts_on) >= todayIST()).sort((a, b) => a.starts_on.localeCompare(b.starts_on)),
      recentRoarEvents: async () => (S().events || []).filter(e => e.published && S().event_checkins.some(c => c.event_id === e.id)),
      opportunities: async () => (S().opportunities || []).filter(o => o.published),
      resources: async () => (S().resources || []).filter(r => r.published),
      attendance: async () => S().attendance.filter(a => a.user_id === uid).map(a => ({ ...a, event: ev(a.event_id) })),
      checkin: async (eventId, code, name) => {
        const c = S().event_checkins.find(x => x.event_id === eventId);
        if (!c || c.code.toUpperCase() !== String(code).trim().toUpperCase()) throw new Error('That code is not right. Check the code shown in the session. (Demo code: ROAR26)');
        const had = S().attendance.find(a => a.event_id === eventId && a.user_id === uid);
        if (had) return had.certificate_no;
        const no = 'ROAR-' + year() + '-' + Math.random().toString(16).slice(2, 10).toUpperCase();
        S().attendance.push({ id: ctx.uid(), event_id: eventId, user_id: uid, name_on_certificate: name, method: 'code', certificate_no: no, created_at: new Date().toISOString() });
        save(); return no;
      },
      cme: async () => S().cme_entries.filter(e => e.user_id === uid).sort((a, b) => b.activity_date.localeCompare(a.activity_date)),
      addCme: async r => { S().cme_entries.push({ id: ctx.uid(), user_id: uid, created_at: new Date().toISOString(), ...r }); save(); },
      delCme: async id => { const s = S(); s.cme_entries = s.cme_entries.filter(e => e.id !== id); save(); },
      mentors: async () => S().mentors.filter(m => m.status === 'approved'),
      profilesOf: async ids => (((S().community || {}).profiles) || []).filter(p => ids.includes(p.id)),
      myMentor: async () => S().mentors.find(m => m.user_id === uid) || null,
      saveMentor: async (row, exists) => {
        const s = S();
        if (exists) Object.assign(s.mentors.find(m => m.user_id === uid), row, { updated_at: new Date().toISOString(), status: ['approved', 'paused'].includes(row.status) && ['approved', 'paused'].includes(s.mentors.find(m => m.user_id === uid).status) ? row.status : s.mentors.find(m => m.user_id === uid).status });
        else s.mentors.push({ ...row, user_id: uid, status: 'pending', created_at: new Date().toISOString(), updated_at: new Date().toISOString() });
        save();
      },
      requestsOut: async () => S().mentorship_requests.filter(r => r.mentee_id === uid).map(r => ({ ...r, mentor: S().mentors.find(m => m.user_id === r.mentor_id) })),
      requestsIn: async () => S().mentorship_requests.filter(r => r.mentor_id === uid),
      ask: async r => {
        if (S().mentorship_requests.filter(x => x.mentee_id === uid && x.status === 'pending').length >= 3) throw new Error('You already have 3 requests waiting for an answer.');
        S().mentorship_requests.push({ id: ctx.uid(), mentee_id: uid, status: 'pending', mentor_note: null, created_at: new Date().toISOString(), ...r }); save();
      },
      setRequest: async (id, patch) => { Object.assign(S().mentorship_requests.find(r => r.id === id), patch, { updated_at: new Date().toISOString() }); save(); },
      contacts: async id => { const r = S().mentorship_requests.find(x => x.id === id); return r && r.status === 'accepted' ? { mentee_email: r.mentee_id, mentor_email: r.mentor_id } : null; },
      prefs: async () => S().alert_prefs.find(p => p.user_id === uid) || null,
      savePrefs: async r => { const s = S(); s.alert_prefs = s.alert_prefs.filter(p => p.user_id !== uid); s.alert_prefs.push({ ...r, user_id: uid }); save(); },
      posts: async () => { const c = S().community || {}; return [...(c.posts || [])].filter(p => !p.hidden).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at))).slice(0, 3).map(p => ({ ...p, author: (c.profiles || []).find(x => x.id === p.author_id), n: [{ count: (c.comments || []).filter(x => x.post_id === p.id).length }] })); },
      week: async from => Object.entries((JSON.parse(localStorage.getItem('roar-academy-extra') || '{}').act) || {}).filter(([d]) => d >= from).map(([day, a]) => ({ day, answers: a.answers || 0, notes: a.notes || 0 })),
      newest: async () => [...(((S().community || {}).profiles) || [])].reverse(),
      photos: async paths => Object.fromEntries(paths.map(p => [p, p])),   // demo photos are kept as the picture itself
      setPassword: async () => { throw new Error('Demo mode: passwords are not stored.'); },
      digests: async () => {
        const all = (ctx.Demo.s.digests || []).slice().sort((a, b) => b.send_on.localeCompare(a.send_on));
        if (ctx.isFounder) return all;
        const me = (S().members || []).find(m => m.email === ctx.sess.email);
        return me && me.status === 'approved' ? all.filter(d => d.status === 'queued') : [];
      },
      start: async () => {
        const x = JSON.parse(localStorage.getItem('roar-academy-extra') || '{}');
        return { hidden: localStorage.getItem('roar-start-hidden-' + uid) === '1', quiz: Object.values(x.act || {}).some(a => (a.answers || 0) > 0), exam: !!(x.prefs && x.prefs.exam_date), profile: (((ctx.Demo.s.community || {}).profiles) || []).some(p => p.id === uid) };
      },
    };
  }

  // ---------------------------------------------------------------- shared bits
  function dialog(html) {
    const d = document.createElement('dialog'); d.className = 'hub-dialog'; d.innerHTML = html;
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.addEventListener('close', () => setTimeout(() => d.remove(), 0));
    document.body.appendChild(d); d.showModal();
    return d;
  }
  const cmeTotal = (att, entries, y) =>
    att.filter(a => (a.event && a.event.starts_on || a.created_at || '').startsWith(y)).reduce((n, a) => n + (+(a.event && a.event.cme_hours) || 0), 0)
    + entries.filter(e => e.activity_date.startsWith(y)).reduce((n, e) => n + (+e.hours || 0), 0);

  // ---------------------------------------------------------------- entry
  async function view(c, tab, route) {
    ctx = c;
    uid = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || (ctx.LIVE ? live(ctx.sb) : demo());
    if (tab === 'learning') return learning(route);
    if (tab === 'mentorship') return mentorship(route);
    if (tab === 'settings') return settings();
    return home();
  }

  // ---------------------------------------------------------------- Home
  async function home() {
    ctx.loading('Loading your dashboard…');
    const today = todayIST(), week = [6, 5, 4, 3, 2, 1, 0].map(n => new Date(Date.parse(today) - n * 864e5).toISOString().slice(0, 10));
    const [member, events, opps, att, entries, out, inn, mine, st, prefs, digests, posts, acts, newest] = await Promise.all([
      D.member(), ...[D.events(), D.opportunities(), D.attendance(), D.cme(), D.requestsOut(), D.requestsIn()].map(p => ctx.soft(p, () => [])), ctx.soft(D.myMentor(), () => null),
      D.start().catch(() => ({})), D.prefs().catch(() => null), D.digests().catch(() => []), D.posts().catch(() => []),
      D.week(week[0]).catch(() => []), D.newest().catch(() => [])]);
    const R = window.ROAR_RULES, F = window.ROAR_FLOW;
    const name = (member && member.full_name) || (JSON.parse(localStorage.getItem('roar-me') || '{}').name) || '';
    const hours = cmeTotal(att, entries, year());
    const next = events.filter(e => (e.ends_on || e.starts_on) >= today).slice(0, 3);
    const fresh = opps.filter(o => !o.deadline || o.deadline >= today).slice(0, 3);
    const pendingIn = inn.filter(r => r.status === 'pending').length;
    const openOut = out.filter(r => ['pending', 'accepted'].includes(r.status)).length;
    let memLine = 'Not a member yet', memLink = '#membership', memCta = 'Apply';
    if (member) {
      memLine = (R && R.STATUS_LABEL && R.STATUS_LABEL[member.status]) || member.status;
      if (member.status === 'approved') memLine = ctx.isFounder ? `Member${member.member_no ? ' ' + member.member_no : ''}` : member.plan === 'founding' ? `Founding member${member.member_no ? ' ' + member.member_no : ''}` : member.plan === 'mentor' ? `Mentor${member.member_no ? ' ' + member.member_no : ''}` : member.member_no ? `Member ${member.member_no}` : 'Approved member';
      memCta = 'View card';
    }
    // Getting started: a short checklist for new accounts, hidden once done or dismissed
    const hideKey = 'roar-start-hidden-' + uid;
    const steps = [
      ctx.isFounder ? null : member ? { done: true, t: member.status === 'approved' ? 'Membership approved' : 'Apply for membership', s: member.status === 'approved' ? member.plan === 'mentor' ? 'The Academy, Community and your certificate are open' : 'The full Academy, your certificate and your vote are open' : 'Application sent. The Membership Secretary will reply within 30 days', h: '#membership' }
        : { done: false, t: 'Apply for membership', s: 'Opens the full Academy, a membership certificate and a vote', h: '#membership' },
      { done: !!st.quiz, t: 'Answer your first Academy questions', s: 'Ten questions take about five minutes', h: '#academy/quiz' },
      { done: !!st.exam, t: 'Set your exam date', s: 'The Academy works out how much to read each day', h: '#academy/plan' },
      { done: !!st.profile, t: 'Set up your Community profile', s: 'A name and photo so colleagues know who you are', h: '#community/edit' },
      { done: !!prefs, t: 'Choose your job alerts', s: 'Get an email when a matching opening is posted', h: '#settings' },
      { done: out.length > 0 || !!mine, t: 'Find a mentor', s: 'Or offer to mentor others', h: '#mentorship' },
    ].filter(Boolean);
    const doneN = steps.filter(x => x.done).length;
    const showStart = doneN < steps.length && !st.hidden;
    const startPanel = showStart ? `<div class="panel glass hub-start"><div class="hub-h"><h2>Getting started</h2><span class="muted">${doneN} of ${steps.length} done</span></div>
        <div class="hub-start-bar" role="progressbar" aria-valuemin="0" aria-valuemax="${steps.length}" aria-valuenow="${doneN}" aria-label="Getting started progress"><i style="width:${Math.round(doneN / steps.length * 100)}%"></i></div>
        <ol class="hub-steps">${steps.map(x => `<li class="${x.done ? 'done' : ''}"><a href="${x.h}"><b>${esc(x.t)}</b><span>${esc(x.s)}</span></a></li>`).join('')}</ol>
        <button class="linklike" type="button" id="start-hide">Hide this list</button></div>` : '';
    // Quarterly digest: the latest one for members; a reminder for founders from a month before it is due
    const sent = digests.filter(d => d.status === 'queued');
    const nextD = R && R.nextDigest ? R.nextDigest(today) : null;
    const curD = nextD && digests.find(d => d.send_on === nextD);
    const lateD = digests.filter(d => d.send_on < today && d.status !== 'queued');
    const digestTodo = ctx.isFounder && nextD && ((today >= R.digestReminderFrom(nextD) && !(curD && curD.status === 'queued')) || lateD.length);
    const digestText = d => window.ROAR_RICH.html([d.intro, d.body].filter(Boolean).join('\n\n'));
    const digestPanel = sent.length ? `<div class="panel glass hub-digest"><h2>ROAR digest</h2>
        <details><summary><b>${esc(sent[0].title)}</b><span class="muted"> · ${ctx.fmt(sent[0].send_on)}</span></summary><div class="hub-digest-text">${digestText(sent[0])}</div></details>
        ${sent.slice(1).map(d => `<details><summary>${esc(d.title)}<span class="muted"> · ${ctx.fmt(d.send_on)}</span></summary><div class="hub-digest-text">${digestText(d)}</div></details>`).join('')}
      </div>` : '';
    const digestNote = digestTodo ? `<a class="hm-council" href="../council/#/digest"><b>${esc(R.digestLabel(lateD.length ? lateD[0].send_on : nextD))} digest</b><span>${lateD.length ? 'Overdue' : `${nextD === today ? 'Due to members today' : `Due to members on ${ctx.fmt(nextD)}`}. ${curD ? (curD.status === 'ready' ? 'Ready to send' : 'Draft started') : 'Not started'}`}</span><em>Prepare</em></a>` : '';
    const ago = d => { const m = Math.round((Date.now() - Date.parse(d)) / 6e4); return m < 60 ? `${Math.max(1, m)} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : m < 10080 ? `${Math.round(m / 1440)} d ago` : ctx.fmt(d); };
    const plain = s => String(s || '').replace(/[*_`#>]/g, '').replace(/\s+/g, ' ').trim();
    const ini = n => String(n || '?').replace(/^dr\.?\s+/i, '').split(/\s+/).slice(0, 2).map(w => (w[0] || '').toUpperCase()).join('');
    const hour = new Date(Date.now() + 5.5 * 36e5).getUTCHours();
    const hello = `Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}`;
    const first = name.replace(/^Dr\.?\s+/i, '').split(' ')[0];
    const inDays = d => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return n <= 0 ? 'Today' : n === 1 ? 'Tomorrow' : n + ' days'; };
    const when = (d, title, text, href, extra) => { const x = new Date(d + 'T00:00:00+05:30'), tz = { timeZone: 'Asia/Kolkata' };
      return `<li class="hm-date"><span class="hm-day"><b>${x.toLocaleDateString('en-IN', { day: 'numeric', ...tz })}</b>${x.toLocaleDateString('en-IN', { month: 'short', ...tz })}</span>
        <span class="hm-what">${href ? `<a href="${href}">${esc(title)}</a>` : `<b>${esc(title)}</b>`}<small>${text}</small>${extra || ''}</span><em>${inDays(d)}</em></li>`; };
    const coming = next.map(e => ({ date: e.starts_on, html: when(e.starts_on, e.title, `${esc(e.kind || 'Event')}${window.ROAR_RICH.hours(e) ? ', ' + window.ROAR_RICH.hours(e) : ''}${e.city ? ', ' + esc(e.city) : ''}${e.cme_hours ? `. ${num(e.cme_hours)} CME ${+e.cme_hours === 1 ? 'hour' : 'hours'}` : ''}`, '#learning/events') }));
    const dates = more => { const all = [...coming, ...more].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 7); return all.length ? `<ol class="hm-dates">${all.map(x => x.html).join('')}</ol>` : ''; };
    const KIND = { question: ['Question', ''], case: ['Case', ' tag-amber'], article: ['Article', ''], news: ['News', ''] };
    const postRow = p => { const n = (p.n && p.n[0] && p.n[0].count) || 0, ans = p.kind === 'question' && p.accepted_comment_id;
      return `<a class="hub-post" href="#community/p/${esc(p.id)}">
        <span class="cm-av sm" aria-hidden="true">${p.author && p.author.avatar_path ? `<img alt="" data-photo="${esc(p.author.avatar_path)}" data-ini="${esc(ini(p.author.display_name))}">` : esc(ini(p.author && p.author.display_name))}</span>
        <span class="hm-post"><b>${esc(plain(p.title || p.body).slice(0, 110))}</b>
          <small>${esc(p.author ? p.author.display_name : 'ROAR member')}, ${ago(p.created_at)}. ${n ? `${n} ${p.kind === 'question' ? (n === 1 ? 'answer' : 'answers') : (n === 1 ? 'comment' : 'comments')}` : p.kind === 'question' ? 'No answer yet' : 'No comments yet'}</small></span>
        ${ans ? tag('Answered', 'tag-ok') : KIND[p.kind] ? `<span class="tag${KIND[p.kind][1]}">${KIND[p.kind][0]}</span>` : ''}</a>`; };
    const inboxBtn = (k, label, d) => `<button type="button" class="hm-inbox" data-panel="${k}" aria-haspopup="dialog" aria-expanded="false">
        <span class="hm-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg><b class="hdr-n" hidden></b></span>
        <span><b>${label}</b><small data-say>Nothing new</small></span></button>`;

    // Today's study session, from the summary the Academy keeps in this browser
    let S = null; try { S = JSON.parse(localStorage.getItem('roar-study-' + uid) || 'null'); } catch (e) { }
    const left = S && S.exam ? Math.ceil((Date.parse(S.exam.date) - Date.parse(today)) / 864e5) : null;
    const did = S && S.day === today && S.did ? S.did : { notes: 0, answers: 0 };
    const nNotes = S ? Math.min(6, S.perDay || 2) : 0, studied = S && did.notes >= nNotes && did.answers >= S.goal;
    const N = (n, one) => `${n} ${n === 1 ? one : one + 's'}`;
    const read = S && S.next.length ? `<p>${studied ? 'Done for today. Next in your plan' : S.going ? 'Carry on reading' : "Today's reading"}</p>
        <h2>${esc(S.next[0].title)}</h2>
        <p>${esc(S.next[0].subject)}. Today: ${N(nNotes, 'note')} and ${N(S.goal, 'question')}</p>
        <div class="hm-go"><a class="btn hm-start" href="#academy/n/${esc(S.next[0].key)}">${studied ? 'Read ahead' : S.going ? 'Continue reading' : 'Start reading'}</a><a class="btn hm-q" href="#academy/quiz${S.due ? '/due' : ''}">${S.due ? `Review ${N(S.due, 'question')}` : 'Practise questions'}</a></div>`
      : `<p>ROAR Academy</p><h2>Plan your study</h2><p>Open the library once, and your next note and your week show here every day.</p>
        <div class="hm-go"><a class="btn hm-start" href="#academy">Open the library</a><a class="btn hm-q" href="#academy/quiz">Practise questions</a></div>`;
    const exam = left !== null && left >= 0 ? `<a href="#academy/plan">${left === 0 ? `${esc(S.exam.name)} is today` : `${N(left, 'day')} to ${esc(S.exam.name)}`}</a>` : `<a href="#academy/plan">${st.exam ? 'Your exam plan' : 'Set your exam date'}</a>`;
    const people = newest.filter(p => p.id !== uid && p.display_name).slice(0, 7);

    const dayText = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
    const P = window.ROAR_PHONE && window.ROAR_PHONE.on ? window.ROAR_PHONE : null;
    const council = ctx.isFounder ? `<div class="hm-fc"><a class="hm-council" href="../council/"><b>Founders' Council</b><span>Applications, votes and messages</span><em>Open</em></a>${digestNote}</div>` : '';
    const replyBox = pendingIn ? `<section class="hm-wait"><h2>Waiting for your reply</h2><p><b>${pendingIn} ${pendingIn === 1 ? 'resident has' : 'residents have'} asked you to be their mentor.</b></p><a class="btn btn-glass small" href="#mentorship">Reply</a></section>` : '';
    // On a phone: the greeting, the day's list, shortcuts, and what is happening. The record and the week are under "You".
    if (P) root().innerHTML = `<div class="hm p-home">
      <section class="hm-now p-hero" aria-labelledby="hm-hi"><div class="p-hi"><h1 id="hm-hi">${first ? `${hello},<br>Dr. ${esc(first)}` : hello}</h1><p>${dayText}</p><p>${exam}</p></div><p class="p-dose" id="p-dose" aria-live="polite"></p></section>
      <div class="p-lift"><section id="td" aria-labelledby="td-h"></section>
        <nav class="p-pins" id="p-pins" aria-label="Your shortcuts">${P.pins(uid)}</nav>
        ${council}${replyBox}${startPanel}
        <section id="hm-tg" class="p-now" data-h="Happening now" hidden></section>
        <section class="hm-case" id="hm-case" hidden></section>
        <section aria-labelledby="hm-com"><div class="hub-h"><h2 id="hm-com">From Community</h2><a href="#community">Open</a></div>
          <div class="hub-com">${posts.length ? `<div class="hub-posts">${posts.slice(0, 3).map(postRow).join('')}</div>` : '<p>Ask a question, share a case or an article, and hear from residents and consultants across India.</p>'}</div></section>
        <section aria-labelledby="hm-up"><div class="hub-h"><h2 id="hm-up">Coming up</h2><a href="#learning/calendar">Calendar</a></div><div id="hm-due">${dates([]) || '<p class="muted">Checking your dates…</p>'}</div></section>
        ${digestPanel ? digestPanel.replace('panel glass ', '') : ''}
      </div></div>`;
    else root().innerHTML = `<div class="hm">
      <section class="hm-now" aria-labelledby="hm-hi">
        <header class="hm-top"><div><h1 id="hm-hi">${first ? `${hello}, Dr. ${esc(first)}` : hello}</h1><p>${dayText}. ${exam}</p></div>
          <div class="hm-inboxes">${inboxBtn('messages', 'Messages', 'M4 6h16v12H4zM4 7l8 6 8-6')}${inboxBtn('notifications', 'Notifications', 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4')}</div></header>
        <div class="hm-next">${read}</div>
        <div class="hm-week"><p id="hm-wk"></p><svg role="img"></svg></div>
        ${S ? `<p class="hm-foot"><span>${S.read} of ${S.total} notes read${S.streak > 1 ? `. ${S.streak} days in a row` : ''}</span><i role="progressbar" aria-valuemin="0" aria-valuemax="${S.total}" aria-valuenow="${S.read}" aria-label="Notes read"><b style="width:${Math.max(1, Math.round(S.read / S.total * 100))}%"></b></i></p>` : ''}</section>
      ${council}
      <div class="hm-cols"><div>
        <section id="td" aria-labelledby="td-h"></section>
        ${startPanel}
        <section class="hm-case" id="hm-case" hidden></section>
        <section aria-labelledby="hm-com"><div class="hub-h"><h2 id="hm-com">New in Community</h2><a href="#community">Open Community</a></div>
          <div class="hub-com">${posts.length ? `<div class="hub-posts">${posts.map(postRow).join('')}</div>` : '<p>Ask a question, share a case or an article, and hear from residents and consultants across India.</p>'}</div></section>
        <section aria-labelledby="hm-open"><div class="hub-h"><h2 id="hm-open">New openings</h2><a href="#careers">All openings</a></div>
          ${fresh.length ? `<ul class="hm-list">${fresh.map(o => `<li><div>${safeUrl(o.url) ? `<a href="${safeUrl(o.url)}" target="_blank" rel="noopener">${esc(o.title)}</a>` : `<b>${esc(o.title)}</b>`}<small>${[o.organisation, o.location].filter(Boolean).map(esc).join(', ')}${o.deadline ? `. Apply by ${ctx.fmt(o.deadline)}` : ''}</small></div>${tag(o.kind)}</li>`).join('')}</ul>` : '<p class="muted">No open positions right now. <a href="#settings">Get an email when one is posted</a>.</p>'}</section>
        ${digestPanel ? digestPanel.replace('panel glass ', '') : ''}
      </div><div>
        ${replyBox}
        <section aria-labelledby="hm-up"><div class="hub-h"><h2 id="hm-up">Your dates</h2><a href="#learning/calendar">Open the calendar</a></div><div id="hm-due">${dates([]) || '<p class="muted">Checking your dates…</p>'}</div></section>
        <section id="hm-tg" data-h="With colleagues" hidden></section>
        ${people.length ? `<section class="hm-ppl" aria-labelledby="hm-new"><div class="hub-h"><h2 id="hm-new">New members</h2><a href="#community/directory">Open the directory</a></div>
          <div class="hm-stack">${people.map((p, i) => `<button type="button" data-face="${i}" aria-label="${esc(p.display_name)}" title="${esc(p.display_name)}">${F.face({ name: p.display_name })}</button>`).join('')}</div></section>` : ''}
      </div></div>
      <section class="hm-record" aria-labelledby="hm-rec"><h2 id="hm-rec">Your record</h2>
        <dl class="hm-rec">
          <div><dt>Membership</dt><dd>${esc(memLine)}</dd><a href="${memLink}">${memCta}</a></div>
          <div><dt>CME in ${year()}</dt><dd>${num(hours)} ${hours === 1 ? 'hour' : 'hours'}, ${att.length} ${att.length === 1 ? 'certificate' : 'certificates'}</dd><a href="#learning">Open</a></div>
          <div><dt>Mentorship</dt><dd>${openOut ? `${openOut} active ${openOut === 1 ? 'request' : 'requests'}` : mine ? (mine.status === 'approved' ? 'You are mentoring' : mine.status === 'pending' ? 'Awaiting approval' : 'Paused') : 'No mentor yet'}</dd><a href="#mentorship">${openOut || mine ? 'Open' : 'Find a mentor'}</a></div>
        </dl>
        <nav class="hm-more" aria-label="Shortcuts"><a href="#learning">Check in to a session</a><a href="#learning/log">Log CME</a><a href="#welfare/checkin">Monthly check-in</a><a href="#careers">Ask for career help</a><a href="#home/year">Your year with ROAR</a><a href="#settings">Settings</a><button type="button" id="hub-tour">Take the tour again</button></nav></section>
      </div>`;

    // The picture behind the greeting, and the day's list. The track on the ridge climbs as the list is done.
    const hero = root().querySelector('.hm-now'), sky = window.ROAR_SKY.mount(hero, { base: () => [...hero.querySelectorAll('.hm-week svg, .hm-foot')].reduce((n, x) => n + x.getBoundingClientRect().height, 0), near: () => !!P || hero.matches('.idle, .first') });
    const act = acts.find(a => a.day === today) || {}, nDone = Math.max(did.notes, act.notes || 0), qDone = Math.max(did.answers, act.answers || 0), goal = (S && S.goal) || 10;
    const sug = [S && S.next.length ? { key: 'read', title: S.next[0].title, sub: `${S.next[0].subject}. ${nDone} of ${N(nNotes, 'note')} read today`, href: '#academy/n/' + S.next[0].key, go: 'Read', done: nDone >= nNotes } : { key: 'read', title: 'Open the study library', sub: 'Your next note then shows here every day', href: '#academy', go: 'Open', done: nDone > 0 },
      { key: 'quiz', title: S && S.due ? `Review ${N(S.due, 'question')}` : `Answer ${goal} practice questions`, sub: `${qDone} of ${goal} answered today`, href: `#academy/quiz${S && S.due ? '/due' : ''}`, go: 'Start', done: qDone >= goal }];
    if (pendingIn) sug.unshift({ key: 'reply', title: `Answer ${N(pendingIn, 'mentorship request')}`, sub: 'A resident is waiting to hear from you', href: '#mentorship', go: 'Reply', done: false });
    const todo = window.ROAR_TODAY.mount($('#td'), ctx, { sug, off: member && member.plan === 'mentor' ? ['read', 'quiz'] : [], sky: () => sky,
      onCount(n, all) { sky.set(all ? n / all : 0); const box = $('#p-dose'); if (box) box.innerHTML = all ? `<b>${n} of ${all}</b> ${n === all ? 'done. That is today finished.' : 'done today'}` : ''; } });
    const caseTask = c => todo.suggest({ key: 'case', title: 'Vote on the case of the week', sub: c.title, href: '#learning/case/' + c.id, go: 'Vote', done: c.my_choice != null });
    if (P) P.home(root(), { todo, uid });

    // The week as a curve. Its height counts a note as ten questions; the words beside it give the real numbers.
    const days = week.map(d => { const a = acts.find(x => x.day === d) || {}; return { d, notes: Math.max(a.notes || 0, d === today ? did.notes : 0), answers: Math.max(a.answers || 0, d === today ? did.answers : 0) }; });
    const sum = days.reduce((a, d) => ({ notes: a.notes + d.notes, answers: a.answers + d.answers }), { notes: 0, answers: 0 });
    const amount = d => [d.notes ? N(d.notes, 'note') : '', d.answers ? N(d.answers, 'question') : ''].filter(Boolean).join(' and ');
    const dayName = (d, weekday) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-IN', { weekday, timeZone: 'UTC' });
    const wk = $('#hm-wk'), plot = root().querySelector('.hm-week svg');
    if (plot) {
    if (!amount(sum)) root().querySelector('.hm-now').classList.add(S ? 'idle' : 'first');   // nothing studied this week: no flat line, a shorter panel
    const rest = () => { wk.innerHTML = amount(days[6]) ? `<b>${amount(days[6])}</b> today` : amount(sum) ? `<b>${amount(sum)}</b> in the last seven days` : 'Your week of study shows here as you read and answer questions'; };
    plot.setAttribute('aria-label', 'Study in the last seven days: ' + days.map(d => `${dayName(d.d, 'long')} ${amount(d) || 'none'}`).join(', '));
    rest();
    const curve = () => {
      const w = plot.clientWidth, h = plot.clientHeight; if (!w) return;
      const v = days.map(d => d.notes * 10 + d.answers), top = Math.max(20, ...v), pad = w < 500 ? 28 : 46, x = i => pad + i * (w - pad * 2) / 6, y = n => h - 40 - n / top * (h - 66), pt = v.map((n, i) => [x(i), y(n)]);
      let d = `M0 ${pt[0][1]}L${pt[0]}`; for (let i = 0; i < 6; i++) { const m = (pt[i][0] + pt[i + 1][0]) / 2; d += `C${m} ${pt[i][1]} ${m} ${pt[i + 1][1]} ${pt[i + 1]}`; } d += `L${w} ${pt[6][1]}`;
      const col = (w - pad * 2) / 6;
      plot.innerHTML = `<path class="wa" d="${d}V${h}H0Z"/><path class="wl" pathLength="1" d="${d}"/>${pt.map((q, i) => `<g data-i="${i}"${i === 6 ? ' class="now"' : ''}><rect x="${q[0] - col / 2}" width="${col}" height="${h}" fill="transparent"/><circle cx="${q[0]}" cy="${q[1]}" r="${i === 6 ? 8 : 5}"/><text x="${q[0]}" y="${h - 12}" text-anchor="middle">${i === 6 ? 'Today' : dayName(days[i].d, 'short')}</text></g>`).join('')}`;
    };
    new ResizeObserver((e, o) => plot.isConnected ? curve() : o.disconnect()).observe(plot);
    ['pointerover', 'pointerdown'].forEach(t => plot.addEventListener(t, e => { const g = e.target.closest('g'); if (!g) return; const i = +g.dataset.i, a = amount(days[i]); if (i === 6) return rest(); wk.innerHTML = a ? `<b>${a}</b> on ${dayName(days[i].d, 'long')}` : `No study on ${dayName(days[i].d, 'long')}`; }));
    plot.addEventListener('pointerleave', rest);
    sky.draw();
    }

    root().querySelectorAll('[data-face]').forEach(b => b.addEventListener('click', () => { const p = people[+b.dataset.face]; F.personCard({ name: p.display_name, role: p.stage, place: p.institution, photo: p.photo, profile: '#community/u/' + encodeURIComponent(p.username), message: () => window.ROAR_COMMUNITY.message(ctx, p.username) }, b); }));
    const faces = people.filter(p => p.avatar_path);
    if (faces.length) D.photos(faces.map(p => p.avatar_path)).then(m => faces.forEach(p => { p.photo = m[p.avatar_path]; const b = root().querySelector(`[data-face="${people.indexOf(p)}"]`); if (b && p.photo) b.innerHTML = F.face({ name: p.display_name, photo: p.photo }); })).catch(() => { });
    document.dispatchEvent(new CustomEvent('roar:nav'));   // puts the counts on the two buttons

    // Deadlines and the case of the week arrive a moment later, so the page never waits for them
    if (window.ROAR_TOGETHER) window.ROAR_TOGETHER.nowInto($('#hm-tg'), ctx, 4);   // study partners, tea break, open cases (together.js)
    const M = window.ROAR_MORE, X = window.ROAR_EXTRAS;
    Promise.all([M ? M.today(ctx).catch(() => null) : null, X && X.dueApps ? X.dueApps(ctx).catch(() => []) : []]).then(([m, apps]) => {
      const box = $('#hm-due'); if (!box) return;
      const conf = ((m && m.due) || []).filter(d => d.follow || Date.parse(d.date) - Date.now() < 45 * 864e5).slice(0, 3);
      const all = [...apps.map(a => ({ date: a.date, html: when(a.date, a.title, `${a.done} of ${a.of} steps done${a.next ? `. Next: ${esc(a.next)}` : ''}`, a.href, `<span class="hm-bar"><i style="width:${a.of ? Math.round(a.done / a.of * 100) : 0}%"></i></span>`) })), ...conf.map(d => ({ date: d.date, html: when(d.date, d.title, d.what, d.href) }))].sort((a, b) => a.date.localeCompare(b.date)).slice(0, 4);
      box.innerHTML = dates(all) + (all.length ? '' : '<p class="muted">No deadlines yet. <a href="#careers/conferences">Follow a conference</a> or <a href="#careers/fellowships">track a fellowship</a> and its dates appear here.</p>');
      if (m && m.open) { drawCase(m.open, m.vote); caseTask(m.open); }
      else { const p = root().querySelector('.hm-ppl'); if (p) root().querySelector('.hm-cols > div').append(p); }   // no case this week: the new members fill the wider column
    });
    function drawCase(c, vote) {
      const box = $('#hm-case'); if (!box) return;
      const total = (c.votes || []).reduce((a, b) => a + b, 0), voted = c.my_choice != null;
      box.hidden = false;
      box.innerHTML = `<p class="hm-case-k">Case of the week${c.site ? ', ' + esc(c.site) : ''}</p><h2>${esc(c.title)}</h2><p>${esc(c.question)}</p>
        <div class="hm-opts" role="group" aria-label="Your answer">${c.options.map((o, i) => { const p = voted && c.votes && total ? Math.round(100 * c.votes[i] / total) : null;
          return `<button type="button" data-i="${i}" aria-pressed="${i === c.my_choice}"${p !== null ? ` style="--n:${p}%"` : ''}><i></i><span>${esc(o)}</span>${p !== null ? `<b>${p}%</b>` : ''}</button>`; }).join('')}</div>
        <p class="hm-case-f"><span>${voted ? `${total} ${total === 1 ? 'vote' : 'votes'}. You can change yours until ${ctx.fmt(c.closes_at)}.` : `Vote to see how others answered. The expert view opens on ${ctx.fmt(c.closes_at)}.`}</span><a href="#learning/case/${esc(c.id)}">Read the case</a></p>`;
      box.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', async () => {
        box.querySelectorAll('[data-i]').forEach(x => { x.disabled = true; });
        try { const now = await vote(c.id, +b.dataset.i); drawCase(now, vote); caseTask(now); } catch (err) { ctx.fail(err); drawCase(c, vote); }
      }));
    }
    const pics = [...root().querySelectorAll('.hub-com img[data-photo]')];
    if (pics.length) (D.photos ? D.photos([...new Set(pics.map(i => i.dataset.photo))]) : Promise.resolve({})).catch(() => ({})).then(m => pics.forEach(i => { if (m[i.dataset.photo]) i.src = m[i.dataset.photo]; else i.replaceWith(i.dataset.ini); }));
    const hb = $('#start-hide');
    if (hb) hb.addEventListener('click', () => { try { localStorage.setItem(hideKey, '1'); } catch (e) { } if (ctx.LIVE) ctx.sb.auth.updateUser({ data: { start_hidden: true } }).catch(e => console.warn(e)); ctx.sess.startHidden = true; const p = hb.closest('.hub-start'); if (p) p.remove(); });
    if ($('#hub-tour')) $('#hub-tour').addEventListener('click', () => { if (window.ROAR_MORE) window.ROAR_MORE.tour(ctx, true); });
  }

  // ---------------------------------------------------------------- Learning: check-in, certificates, CME log, library
  async function learning(route) {
    ctx.loading();
    const [att, entries, sessions, res] = await Promise.all([D.attendance(), D.cme(), D.recentRoarEvents(), D.resources()]);
    const y = year();
    const name = JSON.parse(localStorage.getItem('roar-me') || '{}').name || '';
    const years = [...new Set([y, ...att.map(a => (a.event && a.event.starts_on || '').slice(0, 4)), ...entries.map(e => e.activity_date.slice(0, 4))].filter(Boolean))].sort().reverse();
    root().innerHTML = window.ROAR_EXTRAS.frame('learning', '', `
      ${head('Learning', 'Certificates and CME', 'Check in to ROAR sessions for a certificate, keep a record of all your learning, and browse the library.')}
      <div class="hub-tiles three">
        ${years.slice(0, 3).map(yy => `<div class="hub-tile glass static"><span class="hub-tile-l">CME in ${yy}</span><b>${num(cmeTotal(att, entries, yy))} h</b><span class="hub-tile-s">${att.filter(a => (a.event && a.event.starts_on || '').startsWith(yy)).length} ROAR · ${entries.filter(e => e.activity_date.startsWith(yy)).length} other</span></div>`).join('')}
      </div>
      <div class="dash">
        <div>
          <form class="panel glass pform" id="hub-checkin">
            <h2>Check in to a ROAR session</h2>
            <p class="muted" style="margin:-4px 0 12px;font-size:.92rem">Enter the code shown during the session. You'll get a numbered certificate that anyone can verify.</p>
            ${sessions.length ? `<div class="row one"><div><label for="ci-ev">Session</label><select id="ci-ev">${sessions.map(e => `<option value="${esc(e.id)}">${esc(e.title)} · ${ctx.fmt(e.starts_on)}</option>`).join('')}</select></div></div>
            <div class="row"><div><label for="ci-code">Check-in code</label><input id="ci-code" required autocapitalize="characters" autocomplete="off" maxlength="20"></div>
              <div><label for="ci-name">Name on certificate</label><input id="ci-name" required maxlength="120" value="${esc(name)}"></div></div>
            <button class="btn btn-primary" type="submit">Check in</button><p class="msg" id="ci-msg" role="status"></p>`
            : '<p class="muted" style="margin:0">No ROAR sessions are open for check-in right now. Codes are shared at the end of each session.</p>'}
          </form>
          <div class="panel glass"><h2>My certificates</h2>
            ${att.length ? att.map(a => `<div class="hub-row"><div><b>${esc(a.event && a.event.title || 'ROAR session')}</b><div class="when">${a.event && a.event.starts_on ? ctx.fmt(a.event.starts_on) : ''}${a.event && a.event.cme_hours ? ' · ' + num(a.event.cme_hours) + ' CME hours' : ''} · <code>${esc(a.certificate_no)}</code></div></div>
              <a class="btn btn-glass small" href="${certUrl(a.certificate_no)}" target="_blank" rel="noopener">Certificate</a></div>`).join('') : '<p class="muted" style="margin:0">Your certificates from ROAR sessions will appear here.</p>'}
          </div>
        </div>
        <div>
          <div class="panel glass" id="hub-log"><div class="hub-h"><h2>CME log</h2><button class="btn btn-glass small" type="button" id="cme-csv">Download CSV</button></div>
            <form class="pform hub-cme-form" id="cme-form">
              <div class="row one"><div><label for="cme-t">Activity</label><input id="cme-t" required maxlength="300" placeholder="e.g. ESTRO course on SBRT"></div></div>
              <div class="row"><div><label for="cme-c">Type</label><select id="cme-c">${CME_CATS.map(c => `<option>${c}</option>`).join('')}</select></div>
                <div><label for="cme-p">Provider</label><input id="cme-p" maxlength="200" placeholder="Optional"></div></div>
              <div class="row"><div><label for="cme-d">Date</label><input id="cme-d" type="date" required max="${todayIST()}" value="${todayIST()}"></div>
                <div><label for="cme-h">Hours</label><input id="cme-h" type="number" required min="0.5" max="100" step="0.5" value="1"></div></div>
              <div class="row one"><div><label for="cme-u">Link to certificate or programme</label><input id="cme-u" type="url" placeholder="Optional, https://…"></div></div>
              <button class="btn btn-primary small" type="submit">Add to my log</button><p class="msg" id="cme-msg" role="status"></p>
            </form>
            <div id="cme-list">${entries.length ? entries.map(e => `<div class="hub-row"><div><b>${esc(e.title)}</b><div class="when">${ctx.fmt(e.activity_date)} · ${esc(e.category)}${e.provider ? ' · ' + esc(e.provider) : ''} · ${num(e.hours)} h${safeUrl(e.evidence_url) ? ` · <a href="${safeUrl(e.evidence_url)}" target="_blank" rel="noopener">evidence ↗</a>` : ''}</div></div>
              <button class="linklike" data-del="${esc(e.id)}" aria-label="Delete ${esc(e.title)}">Delete</button></div>`).join('') : '<p class="muted" style="margin:0">Add conferences, courses and other learning to keep a complete record.</p>'}</div>
          </div>
        </div>
      </div>
      <div class="panel glass"><div class="hub-h"><h2>Learning library</h2><input type="search" id="lib-q" placeholder="Search the library" aria-label="Search the library" class="hub-search"></div><div id="lib-list" class="hub-lib"></div></div>`);
    // check-in
    const ci = $('#hub-checkin');
    if (sessions.length) ci.addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('#ci-msg');
      try {
        m.textContent = 'Checking…'; m.className = 'msg';
        const no = await D.checkin($('#ci-ev').value, $('#ci-code').value, $('#ci-name').value.trim());
        ctx.toast('Checked in. Your certificate is ready.');
        learning(); setTimeout(() => window.open(certUrl(no), '_blank', 'noopener'), 300);
      } catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
    // CME log
    $('#cme-form').addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('#cme-msg');
      const u = $('#cme-u').value.trim();
      if (u && !/^https?:\/\//i.test(u)) { m.textContent = 'Links start with http:// or https://'; m.className = 'msg err'; return; }
      try {
        await D.addCme({ title: $('#cme-t').value.trim(), category: $('#cme-c').value, provider: $('#cme-p').value.trim() || null, activity_date: $('#cme-d').value, hours: +$('#cme-h').value, evidence_url: u || null });
        ctx.toast('Added to your CME log'); learning('log');
      } catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
    root().querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Delete this entry from your log?')) return;
      try { await D.delCme(b.dataset.del); learning('log'); } catch (err) { ctx.fail(err); }
    }));
    $('#cme-csv').addEventListener('click', () => {
      const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
      const rows = [['Date', 'Activity', 'Type', 'Provider', 'Hours', 'Certificate or evidence'],
        ...att.map(a => [a.event && a.event.starts_on, a.event && a.event.title, 'ROAR session', 'ROAR', a.event && a.event.cme_hours || '', a.certificate_no]),
        ...entries.map(x => [x.activity_date, x.title, x.category, x.provider, x.hours, x.evidence_url])];
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
      a.download = `roar-cme-log-${todayIST()}.csv`; a.click();
    });
    // library
    const draw = () => {
      const q = ($('#lib-q').value || '').toLowerCase();
      const rows = res.filter(r => !q || (r.title + ' ' + (r.description || '') + ' ' + r.kind).toLowerCase().includes(q)).sort((a, b) => (b.members_only ? 1 : 0) - (a.members_only ? 1 : 0) || a.title.localeCompare(b.title));
      $('#lib-list').innerHTML = rows.length ? rows.map(r => `<a class="hub-libitem" href="${safeUrl(r.url) || '#'}" target="_blank" rel="noopener"><div class="meta-row">${tag(r.kind)}${r.level ? tag(r.level, 'tag-quiet') : ''}${r.members_only ? tag('Members', 'tag-roar') : ''}</div><b>${esc(r.title)} ↗</b>${r.description ? `<span>${esc(r.description)}</span>` : ''}</a>`).join('') : `<p class="muted" style="margin:0">${res.length ? 'Nothing matches that search.' : 'The Academic Society is preparing the first resources.'}</p>`;
    };
    $('#lib-q').addEventListener('input', draw); draw();
    if (route && route[0] === 'log') { const el = $('#hub-log'); if (el) el.scrollIntoView({ block: 'start' }); }
  }

  // ---------------------------------------------------------------- Mentorship
  let mentorFilter = { area: '', offer: '' };
  async function mentorship() {
    const F = window.ROAR_FLOW;
    ctx.loading();
    const [mentors, out, inn, mine] = await Promise.all([D.mentors(), D.requestsOut(), D.requestsIn(), D.myMentor()]);
    const others = mentors.filter(m => m.user_id !== uid);
    const ST = { pending: 'Waiting for reply', accepted: 'Accepted', declined: 'Declined', closed: 'Closed', withdrawn: 'Withdrawn' };
    const list = others.filter(m => (!mentorFilter.area || (m.areas || []).includes(mentorFilter.area)) && (!mentorFilter.offer || (m.offers || []).includes(mentorFilter.offer)));
    root().innerHTML = window.ROAR_EXTRAS.frame('mentorship', '', `
      ${head('My ROAR', 'Mentorship', 'One-to-one help from experienced colleagues: CVs, fellowships, exams, research and careers. Every mentor is approved by the Founders\' Council.')}
      ${inn.length || mine ? `<div class="panel glass"><div class="hub-h"><h2>Mentoring others</h2>${mine ? `<span class="pill ${esc(mine.status)}">${esc({ pending: 'Awaiting approval', approved: 'Listed', paused: 'Paused' }[mine.status])}</span>` : ''}</div>
        ${inn.length ? inn.map(r => `<div class="hub-req" data-req="${esc(r.id)}"><div><div class="meta-row">${tag(r.topic)}<span class="pill ${esc(r.status)}">${esc(ST[r.status])}</span></div>
            <b>${esc(r.mentee_name)}</b><p>${esc(r.message)}</p>${r.mentor_note ? `<p class="muted">Your note: ${esc(r.mentor_note)}</p>` : ''}<div class="hub-contact"></div></div>
          <div class="hub-req-acts">${r.status === 'pending' ? '<button class="btn btn-primary small" data-act="accepted">Accept</button><button class="btn btn-glass small" data-act="declined">Decline</button>' : r.status === 'accepted' ? '<button class="btn btn-glass small" data-act="contact">Contact details</button><button class="btn btn-glass small" data-act="closed">Mark done</button>' : ''}</div></div>`).join('') : `<p class="muted" style="margin:0">No requests yet. ${mine && mine.status === 'approved' ? 'Members can find you in the list below.' : mine && mine.status === 'paused' ? 'Your listing is paused.' : "Members will find you once the Founders' Council approves your profile."}</p>`}
      </div>` : ''}
      ${out.length ? `<div class="panel glass"><h2>My requests</h2>${out.map(r => `<div class="hub-req" data-req="${esc(r.id)}"><div><div class="meta-row">${tag(r.topic)}<span class="pill ${esc(r.status)}">${esc(ST[r.status])}</span></div>
          <b>${esc(r.mentor ? r.mentor.display_name : 'Mentor')}</b>${r.mentor && r.mentor.headline ? `<span class="when"> · ${esc(r.mentor.headline)}</span>` : ''}${r.mentor_note ? `<p>“${esc(r.mentor_note)}”</p>` : ''}<div class="hub-contact"></div></div>
        <div class="hub-req-acts">${r.status === 'pending' ? '<button class="btn btn-glass small" data-act="withdrawn">Withdraw</button>' : r.status === 'accepted' ? '<button class="btn btn-primary small" data-act="contact">Contact details</button><button class="btn btn-glass small" data-act="closed">Mark done</button>' : ''}</div></div>`).join('')}</div>` : ''}
      <section class="mt-find"><div class="hub-h"><h2>Find a mentor</h2>
          <div class="hub-filters"><select id="mf-area" aria-label="Area"><option value="">All areas</option>${AREAS.map(a => `<option${mentorFilter.area === a ? ' selected' : ''}>${a}</option>`).join('')}</select>
          <select id="mf-offer" aria-label="Help with"><option value="">Any help</option>${OFFERS.map(a => `<option${mentorFilter.offer === a ? ' selected' : ''}>${a}</option>`).join('')}</select></div></div>
        ${list.length ? `<div class="mt-grid">${list.map(m => `<article class="mt">
            <header><span class="mt-face" data-mface="${esc(m.user_id)}">${F.face({ name: m.display_name })}</span><div><h3>${esc(m.display_name)}</h3>${m.headline ? `<p>${esc(m.headline)}</p>` : ''}<small>${[m.institution, m.city].filter(Boolean).map(esc).join(' · ')}</small></div></header>
            ${m.bio ? `<p class="mt-bio">${esc(m.bio)}</p>` : ''}
            <dl>${(m.offers || []).length ? `<div><dt>Helps with</dt><dd>${m.offers.map(esc).join(', ')}</dd></div>` : ''}${(m.areas || []).length ? `<div><dt>Areas</dt><dd>${m.areas.map(esc).join(', ')}</dd></div>` : ''}</dl>
            <button type="button" class="btn btn-primary" data-ask="${esc(m.user_id)}">Ask for help</button>
          </article>`).join('')}</div>` : `<p class="mt-none">${others.length ? 'No mentor matches those filters yet.' : 'The first mentors are being approved. You can offer to mentor below.'}</p>`}
      </section>
      <details class="panel glass mt-offer"><summary><span><b>${mine ? 'My mentor profile' : 'Offer to mentor'}</b><small>${mine ? 'Change your details, or pause new requests.' : 'For senior residents, consultants and alumni: an hour a month. The Founders\' Council approves each mentor.'}</small></span></summary>
      <form class="pform" id="mentor-form">
        <div class="row"><div><label for="mt-name">Name shown to members</label><input id="mt-name" required minlength="2" maxlength="80" value="${esc(mine ? mine.display_name : (JSON.parse(localStorage.getItem('roar-me') || '{}').name || ''))}"></div>
          <div><label for="mt-head">Headline</label><input id="mt-head" maxlength="160" placeholder="e.g. Consultant · thoracic and SBRT" value="${esc(mine && mine.headline || '')}"></div></div>
        <div class="row"><div><label for="mt-inst">Institution</label><input id="mt-inst" maxlength="200" value="${esc(mine && mine.institution || '')}"></div>
          <div><label for="mt-city">City</label><input id="mt-city" maxlength="80" value="${esc(mine && mine.city || '')}"></div></div>
        <label>Areas</label><div class="hub-checks">${AREAS.map(a => `<label><input type="checkbox" name="mt-area" value="${a}"${mine && (mine.areas || []).includes(a) ? ' checked' : ''}> ${a}</label>`).join('')}</div>
        <label style="margin-top:12px">I can help with</label><div class="hub-checks">${OFFERS.map(a => `<label><input type="checkbox" name="mt-offer" value="${a}"${mine && (mine.offers || []).includes(a) ? ' checked' : ''}> ${a}</label>`).join('')}</div>
        <div class="row" style="margin-top:12px"><div><label for="mt-cap">Mentees at a time</label><input id="mt-cap" type="number" min="0" max="10" value="${mine ? mine.capacity : 2}"></div>
          ${mine && mine.status !== 'pending' ? `<div><label for="mt-status">Taking new requests?</label><select id="mt-status"><option value="approved"${mine.status === 'approved' ? ' selected' : ''}>Yes</option><option value="paused"${mine.status === 'paused' ? ' selected' : ''}>Pause for now</option></select></div>` : '<div></div>'}</div>
        <div class="row one"><div><label for="mt-bio">About you</label><textarea id="mt-bio" maxlength="1200" rows="3" placeholder="Your experience, and what kind of help you enjoy giving.">${esc(mine && mine.bio || '')}</textarea></div></div>
        <button class="btn btn-primary" type="submit">${mine ? 'Save' : 'Offer to mentor'}</button><p class="msg" id="mt-msg" role="status"></p>
      </form></details>`);
    // Their Community pictures arrive a moment later; pressing one opens it large
    if (list.length) D.profilesOf(list.map(m => m.user_id)).then(async ps => {
      const pics = ps.filter(p => p.avatar_path), m = pics.length ? await D.photos(pics.map(p => p.avatar_path)) : {};
      pics.forEach(p => { const src = m[p.avatar_path], el = src && root().querySelector(`[data-mface="${CSS.escape(p.id)}"]`), who = el && list.find(x => x.user_id === p.id); if (!who) return;
        el.innerHTML = `<button type="button" aria-label="Show ${esc(who.display_name)}'s picture">${F.face({ name: who.display_name, photo: src })}</button>`;
        el.firstElementChild.addEventListener('click', e => window.ROAR_POPUP?.photo({ src, name: who.display_name, sub: who.headline, from: e.currentTarget })); });
    }).catch(() => { });
    $('#mf-area').addEventListener('change', e => { mentorFilter.area = e.target.value; mentorship(); });
    $('#mf-offer').addEventListener('change', e => { mentorFilter.offer = e.target.value; mentorship(); });
    root().querySelectorAll('[data-ask]').forEach(b => b.addEventListener('click', () => askDialog(others.find(m => m.user_id === b.dataset.ask))));
    root().querySelectorAll('.hub-req').forEach(el => el.addEventListener('click', async e => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      const id = el.dataset.req, act = b.dataset.act;
      try {
        if (act === 'contact') {
          const c = await D.contacts(id);
          el.querySelector('.hub-contact').innerHTML = c ? `<p class="hub-contact-box">Mentor: <a href="mailto:${esc(c.mentor_email)}">${esc(c.mentor_email)}</a><br>Mentee: <a href="mailto:${esc(c.mentee_email)}">${esc(c.mentee_email)}</a></p>` : '<p class="muted">Contact details are shared once the request is accepted.</p>';
          return;
        }
        const patch = { status: act };
        if (act === 'accepted' || act === 'declined') { const note = prompt(act === 'accepted' ? 'A short note for your mentee (optional), e.g. how to reach you:' : 'A short note explaining why (optional):', ''); if (note === null) return; if (note.trim()) patch.mentor_note = note.trim(); }
        if (act === 'withdrawn' && !confirm('Withdraw this request?')) return;
        await D.setRequest(id, patch); ctx.toast('Updated'); mentorship();
      } catch (err) { ctx.fail(err); }
    }));
    $('#mentor-form').addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('#mt-msg');
      const offers = [...root().querySelectorAll('[name="mt-offer"]:checked')].map(x => x.value);
      if (!offers.length) { m.textContent = 'Choose at least one thing you can help with.'; m.className = 'msg err'; return; }
      const row = { display_name: $('#mt-name').value.trim(), headline: $('#mt-head').value.trim() || null, institution: $('#mt-inst').value.trim() || null, city: $('#mt-city').value.trim() || null,
        areas: [...root().querySelectorAll('[name="mt-area"]:checked')].map(x => x.value), offers, capacity: +$('#mt-cap').value || 0, bio: $('#mt-bio').value.trim() || null };
      const st = $('#mt-status'); if (st) row.status = st.value;
      try { await D.saveMentor(row, !!mine); ctx.toast(mine ? 'Saved' : "Thank you. The Founders' Council will review your profile."); mentorship(); }
      catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
  }
  function askDialog(m) {
    if (!m) return;
    const name = JSON.parse(localStorage.getItem('roar-me') || '{}').name || '';
    const d = dialog(`<form method="dialog" class="pform hub-dpad">
      <h2>Ask ${esc(m.display_name)}</h2>
      <p class="muted" style="margin:-6px 0 12px;font-size:.9rem">Your mentor sees your name, topic and message. You'll both see each other's email once they accept.</p>
      <div class="row one"><div><label for="ak-topic">Help with</label><select id="ak-topic">${(m.offers || OFFERS).map(o => `<option>${esc(o)}</option>`).join('')}</select></div></div>
      <div class="row one"><div><label for="ak-name">Your name</label><input id="ak-name" required minlength="2" maxlength="120" value="${esc(name)}"></div></div>
      <div class="row one"><div><label for="ak-msg">Message</label><textarea id="ak-msg" rows="5" required minlength="10" maxlength="2000" placeholder="Your stage of training, what you're aiming for, and any deadlines."></textarea></div></div>
      <p class="msg" id="ak-err" role="status"></p>
      <div class="hub-dacts"><button value="cancel" class="btn btn-glass small" formnovalidate>Cancel</button><button value="send" class="btn btn-primary small" id="ak-send">Send request</button></div>
    </form>`);
    d.querySelector('#ak-send').addEventListener('click', async e => {
      e.preventDefault();
      const f = d.querySelector('form'); if (!f.reportValidity()) return;
      try {
        await D.ask({ mentor_id: m.user_id, topic: d.querySelector('#ak-topic').value, mentee_name: d.querySelector('#ak-name').value.trim(), message: d.querySelector('#ak-msg').value.trim() });
        d.close(); ctx.toast('Request sent'); mentorship();
      } catch (err) { const x = d.querySelector('#ak-err'); x.textContent = err.message; x.className = 'msg err'; }
    });
  }

  // ---------------------------------------------------------------- Settings
  async function settings() {
    const p = (await D.prefs()) || { email_jobs: false, job_kinds: [], job_keywords: '', email_mentorship: true, email_events: false, email_digest: true };
    const founderLogin = /\.invalid$/.test(ctx.sess.email);
    root().innerHTML = `
      ${head('My ROAR', 'Settings', 'Choose which emails ROAR sends you.')}
      ${founderLogin ? '<div class="notice">Founders sign in with a username, which has no email inbox, so ROAR can\'t email you at this login. Your notifications still appear on the site.</div>' : ''}
      <div class="dash">
        <form class="panel glass pform" id="prefs">
          <h2>Email notifications</h2>
          <label class="hub-switch"><input type="checkbox" id="p-digest"${p.email_digest !== false ? ' checked' : ''}><span><b>Quarterly ROAR digest</b><br><small class="muted">News, events, openings and research, every three months. For members.</small></span></label>
          <label class="hub-switch"><input type="checkbox" id="p-mentor"${p.email_mentorship ? ' checked' : ''}><span><b>Mentorship</b><br><small class="muted">New requests if you mentor, and replies to your requests.</small></span></label>
          <label class="hub-switch"><input type="checkbox" id="p-events"${p.email_events ? ' checked' : ''}><span><b>ROAR sessions</b><br><small class="muted">Reminders about upcoming ROAR sessions.</small></span></label>
          <label class="hub-switch"><input type="checkbox" id="p-jobs"${p.email_jobs ? ' checked' : ''}><span><b>Job alerts</b><br><small class="muted">An email when a matching opening is posted.</small></span></label>
          <div id="p-jobopts"${p.email_jobs ? '' : ' hidden'}>
            <label>Types of opening</label><div class="hub-checks">${JOB_KINDS.map(k => `<label><input type="checkbox" name="p-kind" value="${k}"${(p.job_kinds || []).includes(k) ? ' checked' : ''}> ${k}</label>`).join('')}</div>
            <small class="muted">Leave all unticked for every type.</small>
            <div class="row one" style="margin-top:12px"><div><label for="p-kw">Keywords (optional, separated by commas)</label><input id="p-kw" maxlength="200" value="${esc(p.job_keywords || '')}" placeholder="e.g. SBRT, brachytherapy, Delhi"></div></div>
          </div>
          <button class="btn btn-primary" type="submit">Save settings</button><p class="msg" id="p-msg" role="status"></p>
        </form>
        <div>
          ${ctx.LIVE && !founderLogin ? `<form class="panel glass pform" id="pw"><h2>Change password</h2>
            <div class="row one"><div><label for="pw1">New password (at least 10 characters)</label><input id="pw1" type="password" required minlength="10" autocomplete="new-password"></div></div>
            <div class="row one"><div><label for="pw2">Type it again</label><input id="pw2" type="password" required minlength="10" autocomplete="new-password"></div></div>
            <button class="btn btn-glass" type="submit">Change password</button><p class="msg" id="pw-msg" role="status"></p></form>` : ''}
          ${founderLogin ? '<div class="panel glass"><h2>Password</h2><p style="margin:0 0 12px">Founders change their password in the Founders\' console.</p><a class="btn btn-glass small" href="../council/">Open the console</a></div>' : ''}
          <div class="panel glass"><h2>Notifications on this device</h2><div id="push-panel"></div></div>
          <div class="panel glass"><h2>Your data</h2><p style="margin:0">ROAR keeps your details private and never sells or shares them. Read the <a href="../privacy.html">privacy note</a>, or write to us through <a href="../contact.html">Contact</a> to have your account deleted.</p></div>
        </div>
      </div>`;
    if (window.ROAR_PUSH) window.ROAR_PUSH.panel(ctx, $('#push-panel'));
    $('#p-jobs').addEventListener('change', e => { $('#p-jobopts').hidden = !e.target.checked; });
    $('#prefs').addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('#p-msg');
      try {
        await D.savePrefs({ email_digest: $('#p-digest').checked, email_mentorship: $('#p-mentor').checked, email_events: $('#p-events').checked, email_jobs: $('#p-jobs').checked,
          job_kinds: [...root().querySelectorAll('[name="p-kind"]:checked')].map(x => x.value), job_keywords: $('#p-kw').value.trim() || null });
        m.textContent = 'Saved.'; m.className = 'msg ok';
      } catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
    const pw = $('#pw');
    if (pw) pw.addEventListener('submit', async e => {
      e.preventDefault();
      const m = $('#pw-msg'), a = $('#pw1').value, b = $('#pw2').value;
      if (a.length < 10) { m.textContent = 'Use at least 10 characters.'; m.className = 'msg err'; return; }
      if (a !== b) { m.textContent = 'The two passwords do not match.'; m.className = 'msg err'; return; }
      try { await D.setPassword(a); m.textContent = 'Password changed.'; m.className = 'msg ok'; pw.reset(); } catch (err) { m.textContent = err.message; m.className = 'msg err'; }
    });
  }

  window.ROAR_HUB = { view };
})();
