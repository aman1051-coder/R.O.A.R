// My ROAR, schema PART 27. Pages under the existing tabs:
//   Learning:  #learning/cases, #learning/case/<id>, #learning/events
//   Careers:   #careers/conferences, #careers/research, #careers/publications
//   Welfare:   #welfare/checkin, #welfare/listeners
//   Home:      #home/year (year in review)
// Also: the terms check (members accept the current terms once), and the welcome tour on first sign-in.
// Live mode uses Supabase; demo mode keeps everything in this browser, in the shared demo store.
(() => {
  'use strict';
  const TERMS_VERSION = '2026-12';
  const R = window.ROAR_RULES;
  let ctx, uid, D, member = null;
  const esc = v => ctx.esc(v);
  const $ = s => ctx.root.querySelector(s);
  const $$ = s => [...ctx.root.querySelectorAll(s)];
  const today = () => R.todayIST();
  const fmt = d => ctx.fmt(d);
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const head = (eyebrow, title, lead) => `<div class="dash-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div></div>${lead ? `<p class="lead" style="margin-top:-8px">${lead}</p>` : ''}`;
  const tag = (t, cls) => `<span class="tag${cls ? ' ' + cls : ''}">${esc(t)}</span>`;
  const myName = () => (member && member.full_name) || (ctx.sess && ctx.sess.name) || '';
  const daysTo = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  const SIDE = ['learning', 'careers', 'welfare', 'community'];   // areas with their own list of pages
  function page(tab, cur, html) { ctx.root.innerHTML = SIDE.includes(tab) ? window.ROAR_EXTRAS.frame(tab, cur, html) : html; window.scrollTo({ top: 0 }); }
  const STAGES = ['PG year 1', 'PG year 2', 'PG year 3', 'Senior resident', 'Fellow', 'Consultant'];
  const LOOKING = ['Co-authors', 'Partner centres', 'Statistician', 'Senior guide', 'Writing help', 'Data collection'];
  const DESIGNS = ['Retrospective study', 'Prospective study', 'Clinical trial', 'Survey', 'Systematic review or meta-analysis', 'Physics or dosimetry', 'Other'];
  const PUB_KINDS = ['Journal article', 'Abstract', 'Poster', 'Oral presentation', 'Book chapter', 'Thesis', 'Other'];

  // ---------------------------------------------------------------- data layers
  function live(sb) {
    const get = async q => { const { data, error } = await q; if (error) throw error; return data || []; };
    const one = async q => { const { data, error } = await q; if (error) throw error; return data; };
    const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw error; return data; };
    return {
      termsAccepted: async v => (await get(sb.from('terms_acceptances').select('version').eq('user_id', uid).eq('version', v))).length > 0,
      acceptTerms: v => one(sb.from('terms_acceptances').upsert({ user_id: uid, version: v })),
      cases: () => rpc('case_list'),
      vote: (id, choice, reason) => rpc('case_vote', { p_case: id, p_choice: choice, p_reason: reason }),
      events: () => get(sb.from('events').select('*').eq('published', true).gte('starts_on', new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).order('starts_on')),
      myRsvps: () => get(sb.from('event_rsvps').select('*').eq('user_id', uid)),
      rsvp: (event_id, status) => one(sb.from('event_rsvps').upsert({ event_id, user_id: uid, name: myName() || 'ROAR member', status }, { onConflict: 'event_id,user_id' })),
      rsvpCounts: () => rpc('rsvp_counts'),
      joinSession: id => rpc('join_session', { p_event: id }),
      conferences: () => get(sb.from('conferences').select('*').order('starts_on', { nullsFirst: false })),
      follows: async () => new Set((await get(sb.from('conference_follows').select('conference_id').eq('user_id', uid))).map(r => r.conference_id)),
      follow: (id, on) => on ? one(sb.from('conference_follows').insert({ conference_id: id })) : one(sb.from('conference_follows').delete().eq('conference_id', id).eq('user_id', uid)),
      ideas: () => get(sb.from('research_ideas').select('*').order('created_at', { ascending: false })),
      addIdea: r => one(sb.from('research_ideas').insert(r)),
      saveIdea: (id, p) => one(sb.from('research_ideas').update(p).eq('id', id)),
      delIdea: id => one(sb.from('research_ideas').delete().eq('id', id)),
      interest: () => get(sb.from('research_idea_interest').select('*')),
      addInterest: r => one(sb.from('research_idea_interest').insert(r)),
      delInterest: id => one(sb.from('research_idea_interest').delete().eq('idea_id', id).eq('user_id', uid)),
      profiles: async ids => ids.length ? get(sb.from('profiles').select('id, username, display_name').in('id', ids)) : [],
      pubs: () => get(sb.from('publications').select('*').eq('user_id', uid).order('year', { ascending: false })),
      addPub: r => one(sb.from('publications').insert(r)),
      savePub: (id, p) => one(sb.from('publications').update(p).eq('id', id)),
      delPub: id => one(sb.from('publications').delete().eq('id', id)),
      wellDone: async m => (await get(sb.from('wellbeing_done').select('month').eq('user_id', uid).eq('month', m))).length > 0,
      wellSubmit: (c, w, s, sup) => rpc('submit_wellbeing', { p_coping: c, p_workload: w, p_stage: s, p_support: sup }),
      listeners: () => get(sb.from('peer_listeners').select('*').order('created_at')),
      myListener: () => one(sb.from('peer_listeners').select('*').eq('user_id', uid).maybeSingle()),
      saveListener: r => one(sb.from('peer_listeners').upsert({ user_id: uid, ...r })),
      delListener: () => one(sb.from('peer_listeners').delete().eq('user_id', uid)),
      myProfile: () => one(sb.from('profiles').select('id, username, display_name').eq('id', uid).maybeSingle()),
      year: y => rpc('my_year', { p_year: y }),
    };
  }

  function demo() {
    const S = () => {
      const s = ctx.Demo.s;
      ['terms_acceptances', 'cases', 'case_votes', 'event_rsvps', 'conferences', 'conference_follows', 'research_ideas', 'research_idea_interest', 'publications', 'wellbeing_done', 'wellbeing_responses', 'peer_listeners'].forEach(k => { s[k] = s[k] || []; });
      s.events = s.events || [];
      return s;
    };
    const save = () => ctx.Demo.save();
    const id = () => ctx.uid();
    const now = () => new Date().toISOString();
    seed(S(), id); save();
    const profiles = () => ((ctx.Demo.s.community || {}).profiles || []);
    return {
      termsAccepted: async v => S().terms_acceptances.some(t => t.user_id === uid && t.version === v),
      acceptTerms: async v => { S().terms_acceptances.push({ user_id: uid, version: v, accepted_at: now() }); save(); },
      cases: async () => S().cases.filter(c => c.published && Date.parse(c.opens_at) <= Date.now()).sort((a, b) => b.opens_at.localeCompare(a.opens_at)).map(c => {
        const mine = S().case_votes.find(v => v.case_id === c.id && v.user_id === uid);
        const closed = Date.now() >= Date.parse(c.closes_at), show = closed || !!mine;
        return { ...c, open: !closed, my_choice: mine ? mine.choice : null, expert_name: show ? c.expert_name : null, expert_view: closed ? c.expert_view : null, refs: closed ? c.refs : null,
          votes: show ? c.options.map((_, i) => S().case_votes.filter(v => v.case_id === c.id && v.choice === i).length + ((c.demo_votes || [])[i] || 0)) : null };
      }),
      vote: async (cid, choice, reason) => {
        const c = S().cases.find(x => x.id === cid);
        if (Date.now() >= Date.parse(c.closes_at)) throw new Error('Voting on this case has closed.');
        S().case_votes = S().case_votes.filter(v => !(v.case_id === cid && v.user_id === uid));
        S().case_votes.push({ case_id: cid, user_id: uid, choice, reason, created_at: now() }); save();
      },
      events: async () => S().events.filter(e => e.published && (e.ends_on || e.starts_on) >= new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10)).sort((a, b) => a.starts_on.localeCompare(b.starts_on)),
      myRsvps: async () => S().event_rsvps.filter(r => r.user_id === uid),
      rsvp: async (event_id, status) => {
        const r = S().event_rsvps.find(x => x.event_id === event_id && x.user_id === uid);
        if (r) r.status = status; else S().event_rsvps.push({ event_id, user_id: uid, name: myName() || 'ROAR member', status, token: crypto.randomUUID(), checked_in_at: null, created_at: now() });
        save();
      },
      joinSession: async id => {   // the same rules as join_session() in the database
        const e = S().events.find(x => x.id === id), m = (S().event_meetings || []).find(x => x.event_id === id);
        if (!e || !m) throw new Error('The joining link has not been added yet.');
        if (!ctx.isFounder && Date.now() < Date.parse(e.starts_at) - 9e5) throw new Error('The session opens 15 minutes before it starts.');
        S().event_joins = S().event_joins || [];
        if (!S().event_joins.some(j => j.event_id === id && j.user_id === uid)) { S().event_joins.push({ event_id: id, user_id: uid, name: myName(), joined_at: now() }); save(); }
        return { url: m.join_url, passcode: m.passcode, platform: e.platform };
      },
      rsvpCounts: async () => { const o = {}; S().event_rsvps.filter(r => r.status === 'going').forEach(r => { o[r.event_id] = (o[r.event_id] || 0) + 1; }); return o; },
      conferences: async () => S().conferences.filter(c => c.published),
      follows: async () => new Set(S().conference_follows.filter(f => f.user_id === uid).map(f => f.conference_id)),
      follow: async (cid, on) => { S().conference_follows = S().conference_follows.filter(f => !(f.user_id === uid && f.conference_id === cid)); if (on) S().conference_follows.push({ user_id: uid, conference_id: cid }); save(); },
      ideas: async () => S().research_ideas.filter(i => !i.hidden || i.author_id === uid).sort((a, b) => b.created_at.localeCompare(a.created_at)),
      addIdea: async r => { S().research_ideas.push({ id: id(), author_id: uid, status: 'open', hidden: false, created_at: now(), ...r }); save(); },
      saveIdea: async (iid, p) => { Object.assign(S().research_ideas.find(i => i.id === iid), p); save(); },
      delIdea: async iid => { S().research_ideas = S().research_ideas.filter(i => i.id !== iid); save(); },
      interest: async () => S().research_idea_interest.filter(x => x.user_id === uid || (S().research_ideas.find(i => i.id === x.idea_id) || {}).author_id === uid),
      addInterest: async r => { S().research_idea_interest.push({ user_id: uid, created_at: now(), ...r }); save(); },
      delInterest: async iid => { S().research_idea_interest = S().research_idea_interest.filter(x => !(x.idea_id === iid && x.user_id === uid)); save(); },
      profiles: async ids => profiles().filter(p => ids.includes(p.id)),
      pubs: async () => S().publications.filter(p => p.user_id === uid).sort((a, b) => b.year - a.year),
      addPub: async r => { S().publications.push({ id: id(), user_id: uid, created_at: now(), ...r }); save(); },
      savePub: async (pid, p) => { Object.assign(S().publications.find(x => x.id === pid), p); save(); },
      delPub: async pid => { S().publications = S().publications.filter(x => x.id !== pid); save(); },
      wellDone: async m => S().wellbeing_done.some(w => w.user_id === uid && w.month === m),
      wellSubmit: async (c, w, s, sup) => {
        const m = today().slice(0, 7);
        if (S().wellbeing_done.some(x => x.user_id === uid && x.month === m)) throw new Error('You have already checked in this month. Thank you.');
        S().wellbeing_done.push({ user_id: uid, month: m }); S().wellbeing_responses.push({ id: id(), month: m, stage: s, coping: c, workload: w, support: sup }); save();
      },
      listeners: async () => S().peer_listeners.filter(l => l.status === 'approved' || l.user_id === uid),
      myListener: async () => S().peer_listeners.find(l => l.user_id === uid) || null,
      saveListener: async r => { const l = S().peer_listeners.find(x => x.user_id === uid); if (l) Object.assign(l, r, { status: r.status === 'paused' ? 'paused' : l.status === 'paused' && r.status !== 'paused' ? 'approved' : l.status }); else S().peer_listeners.push({ user_id: uid, ...r, status: 'pending', created_at: now() }); save(); },
      delListener: async () => { S().peer_listeners = S().peer_listeners.filter(l => l.user_id !== uid); save(); },
      myProfile: async () => profiles().find(p => p.id === uid || p.email === uid) || null,
      year: async y => {
        const s = ctx.Demo.s, mine = a => (a || []).filter(x => x.user_id === uid);
        const yr = d => String(d || '').slice(0, 4) === String(y);
        const act = mine(s.academy_activity).filter(a => yr(a.day));
        return { year: y, notes_read: Object.keys((JSON.parse(localStorage.getItem('roar-academy-progress') || '{}').s) || {}).length, answers: act.reduce((n, a) => n + (a.answers || 0), 0) || 42,
          study_days: act.length || 9, flashcards: Object.keys(JSON.parse(localStorage.getItem('roar-cards-' + uid) || '{}')).length, cme_hours: mine(s.cme_entries).filter(c => yr(c.activity_date)).reduce((n, c) => n + (+c.hours || 0), 0),
          sessions: mine(s.attendance).length, posts: 3, answers_given: 5, likes_received: 12, accepted: 1, cases: S().case_votes.filter(v => v.user_id === uid).length, publications: S().publications.filter(p => p.user_id === uid && p.year === y).length };
      },
    };
  }

  function seed(s, id) {
    if (s.more_seeded) return;
    s.more_seeded = true;
    const d = n => new Date(Date.now() + n * 864e5).toISOString();
    s.cases.push(
      { id: id(), title: 'Locally advanced cervix cancer with hydronephrosis', site: 'Gynaecology', published: true, opens_at: d(-2), closes_at: d(5),
        presentation: 'A 46-year-old woman presents with 3 months of post-coital bleeding. Examination under anaesthesia: a 5 cm exophytic growth of the cervix, both parametria involved up to the pelvic side wall on the right. MRI: right hydronephrosis, no enlarged para-aortic nodes. Biopsy: squamous cell carcinoma. Creatinine 1.1 mg/dL after a right nephrostomy.',
        question: 'What is the most appropriate treatment?', options: ['Concurrent chemoradiation with cisplatin, then image-guided brachytherapy', 'Neoadjuvant chemotherapy, then radical hysterectomy', 'Radiotherapy alone (external beam and brachytherapy)', 'Palliative radiotherapy only'],
        expert_name: 'Demo expert, gynaecological oncology', expert_view: 'FIGO IIIB (hydronephrosis). Standard care is weekly cisplatin with external beam radiotherapy, followed by image-guided brachytherapy, aiming for an overall treatment time under 8 weeks.', refs: 'EMBRACE II protocol. FIGO 2018 staging.', demo_votes: [14, 3, 2, 0] },
      { id: id(), title: 'Oligometastatic prostate cancer on PSMA PET', site: 'Genitourinary', published: true, opens_at: d(-16), closes_at: d(-9),
        presentation: 'A 68-year-old man had a radical prostatectomy 4 years ago. PSA has risen to 0.9 ng/mL. PSMA PET shows two avid pelvic lymph nodes and one rib lesion; no other disease. ECOG 0.',
        question: 'Which approach would you recommend?', options: ['SBRT to all three sites with or without short-course ADT', 'Long-term ADT alone', 'Observation with PSA monitoring', 'Docetaxel chemotherapy'],
        expert_name: 'Demo expert, uro-oncology', expert_view: 'Metastasis-directed therapy to all PET-avid sites is reasonable in selected oligorecurrent disease, ideally in a trial or with careful discussion; short-course ADT may be added. Long-term ADT alone remains an option.', refs: 'STOMP, ORIOLE trials.', demo_votes: [21, 6, 2, 1] });
    if (!s.conferences.length) s.conferences.push(
      { id: id(), slug: 'estro-2027', name: 'ESTRO 2027', organiser: 'European SocieTy for Radiotherapy and Oncology', area: 'Radiation oncology', city: 'Milan', country: 'Italy', starts_on: '2027-05-21', ends_on: '2027-05-25', abstract_deadline: '2026-11-11', late_deadline: '2027-03-31', url: 'https://www.estro.org/Congresses/ESTRO-2027-(1)', notes: 'Late-breaking abstracts open on 17 March 2027 and must be new since the regular deadline.', checked_on: '2026-12-18', published: true },
      { id: id(), slug: 'astro-2027', name: 'ASTRO 69th Annual Meeting', organiser: 'American Society for Radiation Oncology', area: 'Radiation oncology', city: 'Chicago', country: 'USA', starts_on: '2027-09-18', ends_on: '2027-09-22', abstract_deadline: '2027-03-01', url: 'https://www.astro.org/', notes: 'No separate late-breaking deadline.', checked_on: '2026-12-18', published: true },
      { id: id(), slug: 'asco-2027', name: 'ASCO Annual Meeting 2027', organiser: 'American Society of Clinical Oncology', area: 'Oncology', city: 'Chicago', country: 'USA', starts_on: '2027-06-04', ends_on: '2027-06-08', url: 'https://conferences.asco.org/am/dates-know', notes: 'Abstract deadline not yet confirmed by ASCO.', checked_on: '2026-12-18', published: true },
      { id: id(), slug: 'abs-2027', name: 'American Brachytherapy Society Annual Conference 2027', organiser: 'American Brachytherapy Society', area: 'Brachytherapy', city: 'Tampa', country: 'USA', starts_on: '2027-06-23', ends_on: '2027-06-26', url: 'https://www.americanbrachytherapy.org/', checked_on: '2026-12-18', published: true },
      { id: id(), slug: 'aroicon-2027', name: 'AROICON 2027', organiser: 'Association of Radiation Oncologists of India', area: 'Radiation oncology', country: 'India', notes: 'Dates and venue not yet announced.', checked_on: '2026-12-18', published: true });
    s.research_ideas.push({ id: id(), author_id: 'demo-other', author_name: 'Dr Meera Nair (demo)', title: 'Toxicity of hypofractionated breast radiotherapy across Indian centres', summary: 'A retrospective audit of acute and late skin toxicity with 26 Gy in 5 fractions versus 40 Gy in 15 fractions, pooling data from 5 to 8 centres. Ethics approval at the lead centre is in progress.', area: 'Breast', design: 'Retrospective study', looking_for: ['Partner centres', 'Statistician'], status: 'open', hidden: false, created_at: d(-4) });
    s.peer_listeners.push({ user_id: 'demo-listener', display_name: 'Dr Kavya Rao (demo)', about: 'Senior resident. I had a difficult first year away from home and I am happy to listen, in confidence, without judging.', languages: ['English', 'Hindi', 'Kannada'], availability: 'Weekday evenings after 8 pm', status: 'approved', username: 'kavya.rao', created_at: d(-30) });
    if (!s.events.some(e => e.roar_event && e.starts_on >= today())) s.events.push({ id: id(), title: 'Contour Club: head and neck nodal levels', kind: 'Contouring session', starts_on: d(9).slice(0, 10), format: 'Online', organiser: 'ROAR', roar_event: true, published: true, cme_hours: 1.5, description: 'Monthly contouring session with expert feedback.' });
  }

  function gate(what) {
    return `<div class="panel glass members-gate"><h2>${what} is for ROAR members</h2><p>Approved members of ROAR can use this.</p><p style="margin:0"><a class="btn btn-primary small" href="#membership">See my membership</a></p></div>`;
  }
  const canLearn = () => ctx.isFounder || (member && member.status === 'approved');

  // ================================================================= Learning: case of the week
  async function cases(arg) {
    if (!canLearn()) return page('learning', 'cases', head('Learning', 'Case of the week') + gate('Case of the week'));
    const list = await D.cases();
    if (arg) { const c = list.find(x => x.id === arg); if (c) return caseView(c); }
    const cur = list.filter(c => c.open), past = list.filter(c => !c.open);
    const card = c => `<a class="panel glass x-card" href="#learning/case/${esc(c.id)}"><div class="x-meta">${c.site ? tag(c.site) : ''}${c.open ? tag(c.my_choice != null ? 'You voted' : 'Voting open', 'tag-roar') : tag('Expert view out')}</div>
      <h3>${esc(c.title)}</h3><p class="muted x-small">${c.open ? 'Voting closes ' + fmt(c.closes_at) : 'Closed ' + fmt(c.closes_at)}</p></a>`;
    page('learning', 'cases', head('Learning', 'Case of the week', 'An anonymised case and one question. Vote, give your reason if you like, and see how other members voted. The expert view appears when voting closes.') +
      (cur.length ? `<h2 class="x-h2">This week</h2><div class="x-grid">${cur.map(card).join('')}</div>` : '<div class="panel glass"><p style="margin:0">No case is open right now. The next one is coming soon.</p></div>') +
      (past.length ? `<h2 class="x-h2">Earlier cases</h2><div class="x-grid">${past.map(card).join('')}</div>` : ''));
  }
  function caseView(c) {
    const total = (c.votes || []).reduce((a, b) => a + b, 0);
    const bars = c.votes ? `<div class="mo-bars">${c.options.map((o, i) => { const p = total ? Math.round(100 * c.votes[i] / total) : 0; return `<div class="mo-bar${i === c.my_choice ? ' mine' : ''}"><div class="mo-bar-l"><span>${esc(o)}${i === c.my_choice ? ' <b>(your answer)</b>' : ''}</span><b>${p}%</b></div><div class="mo-bar-t"><i style="width:${p}%"></i></div></div>`; }).join('')}<p class="muted x-small">${total} ${total === 1 ? 'vote' : 'votes'}</p></div>` : '';
    page('learning', 'cases', `<p class="ac-crumb"><a href="#learning/cases">Case of the week</a></p>` + head(c.site || 'Case', esc(c.title)) +
      `<div class="x-two"><div><div class="panel glass"><h2>The case</h2><p class="x-pre">${esc(c.presentation)}</p><p class="muted x-small">Shared for teaching. Details have been changed so the patient cannot be identified.</p></div>
        <div class="panel glass"><h2>${esc(c.question)}</h2>
          ${c.open ? `<form id="cv-form" class="pform">${c.options.map((o, i) => `<label class="check mo-opt"><input type="radio" name="cv" value="${i}"${i === c.my_choice ? ' checked' : ''} required> ${esc(o)}</label>`).join('')}
            <div class="row one"><div><label for="cv-why">Your reasoning (optional, not shown to others)</label><textarea id="cv-why" maxlength="1000" rows="3"></textarea></div></div>
            <button class="btn btn-primary">${c.my_choice != null ? 'Change my vote' : 'Vote'}</button></form>` : ''}
          ${bars || (c.open ? '<p class="muted x-small">Vote to see how others answered.</p>' : '')}</div></div>
      <div>${c.expert_view ? `<div class="panel glass"><h2>Expert view</h2>${c.expert_name ? `<p class="muted">${esc(c.expert_name)}</p>` : ''}<p class="x-pre">${window.ROAR_RICH.html(c.expert_view)}</p>${c.refs ? `<h3>Further reading</h3><p class="x-pre x-small">${window.ROAR_RICH.html(c.refs)}</p>` : ''}</div>`
        : `<div class="panel glass"><h2>Expert view</h2><p class="muted" style="margin:0">Shown when voting closes on ${fmt(c.closes_at)}.${c.expert_name ? ' From ' + esc(c.expert_name) + '.' : ''}</p></div>`}
        <div class="panel glass"><h2>Discuss it</h2><p style="margin:0 0 10px">Talk it through with other members in Community, without patient details.</p><a class="btn btn-glass small" href="#community">Open Community</a></div></div></div>`);
    const f = $('#cv-form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const ch = f.querySelector('input[name="cv"]:checked'); if (!ch) return;
      try { await D.vote(c.id, +ch.value, $('#cv-why').value.trim()); ctx.toast('Vote saved'); const l = await D.cases(); caseView(l.find(x => x.id === c.id)); } catch (err) { ctx.fail(err); }
    });
  }

  // ================================================================= Learning: events, RSVPs and tickets
  async function events() {
    if (!canLearn()) return page('learning', 'events', head('Learning', 'Events') + gate('Event registration'));
    const [evs, mine, counts] = await Promise.all([D.events(), D.myRsvps(), D.rsvpCounts().catch(() => ({}))]);
    const t = today(), RT = window.ROAR_RICH;
    const up = evs.filter(e => (e.ends_on || e.starts_on) >= t && !(e.platform && e.ends_at && Date.parse(e.ends_at) + 18e5 < Date.now()))
      .sort((a, b) => (a.starts_at || a.starts_on).localeCompare(b.starts_at || b.starts_on));
    // Live sessions: the button works from 15 minutes before the start to 30 minutes after the end
    const live = e => e.platform && e.starts_at ? (Date.now() >= Date.parse(e.starts_at) - 9e5 ? 'open' : 'soon') : '';
    const by = Object.fromEntries(mine.map(r => [r.event_id, r]));
    const rows = up.map(e => {
      const r = by[e.id], st = r && r.status;
      return `<div class="panel glass x-card"><div class="x-meta">${tag(e.kind || 'Event')}${e.roar_event ? tag('ROAR', 'tag-roar') : ''}${e.cme_hours ? tag(e.cme_hours + ' CME h') : ''}${counts[e.id] ? tag(counts[e.id] + ' going') : ''}${live(e) === 'open' ? tag('Open now', 'tag-ok') : ''}</div>
        <h3>${esc(e.title)}</h3><p class="muted x-small">${fmt(e.starts_on)}${e.ends_on && e.ends_on !== e.starts_on ? ' to ' + fmt(e.ends_on) : ''}${RT.hours(e) ? ', ' + RT.hours(e) : ''} · ${esc([e.format, e.platform !== 'Other' && e.platform, e.city].filter(Boolean).join(' · '))}</p>
        ${e.description ? `<p class="x-small x-pre">${RT.html(e.description)}</p>` : ''}
        ${live(e) === 'soon' ? '<p class="x-small"><b>Online session.</b> The Join button opens here 15 minutes before the start.</p>' : ''}
        <div class="hub-dacts" style="justify-content:flex-start">
          ${live(e) === 'open' || (live(e) && ctx.isFounder) ? `<button class="btn btn-primary small" type="button" data-join="${esc(e.id)}">${live(e) === 'open' ? 'Join the session' : 'Test the link'}</button>` : ''}
          <button class="btn ${st === 'going' ? 'btn-primary' : 'btn-glass'} small" type="button" data-rsvp="${esc(e.id)}" data-st="going">${st === 'going' ? 'Going ✓' : 'I\'m going'}</button>
          <button class="btn ${st === 'maybe' ? 'btn-primary' : 'btn-glass'} small" type="button" data-rsvp="${esc(e.id)}" data-st="maybe">Maybe</button>
          ${st && st !== 'cancelled' ? `<button class="btn btn-glass small" type="button" data-rsvp="${esc(e.id)}" data-st="cancelled">Can't come</button>` : ''}
          ${st === 'going' && r.token && e.format !== 'Online' ? `<button class="btn btn-glass small" type="button" data-ticket="${esc(e.id)}">My ticket</button>` : ''}
          ${e.url ? `<a class="btn btn-glass small" href="${safeUrl(e.url)}" target="_blank" rel="noopener">Details</a>` : ''}${e.format !== 'Online' && e.starts_on >= t ? `<a class="btn btn-glass small" href="#community/meet/e-${esc(e.id)}">Meet others there</a>` : ''}</div>
        ${r && r.checked_in_at ? '<p class="x-small" style="margin:8px 0 0"><b>Checked in.</b> Your certificate is in My ROAR → Learn → Sessions and CME.</p>' : ''}</div>`;
    });
    page('learning', 'events', head('Learning', 'Events', 'Tell us you are coming. For sessions in person you get a ticket with a QR code: a founder scans it at the door, which issues your attendance certificate and CME hours. Online sessions are joined from this page, and the check-in code shown at the end gives you the same certificate.') +
      (rows.length ? `<div class="x-grid">${rows.join('')}</div>` : '<div class="panel glass"><p style="margin:0">No upcoming events yet.</p></div>'));
    $$('[data-rsvp]').forEach(b => b.addEventListener('click', async () => { try { await D.rsvp(b.dataset.rsvp, b.dataset.st); ctx.toast(b.dataset.st === 'cancelled' ? 'Thanks for letting us know' : 'Saved'); events(); } catch (err) { ctx.fail(err); } }));
    $$('[data-join]').forEach(b => b.addEventListener('click', async () => { b.disabled = true; try { joinDialog(evs.find(e => e.id === b.dataset.join), await D.joinSession(b.dataset.join)); } catch (err) { ctx.fail(err); } b.disabled = false; }));
    // Show the Join button when its time comes, if this page is still open
    const next = Math.min(...up.filter(e => live(e) === 'soon').map(e => Date.parse(e.starts_at) - 9e5 - Date.now()));
    clearTimeout(events.timer);
    if (next < 12 * 36e5) events.timer = setTimeout(() => { if (location.hash === '#learning/events' && !document.querySelector('dialog[open]')) events(); }, next + 1000);
    $$('[data-ticket]').forEach(b => b.addEventListener('click', () => ticket(evs.find(e => e.id === b.dataset.ticket), by[b.dataset.ticket])));
  }
  // Zoom and Google Meet open in their own app or tab (neither can be shown inside a page); YouTube Live plays here
  function joinDialog(e, m) {
    const player = window.ROAR_RICH.player(m.url, e.title), name = m.platform && m.platform !== 'Other' ? m.platform : 'the session';
    const d = document.createElement('dialog');
    d.className = 'tk-dialog' + (player ? ' tk-wide' : '');
    d.innerHTML = `<div class="tk"><p class="eyebrow" style="margin:0">Live session</p><h2>${esc(e.title)}</h2><p class="muted">${fmt(e.starts_on)}, ${esc(window.ROAR_RICH.hours(e))}</p>
      ${player || `<p><a class="btn btn-primary" href="${safeUrl(m.url)}" target="_blank" rel="noopener">Open ${esc(name)}</a></p>${m.passcode ? `<p>Passcode: <b class="tk-code">${esc(m.passcode)}</b></p>` : ''}<p class="x-small muted">Join with the name you want the host to recognise.</p>`}
      ${e.cme_hours ? `<p class="x-small muted">A check-in code is shown at the end. Enter it in <a href="#learning" data-close>Learning</a> for your certificate and ${esc(e.cme_hours)} CME hours.</p>` : ''}
      <p class="x-small muted">This link is for ROAR members. Please don't share it.</p>
      <button class="btn btn-glass small" type="button" data-close>Close</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('[data-close]')) d.close(); });
    d.showModal();
  }
  async function ticket(e, r) {
    const url = new URL('../council/#/checkin/' + r.token, location.href).href;
    let svg = '';
    try { svg = ctx.qrSvg(await ctx.qrMatrix(url)); } catch (err) { svg = '<p class="muted">The QR code could not be drawn. Give the founder your name instead.</p>'; }
    const d = document.createElement('dialog');
    d.className = 'tk-dialog';
    d.innerHTML = `<div class="tk"><p class="eyebrow" style="margin:0">ROAR ticket</p><h2>${esc(e.title)}</h2><p class="muted">${fmt(e.starts_on)} · ${esc(r.name)}</p><div class="tk-qr">${svg}</div>
      <p class="x-small muted">Show this at the door. Turn your screen brightness up if it doesn't scan.</p><button class="btn btn-glass small" type="button" data-close>Close</button></div>`;
    document.body.appendChild(d);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', ev => { if (ev.target === d || ev.target.closest('[data-close]')) d.close(); });
    d.showModal();
  }

  // ================================================================= Careers: conferences
  async function conferences() {
    if (!canLearn()) return page('careers', 'conferences', head('Careers', 'Conference deadlines') + gate('The conference tracker'));
    const [list, fol] = await Promise.all([D.conferences(), D.follows()]);
    const t = today();
    const dl = (label, d) => d ? `<li><span>${label}</span><b>${fmt(d)}</b>${d >= t ? ` <span class="muted">(${daysTo(d) === 0 ? 'today' : daysTo(d) === 1 ? 'tomorrow' : 'in ' + daysTo(d) + ' days'})</span>` : ' <span class="muted">(passed)</span>'}</li>` : '';
    const next = c => [c.abstract_deadline, c.late_deadline, c.grant_deadline].filter(d => d && d >= t).sort()[0] || null;
    const sorted = [...list].sort((a, b) => (next(a) || a.starts_on || '9999').localeCompare(next(b) || b.starts_on || '9999'));
    const soon = sorted.filter(c => next(c) && daysTo(next(c)) <= 60);
    page('careers', 'conferences', head('Careers', 'Conference deadlines', 'Abstract, late-breaking and travel-grant deadlines for the main radiation oncology meetings. Follow a conference to get a reminder 30, 7 and 1 day before each deadline, by notification and by email.') +
      (soon.length ? `<div class="panel glass"><h2>Coming up in the next 60 days</h2><ul class="x-list">${soon.map(c => `<li><b>${esc(c.name)}</b>: ${next(c) === c.abstract_deadline ? 'abstracts' : next(c) === c.late_deadline ? 'late-breaking abstracts' : 'travel grants'} by ${fmt(next(c))} <span class="muted">(${daysTo(next(c))} days)</span></li>`).join('')}</ul></div>` : '') +
      `<div class="x-grid">${sorted.map(c => `<div class="panel glass x-card"><div class="x-meta">${tag(c.area)}${fol.has(c.id) ? tag('Following', 'tag-roar') : ''}</div>
        <h3>${esc(c.name)}</h3><p class="muted x-small">${c.starts_on ? fmt(c.starts_on) + (c.ends_on && c.ends_on !== c.starts_on ? ' to ' + fmt(c.ends_on) : '') : 'Dates to be announced'}${c.city || c.country ? ' · ' + esc([c.city, c.country].filter(Boolean).join(', ')) : ''}</p>
        <ul class="cf-dl">${dl('Abstracts', c.abstract_deadline)}${dl('Late-breaking', c.late_deadline)}${dl('Travel grants', c.grant_deadline)}</ul>
        ${c.grant_note ? `<p class="x-small">${esc(c.grant_note)}</p>` : ''}${c.notes ? `<p class="x-small muted">${esc(c.notes)}</p>` : ''}
        <div class="hub-dacts" style="justify-content:flex-start"><button class="btn ${fol.has(c.id) ? 'btn-glass' : 'btn-primary'} small" type="button" data-follow="${esc(c.id)}">${fol.has(c.id) ? 'Unfollow' : 'Follow'}</button>
          ${c.url ? `<a class="btn btn-glass small" href="${safeUrl(c.url)}" target="_blank" rel="noopener">Official page</a>` : ''}${c.starts_on && c.starts_on >= t ? `<a class="btn btn-glass small" href="#community/meet/c-${esc(c.id)}">Who's going</a>` : ''}</div>
        ${c.checked_on ? `<p class="x-small muted" style="margin:8px 0 0">Checked ${fmt(c.checked_on)}. Always confirm on the official page.</p>` : ''}</div>`).join('')}</div>`);
    $$('[data-follow]').forEach(b => b.addEventListener('click', async () => { try { await D.follow(b.dataset.follow, !fol.has(b.dataset.follow)); ctx.toast(fol.has(b.dataset.follow) ? 'Unfollowed' : 'Following: you\'ll get reminders'); conferences(); } catch (err) { ctx.fail(err); } }));
  }

  // ================================================================= Careers: research partners
  async function research() {
    if (!canLearn()) return page('careers', 'research', head('Careers', 'Research partners') + gate('Research partners'));
    const [ideas, ints] = await Promise.all([D.ideas(), D.interest()]);
    const mine = ideas.filter(i => i.author_id === uid), others = ideas.filter(i => i.author_id !== uid && i.status === 'open' && !i.hidden);
    const myInts = new Set(ints.filter(x => x.user_id === uid).map(x => x.idea_id));
    const toMe = ints.filter(x => mine.some(i => i.id === x.idea_id));
    const profs = await D.profiles([...new Set(toMe.map(x => x.user_id))]).catch(() => []);
    const prof = id => profs.find(p => p.id === id);
    page('careers', 'research', head('Careers', 'Research partners', 'Post a study idea to find co-authors, partner centres, a statistician or a senior guide. Members who want to join send you a short note; you then talk in Community messages. Share no patient data here.') +
      `<div class="x-two"><div>
        <h2 class="x-h2">Ideas looking for partners</h2>
        ${others.length ? others.map(i => `<div class="panel glass"><div class="x-meta">${i.area ? tag(i.area) : ''}${i.design ? tag(i.design) : ''}${(i.looking_for || []).map(l => tag('Needs: ' + l, 'tag-roar')).join('')}</div>
          <h3>${esc(i.title)}</h3><p class="x-pre">${esc(i.summary)}</p><p class="muted x-small">${esc(i.author_name)} · ${fmt(i.created_at)}</p>
          ${myInts.has(i.id) ? `<p class="x-small"><b>You've offered to join.</b> <button class="linklike" type="button" data-unint="${esc(i.id)}">Withdraw</button></p>`
            : `<details class="x-join"><summary class="btn btn-glass small">I'd like to join</summary><form class="pform" data-int="${esc(i.id)}"><div class="row one"><div><label>What can you bring? (your role, centre, patients, skills)</label><textarea required minlength="10" maxlength="1000" rows="3"></textarea></div></div><button class="btn btn-primary small">Send</button></form></details>`}</div>`).join('')
          : '<div class="panel glass"><p style="margin:0">No open ideas yet. Be the first to post one.</p></div>'}
      </div><div>
        <form class="panel glass pform" id="ri-form"><h2>Post an idea</h2>
          <div class="row one"><div><label for="ri-title">Working title</label><input id="ri-title" required minlength="5" maxlength="200"></div></div>
          <div class="row one"><div><label for="ri-sum">What you want to study and why (30 to 3,000 characters)</label><textarea id="ri-sum" required minlength="30" maxlength="3000" rows="5"></textarea></div></div>
          <div class="row"><div><label for="ri-area">Area (e.g. Head and neck)</label><input id="ri-area" maxlength="80"></div><div><label for="ri-design">Design</label><select id="ri-design"><option value=""></option>${DESIGNS.map(x => `<option>${x}</option>`).join('')}</select></div></div>
          <label>Looking for</label><div class="hub-checks">${LOOKING.map(l => `<label><input type="checkbox" name="ri-look" value="${l}"> ${l}</label>`).join('')}</div>
          <button class="btn btn-primary" style="margin-top:12px">Post</button></form>
        ${mine.length ? `<div class="panel glass"><h2>My ideas</h2>${mine.map(i => {
          const xs = toMe.filter(x => x.idea_id === i.id);
          return `<div class="hub-row" style="display:block"><b>${esc(i.title)}</b> ${i.hidden ? tag('Hidden by the Founders\' Council') : tag(i.status === 'open' ? 'Open' : 'Closed')}
            ${xs.length ? `<ul class="x-list">${xs.map(x => { const p = prof(x.user_id); return `<li><b>${esc(x.name)}</b>: ${esc(x.message)} ${p ? `<a href="#community/u/${esc(p.username)}">Profile and message</a>` : '<span class="muted">(no Community profile yet)</span>'}</li>`; }).join('')}</ul>` : '<p class="muted x-small">No one has offered to join yet.</p>'}
            <p class="x-small"><button class="linklike" type="button" data-toggle="${esc(i.id)}">${i.status === 'open' ? 'Close it (found my team)' : 'Reopen'}</button> · <button class="linklike" type="button" data-del="${esc(i.id)}">Delete</button></p></div>`;
        }).join('')}</div>` : ''}
      </div></div>`);
    $('#ri-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await D.addIdea({ author_name: myName() || 'ROAR member', title: $('#ri-title').value.trim(), summary: $('#ri-sum').value.trim(), area: $('#ri-area').value.trim() || null, design: $('#ri-design').value || null, looking_for: $$('[name="ri-look"]:checked').map(x => x.value) });
        ctx.toast('Idea posted'); research();
      } catch (err) { ctx.fail(err); }
    });
    $$('form[data-int]').forEach(f => f.addEventListener('submit', async e => {
      e.preventDefault();
      try { await D.addInterest({ idea_id: f.dataset.int, name: myName() || 'ROAR member', message: f.querySelector('textarea').value.trim() }); ctx.toast('Sent. The author will see your note.'); research(); } catch (err) { ctx.fail(err); }
    }));
    $$('[data-unint]').forEach(b => b.addEventListener('click', async () => { try { await D.delInterest(b.dataset.unint); research(); } catch (err) { ctx.fail(err); } }));
    $$('[data-toggle]').forEach(b => b.addEventListener('click', async () => { const i = mine.find(x => x.id === b.dataset.toggle); try { await D.saveIdea(i.id, { status: i.status === 'open' ? 'closed' : 'open' }); research(); } catch (err) { ctx.fail(err); } }));
    $$('[data-del]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Delete this idea and the notes people sent?')) return; try { await D.delIdea(b.dataset.del); research(); } catch (err) { ctx.fail(err); } }));
  }

  // ================================================================= Careers: publications
  async function publications() {
    if (!canLearn()) return page('careers', 'publications', head('Careers', 'My publications') + gate('Publications'));
    const list = await D.pubs();
    const y = +today().slice(0, 4);
    page('careers', 'publications', head('Careers', 'My publications', 'Papers, abstracts, posters and talks. They appear on your Community profile for other members, and the CV builder can add them to your CV.') +
      `<div class="x-two"><div class="panel glass"><h2>${list.length} ${list.length === 1 ? 'entry' : 'entries'}</h2>${list.length ? list.map(p => `<div class="hub-row"><div><b>${esc(p.title)}</b><br><span class="when">${esc([p.kind, p.venue, p.year].filter(Boolean).join(' · '))}</span>${p.authors ? `<br><span class="x-small muted">${esc(p.authors)}</span>` : ''}${p.link ? ` <a class="x-small" href="${safeUrl(p.link)}" target="_blank" rel="noopener">Link</a>` : ''}</div><button class="linklike" type="button" data-delp="${esc(p.id)}">Delete</button></div>`).join('') : '<p class="muted">Nothing added yet.</p>'}</div>
      <form class="panel glass pform" id="pb-form"><h2>Add one</h2>
        <div class="row"><div><label for="pb-kind">Type</label><select id="pb-kind">${PUB_KINDS.map(k => `<option>${k}</option>`).join('')}</select></div><div><label for="pb-year">Year</label><input id="pb-year" type="number" min="1980" max="${y + 1}" value="${y}" required></div></div>
        <div class="row one"><div><label for="pb-title">Title</label><input id="pb-title" required minlength="5" maxlength="400"></div></div>
        <div class="row one"><div><label for="pb-authors">Authors (as published)</label><input id="pb-authors" maxlength="1000"></div></div>
        <div class="row one"><div><label for="pb-venue">Journal or meeting</label><input id="pb-venue" maxlength="300" placeholder="e.g. Indian Journal of Cancer; AROICON 2026"></div></div>
        <div class="row one"><div><label for="pb-link">Link or DOI address (https://)</label><input id="pb-link" type="url" maxlength="500" placeholder="https://doi.org/…"></div></div>
        <button class="btn btn-primary">Add</button></form></div>`);
    $('#pb-form').addEventListener('submit', async e => {
      e.preventDefault();
      const link = $('#pb-link').value.trim();
      if (link && !/^https?:\/\//i.test(link)) return ctx.toast('The link must start with https://', true);
      try { await D.addPub({ kind: $('#pb-kind').value, year: +$('#pb-year').value, title: $('#pb-title').value.trim(), authors: $('#pb-authors').value.trim() || null, venue: $('#pb-venue').value.trim() || null, link: link || null }); ctx.toast('Added'); publications(); } catch (err) { ctx.fail(err); }
    });
    $$('[data-delp]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Delete this entry?')) return; try { await D.delPub(b.dataset.delp); publications(); } catch (err) { ctx.fail(err); } }));
  }

  // ================================================================= Welfare: monthly check-in and peer listeners
  async function checkin() {
    if (!canLearn()) return page('welfare', 'checkin', head('Welfare', 'Monthly check-in') + gate('The check-in'));
    const m = today().slice(0, 7);
    const done = await D.wellDone(m);
    const scale = (name, labels) => `<div class="wb-scale" role="radiogroup">${labels.map((l, i) => `<label><input type="radio" name="${name}" value="${i + 1}" required><span><b>${i + 1}</b>${esc(l)}</span></label>`).join('')}</div>`;
    page('welfare', 'checkin', head('Welfare', 'Monthly check-in', 'Two questions, once a month. Anonymous: your answers are saved without your name or account, so nobody (founders included) can see what you said. The Founders\' Council sees only monthly totals, and only when 5 or more people answered.') +
      (done ? `<div class="panel glass"><h2>Thank you</h2><p>You have checked in for this month. The next check-in opens on the 1st.</p><p style="margin:0">If things are hard right now, you don't have to wait: talk to a <a href="#welfare/listeners">peer listener</a>, call Tele-MANAS on <a href="tel:14416">14416</a> (free, 24 hours), or <a href="#welfare">raise a concern</a> with ROAR.</p></div>`
        : `<form class="panel glass pform" id="wb-form" style="max-width:720px">
          <h2>How have you been coping this month?</h2>${scale('wb-c', ['Very badly', 'Badly', 'Getting by', 'Well', 'Very well'])}
          <h2 style="margin-top:18px">How has your workload been?</h2>${scale('wb-w', ['Very light', 'Manageable', 'Heavy', 'Too heavy', 'Unbearable'])}
          <div class="row" style="margin-top:14px"><div><label for="wb-s">Your stage (optional)</label><select id="wb-s"><option value="">Prefer not to say</option>${STAGES.map(s => `<option>${s}</option>`).join('')}</select></div></div>
          <label class="check"><input type="checkbox" id="wb-sup"> I would like some support (we will show you where to get it; nobody is told it was you)</label>
          <button class="btn btn-primary" style="margin-top:10px">Send</button></form>`));
    const f = $('#wb-form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      const c = f.querySelector('[name="wb-c"]:checked'), w = f.querySelector('[name="wb-w"]:checked');
      if (!c || !w) return ctx.toast('Please answer both questions.', true);
      const sup = $('#wb-sup').checked;
      try { await D.wellSubmit(+c.value, +w.value, $('#wb-s').value || null, sup); ctx.toast('Thank you'); if (sup || +c.value <= 2) location.hash = '#welfare/listeners'; else checkin(); } catch (err) { ctx.fail(err); }
    });
  }
  async function listeners() {
    if (!canLearn()) return page('welfare', 'listeners', head('Welfare', 'Peer listeners') + gate('Peer listeners'));
    const [list, me, prof] = await Promise.all([D.listeners(), D.myListener(), D.myProfile().catch(() => null)]);
    const shown = list.filter(l => l.status === 'approved');
    const profs = await D.profiles(shown.map(l => l.user_id)).catch(() => []);
    const uname = l => l.username || ((profs.find(p => p.id === l.user_id) || {}).username);
    page('welfare', 'listeners', head('Welfare', 'Peer listeners', 'Fellow residents and young consultants who have volunteered to listen, in confidence, through Community messages. They are not counsellors or doctors for you, and they will not judge. Founders cannot read your messages.') +
      `<div class="notice" style="margin-bottom:16px"><b>If you might harm yourself or you are in danger:</b> call <a href="tel:112">112</a>, or Tele-MANAS on <a href="tel:14416">14416</a> (free, 24 hours, many Indian languages). A peer listener can't respond in an emergency.</div>
      <div class="x-grid">${shown.length ? shown.map(l => `<div class="panel glass x-card"><h3>${esc(l.display_name)}</h3>${(l.languages || []).length ? `<p class="x-small">${(l.languages || []).map(x => tag(x)).join(' ')}</p>` : ''}
        <p class="x-small">${esc(l.about)}</p>${l.availability ? `<p class="muted x-small">Usually available: ${esc(l.availability)}</p>` : ''}
        ${l.user_id === uid ? '<p class="muted x-small">This is you.</p>' : uname(l) ? `<a class="btn btn-primary small" href="#community/u/${esc(uname(l))}">Send a message</a>` : ''}</div>`).join('') : '<div class="panel glass"><p style="margin:0">The first listeners are being trained. Meanwhile, use the helplines above or raise a concern with ROAR.</p></div>'}</div>
      <div class="panel glass" style="margin-top:18px"><h2>${me ? 'Your listener profile' : 'Volunteer as a listener'}</h2>
        ${me ? `<p>Status: <b>${{ pending: 'Waiting for a founder to talk to you', approved: 'Approved: shown to members', paused: 'Paused: hidden from members' }[me.status]}</b></p>` : '<p>Listeners agree to the <a href="../terms.html#listeners" target="_blank">peer listener guidelines</a>: keep conversations confidential, listen rather than advise, never give medical treatment, and point to emergency help when someone is at risk. A founder will talk to you before you are shown.</p>'}
        ${prof ? `<form class="pform" id="pl-form">
          <div class="row one"><div><label for="pl-about">About you, for people deciding whom to message (30 to 800 characters)</label><textarea id="pl-about" required minlength="30" maxlength="800" rows="3">${esc(me ? me.about : '')}</textarea></div></div>
          <div class="row"><div><label for="pl-lang">Languages (separated by commas)</label><input id="pl-lang" maxlength="200" value="${esc(me ? (me.languages || []).join(', ') : 'English')}"></div><div><label for="pl-av">When you are usually available</label><input id="pl-av" maxlength="200" value="${esc(me ? me.availability || '' : '')}"></div></div>
          ${me ? '' : '<label class="check"><input type="checkbox" required> I have read and agree to the peer listener guidelines</label>'}
          <button class="btn btn-primary small">${me ? 'Save' : 'Volunteer'}</button>
          ${me ? ` <button class="btn btn-glass small" type="button" id="pl-pause">${me.status === 'paused' ? 'Resume' : 'Pause'}</button> <button class="btn btn-glass small" type="button" id="pl-del">Stop being a listener</button>` : ''}</form>`
          : '<p style="margin:0">First <a href="#community">set up your Community profile</a>: members message listeners there.</p>'}</div>`);
    const f = $('#pl-form');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      try { await D.saveListener({ display_name: (prof && prof.display_name) || myName() || 'ROAR member', about: $('#pl-about').value.trim(), languages: $('#pl-lang').value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8), availability: $('#pl-av').value.trim() || null }); ctx.toast(me ? 'Saved' : 'Thank you. A founder will contact you.'); listeners(); } catch (err) { ctx.fail(err); }
    });
    const pz = $('#pl-pause'); if (pz) pz.addEventListener('click', async () => { try { await D.saveListener({ status: me.status === 'paused' ? 'approved' : 'paused' }); listeners(); } catch (err) { ctx.fail(err); } });
    const dl = $('#pl-del'); if (dl) dl.addEventListener('click', async () => { if (!confirm('Stop being a peer listener?')) return; try { await D.delListener(); listeners(); } catch (err) { ctx.fail(err); } });
  }

  // ================================================================= Home: year in review
  async function year() {
    const y = +today().slice(0, 4);
    const s = await D.year(y);
    const n = v => (+v || 0).toLocaleString('en-IN');
    const tiles = [['Notes read', s.notes_read], ['Practice questions', s.answers], ['Days you studied', s.study_days], ['Flashcards reviewed', s.flashcards], ['CME hours', s.cme_hours], ['ROAR sessions attended', s.sessions],
      ['Cases voted on', s.cases], ['Posts in Community', s.posts], ['Comments and answers', s.answers_given], ['Likes on your posts', s.likes_received], ['Answers accepted', s.accepted], ['Publications added', s.publications]];
    const dec = today().slice(5, 7) === '12';
    ctx.root.innerHTML = head('My ROAR', `Your ${y}${dec ? '' : ' so far'}`, 'Your year with ROAR, from your own activity. Only you can see this.') +
      `<div class="yr-grid">${tiles.map(([l, v]) => `<div class="hub-tile glass"><span class="hub-tile-l">${l}</span><b>${n(v)}</b></div>`).join('')}</div>
      <div class="hub-dacts" style="justify-content:flex-start;margin-top:18px"><button class="btn btn-primary small" type="button" id="yr-img">Save as an image</button><a class="btn btn-glass small" href="#home">Back to My ROAR</a></div>`;
    window.scrollTo({ top: 0 });
    $('#yr-img').addEventListener('click', () => {
      const W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const g = cv.getContext('2d');
      g.fillStyle = '#0A1230'; g.fillRect(0, 0, W, H);
      g.fillStyle = '#F2553A'; g.fillRect(0, 0, W, 14);
      g.fillStyle = '#fff'; g.font = '700 44px "IBM Plex Sans", Arial, sans-serif'; g.fillText('ROAR', 80, 130);
      g.font = '400 26px "IBM Plex Sans", Arial, sans-serif'; g.fillStyle = '#b9c3d6'; g.fillText("Rising Oncologists' Alliance in Radiation Oncology", 80, 172);
      g.fillStyle = '#fff'; g.font = '700 64px "IBM Plex Sans", Arial, sans-serif'; g.fillText(`My ${y}${dec ? '' : ' so far'}`, 80, 290);
      const shown = tiles.filter(([, v]) => +v > 0).slice(0, 8);
      shown.forEach(([l, v], i) => {
        const x = 80 + (i % 2) * 470, yy = 400 + Math.floor(i / 2) * 210;
        g.fillStyle = '#F2553A'; g.font = '700 76px "IBM Plex Sans", Arial, sans-serif'; g.fillText(n(v), x, yy);
        g.fillStyle = '#dfe5f0'; g.font = '400 28px "IBM Plex Sans", Arial, sans-serif'; g.fillText(l, x, yy + 48);
      });
      g.fillStyle = '#b9c3d6'; g.font = '400 24px "IBM Plex Sans", Arial, sans-serif'; g.fillText(myName() ? myName() : 'A ROAR member', 80, H - 80);
      const a = document.createElement('a'); a.download = `ROAR-${y}.png`; a.href = cv.toDataURL('image/png'); a.click();
    });
  }

  // ================================================================= Terms, and the welcome tour
  let asking = null;
  async function ensureTerms(c) {
    ctx = c; uid = c.LIVE ? c.sess.id : c.sess.email; D = D || (c.LIVE ? live(c.sb) : demo());
    try { if (await D.termsAccepted(TERMS_VERSION)) return true; } catch (e) { return true; }   // never lock anyone out because of a network problem
    return asking = asking || new Promise(resolve => {   // one pop-up, even if the page changes behind it
      const d = document.createElement('dialog');
      d.className = 'tk-dialog terms-dialog';
      d.innerHTML = `<form method="dialog" class="tk" style="text-align:left"><p class="eyebrow" style="margin:0">ROAR</p><h2>Terms of use and community guidelines</h2>
        <p>Before you continue, please read and accept how ROAR works:</p>
        <ul class="x-list"><li><a href="../terms.html#terms" target="_blank">Terms of use</a>: what ROAR offers, your account, and our responsibilities.</li>
          <li><a href="../terms.html#guidelines" target="_blank">Community guidelines</a>: respect, no patient-identifiable information, no advertising.</li>
          <li><a href="../terms.html#conduct" target="_blank">Code of conduct</a>: how members and founders behave at ROAR events and online.</li></ul>
        <label class="check"><input type="checkbox" id="tm-ok" required> I have read and agree to the terms of use, the community guidelines and the code of conduct.</label>
        <div class="hub-dacts" style="justify-content:flex-start;margin-top:12px"><button class="btn btn-primary" id="tm-go" value="ok">Continue</button></div></form>`;
      document.body.appendChild(d);
      d.addEventListener('cancel', e => e.preventDefault());
      d.querySelector('form').addEventListener('submit', async e => {
        e.preventDefault();
        if (!d.querySelector('#tm-ok').checked) return;
        try { await D.acceptTerms(TERMS_VERSION); d.close(); d.remove(); asking = null; resolve(true); } catch (err) { ctx.fail(err); }
      });
      d.showModal();
    });
  }
  const TOUR = [
    ['home', 'Home', "Today's study session, the case of the week, your deadlines and what's new in Community."],
    ['community', 'Community', 'Questions, cases, groups and the member directory. Messages and notifications are at the top of every page.'],
    ['learn', 'Learn', 'Study notes, practice questions, sessions with CME, recordings and clinical tools.'],
    ['careers', 'Careers', 'Fellowships by country, openings, your applications, mentorship and research partners.'],
    ['support', 'Support', 'Raise a concern, talk to a peer listener, or do the monthly check-in. Help is confidential.'],
  ];
  // On phones the places stand in the bar at the bottom, with a plus in the middle and Support under You
  const TOUR_PHONE = [
    ['home', 'Home', 'Your list for today, and what is due. Add your own tasks here and plan tomorrow too.'],
    ['community', 'Community', 'Questions, cases, groups and the member directory. Messages and notifications are at the top of the screen.'],
    ['plus', 'The plus button', 'Write a post, ask a question, share a case or start the study timer, from any page.'],
    ['learn', 'Learn', 'Study notes, practice questions, sessions with CME, recordings and clinical tools.'],
    ['careers', 'Careers', 'Fellowships by country, openings, your applications, mentorship and research partners.'],
    ['you', 'You', 'Your membership card, certificates, saved posts, support and settings.'],
  ];
  // The menu item for a place: in the menu on the left, in the main bar, or in the bar at the bottom of a phone
  const menuItem = key => [...document.querySelectorAll(`.rail [data-nav="${key}"], .site-header [data-nav="${key}"], .p-bar [data-nav="${key}"], .p-bar [data-p="${key}"]`)].find(a => a.getClientRects().length);
  function tour(c, force) {
    ctx = c;
    const key = 'roar-tour-' + (c.LIVE ? c.sess.id : c.sess.email);
    if (!force && (localStorage.getItem(key) || c.sess.tourSeen)) return;
    const low = !!(window.ROAR_PHONE && window.ROAR_PHONE.on), steps = (low ? TOUR_PHONE : TOUR).filter(([s]) => menuItem(s));
    if (!steps.length) return;
    let i = 0;
    const box = document.createElement('div');
    box.className = 'tour'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Welcome tour');
    document.body.appendChild(box);
    // Shown once per account: remembered in this browser and on the account, so it doesn't return on the next sign-in or another device
    if (!force) {
      try { localStorage.setItem(key, '1'); } catch (e) { }
      c.sess.tourSeen = true;
      if (c.LIVE && c.sb) c.sb.auth.updateUser({ data: { tour_seen: true } }).catch(() => { });
    }
    const end = () => { localStorage.setItem(key, '1'); document.querySelectorAll('.tour-on').forEach(x => x.classList.remove('tour-on')); box.remove(); };
    const draw = () => {
      document.querySelectorAll('.tour-on').forEach(x => x.classList.remove('tour-on'));
      const [sel, title, text] = steps[i];
      const el = menuItem(sel); if (!el) return end();
      el.classList.add('tour-on'); if (!low) el.scrollIntoView({ block: 'nearest', inline: 'center' });
      const r = el.getBoundingClientRect();
      box.innerHTML = `<p class="eyebrow" style="margin:0">Welcome to My ROAR · ${i + 1} of ${steps.length}</p><h3>${esc(title)}</h3><p>${esc(text)}</p>
        <div class="tour-acts"><button type="button" class="linklike" data-t="skip">Skip the tour</button><span>${i ? '<button type="button" class="btn btn-glass small" data-t="back">Back</button>' : ''}<button type="button" class="btn btn-primary small" data-t="next">${i === steps.length - 1 ? 'Finish' : 'Next'}</button></span></div>`;
      if (!low) box.style.top = Math.min(r.bottom + window.scrollY + 12, window.scrollY + innerHeight - 220) + 'px';
      box.style.left = Math.max(12, Math.min(r.left, innerWidth - 352)) + 'px';
      box.querySelector('[data-t="next"]').focus();
    };
    box.addEventListener('click', e => {
      const t = e.target.closest('[data-t]'); if (!t) return;
      if (t.dataset.t === 'skip' || (t.dataset.t === 'next' && i === steps.length - 1)) return end();
      i += t.dataset.t === 'next' ? 1 : -1; draw();
    });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape' && box.isConnected) { end(); document.removeEventListener('keydown', esc); } });
    draw();
  }

  // ================================================================= router
  const HANDLED = { learning: ['cases', 'case', 'events'], careers: ['conferences', 'research', 'publications'], welfare: ['checkin', 'listeners'], home: ['year'] };
  const handles = (tab, sub) => !!(HANDLED[tab] && HANDLED[tab].includes(sub));
  async function view(c, tab, parts) {
    ctx = c;
    uid = c.LIVE ? c.sess.id : c.sess.email;
    D = D || (c.LIVE ? live(c.sb) : demo());
    member = await c.me().catch(() => null);
    const [sub, arg] = parts;
    const map = {
      'learning/cases': () => cases(), 'learning/case': () => cases(arg), 'learning/events': () => events(),
      'careers/conferences': () => conferences(), 'careers/research': () => research(), 'careers/publications': () => publications(),
      'welfare/checkin': () => checkin(), 'welfare/listeners': () => listeners(), 'home/year': () => year(),
    };
    return map[tab + '/' + sub]();
  }
  // Publications for the CV builder
  async function myPublications(c) { ctx = c; uid = c.LIVE ? c.sess.id : c.sess.email; D = D || (c.LIVE ? live(c.sb) : demo()); return D.pubs(); }

  // For the home page: the case open for votes, and the conference deadlines ahead
  async function today_(c) {
    ctx = c; uid = c.LIVE ? c.sess.id : c.sess.email; D = D || (c.LIVE ? live(c.sb) : demo());
    const [list, conf, fol] = await Promise.all([D.cases().catch(() => []), D.conferences().catch(() => []), D.follows().catch(() => new Set())]);
    const t = today(), names = [['abstract_deadline', 'Abstracts'], ['late_deadline', 'Late-breaking abstracts'], ['grant_deadline', 'Travel grants']];
    const due = conf.flatMap(x => names.filter(([k]) => x[k] && x[k] >= t).map(([k, what]) => ({ date: x[k], title: x.name, what, follow: fol.has(x.id), href: '#careers/conferences' })));
    return { open: list.find(x => x.open) || null, vote: async (id, i) => { await D.vote(id, i, ''); return (await D.cases()).find(x => x.id === id); }, due: due.sort((a, b) => b.follow - a.follow || a.date.localeCompare(b.date)) };
  }

  window.ROAR_MORE = { today: today_, view, handles, ensureTerms, tour, myPublications, TERMS_VERSION };
})();
