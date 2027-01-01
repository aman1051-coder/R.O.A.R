// My ROAR, more for members (schema PART 20). Pages that sit under the existing tabs:
//   Learning:  #learning/recordings, #learning/recording/<id>, #learning/journal-club, #learning/exam-groups,
//              #learning/exam-group/<id>, #learning/images, #learning/calendar
//   Careers:   #careers/fellowships, #careers/fellowship/<id>, #careers/applications, #careers/templates,
//              #careers/cv, #careers/pay, #careers/passport, #careers/reviews
//   Community: #community/groups, #community/group/<slug>, #community/ama, #community/ama/<id>, #community/directory
// Only approved members and founders reach My ROAR (portal.js sends everyone else to their application).
// Live mode uses Supabase; demo mode keeps everything in this browser, in the shared demo store.
(() => {
  'use strict';
  const FW = window.ROAR_FELLOWSHIPS || { list: [], TEMPLATES: [], DOCS: {} };
  const R = window.ROAR_RULES;
  let ctx, uid, D, member = null;
  const esc = v => ctx.esc(v);
  const $ = s => ctx.root.querySelector(s);
  const $$ = s => [...ctx.root.querySelectorAll(s)];
  const today = () => R.todayIST();
  const fmt = d => ctx.fmt(d);
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const lines = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const head = (eyebrow, title, lead) => `<div class="dash-head"><div><span class="eyebrow">${eyebrow}</span><h1>${title}</h1></div></div>${lead ? `<p class="lead" style="margin-top:-8px">${lead}</p>` : ''}`;
  const tag = (t, cls) => `<span class="tag${cls ? ' ' + cls : ''}">${esc(t)}</span>`;
  const daysTo = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  const slug = s => String(s).toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const canLearn = () => ctx.isFounder || (member && member.status === 'approved');
  const myName = () => (member && member.full_name) || (ctx.sess && ctx.sess.name) || '';

  // ---------------------------------------------------------------- navigation within each area
  // Every page shows its neighbours: the other pages of the place as pills (on a wide screen they are in the menu on the
  // left), and the pages that share its menu item as tabs. On phones one button opens a list of them all instead (secSheet).
  // The lists are in js/layout.js.
  function frame(tab, cur, html, c) {   // c: passed by together.js, which draws only for members who may use the Community
    if (c) ctx = c;
    const { sec, item, page } = window.ROAR_MENU.place(tab + (cur ? '/' + cur : ''));
    if (!sec) return html;
    const inCommunity = sec.key === 'community' && window.ROAR_COMMUNITY && (c || canLearn());
    if (inCommunity) setTimeout(() => { const b = $('#cx-barhost'); if (b) window.ROAR_COMMUNITY.mountBar(b, ctx).catch(e => console.warn(e)); }, 0);
    setTimeout(() => {   // if a row is too long for the screen, bring the open page's link into view
      document.querySelectorAll('.sec-nav, .sec-tabs').forEach(box => {
        const a = box.querySelector('.on');
        if (a && box.scrollWidth > box.clientWidth) box.scrollLeft = a.offsetLeft - (box.clientWidth - a.offsetWidth) / 2;
      });
    }, 0);
    const link = (to, label, on) => `<a href="#${to}"${on ? ' class="on" aria-current="page"' : ''}>${label}</a>`;
    const picker = sec.key !== 'community' && sec.items.length;
    return `<div class="sec${picker ? ' has-pick' : ''}">${inCommunity ? '<div id="cx-barhost"></div><a class="cx-backline" href="#community/explore">‹ Explore</a>' : ''}${picker ? `<button type="button" class="sec-pick" data-sec="${sec.key}" data-page="${page || ''}" aria-haspopup="dialog">${window.ROAR_MENU.icon(sec.key)}<b>${sec.label}</b><span>All pages</span>${CHEV}</button>` : ''}${sec.items.length ? `<nav class="sec-nav" aria-label="${sec.label} pages">${sec.items.map(it => link(it[0], it[1], it === item)).join('')}</nav>` : ''}
      ${item && item[2] ? `<nav class="sec-tabs" aria-label="${item[1]}">${item[2].map(([to, l]) => link(to, l, to === page)).join('')}</nav>` : ''}
      <div class="sec-body">${html}</div></div>`;
  }
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>';
  // Phones: every page of Learn, Careers or Support in one list that rises from the foot of the screen
  function secSheet(btn) {
    const sec = window.ROAR_MENU.sections.find(s => s.key === btn.dataset.sec), cur = btn.dataset.page;
    const link = ([to, label]) => `<a href="#${to}"${to === cur ? ' class="on" aria-current="page"' : ''}>${label}</a>`;
    const d = document.createElement('dialog');
    d.className = 'sec-sheet'; d.setAttribute('aria-labelledby', 'sec-sheet-h');
    d.innerHTML = `<div><header><h2 id="sec-sheet-h">${sec.label}</h2><button type="button" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header>
      ${sec.items.map(it => it[2] ? `<section><h3>${it[1]}</h3><div>${it[2].map(link).join('')}</div></section>` : `<section class="one">${link(it)}</section>`).join('')}</div>`;
    const close = () => d.close();
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('a, header button')) close(); });
    window.addEventListener('hashchange', close);
    d.addEventListener('close', () => { window.removeEventListener('hashchange', close); d.remove(); });
    document.body.appendChild(d); d.showModal();
  }
  document.addEventListener('click', e => { const b = e.target.closest('.sec-pick'); if (b) secSheet(b); });

  const HANDLED = {
    learning: ['recordings', 'recording', 'journal-club', 'exam-groups', 'exam-group', 'images', 'calendar'],
    careers: ['fellowships', 'fellowship', 'applications', 'templates', 'cv', 'pay', 'passport', 'reviews'],
    community: ['groups', 'group', 'ama', 'directory'],
  };
  const phone = () => { const P = window.ROAR_PHONE; return P && P.on ? P : null; };
  const hue = s => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 360, 7);
  const handles = (tab, sub) => !!(HANDLED[tab] && HANDLED[tab].includes(sub));

  function gate(what) {
    return `<div class="panel glass members-gate"><h2>${what} is for ROAR members</h2>
      <p>Approved members of ROAR can use this. ${member ? (member.status === 'approved' ? '' : 'Your application is being reviewed; you will have access once it is approved.') : 'Membership is open to radiation oncology residents and young radiation oncologists in India.'}</p>
      <p style="margin:0"><a class="btn btn-primary small" href="#membership">${member ? 'See my application' : 'Apply for membership'}</a> <a class="btn btn-glass small" href="../membership.html#benefits">What members get</a></p></div>`;
  }

  // ---------------------------------------------------------------- data layers
  function live(sb) {
    const get = async q => { const { data, error } = await q; if (error) throw error; return data || []; };
    const one = async q => { const { data, error } = await q; if (error) throw error; return data; };
    const rpc = async (f, a) => { const { data, error } = await sb.rpc(f, a || {}); if (error) throw error; return data; };
    return {
      recordings: () => get(sb.from('recordings').select('id, title, speaker, recorded_on, topic, video_url, chapters, summary, cme_hours, created_at').order('recorded_on', { ascending: false, nullsFirst: false })),
      viewed: async () => new Set((await get(sb.from('recording_views').select('recording_id').eq('user_id', uid))).map(r => r.recording_id)),
      quiz: id => rpc('recording_quiz', { p_id: id }),
      complete: (id, answers) => rpc('complete_recording', { p_id: id, p_answers: answers }),
      clubs: () => get(sb.from('journal_clubs').select('*').order('month', { ascending: false })),
      clubComments: id => get(sb.from('jc_comments').select('*').eq('club_id', id).order('created_at')),
      addClubComment: r => one(sb.from('jc_comments').insert(r)),
      delClubComment: id => one(sb.from('jc_comments').delete().eq('id', id)),
      groups: () => get(sb.from('exam_groups').select('*').order('exam_date')),
      myGroups: () => get(sb.from('exam_group_members').select('*').eq('user_id', uid)),
      joinGroup: r => one(sb.from('exam_group_members').upsert(r)),
      leaveGroup: id => one(sb.from('exam_group_members').delete().eq('group_id', id).eq('user_id', uid)),
      board: id => rpc('exam_group_board', { p_group: id }),
      images: () => rpc('image_question_list'),
      answerImage: (id, choice) => rpc('answer_image_question', { p_id: id, p_choice: choice }),
      imageUrl: async path => { const { data, error } = await sb.storage.from('academy-images').createSignedUrl(path, 3600); if (error) throw error; return data.signedUrl; },
      apps: () => get(sb.from('fellowship_apps').select('*').eq('user_id', uid).order('deadline', { nullsFirst: false })),
      addApp: r => one(sb.from('fellowship_apps').insert(r).select().single()),
      saveApp: (id, p) => one(sb.from('fellowship_apps').update({ ...p, updated_at: new Date().toISOString() }).eq('id', id)),
      delApp: id => one(sb.from('fellowship_apps').delete().eq('id', id)),
      cme: () => get(sb.from('cme_entries').select('title, provider, activity_date, hours').eq('user_id', uid).order('activity_date', { ascending: false })),
      certificates: () => get(sb.from('attendance').select('certificate_no, event:events(title, starts_on)').eq('user_id', uid)),
      payMine: () => rpc('pay_survey_mine'),
      paySubmit: p => rpc('submit_pay_survey', { p }),
      payResults: y => rpc('pay_survey_results', { p_year: y }),
      payTrend: () => rpc('pay_trend'),
      observerships: () => get(sb.from('observerships').select('*').order('centre')),
      obsApps: () => get(sb.from('observership_apps').select('*').eq('user_id', uid).order('created_at', { ascending: false })),
      applyObs: r => one(sb.from('observership_apps').insert(r)),
      withdrawObs: id => one(sb.from('observership_apps').update({ status: 'withdrawn' }).eq('id', id)),
      reviewSummary: () => rpc('dept_review_summary'),
      myReviews: () => get(sb.from('dept_reviews').select('*').eq('user_id', uid)),
      addReview: r => one(sb.from('dept_reviews').insert(r)),
      delReview: id => one(sb.from('dept_reviews').delete().eq('id', id)),
      cgroups: () => get(sb.from('groups').select('*').order('name')),
      groupCounts: () => rpc('group_counts'),
      myCGroups: async () => new Set((await get(sb.from('group_members').select('group_slug').eq('user_id', uid))).map(r => r.group_slug)),
      joinC: s => one(sb.from('group_members').insert({ group_slug: s })),
      leaveC: s => one(sb.from('group_members').delete().eq('group_slug', s).eq('user_id', uid)),
      groupPosts: g => {
        let q = sb.from('posts').select('id, title, body, kind, created_at, author:profiles!posts_author_id_fkey(display_name, username)').order('created_at', { ascending: false }).limit(20);
        q = g.kind === 'chapter' ? q.eq('chapter', g.state) : q.eq('topic', g.topic);
        return get(q);
      },
      myProfile: () => one(sb.from('profiles').select('*').eq('id', uid).maybeSingle()),
      chapterPost: (g, title, body) => one(sb.from('posts').insert({ title: title || null, body, chapter: g.state, topic: 'general' })),
      amas: () => get(sb.from('ama_sessions').select('*').order('opens_at', { ascending: false })),
      amaQuestions: id => get(sb.from('ama_questions').select('*, votes:ama_votes(user_id)').eq('ama_id', id)),
      ask: r => one(sb.from('ama_questions').insert(r)),
      vote: (qid, on) => on ? one(sb.from('ama_votes').insert({ question_id: qid })) : one(sb.from('ama_votes').delete().eq('question_id', qid).eq('user_id', uid)),
      delQuestion: id => one(sb.from('ama_questions').delete().eq('id', id)),
      directory: () => rpc('member_directory'),
      photos: async paths => { const { data } = await sb.storage.from('community').createSignedUrls(paths, 3600); return Object.fromEntries((data || []).filter(d => d.signedUrl).map(d => [d.path, d.signedUrl])); },
      saveListing: p => rpc('save_directory_entry', { p_show: p.show, p_city: p.city, p_state: p.state, p_interests: p.interests }),
    };
  }

  function demo() {
    const S = () => {
      const s = ctx.Demo.s;
      ['recordings', 'recording_views', 'journal_clubs', 'jc_comments', 'exam_groups', 'exam_group_members', 'image_questions', 'image_answers', 'fellowship_apps',
        'pay_survey', 'observerships', 'observership_apps', 'dept_reviews', 'groups', 'group_members', 'ama_sessions', 'ama_questions', 'ama_votes', 'cme_entries', 'attendance'].forEach(k => { s[k] = s[k] || []; });
      s.community = s.community || {}; s.community.profiles = s.community.profiles || []; s.community.posts = s.community.posts || [];
      return s;
    };
    const save = () => ctx.Demo.save();
    const id = () => ctx.uid();
    const now = () => new Date().toISOString();
    seedDemo(S(), id); save();
    const year = () => +today().slice(0, 4);
    return {
      recordings: async () => S().recordings.filter(r => r.published),
      viewed: async () => new Set(S().recording_views.filter(v => v.user_id === uid).map(v => v.recording_id)),
      quiz: async rid => ((S().recordings.find(r => r.id === rid) || {}).quiz || []).map(x => ({ q: x.q, options: x.options })),
      complete: async (rid, answers) => {
        const r = S().recordings.find(x => x.id === rid);
        const wrong = (r.quiz || []).filter((x, i) => answers[i] !== x.answer).length;
        if (wrong) return wrong;
        if (!S().recording_views.some(v => v.user_id === uid && v.recording_id === rid)) {
          S().recording_views.push({ user_id: uid, recording_id: rid, completed_at: now() });
          if (+r.cme_hours > 0) S().cme_entries.push({ id: id(), user_id: uid, title: 'ROAR recording: ' + r.title, provider: 'ROAR', category: 'Webinar', activity_date: today(), hours: r.cme_hours, notes: 'Watched the recording and answered its questions.', created_at: now() });
          save();
        }
        return 0;
      },
      clubs: async () => S().journal_clubs.filter(c => c.published).sort((a, b) => b.month.localeCompare(a.month)),
      clubComments: async cid => S().jc_comments.filter(c => c.club_id === cid && !c.hidden),
      addClubComment: async r => { S().jc_comments.push({ id: id(), user_id: uid, created_at: now(), hidden: false, ...r }); save(); },
      delClubComment: async cid => { S().jc_comments = S().jc_comments.filter(c => c.id !== cid); save(); },
      groups: async () => S().exam_groups.filter(g => g.published),
      myGroups: async () => S().exam_group_members.filter(m => m.user_id === uid),
      joinGroup: async r => { S().exam_group_members = S().exam_group_members.filter(m => !(m.group_id === r.group_id && m.user_id === uid)); S().exam_group_members.push({ user_id: uid, joined_at: now(), ...r }); save(); },
      leaveGroup: async gid => { S().exam_group_members = S().exam_group_members.filter(m => !(m.group_id === gid && m.user_id === uid)); save(); },
      board: async gid => {
        const ms = S().exam_group_members.filter(m => m.group_id === gid);
        if (!ms.some(m => m.user_id === uid)) return null;
        const act = (ctx.Demo.s.academy_activity || []);
        return { members: ms.length, board: ms.filter(m => m.on_board).map(m => ({ name: m.name, me: m.user_id === uid, answers: m.demo_answers || act.filter(a => a.user_id === m.user_id).reduce((n, a) => n + (a.answers || 0), 0), days: m.demo_days || 0 })).sort((a, b) => b.answers - a.answers) };
      },
      images: async () => S().image_questions.filter(q => q.published).map(q => ({ id: q.id, image_path: q.image_path, modality: q.modality, topic: q.topic, stem: q.stem, options: q.options, credit: q.credit, done: (S().image_answers.find(a => a.question_id === q.id && a.user_id === uid) || {}).correct ?? null })),
      answerImage: async (qid, choice) => {
        const q = S().image_questions.find(x => x.id === qid);
        S().image_answers = S().image_answers.filter(a => !(a.question_id === qid && a.user_id === uid));
        S().image_answers.push({ user_id: uid, question_id: qid, correct: choice === q.answer, answered_at: now() }); save();
        return { correct: choice === q.answer, answer: q.answer, explanation: q.explanation };
      },
      imageUrl: async path => path,
      apps: async () => S().fellowship_apps.filter(a => a.user_id === uid).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')),
      addApp: async r => { const a = { id: id(), user_id: uid, status: 'planning', checklist: {}, created_at: now(), updated_at: now(), ...r }; S().fellowship_apps.push(a); save(); return a; },
      saveApp: async (aid, p) => { Object.assign(S().fellowship_apps.find(a => a.id === aid), p, { updated_at: now() }); save(); },
      delApp: async aid => { S().fellowship_apps = S().fellowship_apps.filter(a => a.id !== aid); save(); },
      cme: async () => S().cme_entries.filter(c => c.user_id === uid),
      certificates: async () => S().attendance.filter(a => a.user_id === uid).map(a => ({ certificate_no: a.certificate_no, event: (ctx.Demo.s.events || []).find(e => e.id === a.event_id) || {} })),
      payMine: async () => S().pay_survey.some(p => p.respondent === uid && p.year === year()),
      paySubmit: async p => { S().pay_survey = S().pay_survey.filter(x => !(x.respondent === uid && x.year === year())); S().pay_survey.push({ ...p, respondent: uid, year: year() }); save(); },
      payResults: async y => {
        const rows = S().pay_survey.filter(p => p.year === y);
        const med = a => { const v = a.filter(x => x !== '' && x != null).map(Number).sort((p, q) => p - q); if (!v.length) return null; const m = Math.floor(v.length / 2); return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };
        const groups = [];
        for (const by of ['stage', 'sector', 'state']) {
          const keys = [...new Set(rows.map(r => r[by]))];
          for (const k of keys) {
            const g = rows.filter(r => r[by] === k);
            if (g.length < 5) continue;
            const ot = g.filter(r => r.paid_on_time != null);
            groups.push({ by, group: k, n: g.length, stipend: med(g.map(r => r.stipend_inr)), hours: med(g.map(r => r.hours_week)), nights: med(g.map(r => r.nights_month)), leave: med(g.map(r => r.leave_days)),
              on_time: ot.length ? Math.round(100 * ot.filter(r => r.paid_on_time).length / ot.length) : null, satisfaction: Math.round(10 * g.reduce((n, r) => n + (+r.satisfaction || 0), 0) / g.length) / 10 });
          }
        }
        return { year: y, total: rows.length, min_group: 5, groups };
      },
      payTrend: async () => [],
      observerships: async () => S().observerships.filter(o => o.published),
      obsApps: async () => S().observership_apps.filter(a => a.user_id === uid),
      applyObs: async r => { S().observership_apps.push({ id: id(), user_id: uid, status: 'submitted', created_at: now(), ...r }); save(); },
      withdrawObs: async aid => { S().observership_apps.find(a => a.id === aid).status = 'withdrawn'; save(); },
      reviewSummary: async () => {
        const pub = S().dept_reviews.filter(r => r.status === 'published');
        const by = {};
        pub.forEach(r => { (by[r.institution.toLowerCase()] = by[r.institution.toLowerCase()] || []).push(r); });
        const avg = (g, k) => Math.round(10 * g.reduce((n, r) => n + r[k], 0) / g.length) / 10;
        return Object.values(by).map(g => ({ institution: g[0].institution, city: g[0].city, state: g[0].state, n: g.length,
          teaching: avg(g, 'teaching'), exposure: avg(g, 'exposure'), equipment: avg(g, 'equipment'), workload: avg(g, 'workload'), wellbeing: avg(g, 'wellbeing'), research: avg(g, 'research'),
          comments: g.length >= 3 ? g.filter(r => r.good || r.improve).map(r => ({ years: r.years, good: r.good, improve: r.improve })) : [] }));
      },
      myReviews: async () => S().dept_reviews.filter(r => r.user_id === uid),
      addReview: async r => {
        if (S().dept_reviews.some(x => x.user_id === uid && x.institution.toLowerCase() === r.institution.toLowerCase())) throw new Error('You have already reviewed this department.');
        S().dept_reviews.push({ id: id(), user_id: uid, status: 'pending', created_at: now(), ...r }); save();
      },
      delReview: async rid => { S().dept_reviews = S().dept_reviews.filter(r => r.id !== rid); save(); },
      cgroups: async () => S().groups.slice().sort((a, b) => a.name.localeCompare(b.name)),
      groupCounts: async () => S().group_members.reduce((o, m) => (o[m.group_slug] = (o[m.group_slug] || 0) + 1, o), {}),
      myCGroups: async () => new Set(S().group_members.filter(m => m.user_id === uid).map(m => m.group_slug)),
      joinC: async s => { S().group_members.push({ group_slug: s, user_id: uid, joined_at: now() }); save(); },
      leaveC: async s => { S().group_members = S().group_members.filter(m => !(m.group_slug === s && m.user_id === uid)); save(); },
      groupPosts: async g => {
        const pr = S().community.profiles;
        return S().community.posts.filter(p => !p.hidden && (g.kind === 'chapter' ? p.chapter === g.state : (p.topic || 'general') === g.topic))
          .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20)
          .map(p => ({ ...p, author: pr.find(x => x.id === p.author_id) || {} }));
      },
      myProfile: async () => S().community.profiles.find(p => p.id === uid) || null,
      chapterPost: async (g, title, body) => { S().community.posts.push({ id: id(), author_id: uid, kind: 'general', topic: 'general', title: title || null, body, chapter: g.state, image_paths: [], hashtags: [], created_at: now(), hidden: false, pinned: false }); save(); },
      amas: async () => S().ama_sessions.filter(a => a.published).sort((a, b) => b.opens_at.localeCompare(a.opens_at)),
      amaQuestions: async aid => S().ama_questions.filter(q => q.ama_id === aid && !q.hidden).map(q => ({ ...q, votes: S().ama_votes.filter(v => v.question_id === q.id) })),
      ask: async r => { S().ama_questions.push({ id: id(), user_id: uid, created_at: now(), answer: null, hidden: false, ...r }); save(); },
      vote: async (qid, on) => { S().ama_votes = S().ama_votes.filter(v => !(v.question_id === qid && v.user_id === uid)); if (on) S().ama_votes.push({ question_id: qid, user_id: uid }); save(); },
      delQuestion: async qid => { S().ama_questions = S().ama_questions.filter(q => q.id !== qid); save(); },
      directory: async () => {
        const s = S(), P = s.community.profiles, mine = m => m.email === uid;
        const rows = s.members.filter(m => m.status === 'approved' && !m.directory_hidden).map(m => { const p = P.find(x => x.id === m.email) || {}; return { id: m.id || m.email, name: m.full_name, kind: m.plan === 'mentor' ? 'mentor' : m.plan === 'founding' ? 'founding' : 'member', category: m.category, stage: p.stage, institution: p.institution || m.institution, city: p.city || m.city, state: p.state || m.state, interests: p.interests || [], username: p.username, is_me: mine(m) }; });
        P.filter(p => p.listed && !rows.some(r => r.username === p.username)).forEach(p => rows.push({ id: p.id, name: p.display_name, kind: 'member', stage: p.stage, institution: p.institution, city: p.city, state: p.state, interests: p.interests || [], username: p.username }));
        return rows.sort((a, b) => a.name.localeCompare(b.name));
      },
      photos: async () => ({}),
      saveListing: async p => {
        const s = S(), m = s.members.find(x => x.email === uid), pr = s.community.profiles.find(x => x.id === uid);
        if (m) Object.assign(m, { directory_hidden: !p.show, city: p.city, state: p.state });
        if (pr) Object.assign(pr, { city: p.city, state: p.state, interests: p.interests });
        save();
      },
    };
  }

  // Sample content so the demo has something to show
  function dvhSvg() {
    const curve = (pts, col, w) => `<polyline fill="none" stroke="${col}" stroke-width="${w}" points="${pts}"/>`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 300" font-family="Arial" font-size="12"><rect width="420" height="300" fill="#fff"/>
      <g transform="translate(50,20)"><rect width="350" height="240" fill="none" stroke="#999"/>
      ${[0, 1, 2, 3, 4].map(i => `<line x1="0" x2="350" y1="${i * 60}" y2="${i * 60}" stroke="#eee"/>`).join('')}
      ${curve('0,0 250,0 262,10 270,60 276,200 282,240 350,240', '#d9480f', 3)}
      ${curve('0,0 40,20 90,90 140,170 190,225 230,240 350,240', '#1971c2', 3)}
      ${curve('0,0 20,80 60,170 100,220 150,240 350,240', '#2f9e44', 3)}
      <text x="175" y="262" text-anchor="middle">Dose (Gy, 0 to 70)</text><text x="-120" y="-34" transform="rotate(-90)" text-anchor="middle">Volume (%)</text>
      <text x="255" y="-6" fill="#d9480f">A</text><text x="145" y="160" fill="#1971c2">B</text><text x="70" y="160" fill="#2f9e44">C</text></g></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  function seedDemo(s, id) {
    if (s.extras_seeded) return;
    s.extras_seeded = true;
    const t = d => new Date(Date.now() - d * 864e5).toISOString();
    s.recordings.push({ id: id(), title: 'Contouring the head and neck nodal levels', speaker: 'Dr. Meera Iyer', recorded_on: t(20).slice(0, 10), topic: 'Head and neck', video_url: 'https://example.org/roar-demo-recording',
      chapters: '00:00 Introduction\n04:30 Level Ib and II\n18:10 Levels III and IV\n31:00 Retropharyngeal nodes\n42:15 Questions', summary: 'A walk through the consensus guidelines for neck nodal levels, with common errors at each level.',
      cme_hours: 1.5, published: true, created_at: t(20),
      quiz: [{ q: 'Which structure marks the cranial edge of level II?', options: ['Hyoid bone', 'Transverse process of C1', 'Cricoid cartilage'], answer: 1 },
        { q: 'Level IV lies between the cricoid cartilage and…', options: ['the hyoid bone', '2 cm above the sternoclavicular joint', 'the mandible'], answer: 1 }] });
    s.journal_clubs.push({ id: id(), month: today().slice(0, 7) + '-01', title: 'Hypofractionated whole-breast irradiation in 26 Gy in 5 fractions', citation: 'Example citation for the demo, 2020.', url: 'https://example.org/paper',
      presenter: 'Dr. Riya Sharma', why: 'Changed practice for many units; worth reading the toxicity data closely.', questions: 'Who was excluded?\nHow were late effects measured?\nWould you use it after reconstruction?',
      meeting_at: new Date(Date.now() + 9 * 864e5).toISOString(), meeting_url: 'https://example.org/meeting', summary: '', published: true, created_at: t(3) });
    const eg = id();
    s.exam_groups.push({ id: eg, exam: 'DNB final', sitting: 'June 2027', exam_date: '2027-06-15', published: true, created_at: t(10),
      plan: 'Radiobiology: the 5 Rs, LQ model, fractionation\nPhysics: interactions, dosimetry, ICRU volumes\nHead and neck\nBreast and gynae\nCNS and paediatrics\nThoracic and GI\nGU, lymphoma and palliative\nBrachytherapy\nPrevious papers, timed\nRevision of wrong answers' });
    s.exam_group_members.push({ group_id: eg, user_id: 'riya@demo.roar', name: 'Dr. Riya Sharma', on_board: true, demo_answers: 240, demo_days: 18, joined_at: t(8) },
      { group_id: eg, user_id: 'kabir@demo.roar', name: 'Dr. Kabir Rao', on_board: true, demo_answers: 175, demo_days: 12, joined_at: t(7) });
    s.image_questions.push({ id: id(), image_path: dvhSvg(), modality: 'DVH', topic: 'Physics and planning', stem: 'This dose-volume histogram is from a prostate plan. Which curve is most likely the PTV?', options: ['A', 'B', 'C'], answer: 0,
      explanation: 'The PTV curve stays near 100% volume until close to the prescription dose and then falls steeply: good coverage and homogeneity. B and C fall gradually, as organs at risk do.', credit: 'Drawn by ROAR for teaching', rights_ok: true, published: true, created_at: t(2) });
    s.observerships.push({ id: id(), centre: 'Demo Cancer Centre', department: 'Radiation Oncology', city: 'Pune', state: 'Maharashtra', areas: ['Brachytherapy', 'SBRT'], weeks: 2, places: 2, months: 'January to March', requirements: 'A letter from your head of department.', host: 'Dr. Kabir Rao', published: true, created_at: t(6) });
    [['Demo Medical College', 'Pune', 'Maharashtra', [4, 4, 3, 2, 3, 2]], ['Demo Medical College', 'Pune', 'Maharashtra', [5, 4, 3, 3, 3, 3]], ['Demo Medical College', 'Pune', 'Maharashtra', [4, 5, 4, 2, 2, 2]]]
      .forEach(([inst, city, st, r], i) => s.dept_reviews.push({ id: id(), user_id: 'reviewer' + i + '@demo.roar', institution: inst, city, state: st, years: '2023-2025', teaching: r[0], exposure: r[1], equipment: r[2], workload: r[3], wellbeing: r[4], research: r[5],
        good: ['Daily contouring rounds with consultants.', 'High brachytherapy volume.', 'Supportive seniors.'][i], improve: ['Long hours on the linac schedule.', 'Little protected research time.', ''][i], status: 'published', created_at: t(30 - i) }));
    const sigs = [['head-neck', 'Head and neck', 'headneck'], ['breast', 'Breast', 'breast'], ['gynae', 'Gynaecological cancers and brachytherapy', 'gynae'], ['sbrt', 'SBRT and SRS', 'sbrt'], ['cns', 'Neuro-oncology', 'cns'], ['brachy', 'Brachytherapy', 'brachy'], ['paeds', 'Paediatric radiation oncology', 'paeds'], ['physics', 'Physics and planning', 'physics'], ['palliative', 'Palliative radiotherapy', 'palliative'], ['research-methods', 'Research methods', 'research']];
    sigs.forEach(([sl, name, topic]) => { if (!s.groups.some(g => g.slug === sl)) s.groups.push({ slug: sl, kind: 'sig', name, topic, description: '', leads: '', created_at: t(40) }); });
    s.group_members.push({ group_slug: 'sbrt', user_id: 'kabir@demo.roar' }, { group_slug: 'gynae', user_id: 'meera@demo.roar' });
    const ama = id();
    s.ama_sessions.push({ id: ama, title: 'Ask about brachytherapy fellowships abroad', expert: 'Dr. Meera Iyer', expert_bio: 'Consultant radiation oncologist; did a brachytherapy fellowship in Europe.', opens_at: t(2), closes_at: new Date(Date.now() + 5 * 864e5).toISOString(), published: true, created_at: t(2) });
    s.ama_questions.push({ id: id(), ama_id: ama, user_id: 'riya@demo.roar', name: 'Dr. Riya Sharma', question: 'How early should I contact a host department for the ESO fellowship?', answer: 'Six to nine months before the deadline. Hosts need time to agree a training plan with you.', answered_at: t(1), hidden: false, created_at: t(2) });
    (s.community.profiles || []).forEach(p => { if (p.id === 'kabir@demo.roar') Object.assign(p, { listed: true, city: 'Pune', state: 'Maharashtra', interests: ['SBRT', 'Thoracic'] }); if (p.id === 'meera@demo.roar') Object.assign(p, { listed: true, city: 'Chennai', state: 'Tamil Nadu', interests: ['Brachytherapy', 'Breast'] }); });
  }

  // ================================================================= Learning
  const { ytId, html: rich } = window.ROAR_RICH;
  const toSec = t => t.split(':').reduce((n, x) => n * 60 + (+x || 0), 0);

  async function recordings() {
    if (!canLearn()) return page('learning', 'recordings', head('Learning', 'Recorded sessions') + gate('The recordings library'));
    const [rows, done] = await Promise.all([D.recordings(), D.viewed()]);
    page('learning', 'recordings', head('Learning', 'Recorded sessions', 'Recordings of ROAR teaching sessions. Watch one, answer its short questions, and the CME hours go into your learning log.') + `
      <h2 class="sr-only">Recordings</h2><div class="x-grid">${rows.length ? rows.map(r => `<a class="panel glass x-card" href="#learning/recording/${esc(r.id)}">
        <div class="x-meta">${r.topic ? tag(r.topic) : ''}${done.has(r.id) ? tag('Done', 'tag-ok') : ''}${+r.cme_hours ? tag(r.cme_hours + ' CME h') : ''}</div>
        <h3>${esc(r.title)}</h3><p class="muted">${esc(r.speaker || '')}${r.recorded_on ? ' · ' + fmt(r.recorded_on) : ''}</p></a>`).join('')
        : '<div class="card empty-state">No recordings yet. Sessions will appear here after they are held.</div>'}</div>`);
  }

  async function recording(rid) {
    if (!canLearn()) return page('learning', 'recording', head('Learning', 'Recorded session') + gate('The recordings library'));
    const [rows, done, quiz] = await Promise.all([D.recordings(), D.viewed(), D.quiz(rid)]);
    const r = rows.find(x => x.id === rid);
    if (!r) return page('learning', 'recording', '<div class="card empty-state">That recording was not found. <a href="#learning/recordings">All recordings</a></div>');
    const yt = ytId(r.video_url), drive = /drive\.google\.com\/file\/d\/([\w-]+)/.exec(r.video_url || '');
    const player = yt ? `<div class="x-video"><iframe id="x-player" src="https://www.youtube-nocookie.com/embed/${yt}?rel=0" title="${esc(r.title)}" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy"></iframe></div>`
      : drive ? `<div class="x-video"><iframe src="https://drive.google.com/file/d/${drive[1]}/preview" title="${esc(r.title)}" allow="fullscreen"></iframe></div>`
      : `<p><a class="btn btn-primary" href="${safeUrl(r.video_url)}" target="_blank" rel="noopener">Open the recording</a></p>`;
    const chapters = lines(r.chapters).map(l => { const m = l.match(/^(\d{1,2}:\d{2}(?::\d{2})?)\s+(.*)$/); return m ? { t: m[1], label: m[2] } : { t: '', label: l }; });
    page('learning', 'recording', `<p class="x-back"><a href="#learning/recordings">← All recordings</a></p>
      ${head(esc(r.topic || 'Recorded session'), esc(r.title), esc([r.speaker, r.recorded_on && fmt(r.recorded_on)].filter(Boolean).join(' · ')))}
      <div class="x-two"><div>${player}${r.summary ? `<div class="panel glass"><h2>Summary</h2><p class="x-pre">${rich(r.summary)}</p></div>` : ''}</div>
      <div>${chapters.length ? `<div class="panel glass"><h2>Chapters</h2><ol class="x-chapters">${chapters.map(c => `<li>${c.t && yt ? `<button type="button" class="linklike" data-t="${toSec(c.t)}">${esc(c.t)}</button>` : esc(c.t)} ${esc(c.label)}</li>`).join('')}</ol></div>` : ''}
      <div class="panel glass" id="x-quiz"><h2>Check your learning</h2>
        ${done.has(r.id) ? `<p class="notice good" style="margin:0">Done. ${+r.cme_hours ? esc(r.cme_hours) + ' CME hours were added to your <a href="#learning">learning log</a>.' : ''}</p>`
        : quiz.length ? `<form class="pform" id="x-quiz-form">${quiz.map((x, i) => `<fieldset class="x-q"><legend>${i + 1}. ${esc(x.q)}</legend>${x.options.map((o, j) => `<label class="check"><input type="radio" name="q${i}" value="${j}" required> ${esc(o)}</label>`).join('')}</fieldset>`).join('')}
            <button class="btn btn-primary">Submit answers</button><p class="hint" id="x-quiz-msg" role="status"></p></form>`
        : `<form id="x-quiz-form"><p>This recording has no questions. Mark it as watched${+r.cme_hours ? ' to add ' + esc(r.cme_hours) + ' CME hours to your log' : ''}.</p><button class="btn btn-primary">I have watched it</button></form>`}
      </div></div></div>`);
    $$('[data-t]').forEach(b => b.addEventListener('click', () => { const f = $('#x-player'); if (f) f.src = `https://www.youtube-nocookie.com/embed/${yt}?rel=0&autoplay=1&start=${b.dataset.t}`; }));
    const form = $('#x-quiz-form');
    if (form) form.addEventListener('submit', async e => {
      e.preventDefault();
      const answers = quiz.map((x, i) => +((form.querySelector(`input[name=q${i}]:checked`) || {}).value ?? -1));
      try {
        const wrong = await D.complete(r.id, answers);
        if (wrong > 0) { $('#x-quiz-msg').textContent = `${wrong} ${wrong === 1 ? 'answer is' : 'answers are'} not right yet. Have another look and try again.`; return; }
        ctx.toast('Done' + (+r.cme_hours ? ': CME hours added to your log' : ''));
        recording(rid);
      } catch (err) { ctx.fail(err); }
    });
  }

  async function journalClub() {
    if (!canLearn()) return page('learning', 'journal-club', head('Learning', 'Journal club') + gate('Journal club'));
    const clubs = await D.clubs();
    const cur = clubs[0];
    page('learning', 'journal-club', head('Learning', 'Journal club', 'One paper a month, chosen by the Academic Society. Read it, bring your answers to the questions, and add your thoughts below.') +
      (clubs.length ? clubs.map((c, i) => `<div class="panel glass x-club" id="club-${esc(c.id)}">
        <div class="x-meta">${tag(new Date(c.month).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }))}${i === 0 ? tag('This month', 'tag-roar') : ''}</div>
        <h2>${esc(c.title)}</h2>
        ${c.citation ? `<p class="muted">${esc(c.citation)}</p>` : ''}
        <p>${c.url ? `<a class="btn btn-glass small" href="${safeUrl(c.url)}" target="_blank" rel="noopener">Read the paper</a> ` : ''}${c.meeting_at && Date.parse(c.meeting_at) > Date.now() - 3 * 36e5 ? `<span class="x-when">Discussion: ${esc(ctx.fmtTime ? ctx.fmtTime(c.meeting_at) : fmt(c.meeting_at))}</span> ${c.meeting_url ? `<a class="btn btn-primary small" href="${safeUrl(c.meeting_url)}" target="_blank" rel="noopener">Join the meeting</a>` : ''}` : ''}</p>
        ${c.presenter ? `<p><b>Presented by</b> ${esc(c.presenter)}</p>` : ''}
        ${c.why ? `<p class="x-pre">${rich(c.why)}</p>` : ''}
        ${c.questions ? `<h3>Questions to think about</h3><ol>${lines(c.questions).map(q => `<li>${esc(q)}</li>`).join('')}</ol>` : ''}
        ${c.summary ? `<h3>Summary of the discussion</h3><p class="x-pre">${rich(c.summary)}</p>` : ''}
        <details${i === 0 ? ' open' : ''}><summary>Discussion</summary><div class="x-comments" data-club="${esc(c.id)}">Loading…</div></details>
      </div>`).join('') : '<div class="card empty-state">The first journal club paper will appear here.</div>'));
    const draw = async el => {
      const cid = el.dataset.club;
      const cs = await D.clubComments(cid);
      el.innerHTML = (cs.length ? cs.map(c => `<div class="hub-row"><div><b>${esc(c.name)}</b> <span class="when">${fmt(c.created_at)}</span><p class="x-pre" style="margin:4px 0 0">${rich(c.body, { showHost: true, rel: 'nofollow ugc' })}</p></div>${c.user_id === uid || ctx.isFounder ? `<button class="btn btn-glass small" data-delc="${esc(c.id)}" type="button">Delete</button>` : ''}</div>`).join('') : '<p class="muted">No comments yet.</p>') +
        `<form class="pform x-cform"><label for="c-${esc(cid)}">Add a comment</label><textarea id="c-${esc(cid)}" required minlength="2" maxlength="4000" rows="3"></textarea><button class="btn btn-primary small" style="margin-top:8px">Post</button></form>`;
      el.querySelector('form').addEventListener('submit', async e => { e.preventDefault(); try { await D.addClubComment({ club_id: cid, name: myName() || 'ROAR member', body: el.querySelector('textarea').value.trim() }); draw(el); } catch (err) { ctx.fail(err); } });
      el.querySelectorAll('[data-delc]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Delete this comment?')) return; try { await D.delClubComment(b.dataset.delc); draw(el); } catch (err) { ctx.fail(err); } }));
    };
    $$('.x-comments').forEach(el => draw(el).catch(ctx.fail));
    void cur;
  }

  async function examGroups() {
    if (!canLearn()) return page('learning', 'exam-groups', head('Learning', 'Exam groups') + gate('Exam groups'));
    const [gs, mine] = await Promise.all([D.groups(), D.myGroups()]);
    const joined = new Set(mine.map(m => m.group_id));
    const up = gs.filter(g => !g.exam_date || g.exam_date >= today());
    page('learning', 'exam-groups', head('Learning', 'Exam groups', 'Join the group for your exam to follow a shared week-by-week plan. If you like, show your Academy practice on the group leaderboard.') +
      `<h2 class="sr-only">Exam groups</h2><div class="x-grid">${up.length ? up.map(g => `<a class="panel glass x-card" href="#learning/exam-group/${esc(g.id)}">
        <div class="x-meta">${joined.has(g.id) ? tag('Joined', 'tag-ok') : ''}${g.exam_date ? tag(daysTo(g.exam_date) + ' days to go') : ''}</div>
        <h3>${esc(g.exam)} · ${esc(g.sitting)}</h3><p class="muted">${g.exam_date ? 'Exam on ' + fmt(g.exam_date) : 'Date to be announced'}</p></a>`).join('')
        : '<div class="card empty-state">No exam groups yet. The Founders\' Council opens one for each major exam sitting.</div>'}</div>`);
  }

  async function examGroup(gid) {
    if (!canLearn()) return page('learning', 'exam-group', head('Learning', 'Exam group') + gate('Exam groups'));
    const [gs, mine] = await Promise.all([D.groups(), D.myGroups()]);
    const g = gs.find(x => x.id === gid);
    if (!g) return page('learning', 'exam-group', '<div class="card empty-state">That group was not found. <a href="#learning/exam-groups">All groups</a></div>');
    const me = mine.find(m => m.group_id === gid);
    const board = me ? await D.board(gid) : null;
    const plan = lines(g.plan);
    const weeksLeft = g.exam_date ? Math.max(0, Math.ceil(daysTo(g.exam_date) / 7)) : null;
    const curWeek = weeksLeft != null && plan.length ? Math.min(plan.length, Math.max(1, plan.length - weeksLeft + 1)) : null;
    page('learning', 'exam-group', `<p class="x-back"><a href="#learning/exam-groups">← All exam groups</a></p>
      ${head('Exam group', esc(g.exam + ' · ' + g.sitting), g.exam_date ? `Exam on ${fmt(g.exam_date)}: ${daysTo(g.exam_date)} days to go.` : '')}
      <div class="x-two"><div class="panel glass"><h2>Study plan</h2>
        ${plan.length ? `<p class="muted">One block a week${weeksLeft != null ? `, ending in the week of the exam. ${curWeek ? 'You should be on block ' + curWeek + ' now.' : ''}` : '.'}</p>
          <ol class="x-plan">${plan.map((p, i) => `<li class="${curWeek === i + 1 ? 'now' : curWeek > i + 1 ? 'past' : ''}">${esc(p)}</li>`).join('')}</ol>` : '<p class="muted">The plan will be added soon.</p>'}
        <p style="margin:12px 0 0"><a class="btn btn-glass small" href="#academy">Practise in the Academy</a></p></div>
      <div class="panel glass"><h2>${me ? 'Leaderboard' : 'Join this group'}</h2>
        ${me ? `<p class="muted">Questions answered in the Academy in the last 30 days, by members who chose to be shown. ${board ? board.members + ' in the group.' : ''}</p>
          ${board && board.board.length ? `<ol class="x-board">${board.board.map(b => `<li class="${b.me ? 'me' : ''}"><span>${esc(b.name)}</span><b>${esc(b.answers)}</b></li>`).join('')}</ol>` : '<p>Nobody is on the leaderboard yet.</p>'}
          <form class="pform" id="eg-opts"><label class="check"><input type="checkbox" id="eg-board"${me.on_board ? ' checked' : ''}> Show me on the leaderboard as <b>${esc(me.name)}</b></label>
          <button class="btn btn-glass small" type="submit">Save</button> <button class="btn btn-glass small" type="button" id="eg-leave">Leave the group</button></form>`
        : `<form class="pform" id="eg-join"><div class="row one"><div><label for="eg-name">Name shown to the group</label><input id="eg-name" required minlength="2" maxlength="80" value="${esc(myName())}"></div></div>
          <label class="check"><input type="checkbox" id="eg-board2"> Show me on the leaderboard</label><button class="btn btn-primary">Join</button></form>`}
      </div></div>`);
    const j = $('#eg-join');
    if (j) j.addEventListener('submit', async e => { e.preventDefault(); try { await D.joinGroup({ group_id: gid, name: $('#eg-name').value.trim(), on_board: $('#eg-board2').checked }); ctx.toast('Joined'); examGroup(gid); } catch (err) { ctx.fail(err); } });
    const o = $('#eg-opts');
    if (o) {
      o.addEventListener('submit', async e => { e.preventDefault(); try { await D.joinGroup({ group_id: gid, name: me.name, on_board: $('#eg-board').checked }); ctx.toast('Saved'); examGroup(gid); } catch (err) { ctx.fail(err); } });
      $('#eg-leave').addEventListener('click', async () => { if (!confirm('Leave this exam group?')) return; try { await D.leaveGroup(gid); examGroup(gid); } catch (err) { ctx.fail(err); } });
    }
  }

  const IMG = { filter: '', i: 0 };
  async function images() {
    if (!canLearn()) return page('learning', 'images', head('Learning', 'Image questions') + gate('Image questions'));
    const all = await D.images();
    const mods = [...new Set(all.map(q => q.modality))];
    const qs = all.filter(q => !IMG.filter || q.modality === IMG.filter);
    const right = all.filter(q => q.done === true).length;
    if (IMG.i >= qs.length) IMG.i = 0;
    const q = qs[IMG.i];
    page('learning', 'images', head('Learning', 'Image questions', 'Questions built on CT, MRI, contours, plans and DVHs. Every image has its source listed and contains nothing that could identify a patient.') +
      `<div class="toolbar x-toolbar"><label>Show <select id="iq-f"><option value="">All (${all.length})</option>${mods.map(m => `<option${m === IMG.filter ? ' selected' : ''}>${esc(m)}</option>`).join('')}</select></label>
        <span class="muted">${right} of ${all.length} answered correctly</span></div>
      ${q ? `<div class="panel glass x-iq"><div class="x-meta">${tag(q.modality)}${q.topic ? tag(q.topic) : ''}${q.done === true ? tag('Answered correctly', 'tag-ok') : q.done === false ? tag('Try again') : ''}<span class="muted">Question ${IMG.i + 1} of ${qs.length}</span></div>
        <div class="x-iq-grid"><figure><img id="iq-img" alt="Image for question ${IMG.i + 1}" src=""><figcaption>${esc(q.credit)}</figcaption></figure>
        <div><p class="x-stem">${esc(q.stem)}</p><div class="x-opts">${q.options.map((o, j) => `<button class="btn btn-glass" type="button" data-opt="${j}">${String.fromCharCode(65 + j)}. ${esc(o)}</button>`).join('')}</div>
        <div id="iq-res" role="status"></div>
        <p style="margin-top:14px"><button class="btn btn-glass small" id="iq-prev" type="button"${IMG.i ? '' : ' disabled'}>Previous</button> <button class="btn btn-glass small" id="iq-next" type="button"${IMG.i < qs.length - 1 ? '' : ' disabled'}>Next</button></p></div></div></div>`
      : '<div class="card empty-state">No image questions yet. The Academic Society adds them through the Founders\' console.</div>'}`);
    $('#iq-f').addEventListener('change', e => { IMG.filter = e.target.value; IMG.i = 0; images(); });
    if (!q) return;
    D.imageUrl(q.image_path).then(u => { const im = $('#iq-img'); if (im) im.src = u; }).catch(ctx.fail);
    $$('[data-opt]').forEach(b => b.addEventListener('click', async () => {
      try {
        const r = await D.answerImage(q.id, +b.dataset.opt);
        $$('[data-opt]').forEach(x => { x.disabled = true; if (+x.dataset.opt === r.answer) x.classList.add('right'); else if (x === b) x.classList.add('wrong'); });
        $('#iq-res').innerHTML = `<div class="notice ${r.correct ? 'good' : 'warn'}"><b>${r.correct ? 'Correct.' : 'Not quite: the answer is ' + String.fromCharCode(65 + r.answer) + '.'}</b> ${esc(r.explanation || '')}</div>`;
      } catch (err) { ctx.fail(err); }
    }));
    $('#iq-prev').addEventListener('click', () => { IMG.i--; images(); });
    $('#iq-next').addEventListener('click', () => { IMG.i++; images(); });
  }

  function calendar() {
    const ics = new URL('../events.ics', location.href).href;
    const webcal = ics.replace(/^https?:/, 'webcal:');
    page('learning', 'calendar', head('Learning', 'ROAR events in your calendar', 'Subscribe once and ROAR sessions, courses and deadlines appear in your phone or computer calendar, and stay up to date.') +
      `<div class="x-two"><div class="panel glass"><h2>Subscribe</h2>
        <p><a class="btn btn-primary" href="${esc(webcal)}">Subscribe on iPhone, iPad or Mac</a></p>
        <p><a class="btn btn-glass" href="https://calendar.google.com/calendar/r?cid=${encodeURIComponent(webcal)}" target="_blank" rel="noopener">Add to Google Calendar</a></p>
        <p><a class="btn btn-glass" href="${esc(ics)}" download>Download the calendar file</a></p>
        <p class="hint">Outlook: Add calendar → Subscribe from web, and paste the address below.</p>
        <div class="invite-link"><input readonly value="${esc(ics)}" aria-label="Calendar address" id="ics-url"><button class="btn btn-glass small" type="button" id="ics-copy">Copy</button></div></div>
      <div class="panel glass"><h2>What is included</h2><p>Every event published in ROAR's events calendar: ROAR sessions (with CME hours), conferences, courses and application deadlines. The calendar refreshes every day; your calendar app checks it every few hours.</p>
        <p class="muted">Calendar apps decide how often to check. Google Calendar can take up to a day to show changes.</p></div></div>`);
    $('#ics-copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText(ics); ctx.toast('Address copied'); } catch (e) { $('#ics-url').select(); } });
  }

  // ================================================================= Careers
  // ---- Fellowship directory helpers
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const monthYear = d => { const [y, m] = d.split('-'); return MONTHS[+m - 1] + ' ' + y; };
  // When the next round closes, as a sortable number and a label. Expected dates are our estimate from the last cycle.
  function nextInfo(f) {
    const n = f.next;
    if (n && n.rolling) return { sort: 9e14, label: 'Rolling: apply any time', short: 'Rolling', cls: 'fw-roll' };
    if (!n || !n.date) return { sort: 9e15, label: 'No date published: watch the official page', short: 'Watch the page', cls: 'fw-none' };
    const days = daysTo(n.date);
    if (n.sure) {
      if (days < 0) return { sort: 9e15, label: `Closed ${fmt(n.date)}; next round not announced`, short: 'Closed', cls: 'fw-none' };
      return { sort: days, days, label: `Closes ${fmt(n.date)} (${days === 0 ? 'today' : days + (days === 1 ? ' day' : ' days') + ' left'})`, short: 'Closes ' + fmt(n.date), cls: days <= 45 ? 'fw-soon' : 'fw-open', date: n.date, sure: true };
    }
    return { sort: Math.max(days, 0) + 0.5, days, label: `Expected around ${monthYear(n.date)} (estimate from the last cycle)`, short: '~ ' + monthYear(n.date), cls: 'fw-est', date: n.date, sure: false };
  }
  // Requirements that are not already covered by a standard step (the host agreement is its own step).
  const extraNeeds = f => (f && f.needs || []).filter(x => !(f.docs.includes('host') && /\bhost\b/i.test(x)) && !(f.docs.includes('english') && /IELTS|OET|English/i.test(x)));
  const isAbroad = f => f.country !== 'India';
  function icsDownload(title, date, url) {
    const d = date.replace(/-/g, ''), stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const clean = s => String(s).replace(/[,;\\]/g, m => '\\' + m).replace(/\n/g, '\\n');
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ROAR//Applications//EN', 'BEGIN:VEVENT', `UID:${d}-${Math.random().toString(36).slice(2)}@roar`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${d}`, `SUMMARY:${clean('Deadline: ' + title)}`, url ? `URL:${url}` : '', 'BEGIN:VALARM', 'TRIGGER:-P14D', 'ACTION:DISPLAY', `DESCRIPTION:${clean('Two weeks to the deadline: ' + title)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    a.download = 'roar-deadline.ics'; document.body.appendChild(a); a.click(); a.remove();
  }

  const FS = { q: '', country: '', kind: '', topic: '', funding: '', when: '', sort: 'country' };
  const countrySlug = c => c.toLowerCase().replace(/[^a-z]+/g, '-').replace(/^-|-$/g, '');
  const COUNTRY_ORDER = () => (FW.ORDER || []).filter(c => FW.list.some(f => f.country === c));
  const isPaid = f => f.funding === 'Paid post' || f.funding === 'Funded';

  // Directory: #careers/fellowships (countries), #careers/fellowships/all (combined list), #careers/fellowships/<country>
  async function fellowships(arg) {
    const all = FW.list;
    const tracked = new Set(canLearn() ? (await D.apps()).map(a => a.fellowship_id).filter(Boolean) : []);
    const countries = COUNTRY_ORDER();
    const realCountries = countries.filter(c => c !== 'Across Europe');
    const view = !arg ? 'countries' : arg === 'all' ? 'all' : 'country';
    const country = view === 'country' ? countries.find(c => countrySlug(c) === arg) : null;
    if (view === 'country' && !country) return page('careers', 'fellowships', '<div class="card empty-state">That country is not in the directory. <a href="#careers/fellowships">All countries</a></div>');
    const trackTag = f => tracked.has(f.id) ? tag('Tracking', 'tag-warn') : '';
    const tabs = `<div class="fw-tabs" role="tablist" aria-label="Directory view">
        <a role="tab" href="#careers/fellowships" class="${view !== 'all' ? 'on' : ''}"${view !== 'all' ? ' aria-selected="true"' : ''}>By country</a>
        <a role="tab" href="#careers/fellowships/all" class="${view === 'all' ? 'on' : ''}"${view === 'all' ? ' aria-selected="true"' : ''}>All fellowships <b>${all.length}</b></a></div>`;
    const help = `<div class="panel glass"><h2>Applying?</h2><p>Open a fellowship and choose <b>Track this application</b>: ROAR builds a checklist for it, plans the dates back from the deadline and keeps your referees in one place. Use the <a href="#careers/templates">templates</a> for your statement, referee letters and emails to hosts, build your CV in the <a href="#careers/cv">CV builder</a>, and ask a <a href="#mentorship">ROAR mentor</a> to read your draft. Know a radiation oncology fellowship we have missed? Tell a Council member and we will add it.</p></div>`;

    // ---------- Countries
    if (view === 'countries') {
      const soon = all.map(f => [f, nextInfo(f)]).filter(([, n]) => n.days >= 0 && n.days <= 365).sort((a, b) => a[1].sort - b[1].sort);
      page('careers', 'fellowships', head('Careers', 'Radiation oncology fellowships', `${all.length} radiation oncology fellowships in India and ${realCountries.length - 1} other countries, with who can apply, what each one asks for and when it closes. Checked on ${fmt(FW.CHECKED)}; always confirm on the official page.`) + tabs +
        `<div class="fw-stats"><div><b>${all.length}</b><span>fellowships</span></div><div><b>${realCountries.length}</b><span>countries</span></div><div><b>${all.filter(isPaid).length}</b><span>paid or funded</span></div><div><b>${soon.length}</b><span>closing in the next year</span></div></div>
        <h2 class="fw-h2">Choose a country</h2>
        <div class="fw-countries">${countries.map(c => {
          const fs = all.filter(f => f.country === c), info = FW.COUNTRIES[c] || {};
          const cities = [...new Set(fs.map(f => (f.city || '').split(/[,(]/)[0].trim()).filter(Boolean))].slice(0, 4);
          return `<a class="fw-ctile" href="#careers/fellowships/${countrySlug(c)}">
            <span class="fw-code" aria-hidden="true">${esc(info.code || c.slice(0, 2).toUpperCase())}</span>
            <span class="fw-ctile-main"><b>${esc(c)}</b><span class="fw-ccount">${fs.length} ${fs.length === 1 ? 'fellowship' : 'fellowships'}${fs.filter(isPaid).length ? ' · ' + fs.filter(isPaid).length + ' paid or funded' : ''}</span>
              <span class="fw-cblurb">${esc(info.blurb || '')}</span>
              ${cities.length ? `<span class="fw-ccities">${cities.map(esc).join(' · ')}</span>` : ''}</span>
            <span class="fw-arrow" aria-hidden="true">→</span></a>`;
        }).join('')}</div>
        ${soon.length ? `<h2 class="fw-h2">Closing in the next year</h2><div class="panel glass fw-soonlist">${soon.map(([f, n]) => `<a class="fw-row" href="#careers/fellowship/${esc(f.id)}"><span class="fw-row-name"><b>${esc(f.name)}</b><small>${esc(f.org)} · ${esc(f.country)}</small></span><span class="fw-dl ${n.cls}">${esc(n.short)}</span>${trackTag(f)}</a>`).join('')}</div>` : ''}
        <p class="hint fw-legend"><span class="fw-dl fw-open">Closes</span> date published for the coming round · <span class="fw-dl fw-est">~ Month</span> expected, estimated from the last round · <span class="fw-dl fw-roll">Rolling</span> apply any time</p>` + help);
      return;
    }

    // ---------- One country: every fellowship in full
    if (view === 'country') {
      const fs = all.filter(f => f.country === country).sort((a, b) => nextInfo(a).sort - nextInfo(b).sort || a.name.localeCompare(b.name));
      const info = FW.COUNTRIES[country] || {};
      const i = countries.indexOf(country), prev = countries[i - 1], next = countries[i + 1];
      page('careers', 'fellowships', `<p class="x-back"><a href="#careers/fellowships">← All countries</a></p>
        <div class="fw-chead"><span class="fw-code big" aria-hidden="true">${esc(info.code || '')}</span><div><span class="eyebrow">Radiation oncology fellowships</span><h1>${esc(country)}</h1><p class="lead">${fs.length} ${fs.length === 1 ? 'fellowship' : 'fellowships'}. ${esc(info.blurb || '')}</p></div></div>
        ${(info.need || []).length ? `<div class="panel glass fw-need"><h2>${country === 'Across Europe' ? 'Before you apply' : 'Before you apply in ' + esc(country)}</h2><ul>${info.need.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
        ${fs.length > 2 ? `<nav class="fw-jump" aria-label="Fellowships in ${esc(country)}">${fs.map(f => `<a href="#careers/fellowships/${countrySlug(country)}" data-jump="${esc(f.id)}">${esc(f.org.split(/[,(]/)[0].trim())}</a>`).join('')}</nav>` : ''}
        ${fs.map(f => { const n = nextInfo(f); return `<article class="panel glass fw-entry" id="fw-${esc(f.id)}">
          <div class="fw-entry-head"><div><div class="x-meta">${tag(f.kind)}${tag(f.funding, isPaid(f) ? 'tag-ok' : '')}${trackTag(f)}</div>
            <h2>${esc(f.name)}</h2><p class="muted">${esc(f.org)}${f.city ? ' · ' + esc(f.city) : ''}</p></div>
            <span class="fw-dl ${n.cls}">${esc(n.short)}</span></div>
          <dl class="fw-kv"><div><dt>Duration</dt><dd>${esc(f.duration)}</dd></div><div><dt>Areas</dt><dd>${esc((f.topics || []).join(', '))}</dd></div><div><dt>Funding</dt><dd>${esc(f.money)}</dd></div></dl>
          <div class="fw-cols"><div><h3>Who can apply</h3><p>${esc(f.who)}</p>${(f.needs || []).length ? `<h3>Key requirements</h3><ul>${f.needs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</div>
            <div><h3>When</h3><p>${esc(f.cycle)}</p><h3>Documents</h3><p class="x-small">${esc(f.docs.map(d => (FW.DOCS[d] || d).replace(/ \(.*\)$/, '')).join(' · '))}</p></div></div>
          <p class="fw-actions"><a class="btn btn-primary small" href="#careers/fellowship/${esc(f.id)}">${tracked.has(f.id) ? 'Details and my checklist' : 'Details and tracking'}</a> <a class="btn btn-glass small" href="${safeUrl(f.url)}" target="_blank" rel="noopener">Official page</a></p></article>`; }).join('')}
        <div class="fw-pager">${prev ? `<a href="#careers/fellowships/${countrySlug(prev)}">← ${esc(prev)}</a>` : '<span></span>'}<a href="#careers/fellowships/all">All fellowships</a>${next ? `<a href="#careers/fellowships/${countrySlug(next)}">${esc(next)} →</a>` : '<span></span>'}</div>` + help);
      $$('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const el = document.getElementById('fw-' + a.dataset.jump); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
      return;
    }

    // ---------- All fellowships: one combined list with filters
    const uniq = k => [...new Set(all.flatMap(f => [].concat(f[k] || [])))].sort();
    const opt = (v, cur, label) => `<option value="${esc(v)}"${cur === v ? ' selected' : ''}>${esc(label || v)}</option>`;
    page('careers', 'fellowships', head('Careers', 'All radiation oncology fellowships', `Every fellowship in the directory in one list. Filter by country, area, funding or deadline, or open a <a href="#careers/fellowships">country</a> for the full details side by side.`) + tabs +
      `<div class="toolbar x-toolbar fw-toolbar"><input type="search" id="fw-q" placeholder="Search by centre, city, technique or requirement" aria-label="Search fellowships" value="${esc(FS.q)}">
        <select id="fw-country" aria-label="Country">${opt('', FS.country, 'All countries')}${countries.map(c => opt(c, FS.country)).join('')}</select>
        <select id="fw-kind" aria-label="Type">${opt('', FS.kind, 'All types')}${uniq('kind').map(k => opt(k, FS.kind)).join('')}</select>
        <select id="fw-topic" aria-label="Area">${opt('', FS.topic, 'All areas')}${uniq('topics').map(k => opt(k, FS.topic)).join('')}</select>
        <select id="fw-funding" aria-label="Funding">${opt('', FS.funding, 'Any funding')}${['Paid post', 'Funded', 'Self-funded', 'Varies'].map(k => opt(k, FS.funding)).join('')}</select>
        <select id="fw-when" aria-label="Deadline">${opt('', FS.when, 'Any deadline')}${opt('180', FS.when, 'Closing within 6 months')}${opt('365', FS.when, 'Closing within a year')}${opt('rolling', FS.when, 'Rolling (apply any time)')}</select></div>
      <div class="fw-bar"><p class="muted" id="fw-count" aria-live="polite"></p>
        <div class="fw-bar-r"><label class="fw-sort">Sort <select id="fw-sort" aria-label="Sort">${opt('country', FS.sort, 'Country')}${opt('deadline', FS.sort, 'Next deadline')}${opt('name', FS.sort, 'Name')}</select></label>
        <button type="button" class="btn btn-glass small" id="fw-clear">Clear filters</button></div></div>
      <div class="panel glass fw-table" role="table" aria-label="Fellowships"><div class="fw-trow fw-thead" role="row"><span role="columnheader">Fellowship</span><span role="columnheader">Country</span><span role="columnheader">Duration</span><span role="columnheader">Funding</span><span role="columnheader">Next deadline</span></div><div id="fw-list"></div></div>
      <p class="hint fw-legend"><span class="fw-dl fw-open">Closes</span> date published · <span class="fw-dl fw-est">~ Month</span> expected from the last round · <span class="fw-dl fw-roll">Rolling</span> apply any time</p>` + help);
    const draw = () => {
      const q = FS.q.trim().toLowerCase();
      const shown = all.filter(f => {
        if (FS.country && f.country !== FS.country) return false;
        if (FS.kind && f.kind !== FS.kind) return false;
        if (FS.topic && !(f.topics || []).includes(FS.topic)) return false;
        if (FS.funding && f.funding !== FS.funding) return false;
        if (FS.when) { const n = nextInfo(f); if (FS.when === 'rolling' ? n.cls !== 'fw-roll' : !(n.days >= 0 && n.days <= +FS.when)) return false; }
        return !q || q.split(/\s+/).every(w => [f.name, f.org, f.country, f.city, f.kind, f.who, f.tips, f.cycle, f.funding, (f.topics || []).join(' '), (f.needs || []).join(' ')].join(' ').toLowerCase().includes(w));
      });
      const by = { deadline: (a, b) => nextInfo(a).sort - nextInfo(b).sort || a.name.localeCompare(b.name), name: (a, b) => a.name.localeCompare(b.name), country: (a, b) => countries.indexOf(a.country) - countries.indexOf(b.country) || a.org.localeCompare(b.org) };
      shown.sort(by[FS.sort] || by.country);
      $('#fw-count').textContent = shown.length === all.length ? `All ${all.length} fellowships` : `${shown.length} of ${all.length} fellowships`;
      $('#fw-list').innerHTML = shown.map(f => { const n = nextInfo(f); return `<a class="fw-trow" role="row" href="#careers/fellowship/${esc(f.id)}">
          <span role="cell" class="fw-tname"><b>${esc(f.name)}</b><small>${esc(f.org)}${f.city ? ' · ' + esc(f.city) : ''}</small><span class="fw-topics">${(f.topics || []).map(t => `<span>${esc(t)}</span>`).join('')}</span></span>
          <span role="cell" class="fw-tc"><i>Country</i>${esc(f.country)}</span><span role="cell" class="fw-tc"><i>Duration</i>${esc(f.duration)}</span><span role="cell" class="fw-tc"><i>Funding</i>${esc(f.funding)}</span>
          <span role="cell" class="fw-tc"><i>Next deadline</i><span class="fw-dl ${n.cls}">${esc(n.short)}</span>${trackTag(f)}</span></a>`; }).join('')
        || '<div class="empty-state" style="padding:20px">Nothing matches. <button type="button" class="btn btn-glass small" data-clear>Clear filters</button></div>';
    };
    const clear = () => { Object.assign(FS, { q: '', country: '', kind: '', topic: '', funding: '', when: '' }); fellowships('all'); };
    draw();
    $('#fw-q').addEventListener('input', e => { FS.q = e.target.value; draw(); });
    [['#fw-country', 'country'], ['#fw-kind', 'kind'], ['#fw-topic', 'topic'], ['#fw-funding', 'funding'], ['#fw-when', 'when'], ['#fw-sort', 'sort']]
      .forEach(([s, k]) => $(s).addEventListener('change', e => { FS[k] = e.target.value; draw(); }));
    $('#fw-clear').addEventListener('click', clear);
    $('#fw-list').addEventListener('click', e => { if (e.target.closest('[data-clear]')) clear(); });
  }

  // ---- Application plan: the checklist ROAR builds for a programme. o = days before the deadline.
  const GROUPS = ['Before you apply', 'Requirements and registration', 'Documents', 'Referees', 'Submit', 'After you apply', 'My tasks'];
  function planFor(f) {
    const it = [], add = (group, label, o) => it.push({ id: Math.random().toString(36).slice(2, 9), group, label, s: 0, o: o == null ? null : o, due: null });
    const docs = f ? f.docs : ['cv', 'statement', 'lor2'];
    add('Before you apply', 'Read the official page and confirm this round\'s dates and rules', -90);
    if (!f || docs.includes('host')) add('Before you apply', 'Find a host department or supervisor and get their agreement', -120);
    add('Before you apply', 'Talk it over with your head of department', -100);
    if (docs.includes('noc')) add('Before you apply', 'Ask your institution for a no-objection certificate', -45);
    add('Before you apply', 'Ask a ROAR mentor to review your plan', -75);
    if (docs.includes('english')) add('Requirements and registration', 'Book and sit the English test (IELTS or OET)', -120);
    extraNeeds(f).forEach(n => add('Requirements and registration', n, -60));
    docs.filter(d => !['host', 'noc', 'english', 'lor2', 'lor3'].includes(d)).forEach(d => {
      if (d === 'statement') { add('Documents', 'Draft the personal statement', -40); add('Documents', 'Final personal statement, reviewed by a mentor', -21); }
      else if (d === 'cv') add('Documents', 'Update your CV for this programme', -35);
      else add('Documents', FW.DOCS[d] || d, -30);
    });
    const nl = docs.includes('lor3') ? 3 : docs.includes('lor2') ? 2 : 0;
    if (nl) { add('Referees', `Ask ${nl} referees and send them your CV and statement`, -45); add('Referees', 'Remind referees one week before', -14); add('Referees', 'All letters received or uploaded', -7); }
    add('Submit', 'Check everything against the programme\'s own list', -5);
    add('Submit', 'Submit the application', -2);
    add('Submit', 'Save a copy of the application and the confirmation email', 0);
    add('After you apply', 'Prepare for the interview', null);
    if (!f || isAbroad(f)) { add('After you apply', 'Visa, travel and accommodation', null); add('After you apply', 'Health and travel insurance', null); }
    add('After you apply', 'Accept or decline the offer, and tell your referees the outcome', null);
    return it;
  }
  const addDays = (d, n) => { const x = new Date(d + 'T00:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
  // Dates already in the past start from today rather than showing as overdue.
  function replan(c, deadline) { const t = today(); c.items.forEach(i => { if (i.o != null) { const d = deadline ? addDays(deadline, i.o) : null; i.due = d && d < t && i.s !== 2 ? t : d; } }); }
  // Older entries stored { docKey: true/false }; turn them into the plan format.
  function asPlan(a) {
    const c = a.checklist || {};
    if (c.v === 2) return c;
    return { v: 2, refs: [], items: Object.keys(c).map(k => ({ id: k, group: 'Documents', label: FW.DOCS[k] || k, s: c[k] ? 2 : 0, o: null, due: null })) };
  }
  const AP_STAGES = [['planning', 'Planning'], ['preparing', 'Preparing'], ['submitted', 'Submitted'], ['interview', 'Interview'], ['offer', 'Offer'], ['accepted', 'Accepted']];
  const ENDS = [['not_selected', 'Not selected'], ['withdrawn', 'Withdrawn']];
  const STAGE_LABEL = Object.fromEntries([...AP_STAGES, ...ENDS]);
  const CLOSED = ['accepted', 'not_selected', 'withdrawn'];

  async function fellowship(fid) {
    const f = FW.list.find(x => x.id === fid);
    if (!f) return page('careers', 'fellowship', '<div class="card empty-state">That fellowship was not found. <a href="#careers/fellowships">All fellowships</a></div>');
    const apps = canLearn() ? await D.apps() : [];
    const tracked = apps.find(a => a.fellowship_id === fid);
    const n = nextInfo(f);
    const steps = [
      'Read the official page and confirm this round\'s rules and dates.',
      ...(f.docs.includes('host') ? ['Find a host department or supervisor and get their written agreement before you apply.'] : []),
      ...extraNeeds(f).map(x => 'Sort out: ' + x.charAt(0).toLowerCase() + x.slice(1) + '.'),
      `Gather the documents${f.docs.some(d => d === 'lor2' || d === 'lor3') ? ' and ask your referees at least six weeks ahead' : ''}.`,
      'Write a statement for this programme: say what you will learn here and what you will take back.',
      'Ask a ROAR mentor to read your draft, then submit before the deadline and keep the confirmation.',
    ];
    const overlap = x => (x.topics || []).filter(t => t !== 'General' && (f.topics || []).includes(t)).length;
    const similar = FW.list.filter(x => x.id !== f.id && (overlap(x) || x.country === f.country))
      .sort((a, b) => (b.country === f.country) - (a.country === f.country) || overlap(b) - overlap(a)).slice(0, 4);
    page('careers', 'fellowship', `<p class="x-back"><a href="#careers/fellowships/${countrySlug(f.country)}">← ${esc(f.country)}</a> · <a href="#careers/fellowships/all">All fellowships</a></p>
      ${head(esc(f.kind + ' · ' + f.country + (f.city ? ', ' + f.city : '')), esc(f.name), esc(f.org))}
      <div class="fw-facts">
        <div><span>Next deadline</span><b class="fw-dl ${n.cls}">${esc(n.label)}</b></div>
        <div><span>Duration</span><b>${esc(f.duration)}</b></div>
        <div><span>Funding</span><b>${esc(f.funding)}</b></div>
        <div><span>Areas</span><b>${esc((f.topics || []).join(', '))}</b></div>
      </div>
      <div class="x-two"><div class="panel glass x-fw">
        <h2>Who can apply</h2><p>${esc(f.who)}</p>
        ${(f.needs || []).length ? `<h2>Key requirements</h2><ul class="x-docs">${f.needs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        <h2>When</h2><p>${esc(f.cycle)}</p>
        <h2>Funding and costs</h2><p>${esc(f.money)}</p>
        <h2>How to apply</h2><ol class="fw-steps">${steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol>
        ${f.tips ? `<h2>Tips</h2><p>${esc(f.tips)}</p>` : ''}
        <p class="fw-actions"><a class="btn btn-primary" href="${safeUrl(f.url)}" target="_blank" rel="noopener">Official page</a>${n.date && n.days >= 0 ? ' <button class="btn btn-glass" type="button" id="fw-ics">Add the deadline to my calendar</button>' : ''}</p>
        <p class="hint">Checked on ${fmt(FW.CHECKED)}.${n.sure === false ? ' The deadline shown is our estimate from the last round.' : ''} Rules and dates change each round: confirm on the official page before applying. Spotted something out of date? Tell a Council member.</p></div>
      <div><div class="panel glass"><h2>${canLearn() ? 'Track your application' : 'Documents usually needed'}</h2>
        ${canLearn() ? (tracked ? `<p>You are tracking this application: ${esc(STAGE_LABEL[tracked.status] || tracked.status)}.</p><p><a class="btn btn-primary" href="#careers/applications/${esc(tracked.id)}">Open my checklist →</a></p>`
          : `<p>ROAR builds a checklist for this programme, with dates planned back from the deadline, a referee tracker and a place for notes. Only you can see it.</p>
             <div class="pform"><div class="row one"><div><label for="fw-dd">Deadline for your round</label><input type="date" id="fw-dd" value="${esc(n.date && n.days >= 0 ? n.date : '')}"><p class="hint">${n.sure === false ? 'Pre-filled with our estimate; change it when the call is published.' : 'Leave empty if you do not know it yet.'}</p></div></div></div>
             <button class="btn btn-primary" id="fw-track" type="button">Track this application</button>`) : ''}
        <h3 class="fw-sub">Documents usually needed</h3><ul class="x-docs">${f.docs.map(d => `<li>${esc(FW.DOCS[d] || d)}</li>`).join('')}</ul>
        <p class="muted">Always check the programme's own list.</p>
        ${canLearn() ? '' : '<p class="muted">ROAR members can track applications, deadlines and documents here.</p>'}</div>
        <div class="panel glass"><h2>Help with your application</h2><ul><li><a href="#careers/templates">Templates</a>: statement, referee letter, emails to hosts</li><li><a href="#careers/cv">CV builder</a></li><li><a href="#mentorship">Ask a ROAR mentor</a> to read your draft</li></ul></div>
        ${similar.length ? `<div class="panel glass"><h2>Similar fellowships</h2><ul class="fw-similar">${similar.map(x => `<li><a href="#careers/fellowship/${esc(x.id)}">${esc(x.name)}</a><small>${esc(x.org)} · ${esc(x.country)}</small></li>`).join('')}</ul></div>` : ''}</div></div>`);
    const ic = $('#fw-ics'); if (ic) ic.addEventListener('click', () => icsDownload(f.name + ' (' + f.org + ')', n.date, f.url));
    const b = $('#fw-track');
    if (b) b.addEventListener('click', async () => {
      const deadline = $('#fw-dd').value || null;
      const c = { v: 2, refs: [], items: planFor(f) }; replan(c, deadline);
      try { const a = await D.addApp({ fellowship_id: fid, title: (f.name + ' (' + f.org + ')').slice(0, 200), deadline, checklist: c }); ctx.toast('Added to My applications'); location.hash = '#careers/applications/' + (a && a.id || ''); } catch (err) { ctx.fail(err); }
    });
  }

  const AF = { show: 'active' };
  async function applications(openId) {
    if (!canLearn()) return page('careers', 'applications', head('Careers', 'My applications') + gate('The application tracker'));
    const apps = await D.apps();
    const open = new Set(openId ? [openId] : apps.length === 1 ? [apps[0].id] : []);
    const plans = Object.fromEntries(apps.map(a => [a.id, asPlan(a)]));
    const pct = c => { const n = c.items.length; return n ? Math.round(c.items.filter(i => i.s === 2).length * 100 / n) : 0; };
    const nextUp = c => c.items.filter(i => i.s !== 2).sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999'))[0];
    const visible = a => AF.show === 'all' || (AF.show === 'active' ? !['submitted', 'interview', 'offer', ...CLOSED].includes(a.status) : AF.show === 'waiting' ? ['submitted', 'interview', 'offer'].includes(a.status) : CLOSED.includes(a.status));
    const live = apps.filter(a => !CLOSED.includes(a.status));
    const soon = live.filter(a => a.deadline && daysTo(a.deadline) >= 0).sort((x, y) => x.deadline.localeCompare(y.deadline))[0];
    const tasks = apps.reduce((s, a) => s + plans[a.id].items.length, 0), done = apps.reduce((s, a) => s + plans[a.id].items.filter(i => i.s === 2).length, 0);
    const counts = { active: apps.filter(a => !['submitted', 'interview', 'offer', ...CLOSED].includes(a.status)).length, waiting: apps.filter(a => ['submitted', 'interview', 'offer'].includes(a.status)).length, closed: apps.filter(a => CLOSED.includes(a.status)).length, all: apps.length };

    const dueTag = d => { if (!d) return ''; const k = daysTo(d); return `<span class="ap-due${k < 0 ? ' late' : k <= 7 ? ' soon' : ''}">${k < 0 ? 'overdue' : k === 0 ? 'today' : fmt(d)}</span>`; };
    const itemRow = i => `<li class="ap-item s${i.s}"><button type="button" class="ap-tick" data-cycle="${esc(i.id)}" aria-label="${esc(i.label)}: ${['to do', 'in progress', 'done'][i.s]}. Change" title="To do → In progress → Done"><span aria-hidden="true">${['', '…', '✓'][i.s]}</span></button>
      <span class="ap-label">${esc(i.label)}</span>${dueTag(i.due)}<input type="date" class="ap-date" data-due="${esc(i.id)}" value="${esc(i.due || '')}" aria-label="Due date for ${esc(i.label)}"><button type="button" class="ap-x" data-del-item="${esc(i.id)}" aria-label="Remove ${esc(i.label)}">×</button></li>`;
    const cardHTML = a => {
      const c = plans[a.id], p = pct(c), nx = nextUp(c), f = a.fellowship_id ? FW.list.find(x => x.id === a.fellowship_id) : null;
      const dl = a.deadline ? daysTo(a.deadline) : null;
      const si = AP_STAGES.findIndex(([k]) => k === a.status);
      return `<details class="panel glass ap" data-id="${esc(a.id)}"${open.has(a.id) ? ' open' : ''}>
        <summary><div class="ap-top"><h2>${esc(a.title)}</h2>${dl != null && !CLOSED.includes(a.status) ? tag(dl < 0 ? 'Deadline passed' : dl === 0 ? 'Due today' : dl + ' days left', dl <= 14 ? 'tag-warn' : '') : ''}${CLOSED.includes(a.status) || ENDS.some(([k]) => k === a.status) ? tag(STAGE_LABEL[a.status], a.status === 'accepted' ? 'tag-ok' : '') : ''}</div>
          <div class="ap-sum"><div class="ap-bar" role="progressbar" aria-valuenow="${p}" aria-valuemin="0" aria-valuemax="100" aria-label="Checklist done"><i style="width:${p}%"></i></div><span class="ap-pct">${p}%</span>
          <span class="ap-next">${nx ? 'Next: ' + esc(nx.label) + (nx.due ? ' · ' + (daysTo(nx.due) < 0 ? 'overdue' : fmt(nx.due)) : '') : 'Checklist complete'}</span></div></summary>
        <div class="ap-body">
          <ol class="ap-stages" aria-label="Stage">${AP_STAGES.map(([k, l], i) => `<li><button type="button" data-stage="${k}" class="${i < si ? 'past' : i === si ? 'cur' : ''}"${i === si ? ' aria-current="step"' : ''}>${l}</button></li>`).join('')}</ol>
          <div class="ap-ctrl pform"><div class="row"><div><label>Deadline</label><input type="date" data-deadline value="${esc(a.deadline || '')}"></div>
            <div class="ap-ctrl-btns"><button type="button" class="btn btn-glass small" data-replan>Plan dates back from the deadline</button>${a.deadline ? '<button type="button" class="btn btn-glass small" data-ics>Add to calendar</button>' : ''}</div></div></div>
          ${GROUPS.filter(g => c.items.some(i => i.group === g)).map(g => { const its = c.items.filter(i => i.group === g).sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999')); return `<section class="ap-group"><h3>${esc(g)} <span class="muted">${its.filter(i => i.s === 2).length}/${its.length}</span></h3><ul>${its.map(itemRow).join('')}</ul></section>`; }).join('')}
          <form class="ap-add" data-add-item><input name="label" maxlength="160" placeholder="Add your own task" aria-label="New task" required><input type="date" name="due" aria-label="Due date"><button class="btn btn-glass small">Add</button></form>
          <section class="ap-group"><h3>Referees</h3>
            ${c.refs.length ? `<table class="ap-refs"><thead><tr><th>Name</th><th>Asked on</th><th>Letter received</th><th></th></tr></thead><tbody>${c.refs.map((r, i) => `<tr><td>${esc(r.name)}</td><td><input type="date" data-ref-asked="${i}" value="${esc(r.asked || '')}" aria-label="Date you asked ${esc(r.name)}"></td><td><label class="check"><input type="checkbox" data-ref-got="${i}"${r.got ? ' checked' : ''}> ${r.got ? 'Yes' : 'Not yet'}</label></td><td><button type="button" class="ap-x" data-ref-del="${i}" aria-label="Remove ${esc(r.name)}">×</button></td></tr>`).join('')}</tbody></table>` : (a.referees ? `<p class="muted">Earlier notes: ${esc(a.referees)}</p>` : '<p class="muted">Add each referee to keep track of who has sent a letter.</p>')}
            <form class="ap-add" data-add-ref><input name="name" maxlength="120" placeholder="Referee's name and post" aria-label="Referee" required><button class="btn btn-glass small">Add referee</button></form></section>
          <section class="ap-group"><h3><label for="ap-n-${esc(a.id)}">Notes</label></h3><textarea id="ap-n-${esc(a.id)}" data-notes maxlength="4000" rows="3" placeholder="Contacts, interview questions, what the host said">${esc(a.notes || '')}</textarea></section>
          <div class="ap-foot"><span class="ap-links">${f ? `<a href="#careers/fellowship/${esc(f.id)}">Programme details</a> · <a href="${safeUrl(f.url)}" target="_blank" rel="noopener">Official page</a> · ` : ''}<a href="#careers/templates">Templates</a> · <a href="#mentorship">Ask a mentor</a></span>
            <span>${ENDS.map(([k, l]) => `<button type="button" class="btn btn-glass small" data-stage="${k}">${l}</button>`).join(' ')} <button type="button" class="btn btn-glass small" data-remove>Remove</button></span></div>
          <p class="hint ap-saved" aria-live="polite"></p>
        </div></details>`;
    };

    page('careers', 'applications', head('Careers', 'My applications', 'A checklist for every application, with dates planned back from the deadline, your referees and notes in one place. Only you can see this.') +
      (apps.length ? `<div class="ap-stats">
          <div><span>Applications</span><b>${apps.length}</b><small>${live.length} in progress</small></div>
          <div><span>Next deadline</span><b>${soon ? daysTo(soon.deadline) + ' days' : '—'}</b><small>${soon ? esc(soon.title) : 'None set'}</small></div>
          <div><span>Tasks done</span><b>${done}/${tasks}</b><small>across all applications</small></div></div>
        <div class="fw-view ap-filter" role="group" aria-label="Show">${[['active', 'Preparing'], ['waiting', 'Submitted'], ['closed', 'Closed'], ['all', 'All']].map(([k, l]) => `<button type="button" data-show="${k}" class="${AF.show === k ? 'on' : ''}">${l} <b>${counts[k]}</b></button>`).join('')}</div>
        <div id="ap-list">${apps.filter(visible).map(cardHTML).join('') || '<div class="card empty-state">Nothing here. Choose another tab above.</div>'}</div>`
        : '<div class="card empty-state">No applications yet. Open a programme in the <a href="#careers/fellowships">fellowship directory</a> and choose "Track this application", or add your own below.</div>') +
      `<form class="panel glass pform" id="app-add"><h2>Add an application that is not in the directory</h2><div class="row"><div><label for="aa-t">Programme</label><input id="aa-t" required minlength="2" maxlength="200"></div><div><label for="aa-d">Deadline</label><input id="aa-d" type="date"></div></div><button class="btn btn-primary small">Add with a standard checklist</button></form>`);

    const timers = {};
    const save = (a, msg) => {
      const el = ctx.root.querySelector(`.ap[data-id="${a.id}"] .ap-saved`);
      if (el) el.textContent = 'Saving…';
      clearTimeout(timers[a.id]);
      timers[a.id] = setTimeout(async () => {
        const c = plans[a.id];
        const refs = c.refs.map(r => r.name + (r.got ? ' (received)' : r.asked ? ' (asked ' + r.asked + ')' : '')).join('; ').slice(0, 1000) || a.referees || null;
        try { await D.saveApp(a.id, { status: a.status, deadline: a.deadline || null, notes: (a.notes || '').trim() || null, referees: refs, checklist: c }); const e2 = ctx.root.querySelector(`.ap[data-id="${a.id}"] .ap-saved`); if (e2) e2.textContent = msg || 'Saved'; } catch (err) { ctx.fail(err); }
      }, 500);
    };
    const redraw = (a, msg) => {
      const el = ctx.root.querySelector(`.ap[data-id="${a.id}"]`); if (!el) return;
      open.add(a.id); el.outerHTML = cardHTML(a); save(a, msg);
    };
    const list = $('#ap-list');
    if (list) {
      const appOf = el => { const d = el.closest('.ap'); return d && apps.find(x => x.id === d.dataset.id); };
      list.addEventListener('toggle', e => { const a = appOf(e.target); if (a) e.target.open ? open.add(a.id) : open.delete(a.id); }, true);
      list.addEventListener('click', e => {
        const t = e.target.closest('button'); if (!t) return; const a = appOf(t); if (!a) return; const c = plans[a.id];
        if (t.dataset.cycle) { const i = c.items.find(x => x.id === t.dataset.cycle); i.s = (i.s + 1) % 3; redraw(a); }
        else if (t.dataset.delItem) { c.items = c.items.filter(x => x.id !== t.dataset.delItem); redraw(a); }
        else if (t.dataset.stage) { a.status = t.dataset.stage; redraw(a); }
        else if ('replan' in t.dataset) { if (!a.deadline) return ctx.toast('Set the deadline first'); replan(c, a.deadline); redraw(a, 'Dates planned back from ' + fmt(a.deadline)); }
        else if ('ics' in t.dataset) icsDownload(a.title, a.deadline, null);
        else if (t.dataset.refDel != null) { c.refs.splice(+t.dataset.refDel, 1); redraw(a); }
        else if ('remove' in t.dataset) { if (!confirm('Remove this application and its checklist from your tracker?')) return; D.delApp(a.id).then(() => applications()).catch(err => ctx.fail(err)); }
      });
      list.addEventListener('change', e => {
        const t = e.target, a = appOf(t); if (!a) return; const c = plans[a.id];
        if (t.dataset.due) { c.items.find(x => x.id === t.dataset.due).due = t.value || null; redraw(a); }
        else if ('deadline' in t.dataset) { a.deadline = t.value || null; redraw(a, a.deadline ? 'Deadline saved. Use "Plan dates back" to update the task dates.' : 'Saved'); }
        else if (t.dataset.refAsked != null) { c.refs[+t.dataset.refAsked].asked = t.value || null; save(a); }
        else if (t.dataset.refGot != null) { c.refs[+t.dataset.refGot].got = t.checked; redraw(a); }
      });
      list.addEventListener('input', e => { const t = e.target; if ('notes' in t.dataset) { const a = appOf(t); a.notes = t.value; save(a); } });
      list.addEventListener('submit', e => {
        e.preventDefault(); const fm = e.target, a = appOf(fm); if (!a) return; const c = plans[a.id];
        if ('addItem' in fm.dataset) c.items.push({ id: Math.random().toString(36).slice(2, 9), group: 'My tasks', label: fm.label.value.trim(), s: 0, o: null, due: fm.due.value || null });
        else if ('addRef' in fm.dataset) c.refs.push({ name: fm.name.value.trim(), asked: null, got: false });
        redraw(a);
      });
    }
    $$('[data-show]').forEach(b => b.addEventListener('click', () => { AF.show = b.dataset.show; applications(); }));
    $('#app-add').addEventListener('submit', async e => {
      e.preventDefault();
      const deadline = $('#aa-d').value || null, c = { v: 2, refs: [], items: planFor(null) }; replan(c, deadline);
      try { const a = await D.addApp({ title: $('#aa-t').value.trim(), deadline, checklist: c }); AF.show = 'active'; applications(a && a.id); } catch (err) { ctx.fail(err); }
    });
    if (openId) { const el = ctx.root.querySelector(`.ap[data-id="${openId}"]`); if (el) el.scrollIntoView({ block: 'start' }); }
  }

  function templates() {
    page('careers', 'templates', head('Careers', 'Application templates', 'Starting points for fellowship and observership applications. Make each one specific to the programme: generic letters are easy to spot.') +
      FW.TEMPLATES.map(t => `<div class="panel glass" id="tpl-${esc(t.id)}"><h2>${esc(t.title)}</h2><p class="muted">${esc(t.intro)}</p>
        <textarea class="x-tpl" readonly rows="${Math.min(22, t.text.split('\n').length + 1)}" aria-label="${esc(t.title)}">${esc(t.text)}</textarea>
        <p style="margin:10px 0 0"><button class="btn btn-glass small" type="button" data-copy="${esc(t.id)}">Copy</button></p></div>`).join(''));
    $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
      const ta = $('#tpl-' + b.dataset.copy + ' textarea');
      try { await navigator.clipboard.writeText(ta.value); ctx.toast('Copied'); } catch (e) { ta.select(); }
    }));
  }

  // CV builder: kept in this browser only
  const CV_FIELDS = [
    ['name', 'Full name', 'input'], ['contact', 'Email and phone', 'input'], ['registration', 'Medical council registration', 'input'],
    ['summary', 'Short profile (2 to 3 lines)', 'textarea'],
    ['education', 'Education (one per line: year · degree · institution · distinctions)', 'textarea'],
    ['posts', 'Training and jobs (one per line: dates · post · institution)', 'textarea'],
    ['skills', 'Clinical skills (sites, techniques, planning systems, brachytherapy)', 'textarea'],
    ['publications', 'Publications (reference style)', 'textarea'],
    ['presentations', 'Presentations (meeting · year · title · oral or poster)', 'textarea'],
    ['courses', 'Courses and certificates', 'textarea'],
    ['teaching', 'Teaching and audit', 'textarea'],
    ['awards', 'Awards, grants and fellowships', 'textarea'],
    ['memberships', 'Memberships', 'textarea'],
    ['referees', 'Referees (name · designation · email)', 'textarea'],
  ];
  async function cv() {
    if (!canLearn()) return page('careers', 'cv', head('Careers', 'CV builder') + gate('The CV builder'));
    const key = 'roar-cv-' + uid;
    let data = {};
    try { data = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) { /* */ }
    if (!data.name && member) {
      data = {
        name: member.full_name, contact: [ctx.sess.email, member.phone].filter(Boolean).join(' · '),
        education: member.course ? `${(member.pg_completion || '').slice(0, 4) || 'Ongoing'} · ${member.course} Radiation Oncology · ${member.institution || ''}` : '',
        posts: member.pg_start ? `${member.pg_start.slice(0, 4)} to ${member.pg_completion ? member.pg_completion.slice(0, 4) : 'present'} · ${member.pg_completion ? 'Postgraduate resident' : 'Postgraduate resident'} · ${member.institution || ''}` : '',
        memberships: member.member_no ? `Rising Oncologists' Alliance in Radiation Oncology (ROAR), member ${member.member_no}` : '', ...data,
      };
    }
    page('careers', 'cv', head('Careers', 'CV builder', 'Fill in the sections, then print it or save it as a PDF. Your CV is kept in this browser only; it is not sent to ROAR.') +
      `<div class="panel glass"><p style="margin:0"><button class="btn btn-glass small" type="button" id="cv-import">Add my ROAR certificates, CME log and publications</button> <span class="muted">Adds them to "Courses and certificates".</span></p></div>
      <form class="panel glass pform" id="cv-form">${CV_FIELDS.map(([k, l, t]) => `<div class="row one"><div><label for="cv-${k}">${esc(l)}</label>${t === 'input' ? `<input id="cv-${k}" name="${k}" value="${esc(data[k] || '')}">` : `<textarea id="cv-${k}" name="${k}" rows="${['summary'].includes(k) ? 3 : 4}">${esc(data[k] || '')}</textarea>`}</div></div>`).join('')}
        <button class="btn btn-primary" type="submit">Save</button> <button class="btn btn-glass" type="button" id="cv-print">Print or save as PDF</button> <button class="btn btn-glass" type="button" id="cv-clear">Clear</button>
        <p class="hint">Use the <a href="#careers/templates">CV checklist</a> before you send it.</p></form>`);
    const read = () => Object.fromEntries(CV_FIELDS.map(([k]) => [k, $('#cv-' + k).value]));
    const store = () => { try { localStorage.setItem(key, JSON.stringify(read())); } catch (e) { /* */ } };
    $('#cv-form').addEventListener('submit', e => { e.preventDefault(); store(); ctx.toast('Saved in this browser'); });
    $('#cv-form').addEventListener('input', () => { clearTimeout(cv.t); cv.t = setTimeout(store, 800); });
    $('#cv-clear').addEventListener('click', () => { if (!confirm('Clear your CV from this browser?')) return; localStorage.removeItem(key); CV_FIELDS.forEach(([k]) => { $('#cv-' + k).value = ''; }); });
    $('#cv-import').addEventListener('click', async () => {
      try {
        const [certs, cme, pubs] = await Promise.all([D.certificates(), D.cme(), window.ROAR_MORE ? window.ROAR_MORE.myPublications(ctx).catch(() => []) : []]);
        const pubLine = p => [p.authors, p.title + '.', p.venue, p.year].filter(Boolean).join(' ');
        const addTo = (k, arr) => { const el = $('#cv-' + k); const have = new Set(lines(el.value)); const f = arr.filter(x => !have.has(x)); el.value = [el.value.trim(), ...f].filter(Boolean).join('\n'); return f.length; };
        const np = addTo('publications', pubs.filter(p => ['Journal article', 'Book chapter', 'Thesis', 'Other'].includes(p.kind)).map(pubLine))
          + addTo('presentations', pubs.filter(p => ['Abstract', 'Poster', 'Oral presentation'].includes(p.kind)).map(p => [p.venue, p.year, p.title, p.kind].filter(Boolean).join(' · ')));
        const add = [...certs.map(c => `${(c.event.starts_on || '').slice(0, 4)} · ${c.event.title || 'ROAR session'} · ROAR · certificate ${c.certificate_no}`),
          ...cme.filter(c => c.provider !== 'ROAR' || !/^ROAR recording/.test(c.title)).map(c => `${(c.activity_date || '').slice(0, 4)} · ${c.title}${c.provider ? ' · ' + c.provider : ''} · ${c.hours} h`)];
        const el = $('#cv-courses');
        const have = new Set(lines(el.value));
        const fresh = add.filter(x => !have.has(x));
        el.value = [el.value.trim(), ...fresh].filter(Boolean).join('\n');
        store(); ctx.toast(fresh.length + np ? `Added ${fresh.length + np}` : 'Nothing new to add');
      } catch (err) { ctx.fail(err); }
    });
    $('#cv-print').addEventListener('click', () => {
      store();
      const d = read();
      const sec = (title, k) => lines(d[k]).length ? `<h2>${title}</h2><ul>${lines(d[k]).map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '';
      const w = window.open('', '_blank');
      if (!w) return ctx.toast('Allow pop-ups for this site to print.', true);
      w.document.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>CV – ${esc(d.name)}</title><style>
        body{font:11pt/1.45 "IBM Plex Sans",Arial,sans-serif;color:#0A1230;max-width:760px;margin:32px auto;padding:0 28px}
        h1{font-size:22pt;margin:0}h2{font-size:11pt;text-transform:uppercase;letter-spacing:.06em;color:#9a4a12;border-bottom:1px solid #dde3ea;padding-bottom:3px;margin:20px 0 6px}
        ul{margin:0;padding-left:18px}li{margin:2px 0}.c{color:#5b6b80}@page{margin:16mm}</style></head><body>
        <h1>${esc(d.name)}</h1><div class="c">${esc(d.contact)}${d.registration ? ' · ' + esc(d.registration) : ''}</div>
        ${d.summary ? `<p>${esc(d.summary)}</p>` : ''}
        ${sec('Education', 'education')}${sec('Training and posts', 'posts')}${sec('Clinical skills', 'skills')}${sec('Publications', 'publications')}
        ${sec('Presentations', 'presentations')}${sec('Courses and certificates', 'courses')}${sec('Teaching and audit', 'teaching')}${sec('Awards, grants and fellowships', 'awards')}
        ${sec('Memberships', 'memberships')}${sec('Referees', 'referees')}
        <script>window.onload=function(){window.print()}<\/script></body></html>`);
      w.document.close();
    });
  }

  const STAGES = ['PG year 1', 'PG year 2', 'PG year 3', 'Senior resident', 'Fellow', 'Consultant (0-5 years)', 'Consultant (over 5 years)'];
  const SECTORS = ['Government', 'Private', 'Trust or charity', 'Armed forces', 'Other'];
  async function pay() {
    if (!canLearn()) return page('careers', 'pay', head('Careers', 'Stipend index') + gate('The stipend index'));
    const y = +today().slice(0, 4);
    const [mine, res, trend] = await Promise.all([D.payMine(), D.payResults(y), D.payTrend().catch(() => [])]);
    const tYears = [...new Set(trend.map(x => x.year))].sort(), tStages = [...new Set(trend.map(x => x.stage))];
    const trendTable = trend.length ? `<div class="table-wrap"><table class="data x-table"><thead><tr><th>Stage</th>${tYears.map(v => `<th>${v}</th>`).join('')}</tr></thead><tbody>${tStages.map(s => `<tr><td>${esc(s)}</td>${tYears.map(v => { const r = trend.find(x => x.year === v && x.stage === s); return `<td>${r ? '₹' + Math.round(r.stipend).toLocaleString('en-IN') : '–'}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="muted x-small">Only groups with 5 or more answers are shown.</p>`
      : '<p class="muted" style="margin:0">The year-by-year index appears once a stage has 5 or more answers in a year.</p>';
    const inr = n => n == null ? '–' : '₹' + Math.round(n).toLocaleString('en-IN');
    const n0 = n => n == null ? '–' : Math.round(n);
    const table = by => { const g = (res.groups || []).filter(x => x.by === by); return g.length ? `<div class="table-wrap"><table class="data x-table"><thead><tr><th>${{ stage: 'Stage', sector: 'Sector', state: 'State' }[by]}</th><th>Answers</th><th>Monthly pay (median)</th><th>Hours a week</th><th>Nights a month</th><th>Leave days</th><th>Paid on time</th><th>Satisfaction (1–5)</th></tr></thead>
      <tbody>${g.map(r => `<tr><td>${esc(r.group)}</td><td>${r.n}</td><td>${inr(r.stipend)}</td><td>${n0(r.hours)}</td><td>${n0(r.nights)}</td><td>${n0(r.leave)}</td><td>${r.on_time == null ? '–' : r.on_time + '%'}</td><td>${r.satisfaction ?? '–'}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">Not enough answers yet: a group is shown once at least ${res.min_group || 5} members have answered.</p>`; };
    page('careers', 'pay', head('Careers', 'Stipend index', `An anonymous yearly survey of stipends, salaries, hours and leave, so residents and young consultants can see what is normal and ROAR can make the case for change.`) +
      `<div class="x-two"><form class="panel glass pform" id="pay-form"><h2>${mine ? `Update your ${y} answers` : `Answer for ${y}`}</h2>
        <p class="muted">Anonymous: ROAR stores your answers with a one-way code, not your name or account, so nobody (including founders) can see who answered what. Results show only groups of 5 or more.</p>
        <div class="row"><div><label for="p-stage">Stage</label><select id="p-stage" required><option value="">Choose…</option>${STAGES.map(s => `<option>${s}</option>`).join('')}</select></div>
          <div><label for="p-sector">Sector</label><select id="p-sector" required><option value="">Choose…</option>${SECTORS.map(s => `<option>${s}</option>`).join('')}</select></div></div>
        <div class="row"><div><label for="p-state">State</label><select id="p-state"><option value="">Prefer not to say</option>${(R.STATES || []).map(s => `<option>${esc(s)}</option>`).join('')}</select></div>
          <div><label for="p-stipend">Monthly pay before tax (₹)</label><input id="p-stipend" type="number" min="0" max="2000000" step="500" inputmode="numeric"></div></div>
        <div class="row"><div><label for="p-hours">Hours worked in a usual week</label><input id="p-hours" type="number" min="0" max="140" inputmode="numeric"></div>
          <div><label for="p-nights">Night or on-call duties a month</label><input id="p-nights" type="number" min="0" max="31" inputmode="numeric"></div></div>
        <div class="row"><div><label for="p-leave">Leave days you can actually take in a year</label><input id="p-leave" type="number" min="0" max="120" inputmode="numeric"></div>
          <div><label for="p-sat">Overall satisfaction</label><select id="p-sat"><option value="">Choose…</option>${[1, 2, 3, 4, 5].map(n => `<option value="${n}">${n} · ${['Very poor', 'Poor', 'Fair', 'Good', 'Very good'][n - 1]}</option>`).join('')}</select></div></div>
        <label class="check"><input type="checkbox" id="p-ontime"> My pay usually arrives on time</label>
        <button class="btn btn-primary">${mine ? 'Update my answers' : 'Submit'}</button></form>
      <div class="panel glass"><h2>${y} results</h2><p class="muted">${res.total || 0} ${res.total === 1 ? 'answer' : 'answers'} so far.</p><h3>By stage</h3>${table('stage')}<h3>By sector</h3>${table('sector')}<h3>By state</h3>${table('state')}</div></div>
      <div class="panel glass"><h2>Median monthly pay, year by year</h2>${trendTable}</div>`);
    $('#pay-form').addEventListener('submit', async e => {
      e.preventDefault();
      try {
        await D.paySubmit({ stage: $('#p-stage').value, sector: $('#p-sector').value, state: $('#p-state').value, stipend_inr: $('#p-stipend').value, hours_week: $('#p-hours').value,
          nights_month: $('#p-nights').value, leave_days: $('#p-leave').value, satisfaction: $('#p-sat').value, paid_on_time: $('#p-ontime').checked });
        ctx.toast('Thank you. Your answers are saved anonymously.'); pay();
      } catch (err) { ctx.fail(err); }
    });
  }

  const OBS_ST = { submitted: 'Submitted', forwarded: 'Sent to the host', accepted: 'Accepted', declined: 'Not possible this time', withdrawn: 'Withdrawn' };
  async function passport() {
    if (!canLearn()) return page('careers', 'passport', head('Careers', 'ROAR Passport: observerships') + gate('ROAR Passport'));
    const [obs, mine] = await Promise.all([D.observerships(), D.obsApps()]);
    page('careers', 'passport', head('Careers', 'ROAR Passport: observerships', 'Short observerships at departments across India that have offered places to ROAR members. Apply here; the Founders\' Council passes your application to the host and tells you the outcome.') +
      (mine.length ? `<div class="panel glass"><h2>My applications</h2>${mine.map(a => { const o = obs.find(x => x.id === a.observership_id) || {}; return `<div class="hub-row"><div><b>${esc(o.centre || 'Observership')}</b> <span class="when">${esc(o.city || '')} · from ${fmt(a.from_date)} · ${a.weeks} ${a.weeks === 1 ? 'week' : 'weeks'}</span>${a.founder_note ? `<div class="when">Note: ${esc(a.founder_note)}</div>` : ''}</div>${tag(OBS_ST[a.status] || a.status, a.status === 'accepted' ? 'tag-ok' : '')}${['submitted', 'forwarded'].includes(a.status) ? `<button class="btn btn-glass small" type="button" data-wd="${esc(a.id)}">Withdraw</button>` : ''}</div>`; }).join('')}</div>` : '') +
      `<h2 class="sr-only">Centres</h2><div class="x-grid">${obs.length ? obs.map(o => `<div class="panel glass x-card"><div class="x-meta">${tag(o.weeks + ' ' + (o.weeks === 1 ? 'week' : 'weeks'))}${tag(o.places + ' ' + (o.places === 1 ? 'place' : 'places'))}</div>
        <h3>${esc(o.centre)}</h3><p class="muted">${esc([o.department, o.city, o.state].filter(Boolean).join(' · '))}</p>
        ${(o.areas || []).length ? `<p class="x-small">${(o.areas || []).map(a => tag(a)).join(' ')}</p>` : ''}
        ${o.months ? `<p class="x-small">When: ${esc(o.months)}</p>` : ''}${o.requirements ? `<p class="x-small">${esc(o.requirements)}</p>` : ''}${o.host ? `<p class="x-small">Host: ${esc(o.host)}</p>` : ''}
        <details><summary>Apply</summary><form class="pform x-obs" data-id="${esc(o.id)}"><div class="row"><div><label>Start date</label><input type="date" name="from" required min="${today()}"></div><div><label>Weeks</label><input type="number" name="weeks" min="1" max="${o.weeks}" value="${Math.min(2, o.weeks)}" required></div></div>
          <div class="row one"><div><label>What you want to learn, and why here (50 to 3000 characters)</label><textarea name="statement" required minlength="50" maxlength="3000" rows="5"></textarea></div></div>
          <button class="btn btn-primary small">Send application</button></form></details></div>`).join('')
        : '<div class="card empty-state">No observership places are open yet. Departments that would like to host ROAR members can write to the Founders\' Council.</div>'}</div>`);
    $$('.x-obs').forEach(f => f.addEventListener('submit', async e => {
      e.preventDefault();
      try { await D.applyObs({ observership_id: f.dataset.id, name: myName() || 'ROAR member', from_date: f.from.value, weeks: +f.weeks.value, statement: f.statement.value.trim() }); ctx.toast('Application sent'); passport(); } catch (err) { ctx.fail(err); }
    }));
    $$('[data-wd]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Withdraw this application?')) return; try { await D.withdrawObs(b.dataset.wd); passport(); } catch (err) { ctx.fail(err); } }));
  }

  const RV = [['teaching', 'Teaching'], ['exposure', 'Clinical exposure'], ['equipment', 'Equipment and techniques'], ['workload', 'Reasonable workload'], ['wellbeing', 'Wellbeing and support'], ['research', 'Research support']];
  async function reviews() {
    if (!canLearn()) return page('careers', 'reviews', head('Careers', 'Training department reviews') + gate('Department reviews'));
    const [sum, mine] = await Promise.all([D.reviewSummary(), D.myReviews()]);
    const bar = v => `<span class="x-bar" style="--v:${(v / 5) * 100}%"><span></span></span><b>${esc(v)}</b>`;
    page('careers', 'reviews', head('Careers', 'Training department reviews', 'Residents rate the departments where they trained. Reviews are anonymous: nobody, including founders, can see who wrote one. Founders check each review before it appears, and written comments show only once a department has three reviews.') +
      `<div class="toolbar x-toolbar"><input type="search" id="rv-q" placeholder="Search by institution, city or state" aria-label="Search departments"></div>
      <div id="rv-list"></div>
      <div class="x-two"><form class="panel glass pform" id="rv-form"><h2>Review your department</h2>
        <div class="row"><div><label for="rv-inst">Institution</label><input id="rv-inst" required minlength="3" maxlength="200" value="${esc((member && member.institution) || '')}"></div><div><label for="rv-city">City</label><input id="rv-city" maxlength="80" value="${esc((member && member.city) || '')}"></div></div>
        <div class="row"><div><label for="rv-state">State</label><select id="rv-state"><option value=""></option>${(R.STATES || []).map(s => `<option${member && member.state === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div>
          <div><label for="rv-years">When you trained there</label><select id="rv-years">${['2023-2025', '2026 or later', '2020-2022', 'Before 2020'].map(s => `<option>${s}</option>`).join('')}</select></div></div>
        ${RV.map(([k, l]) => `<div class="row one"><div><label>${l}</label><div class="x-stars" role="radiogroup" aria-label="${l}">${[1, 2, 3, 4, 5].map(n => `<label><input type="radio" name="${k}" value="${n}" required> ${n}</label>`).join('')}</div></div></div>`).join('')}
        <div class="row one"><div><label for="rv-good">What works well</label><textarea id="rv-good" maxlength="1500" rows="3"></textarea></div></div>
        <div class="row one"><div><label for="rv-improve">What could be better</label><textarea id="rv-improve" maxlength="1500" rows="3"></textarea></div></div>
        <p class="hint">Write about training, not individuals. Don't name anyone or include anything that identifies you or a patient. Reviews that do are not published.</p>
        <button class="btn btn-primary">Send for checking</button></form>
      <div class="panel glass"><h2>My reviews</h2>${mine.length ? mine.map(r => `<div class="hub-row"><div><b>${esc(r.institution)}</b> <span class="when">${fmt(r.created_at)}</span></div>${tag(r.status === 'published' ? 'Published' : r.status === 'hidden' ? 'Not published' : 'Waiting for checking', r.status === 'published' ? 'tag-ok' : '')}<button class="btn btn-glass small" type="button" data-delrv="${esc(r.id)}">Delete</button></div>`).join('') : '<p class="muted">You have not reviewed a department yet.</p>'}</div></div>`);
    const draw = () => {
      const q = $('#rv-q').value.toLowerCase();
      const shown = sum.filter(d => !q || [d.institution, d.city, d.state].join(' ').toLowerCase().includes(q));
      $('#rv-list').innerHTML = shown.length ? shown.map(d => `<div class="panel glass x-dept"><h2>${esc(d.institution)}</h2><p class="muted">${esc([d.city, d.state].filter(Boolean).join(', '))} · ${d.n} ${d.n === 1 ? 'review' : 'reviews'}</p>
        <div class="x-ratings">${RV.map(([k, l]) => `<div><span>${l}</span>${bar(d[k])}</div>`).join('')}</div>
        ${d.comments && d.comments.length ? `<details><summary>What residents say (${d.comments.length})</summary>${d.comments.map(c => `<div class="hub-row"><div>${c.good ? `<p style="margin:0"><b>Works well:</b> ${esc(c.good)}</p>` : ''}${c.improve ? `<p style="margin:4px 0 0"><b>Could be better:</b> ${esc(c.improve)}</p>` : ''}<span class="when">${esc(c.years || '')}</span></div></div>`).join('')}</details>` : d.n < 3 ? '<p class="hint">Comments appear once this department has three reviews.</p>' : ''}</div>`).join('')
        : '<div class="card empty-state">No published reviews match yet.</div>';
    };
    $('#rv-q').addEventListener('input', draw); draw();
    $('#rv-form').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.target, r = {};
      RV.forEach(([k]) => { r[k] = +f.querySelector(`input[name=${k}]:checked`).value; });
      try { await D.addReview({ institution: $('#rv-inst').value.trim(), city: $('#rv-city').value.trim() || null, state: $('#rv-state').value || null, years: $('#rv-years').value, good: $('#rv-good').value.trim() || null, improve: $('#rv-improve').value.trim() || null, ...r }); ctx.toast('Thank you. Your review will appear once it has been checked.'); reviews(); }
      catch (err) { ctx.fail(/duplicate|once/.test(err.message) ? new Error('You have already reviewed this department.') : err); }
    });
    $$('[data-delrv]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Delete your review?')) return; try { await D.delReview(b.dataset.delrv); reviews(); } catch (err) { ctx.fail(err); } }));
  }

  // ================================================================= Community
  async function cgroups() {
    const [gs, counts, mine] = await Promise.all([D.cgroups(), D.groupCounts(), D.myCGroups()]);
    const card = g => `<a class="panel glass x-card" href="#community/group/${esc(g.slug)}"><div class="x-meta">${mine.has(g.slug) ? tag('Joined', 'tag-ok') : ''}${tag((counts[g.slug] || 0) + ' ' + ((counts[g.slug] || 0) === 1 ? 'member' : 'members'))}</div><h3>${esc(g.name)}</h3>${g.description ? `<p class="muted x-small">${esc(g.description)}</p>` : ''}</a>`;
    const sigs = gs.filter(g => g.kind === 'sig'), P = phone(), n = g => counts[g.slug] || 0;
    if (P && sigs.length) {
      const list = l => `<div class="p-rows">${l.map(g => `<a class="p-rw" href="#community/group/${esc(g.slug)}"><i class="p-ri p-in" style="--h:${hue(g.name)}">${esc(g.name.split(/[\s-]+/).filter(w => !/^(and|the|of)$/i.test(w)).slice(0, 2).map(w => w[0].toUpperCase()).join(''))}</i><span><b>${esc(g.name)}</b><small>${n(g) ? `${n(g)} ${n(g) === 1 ? 'member' : 'members'}` : 'Be the first to join'}</small></span>${P.ic('next', 18)}</a>`).join('')}</div>`;
      const mineG = sigs.filter(g => mine.has(g.slug)), rest = sigs.filter(g => !mine.has(g.slug));
      return page('community', 'groups', `<h1 class="sr-only">Groups</h1>${mineG.length ? P.sec('Your groups') + list(mineG) + P.sec('More groups') : ''}${list(rest)}`);
    }
    page('community', 'groups', head('Community', 'Special interest groups', 'A group for each area of radiation oncology. Join the ones you care about; each has its own discussion.') +
      `<div class="x-grid">${sigs.map(card).join('') || '<div class="card empty-state">Groups will be opened soon.</div>'}</div>`);
  }

  async function cgroup(sl) {
    const [gs, counts, mine] = await Promise.all([D.cgroups(), D.groupCounts(), D.myCGroups()]);
    const g = gs.find(x => x.slug === sl && x.kind === 'sig');
    if (!g) return page('community', 'group', '<div class="card empty-state">That group was not found. <a href="#community/groups">All groups</a></div>');
    const [posts, prof] = await Promise.all([D.groupPosts(g), g.kind === 'chapter' ? D.myProfile() : null]);
    const joined = mine.has(sl);
    page('community', 'group', `<p class="x-back"><a href="#community/groups">← All groups</a></p>
      ${head(g.kind === 'sig' ? 'Special interest group' : 'State chapter', esc(g.name), esc(g.description || ''))}
      <div class="x-two"><div>
        ${g.kind === 'chapter' ? (prof ? `<form class="panel glass pform" id="ch-post"><h2>Post to the ${esc(g.state)} chapter</h2><div class="row one"><div><label for="ch-t">Title (optional)</label><input id="ch-t" maxlength="200"></div></div><div class="row one"><div><label for="ch-b">Message</label><textarea id="ch-b" required maxlength="10000" rows="4" placeholder="Local events, teaching, study groups, travel to conferences…"></textarea></div></div><p class="hint">Never post anything that could identify a patient.</p><button class="btn btn-primary small">Post</button></form>`
          : `<div class="panel glass"><p style="margin:0">To post here, first <a href="#community">set up your Community profile</a>.</p></div>`) : ''}
        <div class="panel glass"><h2>Recent posts</h2>${posts.length ? posts.map(p => `<div class="hub-row"><div><a href="#community/p/${esc(p.id)}"><b>${esc(p.title || String(p.body).slice(0, 80))}</b></a><div class="when">${esc((p.author && p.author.display_name) || '')} · ${fmt(p.created_at)}</div></div></div>`).join('') : '<p class="muted">No posts yet.</p>'}
          ${g.kind === 'sig' && g.topic ? `<p style="margin:12px 0 0"><a class="btn btn-glass small" href="#community/t/${esc(g.topic)}">Open the full ${esc(g.name)} feed</a></p>` : ''}</div></div>
      <div class="panel glass"><h2>${counts[sl] || 0} ${(counts[sl] || 0) === 1 ? 'member' : 'members'}</h2>
        ${g.leads ? `<p><b>Leads:</b> ${esc(g.leads)}</p>` : '<p class="muted">Leads will be appointed by the Founders\' Council.</p>'}
        <button class="btn ${joined ? 'btn-glass' : 'btn-primary'}" id="g-join" type="button">${joined ? 'Leave the group' : 'Join the group'}</button>
        <p class="hint">Members of a group hear first about its sessions, projects and calls for help.</p></div></div>`);
    $('#g-join').addEventListener('click', async () => { try { joined ? await D.leaveC(sl) : await D.joinC(sl); cgroup(sl); } catch (err) { ctx.fail(err); } });
    const f = $('#ch-post');
    if (f) f.addEventListener('submit', async e => { e.preventDefault(); try { await D.chapterPost(g, $('#ch-t').value.trim(), $('#ch-b').value.trim()); ctx.toast('Posted'); cgroup(sl); } catch (err) { ctx.fail(err); } });
  }

  async function amas(aid) {
    if (!canLearn()) return page('community', 'ama', head('Community', 'Ask an expert') + gate('Ask an expert'));
    const all = await D.amas();
    if (aid) return ama(all.find(a => a.id === aid));
    const now = Date.now();
    const state = a => Date.parse(a.opens_at) > now ? 'Opens ' + fmt(a.opens_at) : Date.parse(a.closes_at) < now ? 'Closed' : 'Open for questions';
    page('community', 'ama', head('Community', 'Ask an expert', 'Each month an invited radiation oncologist answers members\' questions: careers, techniques, research, life after residency. Ask while a session is open and vote for the questions you want answered.') +
      `<h2 class="sr-only">Sessions</h2><div class="x-grid">${all.length ? all.map(a => `<a class="panel glass x-card" href="#community/ama/${esc(a.id)}"><div class="x-meta">${tag(state(a), state(a) === 'Open for questions' ? 'tag-ok' : '')}</div><h3>${esc(a.title)}</h3><p class="muted">${esc(a.expert)}</p></a>`).join('')
        : '<div class="card empty-state">The first session will be announced soon.</div>'}</div>`);
  }
  async function ama(a) {
    if (!a) return page('community', 'ama', '<div class="card empty-state">That session was not found. <a href="#community/ama">All sessions</a></div>');
    const qs = (await D.amaQuestions(a.id)).map(q => ({ ...q, n: (q.votes || []).length, mine: (q.votes || []).some(v => v.user_id === uid) })).sort((x, y) => (!!y.answer - !!x.answer) || y.n - x.n);
    const open = Date.now() >= Date.parse(a.opens_at) && Date.now() <= Date.parse(a.closes_at);
    page('community', 'ama', `<p class="x-back"><a href="#community/ama">← All sessions</a></p>${head('Ask an expert', esc(a.title), esc(a.expert))}
      <div class="x-two"><div>${open ? `<form class="panel glass pform" id="ama-ask"><h2>Ask a question</h2><div class="row one"><div><label for="ama-q">Your question</label><textarea id="ama-q" required minlength="10" maxlength="1500" rows="3"></textarea></div></div><p class="hint">Questions open until ${esc(ctx.fmtTime ? ctx.fmtTime(a.closes_at) : fmt(a.closes_at))}. Your name is shown with your question.</p><button class="btn btn-primary small">Ask</button></form>` : ''}
        <div class="panel glass"><h2>Questions (${qs.length})</h2>${qs.length ? qs.map(q => `<div class="x-ama-q"><div class="x-vote"><button class="btn btn-glass small${q.mine ? ' on' : ''}" type="button" data-vote="${esc(q.id)}" aria-pressed="${q.mine}" aria-label="Vote for this question"${open ? '' : ' disabled'}>▲ ${q.n}</button></div>
          <div><p style="margin:0"><b>${esc(q.question)}</b></p><span class="when">${esc(q.name)} · ${fmt(q.created_at)}</span>${q.answer ? `<div class="x-answer"><b>${esc(a.expert)}:</b> <span class="x-pre">${rich(q.answer)}</span></div>` : ''}
          ${q.user_id === uid && !q.answer ? `<button class="linklike" type="button" data-delq="${esc(q.id)}">Delete</button>` : ''}</div></div>`).join('') : '<p class="muted">No questions yet.</p>'}</div></div>
      <div class="panel glass"><h2>About ${esc(a.expert)}</h2><p class="x-pre">${esc(a.expert_bio || '')}</p><p class="muted">${open ? 'Open for questions until ' + fmt(a.closes_at) : Date.parse(a.opens_at) > Date.now() ? 'Opens ' + fmt(a.opens_at) : 'Closed on ' + fmt(a.closes_at)}</p></div></div>`);
    const f = $('#ama-ask');
    if (f) f.addEventListener('submit', async e => { e.preventDefault(); try { await D.ask({ ama_id: a.id, name: myName() || 'ROAR member', question: $('#ama-q').value.trim() }); ctx.toast('Question posted'); ama(a); } catch (err) { ctx.fail(err); } });
    $$('[data-vote]').forEach(b => b.addEventListener('click', async () => { const q = qs.find(x => x.id === b.dataset.vote); try { await D.vote(q.id, !q.mine); ama(a); } catch (err) { ctx.fail(err); } }));
    $$('[data-delq]').forEach(b => b.addEventListener('click', async () => { if (!confirm('Delete your question?')) return; try { await D.delQuestion(b.dataset.delq); ama(a); } catch (err) { ctx.fail(err); } }));
  }

  // Every approved member is listed automatically (schema PART 36); a member can take themselves out
  const KIND = { founder: "Founders' Council", mentor: 'Mentor', founding: 'Founding Member', member: 'Member' };
  const STAGE = { resident: 'Resident', young_ro: 'Young radiation oncologist', senior: 'Senior radiation oncologist', mentor: 'Senior radiation oncologist', honorary: 'Honorary member' };
  const dirState = { q: '', kind: '', state: '', as: localStorage.getItem('roar-dir-view') === 'list' ? 'list' : 'wall' };
  async function directory() {
    const [rows, prof] = await Promise.all([D.directory(), D.myProfile()]);
    const states = [...new Set(rows.map(r => r.state).filter(Boolean))].sort(), kinds = Object.keys(KIND).filter(k => rows.some(r => r.kind === k));
    const FX = window.ROAR_FLOW, ini = FX.initials;
    page('community', 'directory', head('Community', 'Member directory', 'Every approved ROAR member, listed automatically. Only signed-in members can see it.') +
      `<div class="toolbar x-toolbar dir-bar"><input type="search" id="dir-q" placeholder="Search by name, institution, city or interest" aria-label="Search the directory" value="${esc(dirState.q)}">
        <select id="dir-kind" aria-label="Kind of member"><option value="">All members</option>${kinds.map(k => `<option value="${k}"${dirState.kind === k ? ' selected' : ''}>${esc(KIND[k])}</option>`).join('')}</select>
        <select id="dir-st" aria-label="State"><option value="">All states</option>${states.map(s => `<option${dirState.state === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <div class="fl-seg" id="dir-as" role="group" aria-label="How to show members" data-key="dir-as">${[['wall', 'Wall'], ['list', 'List']].map(([k, l]) => `<button type="button" data-as="${k}" aria-pressed="${dirState.as === k}" class="${dirState.as === k ? 'on' : ''}">${l}</button>`).join('')}</div></div>
      <p class="muted" id="dir-n" role="status"></p><h2 class="sr-only">Members</h2>
      <div class="dir-wall" id="dir-wall" hidden><div class="dome" id="dir-dome" role="group" aria-label="Wall of members. Drag it, or use the left and right arrow keys"></div>
        <button type="button" class="dome-go l" data-turn="1" aria-label="Earlier members">${FX.svg('M14.500 6l-6 6 6 6', 22)}</button><button type="button" class="dome-go r" data-turn="-1" aria-label="More members">${FX.svg('M9.500 6l6 6-6 6', 22)}</button></div>
      <div id="dir-list" class="dir-grid"></div>
      ${member ? `<details class="panel glass dir-mine"${member.directory_hidden ? ' open' : ''}><summary>Your entry in the directory</summary><form class="pform" id="dir-me">
          <label class="check"><input type="checkbox" id="dir-listed"${member.directory_hidden ? '' : ' checked'}> Show me in the directory</label>
          <div class="row"><div><label for="dir-city">City</label><input id="dir-city" maxlength="80" value="${esc((prof && prof.city) || member.city || '')}"></div>
            <div><label for="dir-state">State</label><select id="dir-state"><option value=""></option>${(R.STATES || []).map(s => `<option${((prof && prof.state) || member.state) === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></div></div>
          ${prof ? `<div class="row one"><div><label for="dir-int">Interests (up to 8, separated by commas)</label><input id="dir-int" maxlength="300" value="${esc((prof.interests || []).join(', '))}" placeholder="e.g. Brachytherapy, SBRT, Research"></div></div>` : '<p class="hint"><a href="#community/edit">Set up your Community profile</a> to add a photo and interests.</p>'}
          <p class="hint">Members see your name, photo, institution, city, state and interests. They never see your email address or phone number here.</p><button class="btn btn-primary small">Save</button></form></details>` : ''}`);
    const card = p => {
      const role = p.kind === 'founder' ? [p.cabinet_role || KIND.founder, p.founder_id].filter(Boolean).join(' · ') : p.stage || STAGE[p.category] || '';
      const inner = `<span class="cm-av lg" aria-hidden="true">${p.avatar_path ? `<img alt="" data-photo="${esc(p.avatar_path)}">` : esc(ini(p.name))}</span>
        <span class="dir-b"><b>${esc(p.name)}${p.is_me ? ' <small>(you)</small>' : ''}</b><span class="dir-k dir-${p.kind}">${esc(KIND[p.kind] || 'Member')}</span>
          ${role ? `<span>${esc(role)}</span>` : ''}${p.institution ? `<span>${esc(p.institution)}</span>` : ''}${p.city || p.state ? `<span class="muted">${esc([...new Set([p.city, p.state].filter(Boolean))].join(', '))}</span>` : ''}
          ${(p.interests || []).length ? `<span class="dir-i">${p.interests.slice(0, 4).map(i => tag(i)).join('')}</span>` : ''}</span>`;
      return p.username ? `<a class="dir-card glass" href="#community/u/${esc(p.username)}">${inner}</a>` : `<div class="dir-card glass">${inner}</div>`;
    };
    let photos = {}, wall = null;
    const place = p => [...new Set([p.city, p.state].filter(Boolean))].join(', ');
    const roleOf = p => p.kind === 'founder' ? p.cabinet_role || KIND.founder : p.stage || STAGE[p.category] || KIND[p.kind] || 'Member';
    const people = rows.map(r => ({ r, name: r.name, sub: [roleOf(r), place(r)].filter(Boolean).join(', '), photo: '' }));
    const openCard = (p, from) => { const r = p.r; FX.personCard({ name: r.name, me: r.is_me, photo: p.photo, role: roleOf(r) + (r.kind === 'founder' && r.founder_id ? ' · ' + r.founder_id : ''), place: r.institution || place(r),
      note: [r.institution ? place(r) : '', r.kind === 'mentor' ? 'Mentor' : (r.interests || []).slice(0, 3).join(', ')].filter(Boolean).join('. '),
      profile: r.username ? '#community/u/' + encodeURIComponent(r.username) : '', message: r.username && !r.is_me ? () => window.ROAR_COMMUNITY.message(ctx, r.username) : null }, from); };
    const draw = () => {
      dirState.q = $('#dir-q').value; dirState.kind = $('#dir-kind').value; dirState.state = $('#dir-st').value;
      const words = dirState.q.toLowerCase().split(/\s+/).filter(Boolean);
      const shown = rows.filter(p => (!dirState.kind || p.kind === dirState.kind) && (!dirState.state || p.state === dirState.state)
        && words.every(w => [p.name, p.institution, p.city, p.state, p.stage, p.cabinet_role, ...(p.interests || [])].join(' ').toLowerCase().includes(w)));
      $('#dir-n').textContent = `${shown.length} ${shown.length === 1 ? 'member' : 'members'}`;
      const asWall = dirState.as === 'wall' && shown.length > 0;
      $('#dir-wall').hidden = !asWall; $('#dir-list').hidden = asWall;
      if (asWall) {
        if (!wall) wall = FX.dome($('#dir-dome'), people, openCard);
        const on = new Set(shown.map(p => p.id)); wall.find(shown.length === rows.length ? null : p => on.has(p.r.id));
        return;
      }
      $('#dir-list').innerHTML = shown.map(card).join('') || '<div class="card empty-state">Nobody matches. Try fewer words or another state.</div>';
      $$('#dir-list img[data-photo]').forEach(i => { const u = photos[i.dataset.photo]; if (u) i.src = u; });
    };
    ['input', 'change'].forEach(e => ['#dir-q', '#dir-kind', '#dir-st'].forEach(s => $(s).addEventListener(e, draw)));
    $('#dir-as').addEventListener('click', e => { const b = e.target.closest('[data-as]'); if (!b) return; dirState.as = b.dataset.as; localStorage.setItem('roar-dir-view', b.dataset.as); $$('#dir-as button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); draw(); });
    $$('#dir-wall [data-turn]').forEach(b => b.addEventListener('click', () => wall && wall.turn(+b.dataset.turn)));
    draw();
    const paths = rows.map(r => r.avatar_path).filter(Boolean);
    if (paths.length) D.photos(paths).then(m => { photos = m; people.forEach(p => { p.photo = m[p.r.avatar_path] || ''; }); if (wall) wall.photos(); if ($('#dir-list')) draw(); }).catch(e => console.warn(e));
    const f = $('#dir-me');
    if (f) f.addEventListener('submit', async e => {
      e.preventDefault();
      try {
        const int = $('#dir-int');
        await D.saveListing({ show: $('#dir-listed').checked, city: $('#dir-city').value.trim() || null, state: $('#dir-state').value || null, interests: int ? int.value.split(',').map(s => s.trim()).filter(Boolean).slice(0, 8) : [] });
        ctx.toast('Saved'); member = await ctx.me().catch(() => member); directory();
      } catch (err) { ctx.fail(err); }
    });
  }

  // ================================================================= router
  function page(tab, cur, html) { ctx.root.innerHTML = frame(tab, cur, html); window.scrollTo({ top: 0 }); }

  async function view(c, tab, parts) {
    ctx = c;
    uid = c.LIVE ? c.sess.id : c.sess.email;
    D = c.LIVE ? live(c.sb) : demo();
    member = await c.me().catch(() => null);
    const [sub, arg] = parts;
    const map = {
      'learning/recordings': () => recordings(), 'learning/recording': () => recording(arg), 'learning/journal-club': () => journalClub(),
      'learning/exam-groups': () => examGroups(), 'learning/exam-group': () => examGroup(arg), 'learning/images': () => images(), 'learning/calendar': () => calendar(),
      'careers/fellowships': () => fellowships(arg), 'careers/fellowship': () => fellowship(arg), 'careers/applications': () => applications(arg), 'careers/templates': () => templates(),
      'careers/cv': () => cv(), 'careers/pay': () => pay(), 'careers/passport': () => passport(), 'careers/reviews': () => reviews(),
      'community/groups': () => cgroups(), 'community/group': () => cgroup(arg), 'community/ama': () => amas(arg), 'community/directory': () => directory(),
    };
    return map[tab + '/' + sub]();
  }

  // For the home page: the member's fellowship applications that still have a deadline ahead
  async function dueApps(c) {
    ctx = c; uid = c.LIVE ? c.sess.id : c.sess.email; D = c.LIVE ? live(c.sb) : demo();
    return (await D.apps()).filter(a => a.deadline && daysTo(a.deadline) >= 0 && !['submitted', 'interview', 'offer', ...CLOSED].includes(a.status)).map(a => {
      const its = asPlan(a).items, done = its.filter(i => i.s === 2).length, next = its.filter(i => i.s !== 2).sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999'))[0];
      return { date: a.deadline, title: a.title, done, of: its.length, next: next ? next.label : '', href: '#careers/applications/' + a.id };
    });
  }

  // For the page Careers on phones: every application still open, the nearest deadline first
  async function myApps(c) {
    ctx = c; uid = c.LIVE ? c.sess.id : c.sess.email; D = c.LIVE ? live(c.sb) : demo();
    return (await D.apps()).filter(a => !CLOSED.includes(a.status)).sort((a, b) => (a.deadline || '9999').localeCompare(b.deadline || '9999')).map(a => {
      const its = asPlan(a).items, done = its.filter(i => i.s === 2).length, next = its.filter(i => i.s !== 2).sort((x, y) => (x.due || '9999').localeCompare(y.due || '9999'))[0];
      return { title: a.title, date: a.deadline && daysTo(a.deadline) >= 0 ? a.deadline : null, stage: (AP_STAGES.find(s => s[0] === a.status) || [])[1], done, of: its.length, next: next ? next.label : '', href: '#careers/applications/' + a.id };
    });
  }

  window.ROAR_EXTRAS = { view, handles, frame, dueApps, myApps, countries: () => COUNTRY_ORDER().filter(c => c !== 'Across Europe').length, posts: () => FW.list.length };
})();
