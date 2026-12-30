// Founders' console: programmes for members (schema PART 15).
//   #/mentors     approve, pause or remove mentors; see mentorship activity
//   #/cme         online sessions (Zoom, Google Meet, YouTube Live), CME hours, check-in codes, attendance and certificates
//   #/research    Research Collective projects and who has expressed interest
//   #/outbox      automatic emails: connection, wording of the welcome emails, and what was sent (schema PART 35)
(() => {
  'use strict';
  const C = window.ROAR_COUNCIL;
  if (!C) return;
  const { DB, LIVE, esc, toast, fail, fmtDate, setHeader } = C;
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const pill = v => `<span class="pill ${esc(v)}">${esc(v)}</span>`;
  const cell = v => { let s = String(v ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const csv = (name, rows) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' })); a.download = name; a.click(); };
  const code = () => 'ROAR' + Math.random().toString(36).slice(2, 6).toUpperCase();

  // ---------------------------------------------------------------- Mentors
  async function mentors() {
    setHeader('Programmes', 'Mentors');
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const [ms, reqs] = await Promise.all([DB.list('mentors', ['created_at', false]), DB.list('mentorship_requests', ['created_at', false])]);
    const count = (id, st) => reqs.filter(r => r.mentor_id === id && (!st || r.status === st)).length;
    const order = { pending: 0, approved: 1, paused: 2 };
    ms.sort((a, b) => order[a.status] - order[b.status]);
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">Members offer to mentor in My ROAR. Approve each mentor before they are listed. Senior radiation oncologists who register as Mentors and agree to mentor residents are listed as soon as their registration is approved on the Members page. Members see a mentor's email only after the mentor accepts their request.</p>
      <div class="grid k4" style="margin-bottom:20px">
        <div class="kpi glass"><div class="n">${ms.filter(m => m.status === 'pending').length}</div><div class="l">Waiting for approval</div></div>
        <div class="kpi glass"><div class="n">${ms.filter(m => m.status === 'approved').length}</div><div class="l">Listed mentors</div></div>
        <div class="kpi glass"><div class="n">${reqs.filter(r => r.status === 'pending').length}</div><div class="l">Requests waiting</div></div>
        <div class="kpi glass"><div class="n">${reqs.filter(r => r.status === 'accepted' || r.status === 'closed').length}</div><div class="l">Matches made</div></div>
      </div>
      <div class="panel glass">${ms.length ? ms.map(m => `<div class="mod-item" data-id="${esc(m.user_id)}">
          <div class="meta-row">${pill(m.status)}${(m.offers || []).map(o => `<span class="tag tag-quiet">${esc(o)}</span>`).join('')}</div>
          <h3 style="margin:8px 0 2px">${esc(m.display_name)}</h3>
          <div class="muted" style="font-size:.9rem">${[m.headline, m.institution, m.city].filter(Boolean).map(esc).join(' · ')}</div>
          ${m.areas && m.areas.length ? `<div style="font-size:.88rem;margin-top:4px">Areas: ${m.areas.map(esc).join(', ')}</div>` : ''}
          ${m.bio ? `<div class="mod-quote">${esc(m.bio)}</div>` : ''}
          <div class="muted" style="font-size:.86rem">Up to ${esc(m.capacity)} mentees · ${count(m.user_id, 'pending')} waiting · ${count(m.user_id, 'accepted')} active · offered ${fmtDate(m.created_at)}</div>
          <div class="mod-actions">
            ${m.status !== 'approved' ? '<button class="btn btn-primary small" data-do="approved">Approve and list</button>' : '<button class="btn btn-glass small" data-do="paused">Pause</button>'}
            <button class="btn btn-glass small" data-do="remove">Remove</button>
          </div></div>`).join('') : '<p class="muted" style="margin:0">No one has offered to mentor yet. Members can offer in My ROAR → Careers → Mentorship.</p>'}</div>`;
    view().querySelectorAll('.mod-item [data-do]').forEach(b => b.addEventListener('click', async () => {
      const id = b.closest('.mod-item').dataset.id;
      try {
        if (b.dataset.do === 'remove') { if (!confirm('Remove this mentor? Their open requests are removed too.')) return; await DB.remove('mentors', id, 'user_id'); }
        else await DB.update('mentors', id, { status: b.dataset.do }, 'user_id');
        toast('Updated'); mentors();
      } catch (e) { fail(e); }
    }));
  }

  // ---------------------------------------------------------------- Sessions, CME and certificates
  let openEvent = null;
  // One form for the event, its time and its private joining link
  const istDay = iso => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  function checkLink(platform, url) {
    let h; try { h = new URL(url); } catch (e) { throw new Error('Paste the whole joining link, starting with https://'); }
    if (h.protocol !== 'https:') throw new Error('The joining link must start with https://');
    if (platform === 'Zoom' && !/(^|\.)zoom\.(us|com)$/.test(h.hostname)) throw new Error('That is not a Zoom link. Zoom links look like https://us02web.zoom.us/j/…');
    if (platform === 'Google Meet' && h.hostname !== 'meet.google.com') throw new Error('That is not a Google Meet link. Meet links look like https://meet.google.com/abc-defg-hij');
    if (platform === 'YouTube Live' && !window.ROAR_RICH.ytId(url)) throw new Error('That is not a YouTube video link. Open the stream on YouTube, choose Share, and copy the link.');
  }
  function session(e, m) {
    C.openEditor({
      title: e ? 'Online session: ' + e.title : 'Schedule an online session', saveLabel: 'Save session', savedText: 'Session saved',
      values: { kind: 'Webinar', platform: 'Zoom', published: true, ...(e || {}), ...(m ? { join_url: m.join_url, passcode: m.passcode } : {}), ...(e ? { platform: e.platform || 'Zoom', starts_at: e.starts_at || e.starts_on + 'T19:00:00+05:30', ends_at: e.ends_at || e.starts_on + 'T20:00:00+05:30' } : {}) },
      fields: [
        { key: 'title', label: 'Title', required: true, full: true },
        { key: 'kind', label: 'Type', type: 'select', options: ['Webinar', 'Course', 'Contouring session', 'Workshop', 'Meeting', 'Conference'] },
        { key: 'cme_hours', label: 'CME hours (optional)', type: 'number' },
        { key: 'starts_at', label: 'Starts', type: 'datetime', required: true }, { key: 'ends_at', label: 'Ends', type: 'datetime', required: true },
        { key: 'platform', label: 'Where', type: 'select', options: ['Zoom', 'Google Meet', 'YouTube Live', 'Other'] },
        { key: 'passcode', label: 'Passcode (if there is one)' },
        { key: 'join_url', label: 'Joining link', type: 'url', required: true, full: true, hint: 'Private: only approved members get it, from 15 minutes before the start.' },
        { key: 'description', label: 'Description: topic, speaker, what to read before', type: 'textarea', rows: 5, links: true },
        { key: 'members_only', label: 'Hide from the public Events page (members see it in My ROAR)', type: 'checkbox' },
        { key: 'published', label: 'Published', type: 'checkbox' },
      ],
      onSave: async v => {
        const { join_url, passcode, ...ev } = v;
        checkLink(v.platform, join_url);
        if (Date.parse(v.ends_at) <= Date.parse(v.starts_at)) throw new Error('The session must end after it starts.');
        if (Date.parse(v.ends_at) - Date.parse(v.starts_at) > 864e5) throw new Error('A session can last up to 24 hours. Add each day separately.');
        ev.cme_hours = v.cme_hours && +v.cme_hours > 0 ? +v.cme_hours : null;
        Object.assign(ev, { starts_on: istDay(v.starts_at), ends_on: istDay(v.ends_at) === istDay(v.starts_at) ? null : istDay(v.ends_at), format: e && e.format !== 'Online' && e.city ? 'Hybrid' : 'Online', roar_event: true });
        let id = e && e.id;
        if (id) await DB.update('events', id, ev); else id = (await DB.insert('events', { ...ev, organiser: 'ROAR' })).id;
        const link = { join_url, passcode: passcode || null };
        if (m) await DB.update('event_meetings', id, link, 'event_id'); else await DB.insert('event_meetings', { event_id: id, ...link });
      },
      onDelete: m ? async () => { await DB.remove('event_meetings', e.id, 'event_id'); await DB.update('events', e.id, { platform: null, starts_at: null, ends_at: null }); } : null,
      deleteText: 'Remove the online link',
    });
  }
  async function cme() {
    setHeader('Programmes', 'Sessions & CME', [{ label: 'Schedule online session', primary: true, onClick: () => session() }]);
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const [events, checkins, att, meets, joins] = await Promise.all([DB.list('events', ['starts_on', false]), DB.list('event_checkins'), DB.list('attendance', ['created_at', false]), DB.list('event_meetings'), DB.list('event_joins', ['joined_at'])]);
    const mt = id => meets.find(m => m.event_id === id);
    const roar = events.filter(e => e.roar_event || checkins.some(c => c.event_id === e.id));
    const others = events.filter(e => !roar.includes(e));
    const ck = id => checkins.find(c => c.event_id === id);
    const row = e => {
      const c = ck(e.id), n = att.filter(a => a.event_id === e.id).length;
      return `<div class="mod-item" data-id="${esc(e.id)}">
        <div class="meta-row"><span class="tag">${esc(e.kind)}</span>${e.published ? pill('published') : pill('draft')}${e.cme_hours ? `<span class="tag tag-quiet">${esc(e.cme_hours)} CME h</span>` : ''}${c ? `<span class="tag tag-roar">Code ${esc(c.code)}</span>` : ''}${e.platform ? `<span class="tag">${esc(e.platform)}</span>` : ''}</div>
        <h3 style="margin:8px 0 2px">${esc(e.title)}</h3><div class="muted" style="font-size:.9rem">${fmtDate(e.starts_on)}${window.ROAR_RICH.hours(e) ? ', ' + window.ROAR_RICH.hours(e) : ''} · ${joins.some(j => j.event_id === e.id) ? joins.filter(j => j.event_id === e.id).length + ' joined online · ' : ''}${n} checked in</div>
        <div class="mod-actions">
          <button class="btn btn-glass small" data-do="session">${mt(e.id) ? 'Edit online session' : 'Add Zoom or Meet link'}</button>
          <button class="btn btn-glass small" data-do="hours">CME hours</button>
          <button class="btn btn-${c ? 'glass' : 'primary'} small" data-do="code">${c ? 'Change code' : 'Set check-in code'}</button>
          ${c ? `<button class="btn btn-glass small" data-do="${c.closes_at && new Date(c.closes_at) < new Date() ? 'reopen' : 'close'}">${c.closes_at && new Date(c.closes_at) < new Date() ? 'Reopen check-in' : 'Close check-in'}</button>` : ''}
          <button class="btn btn-glass small" data-do="list">Attendance (${n})</button>
        </div>
        ${openEvent === e.id ? `<div class="att-list">${n ? att.filter(a => a.event_id === e.id).map(a => `<div class="att-row"><span>${esc(a.name_on_certificate)}</span><code>${esc(a.certificate_no)}</code><span class="muted">${a.method === 'founder' ? 'added by a founder' : 'checked in'} · ${fmtDate(a.created_at)}</span></div>`).join('') : '<p class="muted">No one has checked in yet.</p>'}
          ${joins.some(j => j.event_id === e.id) ? `<details><summary>Joined online (${joins.filter(j => j.event_id === e.id).length})</summary>${joins.filter(j => j.event_id === e.id).map(j => `<div class="att-row"><span>${esc(j.name || '')}</span><span class="muted">${new Date(j.joined_at).toLocaleTimeString('en-IN', { timeStyle: 'short', timeZone: 'Asia/Kolkata' })}</span></div>`).join('')}<p class="muted">Who opened the joining link, and when. It does not show how long they stayed.</p></details>` : ''}
          <div class="mod-actions"><button class="btn btn-glass small" data-do="mark">Record attendance by email</button>${n ? '<button class="btn btn-glass small" data-do="csv">Export CSV</button>' : ''}</div></div>` : ''}
      </div>`;
    };
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">Hold a teaching session online or in person, give it CME hours, and issue certificates.</p>
      <details class="panel glass aq-how"><summary>How to hold an online CME session</summary><ol>
        <li><b>Create the meeting</b> in Zoom or Google Meet and copy its joining link. In Zoom, turn on the waiting room.</li>
        <li><b>Schedule it here</b> with "Schedule online session". The date and time appear on the Events page. The link stays private: approved members get a Join button in My ROAR 15 minutes before the start.</li>
        <li><b>Show the check-in code</b> on the last slide. Members enter it in My ROAR → Learn → Sessions and CME and get a numbered certificate that anyone can check at /certificate.html. Then close check-in.</li>
        <li><b>Add the recording</b> under <a href="#/recordings">Recordings</a>: upload the video to YouTube as Unlisted and paste its link.</li>
      </ol><p class="note" style="margin:10px 0 0">For a large audience, stream to YouTube Live and choose it as the platform: the video then plays inside My ROAR.</p></details>
      <div class="panel glass"><h2>ROAR sessions</h2>${roar.length ? roar.map(row).join('') : '<p class="muted" style="margin:0">Mark an event as a ROAR event on the Events page to see it here.</p>'}</div>
      ${others.length ? `<details class="panel glass"><summary style="cursor:pointer;font-weight:600">Other events (${others.length})</summary>${others.map(row).join('')}</details>` : ''}`;
    view().querySelectorAll('.mod-item [data-do]').forEach(b => b.addEventListener('click', async () => {
      const id = b.closest('.mod-item').dataset.id, e = events.find(x => x.id === id), c = ck(id);
      try {
        switch (b.dataset.do) {
          case 'session': return session(e, mt(id));
          case 'hours': { const h = prompt('CME hours for this session (0 for none):', e.cme_hours || ''); if (h === null) return; await DB.update('events', id, { cme_hours: h === '' || +h === 0 ? null : +h }); break; }
          case 'code': {
            const v = prompt('Check-in code (4-20 letters, numbers or dashes):', c ? c.code : code()); if (v === null) return;
            if (!/^[A-Za-z0-9-]{4,20}$/.test(v.trim())) return toast('Use 4-20 letters, numbers or dashes', true);
            if (c) await DB.update('event_checkins', id, { code: v.trim().toUpperCase(), closes_at: null }, 'event_id');
            else await DB.insert('event_checkins', { event_id: id, code: v.trim().toUpperCase() });
            break;
          }
          case 'close': await DB.update('event_checkins', id, { closes_at: new Date().toISOString() }, 'event_id'); break;
          case 'reopen': await DB.update('event_checkins', id, { closes_at: null }, 'event_id'); break;
          case 'list': openEvent = openEvent === id ? null : id; break;
          case 'mark': {
            const email = prompt("The member's email address (the one they sign in with):"); if (!email) return;
            const name = prompt('Name on the certificate:'); if (!name) return;
            if (LIVE) { const { error } = await C.sb.rpc('founder_mark_attendance', { p_event: id, p_email: email, p_name: name }); if (error) throw error; }
            else await DB.insert('attendance', { event_id: id, user_id: email.trim().toLowerCase(), name_on_certificate: name, method: 'founder', certificate_no: 'ROAR-' + new Date().getFullYear() + '-' + Math.random().toString(16).slice(2, 10).toUpperCase() });
            break;
          }
          case 'csv': return csv(`roar-attendance-${(e.title || 'session').replace(/\W+/g, '-').slice(0, 40)}.csv`, [['Name', 'Certificate', 'How', 'Date'], ...att.filter(a => a.event_id === id).map(a => [a.name_on_certificate, a.certificate_no, a.method, a.created_at])]);
        }
        toast('Saved'); cme();
      } catch (err) { fail(err); }
    }));
  }

  // ---------------------------------------------------------------- Research projects
  async function research() {
    setHeader('Programmes', 'Research projects', [{ label: 'New project', primary: true, onClick: () => edit() }]);
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const [ps, interest] = await Promise.all([DB.list('research_projects', ['created_at', false]), DB.list('research_interest', ['created_at', false])]);
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">Projects of the Research Collective. Published projects appear on the public Research page, where members can express interest.</p>
      <div class="panel glass">${ps.length ? ps.map(p => {
        const iv = interest.filter(i => i.project_id === p.id);
        return `<div class="mod-item" data-id="${esc(p.id)}">
          <div class="meta-row">${pill(p.status)}${p.published ? pill('published') : pill('draft')}${p.area ? `<span class="tag tag-quiet">${esc(p.area)}</span>` : ''}</div>
          <h3 style="margin:8px 0 2px">${esc(p.title)}</h3><div class="mod-quote">${esc(p.summary)}</div>
          <div class="muted" style="font-size:.86rem">${p.lead ? 'Lead: ' + esc(p.lead) + ' · ' : ''}${iv.length} interested</div>
          ${iv.length ? `<details style="margin-top:8px"><summary style="cursor:pointer">People interested</summary>${iv.map(i => `<div class="att-row"><span>${esc(i.name)}</span><span>${esc(i.institution || '')}</span><span class="muted">${esc(i.role || '')}${i.message ? ' · ' + esc(i.message) : ''}</span></div>`).join('')}</details>` : ''}
          <div class="mod-actions"><button class="btn btn-glass small" data-do="edit">Edit</button><button class="btn btn-glass small" data-do="pub">${p.published ? 'Unpublish' : 'Publish'}</button><button class="btn btn-glass small" data-do="del">Delete</button></div>
        </div>`;
      }).join('') : '<p class="muted" style="margin:0">No projects yet. Add the first one with "New project".</p>'}</div>`;
    view().querySelectorAll('.mod-item [data-do]').forEach(b => b.addEventListener('click', async () => {
      const id = b.closest('.mod-item').dataset.id, p = ps.find(x => x.id === id);
      try {
        if (b.dataset.do === 'edit') return edit(p);
        if (b.dataset.do === 'pub') await DB.update('research_projects', id, { published: !p.published });
        if (b.dataset.do === 'del') { if (!confirm('Delete this project and the list of people interested?')) return; await DB.remove('research_projects', id); }
        toast('Saved'); research();
      } catch (e) { fail(e); }
    }));
  }
  function edit(p) {
    C.openEditor({
      title: p ? 'Edit project' : 'New research project', values: p || { status: 'recruiting' },
      fields: [{ key: 'title', label: 'Title', required: true, full: true }, { key: 'summary', label: 'Summary', type: 'textarea', required: true, full: true },
        { key: 'area', label: 'Area (e.g. Head & Neck)' }, { key: 'lead', label: 'Project lead' },
        { key: 'status', label: 'Status', type: 'select', options: ['proposed', 'recruiting', 'ongoing', 'completed', 'published'] },
        { key: 'sites_wanted', label: 'Sites wanted', type: 'number' }, { key: 'link_url', label: 'Link to protocol (optional)', full: true },
        { key: 'published', label: 'Show on the public Research page', type: 'checkbox' }],
      onSave: async v => {
        const row = { title: v.title, summary: v.summary, area: v.area || null, lead: v.lead || null, status: v.status || 'recruiting', sites_wanted: v.sites_wanted ? +v.sites_wanted : null, link_url: v.link_url || null, published: !!v.published };
        if (row.link_url && !/^https?:\/\//i.test(row.link_url)) throw new Error('Links start with http:// or https://');
        if (p) await DB.update('research_projects', p.id, row); else await DB.insert('research_projects', row);
        research();
      },
    });
  }

  // ---------------------------------------------------------------- Email outbox
  async function outbox() {
    setHeader('Programmes', 'Email outbox');
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const [rows, tpl, sts] = await Promise.all([DB.list('email_outbox', ['created_at', false]).catch(() => []), templates(), DB.list('email_state').catch(() => [])]);
    const waiting = rows.filter(r => !r.sent_at && !r.error), st = sts[0] || (LIVE ? {} : { state: 'ready' });
    const KIND = { membership: 'Welcome email', test: 'Test', job_alert: 'Job alert', mentor_request: 'Mentorship', mentor_reply: 'Mentorship', renewal: 'Renewal reminder', observership: 'Observership', ama: 'Ask an expert', bulk: 'Email to members', digest: 'Quarterly digest', deadline: 'Conference deadline', session: 'Session reminder' };
    const STATE = {
      ready: ['ok', 'Email is on', 'Messages go out by themselves from noreply@roarin.org.'],
      no_password: ['bad', 'Email is not on yet: the mailbox password is missing', 'Messages wait here and go out once it is added.'],
      refused: ['bad', 'The mailbox refused the password', 'Check the password for noreply@roarin.org and save it again. Messages are waiting.'],
      unreachable: ['bad', 'The mail server could not be reached', 'ROAR tries again every ten minutes. Messages are waiting.'],
    }[st.state] || ['', 'Not checked yet', 'Use "Check now" to test the connection.'];
    view().innerHTML = `
      <section class="panel glass mail-state ${STATE[0]}"><h2>${STATE[1]}</h2><p>${STATE[2]}${st.checked_at ? ` <span class="muted">Last checked ${fmtDate(st.checked_at, true)}.</span>` : ''}</p>
        ${st.state === 'no_password' || st.state === 'refused' ? `<ol><li>Open <a href="https://supabase.com/dashboard/project/yngnekccjfhgtpbaifdl/functions/secrets" target="_blank" rel="noopener">Supabase → Edge Functions → Secrets</a>.</li>
          <li>Name: <code>SMTP_PASS</code>. Value: the password of the noreply@roarin.org mailbox. Save.</li><li>Come back here and choose "Check now".</li></ol>` : ''}
        <div class="mod-actions"><button class="btn btn-glass small" id="ml-check">Check now</button><button class="btn btn-glass small" id="ml-test">Send a test email</button></div></section>
      <section class="panel glass"><h2>Automatic emails</h2><p class="muted" style="margin-top:-4px">Sent the moment an application is approved, once per person.</p>
        ${tpl.map(t => `<div class="mod-item" data-key="${esc(t.key)}"><div class="meta-row">${t.enabled ? '<span class="pill approved">On</span>' : '<span class="pill">Off</span>'}<span class="tag tag-quiet">${t.key === 'welcome_mentor' ? 'Mentors' : 'Members and Founding Members'}</span></div>
          <h3 style="margin:8px 0 2px">${esc(t.subject)}</h3><details><summary>Read the email</summary><div class="aq-msg">${window.ROAR_RICH.html(t.body)}</div></details>
          <div class="mod-actions"><button class="btn btn-glass small" data-ml="edit">Edit wording</button><button class="btn btn-glass small" data-ml="toggle">${t.enabled ? 'Switch off' : 'Switch on'}</button></div></div>`).join('')}</section>
      <div class="grid k4" style="margin-bottom:20px">
        <div class="kpi glass"><div class="n">${waiting.length}</div><div class="l">Waiting to send</div></div>
        <div class="kpi glass"><div class="n">${rows.filter(r => r.sent_at).length}</div><div class="l">Sent</div></div>
        <div class="kpi glass"><div class="n">${rows.filter(r => r.error).length}</div><div class="l">Failed</div></div>
        <div class="kpi glass"><div class="n">${rows.filter(r => r.sent_at && Date.now() - Date.parse(r.sent_at) < 864e5).length}</div><div class="l">Sent in the last 24 hours</div><div class="sub">the mailbox allows 500 a day</div></div>
      </div>
      <div class="panel glass">${rows.length ? rows.slice(0, 100).map(r => `<div class="att-row"><span>${r.sent_at ? '<span class="pill approved">sent</span>' : r.error ? '<span class="pill blocked">failed</span>' : '<span class="pill">waiting</span>'}</span><span><b>${esc(r.subject)}</b><br><span class="muted">${esc(KIND[r.kind] || r.kind)} · ${fmtDate(r.sent_at || r.created_at, true)}${r.error ? ' · ' + esc(r.error) : ''}</span></span><span class="muted">${esc(String(r.to_email).replace(/^(.).*(@.*)$/, '$1…$2'))}</span></div>`).join('') : '<p class="muted" style="margin:0">Nothing sent yet. Welcome emails, job alerts, mentorship messages, session reminders and the quarterly digest are listed here.</p>'}</div>`;
    const again = (n = 0) => setTimeout(() => { if (location.hash === '#/outbox') outbox().catch(fail); }, 4000 + n);
    $('#ml-check').addEventListener('click', async e => {
      e.target.disabled = true; e.target.textContent = 'Checking…';
      try { if (LIVE) { const { error } = await C.sb.rpc('email_check'); if (error) throw error; } again(2000); } catch (err) { fail(err); }
    });
    $('#ml-test').addEventListener('click', () => C.openEditor({
      title: 'Send a test email', saveLabel: 'Send test', savedText: 'Test email queued', values: { key: 'welcome' },
      fields: [{ key: 'to', label: 'Send to', type: 'email', required: true, full: true, hint: 'Use a Gmail address: open the message, choose "Show original", and check that SPF, DKIM and DMARC all say PASS.' },
        { key: 'key', label: 'Which email', type: 'select', options: [['welcome', 'Welcome: members'], ['welcome_mentor', 'Welcome: Mentors']] }],
      onSave: async v => {
        if (LIVE) { const { error } = await C.sb.rpc('send_test_email', { p_to: v.to, p_key: v.key }); if (error) throw error; }
        else await DB.insert('email_outbox', { to_email: v.to, kind: 'test', subject: tpl.find(t => t.key === v.key).subject, sent_at: new Date().toISOString() });
        again();
      },
    }));
    view().querySelectorAll('[data-ml]').forEach(b => b.addEventListener('click', async () => {
      const t = tpl.find(x => x.key === b.closest('[data-key]').dataset.key);
      if (b.dataset.ml === 'toggle') { try { await DB.update('email_templates', t.key, { enabled: !t.enabled }, 'key'); toast(t.enabled ? 'Switched off' : 'Switched on'); outbox(); } catch (err) { fail(err); } return; }
      C.openEditor({ title: 'Edit the welcome email', values: t, savedText: 'Email saved',
        info: '<p style="margin:0"><code>{name}</code> and <code>{member_no}</code> are filled in for each person.</p>',
        fields: [{ key: 'subject', label: 'Subject', required: true, full: true }, { key: 'body', label: 'Message', type: 'textarea', required: true, rows: 14, links: true }],
        onSave: v => DB.update('email_templates', t.key, v, 'key') });
    }));
  }
  // The wording lives in the database (email_templates); demo mode keeps its own copy
  async function templates() {
    if (LIVE) return (await DB.list('email_templates')).sort((a, b) => a.key.localeCompare(b.key));
    const s = C.Demo.s;
    if (!(s.email_templates || []).length) {
      s.email_templates = [
        { key: 'welcome', enabled: true, subject: 'Your ROAR membership is approved', body: 'Dear {name},\n\nYour application has been approved. Welcome to ROAR.\n\nYour member number is {member_no}.\n\n[Sign in to My ROAR](https://roarin.org/portal/)' },
        { key: 'welcome_mentor', enabled: true, subject: 'Your registration as a ROAR Mentor is approved', body: 'Dear {name},\n\nYour registration as a Mentor has been approved.\n\nYour member number is {member_no}.' }];
      C.Demo.save();
    }
    return s.email_templates;
  }

  C.register('mentors', () => mentors().catch(fail));
  C.register('cme', () => cme().catch(fail));
  C.register('research', () => research().catch(fail));
  // ---------------------------------------------------------------- ROAR Academy content (private "academy" bucket)
  async function academy() {
    setHeader('Programmes', 'ROAR Academy');
    let files = [];
    if (LIVE) {
      const top = await C.sb.storage.from('academy').list('', { limit: 100 });
      const sub = await Promise.all(['notes', 'preview', 'preview/notes'].map(d => C.sb.storage.from('academy').list(d, { limit: 300 }).then(r => (r.data || []).filter(f => f.id).map(f => ({ ...f, name: d + '/' + f.name })))));
      files = [...(top.data || []).filter(f => f.id), ...sub.flat()];
    }
    const total = files.reduce((n, f) => n + ((f.metadata && f.metadata.size) || 0), 0);
    const updated = files.reduce((m, f) => (f.updated_at > m ? f.updated_at : m), '');
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">The Academy's notes, quiz, dose constraints and guidelines come from the Beacon Oncology study library. Only approved members and founders can read it. To publish an update, run <code>tools/build_academy.py</code> on the computer that has the Beacon project, then upload the <code>academy-build</code> folder here.</p>
      <div class="grid k4" style="margin-bottom:20px">
        <div class="kpi glass"><div class="n">${files.length}</div><div class="l">Files online</div></div>
        <div class="kpi glass"><div class="n">${(total / 1e6).toFixed(1)} MB</div><div class="l">Content</div></div>
        <div class="kpi glass"><div class="n">${files.some(f => f.name === 'index.json') ? '✓' : '—'}</div><div class="l">Index</div></div>
        <div class="kpi glass"><div class="n">${updated ? fmtDate(updated) : '—'}</div><div class="l">Last upload</div></div>
      </div>
      <div class="panel glass">
        <h2>Upload a new version</h2>
        ${LIVE ? `<p>Choose the <b>academy-build</b> folder. Every file in it is uploaded, replacing the old version. Members see the new content the next time they open the Academy.</p>
          <input type="file" id="ac-up" webkitdirectory multiple accept=".json">
          <p class="muted" id="ac-up-msg" style="margin:10px 0 0"></p>` : '<p class="muted" style="margin:0">Demo mode reads the content from website/_academy-local on this computer, so there is nothing to upload.</p>'}
      </div>
      <div class="panel glass"><h2>What is included</h2><p style="margin:0">Teaching notes with their figures, self-test questions, cited dose constraints and site-wise guidelines. The figures are crops from textbooks and handouts: only approved members and founders can see them, and each shows its source. If a publisher asks for one to be removed, delete it from the <code>figures</code> folder in Supabase Storage. Not included: the AJCC staging tables, and any book, journal or atlas PDF.</p></div>`;
    const up = $('#ac-up');
    if (up) up.addEventListener('change', async () => {
      const msg = $('#ac-up-msg');
      const rel = f => (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name;
      const list = [...up.files].filter(f => /\.(json|jpg)$/i.test(f.name)).map(f => ({ f, path: rel(f) }));
      if (!list.some(x => x.path === 'index.json')) { msg.textContent = 'That folder has no index.json. Choose the academy-build folder itself.'; return; }
      // Figures rarely change: skip the ones already in the store (same name and size)
      msg.textContent = 'Checking which figures are already uploaded…';
      const have = new Map();
      for (let off = 0; ; off += 1000) {
        const { data, error } = await C.sb.storage.from('academy').list('figures', { limit: 1000, offset: off });
        if (error || !data || !data.length) break;
        data.forEach(o => have.set('figures/' + o.name, o.metadata && o.metadata.size));
        if (data.length < 1000) break;
      }
      const todo = list.filter(x => !(x.path.startsWith('figures/') && have.get(x.path) === x.f.size));
      let done = 0, failed = 0, i = 0;
      const one = async ({ f, path }) => {
        const type = /\.jpg$/i.test(path) ? 'image/jpeg' : 'application/json';
        const { error } = await C.sb.storage.from('academy').upload(path, f, { upsert: true, contentType: type, cacheControl: type === 'image/jpeg' ? '86400' : '300' });
        if (error) { failed++; console.warn(path, error); } else done++;
        msg.textContent = `Uploaded ${done + failed} of ${todo.length}${list.length > todo.length ? ` (${list.length - todo.length} figures already there)` : ''}`;
      };
      await Promise.all(Array.from({ length: 6 }, async () => { while (i < todo.length) await one(todo[i++]); }));
      try { if (window.caches) await caches.delete('roar-files-v2'); } catch (e) { }
      toast(failed ? `${done} uploaded, ${failed} failed` : `All ${done} files uploaded`, !!failed);
      academy().catch(fail);
    });
  }

  C.register('academy', () => academy().catch(fail));
  C.register('outbox', () => outbox().catch(fail));
})();
