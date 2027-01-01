// Founders' console: the quarterly ROAR digest (schema PART 18).
//   #/digest   write the digest for the next send date, starting from suggested content
//              (news, events, openings and research from the last three months), then send it to members.
// The schedule (1 Jan, 1 Apr, 1 Jul, 1 Oct) lives in js/rules.js (DIGEST_MONTHS). From one month before each
// date the console's Overview, and the founders' My ROAR home, remind the Council to prepare it.
(() => {
  'use strict';
  const C = window.ROAR_COUNCIL;
  if (!C) return;
  const { DB, LIVE, R, esc, toast, fail, fmtDate, setHeader } = C;
  const $ = s => document.querySelector(s);
  const view = () => $('#view');
  const today = () => R.todayIST();
  const daysTo = d => Math.round((Date.parse(d) - Date.parse(today())) / 864e5);
  const STATUS = { draft: 'Draft', ready: 'Ready to send', queued: 'Sent' };

  async function state() {
    const rows = await DB.list('digests', ['send_on', false]);
    const next = R.nextDigest(today());
    return {
      rows, next,
      cur: rows.find(d => d.send_on === next) || null,
      overdue: rows.filter(d => d.send_on < today() && d.status !== 'queued'),
      remindFrom: R.digestReminderFrom(next),
    };
  }

  // Reminder lines, shown on the Overview and on this page
  function noticeHTML(st) {
    const out = st.overdue.map(d => `<div class="notice warn">The ${esc(R.digestLabel(d.send_on))} digest was due on ${fmtDate(d.send_on)} and has not been sent. <a href="#/digest">Open the digest →</a></div>`);
    if (today() >= st.remindFrom && !(st.cur && st.cur.status === 'queued')) {
      const n = daysTo(st.next);
      const where = !st.cur ? 'It has not been started.' : st.cur.status === 'ready' ? 'It is marked ready to send.' : 'A draft has been started.';
      out.push(`<div class="notice">The ${esc(R.digestLabel(st.next))} ROAR digest goes to members ${n ? `on ${fmtDate(st.next)}, in ${n} ${n === 1 ? 'day' : 'days'}` : 'today'}. ${where} <a href="#/digest">Prepare the digest →</a></div>`);
    }
    return out.join('');
  }
  async function notice(el) {
    if (!el) return;
    try { el.innerHTML = noticeHTML(await state()); } catch (e) { el.innerHTML = ''; }
  }

  // Suggested content: what happened in the three months before the send date, and what is coming up
  async function suggest(sendOn) {
    const from = R.addMonths(sendOn, -3), until = R.addMonths(sendOn, 3);
    const safe = p => p.catch(() => []);
    const [news, events, opps, research, members] = await Promise.all([
      safe(DB.list('announcements')), safe(DB.list('events')), safe(DB.list('opportunities')), safe(DB.list('research_projects')), safe(DB.list('members'))]);
    const inQuarter = v => !!v && String(v).slice(0, 10) >= from && String(v).slice(0, 10) < sendOn;
    const L = [];
    const block = (head, items) => { if (items.length) L.push(head, ...items, ''); };
    block('NEWS', news.filter(n => n.published && inQuarter(n.created_at)).map(n => '• ' + n.title));
    block('ROAR SESSIONS THIS QUARTER', events.filter(e => e.published && e.roar_event && inQuarter(e.starts_on)).sort((a, b) => a.starts_on.localeCompare(b.starts_on))
      .map(e => `• ${fmtDate(e.starts_on)}: ${e.title}`));
    block('COMING UP', events.filter(e => e.published && e.starts_on >= sendOn && e.starts_on < until).sort((a, b) => a.starts_on.localeCompare(b.starts_on))
      .map(e => `• ${fmtDate(e.starts_on)}: ${e.title}${e.city ? ', ' + e.city : ''}${e.format === 'Online' ? ' (online)' : ''}`));
    block('OPEN POSITIONS', opps.filter(o => o.published && inQuarter(o.created_at) && (!o.deadline || o.deadline >= sendOn))
      .map(o => `• ${o.kind}: ${o.title}${o.organisation ? ', ' + o.organisation : ''}${o.deadline ? ' (apply by ' + fmtDate(o.deadline) + ')' : ''}`));
    block('RESEARCH COLLECTIVE: PROJECTS LOOKING FOR CENTRES', research.filter(r => r.published && ['proposed', 'recruiting'].includes(r.status)).map(r => '• ' + r.title));
    const joined = members.filter(m => m.status === 'approved' && inQuarter(m.approved_at)).length;
    if (joined) block('MEMBERSHIP', [`• ${joined} new ${joined === 1 ? 'member' : 'members'} joined this quarter. Welcome.`]);
    block('IN MY ROAR', ['• ROAR Academy: study notes, practice questions and timed mock theory papers.', '• Mentorship, career help and the welfare desk.', '• Choose which emails you get in My ROAR → Settings.']);
    return L.join('\n').trim();
  }

  async function send(d) {
    if (LIVE) {
      const { data, error } = await C.sb.rpc('queue_digest', { p_id: d.id });
      if (error) throw error;
      return data;
    }
    // Demo: the same rules as public.queue_digest
    const s = C.Demo.s;
    const optedOut = new Set((s.alert_prefs || []).filter(p => p.email_digest === false).map(p => p.user_id));
    const to = (s.members || []).filter(m => m.status === 'approved' && !optedOut.has(m.email) && !/\.invalid$/.test(m.email || ''));
    s.email_outbox = s.email_outbox || [];
    to.forEach(m => s.email_outbox.push({ id: Math.random().toString(36).slice(2), to_email: m.email, kind: 'digest', subject: d.title,
      body: [d.intro, d.body].filter(Boolean).join('\n\n'), link: 'portal/#home', created_at: new Date().toISOString(), sent_at: null }));
    Object.assign(s.digests.find(x => x.id === d.id), { status: 'queued', queued_at: new Date().toISOString(), queued_by: C.me.email, recipients: to.length });
    C.Demo.save();
    return to.length;
  }

  async function page() {
    setHeader('Programmes', 'Quarterly digest');
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const st = await state();
    const d = st.overdue[st.overdue.length - 1] || st.cur;     // finish an overdue one first
    const sendOn = d ? d.send_on : st.next;
    const members = await DB.list('members').catch(() => []);
    const approved = members.filter(m => m.status === 'approved').length;
    const n = daysTo(sendOn);
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">Every three months, on 1 January, 1 April, 1 July and 1 October, approved members get a digest of ROAR's work by email. From one month before each date, this console and your My ROAR home remind the Council to prepare it. Members can turn the email off in My ROAR → Settings, and can read past digests in My ROAR.</p>
      ${noticeHTML(st)}
      <div class="grid k4 dg-kpis" style="margin:18px 0 20px">
        <div class="kpi glass"><div class="n">${esc(R.digestLabel(sendOn))}</div><div class="l">This digest</div><div class="sub">Due ${fmtDate(sendOn)}</div></div>
        <div class="kpi glass"><div class="n">${n >= 0 ? n : 0}</div><div class="l">${n >= 0 ? (n === 1 ? 'Day to go' : 'Days to go') : 'Overdue'}</div><div class="sub">Reminders from ${fmtDate(R.digestReminderFrom(sendOn))}</div></div>
        <div class="kpi glass"><div class="n">${esc(d ? STATUS[d.status] : 'Not started')}</div><div class="l">Status</div>${d && d.updated_by ? `<div class="sub">Last edited by ${esc(d.updated_by.split('@')[0])}</div>` : ''}</div>
        <div class="kpi glass"><div class="n">${approved}</div><div class="l">Approved members</div><div class="sub">Everyone who hasn't turned it off</div></div>
      </div>
      <div class="grid k2">
        ${d && d.status === 'queued' ? `<div class="panel glass"><h2>Sent</h2>
          <p>${esc(d.title)} was sent on ${fmtDate(d.queued_at)} to ${esc(d.recipients ?? 0)} ${d.recipients === 1 ? 'member' : 'members'}${d.queued_by ? ' by ' + esc(d.queued_by.split('@')[0]) : ''}. Members can read it in My ROAR.</p>
          <p style="margin:0">The next digest is due on <b>${fmtDate(R.nextDigest(R.addMonths(sendOn, 1)))}</b>. Reminders start on ${fmtDate(R.digestReminderFrom(R.nextDigest(R.addMonths(sendOn, 1))))}, and this page opens for writing it then.</p>
          <div class="dg-preview" style="margin-top:14px;white-space:pre-line">${esc([d.intro, d.body].filter(Boolean).join('\n\n'))}</div></div>` : `
        <form class="panel glass" id="dg-form">
          <h2>Write the digest</h2>
          <div class="fields">
            <div class="full"><label for="dg-title">Subject line</label><input id="dg-title" required maxlength="150" value="${esc(d ? d.title : 'ROAR digest · ' + R.digestLabel(sendOn))}"></div>
            <div class="full"><label for="dg-intro">Note from the Founders' Council</label><textarea id="dg-intro" rows="4" maxlength="4000" placeholder="Two or three sentences: what the Council worked on this quarter and what is next.">${esc(d ? d.intro || '' : '')}</textarea></div>
            <div class="full"><label for="dg-body">Contents</label><textarea id="dg-body" rows="16" maxlength="20000" placeholder="Use 'Fill in suggested content' to start from this quarter's news, events, openings and research.">${esc(d ? d.body || '' : '')}</textarea>
              ${C.linkTool('dg-body')}<div class="hint">Links become hyperlinks. Lines starting with • become bullet points in the email.</div></div>
          </div>
          <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:14px">
            <button class="btn btn-glass small" type="button" id="dg-suggest">Fill in suggested content</button>
            <button class="btn btn-primary small" type="submit">Save draft</button>
            ${d && d.status === 'draft' ? '<button class="btn btn-glass small" type="button" id="dg-ready">Mark ready to send</button>' : ''}
            ${d && d.status === 'ready' ? '<button class="btn btn-glass small" type="button" id="dg-unready">Back to draft</button><button class="btn btn-primary small" type="button" id="dg-send">Send to members</button>' : ''}
          </div>
          <p class="form-msg" id="dg-msg" role="status"></p>
        </form>`}
        <div>
          ${d && d.status === 'queued' ? '' : '<div class="panel glass"><h2>Preview</h2><div id="dg-preview" class="dg-preview"></div></div>'}
          <div class="panel glass"><h2>Past digests</h2>
            ${st.rows.length ? `<table class="data"><thead><tr><th>Date</th><th>Subject</th><th>Status</th><th>Sent to</th></tr></thead><tbody>${st.rows.map(r => `<tr><td>${fmtDate(r.send_on)}</td><td class="strong">${esc(r.title)}</td><td>${C.pill(STATUS[r.status])}</td><td>${r.status === 'queued' ? esc(r.recipients ?? 0) : ''}</td></tr>`).join('')}</tbody></table>` : '<p class="muted" style="margin:0">None yet. The first digest will appear here.</p>'}
          </div>
        </div>
      </div>`;

    if (!$('#dg-form')) return;
    const val = () => ({ title: $('#dg-title').value.trim(), intro: $('#dg-intro').value.trim() || null, body: $('#dg-body').value.trim() || null });
    const preview = () => {
      const v = val();
      const lines = window.ROAR_RICH.html([v.intro, v.body].filter(Boolean).join('\n\n')).split('\n')
        .map(l => /^[A-Z][A-Z :&\-]{3,}$/.test(l.trim()) ? `<h3>${l}</h3>` : l.startsWith('•') ? `<li>${l.slice(1).trim()}</li>` : l ? `<p>${l}</p>` : '').join('');
      $('#dg-preview').innerHTML = `<div class="dg-subject">${esc(v.title)}</div>${lines.replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`) || '<p class="muted">Nothing written yet.</p>'}`;
    };
    ['#dg-title', '#dg-intro', '#dg-body'].forEach(s => $(s).addEventListener('input', preview));
    preview();

    const save = async (status) => {
      const v = { ...val(), updated_by: C.me.email, updated_at: new Date().toISOString() };
      if (status) v.status = status;
      if (d) await DB.update('digests', d.id, v);
      else await DB.insert('digests', { ...v, send_on: sendOn, status: status || 'draft' });
    };
    const msg = (t, bad) => { const m = $('#dg-msg'); m.textContent = t; m.className = 'form-msg' + (bad ? ' err' : ' ok'); };
    $('#dg-form').addEventListener('submit', async e => {
      e.preventDefault();
      try { await save(); toast('Draft saved'); page().catch(fail); } catch (err) { msg(err.message, true); }
    });
    $('#dg-suggest').addEventListener('click', async () => {
      if ($('#dg-body').value.trim() && !confirm('Replace the contents with suggested content? Your note from the Council is kept.')) return;
      try { $('#dg-body').value = await suggest(sendOn); preview(); msg('Suggested content added. Edit it, then save the draft.'); } catch (err) { msg(err.message, true); }
    });
    const ready = $('#dg-ready');
    if (ready) ready.addEventListener('click', async () => {
      if (!val().body && !val().intro) { msg('Write something before marking it ready.', true); return; }
      try { await save('ready'); toast('Marked ready to send'); page().catch(fail); } catch (err) { msg(err.message, true); }
    });
    const unready = $('#dg-unready');
    if (unready) unready.addEventListener('click', async () => { try { await save('draft'); page().catch(fail); } catch (err) { msg(err.message, true); } });
    const sendBtn = $('#dg-send');
    if (sendBtn) sendBtn.addEventListener('click', async () => {
      const early = daysTo(sendOn) > 0 ? ` It is due on ${fmtDate(sendOn)}; sending now means members get it early.` : '';
      if (!confirm(`Send "${val().title}" to every approved member who hasn't turned the digest off?${early} Once sent, it can't be changed.`)) return;
      try {
        await save('ready');
        const count = await send({ ...d, ...val() });
        toast(`Queued for ${count} ${count === 1 ? 'member' : 'members'}`);
        page().catch(fail);
      } catch (err) { msg(err.message, true); }
    });
  }

  window.ROAR_DIGEST = { notice };
  C.register('digest', () => page().catch(fail));
})();
