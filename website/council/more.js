// Founders' console: schema PART 27.
//   #/cases  #/conferences  #/ideas  #/rsvps  #/checkin/<ticket>  #/spotlight  #/listeners  #/wellbeing  #/terms
(() => {
  'use strict';
  const C = window.ROAR_COUNCIL;
  if (!C) return;
  const { DB, LIVE, R, esc, toast, fail, fmtDate, pill, openEditor, setHeader, crudView } = C;
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const rpc = async (f, a) => { const { data, error } = await C.sb.rpc(f, a || {}); if (error) throw error; return data; };
  const demoT = t => (C.Demo.s[t] = C.Demo.s[t] || []);
  const yes = v => v ? pill('published') : pill('draft');
  const linesToArr = t => String(t || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean);

  // ---------------------------------------------------------------- Case of the week
  C.register('cases', () => crudView({
    table: 'cases', order: ['opens_at', false], eyebrow: 'Learning', title: 'Case of the week',
    intro: 'An anonymised case with one question. Members vote; they see how others voted once they have voted, and the expert view when voting closes. Remove anything that could identify the patient (name, hospital number, dates, place, photographs of the face).',
    prepare: r => ({ ...r, options_text: (r.options || []).join('\n') }),
    defaults: { published: false, opens_at: new Date().toISOString(), closes_at: new Date(Date.now() + 7 * 864e5).toISOString() },
    columns: [{ key: 'title', label: 'Case' }, { key: 'site', label: 'Site' }, { key: 'opens_at', label: 'Opens', fmt: v => fmtDate(v) }, { key: 'closes_at', label: 'Closes', fmt: v => fmtDate(v) }, { key: 'published', label: 'Status', fmt: yes }],
    fields: [
      { key: 'title', label: 'Title (e.g. "Locally advanced cervix cancer with hydronephrosis")', required: true, full: true },
      { key: 'site', label: 'Site (e.g. Gynae, Head and neck)' },
      { key: 'presentation', label: 'Case presentation (history, examination, imaging, histology, staging)', type: 'textarea', required: true, full: true },
      { key: 'question', label: 'The question members answer', required: true, full: true },
      { key: 'options_text', label: 'Answer options, one per line (2 to 5)', type: 'textarea', required: true, full: true },
      { key: 'opens_at', label: 'Voting opens', type: 'datetime', required: true },
      { key: 'closes_at', label: 'Voting closes', type: 'datetime', required: true },
      { key: 'expert_name', label: 'Expert (name and centre)' },
      { key: 'expert_view', label: 'Expert view (shown when voting closes)', type: 'textarea', full: true, links: true },
      { key: 'refs', label: 'References and further reading', type: 'textarea', full: true, links: true },
      { key: 'published', label: 'Published to members', type: 'checkbox' },
    ],
    validate: v => { const o = linesToArr(v.options_text); if (o.length < 2 || o.length > 5) return 'Give 2 to 5 answer options, one per line.'; if (Date.parse(v.closes_at) <= Date.parse(v.opens_at)) return 'Voting must close after it opens.'; },
    beforeSave: v => {
      const { options_text, ...rest } = v;
      return { ...rest, options: linesToArr(options_text) };
    },
  }));

  // ---------------------------------------------------------------- Conferences
  C.register('conferences', () => crudView({
    table: 'conferences', order: ['starts_on', true], eyebrow: 'Careers', title: 'Conference deadlines',
    intro: 'The conferences members can follow in My ROAR → Careers → Research → Conferences. Followers get a reminder 30, 7 and 1 day before each deadline. Check each one against the organiser\'s website and set "Checked on" when you do.',
    defaults: { published: true, area: 'Radiation oncology' },
    columns: [{ key: 'name', label: 'Conference' }, { key: 'city', label: 'City' }, { key: 'starts_on', label: 'Starts', fmt: v => v ? fmtDate(v) : 'TBA' },
      { key: 'abstract_deadline', label: 'Abstracts by', fmt: v => v ? fmtDate(v) : '–' }, { key: 'checked_on', label: 'Checked', fmt: v => v ? fmtDate(v) : '–' }, { key: 'published', label: 'Status', fmt: yes }],
    filters: [{ key: 'area', label: 'Area', options: ['Radiation oncology', 'Brachytherapy', 'Particle therapy', 'Medical physics', 'Oncology'] }],
    fields: [
      { key: 'name', label: 'Name', required: true, full: true }, { key: 'organiser', label: 'Organiser', full: true },
      { key: 'area', label: 'Area', type: 'select', options: ['Radiation oncology', 'Brachytherapy', 'Particle therapy', 'Medical physics', 'Oncology'].map(x => [x, x]) },
      { key: 'city', label: 'City' }, { key: 'country', label: 'Country' },
      { key: 'starts_on', label: 'Starts', type: 'date' }, { key: 'ends_on', label: 'Ends', type: 'date' },
      { key: 'abstract_deadline', label: 'Abstract deadline', type: 'date' }, { key: 'late_deadline', label: 'Late-breaking deadline', type: 'date' },
      { key: 'grant_deadline', label: 'Travel grant deadline', type: 'date' }, { key: 'grant_note', label: 'Travel grants (who can apply)', full: true },
      { key: 'url', label: 'Official page (https://)', full: true }, { key: 'notes', label: 'Notes for members', type: 'textarea', full: true },
      { key: 'checked_on', label: 'Checked on', type: 'date' }, { key: 'published', label: 'Shown to members', type: 'checkbox' },
    ],
    validate: v => (v.url && !/^https:\/\//i.test(v.url) ? 'The official page must start with https://' : (v.ends_on && v.starts_on && v.ends_on < v.starts_on ? 'The end date is before the start date.' : '')),
    beforeSave: v => { const o = { ...v }; ['starts_on', 'ends_on', 'abstract_deadline', 'late_deadline', 'grant_deadline', 'checked_on', 'url', 'city'].forEach(k => { if (o[k] === '') o[k] = null; }); return o; },
  }));

  // ---------------------------------------------------------------- Research ideas (moderation)
  C.register('ideas', () => crudView({
    table: 'research_ideas', order: ['created_at', false], eyebrow: 'Research', title: 'Research ideas',
    intro: 'Ideas members have posted to find co-authors and partner centres (My ROAR → Careers → Research). Hide an idea that breaks the community guidelines; the author still sees it, marked hidden.',
    noAdd: true,
    columns: [{ key: 'title', label: 'Idea' }, { key: 'author_name', label: 'Posted by' }, { key: 'status', label: 'Status' }, { key: 'created_at', label: 'Posted', fmt: v => fmtDate(v) }, { key: 'hidden', label: 'Hidden', fmt: v => v ? pill('hidden') : '' }],
    fields: [{ key: 'title', label: 'Title', full: true }, { key: 'summary', label: 'Summary', type: 'textarea', full: true }, { key: 'hidden', label: 'Hidden from members', type: 'checkbox' }],
  }));

  // ---------------------------------------------------------------- Event RSVPs and QR check-in
  C.register('rsvps', async () => {
    const [events, rsvps] = await Promise.all([DB.list('events', ['starts_on', false]), DB.list('event_rsvps', ['created_at', true])]);
    const today = R.todayIST();
    const evs = events.filter(e => e.published && rsvps.some(r => r.event_id === e.id) || (e.published && (e.ends_on || e.starts_on) >= today));
    setHeader('Events', 'RSVPs and check-in', []);
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Members say they are coming in My ROAR → Learn → Sessions and CME → Events and get a ticket with a QR code. At the door, scan it with your phone's camera while signed in to this console: it opens the member's ticket here, and one tap checks them in and issues their attendance certificate (with CME hours, if the session has them).</p>
      ${evs.length ? evs.map(e => {
        const rs = rsvps.filter(r => r.event_id === e.id);
        const going = rs.filter(r => r.status === 'going'), inn = rs.filter(r => r.checked_in_at);
        return `<div class="panel glass" style="margin-bottom:16px"><h2 style="margin-top:0">${esc(e.title)}</h2><p class="note">${fmtDate(e.starts_on)} · ${going.length} going · ${rs.filter(r => r.status === 'maybe').length} maybe · ${inn.length} checked in</p>
          ${rs.length ? `<div class="table-wrap"><table class="data"><thead><tr><th>Name</th><th>Reply</th><th>Checked in</th><th></th></tr></thead><tbody>${rs.map(r => `<tr><td class="strong">${esc(r.name)}</td><td>${esc(r.status)}</td><td>${r.checked_in_at ? fmtDate(r.checked_in_at) : '–'}</td>
            <td>${r.checked_in_at || r.status === 'cancelled' ? '' : `<button class="btn btn-glass small" type="button" data-in="${esc(r.token)}">Check in</button>`}</td></tr>`).join('')}</tbody></table></div>` : '<p class="note">No replies yet.</p>'}</div>`;
      }).join('') : '<p class="note">No upcoming published events. Add one on the Events page (and give it CME hours on Sessions & CME).</p>'}`;
    view().querySelectorAll('[data-in]').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true;
      try { const no = await checkin(b.dataset.in); toast('Checked in · certificate ' + no); C.route(); } catch (e) { fail(e); b.disabled = false; }
    }));
  });
  async function lookup(token) {
    if (LIVE) return rpc('rsvp_lookup', { p_token: token });
    const r = demoT('event_rsvps').find(x => x.token === token); if (!r) return null;
    const e = demoT('events').find(x => x.id === r.event_id) || {};
    const a = demoT('attendance').find(x => x.event_id === r.event_id && x.user_id === r.user_id);
    return { name: r.name, status: r.status, checked_in_at: r.checked_in_at, event: e.title, starts_on: e.starts_on, cme_hours: e.cme_hours, certificate_no: a && a.certificate_no };
  }
  async function checkin(token) {
    if (LIVE) return rpc('rsvp_checkin', { p_token: token });
    const r = demoT('event_rsvps').find(x => x.token === token); if (!r) throw new Error('This ticket was not found.');
    r.checked_in_at = r.checked_in_at || new Date().toISOString(); r.status = 'going';
    let a = demoT('attendance').find(x => x.event_id === r.event_id && x.user_id === r.user_id);
    if (!a) { a = { id: C.uid(), event_id: r.event_id, user_id: r.user_id, name_on_certificate: r.name, method: 'founder', certificate_no: 'ROAR-' + R.todayIST().slice(0, 4) + '-' + Math.random().toString(16).slice(2, 10).toUpperCase(), created_at: new Date().toISOString() }; demoT('attendance').push(a); }
    C.Demo.save(); return a.certificate_no;
  }
  C.register('checkin', async () => {
    const token = (location.hash.match(/^#\/checkin\/([0-9a-f-]{36})/i) || [])[1];
    setHeader('Events', 'Check in', [{ label: 'All RSVPs', onClick: () => { location.hash = '#/rsvps'; } }]);
    if (!token) { view().innerHTML = '<p class="note">Scan a member\'s ticket to check them in.</p>'; return; }
    const t = await lookup(token);
    if (!t) { view().innerHTML = '<div class="panel glass"><h2>Ticket not found</h2><p>This QR code does not match any RSVP. Ask the member to open their ticket again in My ROAR → Learn → Sessions and CME → Events.</p></div>'; return; }
    view().innerHTML = `<div class="panel glass" style="max-width:520px"><p class="note" style="margin:0">${esc(t.event || '')} · ${fmtDate(t.starts_on)}</p><h2 style="margin:6px 0 12px;font-size:1.8rem">${esc(t.name)}</h2>
      ${t.checked_in_at ? `<p>${pill('done')} Checked in at ${new Date(t.checked_in_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}${t.certificate_no ? ' · certificate ' + esc(t.certificate_no) : ''}</p>`
        : `<p>Reply: ${esc(t.status)}${t.cme_hours ? ' · ' + esc(t.cme_hours) + ' CME hours' : ''}</p><button class="btn btn-primary" type="button" id="ci-go" style="font-size:1.1rem;padding:14px 28px">Check in</button>`}</div>`;
    const b = $('#ci-go');
    if (b) b.addEventListener('click', async () => { b.disabled = true; try { const no = await checkin(token); toast('Checked in · certificate ' + no); C.route(); } catch (e) { fail(e); b.disabled = false; } });
  });

  // ---------------------------------------------------------------- Member spotlight
  C.register('spotlight', () => crudView({
    table: 'spotlights', order: ['month', false], eyebrow: 'Public website', title: 'Member spotlight',
    intro: 'Each month, one member\'s work on the home page and in Community. Ask the member first and tick "They agreed": the story, their name and their Community photo become public. Keep it factual; no patient details.',
    defaults: { month: R.todayIST().slice(0, 8) + '01', consent: false, published: false },
    columns: [{ key: 'name', label: 'Member' }, { key: 'title', label: 'Headline' }, { key: 'month', label: 'Month', fmt: v => fmtDate(v) }, { key: 'consent', label: 'Agreed', fmt: v => v ? 'Yes' : 'No' }, { key: 'published', label: 'Status', fmt: yes }],
    fields: [
      { key: 'name', label: 'Name as shown', required: true }, { key: 'role_line', label: 'Stage and institution (e.g. "PG year 3, AIIMS Rishikesh")' },
      { key: 'username', label: 'Their Community username (to show their photo and link their profile)' },
      { key: 'title', label: 'Headline', required: true, full: true }, { key: 'story', label: 'Story (50 to 3,000 characters)', type: 'textarea', required: true, full: true },
      { key: 'month', label: 'Month', type: 'date', required: true },
      { key: 'consent', label: 'They agreed to appear on the public website', type: 'checkbox' }, { key: 'published', label: 'Published', type: 'checkbox' },
    ],
    prepare: r => ({ ...r, username: r.username || '' }),
    validate: v => (v.published && !v.consent ? 'Tick "They agreed" before publishing.' : ''),
    beforeSave: async v => {
      const { username, ...rest } = v;
      let user_id = null;
      const u = String(username || '').trim().replace(/^@/, '').toLowerCase();
      if (u) {
        if (LIVE) { const { data } = await C.sb.from('profiles').select('id').eq('username', u).maybeSingle(); if (!data) throw new Error('No Community profile has the username ' + u + '.'); user_id = data.id; }
        else { const p = ((C.Demo.s.community || {}).profiles || []).find(x => x.username === u); user_id = p ? p.id : null; }
      }
      return { ...rest, user_id };
    },
  }));

  // ---------------------------------------------------------------- Peer listeners
  C.register('listeners', () => crudView({
    table: 'peer_listeners', key: 'user_id', order: ['created_at', false], eyebrow: 'Welfare', title: 'Peer listeners',
    intro: 'Members who volunteer to listen to colleagues in confidence, through Community messages. Approve someone only after a founder has spoken to them and they have read the listener guidelines (on the terms page). Founders cannot read their conversations.',
    noAdd: true,
    columns: [{ key: 'display_name', label: 'Listener' }, { key: 'languages', label: 'Languages', fmt: v => esc((v || []).join(', ')) }, { key: 'status', label: 'Status', fmt: v => pill(v === 'approved' ? 'done' : v === 'paused' ? 'blocked' : 'todo') + ' ' + esc(v) }, { key: 'created_at', label: 'Volunteered', fmt: v => fmtDate(v) }],
    filters: [{ key: 'status', label: 'Status', options: ['pending', 'approved', 'paused'] }],
    fields: [{ key: 'display_name', label: 'Name' }, { key: 'about', label: 'About them', type: 'textarea', full: true }, { key: 'availability', label: 'When they are available', full: true },
      { key: 'status', label: 'Status', type: 'select', options: [['pending', 'Waiting for a founder'], ['approved', 'Approved: shown to members'], ['paused', 'Paused']] }],
  }));

  // ---------------------------------------------------------------- Wellbeing (totals only)
  C.register('wellbeing', async () => {
    setHeader('Welfare', 'Wellbeing check-in', []);
    let rows = [];
    if (LIVE) rows = await rpc('wellbeing_summary');
    else {
      const all = demoT('wellbeing_responses'); const by = {};
      all.forEach(r => { (by[r.month] = by[r.month] || []).push(r); });
      rows = Object.entries(by).filter(([, g]) => g.length >= 5).map(([month, g]) => ({ month, n: g.length, coping: Math.round(10 * g.reduce((s, r) => s + r.coping, 0) / g.length) / 10, workload: Math.round(10 * g.reduce((s, r) => s + r.workload, 0) / g.length) / 10,
        low: Math.round(100 * g.filter(r => r.coping <= 2).length / g.length), support: Math.round(100 * g.filter(r => r.support).length / g.length) })).sort((a, b) => b.month.localeCompare(a.month));
    }
    const mon = m => new Date(m + '-01T00:00:00').toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
    view().innerHTML = `<p class="lead" style="margin-top:-6px">Each month members can answer two anonymous questions in My ROAR → Support → Monthly check-in. Answers are stored without any link to the person, so nobody (founders included) can see who answered what. Months with fewer than 5 answers are not shown.</p>
      ${rows.length ? `<div class="table-wrap glass"><table class="data"><thead><tr><th>Month</th><th>Answers</th><th>Coping (1 to 5)</th><th>Workload (1 to 5, 5 = too much)</th><th>Struggling (coping 1 or 2)</th><th>Asked for support</th></tr></thead>
        <tbody>${rows.map(r => `<tr><td class="strong">${mon(r.month)}</td><td>${r.n}</td><td>${r.coping}</td><td>${r.workload}</td><td>${r.low}%</td><td>${r.support}%</td></tr>`).join('')}</tbody></table></div>
        <p class="note">If "Struggling" or "Asked for support" rises, consider a Council message about the peer listeners and the helplines, and raise it at the next meeting.</p>`
        : '<div class="panel glass"><p style="margin:0">No month has 5 or more answers yet.</p></div>'}`;
  });
})();
