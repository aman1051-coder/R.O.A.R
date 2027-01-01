// Founders' console: content and Council tools for schema PARTs 19 and 20.
//   #/recordings  #/journalclub  #/examgroups  #/imageq  #/passport  #/reviews  #/groups  #/ama
//   #/reports  #/annual  #/bulk  #/signing  #/audit  #/site
(() => {
  'use strict';
  const C = window.ROAR_COUNCIL;
  if (!C) return;
  const { DB, LIVE, R, esc, toast, fail, fmtDate, pill, openEditor, setHeader, crudView } = C;
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const today = () => R.todayIST();
  const yes = v => v ? pill('published') : pill('draft');
  const rpc = async (f, a) => { const { data, error } = await C.sb.rpc(f, a || {}); if (error) throw error; return data; };
  const demoT = t => (C.Demo.s[t] = C.Demo.s[t] || []);
  const num = n => (+n || 0).toLocaleString('en-IN');
  // Rows that open on click also open with Enter or Space
  document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('tr[data-app], tr[data-q], tr[data-i]'); if (r && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); r.click(); } });
  const pl = (n, w) => `${num(n)} ${w}${+n === 1 ? '' : (w.endsWith('ship') || w.endsWith('member') || w.endsWith('application') ? 's' : 's')}`;

  // ---------------------------------------------------------------- Recordings (quiz written as text)
  const quizToText = q => (q || []).map(x => [x.q, ...x.options.map((o, i) => (i === x.answer ? '* ' : '- ') + o)].join('\n')).join('\n\n');
  function textToQuiz(t) {
    const blocks = String(t || '').trim().split(/\n\s*\n/).filter(b => b.trim());
    return blocks.map((b, n) => {
      const ls = b.split('\n').map(s => s.trim()).filter(Boolean);
      const opts = ls.slice(1).filter(l => /^[-*]\s/.test(l));
      const answer = opts.findIndex(l => l.startsWith('*'));
      if (opts.length < 2 || answer < 0) throw new Error(`Question ${n + 1}: give at least two options, each on its own line starting with "-", and mark the right one with "*".`);
      return { q: ls[0], options: opts.map(l => l.slice(2).trim()), answer };
    });
  }
  C.register('recordings', () => crudView({
    table: 'recordings', order: ['recorded_on', false], eyebrow: 'Learning', title: 'Recorded sessions',
    intro: 'Members watch the recording and answer its questions; when every answer is right, the CME hours go into their log. Use an unlisted YouTube link or a Google Drive link shared with "Anyone with the link".',
    prepare: r => ({ ...r, quiz_text: quizToText(r.quiz) }),
    columns: [{ key: 'title', label: 'Title' }, { key: 'speaker', label: 'Speaker' }, { key: 'recorded_on', label: 'Recorded', fmt: v => fmtDate(v) }, { key: 'cme_hours', label: 'CME h' }, { key: 'published', label: 'Status', fmt: yes }],
    fields: [
      { key: 'title', label: 'Title', required: true, full: true }, { key: 'speaker', label: 'Speaker' }, { key: 'recorded_on', label: 'Recorded on', type: 'date' },
      { key: 'topic', label: 'Topic' }, { key: 'cme_hours', label: 'CME hours', type: 'number' },
      { key: 'video_url', label: 'Video link (https://)', required: true, full: true },
      { key: 'chapters', label: 'Chapters, one per line: "12:30 Target volumes"', type: 'textarea', rows: 5 },
      { key: 'summary', label: 'Summary', type: 'textarea', rows: 4, links: true },
      { key: 'quiz_text', label: 'Questions: the question on one line, then options starting with "-"; mark the right one with "*". Leave a blank line between questions.', type: 'textarea', rows: 9 },
      { key: 'published', label: 'Published to members', type: 'checkbox' },
    ],
    beforeSave: v => { const { quiz_text, ...rest } = v; return { ...rest, quiz: textToQuiz(quiz_text) }; },
    defaults: { published: false }, addLabel: 'Add recording', editTitle: r => r.title,
  }));

  C.register('journalclub', () => crudView({
    table: 'journal_clubs', order: ['month', false], eyebrow: 'Learning', title: 'Journal club',
    intro: 'One paper a month. Members read it, see the questions and discuss it in My ROAR → Learn → Sessions and CME → Journal club. Add the summary after the meeting.',
    columns: [{ key: 'month', label: 'Month', fmt: v => v ? new Date(v).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }) : '' }, { key: 'title', label: 'Paper' }, { key: 'presenter', label: 'Presenter' }, { key: 'published', label: 'Status', fmt: yes }],
    fields: [
      { key: 'month', label: 'Month (any date in the month)', type: 'date', required: true }, { key: 'presenter', label: 'Presenter' },
      { key: 'title', label: 'Paper title', required: true, full: true }, { key: 'citation', label: 'Citation', full: true }, { key: 'url', label: 'Link to the paper', full: true },
      { key: 'why', label: 'Why this paper', type: 'textarea', rows: 3, links: true }, { key: 'questions', label: 'Questions, one per line', type: 'textarea', rows: 4 },
      { key: 'meeting_at', label: 'Discussion meeting', type: 'datetime' }, { key: 'meeting_url', label: 'Meeting link (https://)' },
      { key: 'summary', label: 'Summary of the discussion', type: 'textarea', rows: 5, links: true }, { key: 'published', label: 'Published to members', type: 'checkbox' },
    ],
    beforeSave: v => ({ ...v, month: v.month ? v.month.slice(0, 8) + '01' : v.month }),
    defaults: { published: false }, addLabel: 'Add a paper', editTitle: r => r.title,
  }));

  C.register('examgroups', () => crudView({
    table: 'exam_groups', order: ['exam_date'], eyebrow: 'Learning', title: 'Exam groups',
    intro: 'Open a group for each exam sitting. The plan is one block per line; members see which block they should be on, counting back from the exam date.',
    columns: [{ key: 'exam', label: 'Exam' }, { key: 'sitting', label: 'Sitting' }, { key: 'exam_date', label: 'Exam date', fmt: v => fmtDate(v) }, { key: 'published', label: 'Status', fmt: yes }],
    fields: [{ key: 'exam', label: 'Exam', required: true, hint: 'e.g. DNB final, MD Radiation Oncology' }, { key: 'sitting', label: 'Sitting', required: true, hint: 'e.g. June 2027' },
      { key: 'exam_date', label: 'Exam date', type: 'date' }, { key: 'published', label: 'Open to members', type: 'checkbox' },
      { key: 'plan', label: 'Study plan: one week per line', type: 'textarea', rows: 12 }],
    defaults: { published: true }, addLabel: 'Open a group', editTitle: r => r.exam + ' · ' + r.sitting,
  }));

  // ---------------------------------------------------------------- Image questions (with upload)
  async function shrink(file) {
    const img = await createImageBitmap(file);
    const s = Math.min(1, 1600 / Math.max(img.width, img.height));
    const cv = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * s), height: Math.round(img.height * s) });
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height);   // redrawing also drops any metadata in the file
    return new Promise(res => cv.toBlob(res, 'image/jpeg', 0.88));
  }
  async function imageUrl(path) {
    if (!LIVE || path.startsWith('data:')) return path;
    const { data } = await C.sb.storage.from('academy-images').createSignedUrl(path, 3600);
    return data && data.signedUrl;
  }
  const IQ_FIELDS = [
    { key: 'modality', label: 'Image type', type: 'select', options: ['CT', 'MRI', 'PET-CT', 'X-ray', 'DVH', 'Plan', 'Contour', 'Other'] }, { key: 'topic', label: 'Topic' },
    { key: 'stem', label: 'Question', type: 'textarea', rows: 3, required: true },
    { key: 'options_text', label: 'Options, one per line (2 to 6)', type: 'textarea', rows: 5, required: true },
    { key: 'answer_no', label: 'Number of the right option (1 = first)', type: 'number', required: true },
    { key: 'explanation', label: 'Explanation shown after answering', type: 'textarea', rows: 4 },
    { key: 'credit', label: 'Source of the image', required: true, full: true, hint: 'e.g. "ROAR teaching case, anonymised" or the open-licence source' },
    { key: 'rights_ok', label: 'ROAR may use this image, and nothing in it can identify a patient', type: 'checkbox' },
    { key: 'published', label: 'Published to members', type: 'checkbox' },
  ];
  function iqRow(v) {
    const options = String(v.options_text || '').split('\n').map(s => s.trim()).filter(Boolean);
    const answer = (+v.answer_no || 0) - 1;
    if (options.length < 2 || options.length > 6) throw new Error('Give 2 to 6 options.');
    if (answer < 0 || answer >= options.length) throw new Error('The right option number must match one of the options.');
    if (!v.rights_ok) throw new Error('Confirm that ROAR may use the image and that it cannot identify a patient.');
    const { options_text, answer_no, ...rest } = v;
    return { ...rest, options, answer };
  }
  C.register('imageq', async () => {
    const rows = await DB.list('image_questions', ['created_at', false]);
    setHeader('Learning', 'Image questions', []);
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Questions built on images: CT, MRI, contours, plans or DVHs. Use only images ROAR has the right to use, with every patient identifier removed (name, hospital number, dates, faces). Images are resized and their metadata removed when you upload them.</p>
      <form class="panel glass" id="iq-new"><h2 style="margin-top:0">Add a question</h2><label for="iq-file">Image (JPEG, PNG or WebP)</label><input id="iq-file" type="file" accept="image/jpeg,image/png,image/webp" required>
        <p class="note">Then fill in the question in the next step.</p><button class="btn btn-primary small">Continue</button></form>
      <div class="table-wrap glass"><table class="data"><thead><tr><th>Image</th><th>Question</th><th>Type</th><th>Status</th><th></th></tr></thead><tbody>
      ${rows.map(r => `<tr><td><img data-path="${esc(r.image_path)}" alt="" style="width:80px;height:56px;object-fit:cover;border-radius:6px;background:#fff"></td><td class="strong">${esc(String(r.stem).slice(0, 90))}</td><td>${esc(r.modality)}</td><td>${yes(r.published)}</td>
        <td><button class="btn btn-glass small" data-edit="${esc(r.id)}">Edit</button></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No image questions yet.</td></tr>'}</tbody></table></div>`;
    view().querySelectorAll('img[data-path]').forEach(async im => { try { im.src = await imageUrl(im.dataset.path); } catch (e) { /* */ } });
    $('#iq-new').addEventListener('submit', async e => {
      e.preventDefault();
      const file = $('#iq-file').files[0];
      if (!file) return;
      try {
        const blob = await shrink(file);
        openEditor({ title: 'New image question', fields: IQ_FIELDS, values: { modality: 'CT', published: false, rights_ok: false },
          onSave: async v => {
            const row = iqRow(v);
            let path;
            if (LIVE) {
              path = `q/${C.uid()}.jpg`;
              const { error } = await C.sb.storage.from('academy-images').upload(path, blob, { contentType: 'image/jpeg' });
              if (error) throw error;
            } else path = await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(blob); });
            await DB.insert('image_questions', { ...row, image_path: path });
          } });
      } catch (err) { fail(err); }
    });
    view().querySelectorAll('[data-edit]').forEach(b => b.addEventListener('click', () => {
      const r = rows.find(x => x.id === b.dataset.edit);
      openEditor({ title: 'Edit image question', fields: IQ_FIELDS, values: { ...r, options_text: (r.options || []).join('\n'), answer_no: r.answer + 1 },
        info: `<img data-path="${esc(r.image_path)}" alt="" style="max-width:100%;max-height:240px;background:#fff;border-radius:8px">`,
        onSave: v => DB.update('image_questions', r.id, iqRow(v)),
        onDelete: async () => { await DB.remove('image_questions', r.id); if (LIVE && !r.image_path.startsWith('data:')) await C.sb.storage.from('academy-images').remove([r.image_path]); } });
      document.querySelectorAll('#editor-fields img[data-path]').forEach(async im => { im.src = await imageUrl(im.dataset.path); });
    }));
  });

  // ---------------------------------------------------------------- Observerships (ROAR Passport)
  const OBS_ST = ['submitted', 'forwarded', 'accepted', 'declined', 'withdrawn'];
  C.register('passport', async () => {
    await crudView({
      table: 'observerships', order: ['centre'], eyebrow: 'Careers', title: 'Observerships (ROAR Passport)',
      intro: 'Departments that host ROAR members for short observerships. Keep the host\'s contact details in your own records: members see the centre, areas, length, months and requirements. Applications are listed below the table.',
      columns: [{ key: 'centre', label: 'Centre' }, { key: 'city', label: 'City' }, { key: 'weeks', label: 'Weeks' }, { key: 'places', label: 'Places' }, { key: 'published', label: 'Status', fmt: yes }],
      fields: [{ key: 'centre', label: 'Centre', required: true }, { key: 'department', label: 'Department' }, { key: 'city', label: 'City', required: true }, { key: 'state', label: 'State' },
        { key: 'areas', label: 'Areas (separated by commas)', type: 'list', full: true }, { key: 'weeks', label: 'Longest stay (weeks)', type: 'number', required: true }, { key: 'places', label: 'Places', type: 'number', required: true },
        { key: 'months', label: 'When' }, { key: 'host', label: 'Host (shown to members)' }, { key: 'requirements', label: 'Requirements', type: 'textarea', rows: 3 }, { key: 'published', label: 'Open to members', type: 'checkbox' }],
      defaults: { published: false, weeks: 2, places: 1, areas: [] }, addLabel: 'Add a centre', editTitle: r => r.centre,
    });
    const [apps, obs] = await Promise.all([DB.list('observership_apps', ['created_at', false]), DB.list('observerships')]);
    view().insertAdjacentHTML('beforeend', `<h2 style="margin-top:28px">Applications</h2><div class="table-wrap glass"><table class="data"><thead><tr><th>Applicant</th><th>Centre</th><th>From</th><th>Weeks</th><th>Status</th></tr></thead><tbody>
      ${apps.map(a => `<tr data-app="${esc(a.id)}" tabindex="0"><td class="strong">${esc(a.name)}</td><td>${esc((obs.find(o => o.id === a.observership_id) || {}).centre || '')}</td><td>${fmtDate(a.from_date)}</td><td>${a.weeks}</td><td>${pill(a.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">No applications yet.</td></tr>'}</tbody></table></div>
      <p class="note">Changing the status emails the applicant.</p>`);
    view().querySelectorAll('[data-app]').forEach(tr => tr.addEventListener('click', () => {
      const a = apps.find(x => x.id === tr.dataset.app);
      openEditor({ title: a.name, info: `<p><b>From</b> ${fmtDate(a.from_date)} for ${a.weeks} weeks</p><p style="white-space:pre-line">${esc(a.statement)}</p>`,
        fields: [{ key: 'status', label: 'Status', type: 'select', options: OBS_ST }, { key: 'founder_note', label: 'Note to the applicant', type: 'textarea', rows: 3 }],
        values: a, onSave: v => DB.update('observership_apps', a.id, v) });
    }));
  });

  // ---------------------------------------------------------------- Department reviews (moderation; authors are never shown)
  C.register('reviews', async () => {
    const rows = LIVE ? await rpc('dept_reviews_for_moderation') : demoT('dept_reviews').map(({ user_id, ...r }) => r).sort((a, b) => b.created_at.localeCompare(a.created_at));
    setHeader('Careers', 'Department reviews', []);
    const pend = rows.filter(r => r.status === 'pending');
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Check each review before it appears. Publish reviews about training; hide any that name or could identify a person or a patient, or that are abusive. You can't see who wrote a review.</p>
      <p class="note">${pend.length} waiting · ${rows.filter(r => r.status === 'published').length} published · ${rows.filter(r => r.status === 'hidden').length} hidden</p>
      ${rows.map(r => `<div class="panel glass" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap"><div><b>${esc(r.institution)}</b> <span class="note">${esc([r.city, r.state, r.years].filter(Boolean).join(' · '))} · ${fmtDate(r.created_at)}</span></div>${pill(r.status)}</div>
        <p class="note" style="margin:6px 0">Teaching ${r.teaching} · Exposure ${r.exposure} · Equipment ${r.equipment} · Workload ${r.workload} · Wellbeing ${r.wellbeing} · Research ${r.research}</p>
        ${r.good ? `<p style="margin:4px 0"><b>Works well:</b> ${esc(r.good)}</p>` : ''}${r.improve ? `<p style="margin:4px 0"><b>Could be better:</b> ${esc(r.improve)}</p>` : ''}
        <p style="margin:10px 0 0">${r.status !== 'published' ? `<button class="btn btn-primary small" data-st="published" data-id="${esc(r.id)}">Publish</button> ` : ''}${r.status !== 'hidden' ? `<button class="btn btn-glass small" data-st="hidden" data-id="${esc(r.id)}">Hide</button>` : ''}</p></div>`).join('') || '<div class="panel glass empty">No reviews yet.</div>'}`;
    view().querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', async () => { try { await DB.update('dept_reviews', b.dataset.id, { status: b.dataset.st }); toast('Saved'); C.route(); } catch (e) { fail(e); } }));
  });

  // ---------------------------------------------------------------- Groups and chapters, Ask an expert
  C.register('groups', () => crudView({
    table: 'groups', key: 'slug', order: ['kind'], eyebrow: 'Community', title: 'Special interest groups',
    intro: 'Each group uses a Community topic for its feed. Appoint leads by adding their names.',
    columns: [{ key: 'name', label: 'Name' }, { key: 'kind', label: 'Kind', fmt: v => v === 'sig' ? 'Interest group' : 'State chapter' }, { key: 'leads', label: 'Leads' }],
        fields: [{ key: 'slug', label: 'Short name for the address (a-z, 0-9, -)', required: true }, { key: 'kind', label: 'Kind', type: 'select', options: [['sig', 'Special interest group']] },
      { key: 'name', label: 'Name', required: true, full: true }, { key: 'topic', label: 'Community topic (interest groups)', hint: 'e.g. breast, gynae, sbrt, physics' },
      { key: 'leads', label: 'Leads', full: true }, { key: 'description', label: 'Description', type: 'textarea', rows: 3 }],
    defaults: { kind: 'sig' }, addLabel: 'Add a group', editTitle: r => r.name,
  }));

  C.register('ama', async arg => {
    if (!arg) {
      await crudView({
        table: 'ama_sessions', order: ['opens_at', false], eyebrow: 'Community', title: 'Ask an expert',
        intro: 'Invite an expert, open the session for questions, then enter their answers. Click a session\'s "Questions" link to answer.',
        columns: [{ key: 'title', label: 'Session' }, { key: 'expert', label: 'Expert' }, { key: 'closes_at', label: 'Questions close', fmt: v => fmtDate(v) }, { key: 'published', label: 'Status', fmt: yes },
          { key: 'id', label: '', fmt: v => `<a href="#/ama/${esc(v)}">Questions →</a>` }],
        fields: [{ key: 'title', label: 'Title', required: true, full: true }, { key: 'expert', label: 'Expert', required: true }, { key: 'opens_at', label: 'Questions open', type: 'datetime', required: true },
          { key: 'closes_at', label: 'Questions close', type: 'datetime', required: true }, { key: 'expert_bio', label: 'About the expert', type: 'textarea', rows: 4 }, { key: 'published', label: 'Published to members', type: 'checkbox' }],
        defaults: { published: false }, addLabel: 'New session', editTitle: r => r.title,
      });
      return;
    }
    const [ss, qs, votes] = await Promise.all([DB.list('ama_sessions'), DB.list('ama_questions', ['created_at']), DB.list('ama_votes')]);
    const s = ss.find(x => x.id === arg) || {};
    const list = qs.filter(q => q.ama_id === arg).map(q => ({ ...q, n: votes.filter(v => v.question_id === q.id).length })).sort((a, b) => b.n - a.n);
    setHeader('Ask an expert', s.title || 'Questions', [{ label: 'All sessions', onClick: () => { location.hash = '#/ama'; } }]);
    view().innerHTML = `<p class="lead" style="margin-top:-6px">${esc(s.expert || '')}: ${list.length} questions, most votes first. Click a question to enter the answer or hide it.</p>
      <div class="table-wrap glass"><table class="data"><thead><tr><th>Question</th><th>From</th><th>Votes</th><th>Answered</th></tr></thead><tbody>
      ${list.map(q => `<tr data-q="${esc(q.id)}" tabindex="0"><td class="strong">${esc(q.question)}</td><td>${esc(q.name)}</td><td>${q.n}</td><td>${q.answer ? pill('answered') : q.hidden ? pill('hidden') : ''}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No questions yet.</td></tr>'}</tbody></table></div>`;
    view().querySelectorAll('[data-q]').forEach(tr => tr.addEventListener('click', () => {
      const q = list.find(x => x.id === tr.dataset.q);
      openEditor({ title: 'Answer', info: `<p><b>${esc(q.question)}</b></p>`, fields: [{ key: 'answer', label: `${s.expert || 'Expert'}'s answer`, type: 'textarea', rows: 8, links: true }, { key: 'hidden', label: 'Hide this question', type: 'checkbox' }],
        values: q, onSave: v => DB.update('ama_questions', q.id, { ...v, ...(!LIVE && v.answer && !q.answer ? { answered_at: new Date().toISOString() } : {}) }), onDelete: () => DB.remove('ama_questions', q.id) });
    }));
  });

  // ---------------------------------------------------------------- Reports
  function demoReport(from, to) {
    const s = C.Demo.s, inP = d => d && d.slice(0, 10) >= from && d.slice(0, 10) <= to;
    const ms = s.members || [], ap = ms.filter(m => m.status === 'approved');
    const group = (rows, k) => rows.reduce((o, r) => (o[r[k] || 'Not given'] = (o[r[k] || 'Not given'] || 0) + 1, o), {});
    const t = today(), in30 = R.addMonths(t, 1);
    const pv = (s.page_views || []).filter(p => inP(p.day));
    return {
      members: { approved: ap.length, pending: ms.filter(m => ['submitted', 'under_review'].includes(m.status)).length, lapsed: ms.filter(m => m.status === 'lapsed').length,
        joined_in_period: ap.filter(m => inP(m.approved_at)).length, renewals_due_30d: ap.filter(m => m.plan === 'annual' && m.paid_until >= t && m.paid_until <= in30).length },
      by_state: group(ap, 'state'), by_category: group(ap, 'category'),
      by_month: ap.filter(m => inP(m.approved_at)).reduce((o, m) => (o[m.approved_at.slice(0, 7)] = (o[m.approved_at.slice(0, 7)] || 0) + 1, o), {}),
      fees_inr: ap.filter(m => m.payment_ref && !m.fee_deferred && inP(m.approved_at)).reduce((n, m) => n + R.feeFor(m), 0),
      academy: { active_members: new Set((s.academy_activity || []).map(a => a.user_id)).size, answers: (s.academy_activity || []).reduce((n, a) => n + (a.answers || 0), 0), notes: 0 },
      events: { roar_events: (s.events || []).filter(e => e.published && e.roar_event && inP(e.starts_on)).length, listed: (s.events || []).filter(e => e.published && inP(e.starts_on)).length },
      attendance: (s.attendance || []).length, recordings_completed: (s.recording_views || []).filter(v => inP(v.completed_at)).length,
      community: { posts: ((s.community || {}).posts || []).filter(p => inP(p.created_at)).length, authors: new Set(((s.community || {}).posts || []).map(p => p.author_id)).size },
      mentorship: { requests: (s.mentorship_requests || []).length, accepted: (s.mentorship_requests || []).filter(r => r.status === 'accepted').length },
      observerships: { applications: (s.observership_apps || []).length, accepted: (s.observership_apps || []).filter(a => a.status === 'accepted').length },
      digests_sent: (s.digests || []).filter(d => d.status === 'queued').length, emails_queued: (s.email_outbox || []).length,
      page_views: pv.reduce((n, p) => n + p.views, 0), top_pages: [], errors_7d: (s.client_errors || []).length,
    };
  }
  const report = (from, to) => LIVE ? rpc('council_report', { p_from: from, p_to: to }) : Promise.resolve(demoReport(from, to));
  const bars = obj => { const e = Object.entries(obj || {}).sort((a, b) => b[1] - a[1]); const max = Math.max(1, ...e.map(x => x[1])); return e.length ? `<div class="rp-bars">${e.map(([k, v]) => `<div><span>${esc(R.CATEGORY_LABEL && R.CATEGORY_LABEL[k] || k)}</span><i style="--w:${(v / max) * 100}%"></i><b>${v}</b></div>`).join('')}</div>` : '<p class="note">Nothing yet.</p>'; };
  const RP = { from: (+today().slice(0, 4) - 1) + today().slice(4), to: today() };
  C.register('reports', async () => {
    const r = await report(RP.from, RP.to);
    setHeader('Council', 'Reports', [{ label: 'Annual report', onClick: () => { location.hash = '#/annual'; } }]);
    const k = (n, l) => `<div class="kpi glass"><div class="n">${n}</div><div class="l">${l}</div></div>`;
    view().innerHTML = `<form class="toolbar" id="rp-range"><label>From <input type="date" id="rp-from" value="${RP.from}"></label><label>To <input type="date" id="rp-to" value="${RP.to}"></label><button class="btn btn-glass small">Show</button></form>
      <div class="kpis">${k(r.members.approved, 'Approved members')}${k(r.members.joined_in_period, 'Joined in this period')}${k(r.members.pending, 'Applications waiting')}${k(r.members.renewals_due_30d, 'Renewals due in 30 days')}
        ${k('₹' + num(r.fees_inr), 'Fees received')}${k(num(r.academy.answers), 'Academy questions answered')}${k(r.academy.active_members, 'Members using the Academy')}${k(r.attendance, 'Session attendances')}
        ${k(r.recordings_completed, 'Recordings completed')}${k(r.community.posts, 'Community posts')}${k(r.mentorship.accepted + ' / ' + r.mentorship.requests, 'Mentorships accepted')}${k(num(r.page_views), 'Page views')}</div>
      <div class="rp-cols"><div class="panel glass"><h2>Members by state</h2>${bars(r.by_state)}</div><div class="panel glass"><h2>Members by category</h2>${bars(r.by_category)}</div>
        <div class="panel glass"><h2>New members by month</h2>${bars(Object.fromEntries(Object.entries(r.by_month || {}).sort()))}</div>
        <div class="panel glass"><h2>Most viewed pages</h2>${(r.top_pages || []).length ? `<ol>${r.top_pages.map(p => `<li>${esc(p.path)} <span class="note">${num(p.views)}</span></li>`).join('')}</ol>` : '<p class="note">No page counts yet.</p>'}</div>
        <div class="panel glass"><h2>Renewals</h2><p>${r.members.renewals_due_30d} annual ${r.members.renewals_due_30d === 1 ? 'membership ends' : 'memberships end'} in the next 30 days. Members are reminded automatically 30 days and 7 days before, and on the day.</p>
          <button class="btn btn-glass small" id="rp-remind" type="button">Send due reminders now</button></div>
        <div class="panel glass"><h2>Other activity</h2><p>Digests sent: ${r.digests_sent} · Emails queued: ${num(r.emails_queued)} · Observership applications: ${r.observerships.applications} (${r.observerships.accepted} accepted) · ROAR events: ${r.events.roar_events} · Browser errors in the last 7 days: ${r.errors_7d}</p></div></div>`;
    $('#rp-range').addEventListener('submit', e => { e.preventDefault(); RP.from = $('#rp-from').value; RP.to = $('#rp-to').value; C.route(); });
    $('#rp-remind').addEventListener('click', async () => { try { const n = LIVE ? await rpc('queue_renewal_reminders') : 0; toast(LIVE ? `${n} ${n === 1 ? 'reminder' : 'reminders'} queued` : 'Demo: reminders are queued only on the live site'); } catch (e) { fail(e); } });
  });

  // ---------------------------------------------------------------- Annual report (printable)
  C.register('annual', async () => {
    const fy = +today().slice(5, 7) >= 4 ? +today().slice(0, 4) : +today().slice(0, 4) - 1;
    const sel = C.annualFY || fy - (+today().slice(5, 7) >= 4 ? 0 : 0);
    const from = `${sel}-04-01`, to = `${sel + 1}-03-31`;
    const [r, events, founders] = await Promise.all([report(from, to), DB.list('events', ['starts_on']), DB.list('founders', ['sort'])]);
    const roarEvents = events.filter(e => e.published && e.roar_event && e.starts_on >= from && e.starts_on <= to);
    setHeader('Council', 'Annual report', [{ label: 'Print or save as PDF', primary: true, onClick: () => window.print() }]);
    view().innerHTML = `<form class="toolbar no-print"><label>Financial year <select id="ar-fy">${[fy, fy - 1, fy - 2].map(y => `<option value="${y}"${y === sel ? ' selected' : ''}>${y}–${String(y + 1).slice(2)}</option>`).join('')}</select></label></form>
      <article class="panel glass annual-report">
        <h1>Annual report ${sel}–${String(sel + 1).slice(2)}</h1><p class="note">Rising Oncologists' Alliance in Radiation Oncology (ROAR), India · 1 April ${sel} to 31 March ${sel + 1}${to > today() ? ' (year to date, ' + fmtDate(today()) + ')' : ''}</p>
        <h2>Membership</h2><p>At the end of the period ROAR had <b>${pl(r.members.approved, 'approved member')}</b>; <b>${r.members.joined_in_period}</b> joined during the year. ${pl(r.members.pending, 'application')} ${r.members.pending === 1 ? 'was' : 'were'} waiting for verification and ${pl(r.members.lapsed, 'membership')} had lapsed.</p>
        <h3>By state</h3>${bars(r.by_state)}<h3>By category</h3>${bars(r.by_category)}
        <h2>Education</h2><p>ROAR held <b>${roarEvents.length}</b> sessions and events with <b>${r.attendance}</b> recorded attendances. Members answered <b>${num(r.academy.answers)}</b> Academy questions (${r.academy.active_members} members used the Academy) and completed <b>${r.recordings_completed}</b> recorded sessions.</p>
        ${roarEvents.length ? `<table class="data"><thead><tr><th>Date</th><th>Event</th><th>Type</th><th>CME h</th></tr></thead><tbody>${roarEvents.map(e => `<tr><td>${fmtDate(e.starts_on)}</td><td>${esc(e.title)}</td><td>${esc(e.kind)}</td><td>${esc(e.cme_hours ?? '')}</td></tr>`).join('')}</tbody></table>` : ''}
        <h2>Careers and support</h2><p>${r.mentorship.requests} mentorship requests (${r.mentorship.accepted} accepted) and ${r.observerships.applications} observership applications (${r.observerships.accepted} accepted).</p>
        <h2>Community and communication</h2><p>${r.community.posts} Community posts by ${r.community.authors} members; ${r.digests_sent} quarterly digests sent; ${num(r.page_views)} page views on the website.</p>
        <h2>Finance</h2><p>Membership fees received (from receipts issued): <b>₹${num(r.fees_inr)}</b>. The audited accounts are presented separately by the Treasurer.</p>
        <h2>Founders' Council</h2><ul>${founders.map(f => `<li>${esc(f.name)}${f.cabinet_role ? ' · ' + esc(f.cabinet_role) : ''}</li>`).join('')}</ul>
        <p class="note">Prepared from ROAR's records on ${fmtDate(today())}. Figures cover what was recorded in the ROAR website and console.</p></article>`;
    $('#ar-fy').addEventListener('change', e => { C.annualFY = +e.target.value; C.route(); });
  });

  // ---------------------------------------------------------------- Email members (bulk)
  C.register('bulk', async () => {
    const hist = await DB.list('bulk_emails', ['sent_at', false]);
    setHeader('Council', 'Email members', []);
    const opt = (id, label, opts) => `<label>${label}<select id="${id}"><option value="">All</option>${opts.map(o => Array.isArray(o) ? `<option value="${esc(o[0])}">${esc(o[1])}</option>` : `<option>${esc(o)}</option>`).join('')}</select></label>`;
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Write to a group of members. Emails go out through the <a href="#/outbox">email outbox</a>, up to 300 a day; the rest follow the next day. Founders' sign-in addresses can't receive email.</p>
      <form class="panel glass" id="bk-form"><div class="toolbar">${opt('bk-status', 'Status', [['approved', 'Approved'], ['lapsed', 'Lapsed'], ['submitted', 'Applied, not yet verified']]).replace('<option value="">All</option>', '')}
        ${opt('bk-cat', 'Category', Object.entries(R.CATEGORY_LABEL || {}))}${opt('bk-plan', 'Plan', [['annual', 'Annual'], ['lifetime', 'Lifetime'], ['founding', 'Founding'], ['mentor', 'Mentor']])}${opt('bk-state', 'State', R.STATES || [])}</div>
        <p id="bk-n" class="note">Counting…</p>
        <label for="bk-subj">Subject</label><input id="bk-subj" required minlength="3" maxlength="200">
        <label for="bk-body">Message</label><textarea id="bk-body" required minlength="10" rows="10"></textarea>${C.linkTool('bk-body')}
        <p class="note">Links become hyperlinks in the email. Each email ends with a button to My ROAR.</p><button class="btn btn-primary">Send</button></form>
      <h2>Sent</h2><div class="table-wrap glass"><table class="data"><thead><tr><th>Subject</th><th>Recipients</th><th>By</th><th>Sent</th></tr></thead><tbody>
      ${hist.map(h => `<tr><td class="strong">${esc(h.subject)}</td><td>${h.recipients}</td><td>${esc(h.sent_by || '')}</td><td>${fmtDate(h.sent_at)}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">Nothing sent yet.</td></tr>'}</tbody></table></div>`;
    const filters = () => ({ status: $('#bk-status').value || 'approved', category: $('#bk-cat').value, plan: $('#bk-plan').value, state: $('#bk-state').value });
    const demoMatch = f => (C.Demo.s.members || []).filter(m => m.status === f.status && (!f.category || m.category === f.category) && (!f.plan || m.plan === f.plan) && (!f.state || m.state === f.state));
    const count = async () => { try { const f = filters(); const n = LIVE ? await rpc('bulk_email_count', { p_filters: f }) : demoMatch(f).length; $('#bk-n').textContent = `${n} ${n === 1 ? 'member matches' : 'members match'}.`; return n; } catch (e) { fail(e); return 0; } };
    view().querySelectorAll('select').forEach(s => s.addEventListener('change', count)); count();
    $('#bk-form').addEventListener('submit', async e => {
      e.preventDefault();
      const n = await count();
      if (!n) return toast('No members match these filters.', true);
      if (!confirm(`Send this email to ${n} ${n === 1 ? 'member' : 'members'}?`)) return;
      const f = filters(), subject = $('#bk-subj').value.trim(), body = $('#bk-body').value.trim();
      try {
        if (LIVE) await rpc('queue_bulk_email', { p_subject: subject, p_body: body, p_filters: f });
        else {
          const ms = demoMatch(f);
          ms.forEach(m => demoT('email_outbox').push({ id: C.uid(), to_email: m.email, kind: 'bulk', subject, body, link: 'portal/#home', created_at: new Date().toISOString() }));
          demoT('bulk_emails').push({ id: C.uid(), subject, body, filters: f, recipients: ms.length, sent_by: C.me.email, sent_at: new Date().toISOString() });
          C.Demo.save();
        }
        toast('Queued'); C.route();
      } catch (err) { fail(err); }
    });
  });

  // ---------------------------------------------------------------- Signed minutes
  C.register('signing', async () => {
    const [ms, sigs] = await Promise.all([DB.list('meetings', ['starts_at', false]), DB.list('minute_signatures')]);
    setHeader('Council', 'Signed minutes', []);
    const ini = n => String(n || '').replace(/^Dr\.?\s*/i, '').split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase(), first = n => String(n || '').replace(/^Dr\.?\s*/i, '').split(/\s+/)[0];
    // Who has signed: the whole council in a row, with a tick on those who have
    const faces = ss => `<ul class="sg">${C.founders.map(f => { const s = ss.find(x => x.founder === f.email); return `<li${s ? ' class="on"' : ''} title="${esc(f.name)}: ${s ? 'signed ' + fmtDate(s.signed_at) : 'not signed yet'}"><span class="avatar sm"${f.founder_id ? ` data-founder="${esc(f.founder_id)}"` : ''}>${esc(ini(f.name))}</span><small>${esc(first(f.name))}<span class="sr-only">: ${s ? 'signed ' + fmtDate(s.signed_at) : 'not signed yet'}</span></small></li>`; }).join('')}</ul>`;
    const hash = async t => { if (!t) return ''; const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16); };
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Every founder signs the minutes of each meeting. Once anyone has signed, the text can only change if the minutes are reopened, which removes every signature.</p>
      ${ms.filter(m => m.minutes).map(m => { const ss = sigs.filter(s => s.meeting_id === m.id), mine = ss.some(s => s.founder === C.me.email), final = m.minutes_status === 'final';
        return `<article class="panel glass mn"><header><div><h2>${esc(m.title)}</h2><p class="note">${fmtDate(m.starts_at)} · signed by ${ss.length} of ${C.founders.length}</p></div>${pill(final ? 'final' : 'draft')}</header>
          <details${mine || final ? '' : ' open'}><summary>Minutes</summary><div class="mn-text">${C.starred(m.minutes)}</div></details>
          ${faces(ss)}
          <div class="mn-do">${mine ? '' : `<button class="btn btn-primary" data-sign="${esc(m.id)}">Sign</button>`}${!final && ss.length ? `<button class="btn btn-glass" data-final="${esc(m.id)}">Mark final</button>` : ''}${ss.length ? `<button class="btn btn-glass" data-reopen="${esc(m.id)}">Reopen</button>` : ''}<button class="btn btn-glass" data-print="${esc(m.id)}">Print</button></div></article>`; }).join('') || '<div class="panel glass empty">No meetings have minutes yet.</div>'}`;
    const by = id => ms.find(m => m.id === id);
    view().querySelectorAll('[data-sign]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Sign these minutes as a true record of the meeting?')) return;
      try {
        if (LIVE) await rpc('sign_minutes', { p_meeting: b.dataset.sign });
        else { const m = by(b.dataset.sign); demoT('minute_signatures').push({ meeting_id: m.id, founder: C.me.email, name: C.me.name, content_hash: await hash(m.minutes), signed_at: new Date().toISOString() }); C.Demo.save(); }
        toast('Signed'); C.route();
      } catch (e) { fail(e); }
    }));
    view().querySelectorAll('[data-final]').forEach(b => b.addEventListener('click', async () => { try { await DB.update('meetings', b.dataset.final, { minutes_status: 'final' }); C.route(); } catch (e) { fail(e); } }));
    view().querySelectorAll('[data-reopen]').forEach(b => b.addEventListener('click', async () => {
      if (!confirm('Reopen these minutes? All signatures will be removed and everyone will need to sign again.')) return;
      try { if (LIVE) await rpc('reopen_minutes', { p_meeting: b.dataset.reopen }); else { C.Demo.s.minute_signatures = demoT('minute_signatures').filter(s => s.meeting_id !== b.dataset.reopen); Object.assign(by(b.dataset.reopen), { minutes_status: 'draft' }); C.Demo.save(); } C.route(); } catch (e) { fail(e); }
    }));
    view().querySelectorAll('[data-print]').forEach(b => b.addEventListener('click', () => {
      const m = by(b.dataset.print), ss = sigs.filter(s => s.meeting_id === m.id);
      const w = window.open('', '_blank'); if (!w) return toast('Allow pop-ups to print.', true);
      w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>Minutes – ${esc(m.title)}</title><style>body{font:11pt/1.5 Arial,sans-serif;max-width:720px;margin:32px auto;padding:0 24px;color:#0A1230}h1{font-size:18pt;margin:0}.s{border-top:1px solid #ccc;margin-top:28px;padding-top:10px;font-size:10pt}</style></head><body>
        <h1>${esc(m.title)}</h1><p>${esc(fmtDate(m.starts_at))}${m.location ? ' · ' + esc(m.location) : ''}</p>${m.attendees ? `<p><b>Present:</b> ${esc(m.attendees)}</p>` : ''}
        <div style="white-space:pre-line">${C.starred(m.minutes)}</div>
        <div class="s"><b>Signed electronically</b> (status: ${esc(m.minutes_status || 'draft')})<br>${ss.map(s => `${esc(s.name)} · ${esc(new Date(s.signed_at).toLocaleString('en-IN'))} · text fingerprint ${esc(String(s.content_hash).slice(0, 12))}`).join('<br>') || 'Not yet signed.'}</div>
        <script>window.onload=function(){window.print()}<\/script></body></html>`);
      w.document.close();
    }));
  });

  // ---------------------------------------------------------------- Activity log
  C.register('audit', async () => {
    const rows = LIVE ? await (async () => { const { data, error } = await C.sb.from('audit_log').select('*').order('at', { ascending: false }).limit(500); if (error) throw error; return data; })() : demoT('audit_log');
    setHeader('Council', 'Activity log', []);
    const tbls = [...new Set(rows.map(r => r.tbl))].sort();
    view().innerHTML = `<p class="lead" style="margin-top:-6px">A record of changes to members, payments, the Council, moderation, minutes and bulk emails: who did what, and when. Nobody can edit or delete it. The latest 500 entries are shown.${LIVE ? '' : ' (In demo mode changes are not logged.)'}</p>
      <div class="toolbar"><input type="search" id="au-q" placeholder="Search…" aria-label="Search the log"><select id="au-t" aria-label="Area"><option value="">All areas</option>${tbls.map(t => `<option>${esc(t)}</option>`).join('')}</select></div>
      <div class="table-wrap glass"><table class="data"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>Area</th><th>Item</th><th>Changes</th></tr></thead><tbody id="au-body"></tbody></table></div>`;
    const ch = d => Object.entries(d || {}).filter(([k]) => k !== 'label').map(([k, v]) => v && typeof v === 'object' && 'from' in v ? `${esc(k)}: ${esc(JSON.stringify(v.from))} → ${esc(JSON.stringify(v.to))}` : `${esc(k)}: ${esc(typeof v === 'string' ? v : JSON.stringify(v))}`).join('<br>');
    const draw = () => {
      const q = $('#au-q').value.toLowerCase(), t = $('#au-t').value;
      const shown = rows.filter(r => (!t || r.tbl === t) && (!q || JSON.stringify(r).toLowerCase().includes(q)));
      $('#au-body').innerHTML = shown.map(r => `<tr><td>${esc(new Date(r.at).toLocaleString('en-IN'))}</td><td>${esc(String(r.actor || '').replace(/@founders\.roar\.invalid$/, ''))}</td><td>${esc(r.action)}</td><td>${esc(r.tbl)}</td><td>${esc((r.detail || {}).label || '')}</td><td class="note">${ch(r.detail)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Nothing recorded yet.</td></tr>';
    };
    $('#au-q').addEventListener('input', draw); $('#au-t').addEventListener('change', draw); draw();
  });

  // ---------------------------------------------------------------- Site health
  C.register('site', async () => {
    const since = R.addMonths(today(), -1);
    const [pv, errs] = LIVE ? await Promise.all([
      C.sb.from('page_views').select('*').gte('day', since).then(r => { if (r.error) throw r.error; return r.data; }),
      C.sb.from('client_errors').select('*').order('at', { ascending: false }).limit(200).then(r => { if (r.error) throw r.error; return r.data; })]) : [demoT('page_views'), demoT('client_errors')];
    const byDay = {}, byPath = {};
    pv.forEach(p => { byDay[p.day] = (byDay[p.day] || 0) + p.views; byPath[p.path] = (byPath[p.path] || 0) + p.views; });
    const days = Object.keys(byDay).sort(), max = Math.max(1, ...Object.values(byDay));
    setHeader('Council', 'Site health', [{ label: 'Open the status page', onClick: () => window.open('../status.html', '_blank') }]);
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Page views counted without cookies or personal data, errors reported by visitors' browsers, and where to check that the site is up.</p>
      <div class="rp-cols"><div class="panel glass"><h2>Page views, last 30 days</h2>${days.length ? `<div class="sh-spark">${days.map(d => `<i title="${esc(d)}: ${byDay[d]}" style="--h:${(byDay[d] / max) * 100}%"></i>`).join('')}</div><p class="note">${num(Object.values(byDay).reduce((a, b) => a + b, 0))} views · busiest day ${num(max)}</p>` : '<p class="note">No views counted yet.</p>'}
        <h3>Top pages</h3>${bars(Object.fromEntries(Object.entries(byPath).sort((a, b) => b[1] - a[1]).slice(0, 10)))}</div>
      <div class="panel glass"><h2>Uptime checks and backups</h2><ul><li>The <a href="../status.html" target="_blank">status page</a> checks the website, database, sign-in and file storage from the visitor's browser.</li>
        <li>An automatic check runs every 30 minutes on GitHub. If the site or database is down, GitHub emails the repository owner.</li>
        <li>A weekly encrypted database backup runs on GitHub once the backup secrets are added (see SETUP.md → Backups).</li></ul></div></div>
      <h2>Browser errors (${errs.length})</h2><p class="note">Errors visitors' browsers met on ROAR pages. A few are normal (old browsers, extensions); repeated ones point to a bug.</p>
      <div class="table-wrap glass"><table class="data"><thead><tr><th>When</th><th>Page</th><th>Error</th><th>Where</th></tr></thead><tbody>
      ${errs.map(e => `<tr><td>${esc(new Date(e.at).toLocaleString('en-IN'))}</td><td>${esc(e.path)}</td><td class="strong">${esc(e.message)}</td><td class="note">${esc(e.source || '')}</td></tr>`).join('') || '<tr><td colspan="4" class="empty">No errors reported.</td></tr>'}</tbody></table></div>
      ${errs.length ? '<p><button class="btn btn-glass small" id="sh-clear">Clear the error list</button></p>' : ''}`;
    const c = $('#sh-clear');
    if (c) c.addEventListener('click', async () => { if (!confirm('Clear all reported errors?')) return; try { if (LIVE) { const { error } = await C.sb.from('client_errors').delete().gte('id', 0); if (error) throw error; } else { C.Demo.s.client_errors = []; C.Demo.save(); } C.route(); } catch (e) { fail(e); } });
  });
})();
