// Community, together: the pages where members do something with each other (added 2026-12-31).
//   #community/partners        study partners: a card, requests, and a shared week
//   #community/sit             study timer: any length, alone or with a partner, now or planned; minutes sat build a plan (plans.js)
//   #community/atlas           study atlas: the plan of every subject, alone and with each partner; minutes to make up
//   #community/hall            study hall: timed sessions, who is there now, planned sittings
//   #community/meet            conferences and events: who is going, room sharing, small meet-ups   (/c-<id>, /e-<id>)
//   #community/tea             tea break: two members paired each week
//   #community/treat           how do you treat? dose and fractions, and the spread of answers      (/<id>, /new)
//   #community/fractions       case in fractions: one part opens a day                              (/<id>, /new)
// Live: Supabase, schema.sql PART 39 and PART 41 (timer and atlas). Demo: everything stays in this browser. portal.js sends these addresses here;
// community.js and hub.js use now() for "what is happening", inbox.js knows the notifications.
(() => {
  'use strict';
  const F = window.ROAR_FLOW, PAGES = ['partners', 'sit', 'atlas', 'hall', 'meet', 'tea', 'treat', 'fractions'];
  let ctx, D, uid, me = null, timer = 0;
  const esc = v => ctx.esc(v), $ = s => ctx.root.querySelector(s), $$ = s => [...ctx.root.querySelectorAll(s)];
  const TZ = { timeZone: 'Asia/Kolkata' };
  const SUBJECTS = ['Head and neck', 'Breast', 'Gynae', 'CNS', 'Thoracic', 'GI', 'GU', 'Lymphoma and haematology', 'Paediatrics', 'Palliative', 'Brachytherapy', 'SBRT and SRS', 'Physics', 'Radiobiology', 'Statistics and trials'];
  const EXAMS = ['MD final', 'DNB final', 'DrNB final', 'DMRT final', 'FRCR Part 1', 'FRCR Part 2A', 'FRCR Part 2B', 'Thesis'];
  const TIMES = [['early', 'Early morning'], ['day', 'Daytime'], ['evening', 'Evenings'], ['night', 'Late night'], ['weekend', 'Weekends']];
  const LOOK = [['room', 'Share a room'], ['travel', 'Travel together'], ['dinner', 'Dinner'], ['practice', 'Practise a talk or poster']];
  const TECH = ['2D', '3D conformal', 'IMRT or VMAT', 'SBRT or SRS', 'Brachytherapy', 'Electrons', 'Protons or carbon', 'Other'];
  const TOPIC = () => (window.ROAR_COMMUNITY.TOPICS || []).map(t => [t[0], t[1]]);
  const topicName = k => (TOPIC().find(t => t[0] === k) || [0, 'General'])[1];
  const plural = (n, w, ws) => `${Number(n).toLocaleString('en-IN')} ${n === 1 ? w : ws || w + 's'}`;
  const day = d => new Date(d).toLocaleDateString('en-CA', TZ);   // YYYY-MM-DD in India
  const today = () => day(Date.now());
  const gap = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  const clock = t => new Date(t).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, ...TZ }).replace(/\s?([ap])\.?m\.?/i, (m, a) => ' ' + a.toLowerCase() + 'm');
  const when = t => { const g = gap(day(t)); return `${g === 0 ? 'Today' : g === 1 ? 'Tomorrow' : new Date(t).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...TZ })}, ${clock(t)}`; };
  const hm = m => m < 60 ? plural(m, 'minute') : `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}`;
  const first = n => { const w = String(n || '').replace(/^dr\.?\s+/i, '').split(/\s+/)[0]; return w ? 'Dr. ' + w : 'They'; };
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const num = v => String(+Number(v).toFixed(2));
  const pic = (p, cls = '') => p ? `<span class="fl-av ${cls}" aria-hidden="true">${p.avatar_path ? `<img alt="" data-pic="${esc(p.avatar_path)}" data-n="${esc(p.display_name)}">` : esc(F.initials(p.display_name))}</span>` : `<span class="fl-av ${cls}" aria-hidden="true"></span>`;
  const faces = (ps, n = 5) => ps.length ? `<span class="tg-stack">${ps.slice(0, n).map(p => pic(p, 'xs')).join('')}${ps.length > n ? `<small>+${ps.length - n}</small>` : ''}</span>` : '';
  const who = p => p ? `<a class="tg-who" href="#community/u/${esc(p.username)}">${esc(p.display_name)}</a>` : 'ROAR';
  const sub = p => esc([p.stage, p.institution].filter(Boolean).join(', '));
  const tag = (t, c = '') => `<span class="tag ${c}">${esc(t)}</span>`;
  const head = (title, lead) => `<div class="dash-head"><div><h1>${title}</h1></div></div>${lead ? `<p class="lead tg-lead">${lead}</p>` : ''}`;
  const chips = (name, all, on, max) => `<div class="tg-chips" data-chips="${name}"${max ? ` data-max="${max}"` : ''}>${all.map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<button type="button" class="chip${on.includes(k) ? ' on' : ''}" aria-pressed="${on.includes(k)}" data-v="${esc(k)}">${esc(l)}</button>`; }).join('')}</div>`;
  const picked = name => $$(`[data-chips="${name}"] .on`).map(b => b.dataset.v);
  const opts = (all, on) => all.map(o => { const [k, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(k)}"${k === on ? ' selected' : ''}>${esc(l)}</option>`; }).join('');
  const nothing = (title, text, more = '') => `<div class="tg-none"><h2>${title}</h2><p>${text}</p>${more}</div>`;
  const back = (to, label) => `<a class="tg-back" href="#community/${to}">${F.svg('M15 5l-7 7 7 7', 18)}${label}</a>`;

  // Fill in the photos once the page is drawn (signed links; the photos are private to members)
  async function photos(scope) {
    const imgs = [...(scope || ctx.root).querySelectorAll('img[data-pic]:not([src])')]; if (!imgs.length) return;
    try { const m = await D.kit.photos([...new Set(imgs.map(i => i.dataset.pic))]); imgs.forEach(i => { const u = m[i.dataset.pic]; if (u) i.src = u; else if (i.closest('.fl-av')) i.replaceWith(F.initials(i.dataset.n || '')); }); } catch (e) { console.warn(e); }
  }
  function page(cur, html, keep) {
    ctx.root.innerHTML = window.ROAR_EXTRAS.frame('community', cur, `<div class="tg">${html}</div>`, ctx);
    if (!keep) window.scrollTo({ top: 0 });
    $$('[data-chips]').forEach(box => box.addEventListener('click', e => {
      const b = e.target.closest('.chip'); if (!b) return;
      const on = !b.classList.contains('on');
      if (on && box.dataset.max && box.querySelectorAll('.on').length >= +box.dataset.max) return ctx.toast(`Choose up to ${box.dataset.max}`);
      b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); box.dispatchEvent(new CustomEvent('chips', { bubbles: true }));
    }));
    photos();
  }
  const act = async (b, fn) => { if (b) b.disabled = true; try { await fn(); } catch (e) { ctx.fail(e); if (b && b.isConnected) b.disabled = false; } };
  const say = p => window.ROAR_COMMUNITY.message(ctx, p.username);
  function ask(title, body, done, label = 'Save') {   // a small form in a dialog; done(form) may throw
    const d = document.createElement('dialog'); d.className = 'cx-dialog tg-dialog'; d.setAttribute('aria-label', title);
    d.innerHTML = `<form class="pform" novalidate><header><h2>${title}</h2><button type="button" class="tg-x" aria-label="Close">${F.svg('M6 6l12 12M18 6L6 18', 20)}</button></header>${body}<p class="msg err" role="alert" hidden></p><button class="btn btn-primary">${label}</button></form>`;
    document.body.append(d); d.showModal();
    const f = d.querySelector('form'), msg = d.querySelector('.msg');
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.tg-x')) d.close(); });
    d.addEventListener('close', () => d.remove());
    d.querySelectorAll('[data-chips]').forEach(box => box.addEventListener('click', e => { const b = e.target.closest('.chip'); if (!b) return; const on = !b.classList.contains('on'); if (box.dataset.max === '1') box.querySelectorAll('.on').forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); }); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }));
    f.addEventListener('submit', async e => {
      e.preventDefault(); const b = f.querySelector('.btn-primary'); if (!f.reportValidity()) return; b.disabled = true; msg.hidden = true;
      try { await done(f); d.close(); } catch (err) { msg.textContent = err.message || String(err); msg.hidden = false; b.disabled = false; }
    });
    return d;
  }

  // ====================================================================== live data
  function live(sb, kit) {
    const get = async q => { const { data, error } = await q; if (error) throw error; return data; };
    const rpc = (f, a) => get(sb.rpc(f, a || {}));
    const P = 'id, username, display_name, avatar_path, stage, institution';
    const key = k => k[0] === 'c' ? { conference_id: k.slice(2) } : { event_id: k.slice(2) };
    return {
      kit,
      card: async () => (await get(sb.from('study_cards').select('*').eq('user_id', uid)))[0] || null,
      cards: async () => (await get(sb.from('study_cards').select(`*, who:profiles!study_cards_user_id_fkey(${P})`).eq('looking', true).neq('user_id', uid).order('updated_at', { ascending: false }).limit(200))).filter(c => c.who),
      prefs: async () => (await get(sb.from('academy_prefs').select('exam_name, exam_date').eq('user_id', uid)))[0] || {},
      saveCard: f => get(sb.from('study_cards').upsert({ ...f, updated_at: new Date().toISOString() }, { onConflict: 'user_id' })),
      pairs: () => rpc('pair_home'), ask: (u, note) => rpc('pair_ask', { p_user: u, p_note: note || null }), answer: (id, yes) => rpc('pair_answer', { p_id: id, p_yes: yes }),
      end: id => rpc('pair_end', { p_id: id }), target: (id, n) => rpc('pair_target', { p_id: id, p_target: n }),
      hall: () => rpc('hall_view'), sit: (t, m) => rpc('hall_sit', { p_topic: t, p_minutes: m }), leave: () => rpc('hall_leave'),
      sitHome: () => rpc('sit_home'), sitNow: () => rpc('sit_now'), sitView: id => rpc('sit_view', { p_id: id }), sitJoin: (id, hold) => rpc('sit_join', { p_id: id, p_hold: !!hold }), sitLeave: id => rpc('sit_leave', { p_id: id }), sitHold: (id, on) => rpc('sit_hold', { p_id: id, p_on: on }),
      sitStart: f => rpc('sit_start', { p_subject: f.subject || null, p_minutes: f.minutes || null, p_pair: f.pair || null, p_topic: f.topic || null, p_starts: f.starts || null, p_hold: !!f.hold, p_makes_up: f.makes_up || null }),
      async meetings() {
        const t = today();
        const [c, e] = await Promise.all([get(sb.from('conferences').select('id, name, city, country, starts_on, ends_on, url').eq('published', true).gte('starts_on', t).order('starts_on')),
          get(sb.from('events').select('id, title, city, starts_on, ends_on, url, format, kind, roar_event').eq('published', true).gte('starts_on', t).order('starts_on'))]);
        return unify(c, e);
      },
      going: () => get(sb.from('meet_going').select(`*, who:profiles!meet_going_user_id_fkey(${P})`).limit(1000)),
      async setGoing(k, f) {
        const id = key(k), mine = await get(sb.from('meet_going').select('id').match({ user_id: uid, ...id }));
        if (!f) return mine.length && get(sb.from('meet_going').delete().eq('id', mine[0].id));
        return mine.length ? get(sb.from('meet_going').update(f).eq('id', mine[0].id)) : get(sb.from('meet_going').insert({ ...id, ...f }));
      },
      meetups: () => get(sb.from('meetups').select(`*, host:profiles!meetups_host_id_fkey(${P}), people:meetup_people(user_id, who:profiles!meetup_people_user_id_fkey(${P}))`).eq('cancelled', false).gte('starts_at', new Date(Date.now() - 3 * 36e5).toISOString()).order('starts_at').limit(100)),
      addMeetup: f => rpc('meetup_add', { p_kind: f.kind, p_title: f.title, p_starts: f.starts_at, p_place: f.place || null, p_city: f.city || null, p_places: f.places || null, p_note: f.note || null, p_conference: f.key && f.key[0] === 'c' ? f.key.slice(2) : null, p_event: f.key && f.key[0] === 'e' ? f.key.slice(2) : null }),
      join: (id, on) => rpc('meetup_join', { p_id: id, p_on: on }), cancel: id => rpc('meetup_cancel', { p_id: id }),
      tea: () => rpc('tea_home'), teaJoin: on => rpc('tea_join', { p_on: on }), teaMet: on => rpc('tea_met', { p_on: on }),
      cases: () => rpc('frac_list'), getCase: id => rpc('frac_get', { p_id: id }), answerCase: (id, n, c) => rpc('frac_answer', { p_id: id, p_n: n, p_choice: c }),
      async addCase(f) { const id = await rpc('frac_add', { p_title: f.title, p_topic: f.topic, p_parts: f.parts }); if (f.post) await this.announce('frac_link', id, f.post('fractions/' + id)); return id; },
      removeCase: id => rpc('frac_remove', { p_id: id }),
      treats: () => rpc('treat_list'), treat: id => rpc('treat_get', { p_id: id }),
      answerTreat: (id, f) => rpc('treat_answer', { p_id: id, p_approach: f.approach, p_dose: f.dose || null, p_fractions: f.fractions || null, p_technique: f.technique || null, p_note: f.note || null, p_show: !!f.show_name }),
      async addTreat(f) { const id = await rpc('treat_add', { p_title: f.title, p_detail: f.detail, p_topic: f.topic, p_ab: f.ab }); if (f.post) await this.announce('treat_link', id, f.post('treat/' + id)); return id; },
      removeTreat: id => rpc('treat_remove', { p_id: id }),
      async announce(link, id, post) { try { const p = await kit.createPost(post); await rpc(link, { p_id: id, p_post: p.id }); } catch (e) { console.warn(e); ctx.toast('Saved, but the post in the feed could not be made'); } },
      now: () => rpc('community_now'),
    };
  }
  const unify = (c, e) => [...c.map(x => ({ key: 'c-' + x.id, name: x.name, starts_on: x.starts_on, ends_on: x.ends_on, place: [x.city, x.country].filter(Boolean).join(', '), city: x.city, url: x.url })),
    ...e.filter(x => x.format !== 'Online' && x.kind !== 'Deadline').map(x => ({ key: 'e-' + x.id, name: x.title, starts_on: x.starts_on, ends_on: x.ends_on, place: x.city || '', city: x.city, url: x.url, roar: x.roar_event }))].sort((a, b) => a.starts_on.localeCompare(b.starts_on));

  // ====================================================================== demo data (this browser only)
  function demo(kit) {
    const id = () => ctx.uid(), iso = t => new Date(t).toISOString(), NOW = Date.now(), H = 36e5;
    const S = () => { const s = ctx.Demo.s; const t = s.together = s.together || {}; ['cards', 'pairs', 'hall', 'going', 'meetups', 'teaPeople', 'teaPairs', 'cases', 'caseAnswers', 'treats', 'treatAnswers'].forEach(k => { t[k] = t[k] || []; }); return t; };
    const save = () => ctx.Demo.save();
    const face = x => { const p = (((ctx.Demo.s.community || {}).profiles) || []).find(q => q.id === x); return p ? { id: p.id, username: p.username, display_name: p.display_name, avatar_path: p.avatar_path, stage: p.stage, institution: p.institution } : null; };
    const R = 'riya@demo.roar', K = 'kabir@demo.roar', A = 'sana@demo.roar';
    const s = S(), plus = n => day(NOW + n * 864e5);
    if (!s.seeded) {
      s.seeded = true;
      s.cards.push({ user_id: R, exam: 'DNB final', exam_on: plus(160), subjects: ['Head and neck', 'Gynae', 'Physics'], times: ['night', 'weekend'], note: 'Two topics a week, then we quiz each other on Sunday.', looking: true, updated_at: iso(NOW - 5 * H) },
        { user_id: K, exam: 'FRCR Part 2A', exam_on: plus(95), subjects: ['SBRT and SRS', 'Physics', 'Thoracic'], times: ['early'], note: 'Mostly questions, early morning before the clinic.', looking: true, updated_at: iso(NOW - 30 * H) },
        { user_id: A, exam: 'MD final', exam_on: plus(172), subjects: ['Breast', 'Gynae'], times: ['evening', 'night'], note: null, looking: true, updated_at: iso(NOW - 9 * H) });
      s.pairs.push({ id: id(), asker: A, asked: uid, status: 'asked', note: 'We met at the contouring session. Want to revise gynae together?', target: 100, created_at: iso(NOW - 2 * H) });
      const conf = (ctx.Demo.s.conferences || [])[0], ev = (ctx.Demo.s.events || []).find(e => e.published && e.starts_on >= today() && e.format !== 'Online');
      if (conf) s.going.push({ id: id(), user_id: R, key: 'c-' + conf.id, from_city: 'Pune', looking: ['room', 'practice'], room_with: 'women', note: 'Poster on hypofractionation, first time presenting.' }, { id: id(), user_id: K, key: 'c-' + conf.id, from_city: 'Delhi', looking: ['travel', 'dinner'], room_with: 'anyone', note: null }, { id: id(), user_id: A, key: 'c-' + conf.id, from_city: 'Lucknow', looking: ['room'], room_with: 'anyone', note: null });
      if (ev) s.going.push({ id: id(), user_id: A, key: 'e-' + ev.id, from_city: 'Lucknow', looking: ['travel'], room_with: 'anyone', note: null });
      if (conf) s.meetups.push({ id: id(), kind: 'meet', key: 'c-' + conf.id, host_id: K, title: 'Poster practice the evening before', starts_at: iso(Date.parse(conf.starts_on + 'T18:30:00+05:30') - 864e5), place: 'Hotel lobby, main venue', city: conf.city, places: 8, note: null, people: [K, R] });
      s.meetups.push({ id: id(), kind: 'study', key: null, host_id: R, title: 'Cervix brachytherapy, then questions', starts_at: iso(NOW + 5 * H), place: null, city: null, places: null, note: null, people: [R] });
      s.teaPeople.push(K, R);
      const cid = id();
      s.cases.push({ id: cid, author_id: K, title: 'Back pain, then weak legs over two days', topic: 'palliative', starts_on: plus(-1), created_at: iso(NOW - 26 * H), n: 3, parts: [
        { n: 1, body: 'A man in his sixties with known prostate cancer has had back pain for three weeks. Since yesterday his legs feel weak. He walks with help. Sensation is reduced below the umbilicus.', image_paths: [], question: 'What do you do first?', options: ['Dexamethasone and an urgent MRI of the whole spine', 'Plain X-ray of the painful area', 'Start radiotherapy today without imaging', 'Refer to the medical oncologist'], reveal: 'We gave dexamethasone and had the MRI within four hours.' },
        { n: 2, body: 'MRI shows cord compression at T8 from an epidural deposit, one level only, no bony instability. He was walking last week. His cancer has been controlled for two years.', image_paths: [], question: 'What do you offer?', options: ['Surgical decompression, then radiotherapy', 'Radiotherapy alone, starting today', 'Hormones first, then review', 'Best supportive care'], reveal: 'The spinal team operated the same night and he had radiotherapy three weeks later.' },
        { n: 3, body: 'At six weeks he walks with one stick. He asks whether he will need more treatment to the spine.', image_paths: [], question: null, options: [], reveal: null }] });
      s.caseAnswers.push({ case_id: cid, n: 1, user_id: R, choice: 0 }, { case_id: cid, n: 1, user_id: A, choice: 0 }, { case_id: cid, n: 2, user_id: R, choice: 0 });
      const T = (t, detail, topic, ab, ans, by) => { const q = { id: id(), author_id: by || null, title: t, detail, topic, ab, created_at: iso(NOW - 40 * H) }; s.treats.push(q); ans.forEach(([u, dose, fractions, technique, note, show]) => s.treatAnswers.push({ question_id: q.id, user_id: u, approach: 'rt', dose, fractions, technique, note, show_name: !!show })); };
      T('Painful, uncomplicated bone metastasis', 'Lumbar spine, no fracture, no cord or nerve root compression, not treated before. Good performance status, systemic treatment planned.', 'palliative', 10,
        [[R, 20, 5, '3D conformal', 'Unit protocol. I would like us to use single fractions more.', true], [K, 8, 1, '3D conformal', 'One visit. Retreat if the pain comes back.', true], [A, 8, 1, '2D', null, false], ['x1', 30, 10, '3D conformal', null, false], ['x2', 8, 1, '3D conformal', null, false], ['x3', 20, 5, '2D', null, false]]);
      T('Whole breast after breast-conserving surgery, node negative', 'Age 52, pT1c pN0, clear margins, ER positive, grade 2. Give the whole-breast dose here and mention any boost in the comment.', 'breast', 4, [[R, 40.05, 15, '3D conformal', 'Boost only for young or high-risk patients.', true], [A, 26, 5, 'IMRT or VMAT', null, false]]);
      T('Early glottic cancer, T1a N0', 'Squamous cell carcinoma, the patient prefers radiotherapy to laser surgery.', 'headneck', 10, []);
      save();
    }
    s.hall = s.hall.filter(h => h.user_id === uid);   // the sample colleagues always seem to be studying now
    s.hall.push({ user_id: R, topic: 'Cervix, volumes', minutes: 50, started_at: iso(NOW - 22 * 6e4), ends_at: iso(NOW + 28 * 6e4) }, { user_id: K, topic: 'SBRT lung', minutes: 25, started_at: iso(NOW - 6 * 6e4), ends_at: iso(NOW + 19 * 6e4) });
    const open = c => Math.min(c.n, Math.max(1, gapFrom(c.starts_on) + 1)), gapFrom = d => { const g = -gap(d); return new Date().toLocaleTimeString('en-GB', TZ) >= '08:00:00' || g === 0 ? g : g - 1; };
    const mins = (u, from) => Math.round(S().hall.filter(h => h.user_id === u && Date.parse(h.started_at) >= from).reduce((n, h) => n + (Math.min(Date.parse(h.ends_at), Date.now()) - Date.parse(h.started_at)) / 6e4, 0));
    const mon = () => { const d = new Date(today() + 'T00:00:00+05:30'), k = (new Date(today() + 'T12:00:00Z').getUTCDay() + 6) % 7; return d.getTime() - k * 864e5; };
    const caseOut = c => {
      const parts = []; const boss = c.author_id === uid;
      for (const p of c.parts.slice(0, open(c))) {
        const a = S().caseAnswers.filter(x => x.case_id === c.id && x.n === p.n), mine = (a.find(x => x.user_id === uid) || {}).choice, seen = boss || mine != null || !p.question;
        parts.push({ ...p, mine: mine ?? null, seen, reveal: seen ? p.reveal : undefined, votes: seen ? p.options.map((o, i) => a.filter(x => x.choice === i).length) : undefined }); if (!seen) break;
      }
      return { id: c.id, title: c.title, topic: c.topic, n: c.n, open: open(c), created_at: c.created_at, post_id: c.post_id, mine: boss, author: face(c.author_id), parts, people: new Set(S().caseAnswers.filter(x => x.case_id === c.id).map(x => x.user_id)).size,
        opens: Array.from({ length: c.n }, (_, i) => i ? iso(Date.parse(c.starts_on + 'T08:00:00+05:30') + i * 864e5) : c.created_at) };
    };
    const treatOut = q => { const a = S().treatAnswers.filter(x => x.question_id === q.id), mine = a.find(x => x.user_id === uid), real = a.filter(x => x.approach !== 'skip');
      return { ...q, mine: q.author_id === uid, author: q.author_id ? face(q.author_id) : null, people: real.length, me: mine || null, answers: mine ? real.map(x => ({ ...x, me: x.user_id === uid, who: x.show_name ? face(x.user_id) : null })) : null }; };
    const api = {
      kit,
      card: async () => S().cards.find(c => c.user_id === uid) || null, prefs: async () => ({}),
      cards: async () => S().cards.filter(c => c.user_id !== uid && c.looking).map(c => ({ ...c, who: face(c.user_id) })).filter(c => c.who),
      saveCard: async f => { const t = S(), c = t.cards.find(x => x.user_id === uid); if (c) Object.assign(c, f); else t.cards.push({ user_id: uid, looking: true, ...f }); save(); },
      pairs: async () => S().pairs.filter(p => [p.asker, p.asked].includes(uid) && ['asked', 'paired'].includes(p.status)).map(p => {
        const o = p.asker === uid ? p.asked : p.asker, k = Math.round((Date.parse(today()) - Date.parse(day(mon()))) / 864e5), them = [18, 25, 12, 30, 0, 22, 15], act = (ctx.Demo.s.academy_activity || []).filter(x => x.user_id === uid);
        const days = Array.from({ length: 7 }, (_, i) => { const d = day(mon() + i * 864e5); return { d, me: i > k ? 0 : (act.find(x => x.day === d) || {}).answers || [10, 0, 24, 16, 20, 8, 12][i], them: i > k ? 0 : them[i] }; });
        const sum = f => days.reduce((n, x) => n + x[f], 0);
        return { id: p.id, status: p.status, out: p.asker === uid, note: p.note, since: p.paired_at, at: p.created_at, who: face(o), card: S().cards.find(c => c.user_id === o) || null, target: p.target, weeks: 0, days, mine: { answers: sum('me'), notes: 3, minutes: mins(uid, mon()) }, theirs: { answers: sum('them'), notes: 5, minutes: 75 } };
      }),
      ask: async (u, note) => { S().pairs.push({ id: id(), asker: uid, asked: u, status: 'asked', note, target: 100, created_at: iso(Date.now()) }); save(); return 'asked'; },
      answer: async (x, yes) => { const p = S().pairs.find(q => q.id === x); p.status = yes ? 'paired' : 'declined'; p.paired_at = iso(Date.now()); save(); return p.status; },
      end: async x => { S().pairs.find(q => q.id === x).status = 'ended'; save(); }, target: async (x, n) => { S().pairs.find(q => q.id === x).target = n; save(); },
      hall: async () => { const h = S().hall, d0 = Date.parse(today() + 'T00:00:00+05:30'), td = h.filter(x => Date.parse(x.started_at) >= d0); return { now: iso(Date.now()), here: h.filter(x => Date.parse(x.ends_at) > Date.now()).map(x => ({ ...face(x.user_id), ...x, me: x.user_id === uid })), today: { people: new Set(td.map(x => x.user_id)).size, minutes: td.reduce((n, x) => n + Math.round((Math.min(Date.parse(x.ends_at), Date.now()) - Date.parse(x.started_at)) / 6e4), 0) }, mine: { today: mins(uid, d0), week: mins(uid, mon()) } }; },
      sit: async (topic, minutes) => { await api.leave(); const h = { id: id(), user_id: uid, topic, minutes, started_at: iso(Date.now()), ends_at: iso(Date.now() + minutes * 6e4) }; S().hall.push(h); save(); return h; },
      // the study timer: a partner in the demo sits down a few seconds after you
      ...(() => {
        const person = (u, at) => ({ user_id: u, joined_at: at || null, left_at: null, hold: false, held: 0, held_from: null, declined: false });
        const past = (subject, minutes, days, left, topic) => { const a = NOW - days * 864e5 - 3 * H, p = person(uid, iso(a)); if (left) p.left_at = iso(a + left * 6e4); return { id: id(), pair_id: null, host_id: uid, subject, topic: topic || null, minutes, starts_at: iso(a), ends_at: iso(a + minutes * 6e4), base: 0, makes_up: null, cancelled: false, people: [p] }; };
        const all = () => { const t = S(); if (!t.sits) { t.sits = [past('Gynae', 90, 6, 0, 'GEC-ESTRO volumes'), past('Gynae', 50, 5), past('Physics', 25, 4), past('Gynae', 60, 3), past('Head and neck', 50, 2), past('Breast', 50, 1, 32, 'Hypofractionation trials')]; save(); }
          t.sits.forEach(s => { const o = s.pair_id && s.people.find(p => p.user_id !== uid); if (o && !o.joined_at && !o.declined && Date.now() > Date.parse(s.starts_at) + 6000 && Date.now() < Date.parse(s.ends_at)) { o.joined_at = iso(Date.now()); save(); } }); return t.sits; };
        const out = s => s && ({ ...s, host: s.host_id === uid, people: [...s.people].sort((a, b) => (b.user_id === uid) - (a.user_id === uid)).map(p => ({ ...face(p.user_id), ...p, me: p.user_id === uid })) });
        const rows = u => { const r = all().filter(s => !s.cancelled).map(s => { const p = s.people.find(x => x.user_id === u); if (!p || !p.joined_at) return null; const sat = satFor(p, s, Date.now()), need = (Date.parse(s.ends_at) - Date.parse(p.joined_at)) / 1000; return { ...s, sat, need, left: !!p.left_at, done: Date.now() >= Date.parse(s.ends_at) && !p.left_at && sat >= need * .9 }; }).filter(Boolean);
          return r.map(x => { const made = r.some(y => y.makes_up === x.id && y.done); return { ...x, counted: x.done || made, gap: !x.done && !made && !x.makes_up && (x.left || Date.now() >= Date.parse(x.ends_at)) && Date.now() < Date.parse(x.ends_at) + 7 * 864e5 ? Math.max(5, Math.ceil((x.need - x.sat) / 60)) : null }; }); };
        const mineNow = () => all().find(s => !s.cancelled && Date.parse(s.ends_at) > Date.now() && s.people.some(p => p.user_id === uid && p.joined_at && !p.left_at)), get = x => all().find(s => s.id === x), me_ = s => s.people.find(p => p.user_id === uid);
        const by = r => r.reduce((o, x) => { o[x.subject] = (o[x.subject] || 0) + Math.round(x.sat / 60); return o; }, {}), sum = r => Math.round(r.reduce((n, x) => n + x.sat, 0) / 60);
        const together = p => { const o = p.asker === uid ? p.asked : p.asker, r = rows(o); return rows(uid).filter(x => x.pair_id === p.id && x.counted).map(x => { const y = r.find(z => z.id === x.id && z.counted); return y && { ...x, sat: Math.min(x.sat, y.sat) }; }).filter(Boolean); };
        const paired = () => S().pairs.filter(p => [p.asker, p.asked].includes(uid) && p.status === 'paired');
        const seatIn = s => { S().hall.forEach(h => { if (h.user_id === uid && Date.parse(h.ends_at) > Date.now()) h.ends_at = iso(Date.now()); }); S().hall.push({ id: id(), user_id: uid, topic: s.subject + (s.topic ? ', ' + s.topic : ''), minutes: s.minutes, started_at: iso(Date.now()), ends_at: s.ends_at, sit: true }); };
        const o = {
          sitNow: async () => { const w = all().filter(s => !s.cancelled && me_(s) && !me_(s).joined_at && !me_(s).declined), t = Date.now(); return { now: iso(t), current: out(mineNow()) || null, invites: w.filter(s => Date.parse(s.starts_at) <= t + 6e5 && Date.parse(s.ends_at) > t + 3e5).map(out), planned: w.filter(s => Date.parse(s.starts_at) > t + 6e5).map(out) }; },
          sitHome: async () => { const n = await o.sitNow(), r = rows(uid), c = r.filter(x => x.counted), cur = mineNow(), l = r.filter(x => Date.parse(x.ends_at) <= Date.now() && Date.parse(x.ends_at) > Date.now() - 18e5).sort((a, b) => b.ends_at.localeCompare(a.ends_at))[0];
            return { ...n, pairs: paired().map(p => { const t = together(p); return { id: p.id, who: face(p.asker === uid ? p.asked : p.asker), n: t.length, minutes: sum(t), by: by(t) }; }), last: l ? { ...out(l), sat: l.sat, done: l.done, gap: l.gap } : null,
              gaps: r.filter(x => x.gap && !(cur && cur.makes_up === x.id)).map(x => ({ id: x.id, subject: x.subject, topic: x.topic, gap: x.gap, sat: Math.floor(x.sat / 60), until: iso(Date.parse(x.ends_at) + 7 * 864e5), back: Date.parse(x.ends_at) > Date.now() + 3e5 })), mine: { n: c.length, minutes: sum(c), by: by(c) },
              recent: r.filter(x => Date.parse(x.ends_at) <= Date.now() || x.gap || x.counted).sort((a, b) => b.starts_at.localeCompare(a.starts_at)).slice(0, 10).map(x => { const w = x.people.find(p => p.user_id !== uid && p.joined_at); return { id: x.id, subject: x.subject, topic: x.topic, at: x.starts_at, sat: Math.round(x.sat / 60), minutes: x.minutes, counted: x.counted, makes_up: !!x.makes_up, with: w ? face(w.user_id) : null }; }) }; },
          sitView: async x => ({ now: iso(Date.now()), sit: out(get(x)) }),
          sitStart: async f => { if (!f.starts && mineNow()) throw new Error('You are already in a sitting. Leave it first.');
            if (f.makes_up) { const g = rows(uid).find(x => x.id === f.makes_up); f = { ...f, subject: g.subject, topic: g.topic, minutes: g.gap }; }
            const p = f.pair && paired().find(q => q.id === f.pair), at = f.starts ? Date.parse(f.starts) : Date.now(), done = p ? together(p) : rows(uid).filter(x => x.counted), a = person(uid, f.starts ? null : iso(at)); a.hold = !!f.hold;
            const s = { id: id(), pair_id: p ? p.id : null, host_id: uid, subject: f.subject, topic: f.topic || null, minutes: f.minutes, starts_at: iso(at), ends_at: iso(at + f.minutes * 6e4), base: by(done)[f.subject] || 0, makes_up: f.makes_up || null, cancelled: false, people: [a, ...(p ? [person(p.asker === uid ? p.asked : p.asker)] : [])] };
            S().sits.push(s); if (!f.starts) seatIn(s); save(); return { now: iso(Date.now()), sit: out(s) }; },
          sitJoin: async (x, hold) => { const s = get(x), p = me_(s); if (p.left_at) p.held += Math.round((Date.now() - Date.parse(p.left_at)) / 1000); p.joined_at = p.joined_at || iso(Math.max(Date.now(), Date.parse(s.starts_at))); Object.assign(p, { left_at: null, declined: false, hold: !!hold }); seatIn(s); save(); return { now: iso(Date.now()), sit: out(s) }; },
          sitLeave: async x => { const s = get(x), p = me_(s); if (!p.joined_at) { if (Date.parse(s.starts_at) > Date.now()) s.cancelled = true; else p.declined = true; } else if (Date.now() < Date.parse(p.joined_at) + 12e4) s.cancelled = true; else p.left_at = iso(Date.now()); S().hall.forEach(h => { if (h.user_id === uid && h.sit && Date.parse(h.ends_at) > Date.now()) h.ends_at = iso(Date.now()); }); save(); },
          sitHold: async (x, on) => { const s = get(x), p = s && me_(s); if (!p || !p.hold) return; if (on) p.held_from = p.held_from || iso(Date.now()); else if (p.held_from) { const d = Math.round((Math.min(Date.now(), Date.parse(s.ends_at)) - Date.parse(p.held_from)) / 1000); if (d >= 30) p.held += d; p.held_from = null; } save(); },
        };
        return o;
      })(),
      leave: async () => { S().hall.forEach(h => { if (h.user_id === uid && !h.sit && Date.parse(h.ends_at) > Date.now()) h.ends_at = iso(Date.now()); }); save(); },
      meetings: async () => unify((ctx.Demo.s.conferences || []).filter(c => c.published !== false && c.starts_on >= today()), (ctx.Demo.s.events || []).filter(e => e.published && e.starts_on >= today())),
      going: async () => S().going.map(g => ({ ...g, conference_id: g.key[0] === 'c' ? g.key.slice(2) : null, event_id: g.key[0] === 'e' ? g.key.slice(2) : null, who: face(g.user_id) })),
      setGoing: async (k, f) => { const t = S(), i = t.going.findIndex(g => g.user_id === uid && g.key === k); if (!f) { if (i >= 0) t.going.splice(i, 1); } else if (i >= 0) Object.assign(t.going[i], f); else t.going.push({ id: id(), user_id: uid, key: k, ...f }); save(); },
      meetups: async () => S().meetups.filter(m => !m.cancelled && Date.parse(m.starts_at) > Date.now() - 3 * H).map(m => ({ ...m, conference_id: m.key && m.key[0] === 'c' ? m.key.slice(2) : null, event_id: m.key && m.key[0] === 'e' ? m.key.slice(2) : null, host: face(m.host_id), people: m.people.map(u => ({ user_id: u, who: face(u) })) })).sort((a, b) => a.starts_at.localeCompare(b.starts_at)),
      addMeetup: async f => { S().meetups.push({ id: id(), ...f, host_id: uid, people: [uid] }); save(); },
      join: async (x, on) => { const m = S().meetups.find(q => q.id === x); m.people = m.people.filter(u => u !== uid); if (on) m.people.push(uid); save(); }, cancel: async x => { S().meetups.find(q => q.id === x).cancelled = true; save(); },
      tea: async () => { const p = S().teaPairs.find(q => q.members.includes(uid)); return { in: S().teaPeople.includes(uid), week: day(mon()), people: S().teaPeople.length, pair: p ? { id: p.id, met: p.met, who: p.members.filter(u => u !== uid).map(face) } : null, met: p && p.met ? p.members.filter(u => u !== uid).map(face) : [] }; },
      teaJoin: async on => { const t = S(); t.teaPeople = t.teaPeople.filter(u => u !== uid); if (on) { t.teaPeople.push(uid); if (!t.teaPairs.length) t.teaPairs.push({ id: id(), members: [uid, R], met: false }); } save(); return api.tea(); },
      teaMet: async on => { const p = S().teaPairs.find(q => q.members.includes(uid)); if (p) p.met = on; save(); },
      cases: async () => S().cases.map(c => { const o = caseOut(c), done = S().caseAnswers.filter(a => a.case_id === c.id && a.user_id === uid).length; return { ...o, done, asked: c.parts.filter(p => p.question && p.n <= o.open).length, next_at: o.open < c.n ? o.opens[o.open] : null }; }).sort((a, b) => b.created_at.localeCompare(a.created_at)),
      getCase: async x => { const c = S().cases.find(q => q.id === x); return c ? caseOut(c) : null; },
      answerCase: async (x, n, choice) => { S().caseAnswers.push({ case_id: x, n, user_id: uid, choice }); save(); return api.getCase(x); },
      addCase: async f => { const c = { id: id(), author_id: uid, title: f.title, topic: f.topic, starts_on: today(), created_at: iso(Date.now()), n: f.parts.length, parts: f.parts.map((p, i) => ({ n: i + 1, image_paths: [], options: [], question: null, reveal: null, ...p })) }; S().cases.push(c); if (f.post) c.post_id = (await kit.createPost(f.post('fractions/' + c.id))).id; save(); return c.id; },
      removeCase: async x => { const t = S(); t.cases = t.cases.filter(c => c.id !== x); save(); },
      treats: async () => S().treats.map(q => { const o = treatOut(q); return { ...o, answered: !!o.me }; }).sort((a, b) => b.created_at.localeCompare(a.created_at)),
      treat: async x => { const q = S().treats.find(y => y.id === x); return q ? treatOut(q) : null; },
      answerTreat: async (x, f) => { const t = S(); t.treatAnswers = t.treatAnswers.filter(a => !(a.question_id === x && a.user_id === uid)); t.treatAnswers.push({ question_id: x, user_id: uid, ...f }); save(); return api.treat(x); },
      addTreat: async f => { const q = { id: id(), author_id: uid, title: f.title, detail: f.detail, topic: f.topic, ab: f.ab, created_at: iso(Date.now()) }; S().treats.push(q); if (f.post) q.post_id = (await kit.createPost(f.post('treat/' + q.id))).id; save(); return q.id; },
      removeTreat: async x => { const t = S(); t.treats = t.treats.filter(q => q.id !== x); save(); },
      now: async () => {
        const [h, prs, tea, cs, tr, mt, go, mu] = await Promise.all([api.hall(), api.pairs(), api.tea(), api.cases(), api.treats(), api.meetings(), api.going(), api.meetups()]);
        const here = h.here.filter(x => !x.me), c = cs.find(x => !x.mine && x.done < x.asked), t = tr.find(x => !x.answered && !x.mine), m = mt.find(x => go.some(g => g.key === x.key)), st = mu.find(x => x.kind === 'study');
        return { hall: { n: here.length, faces: here }, sitting: st ? { id: st.id, title: st.title, starts_at: st.starts_at, who: st.host } : null, asks: prs.filter(p => p.status === 'asked' && !p.out).length, pairs: prs.filter(p => p.status === 'paired').map(p => ({ who: p.who, target: p.target, done: p.mine.answers + p.theirs.answers })),
          tea: tea.pair, part: c ? { id: c.id, title: c.title, part: c.done + 1, n: c.n, who: c.author } : null, treat: t ? { id: t.id, title: t.title, people: t.people } : null, meet: m ? { key: m.key, name: m.name, starts_on: m.starts_on, going: go.filter(g => g.key === m.key).length, mine: go.some(g => g.key === m.key && g.user_id === uid) } : null };
      },
    };
    return api;
  }

  // ====================================================================== Study partners
  const same = (a, b) => String(a || '').toLowerCase().replace(/[^a-z0-9]/g, '') === String(b || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  function fit(c, my) {
    if (!my) return { score: 0, parts: [0, 0, 0, 0], why: [] };
    const apart = c.exam_on && my.exam_on ? Math.abs(Math.round((Date.parse(c.exam_on) - Date.parse(my.exam_on)) / 864e5)) : null;
    const subj = c.subjects.filter(x => my.subjects.includes(x)), tm = c.times.filter(x => my.times.includes(x)), ex = same(c.exam, my.exam), near = apart !== null && apart <= 60, why = [];
    if (ex) why.push('Same exam' + (near ? apart === 0 ? ', same day' : `, ${plural(apart, 'day')} apart` : '')); else if (near) why.push(apart === 0 ? 'Exams on the same day' : `Exams ${plural(apart, 'day')} apart`);
    if (subj.length) why.push('Both revising: ' + subj.join(', '));
    if (tm.length) why.push('Both free ' + list(tm.map(t => ({ early: 'early in the morning', day: 'in the daytime', evening: 'in the evenings', night: 'late at night', weekend: 'at weekends' }[t]))));
    return { score: ex * 4 + near * 3 + subj.length * 1.5 + tm.length, parts: [ex, near, subj.length > 0, tm.length > 0], why };
  }
  // A ring of four arcs round the photo: exam, dates, subjects, times. An arc is filled where the two of you match.
  const ring = p => `<svg class="tg-ring" viewBox="-40 -40 80 80" aria-hidden="true">${p.map((on, i) => { const a = (-90 + i * 90 + 7) * Math.PI / 180, b = (-90 + (i + 1) * 90 - 7) * Math.PI / 180, r = 37; return `<path class="${on ? 'on' : ''}" d="M${(r * Math.cos(a)).toFixed(1)} ${(r * Math.sin(a)).toFixed(1)}A${r} ${r} 0 0 1 ${(r * Math.cos(b)).toFixed(1)} ${(r * Math.sin(b)).toFixed(1)}"/>`; }).join('')}</svg>`;
  // What the two have studied together, and whether the other one is sitting now
  function sitBits(p, h) {
    if (!h) return ''; const t = h.pairs.find(x => x.id === p.id), n = first(p.who.display_name), inv = h.invites.find(s => s.pair_id === p.id), cur = h.current && h.current.pair_id === p.id, top = t ? Object.entries(t.by).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
    return `<div class="tg-tog">${inv && !inv.host ? `<div><b>${esc(n)} is studying ${esc(inv.subject)} now</b><small>A place is kept for you, until ${clock(inv.ends_at)}</small></div><button type="button" class="btn btn-primary small" data-in="${esc(inv.id)}">Sit down</button>`
      : `${top.length ? `<a class="tg-minis" href="#community/atlas" data-atlas="${esc(p.id)}" aria-label="Your shared atlas">${top.map(([s, m]) => `<canvas data-plan="${esc(s)}" data-m="${m}"></canvas>`).join('')}</a>` : ''}<div><b>${cur ? 'You are sitting together now' : t && t.n ? `${plural(t.n, 'sitting')} together, ${hm(t.minutes)}` : 'Study at the same time'}</b><small>${cur ? esc(h.current.subject) : t && t.n ? 'Most time: ' + esc(top[0][0]) : 'Set a timer together. Each of you is a beam, and the time you sit builds a plan.'}</small></div><button type="button" class="btn btn-primary small" data-sit="${esc(p.id)}">${cur ? 'Open the timer' : 'Sit together'}</button>`}</div>`;
  }
  function duo(p, sits) {
    const top = Math.max(10, ...p.days.flatMap(d => [d.me, d.them])), H = 58, X = i => 24 + i * 46, t = today(), sum = p.mine.answers + p.theirs.answers, pc = Math.min(100, Math.round(sum / p.target * 100)), h = v => v ? Math.max(4, v / top * H) : 0;
    const bar = (x, y, w, hh, up, c) => hh ? `<path class="${c}" d="${up ? `M${x} ${y}v${-(hh - 4)}a4 4 0 0 1 4-4h${w - 8}a4 4 0 0 1 4 4v${hh - 4}z` : `M${x} ${y}v${hh - 4}a4 4 0 0 0 4 4h${w - 8}a4 4 0 0 0 4-4v${-(hh - 4)}z`}"/>` : '';
    const name = first(p.who.display_name);
    return `<article class="tg-duo"><header><span class="tg-two">${pic(me)}${pic(p.who)}</span><div><h3>You and ${who(p.who)}</h3><p>${p.card ? `${esc(p.card.exam)}${p.card.exam_on ? `, ${ctx.fmt(p.card.exam_on)}` : ''}` : sub(p.who)}</p></div></header>
      <div class="tg-goal"><p><b>${sum.toLocaleString('en-IN')}</b> of ${p.target.toLocaleString('en-IN')} questions this week, both of you together</p><i role="progressbar" aria-valuemin="0" aria-valuemax="${p.target}" aria-valuenow="${Math.min(sum, p.target)}" aria-label="This week's shared target"><b style="width:${pc}%"></b></i>${sum >= p.target ? '<p class="tg-ok">Target reached.</p>' : ''}${p.weeks ? `<p class="muted">Reached ${p.weeks === 1 ? 'last week too' : `${p.weeks} weeks in a row before this one`}</p>` : ''}</div>
      <figure class="tg-week"><svg viewBox="0 0 330 164" role="img" aria-label="Questions answered each day this week. You: ${p.mine.answers}. ${esc(p.who.display_name)}: ${p.theirs.answers}.">
        ${p.days.map((d, i) => `<g data-tip="${esc(new Date(d.d).toLocaleDateString('en-IN', { weekday: 'long' }))}|You: ${d.me}|${esc(name)}: ${d.them}"><rect class="hit" x="${X(i) - 23}" y="0" width="46" height="164"/>${bar(X(i) - 10, 70, 20, h(d.me), true, 'a')}${bar(X(i) - 10, 94, 20, h(d.them), false, 'b')}<text x="${X(i)}" y="87"${d.d === t ? ' class="now"' : ''}>${new Date(d.d).toLocaleDateString('en-IN', { weekday: 'short' })}</text></g>`).join('')}</svg>
        <figcaption><span><i class="a"></i><b>You</b> ${plural(p.mine.answers, 'question')}, ${plural(p.mine.notes, 'note')}${p.mine.minutes ? `, ${hm(p.mine.minutes)} on the timer` : ''}</span><span><i class="b"></i><b>${esc(name)}</b> ${plural(p.theirs.answers, 'question')}, ${plural(p.theirs.notes, 'note')}${p.theirs.minutes ? `, ${hm(p.theirs.minutes)} on the timer` : ''}</span></figcaption></figure>
      ${sitBits(p, sits)}<footer><button type="button" class="btn btn-glass small" data-say="${esc(p.who.username)}">Message</button><button type="button" class="linklike" data-target="${esc(p.id)}" data-n="${p.target}">Change target</button><button type="button" class="linklike" data-end="${esc(p.id)}">End partnership</button></footer></article>`;
  }
  async function partners(keep) {
    const [card, cards, pairs, prefs, sits] = await Promise.all([D.card(), D.cards(), D.pairs(), D.prefs().catch(() => ({})), D.sitHome().catch(e => { console.warn(e); return null; })]);
    const mine = pairs.filter(p => p.status === 'paired'), inc = pairs.filter(p => p.status === 'asked' && !p.out), out = pairs.filter(p => p.status === 'asked' && p.out), busy = new Set(pairs.map(p => p.who.id));
    const ranked = cards.filter(c => !busy.has(c.who.id)).map(c => ({ c, f: fit(c, card) })).sort((a, b) => b.f.score - a.f.score || b.c.updated_at.localeCompare(a.c.updated_at));
    const c = card || { exam: prefs.exam_name || '', exam_on: prefs.exam_date || '', subjects: [], times: [], note: '' };
    const form = `<form class="pform tg-card" id="tg-card"><h2>${card ? 'Your card' : 'Put up your card'}</h2>
        ${card ? '' : '<p class="tg-how">Other members see your name, photo and what you write here. When someone becomes your partner, you each see the other\'s questions answered, notes read and study minutes for the week, and when each of you was there in the sittings you do together. Nothing else is shared.</p>'}
        <div class="row"><div><label for="sc-exam">Working towards</label><input id="sc-exam" list="sc-exams" required minlength="2" maxlength="80" value="${esc(c.exam)}" placeholder="e.g. DNB final"><datalist id="sc-exams">${EXAMS.map(e => `<option value="${e}">`).join('')}</datalist></div>
          <div><label for="sc-on">Exam date, if you know it</label><input id="sc-on" type="date" min="${today()}" value="${esc(c.exam_on || '')}"></div></div>
        <fieldset><legend>Subjects you want to do next (up to 6)</legend>${chips('subjects', SUBJECTS, c.subjects, 6)}</fieldset>
        <fieldset><legend>When you usually study</legend>${chips('times', TIMES, c.times)}</fieldset>
        <div class="row one"><div><label for="sc-note">Anything else (optional)</label><textarea id="sc-note" maxlength="300" rows="2" placeholder="e.g. Two topics a week, then we quiz each other on Sunday">${esc(c.note || '')}</textarea></div></div>
        <div class="tg-row"><button class="btn btn-primary">${card ? 'Save changes' : 'Put up my card'}</button>${card ? `<button type="button" class="btn btn-glass" id="sc-look">${card.looking ? 'Take my card down' : 'Put it back up'}</button>` : ''}</div></form>`;
    page('partners', head('Study partners', 'Find a colleague with the same exam ahead. You see each other\'s week and keep one another going.') +
      (inc.length ? `<section class="tg-sec"><h2>Waiting for your answer</h2>${inc.map(p => `<div class="tg-ask">${pic(p.who)}<div><b>${who(p.who)}</b> would like to be your study partner.<small>${[p.card && p.card.exam, sub(p.who)].filter(Boolean).join('. ')}</small>${p.note ? `<q>${esc(p.note)}</q>` : ''}</div><div class="tg-row"><button type="button" class="btn btn-primary small" data-yes="${esc(p.id)}">Accept</button><button type="button" class="btn btn-glass small" data-no="${esc(p.id)}">Not now</button></div></div>`).join('')}</section>` : '') +
      (mine.length ? `<section class="tg-sec"><h2 class="sr-only">Your partners</h2>${mine.map(p => duo(p, sits)).join('')}</section>` : '') +
      (!card ? form : '') +
      `<section class="tg-sec"><h2>Looking for a partner</h2>${!ranked.length ? `<p class="muted">${cards.length ? 'You have already asked everyone who is looking.' : card ? 'Nobody else has put up a card yet. Yours is up, and you will hear as soon as someone asks.' : 'Nobody has put up a card yet. Be the first, and others will find you.'}</p>`
        : `${card ? '' : '<p class="muted">Put up your card to ask someone and to see who fits you best.</p>'}<ul class="tg-people">${ranked.map(({ c: x, f }) => `<li><span class="tg-fit">${ring(f.parts)}${pic(x.who)}</span>
          <div><b>${who(x.who)}</b><small>${sub(x.who)}</small><p class="tg-exam">${esc(x.exam)}${x.exam_on ? `, ${ctx.fmt(x.exam_on)}` : ''}</p>${f.why.length ? `<p class="tg-why">${f.why.map(esc).join('. ')}.</p>` : x.subjects.length ? `<p class="tg-exam muted">Revising: ${esc(x.subjects.join(', '))}</p>` : ''}${x.note ? `<q>${esc(x.note)}</q>` : ''}</div>
          <button type="button" class="btn btn-glass small" data-ask="${esc(x.who.id)}" data-name="${esc(x.who.display_name)}"${card ? '' : ' disabled'}>Ask to pair</button></li>`).join('')}</ul>${card ? '<p class="tg-key">The ring round each photo has four parts: exam, dates, subjects and times. A part is filled where you match.</p>' : ''}`}
        ${out.length ? `<p class="tg-out">Waiting for ${out.map(p => `${who(p.who)} <button type="button" class="linklike" data-end="${esc(p.id)}">withdraw</button>`).join(', ')}</p>` : ''}</section>` +
      (card ? `<details class="tg-mine"><summary>${card.looking ? 'Your card is up' : 'Your card is down'}: ${esc(card.exam)}${card.exam_on ? `, ${ctx.fmt(card.exam_on)}` : ''}. Change it</summary>${form}</details>` : ''), keep);
    $('#tg-card').addEventListener('submit', e => { e.preventDefault(); act(e.submitter, async () => {
      await D.saveCard({ exam: $('#sc-exam').value.trim(), exam_on: $('#sc-on').value || null, subjects: picked('subjects'), times: picked('times'), note: $('#sc-note').value.trim() || null, looking: card ? card.looking : true });
      ctx.toast(card ? 'Card saved' : 'Your card is up'); partners(!!card); }); });
    const lk = $('#sc-look'); if (lk) lk.addEventListener('click', () => act(lk, async () => { const { exam, exam_on, subjects, times, note } = card; await D.saveCard({ exam, exam_on, subjects, times, note, looking: !card.looking }); ctx.toast(card.looking ? 'Your card is down. Your partners stay.' : 'Your card is up again'); partners(true); }));
    $$('[data-ask]').forEach(b => b.addEventListener('click', () => ask(`Ask ${esc(b.dataset.name)}`, '<div class="row one"><div><label for="ak-n">A short note (optional)</label><textarea id="ak-n" rows="3" maxlength="300" placeholder="What you have in mind, e.g. head and neck first, questions on Sundays"></textarea></div></div>', async f => { const r = await D.ask(b.dataset.ask, f.querySelector('#ak-n').value.trim()); ctx.toast(r === 'paired' ? 'You are study partners now' : 'Asked. You will hear when they answer.'); partners(true); }, 'Send')));
    $$('[data-yes], [data-no]').forEach(b => b.addEventListener('click', () => act(b, async () => { const y = 'yes' in b.dataset; await D.answer(b.dataset.yes || b.dataset.no, y); ctx.toast(y ? 'You are study partners now' : 'Request closed. They are not told.'); partners(true); })));
    $$('[data-end]').forEach(b => b.addEventListener('click', () => { if (!b.closest('.tg-out') && !confirm('End this study partnership? You will no longer see each other\'s week.')) return; act(b, async () => { await D.end(b.dataset.end); partners(true); }); }));
    $$('[data-target]').forEach(b => b.addEventListener('click', () => ask('Questions a week, both together', `<div class="row one"><div><label for="tr-n">Target</label><input id="tr-n" type="number" inputmode="numeric" min="10" max="2000" step="10" required value="${b.dataset.n}"></div></div>`, async f => { await D.target(b.dataset.target, +f.querySelector('#tr-n').value); partners(true); })));
    says(pairs.map(p => p.who)); tips();
    $$('[data-sit]').forEach(b => b.addEventListener('click', () => { want = { pair: b.dataset.sit }; if (sits && sits.last) kept.set({ seen: sits.last.id }); location.hash = '#community/sit'; }));
    $$('[data-in]').forEach(b => b.addEventListener('click', () => { ready(); act(b, async () => { const r = await D.sitJoin(b.dataset.in, kept.get().hold); toSeat(r.sit); location.hash = '#community/sit'; }); }));
    $$('[data-atlas]').forEach(a => a.addEventListener('click', () => { atlasOf = a.dataset.atlas; }));
    $$('canvas[data-plan]').forEach(c => PL.draw(c, { subject: c.dataset.plan, minutes: +c.dataset.m, pair: true, mine: 1, theirs: 1 }));
  }
  const says = ps => $$('[data-say]').forEach(b => b.addEventListener('click', () => { const p = ps.find(x => x && x.username === b.dataset.say); if (p) act(b, () => say(p)); }));

  // One small box that follows the pointer over a chart (or appears on focus and tap)
  function tips(scope) {
    const box = $('.tg'); if (!box) return; let t = box.querySelector(':scope > .tg-tip'); if (!t) { t = document.createElement('div'); t.className = 'tg-tip'; t.hidden = true; t.setAttribute('role', 'status'); box.append(t); }
    (scope || box).querySelectorAll('[data-tip]').forEach(g => {
      const show = () => { t.replaceChildren(...g.dataset.tip.split('|').map((x, i) => { const e = document.createElement(i ? 'span' : 'b'); e.textContent = x; return e; })); t.hidden = false; const r = g.getBoundingClientRect(), b = box.getBoundingClientRect(); t.style.left = Math.max(4, Math.min(b.width - t.offsetWidth - 4, r.left + r.width / 2 - b.left - t.offsetWidth / 2)) + 'px'; t.style.top = Math.max(0, r.top - b.top - t.offsetHeight - 8) + 'px'; };
      g.addEventListener('pointerenter', show); g.addEventListener('focus', show); g.addEventListener('click', show); ['pointerleave', 'blur'].forEach(e => g.addEventListener(e, () => { t.hidden = true; }));
    });
  }

  // ====================================================================== Study timer
  // Each member is a beam. Study time is the dose, and the plan being treated is the subject (plans.js draws it).
  const PL = window.ROAR_PLAN, RING = 42, FIELD = 33;   // sizes on the stage, in hundredths of its half-width
  const kept = { get() { try { return { hold: false, tone: true, minutes: 50, ...JSON.parse(localStorage.getItem('roar-sit') || '{}') }; } catch (e) { return { hold: false, tone: true, minutes: 50 }; } }, set(v) { try { localStorage.setItem('roar-sit', JSON.stringify({ ...kept.get(), ...v })); } catch (e) { } } };
  let want = {}, sound = null, awake = null;   // want: what another page asked the timer to begin with (pair, subject)
  const satFor = (p, s, now) => { if (!p || !p.joined_at) return 0; const e = Math.min(p.left_at ? Date.parse(p.left_at) : Infinity, Date.parse(s.ends_at), now); return Math.max(0, (e - Date.parse(p.joined_at)) / 1000 - p.held - (p.held_from ? Math.max(0, (e - Date.parse(p.held_from)) / 1000) : 0)); };
  const shareOf = (p, s, now) => Math.min(1, satFor(p, s, now) / (s.minutes * 60));
  const long = m => m < 60 ? plural(m, 'minute') : m % 60 ? hm(m) : plural(m / 60, 'hour');
  const nextUp = (s, m) => { const n = PL.next(s, m); return n ? `${n.name} after ${hm(n.left)} more.` : 'The plan is at its best.'; };
  const toSeat = s => { const m = s.people.find(p => p.me), k = kept.get(); seat.set({ topic: s.subject, ends_at: s.ends_at, sit: s.id, hold: m.hold, tone: k.tone, rang: false }); chip(); };
  // Sound has to be prepared while the member is pressing a button, or the browser keeps it silent
  const ready = () => { try { const A = window.AudioContext || window.webkitAudioContext; if (A) { sound = sound || new A(); sound.resume(); } } catch (e) { } };
  document.addEventListener('pointerdown', () => { if (!sound && ctx && uid && (seat.get() || {}).sit) ready(); });
  function tone() {
    try { [[0, 523.25], [.28, 659.25], [.56, 783.99]].forEach(([t, f]) => { const o = sound.createOscillator(), g = sound.createGain(), at = sound.currentTime + t; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.16, at + .03); g.gain.exponentialRampToValueAtTime(.001, at + 1.1); o.connect(g).connect(sound.destination); o.start(at); o.stop(at + 1.2); }); } catch (e) { }
  }
  async function keepAwake(on) {
    try { if (on && !awake && navigator.wakeLock) { awake = await navigator.wakeLock.request('screen'); awake.addEventListener('release', () => { awake = null; }); } else if (!on && awake) await awake.release(); } catch (e) { awake = null; }
  }
  // Away from My ROAR: the member's own beam stops, if they asked for that
  document.addEventListener('visibilitychange', () => {
    const s = ctx && uid && D && seat.get(); if (!s || !s.sit || !s.hold) return;
    D.sitHold(s.sit, document.hidden).then(() => { if (!document.hidden) document.dispatchEvent(new Event('roar-sit-back')); }).catch(e => console.warn(e));
    if (!document.hidden && Date.parse(s.ends_at) > Date.now()) keepAwake(true);
  });

  // The stage: the plan in the middle, the clock round it, and the members on the ring like gantry heads
  function stageFor(box, subject, base, them, dial) {
    const pair = !!them, R = dial ? 33.5 : RING, rad = d => d * Math.PI / 180, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, seeds = PL.seeds(subject);
    box.innerHTML = `<canvas class="st-plan" aria-hidden="true"></canvas>
      <svg class="st-ring" viewBox="-50 -50 100 100" aria-hidden="true">${Array.from({ length: 36 }, (_, i) => `<line class="${i % 6 ? '' : 'big'}" y1="-47.200" y2="${i % 6 ? -46 : -45.2}" transform="rotate(${i * 10})"/>`).join('')}<circle class="t" r="${RING}"/><circle class="go" r="${RING}" pathLength="1" stroke-dasharray="0 1" transform="rotate(-90)"/><g class="b1"><path class="w"/><path class="c"/></g><g class="b2"><path class="w"/><path class="c"/></g>${dial ? `<circle class="grab" r="${RING}"/>` : ''}</svg>
      ${dial ? '<div class="st-knob" role="slider" tabindex="0" aria-label="How long" aria-valuemin="10" aria-valuemax="180"></div>' : ''}
      <ul>${[me, them].map((p, i) => p ? `<li class="st-face ${i ? 'them' : 'you'}">${pic(p)}</li>` : '').join('')}</ul>`;
    photos(box);
    const cv = box.querySelector('canvas'), li = [box.querySelector('.you'), box.querySelector('.them')], beams = [box.querySelector('.b1'), box.querySelector('.b2')], iso = PL.iso(subject).map(v => v * FIELD), at = [null, null], run = [0, 0]; let last = '';
    // where a beam from this direction crosses the ring
    const cross = deg => { const c = Math.cos(rad(deg)), s = Math.sin(rad(deg)), b = iso[0] * c + iso[1] * s, t = -b + Math.sqrt(b * b - iso[0] ** 2 - iso[1] ** 2 + R * R); return [iso[0] + t * c, iso[1] + t * s]; };
    function put(i, deg) {
      at[i] = deg; const [x, y] = cross(deg); if (li[i]) { li[i].style.left = 50 + x + '%'; li[i].style.top = 50 + y + '%'; }
      const n = [-Math.sin(rad(deg)), Math.cos(rad(deg))], [lo, hi] = PL.span(subject, deg).map(v => v * FIELD), p = u => `${(iso[0] + n[0] * u).toFixed(2)} ${(iso[1] + n[1] * u).toFixed(2)}`;
      beams[i].querySelector('.w').setAttribute('d', seeds ? '' : `M${x.toFixed(2)} ${y.toFixed(2)}L${p(lo)}L${p(hi)}Z`); beams[i].querySelector('.c').setAttribute('d', `M${x.toFixed(2)} ${y.toFixed(2)}L${p(0)}`);
    }
    function turn(i, deg) {   // move round the ring, never across it
      if (at[i] === null || calm) return put(i, deg); const from = at[i], by = ((deg - from + 540) % 360) - 180; if (Math.abs(by) < .05) return;
      if (Math.abs(by) < 4) return put(i, deg);
      const id = ++run[i], t0 = performance.now(); (function go(t) { if (id !== run[i] || !box.isConnected) return; const k = Math.min(1, (t - t0) / 1500), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2; put(i, from + by * e); if (k < 1) requestAnimationFrame(go); })(t0);
    }
    const api = {
      box, plan(f, g, o = {}) { const key = [f.toFixed(3), g.toFixed(3), o.base ?? base, cv.clientWidth].join(); if (key === last) return; last = key; PL.draw(cv, { subject, minutes: o.base ?? base, pair, mine: f, theirs: g }); },
      clock(k) { box.querySelector('.go').setAttribute('stroke-dasharray', `${Math.max(0, Math.min(1, k)).toFixed(4)} 1`); },
      beam(i, f, on, off) { turn(i, PL.angle(subject, base, pair, i, f)); beams[i].classList.toggle('on', !!on); if (li[i]) li[i].classList.toggle('off', !!off); },
    };
    if (!pair) beams[1].remove();
    new ResizeObserver(() => { if (cv.isConnected) { const was = last; last = ''; if (was && api.redraw) api.redraw(); } }).observe(cv);
    return api;
  }

  async function sit(keep) {
    const h = await D.sitHome(); let skew = Date.parse(h.now) - Date.now(); const nowMs = () => Date.now() + skew;
    const mineOf = s => s.people.find(p => p.me), otherOf = s => s.people.find(p => !p.me), cur = h.current, over = !cur && h.last && !mineOf(h.last).left_at && kept.get().seen !== h.last.id ? h.last : null;
    const card = !cur && !over ? await D.card().catch(() => null) : null;
    const line = (s, live) => { const o = otherOf(s), when_ = Date.parse(s.starts_at) > nowMs(), left = Math.ceil((Date.parse(s.ends_at) - Math.max(nowMs(), Date.parse(s.starts_at))) / 6e4); return `<div class="tg-ask">${pic(o || me)}<div><b>${live ? s.host ? `Your sitting${o ? ' with ' + esc(first(o.display_name)) : ''} ${when_ ? 'starts soon' : 'has started'}` : `${esc(first(o && o.display_name))} ${when_ ? 'will be studying soon' : 'is studying now'}` : `${o ? 'With ' + esc(first(o.display_name)) : 'On your own'}, ${when(s.starts_at)}`}</b><small>${esc(s.subject)}${s.topic ? ', ' + esc(s.topic) : ''}. ${live && !when_ ? `${long(left)} left` : `${long(s.minutes)}${live ? `, from ${clock(s.starts_at)}` : ''}`}</small></div>
      <div class="tg-row">${live ? `<button type="button" class="btn btn-primary small" data-in="${esc(s.id)}">Sit down</button>` : ''}<button type="button" class="${live ? 'btn btn-glass small' : 'linklike'}" data-no="${esc(s.id)}">${live && !when_ ? 'Not now' : 'Call it off'}</button></div></div>`; };
    page('sit', head('Study timer', 'Set how long you want to study, alone or with a study partner. The minutes you sit are the dose, and they build a plan for the subject.') +
      (!cur && h.invites.length ? `<section class="tg-sec"><h2 class="sr-only">Open now</h2>${h.invites.map(s => line(s, true)).join('')}</section>` : '') +
      '<section class="th st" aria-label="Study timer"><div class="th-side st-side" id="st-side"></div><div class="st-stage" id="st-stage"></div></section>' +
      (!cur && h.planned.length ? `<section class="tg-sec"><h2>Planned</h2>${h.planned.map(s => line(s, false)).join('')}</section>` : '') +
      (!cur && h.gaps.length ? gapsHTML(h.gaps) : '') +
      `<p class="tg-key">Every sitting you finish is added to your <a href="#community/atlas">study atlas</a>. If you leave early, you can make up the missing minutes within 7 days. While you sit, your name and subject also show in the <a href="#community/hall">study hall</a>.</p>`, keep);
    const side = $('#st-side'), box = $('#st-stage'); clearInterval(timer);
    const redo = k => sit(k); if (cur && h.last) kept.set({ seen: h.last.id });   // a new sitting puts the last one away
    $$('[data-in]').forEach(b => b.addEventListener('click', () => { ready(); act(b, async () => { const r = await D.sitJoin(b.dataset.in, kept.get().hold); toSeat(r.sit); await redo(); }); }));
    $$('[data-no]').forEach(b => b.addEventListener('click', () => act(b, async () => { await D.sitLeave(b.dataset.no); await redo(true); })));
    gapsBind(redo);
    if (cur) live_(cur); else if (over) ended(over); else setup();

    // ------------------------------------------------ choose
    function setup() {
      const k = kept.get(), partnersOf = h.pairs, firstPair = want.pair && partnersOf.some(p => p.id === want.pair) ? want.pair : want.pair === '' ? '' : partnersOf.length ? partnersOf[0].id : '';
      let pair = firstPair, min = Math.max(10, Math.min(180, Math.round(k.minutes / 5) * 5)), subject = PL.subjects.includes(want.subject) ? want.subject : k.subject || (card && card.subjects.find(x => PL.subjects.includes(x))) || PL.subjects[0], later = false, st; want = {};
      const seg = (key, all, on) => `<div class="fl-seg th-len" role="group" data-key="st-${key}">${all.map(([v, l]) => `<button type="button" data-${key}="${esc(v)}" aria-pressed="${v === on}" class="${v === on ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>`;
      side.innerHTML = `<form id="st-form" class="st-form"><p class="st-min"><b id="st-n"></b> <span id="st-u"></span></p>
        <div class="st-pre" role="group" aria-label="Usual lengths">${[25, 50, 90, 120].map(n => `<button type="button" data-min="${n}">${n < 60 ? n + ' min' : hm(n)}</button>`).join('')}</div>
        <div class="st-two"><label for="st-sub">Subject<select id="st-sub">${opts(PL.subjects, subject)}</select></label><label for="st-top">Topic, if you like<input id="st-top" maxlength="60" placeholder="e.g. Volumes" autocomplete="off"></label></div>
        <fieldset><legend>With</legend>${partnersOf.length ? seg('pair', [...partnersOf.map(p => [p.id, first(p.who.display_name)]), ['', 'On my own']], pair) : '<p class="st-note">On your own. <a href="#community/partners">Find a study partner</a> to sit together.</p>'}</fieldset>
        <fieldset><legend>When</legend>${seg('when', [['now', 'Now'], ['later', 'Later']], 'now')}<div class="st-when" id="st-when" hidden><input type="date" id="st-d" aria-label="Day" min="${today()}" max="${day(Date.now() + 13 * 864e5)}" value="${day(Date.now() + 36e5)}"><input type="time" id="st-t" aria-label="Time" value="${new Date(Date.now() + 36e5).toLocaleTimeString('en-GB', { hour: '2-digit', ...TZ }).slice(0, 2)}:00"></div></fieldset>
        <label class="st-check"><input type="checkbox" id="st-hold"${k.hold ? ' checked' : ''}><span>Stop my time when I leave My ROAR<small>The screen stays on. Reading in the Academy counts, other apps don't. Leave this off if you study from a book.</small></span></label>
        <label class="st-check"><input type="checkbox" id="st-tone"${k.tone ? ' checked' : ''}><span>Play a short tone at the end</span></label>
        <button class="btn hm-start" id="st-go"></button></form>`;
      const them = () => (partnersOf.find(p => p.id === pair) || {}).who, base = () => { const p = partnersOf.find(x => x.id === pair); return ((p ? p.by : h.mine.by) || {})[subject] || 0; };
      const words = () => { $('#st-n').textContent = min % 60 && min > 60 ? `${Math.floor(min / 60)} h ${min % 60}` : min >= 60 ? min / 60 : min; $('#st-u').textContent = min > 60 && min % 60 ? 'min' : min >= 60 ? min === 60 ? 'hour' : 'hours' : 'minutes'; $('#st-go').textContent = later ? them() ? `Ask ${first(them().display_name)}` : 'Plan it' : 'Sit down';
        $$('[data-min]').forEach(b => b.classList.toggle('on', +b.dataset.min === min)); const kn = box.querySelector('.st-knob'), a = min * 2 * Math.PI / 180; if (kn) { kn.style.left = 50 + RING * Math.sin(a) + '%'; kn.style.top = 50 - RING * Math.cos(a) + '%'; kn.setAttribute('aria-valuenow', min); kn.setAttribute('aria-valuetext', long(min)); } if (st) st.clock(min / 180); };
      const set = n => { min = Math.max(10, Math.min(180, n)); words(); };
      function build() {
        st = stageFor(box, subject, base(), them(), true); st.redraw = () => st.plan(1, them() ? 1 : 0); st.redraw(); st.beam(0, 0); if (them()) st.beam(1, 0); words();
        const knob = box.querySelector('.st-knob'), grab = box.querySelector('.grab'); let on = false;
        const move = e => { const r = box.getBoundingClientRect(), a = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) * 180 / Math.PI + 360) % 360, n = Math.round(a / 10) * 5; if (on && Math.abs(n - min) > 90) return; set(n); };
        [knob, grab].forEach(el => { el.addEventListener('pointerdown', e => { on = el === knob; move(e); on = true; el.setPointerCapture(e.pointerId); if (el === grab) e.preventDefault(); }); el.addEventListener('pointermove', e => { if (on) move(e); }); ['pointerup', 'pointercancel'].forEach(x => el.addEventListener(x, () => { on = false; })); });
        knob.addEventListener('keydown', e => { const by = { ArrowUp: 5, ArrowRight: 5, ArrowDown: -5, ArrowLeft: -5, PageUp: 30, PageDown: -30, Home: -999, End: 999 }[e.key]; if (by) { e.preventDefault(); set(min + by); } });
      }
      build();
      $$('[data-min]').forEach(b => b.addEventListener('click', () => set(+b.dataset.min)));
      $('#st-sub').addEventListener('change', e => { subject = e.target.value; build(); });
      const choose = (key, fn) => $$(`[data-${key}]`).forEach(b => b.addEventListener('click', () => { $$(`[data-${key}]`).forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); fn(b.dataset[key]); }));
      choose('pair', v => { pair = v; build(); }); choose('when', v => { later = v === 'later'; $('#st-when').hidden = !later; words(); });
      $('#st-form').addEventListener('submit', e => { e.preventDefault(); ready(); act($('#st-go'), async () => {
        const hold = $('#st-hold').checked, at = later ? new Date(`${$('#st-d').value}T${$('#st-t').value}:00+05:30`) : null; if (later && (isNaN(at) || at < Date.now() + 18e4)) throw new Error('Choose a time in the future.');
        kept.set({ hold, tone: $('#st-tone').checked, minutes: min, subject });
        const r = await D.sitStart({ subject, minutes: min, pair: pair || null, topic: $('#st-top').value.trim() || null, starts: at ? at.toISOString() : null, hold });
        if (at) ctx.toast(them() ? `Planned. We've told ${first(them().display_name)}.` : 'Planned. You will get a reminder.'); else toSeat(r.sit);
        await redo();
      }); });
    }

    // ------------------------------------------------ running
    function live_(s0) {
      let s = s0; const o = otherOf(s), st = stageFor(box, s.subject, s.base, o), t0 = () => Date.parse(s.starts_at), t1 = Date.parse(s.ends_at);
      side.innerHTML = `<p class="th-k">${o ? `With ${esc(first(o.display_name))}` : 'On your own'}${s.makes_up ? ', making up missed minutes' : ''}</p><h2>${esc(s.subject)}${s.topic ? `<small>${esc(s.topic)}</small>` : ''}</h2>
        <p class="st-min" role="timer"><b id="st-n"></b> <span id="st-u"></span></p>${o ? '<p class="st-them" id="st-them" role="status"></p>' : ''}<p class="st-note" id="st-me" role="status" hidden></p>
        <div class="tg-row"><a class="btn hm-start" href="#academy">Open the library</a><a class="btn hm-q" href="#academy/quiz">Practise questions</a></div><p class="st-note">${esc(PL.name(s.subject, s.base))}. ${nextUp(s.subject, s.base)}</p><button type="button" class="linklike" id="st-leave">Leave early</button>`;
      $('#st-leave').addEventListener('click', e => { const left = Math.max(5, Math.ceil(s.minutes - satFor(mineOf(s), s, nowMs()) / 60)), young = satFor(mineOf(s), s, nowMs()) < 120; if (!young && !s.makes_up && !confirm(`Leave now? You can make up the missing ${plural(left, 'minute')} within 7 days.`)) return; act(e.target, async () => { await D.sitLeave(s.id); seat.set(null); chip(); keepAwake(false); await redo(); }); });
      if (mineOf(s).hold) keepAwake(true);
      let told = '', n = 0, fresh = 0;
      const tick = () => {
        const now = nowMs(), a = mineOf(s), b = otherOf(s), begun = now >= t0(), f = shareOf(a, s, now), g = b ? shareOf(b, s, now) : 0, here = x => x && x.joined_at && !x.left_at;
        $('#st-n').textContent = mmss(begun ? t1 - now : t0() - now); $('#st-u').textContent = begun ? `left, until ${clock(s.ends_at)}` : 'until it starts';
        st.clock((now - t0()) / (t1 - t0())); st.beam(0, f, begun && !a.held_from); if (b) st.beam(1, g, begun && here(b) && !b.held_from, !here(b) || b.held_from);
        if (now - fresh > 4000) { fresh = now; st.plan(f, g); }
        if (b) { const w = b.left_at ? `${first(b.display_name)} left after ${hm(Math.max(1, Math.round(satFor(b, s, now) / 60)))}.` : b.declined ? `${first(b.display_name)} can't join this time.` : !b.joined_at ? `${first(b.display_name)} hasn't sat down yet. We've told them.` : b.held_from ? `${first(b.display_name)} is away. Their beam is off until they are back.` : `${first(b.display_name)} is here.`; if (w !== told) { told = w; $('#st-them').textContent = w; $('#st-them').classList.toggle('on', !!here(b) && !b.held_from); } }
        const lost = Math.round(a.held / 60); $('#st-me').hidden = !lost; if (lost) $('#st-me').textContent = `${plural(lost, 'minute')} away so far, not counted.`;
      };
      st.redraw = () => { fresh = 0; tick(); }; tick();
      const look = async () => { try { const r = await D.sitView(s.id); if (!box.isConnected) return; s = r.sit; skew = Date.parse(r.now) - Date.now(); fresh = 0; tick(); } catch (e) { console.warn(e); } };
      const back = () => box.isConnected ? look() : document.removeEventListener('roar-sit-back', back); document.addEventListener('roar-sit-back', back);
      timer = setInterval(() => {
        if (!box.isConnected) return clearInterval(timer);
        if (nowMs() > t1 + 1200) { clearInterval(timer); keepAwake(false); return redo(true).catch(e => ctx.fail(e)); }
        tick(); if (!document.hidden && ++n % (o ? 12 : 60) === 0) look();
      }, 1000);
    }

    // ------------------------------------------------ finished
    function ended(s) {
      const o = otherOf(s), a = mineOf(s), g = o ? shareOf(o, s, nowMs()) : 0, f = shareOf(a, s, nowMs()), both = o && o.joined_at && !o.left_at && satFor(o, s, nowMs()) >= .9 * (Date.parse(s.ends_at) - Date.parse(o.joined_at)) / 1000, pr = o && h.pairs.find(p => p.id === s.pair_id), nowMin = ((o && both && pr ? pr.by : h.mine.by) || {})[s.subject] || 0, up = s.done && PL.level(nowMin) > PL.level(s.base) && (!o || both), sat = Math.round(s.sat / 60);
      const st = stageFor(box, s.subject, s.base, o); st.clock(1); st.beam(0, .999); if (o) st.beam(1, g ? Math.min(.999, g) : 0, false, !o.joined_at || !!o.left_at); st.redraw = () => st.plan(f, g, up ? { base: nowMin } : {});
      box.classList.add('done');
      side.innerHTML = `<p class="th-k">${s.done ? 'Sitting finished' : 'Sitting over'}</p><h2>${s.done ? `${long(sat)} of ${esc(s.subject)}${both ? ` with ${esc(first(o.display_name))}` : ''}` : `${sat} of ${long(s.minutes)} counted`}</h2>
        <p class="st-note">${s.done ? `${o && !both ? `${esc(first(o.display_name))} ${g ? 'was there for part of it' : 'couldn\'t join'}, so it goes into your own atlas. ` : ''}${both ? 'Your shared' : 'Your'} ${esc(s.subject)} plan now has ${hm(nowMin)}${up ? ` and has moved up to <b>${esc(PL.name(s.subject, nowMin))}</b>` : ''}. ${nextUp(s.subject, nowMin)}` : s.gap ? `You were away for part of it. Make up the other ${plural(s.gap, 'minute')} within 7 days and the sitting counts in full.` : 'You were away for part of it.'}</p>
        <div class="tg-row">${s.done ? '<button type="button" class="btn hm-start" id="st-again">Sit again</button>' : s.gap ? `<button type="button" class="btn hm-start" data-gap="${esc(s.id)}">Make up ${plural(s.gap, 'minute')}</button><button type="button" class="btn hm-q" id="st-again">New sitting</button>` : '<button type="button" class="btn hm-start" id="st-again">New sitting</button>'}${s.done ? '<a class="btn hm-q" href="#community/atlas">See your atlas</a>' : ''}</div>
        <div class="tg-row">${s.done ? '<button type="button" class="linklike" id="st-pic">Save the picture</button>' : ''}${o ? `<button type="button" class="linklike" data-say="${esc(o.username)}">Message ${esc(first(o.display_name))}</button>` : ''}</div>`;
      $('#st-again').addEventListener('click', () => { kept.set({ seen: s.id }); want = { pair: s.pair_id || '', subject: s.subject }; redo(true); });
      if ($('#st-pic')) $('#st-pic').addEventListener('click', e => act(e.target, async () => { await savePicture(s, sat, nowMin, !!both, up ? nowMin : s.base, f, g); e.target.disabled = false; }));
      gapsBind(redo); says([o]);
      // the last of the dose goes in, and a better plan takes over if this sitting earned one
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; if (calm) return st.redraw(); const T0 = performance.now(), from = Math.max(0, f - .3), fromG = Math.max(0, g - .3);
      (function go(t) { if (!box.isConnected) return; const k = Math.min(1, (t - T0) / 1600), e = 1 - (1 - k) ** 3; st.plan(from + (f - from) * e, fromG + (g - fromG) * e); if (k < 1) return requestAnimationFrame(go); if (up) setTimeout(() => box.isConnected && st.redraw(), 500); })(T0);
    }
  }
  async function savePicture(s, sat, total, both, base, f, g) {
    await document.fonts.ready; const c = document.createElement('canvas'), W = 1080, H = 1350; c.width = W; c.height = H; const x = c.getContext('2d'), p = document.createElement('canvas');
    PL.draw(p, { subject: s.subject, minutes: base, pair: s.people.length > 1, mine: f, theirs: g, size: 860 });
    x.fillStyle = '#0B1437'; x.fillRect(0, 0, W, H); x.drawImage(p, 110, 110); x.fillStyle = '#fff'; x.textAlign = 'center';
    const font = (w, px) => { x.font = `${w} ${px}px "IBM Plex Sans", system-ui, sans-serif`; }; font(700, 62); x.fillText(`${long(sat)} of ${s.subject}`, W / 2, 1090, W - 120);
    font(400, 34); x.fillStyle = '#C5D0EC'; x.fillText(`${both ? 'With a study partner. ' : ''}${PL.name(s.subject, base)}, ${hm(total)} in all`, W / 2, 1146, W - 120); font(700, 34); x.fillStyle = '#fff'; x.fillText('ROAR', W / 2, 1252); font(400, 26); x.fillStyle = '#C5D0EC'; x.fillText('roarin.org', W / 2, 1290);
    const b = new Blob([Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), q => q.charCodeAt(0))], { type: 'image/png' }), a = document.createElement('a');   // toBlob can wait for seconds in a page that is not in front
    a.href = URL.createObjectURL(b); a.download = `roar-${s.subject.toLowerCase().replace(/[^a-z]+/g, '-')}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  // Minutes left over from sittings somebody had to leave
  const gapsHTML = gs => `<section class="tg-sec"><h2>Minutes to make up</h2><ul class="tg-list st-gaps">${gs.map(x => `<li><div><b>${esc(x.subject)}${x.topic ? ', ' + esc(x.topic) : ''}</b><small>${plural(x.gap, 'minute')} missing after ${plural(x.sat, 'minute')}. Open until ${ctx.fmt(day(x.until))}.</small></div><button type="button" class="btn btn-glass small" data-gap="${esc(x.id)}"${x.back ? ' data-back="1"' : ''}>${x.back ? 'Go back in' : `Make up ${plural(x.gap, 'minute')}`}</button></li>`).join('')}</ul></section>`;
  const gapsBind = redo => $$('[data-gap]:not([data-b])').forEach(b => { b.dataset.b = 1; b.addEventListener('click', () => { ready(); act(b, async () => { const r = b.dataset.back ? await D.sitJoin(b.dataset.gap, kept.get().hold) : await D.sitStart({ makes_up: b.dataset.gap, hold: kept.get().hold }); toSeat(r.sit); if (/^#community\/sit/.test(location.hash)) await redo(); else location.hash = '#community/sit'; }); }); });

  // ====================================================================== Study atlas
  let atlasOf = '';
  async function atlas(keep) {
    const [h, card] = await Promise.all([D.sitHome(), D.card().catch(() => null)]), pr = h.pairs.find(p => p.id === atlasOf); if (!pr) atlasOf = '';
    const set = pr || h.mine, by = set.by || {}, begun = PL.subjects.filter(s => by[s] != null).length, mineCard = (card && card.subjects) || [];
    page('atlas', head('Study atlas', 'One plan for each subject. Every sitting you finish adds to it, and the plan improves with the hours: two fields, four fields, IMRT, then arc therapy.') +
      `<div class="tg-row at-top">${h.pairs.length ? `<div class="fl-seg" role="group" aria-label="Whose atlas" data-key="at-of">${[['', 'Mine'], ...h.pairs.map(p => [p.id, `With ${first(p.who.display_name)}`])].map(([v, l]) => `<button type="button" data-of="${esc(v)}" aria-pressed="${v === atlasOf}" class="${v === atlasOf ? 'on' : ''}">${esc(l)}</button>`).join('')}</div>` : ''}<p>${set.n ? `<b>${plural(set.n, 'sitting')}</b>, ${hm(set.minutes)}. ${begun} of ${PL.subjects.length} subjects started.` : pr ? `No sitting finished with ${esc(first(pr.who.display_name))} yet.` : 'No sitting finished yet. Pick a subject to start.'}</p></div>` +
      `<ul class="at-grid">${PL.subjects.map(s => { const m = by[s], n = m != null && PL.next(s, m); return `<li><button type="button" data-sub="${esc(s)}" class="${m == null ? 'none' : ''}"><em><canvas aria-hidden="true"></canvas></em><span><b>${esc(s)}</b><small>${m == null ? mineCard.includes(s) ? 'On your card, not started' : 'Not started' : `${hm(m)}. ${esc(PL.name(s, m))}`}</small>${m != null ? `<i title="${n ? esc(nextUp(s, m)) : ''}"><b style="width:${n ? Math.max(4, Math.round(n.part * 100)) : 100}%"></b></i><small class="at-next">${nextUp(s, m)}</small>` : ''}</span></button></li>`; }).join('')}</ul>` +
      (h.gaps.length ? gapsHTML(h.gaps) : '') +
      (h.recent.length && !pr ? `<section class="tg-sec"><h2>Your last sittings</h2><ul class="tg-list">${h.recent.map(x => `<li><div><b>${esc(x.subject)}${x.topic ? ', ' + esc(x.topic) : ''}</b><small>${when(x.at)}${x.with ? `. With ${who(x.with)}` : ''}${x.makes_up ? '. Made up missed minutes' : ''}</small></div><span class="${x.counted ? 'tg-ok' : 'muted'}">${x.counted ? hm(Math.max(1, x.sat)) : `${x.sat} of ${hm(x.minutes)}`}</span></li>`).join('')}</ul></section>` : '') +
      '<p class="tg-key">Only you see your atlas. A shared one is seen by the two of you and counts sittings you both finished. The drawings are simplified and are not treatment plans.</p>', keep);
    $$('[data-of]').forEach(b => b.addEventListener('click', () => { atlasOf = b.dataset.of; atlas(true); }));
    const paint = () => $$('.at-grid button').forEach(b => { const m = by[b.dataset.sub]; PL.draw(b.querySelector('canvas'), { subject: b.dataset.sub, minutes: m || 0, pair: !!pr, mine: m == null ? 0 : 1, theirs: m != null && pr ? 1 : 0 }); });
    paint(); const g = $('.at-grid'); let w = g.clientWidth; new ResizeObserver(() => { if (g.isConnected && Math.abs(g.clientWidth - w) > 20) { w = g.clientWidth; paint(); } }).observe(g);
    $$('[data-sub]').forEach(b => b.addEventListener('click', () => { want = { subject: b.dataset.sub, pair: atlasOf }; if (h.last) kept.set({ seen: h.last.id }); location.hash = '#community/sit'; }));
    gapsBind(() => atlas(true));
  }

  // ====================================================================== Study hall
  const seat = { get() { try { const s = JSON.parse(localStorage.getItem('roar-hall') || 'null'); return s && s.uid === uid && Date.parse(s.ends_at) > Date.now() - 6e5 ? s : null; } catch (e) { return null; } }, set(v) { try { if (v) localStorage.setItem('roar-hall', JSON.stringify({ ...v, uid })); else localStorage.removeItem('roar-hall'); } catch (e) { } } };
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  let topicWas = '';
  async function hall() {
    let [v, ups] = await Promise.all([D.hall(), D.meetups().catch(() => [])]), skew = Date.parse(v.now) - Date.now(), len = 25;
    const plans = ups.filter(m => m.kind === 'study');
    page('hall', head('Study hall', 'Sit down for 25 or 50 minutes and study beside colleagues across India. Everyone sees who is here and what they are reading.') +
      `<section class="th" aria-label="Study hall"><div class="th-side" id="th-side"></div><div class="th-stage" id="th-stage"></div></section>
      <p class="th-day" id="th-day"></p>
      <section class="tg-sec"><div class="hub-h"><h2>Planned sittings</h2><button type="button" class="btn btn-glass small" id="th-plan">Plan a sitting</button></div>
        ${plans.length ? `<ul class="tg-ups">${plans.map(up).join('')}</ul>` : '<p class="muted">Nobody has planned one yet. Say when you will be studying, and others can join you at that time.</p>'}</section>`);
    const mine = () => v.here.find(h => h.me), nowMs = () => Date.now() + skew;
    function side(done) {
      const m = mine(), box = $('#th-side');
      if (m && m.sit) { box.innerHTML = `<p class="th-k">You are in a sitting</p><h2>${esc(m.topic)}</h2><p class="th-s">Until ${clock(m.ends_at)}.</p><a class="btn hm-start" href="#community/sit">Open the study timer</a>`; return; }
      if (m) {
        box.innerHTML = `<p class="th-k">You are studying</p><h2>${esc(m.topic)}</h2><p class="th-s">Until ${clock(m.ends_at)}. You can open your notes or questions; the clock stays with you.</p><div class="tg-row"><a class="btn hm-start" href="#academy">Open the library</a><a class="btn hm-q" href="#academy/quiz">Practise questions</a></div><button type="button" class="linklike" id="th-go">Leave early</button>`;
        $('#th-go').addEventListener('click', e => act(e.target, async () => { await D.leave(); seat.set(null); await load(); side(); }));
        return;
      }
      box.innerHTML = `<h2>${done ? 'Session finished. Well done.' : 'What will you study?'}</h2>${done ? '<p class="th-s">Take five minutes, then sit down again.</p>' : ''}<form id="th-form"><input id="th-topic" list="th-topics" maxlength="80" minlength="2" required aria-label="What will you study?" placeholder="e.g. Cervix, GEC-ESTRO volumes" value="${esc(topicWas)}" autocomplete="off"><datalist id="th-topics">${SUBJECTS.map(s => `<option value="${s}">`).join('')}</datalist>
        <div class="tg-row"><div class="fl-seg th-len" role="group" aria-label="Length" data-key="th-len">${[25, 50].map(n => `<button type="button" data-len="${n}" aria-pressed="${n === len}" class="${n === len ? 'on' : ''}">${n} minutes</button>`).join('')}</div><button class="btn hm-start">Sit down</button></div></form><p class="th-s">For another length, or to sit with a study partner, use the <a href="#community/sit">study timer</a>.</p>`;
      $$('[data-len]').forEach(b => b.addEventListener('click', () => { len = +b.dataset.len; $$('[data-len]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); }));
      $('#th-form').addEventListener('submit', e => { e.preventDefault(); act(e.submitter, async () => { topicWas = $('#th-topic').value.trim(); const s = await D.sit(topicWas, len); seat.set(s); chip(); await load(); side(); }); });
    }
    function stage() {
      const box = $('#th-stage'); if (!box) return; const all = [...v.here].filter(h => Date.parse(h.ends_at) > nowMs()), m = all.find(h => h.me), rest = all.filter(h => !h.me), others = rest.slice(0, 10);
      const spot = i => { const n = others.length, a = (i / n) * 2 * Math.PI - Math.PI / 2 + (n % 2 ? 0 : Math.PI / n); return [50 + 36 * Math.cos(a), 47 + 36 * Math.sin(a)]; };
      if (!box.firstChild) box.innerHTML = `<svg class="th-iso" viewBox="-420 -420 840 840" aria-hidden="true">${F.rosette(330)}</svg><svg class="th-orbit" viewBox="-100 -100 200 200" aria-hidden="true"><circle r="72"/><g><circle class="dot" cx="0" cy="-72" r="2.300"/></g></svg><div class="th-mid" role="timer"></div><ul></ul>`;
      const left = m ? Date.parse(m.ends_at) - nowMs() : 0, whole = m ? Date.parse(m.ends_at) - Date.parse(m.started_at) : 1;
      box.querySelector('.th-mid').innerHTML = m ? `<svg viewBox="-50 -50 100 100" aria-hidden="true"><circle r="46"/><circle class="go" r="46" pathLength="1" stroke-dasharray="${Math.max(0, 1 - left / whole).toFixed(4)} 1" transform="rotate(-90)"/></svg><b>${mmss(left)}</b><small>left</small>` : `<b>${all.length}</b><small>${all.length ? 'here now' : 'nobody here yet'}</small>`;
      const ul = box.querySelector('ul'), sig = others.map(o => o.id + o.started_at).join();
      if (ul.dataset.sig !== sig) {
        ul.dataset.sig = sig;
        ul.innerHTML = others.map((o, i) => { const [x, y] = spot(i); return `<li style="left:${x.toFixed(2)}%;top:${y.toFixed(2)}%;--d:${i * 60}ms"><button type="button" data-u="${esc(o.id)}" aria-label="${esc(o.display_name)}, ${esc(o.topic)}">${pic(o, 'th-av')}<span><b>${esc(first(o.display_name))}</b><small>${esc(o.topic)}</small></span></button></li>`; }).join('');
        ul.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const o = others.find(z => z.id === b.dataset.u), img = b.querySelector('img'); F.personCard({ name: o.display_name, role: o.stage || 'ROAR member', place: o.institution, note: `Studying ${o.topic}, until ${clock(o.ends_at)}`, photo: img && img.src, profile: '#community/u/' + encodeURIComponent(o.username), message: () => say(o) }, b); }));
        photos(ul);
      }
      ul.querySelectorAll('button').forEach(b => { const o = others.find(z => z.id === b.dataset.u); if (o) b.style.setProperty('--p', Math.min(1, (nowMs() - Date.parse(o.started_at)) / (Date.parse(o.ends_at) - Date.parse(o.started_at))).toFixed(3)); });
      $('#th-day').textContent = [rest.length > 10 ? `Also here: ${rest.slice(10).map(o => o.display_name).join(', ')}.` : '', v.today.people ? `Today: ${plural(v.today.people, 'member')}, ${hm(v.today.minutes)} of study in the hall.` : '', v.mine.week ? `You this week: ${hm(v.mine.week)}.` : ''].filter(Boolean).join(' ');
    }
    async function load() { v = await D.hall(); skew = Date.parse(v.now) - Date.now(); stage(); }
    const m0 = mine(); if (m0 && m0.sit) topicWas = ''; else if (m0) { topicWas = m0.topic; seat.set({ topic: m0.topic, ends_at: m0.ends_at }); } else if (seat.get() && Date.parse(seat.get().ends_at) > nowMs()) seat.set(null);
    side(); stage(); ups_(plans, () => hall());
    $('#th-plan').addEventListener('click', () => planDialog({ kind: 'study' }, () => hall()));
    let n = 0; clearInterval(timer);
    timer = setInterval(async () => {
      if (!$('#th-stage')) return clearInterval(timer);
      const m = mine(); if (m && Date.parse(m.ends_at) <= nowMs()) { if (!m.sit) seat.set(null); await load().catch(() => { }); side(!m.sit); if (!m.sit) ctx.toast('Session finished'); return; }
      stage(); if (++n % 20 === 0 && !document.hidden) load().catch(() => { });
    }, 1000);
  }
  // While a session runs, a small clock stays in the corner on the other pages
  function chip() {
    let el = document.getElementById('th-chip'); const s = uid && seat.get();
    clearInterval(chip.t);
    const draw = () => {
      const cur = seat.get(), to = cur && cur.sit ? '#community/sit' : '#community/hall', here = location.hash.startsWith(to);
      if (!cur || !document.getElementById('portal-root')) { if (el) el.remove(); el = null; clearInterval(chip.t); return; }
      if (!el) { el = document.createElement('a'); el.id = 'th-chip'; document.body.append(el); }
      el.href = to;
      el.hidden = here; const left = Date.parse(cur.ends_at) - Date.now(), done = left <= 0;
      el.classList.toggle('done', done); const t = done ? cur.sit ? 'Sitting finished' : 'Session finished' : mmss(left), w = done ? cur.sit ? 'See your plan' : 'Back to the hall' : cur.topic;
      if (done && cur.sit && !cur.rang) { seat.set({ ...cur, rang: true }); if (cur.tone && left > -9e4) tone(); }
      if (el.dataset.t !== t) { el.dataset.t = t; el.innerHTML = `<b>${t}</b><span>${esc(w)}</span>`; el.setAttribute('aria-label', done ? `${t}. ${w}` : `${cur.sit ? 'Study timer' : 'Study hall'}: ${Math.ceil(left / 6e4)} minutes left`); }
      if (done && here) seat.set(null);
    };
    if (s) { draw(); chip.t = setInterval(draw, 1000); } else if (el) el.remove();
  }

  // ====================================================================== Meet-ups
  const keyOf = m => m.conference_id ? 'c-' + m.conference_id : m.event_id ? 'e-' + m.event_id : m.key || null;
  const span = m => m.ends_on && m.ends_on !== m.starts_on ? `${ctx.fmt(m.starts_on)} to ${ctx.fmt(m.ends_on)}` : ctx.fmt(m.starts_on);
  const dayBox = d => { const x = new Date(d); return `<span class="hm-day"><b>${x.toLocaleDateString('en-IN', { day: 'numeric', ...TZ })}</b>${x.toLocaleDateString('en-IN', { month: 'short', ...TZ })}</span>`; };
  function up(m) {   // one meet-up or planned sitting
    const inIt = m.people.some(p => p.user_id === uid), host = m.host_id === uid, full = m.places && m.people.length >= m.places && !inIt, ppl = m.people.map(p => p.who).filter(Boolean);
    return `<li class="tg-up"${m.kind === 'study' ? '' : ' data-day="1"'}>${m.kind === 'study' ? `<span class="tg-at">${F.svg('M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', 22)}</span>` : dayBox(m.starts_at)}
      <div><b>${esc(m.title)}</b><small>${[when(m.starts_at), m.place, m.city].filter(Boolean).map(esc).join(' · ')}</small>${m.note ? `<p>${esc(m.note)}</p>` : ''}
        <p class="tg-by">${faces(ppl)}<span>${host ? 'Arranged by you' : `Arranged by ${who(m.host)}`}${m.places ? `. ${m.people.length} of ${m.places} places taken` : `. ${plural(m.people.length, 'person', 'people')}`}</span></p></div>
      ${host ? `<button type="button" class="btn btn-glass small" data-off="${esc(m.id)}">Cancel it</button>` : `<button type="button" class="btn ${inIt ? 'btn-glass' : 'btn-primary'} small" data-join="${esc(m.id)}" data-on="${inIt ? '' : 1}"${full ? ' disabled' : ''}>${inIt ? 'Can\'t come' : full ? 'Full' : m.kind === 'study' ? 'I\'ll be there too' : 'Join'}</button>${ctx.isFounder ? `<button type="button" class="linklike" data-off="${esc(m.id)}">Remove</button>` : ''}`}</li>`;
  }
  function ups_(all, redraw) {
    $$('[data-join]').forEach(b => b.addEventListener('click', () => act(b, async () => { await D.join(b.dataset.join, !!b.dataset.on); ctx.toast(b.dataset.on ? 'You\'re in. We\'ve told the host.' : 'Taken off the list'); redraw(); })));
    $$('[data-off]').forEach(b => b.addEventListener('click', () => { if (confirm('Cancel this? Everyone who joined will be told.')) act(b, async () => { await D.cancel(b.dataset.off); ctx.toast('Cancelled'); redraw(); }); }));
  }
  function planDialog(o, done) {
    const study = o.kind === 'study', soon = new Date(Date.now() + 36e5), base = o.date || day(soon), at = o.date ? '19:30' : soon.toLocaleTimeString('en-GB', { hour: '2-digit', ...TZ }).slice(0, 2) + ':00';
    ask(study ? 'Plan a sitting' : 'Arrange a meet-up', `
      <div class="row one"><div><label for="pl-t">${study ? 'What will you study?' : 'What is it?'}</label><input id="pl-t" required minlength="3" maxlength="120" placeholder="${study ? 'e.g. GU trials, then questions' : 'e.g. Dinner on the first evening'}"></div></div>
      <div class="row"><div><label for="pl-d">Date</label><input id="pl-d" type="date" required min="${today()}" value="${base}"></div><div><label for="pl-h">${study ? 'Time' : 'Time at the venue'}</label><input id="pl-h" type="time" required value="${at}"></div></div>
      ${study ? '<p class="hint">Everyone who joins gets a notification about ten minutes before.</p>' : `<div class="row"><div><label for="pl-p">Where</label><input id="pl-p" required maxlength="160" placeholder="e.g. Hotel lobby, main venue"></div><div><label for="pl-n">Places, you included (optional)</label><input id="pl-n" type="number" inputmode="numeric" min="2" max="200"></div></div>
      ${o.key ? '' : '<div class="row one"><div><label for="pl-c">City</label><input id="pl-c" required maxlength="80"></div></div>'}
      <div class="row one"><div><label for="pl-x">Anything else (optional)</label><textarea id="pl-x" rows="2" maxlength="500"></textarea></div></div>${o.key ? '<p class="hint">Members who are going will get a notification.</p>' : ''}`}`,
    async f => { const q = s => { const e = f.querySelector(s); return e ? e.value.trim() : ''; }; const starts = `${q('#pl-d')}T${q('#pl-h')}:00+05:30`; if (Date.parse(starts) < Date.now() + 3e5) throw new Error('Choose a time in the future.');
      await D.addMeetup({ kind: study ? 'study' : 'meet', key: o.key || null, title: q('#pl-t'), starts_at: new Date(starts).toISOString(), place: q('#pl-p') || null, city: q('#pl-c') || o.city || null, places: +q('#pl-n') || null, note: q('#pl-x') || null }); ctx.toast(study ? 'Planned. Others can join you.' : 'Arranged. Others can join.'); done(); }, study ? 'Plan it' : 'Arrange it');
  }
  async function meet(arg) {
    const [ms, gs, ups] = await Promise.all([D.meetings(), D.going(), D.meetups()]);
    if (arg) { const m = ms.find(x => x.key === arg); if (m) return meeting(m, gs.filter(g => keyOf(g) === arg && g.who), ups.filter(u => keyOf(u) === arg)); }
    const at = k => gs.filter(g => keyOf(g) === k && g.who), local = ups.filter(u => u.kind === 'meet' && !keyOf(u));
    page('meet', head('Meet-ups', 'See which members are going to a conference or event. Share a room, travel together, or meet for dinner.') +
      `<section class="tg-sec"><h2 class="sr-only">Conferences and events</h2>${ms.length ? `<ul class="tg-ups">${ms.map(m => { const g = at(m.key), mine = g.some(x => x.user_id === uid), n = ups.filter(u => keyOf(u) === m.key).length; return `<li class="tg-up">${dayBox(m.starts_on)}<div><b><a href="#community/meet/${esc(m.key)}">${esc(m.name)}</a></b><small>${[span(m), m.place].filter(Boolean).map(esc).join(' · ')}${m.roar ? ' ' + tag('ROAR event', 'tag-roar') : ''}</small>
          <p class="tg-by">${faces(g.map(x => x.who))}<span>${g.length ? `${plural(g.length, 'member')} going` : 'Nobody has said they are going yet'}${n ? `. ${plural(n, 'meet-up')} arranged` : ''}</span></p></div>${mine ? `<a class="btn btn-glass small" href="#community/meet/${esc(m.key)}">You're going</a>` : `<button type="button" class="btn btn-primary small" data-go="${esc(m.key)}">I'm going</button>`}</li>`; }).join('')}</ul>` : '<p class="muted">No conferences or events are listed at the moment.</p>'}
        <p class="tg-key">Something missing? <a href="#careers">Tell the Founders' Council</a> and they will add it.</p></section>
      <section class="tg-sec"><div class="hub-h"><h2>Meet-ups in your city</h2><button type="button" class="btn btn-glass small" id="mu-new">Arrange a meet-up</button></div>${local.length ? `<ul class="tg-ups">${local.map(up).join('')}</ul>` : '<p class="muted">None yet. Coffee after a CME, a contouring evening, a walk: anything that brings colleagues in one city together.</p>'}</section>`);
    $$('[data-go]').forEach(b => b.addEventListener('click', () => act(b, async () => { await D.setGoing(b.dataset.go, { from_city: null, looking: [], room_with: 'anyone', note: null }); ctx.toast('You\'re on the list. Now say what you are looking for.'); location.hash = '#community/meet/' + b.dataset.go; })));
    ups_(ups, () => meet()); $('#mu-new').addEventListener('click', () => planDialog({ kind: 'meet' }, () => meet()));
  }
  let lookFor = '';
  function meeting(m, gs, ups, keep) {
    const my = gs.find(g => g.user_id === uid), others = gs.filter(g => g.user_id !== uid), n = k => others.filter(g => g.looking.includes(k)).length, again = () => meet(m.key);
    if (lookFor && (!n(lookFor) || others.length < 3)) lookFor = '';
    const label = g => LOOK.filter(([k]) => g.looking.includes(k)).map(([k, l]) => k === 'room' ? `${l}${g.room_with === 'women' ? ', women only' : g.room_with === 'men' ? ', men only' : ''}` : l);
    page('meet', back('meet', 'All conferences and events') + head(esc(m.name), [span(m), m.place].filter(Boolean).map(esc).join('. ') + '.' + (m.url ? ` <a href="${esc(m.url)}" target="_blank" rel="noopener">Official page</a>` : '')) +
      `<div class="tg-cols"><div>
        <section class="tg-sec"><h2>${others.length ? `${plural(others.length, 'member')} going${my ? ', and you' : ''}` : my ? 'You are the first' : 'Who is going'}</h2>
          ${others.length ? `${others.length > 2 ? `<div class="tg-chips tg-filter" role="group" aria-label="Show">${[['', 'Everyone', others.length], ...LOOK.map(([k, l]) => [k, l, n(k)])].filter(x => x[2]).map(([k, l, c]) => `<button type="button" class="chip${lookFor === k ? ' on' : ''}" aria-pressed="${lookFor === k}" data-for="${k}">${l} (${c})</button>`).join('')}</div>` : ''}
          <ul class="tg-people">${others.map(g => `<li data-look="${g.looking.join(' ')}"${lookFor && !g.looking.includes(lookFor) ? ' hidden' : ''}>${pic(g.who)}<div><b>${who(g.who)}</b><small>${[sub(g.who), g.from_city ? 'Travelling from ' + esc(g.from_city) : ''].filter(Boolean).join('. ')}</small>${g.looking.length ? `<p class="x-meta">${label(g).map(l => tag(l)).join('')}</p>` : ''}${g.note ? `<q>${esc(g.note)}</q>` : ''}</div><button type="button" class="btn btn-glass small" data-say="${esc(g.who.username)}">Message</button></li>`).join('')}</ul>` : `<p class="muted">${my ? 'You will hear when someone else says they are going and is also looking for a room.' : 'Nobody has said so yet. Say you are going, and colleagues will find you here.'}</p>`}</section>
        <section class="tg-sec"><div class="hub-h"><h2>Meet-ups there</h2><button type="button" class="btn btn-glass small" id="mu-new">Arrange one</button></div>${ups.length ? `<ul class="tg-ups">${ups.map(up).join('')}</ul>` : '<p class="muted">None yet. Dinner on the first evening is a good start.</p>'}</section></div>
      <form class="pform tg-card" id="mg-form"><h2>${my ? 'You are going' : 'Are you going?'}</h2>
        <div class="row one"><div><label for="mg-from">Travelling from</label><input id="mg-from" maxlength="80" value="${esc(my ? my.from_city || '' : '')}" placeholder="City"></div></div>
        <fieldset><legend>Looking for</legend>${chips('look', LOOK, my ? my.looking : [])}</fieldset>
        <div class="row one" id="mg-room"${my && my.looking.includes('room') ? '' : ' hidden'}><div><label for="mg-with">Share a room with</label><select id="mg-with">${opts([['anyone', 'Anyone'], ['women', 'Women only'], ['men', 'Men only']], my ? my.room_with : 'anyone')}</select></div></div>
        <div class="row one"><div><label for="mg-note">Note (optional)</label><textarea id="mg-note" rows="2" maxlength="300" placeholder="e.g. Arriving the evening before, presenting on day 2">${esc(my ? my.note || '' : '')}</textarea></div></div>
        <div class="tg-row"><button class="btn btn-primary">${my ? 'Save' : 'I\'m going'}</button>${my ? '<button type="button" class="btn btn-glass" id="mg-off">I\'m not going</button>' : ''}</div>
        <p class="hint">Members see this list. It does not register you${m.key[0] === 'e' ? '; <a href="#learning/events">register on the Events page</a>' : ' for the meeting'}.</p></form></div>`, keep);
    const tog = $('[data-chips="look"]'); tog.addEventListener('chips', () => { $('#mg-room').hidden = !picked('look').includes('room'); });
    $('#mg-form').addEventListener('submit', e => { e.preventDefault(); act(e.submitter, async () => { await D.setGoing(m.key, { from_city: $('#mg-from').value.trim() || null, looking: picked('look'), room_with: $('#mg-with').value, note: $('#mg-note').value.trim() || null }); ctx.toast(my ? 'Saved' : 'You\'re on the list'); again(); }); });
    const off = $('#mg-off'); if (off) off.addEventListener('click', () => act(off, async () => { await D.setGoing(m.key, null); ctx.toast('Taken off the list'); again(); }));
    $$('[data-for]').forEach(b => b.addEventListener('click', () => { lookFor = b.dataset.for; $$('[data-for]').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); $$('[data-look]').forEach(li => { li.hidden = !!lookFor && !li.dataset.look.split(' ').includes(lookFor); }); }));
    $('#mu-new').addEventListener('click', () => planDialog({ kind: 'meet', key: m.key, date: m.starts_on, city: m.city }, again));
    ups_(ups, again); says(gs.map(g => g.who));
  }

  // ====================================================================== Tea break
  const TALK = ['What made you choose radiation oncology?', 'Which patient taught you the most?', 'What is the best thing about your department?', 'What would you change first if you ran a department?', 'Which contour do you still find hard?', 'What did you believe in first year that you no longer believe?',
    'Which paper changed how you practise?', 'Where would you do a fellowship if money were no matter?', 'What do you do on a Sunday with no duty?', 'Who was the best teacher you had, and why?', 'What is one thing your centre does differently?', 'What was your thesis about, honestly?',
    'Which machine would you put in every district?', 'What do you tell a patient on the first day of treatment?', 'What would you be if not a doctor?', 'What is the best meal near your hospital?', 'What is worth doing in residency that nobody tells you about?', 'What are you reading, outside medicine?',
    'What makes a good consultant?', 'Which skill do you want to learn this year?'];
  const cup = (p, side) => `<span class="cup ${side}"><i></i>${pic(p)}</span>`;
  async function tea(keep) {
    const t = await D.tea(), pr = t.pair && t.pair.who && t.pair.who.length ? t.pair : null, end = day(Date.parse(t.week) + 6 * 864e5);
    const q = pr ? TALK[[...pr.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % TALK.length] : '';
    page('tea', head('Tea break', 'Join in, and each Monday you are paired with one other member for a short chat. No agenda, fifteen minutes is enough.') +
      (pr ? `<section class="tea${pr.met ? ' met' : ''}"><div class="tea-top" aria-hidden="true">${cup(me, 'l')}${pr.who.map((p, i) => cup(p, i ? 'x' : 'r')).join('')}</div>
          <div class="tea-b"><p class="th-k">This week, ${ctx.fmt(t.week)} to ${ctx.fmt(end)}</p><h2>You and ${list(pr.who.map(who))}</h2><p>${pr.who.map(sub).filter(Boolean).join('. ')}</p><p class="tea-q"><small>If you need a start</small>${esc(q)}</p>
          <div class="tg-row">${pr.who.map(p => `<button type="button" class="btn btn-primary" data-say="${esc(p.username)}">Say hello${pr.who.length > 1 ? ' to ' + esc(first(p.display_name)) : ''}</button>`).join('')}<label class="check tea-met"><input type="checkbox" id="tea-met"${pr.met ? ' checked' : ''}> We've had our tea</label></div></div></section>`
        : `<section class="tea"><div class="tea-top" aria-hidden="true">${cup(me, 'l')}${cup(null, 'r')}</div><div class="tea-b">${t.in ? `<h2>You're in</h2><p>You'll be paired on Monday, or sooner if another member joins this week. We'll notify you.</p>` : `<h2>Meet someone you would not have met</h2><p>${t.people > 1 ? `${plural(t.people, 'member')} have joined. ` : ''}You can stop at any time, and nobody is told.</p><button type="button" class="btn btn-primary" id="tea-in">Join the tea break</button>`}</div></section>`) +
      (t.met.length ? `<section class="tg-sec"><h2>You've had tea with</h2><ul class="tea-had">${t.met.map(p => `<li>${pic(p)}${who(p)}</li>`).join('')}</ul></section>` : '') +
      (t.in ? '<p class="tg-key">Busy for a while? <button type="button" class="linklike" id="tea-out">Stop pairing me</button></p>' : ''), keep);
    const go = on => async e => act(e.target, async () => { await D.teaJoin(on); ctx.toast(on ? 'You\'re in' : 'You won\'t be paired any more'); tea(true); });
    if ($('#tea-in')) $('#tea-in').addEventListener('click', go(true)); if ($('#tea-out')) $('#tea-out').addEventListener('click', go(false));
    if ($('#tea-met')) $('#tea-met').addEventListener('change', e => act(null, async () => { await D.teaMet(e.target.checked); tea(true); }));
    if (pr) says(pr.who);
  }

  // ====================================================================== How do you treat?
  const eqd2 = (D_, n, ab) => D_ * (D_ / n + ab) / (2 + ab);
  const isoD = (E, n, ab) => n * (-ab + Math.sqrt(ab * ab + 4 * E * (2 + ab) / n)) / 2;   // the total dose in n fractions with the same effect as E Gy in 2 Gy fractions
  async function treats() {
    const all = await D.treats();
    page('treat', `<div class="tg-hd">${head('How do you treat?', 'A patient is described. Give your dose and fractions, then see how colleagues across India would treat the same patient.')}<a class="btn btn-primary" href="#community/treat/new">Ask about a patient</a></div>` +
      `<ul class="tg-list">${all.map(q => `<li><a href="#community/treat/${esc(q.id)}"><b>${esc(q.title)}</b><small>${esc(topicName(q.topic))}. ${q.author ? `Asked by ${esc(q.author.display_name)}` : 'Asked by ROAR'}</small></a><span class="tg-n">${q.people ? plural(q.people, 'answer') : 'No answers yet'}</span><a class="btn ${q.answered || q.mine ? 'btn-glass' : 'btn-primary'} small" href="#community/treat/${esc(q.id)}">${q.answered ? 'See the spread' : 'Answer'}</a></li>`).join('')}</ul>
      <p class="tg-key">These pages show what members do. They are not guidelines and not advice for a particular patient.</p>`);
  }
  function spread(q) {
    const rt = q.answers.filter(a => a.approach === 'rt'), g = new Map();
    rt.forEach(a => { const k = +a.dose + '/' + a.fractions, x = g.get(k) || { dose: +a.dose, n: a.fractions, k: 0, me: false }; x.k++; x.me = x.me || a.me; g.set(k, x); });
    const reg = [...g.values()].sort((a, b) => b.k - a.k || a.n - b.n), none = q.answers.length - rt.length, ab = +q.ab;
    if (!q.answers.length) return '<p class="muted">Nobody has given a dose yet.</p>';
    const rows = `<ul class="tr-reg">${reg.map(r => `<li${r.me ? ' class="me"' : ''}><b>${num(r.dose)} Gy in ${r.n}</b><i><b style="width:${Math.round(r.k / q.answers.length * 100)}%"></b></i><span>${plural(r.k, 'member')}${r.me ? ', you included' : ''}</span><small>${num((r.dose / r.n).toFixed(2))} Gy a fraction, EQD2 ${num(eqd2(r.dose, r.n, ab).toFixed(1))} Gy</small></li>`).join('')}${none ? `<li><b>No radiotherapy</b><i><b style="width:${Math.round(none / q.answers.length * 100)}%"></b></i><span>${plural(none, 'member')}</span></li>` : ''}</ul>`;
    if (reg.length < 2) return rows;
    const W = 640, Hh = 360, L = 46, B = 40, T = 14, Rr = 96, mx = Math.max(...reg.map(r => r.n)), my = Math.max(...reg.map(r => r.dose)), stepX = mx <= 10 ? 2 : mx <= 20 ? 5 : 10, stepY = my <= 30 ? 5 : my <= 60 ? 10 : 20;
    const X1 = Math.ceil((mx + 1) / stepX) * stepX, Y1 = Math.ceil((my * 1.12) / stepY) * stepY, x = v => L + v / X1 * (W - L - Rr), y = v => Hh - B - v / Y1 * (Hh - B - T), top = Math.max(...reg.map(r => r.k));
    const es = reg.map(r => eqd2(r.dose, r.n, ab)), lo = Math.min(...es), hi = Math.max(...es), st = hi - lo < 12 ? 5 : hi - lo < 32 ? 10 : 20, lv = []; for (let e = Math.max(st, Math.floor(lo / st) * st); e <= Math.ceil(hi / st) * st && lv.length < 6; e += st) lv.push(e);
    const curve = E => { const p = []; for (let i = 0; i <= 60; i++) { const n = 1 + (X1 - 1) * Math.pow(i / 60, 1.7), d = isoD(E, n, ab); if (d <= Y1) p.push(`${x(n).toFixed(1)} ${y(d).toFixed(1)}`); } return p.length > 1 ? 'M' + p.join('L') : ''; };
    const dots = [...reg].sort((a, b) => b.k - a.k).map(r => `<g tabindex="0" class="${r.me ? 'me' : ''}" data-tip="${num(r.dose)} Gy in ${plural(r.n, 'fraction')}|${plural(r.k, 'member')}${r.me ? ', you included' : ''}|EQD2 ${num(eqd2(r.dose, r.n, ab).toFixed(1))} Gy"><circle class="hit" cx="${x(r.n)}" cy="${y(r.dose)}" r="22"/><circle cx="${x(r.n)}" cy="${y(r.dose)}" r="${(7 + 13 * Math.sqrt(r.k / top)).toFixed(1)}"/></g>`).join('');
    const ticks = (to, s) => Array.from({ length: Math.floor(to / s) + 1 }, (_, i) => i * s);
    return `<figure class="tr-plot"><svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Total dose against number of fractions. ${esc(reg.map(r => `${num(r.dose)} Gy in ${r.n}: ${r.k}`).join('. '))}">
        ${ticks(Y1, stepY).map(v => `<line class="grid" x1="${L}" x2="${W - Rr}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 9}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('')}${ticks(X1, stepX).map(v => `<text x="${x(v)}" y="${Hh - B + 20}" text-anchor="middle">${v}</text>`).join('')}
        ${lv.map(E => { const d = isoD(E, X1, ab); return d <= Y1 ? `<path class="iso" d="${curve(E)}"/><text class="isot" x="${W - Rr + 6}" y="${y(d) + 4}">EQD2 ${E} Gy</text>` : ''; }).join('')}${dots}
        <text x="${L - 9}" y="${Hh - 4}">Fractions</text><text class="yt" x="${L + 6}" y="${T + 8}">Total dose, Gy</text></svg>
      <figcaption>Each circle is a schedule; the bigger it is, the more members use it.${reg.some(r => r.me) ? ' Yours has the coral edge.' : ''} Along a dashed line every schedule has the same effect on the ${ab >= 7 ? 'tumour' : 'tissue'}, written as its dose in 2 Gy fractions (α/β ${num(ab)}).${reg.some(r => r.dose / r.n >= 8) ? ' The comparison is least certain at 8 Gy a fraction and above.' : ''}</figcaption></figure>${rows}`;
  }
  async function treat(id, edit) {
    const q = await D.treat(id); if (!q) return page('treat', back('treat', 'All questions') + nothing('This question is no longer here', 'It may have been removed by the person who asked it.'));
    const m = q.me && q.me.approach !== 'skip' ? q.me : null, form = !q.me || edit;
    const notes = (q.answers || []).filter(a => a.note);
    page('treat', back('treat', 'All questions') + `<article class="tr"><header><p class="x-meta">${tag(topicName(q.topic))}<span class="muted">${q.author ? `Asked by ${who(q.author)}` : 'Asked by ROAR'}</span></p><h1>${esc(q.title)}</h1>${q.detail ? `<p class="tr-d">${esc(q.detail)}</p>` : ''}</header>
      ${form ? `<form class="pform tg-card" id="tr-form"><h2>What would you give?</h2>
        <div class="tg-chips" role="radiogroup" aria-label="Approach">${[['rt', 'Radiotherapy'], ['none', 'No radiotherapy']].map(([k, l]) => `<label class="chip"><input type="radio" name="tr-a" value="${k}"${(m ? m.approach : 'rt') === k ? ' checked' : ''}>${l}</label>`).join('')}</div>
        <div id="tr-rt"><div class="row"><div><label for="tr-dose">Total dose, Gy</label><input id="tr-dose" type="number" inputmode="decimal" step="0.01" min="1" max="120" value="${m && m.dose ? num(m.dose) : ''}"></div><div><label for="tr-fx">Fractions</label><input id="tr-fx" type="number" inputmode="numeric" step="1" min="1" max="70" value="${m && m.fractions ? m.fractions : ''}"></div></div>
          <p class="tr-calc" id="tr-calc" aria-live="polite"></p>
          <div class="row one"><div><label for="tr-tech">Technique (optional)</label><select id="tr-tech"><option value=""></option>${opts(TECH, m ? m.technique : '')}</select></div></div></div>
        <div class="row one"><div><label for="tr-note">Comment (optional)</label><textarea id="tr-note" rows="2" maxlength="400" placeholder="What decides it for you?">${esc(m ? m.note || '' : '')}</textarea></div></div>
        <label class="check"><input type="checkbox" id="tr-show"${m && m.show_name ? ' checked' : ''}> Show my name with my answer</label>
        <div class="tg-row"><button class="btn btn-primary">${m ? 'Save' : 'Give my answer'}</button>${edit ? '<button type="button" class="linklike" id="tr-no">Keep it as it was</button>' : '<button type="button" class="linklike" id="tr-skip">I don\'t treat this. Show me the answers</button>'}</div></form>
        ${edit ? '' : `<p class="muted">${q.people ? `${plural(q.people, 'member')} ${q.people === 1 ? 'has' : 'have'} answered. You see the answers after giving yours.` : 'Nobody has answered yet. Be the first.'}</p>`}`
      : `<section class="tg-sec"><div class="hub-h"><h2>${q.people ? plural(q.people, 'answer') : 'No answers yet'}</h2><button type="button" class="btn btn-glass small" id="tr-edit">${m ? 'Change my answer' : 'Give an answer'}</button></div>${spread(q)}</section>
        ${notes.length ? `<section class="tg-sec"><h2>Comments</h2><ul class="tr-notes">${notes.map(a => `<li>${a.who ? pic(a.who, 'sm') : '<span class="fl-av sm tr-anon" aria-hidden="true"></span>'}<div><p>${esc(a.note)}</p><small>${a.me ? 'You' : a.who ? who(a.who) : 'A member'}, ${a.approach === 'rt' ? `${num(a.dose)} Gy in ${a.fractions}${a.technique ? ', ' + esc(a.technique) : ''}` : 'no radiotherapy'}</small></div></li>`).join('')}</ul></section>` : ''}`}
      <p class="tg-key">What members do, not a guideline.${q.post_id ? ` <a href="#community/p/${esc(q.post_id)}">Discuss it in the feed</a>.` : ''}${q.mine || ctx.isFounder ? ' <button type="button" class="linklike" id="tr-del">Remove this question</button>' : ''}</p></article>`, !!edit || !form);
    const go = f => D.answerTreat(id, f).then(() => { treat(id); window.scrollTo({ top: 0 }); });
    if (form) {
      const a = () => $('[name="tr-a"]:checked').value, calc = () => { const d = +$('#tr-dose').value, n = +$('#tr-fx').value; $('#tr-rt').hidden = a() !== 'rt'; $$('.chip:has(input)').forEach(c => c.classList.toggle('on', c.querySelector('input').checked)); $('#tr-calc').textContent = d > 0 && n > 0 ? `${num((d / n).toFixed(2))} Gy a fraction. EQD2 ${num(eqd2(d, n, +q.ab).toFixed(1))} Gy with α/β ${num(q.ab)}.` : ''; };
      ['#tr-dose', '#tr-fx'].forEach(s => $(s).addEventListener('input', calc)); $$('[name="tr-a"]').forEach(r => r.addEventListener('change', calc)); calc();
      $('#tr-form').addEventListener('submit', e => { e.preventDefault(); const rt = a() === 'rt', d = +$('#tr-dose').value, n = +$('#tr-fx').value;
        if (rt && !(d >= 1 && n >= 1 && Number.isInteger(n))) return ctx.fail(new Error('Give the total dose and the number of fractions.')); if (rt && (d / n > 35 || d / n < 0.5)) return ctx.fail(new Error('Check the total dose and the number of fractions.'));
        act(e.submitter, () => go({ approach: a(), dose: rt ? d : null, fractions: rt ? n : null, technique: rt ? $('#tr-tech').value || null : null, note: $('#tr-note').value.trim() || null, show_name: $('#tr-show').checked })); });
      if ($('#tr-skip')) $('#tr-skip').addEventListener('click', e => act(e.target, () => go({ approach: 'skip', dose: null, fractions: null, technique: null, note: null, show_name: false })));
      if ($('#tr-no')) $('#tr-no').addEventListener('click', () => treat(id));
    } else { $('#tr-edit').addEventListener('click', () => treat(id, true)); tips(); }
    remover('#tr-del', 'Remove this question and all its answers? This cannot be undone.', () => D.removeTreat(id), 'treat');
  }
  const remover = (s, text, fn, to) => { const b = $(s); if (b) b.addEventListener('click', () => { if (confirm(text)) act(b, async () => { await fn(); ctx.toast('Removed'); location.hash = '#community/' + to; }); }); };
  const link = to => location.origin + location.pathname.replace(/index\.html$/, '') + '#community/' + to;
  function treatNew() {
    page('treat', back('treat', 'All questions') + `<form class="pform tg-card tg-wide" id="tn"><h1>Ask how colleagues treat</h1><p class="tg-how">Describe a type of patient. Leave out anything that could identify a real one: name, exact age or dates, hospital, record numbers.</p>
      <div class="row one"><div><label for="tn-t">Situation, in one line</label><input id="tn-t" required minlength="5" maxlength="160" placeholder="e.g. Solitary plasmacytoma of the femur"></div></div>
      <div class="row one"><div><label for="tn-d">What matters for the decision</label><textarea id="tn-d" rows="4" maxlength="1500" placeholder="Stage, earlier treatment, performance status, what you are unsure about"></textarea></div></div>
      <div class="row"><div><label for="tn-k">Topic</label><select id="tn-k">${opts(TOPIC(), 'general')}</select></div><div><label for="tn-ab">α/β used for the comparison</label><input id="tn-ab" type="number" inputmode="decimal" step="0.1" min="1" max="30" value="10"></div></div>
      <label class="check"><input type="checkbox" id="tn-p" checked> Also post it in the Community feed</label><label class="check"><input type="checkbox" required> Nothing here identifies a patient</label>
      <button class="btn btn-primary">Ask</button></form>`);
    $('#tn').addEventListener('submit', e => { e.preventDefault(); act(e.submitter, async () => {
      const title = $('#tn-t').value.trim(), detail = $('#tn-d').value.trim(), topic = $('#tn-k').value;
      const id = await D.addTreat({ title, detail: detail || null, topic, ab: +$('#tn-ab').value || 10, post: $('#tn-p').checked ? to => ({ kind: 'question', topic, title: `How do you treat? ${title}`.slice(0, 200), body: detail || 'Give your dose and fractions, then see how others would treat.', link_url: link(to) }) : null });
      ctx.toast('Asked'); location.hash = '#community/treat/' + id; }); });
  }

  // ====================================================================== Case in fractions
  const fx = (n, open, done) => `<span class="fr-dots" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<i class="${i < done ? 'done' : i < open ? 'open' : ''}"></i>`).join('')}</span>`;
  async function fractions() {
    const all = await D.cases();
    page('fractions', `<div class="tg-hd">${head('Case in fractions', 'A colleague\'s case, given one part a day. At each part you decide first. Then you see what others chose and what was done.')}<a class="btn btn-primary" href="#community/fractions/new">Share a case</a></div>` +
      (all.length ? `<ul class="tg-list">${all.map(c => { const wait = !c.mine && c.done < c.asked; return `<li><a href="#community/fractions/${esc(c.id)}"><b>${esc(c.title)}</b><small>${esc(topicName(c.topic))}. ${c.mine ? 'Your case' : c.author ? 'By ' + esc(c.author.display_name) : ''}${c.people ? `. ${plural(c.people, 'member')} following` : ''}</small></a><span class="tg-n">${fx(c.n, c.open, c.mine ? c.open : wait ? c.done : c.open)}<small>${wait ? `Part ${c.done + 1} of ${c.n} is waiting for you` : c.next_at ? `Part ${c.open + 1} opens ${when(c.next_at).toLowerCase().replace(/^(\w{3}),/, m => m)}` : 'All parts open'}</small></span><a class="btn ${wait ? 'btn-primary' : 'btn-glass'} small" href="#community/fractions/${esc(c.id)}">${wait ? c.done ? 'Continue' : 'Start' : 'Open'}</a></li>`; }).join('')}</ul>`
        : nothing('No case is running yet', 'Think of a patient whose story had a turn in it: an unexpected scan, a hard decision, a surprise at follow-up. Write it in two to six parts. The first opens at once, the next each morning at 8.', '<a class="btn btn-primary" href="#community/fractions/new">Share the first case</a>')));
  }
  async function fraction(id, keep) {
    const c = await D.getCase(id); if (!c) return page('fractions', back('fractions', 'All cases') + nothing('This case is no longer here', 'It may have been removed by its author.'));
    const last = c.parts[c.parts.length - 1], stuck = last && !last.seen, next = !stuck && c.open < c.n ? c.opens[c.open] : null;
    page('fractions', back('fractions', 'All cases') + `<article class="fr"><header><p class="x-meta">${tag(topicName(c.topic))}<span class="muted">${c.mine ? 'Your case' : c.author ? 'By ' + who(c.author) : ''}</span></p><h1>${esc(c.title)}</h1><p class="fr-sum">${fx(c.n, c.open, c.parts.filter(p => p.seen).length)}<span>${plural(c.n, 'part')}, one a day${c.people ? `. ${plural(c.people, 'member')} following` : ''}</span></p></header>
      <ol class="fr-parts">${c.parts.map(p => { const total = p.votes ? p.votes.reduce((a, b) => a + b, 0) : 0; return `<li class="${p.seen ? 'seen' : 'now'}"><h2>Part ${p.n}<small>${ctx.fmt(day(c.opens[p.n - 1]))}</small></h2><p class="fr-b">${esc(p.body)}</p>
        ${p.image_paths.length ? `<div class="fr-pics">${p.image_paths.map(x => `<button type="button" data-zoom aria-label="Enlarge picture"><img alt="Picture for part ${p.n}" data-pic="${esc(x)}"></button>`).join('')}</div>` : ''}
        ${p.question ? `<h3>${esc(p.question)}</h3><div class="hm-opts" role="group" aria-label="${esc(p.question)}">${p.options.map((o, i) => { const pc = p.seen && total ? Math.round(p.votes[i] / total * 100) : null; return `<button type="button" data-n="${p.n}" data-c="${i}"${p.seen ? ' disabled' : ''} class="${p.mine === i ? 'on' : ''}"${pc !== null ? ` style="--n:${pc}%"` : ''}>${pc !== null ? '<i></i>' : ''}<span>${esc(o)}${p.mine === i ? ' <small>(your choice)</small>' : ''}</span>${pc !== null ? `<b>${pc}%</b>` : ''}</button>`; }).join('')}</div>${p.seen ? `<p class="muted fr-c">${total ? plural(total, 'answer') : 'No answers yet'}</p>` : '<p class="muted fr-c">Choose once. You cannot change it afterwards.</p>'}` : ''}
        ${p.seen && p.reveal ? `<div class="fr-did"><b>What was done</b><p>${esc(p.reveal)}</p></div>` : ''}</li>`; }).join('')}
        ${next ? `<li class="wait"><h2>Part ${c.open + 1}</h2><p>Opens ${when(next).replace(/^To/, 'to')}. ${c.mine ? 'Everyone who has answered will be told.' : 'We\'ll notify you.'}</p></li>` : ''}</ol>
      ${!stuck && !next ? '<p class="tg-ok">That was the last part.</p>' : ''}
      <p class="tg-key">${c.post_id ? `<a href="#community/p/${esc(c.post_id)}">Discuss this case in the feed</a>. Please don't give later parts away. ` : ''}${c.mine || ctx.isFounder ? '<button type="button" class="linklike" id="fr-del">Remove this case</button>' : ''}</p></article>`, keep);
    $$('.fr [data-c]').forEach(b => b.addEventListener('click', () => { const y = window.scrollY; act(b, async () => { await D.answerCase(id, +b.dataset.n, +b.dataset.c); await fraction(id, true); window.scrollTo({ top: y }); }); }));
    $$('[data-zoom]').forEach(b => b.addEventListener('click', () => { const s = b.querySelector('img').src; if (!s) return; const d = document.createElement('dialog'); d.className = 'cm-lightbox'; d.innerHTML = `<img src="${esc(s)}" alt=""><button type="button" class="cm-lb-x" aria-label="Close">${F.svg('M6 6l12 12M18 6L6 18', 24)}</button>`; document.body.append(d); d.addEventListener('click', () => d.close()); d.addEventListener('close', () => d.remove()); d.showModal(); }));
    remover('#fr-del', 'Remove this case, its answers and its post? This cannot be undone.', () => D.removeCase(id), 'fractions');
  }
  function fractionNew() {
    const KEY = 'roar-case-draft'; let d; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { d = null; }
    const blank = () => ({ body: '', question: '', options: ['', ''], reveal: '' });
    d = d && Array.isArray(d.parts) && d.parts.length ? d : { title: '', topic: 'general', parts: [blank(), blank(), blank()] };
    const pics = d.parts.map(() => []);   // pictures stay in memory; the draft keeps the words
    const keepIt = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { } };
    const read = () => { d.title = $('#fn-t').value; d.topic = $('#fn-k').value; $$('.fn-part').forEach((el, i) => { const p = d.parts[i], q = s => el.querySelector(s); p.body = q('.b').value; p.question = q('.q').value; p.options = [...el.querySelectorAll('.o')].map(x => x.value); p.reveal = q('.r').value; }); keepIt(); };
    const draw = keep => {
      page('fractions', back('fractions', 'All cases') + `<form class="pform tg-wide" id="fn" novalidate><h1>Share a case in fractions</h1><p class="tg-how">Part 1 opens as soon as you send it, the next part each morning at 8. Stop each part where a decision has to be made. Leave out anything that could identify the patient, in the words and in the pictures.</p>
        <div class="tg-card"><div class="row"><div><label for="fn-t">Title</label><input id="fn-t" required minlength="5" maxlength="160" value="${esc(d.title)}" placeholder="A title that does not give the answer away"></div><div><label for="fn-k">Topic</label><select id="fn-k">${opts(TOPIC(), d.topic)}</select></div></div></div>
        ${d.parts.map((p, i) => `<fieldset class="tg-card fn-part"><legend>Part ${i + 1}${i ? '' : ', opens at once'}</legend>
          <div class="row one"><div><label for="fn-b${i}">What happened</label><textarea class="b" id="fn-b${i}" rows="4" required minlength="10" maxlength="4000">${esc(p.body)}</textarea></div></div>
          <div class="fn-pics">${pics[i].map((x, k) => `<span><img src="${x.url}" alt=""><button type="button" data-rm="${i},${k}" aria-label="Remove picture">${F.svg('M6 6l12 12M18 6L6 18', 14)}</button></span>`).join('')}${pics[i].length < 3 ? `<button type="button" class="btn btn-glass small" data-pic-add="${i}">Add a picture</button>` : ''}</div>
          <div class="row one"><div><label for="fn-q${i}">Question${i === 0 ? '' : ' (leave empty if this part only tells the outcome)'}</label><input class="q" id="fn-q${i}" maxlength="300" value="${esc(p.question)}" placeholder="e.g. What do you do next?"></div></div>
          <div class="fn-opts"><span class="lab">Answers to choose from</span>${p.options.map((o, k) => `<input class="o" maxlength="140" value="${esc(o)}" aria-label="Answer ${k + 1}" placeholder="Answer ${k + 1}">`).join('')}${p.options.length < 5 ? `<button type="button" class="linklike" data-opt="${i}">Add another answer</button>` : ''}</div>
          <div class="row one"><div><label for="fn-r${i}">What was done, and why (shown after they answer)</label><textarea class="r" id="fn-r${i}" rows="2" maxlength="2000">${esc(p.reveal)}</textarea></div></div>
          ${d.parts.length > 2 ? `<button type="button" class="linklike" data-cut="${i}">Remove part ${i + 1}</button>` : ''}</fieldset>`).join('')}
        ${d.parts.length < 6 ? '<button type="button" class="btn btn-glass" id="fn-add">Add a part</button>' : ''}
        <div class="tg-card"><label class="check"><input type="checkbox" id="fn-p" checked> Also post it in the Community feed</label><label class="check"><input type="checkbox" id="fn-ok"> Nothing in the words or pictures identifies the patient, and my centre allows me to share this</label>
          <p class="msg err" id="fn-msg" role="alert" hidden></p><button class="btn btn-primary">Start the case</button><p class="hint">Your words are kept in this browser until you send them.</p></div></form>`, keep);
      const f = $('#fn'), redo = fn => { read(); fn(); const y = window.scrollY; draw(true); window.scrollTo({ top: y }); };
      f.addEventListener('input', read);
      $$('[data-opt]').forEach(b => b.addEventListener('click', () => redo(() => d.parts[+b.dataset.opt].options.push(''))));
      $$('[data-cut]').forEach(b => b.addEventListener('click', () => { if (d.parts[+b.dataset.cut].body && !confirm('Remove this part?')) return; redo(() => { d.parts.splice(+b.dataset.cut, 1); pics.splice(+b.dataset.cut, 1); keepIt(); }); }));
      if ($('#fn-add')) $('#fn-add').addEventListener('click', () => redo(() => { d.parts.push(blank()); pics.push([]); }));
      $$('[data-rm]').forEach(b => b.addEventListener('click', () => redo(() => { const [i, k] = b.dataset.rm.split(','); pics[i].splice(k, 1); })));
      $$('[data-pic-add]').forEach(b => b.addEventListener('click', async () => { const i = +b.dataset.picAdd, fs = (await D.kit.pickFiles(true)).slice(0, 3 - pics[i].length); try { for (const x of fs) { const blob = await D.kit.shrink(x, 1600, false, 0.86); pics[i].push({ blob, url: URL.createObjectURL(blob) }); } } catch (e) { ctx.fail(e); } redo(() => { }); }));
      f.addEventListener('submit', e => {
        e.preventDefault(); read(); const msg = $('#fn-msg'), stop = t => { msg.textContent = t; msg.hidden = false; };
        if (d.title.trim().length < 5) return stop('Give the case a title.');
        for (const [i, p] of d.parts.entries()) { const o = p.options.filter(x => x.trim()); if (p.body.trim().length < 10) return stop(`Part ${i + 1}: write what happened.`); if ((i === 0 || o.length) && p.question.trim().length < 5) return stop(`Part ${i + 1}: write the question.`); if (p.question.trim() && o.length < 2) return stop(`Part ${i + 1}: give at least two answers to choose from.`); }
        if (!$('#fn-ok').checked) return stop('Confirm that nothing identifies the patient.');
        msg.hidden = true; const wants = $('#fn-p').checked;
        act(e.submitter, async () => {
          const parts = [];
          for (const [i, p] of d.parts.entries()) { const paths = []; for (const x of pics[i]) paths.push(x.path = x.path || await D.kit.upload(x.blob)); parts.push({ body: p.body.trim(), image_paths: paths, question: p.question.trim() || null, options: p.question.trim() ? p.options.map(o => o.trim()).filter(Boolean) : [], reveal: p.reveal.trim() || null }); }
          const id = await D.addCase({ title: d.title.trim(), topic: d.topic, parts, post: wants ? to => ({ kind: 'case', topic: d.topic, title: d.title.trim(), body: `A case in ${parts.length} parts, one a day. At each part you decide before you see what others chose and what was done.`, link_url: link(to) }) : null });
          localStorage.removeItem(KEY); ctx.toast('Your case has started'); location.hash = '#community/fractions/' + id;
        });
      });
    };
    draw();
  }

  // ====================================================================== what is happening now, for the feed and the home page
  async function now(c, max = 3) {
    await open(c); if (!me) return [];
    const [n, t] = await Promise.all([D.now(), D.sitNow().catch(e => { console.warn(e); return null; })]), out = [], add = (href, text, small, ps, bar) => out.push({ href: '#community/' + href, text, small, faces: ps || [], bar, ic: PIC_NOW[href.split('/')[0]] });
    if (t) { const other = s => s.people.find(p => !p.me), i = t.invites[0], p = t.planned.find(s => Date.parse(s.starts_at) < Date.now() + 72e6);
      if (i) add('sit', i.host || !other(i) ? `Your sitting: ${i.subject}` : `${first(other(i).display_name)} is studying ${i.subject}`, `Study timer. Sit down before ${clock(i.ends_at)}`, [other(i)]);
      else if (p) add('sit', `${p.subject}${other(p) ? ' with ' + first(other(p).display_name) : ''}`, `Study timer, ${when(p.starts_at).toLowerCase()}`, [other(p)]); }
    if (n.asks) add('partners', n.asks === 1 ? 'A member asked to be your study partner' : `${n.asks} members asked to be your study partner`, 'Study partners');
    if (n.part) add('fractions/' + n.part.id, n.part.title, n.part.part > 1 ? `Case in fractions: part ${n.part.part} of ${n.part.n} is open` : 'A new case in fractions', [n.part.who]);
    n.pairs.forEach(p => add('partners', `You and ${first(p.who.display_name)}: ${p.done} of ${p.target} questions`, 'Study partners, this week', [p.who], Math.min(100, Math.round(p.done / p.target * 100))));
    if (n.tea && !n.tea.met && n.tea.who && n.tea.who.length) add('tea', `Tea with ${list(n.tea.who.map(p => first(p.display_name)))}`, 'Your tea break this week', n.tea.who);
    if (n.hall.n) add('hall', `${plural(n.hall.n, 'member')} studying now`, 'Study hall', n.hall.faces);
    else if (n.sitting) add('hall', n.sitting.title, `Study hall, ${when(n.sitting.starts_at).toLowerCase()}`, [n.sitting.who]);
    if (n.meet && (n.meet.going || !n.meet.mine)) add('meet/' + n.meet.key, n.meet.mine ? `${n.meet.name}: ${plural(n.meet.going, 'member')} going` : `Going to ${n.meet.name}?`, !n.meet.mine && n.meet.going ? `Meet-up. ${plural(n.meet.going, 'member')} going` : 'Meet-up'), out[out.length - 1].day = n.meet.starts_on;
    if (n.treat) add('treat/' + n.treat.id, n.treat.title, 'How do you treat?' + (n.treat.people ? ` ${plural(n.treat.people, 'answer')} so far` : ' Be the first to answer'));
    return out.slice(0, max);
  }
  // The same few lines, drawn for the feed ("strip") or the home page ("list"). Each starts with faces, a date or a picture
  const PIC_NOW = { sit: 'M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z', hall: 'M4 21h16M6 21V4h9v17M15 6h3v15M11.500 12v1.500', partners: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.300M18 14.500c2.200.8 3.500 2.800 3.500 5.500', fractions: 'M4 5h16v14H4zM12 5v14M4 12h16', tea: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10h2a2.500 2.500 0 0 1 0 5h-2M8 3v2.500M12 3v2.500', treat: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0zM16.500 12a4.500 4.500 0 1 1-9 0 4.500 4.500 0 0 1 9 0zM12 12h.01' };
  const lead = i => i.faces.length ? faces(i.faces.filter(Boolean), 3) : i.day ? `<time class="tg-ld" datetime="${esc(i.day)}">${+i.day.slice(8, 10)}<small>${new Date(i.day + 'T12:00:00Z').toLocaleDateString('en-IN', { month: 'short', timeZone: 'UTC' })}</small></time>` : i.ic ? `<span class="tg-ld">${window.ROAR_FLOW.svg(i.ic, 22)}</span>` : '';
  async function nowInto(box, c, max) {
    try {
      const items = await now(c, max); if (!box.isConnected) return; box.hidden = !items.length; if (!items.length) return;
      box.innerHTML = `${box.dataset.h ? `<div class="hub-h"><h2>${box.dataset.h}</h2></div>` : ''}<div class="tg-now">${items.map(i => `<a href="${esc(i.href)}">${lead(i)}<span><small>${esc(i.small)}</small><b>${esc(i.text)}</b>${i.bar != null ? `<i><b style="width:${i.bar}%"></b></i>` : ''}</span></a>`).join('')}</div>`;
      photos(box);
    } catch (e) { box.hidden = true; console.warn(e); }
  }

  // ====================================================================== getting started
  async function open(c) {
    ctx = c; const u = c.LIVE ? c.sess.id : c.sess.email;
    if (!D || uid !== u) { uid = u; const kit = await window.ROAR_COMMUNITY.kit(c); D = c.LIVE ? live(c.sb, kit) : demo(kit); me = null; }
    if (!me) me = await D.kit.profile();
    const s = seat.get(); if (s && s.sit && s.hold && !open.told) { open.told = true; D.sitHold(s.sit, false).catch(e => console.warn(e)); }   // back after the page was closed
    chip();
  }
  async function view(c, tab, parts) {
    clearInterval(timer); await open(c); me = await D.kit.profile();
    const [sub_, arg] = parts;
    if (!me) return page(sub_, nothing('Set up your Community profile first', 'Colleagues need to see who you are before you study, travel or have tea together. It takes a minute.', '<a class="btn btn-primary" href="#community">Set up my profile</a>'));
    const go = { partners, sit, atlas, hall, tea, meet: () => meet(arg), treat: () => arg === 'new' ? treatNew() : arg ? treat(arg) : treats(), fractions: () => arg === 'new' ? fractionNew() : arg ? fraction(arg) : fractions() };
    return go[sub_]();
  }
  window.ROAR_TOGETHER = { handles: (tab, s) => tab === 'community' && PAGES.includes(s), view, nowInto };
})();
