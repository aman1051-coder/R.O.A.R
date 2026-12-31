// Founders' console: Teaching tools (#/tools, schema PART 40).
//   * Case library: locked cases (.roarcase) kept in ROAR's Google Drive, listed here after a check that no patient detail is left
//   * Who can open what: activities (dates, everyone or a group) and cases given to named members, stored here or sent as a file (PART 42)
//   * Faculty with access to every tool and case
//   * The tool files themselves (from the private roar-tools repository; never put them in the website's public files)
(() => {
  'use strict';
  const C = window.ROAR_COUNCIL;
  if (!C) return;
  const { DB, LIVE, esc, toast, fail, setHeader } = C;
  const $ = s => document.querySelector(s), view = () => $('#view');
  const TOOL = { contour: 'Contour', review: 'Review' }, FILES = ['Contour.html', 'Review.html', 'Case_Locker.html', 'Evaluate.html', 'Review_Scorer.html'];
  const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  const table = (heads, rows, none) => `<div class="table-wrap glass"><table class="data"><thead><tr>${heads.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('') || `<tr><td colspan="${heads.length}" class="empty">${none}</td></tr>`}</tbody></table></div>`;

  async function page() {
    setHeader('Programmes', 'Teaching tools', [{ label: 'Add a case', primary: true, onClick: () => addCase(all) }]);
    let all = [];
    view().innerHTML = '<div class="panel glass empty">Loading…</div>';
    const [cases, shares, faculty, members, groups, store] = await Promise.all([DB.list('tool_cases', ['title']), DB.list('tool_shares', ['closes_at', false]), DB.list('tool_faculty', ['name']),
      DB.list('members', ['full_name']), DB.list('exam_groups', ['exam_date']), LIVE ? C.sb.storage.from('teaching-tools').list('', { limit: 100 }) : { data: [] }]);
    all = cases;
    const people = members.filter(m => m.status === 'approved' && m.user_id), name = id => (people.find(m => m.user_id === id) || {}).full_name || 'A former member';
    const title = id => (cases.find(c => c.id === id) || {}).title, holds = s => [...s.case_ids.map(title), ...(s.files || []).map(t => `Files you send (${TOOL[t]})`)].filter(Boolean).map(esc).join(', '), group = id => { const g = groups.find(x => x.id === id); return g ? `${g.exam} · ${g.sitting}` : 'A group'; };
    const who = s => s.audience === 'members' ? 'All members' : s.audience === 'group' ? group(s.group_id) : s.user_ids.length > 3 ? `${s.user_ids.slice(0, 2).map(name).join(', ')} and ${s.user_ids.length - 2} more` : s.user_ids.map(name).join(', ');
    const now = Date.now(), state = s => Date.parse(s.closes_at) <= now ? 'closed' : Date.parse(s.opens_at) > now ? 'upcoming' : 'open';
    const have = new Map((store.data || []).filter(f => f.id).map(f => [f.name, f])), missing = FILES.filter(f => !have.has(f));
    view().innerHTML = `
      <p class="lead" style="margin-top:-6px">Members see a case, or open a case file you send them, only when you give them access or run an activity. The Founders' Council and faculty with access see every tool and case. For education only, not for clinical use.</p>
      ${missing.length && LIVE ? `<div class="panel glass"><b>${missing.length === FILES.length ? 'The tools are not uploaded yet.' : `Still to upload: ${missing.map(esc).join(', ')}.`}</b> <span class="muted">Use "Tool files" at the end of this page.</span></div>` : ''}
      <h2>Cases</h2>
      ${table(['Case', 'Opens in', 'Size', 'Checked by', ''], cases.map(c => `<tr><td class="strong">${esc(c.title)}</td><td>${TOOL[c.tool]}</td><td>${(c.size_bytes / 1048576).toFixed(1)} MB</td><td>${esc(c.checked_by)}</td><td><button class="btn btn-glass small" data-give="${esc(c.id)}">Give access</button> <button class="btn btn-glass small" data-drop="${esc(c.id)}">Remove</button></td></tr>`), 'No cases yet. Lock one in the Case Locker, put it in the Google Drive folder, then choose "Add a case".')}
      <h2 style="margin-top:28px">Activities and cases given to members</h2>
      ${table(['Cases', 'For', 'Opens', 'Closes', 'Status'], shares.map(s => `<tr class="clickable" data-share="${esc(s.id)}" tabindex="0"><td class="strong">${s.title ? esc(s.title) + '<br>' : ''}<span class="${s.title ? 'note' : ''}">${holds(s)}</span></td><td>${esc(who(s))}</td><td>${when(s.opens_at)}</td><td>${when(s.closes_at)}</td><td>${C.pill(state(s))}</td></tr>`), 'Nothing given yet.')}
      <p style="margin-top:12px"><button class="btn btn-glass" id="tl-share">Plan an activity or give access</button></p>
      <h2 style="margin-top:28px">Faculty with access</h2>
      ${table(['Name', 'Access until', ''], faculty.map(f => `<tr><td class="strong">${esc(f.name)}</td><td>${f.until ? C.fmtDate(f.until) : 'No end date'}</td><td><button class="btn btn-glass small" data-fac="${esc(f.user_id)}">Remove</button></td></tr>`), 'No faculty yet.')}
      <p style="margin-top:12px"><button class="btn btn-glass" id="tl-fac">Give a faculty member access</button></p>
      <div class="panel glass" style="margin-top:28px"><h2>Tool files</h2><p>${LIVE ? FILES.map(f => `${esc(f.replace('.html', '').replace('_', ' '))}: ${have.has(f) ? 'updated ' + when(have.get(f).updated_at || have.get(f).created_at) : '<b>not uploaded</b>'}`).join('<br>') : 'The demo does not hold the tool files.'}</p>
        <p class="note">Choose the five website copies together (${FILES.join(', ')}). Uploading again replaces them. They are kept private.</p>
        <label class="btn btn-primary" for="tl-up"${LIVE ? '' : ' hidden'}>Upload tool files</label><input type="file" id="tl-up" accept=".html" multiple class="sr-only"${LIVE ? '' : ' disabled'}><p class="note" id="tl-msg" role="status"></p></div>`;

    view().querySelectorAll('[data-give]').forEach(b => b.onclick = () => share(null, [b.dataset.give]));
    view().querySelectorAll('[data-drop]').forEach(b => b.onclick = async () => {
      const c = cases.find(x => x.id === b.dataset.drop); if (!confirm(`Remove "${c.title}"? Members who have it can no longer open it. The file stays in Google Drive until you delete it there.`)) return;
      try {
        await DB.remove('tool_cases', c.id); toast('Case removed'); C.route();
      } catch (e) { fail(e); }
    });
    view().querySelectorAll('[data-share]').forEach(r => { const s = shares.find(x => x.id === r.dataset.share), go = () => share(s); r.onclick = go; r.onkeydown = e => { if (e.key === 'Enter') go(); }; });
    view().querySelectorAll('[data-fac]').forEach(b => b.onclick = async () => { if (!confirm('Remove this person\'s access to the tools and cases?')) return; try { await DB.remove('tool_faculty', b.dataset.fac, 'user_id'); toast('Access removed'); C.route(); } catch (e) { fail(e); } });
    $('#tl-share').onclick = () => share(null, []);
    $('#tl-fac').onclick = () => C.openEditor({
      title: 'Give a faculty member access', saveLabel: 'Give access', savedText: 'Access given',
      info: 'They need to be an approved member who can sign in. They will see all five tools and every case in the library.',
      fields: [{ key: 'user_id', label: 'Member', type: 'select', required: true, full: true, options: [['', 'Choose a member'], ...people.filter(p => !faculty.some(f => f.user_id === p.user_id)).map(p => [p.user_id, p.full_name])] }, { key: 'until', label: 'Access until (leave empty for no end date)', type: 'date', full: true }],
      onSave: async v => { if (!v.user_id) throw new Error('Choose a member.'); await DB.insert('tool_faculty', { user_id: v.user_id, name: name(v.user_id), until: v.until }); },
    });
    $('#tl-up').onchange = async e => {
      const list = [...e.target.files], msg = $('#tl-msg'); e.target.value = '';
      const odd = list.filter(f => !FILES.includes(f.name)); if (odd.length) { msg.textContent = `"${odd[0].name}" is not one of the five website copies. The names must match exactly.`; return; }
      try {
        for (const [i, f] of list.entries()) {
          if (!(await f.text()).includes('/*WEBCOPY*/')) throw new Error(`"${f.name}" is the ordinary version of the tool. Use the website copy.`);
          msg.textContent = `Uploading ${i + 1} of ${list.length}…`;
          const { error } = await C.sb.storage.from('teaching-tools').upload(f.name, new Blob([f], { type: 'text/html' }), { upsert: true, contentType: 'text/html', cacheControl: '60' }); if (error) throw error;
        }
        toast('Tool files uploaded'); C.route();
      } catch (err) { msg.textContent = err.message; fail(err); }
    };

    function share(s, ids = s ? s.case_ids : []) {
      const day = 864e5, soon = new Date(now + 7 * day); soon.setHours(23, 59, 0, 0);
      const tick = (n, v, label, on, extra = '') => `<label style="display:flex;gap:8px;align-items:center;font-weight:400;margin:0;padding:5px 0"${extra}><input type="checkbox" name="${n}" value="${esc(v)}"${on ? ' checked' : ''} style="width:auto"> ${esc(label)}</label>`;
      const box = 'max-height:190px;overflow:auto;margin-bottom:12px';
      C.openEditor({
        title: s ? 'Change access' : ids.length ? 'Give access to a case' : 'Plan an activity', saveLabel: s ? 'Save' : 'Give access', savedText: 'Saved. Members see it under Learn, Teaching tools.',
        info: `${cases.length ? `<b>Stored cases</b><div style="${box}">${cases.map(c => tick('tl-case', c.id, `${c.title} (${TOOL[c.tool]})`, ids.includes(c.id))).join('')}</div>` : ''}
          <b>Case files you send them yourself</b><div style="margin-bottom:12px">${Object.keys(TOOL).map(t => tick('tl-file', t, `Can open a .roarcase file in ${TOOL[t]}`, s && (s.files || []).includes(t))).join('')}<span class="note">You send the file and its password. They open it on the website until the closing time.</span></div>
          <label for="tl-aud">Who is it for?</label><select id="tl-aud"><option value="people">Members I choose</option><option value="group"${groups.length ? '' : ' disabled'}>An exam group</option><option value="members">All members</option></select>
          <div id="tl-people" style="margin-top:10px"><input type="search" id="tl-find" placeholder="Find a member" aria-label="Find a member"><div style="${box};margin-top:8px">${people.map(p => tick('tl-who', p.user_id, `${p.full_name}${p.member_no ? ' · ' + p.member_no : ''}`, s && s.user_ids.includes(p.user_id), ` data-n="${esc((p.full_name + ' ' + (p.member_no || '')).toLowerCase())}"`)).join('') || 'No approved members yet.'}</div></div>
          <div id="tl-groups" style="margin-top:10px" hidden><label for="tl-group">Group</label><select id="tl-group">${groups.map(g => `<option value="${esc(g.id)}"${s && s.group_id === g.id ? ' selected' : ''}>${esc(group(g.id))}</option>`).join('')}</select></div>`,
        values: s || { opens_at: new Date(now).toISOString(), closes_at: soon.toISOString() },
        fields: [{ key: 'title', label: 'Name of the activity (optional)', full: true, hint: 'For example "Breast contouring workshop". Members see it beside the case.' }, { key: 'opens_at', label: 'Opens', type: 'datetime', required: true }, { key: 'closes_at', label: 'Closes', type: 'datetime', required: true }],
        onSave: async v => {
          const got = n => [...document.querySelectorAll(`[name="${n}"]:checked`)].map(x => x.value), audience = $('#tl-aud').value;
          const row = { ...v, case_ids: got('tl-case'), audience, group_id: audience === 'group' ? $('#tl-group').value : null, user_ids: audience === 'people' ? got('tl-who') : [] };
          const files = got('tl-file'); if (files.length || (s && s.files)) row.files = files;
          if (!row.case_ids.length && !files.length) throw new Error(cases.length ? 'Tick at least one case, or a tool for files you send.' : 'Tick Contour or Review.');
          if (audience === 'people' && !row.user_ids.length) throw new Error('Tick at least one member.');
          if (v.title && v.title.length < 3) throw new Error('The name of the activity is too short.');
          if (!(Date.parse(v.closes_at) > Date.parse(v.opens_at))) throw new Error('The closing time must be after the opening time.');
          if (s) await DB.update('tool_shares', s.id, row); else await DB.insert('tool_shares', row);
        },
        onDelete: s ? () => DB.remove('tool_shares', s.id) : null, deleteText: 'Take access away',
      });
      const aud = $('#tl-aud'), show = () => { $('#tl-people').hidden = aud.value !== 'people'; $('#tl-groups').hidden = aud.value !== 'group'; };
      aud.value = s ? s.audience : ids.length ? 'people' : 'members'; aud.onchange = show; show();
      $('#tl-find').oninput = e => document.querySelectorAll('#tl-people [data-n]').forEach(l => { l.style.display = l.dataset.n.includes(e.target.value.trim().toLowerCase()) ? 'flex' : 'none'; });
    }
  }

  async function addCase(cases) {
    let list = [];
    try {
      if (LIVE) { const { data, error } = await C.sb.functions.invoke('teaching-case', { body: { list: true } }); if (error) throw new Error((await error.context.json().catch(() => ({}))).error || 'Google Drive could not be reached. Try again.'); list = data.files; }
      else throw new Error('The demo is not linked to Google Drive.');
    } catch (e) { return fail(e); }
    const fresh = list.filter(f => !cases.some(c => c.drive_id === f.id && c.md5 === f.md5Checksum));
    if (!fresh.length) return toast('No new .roarcase file is in the Google Drive folder. Put one there first.', true);
    const ticks = ['I opened this case and looked through every image: no name, hospital number or date is written on it.', 'The title and the structure names hold no patient, doctor or hospital name.', 'The hospital allows this scan to be used for teaching.'];
    C.openEditor({
      title: 'Add a case', saveLabel: 'Check and add', savedText: 'Case added',
      info: 'The case is read from ROAR\'s Google Drive folder and checked here. Large cases take a minute. Cases locked with the older Case Locker still hold dates and other details, so they are refused: lock them again first.',
      fields: [{ key: 'file', label: 'File in the Google Drive folder', type: 'select', full: true, options: fresh.map(f => [f.id, `${f.name} (${(f.size / 1048576).toFixed(1)} MB)`]) }, { key: 'password', label: 'The password you locked it with', required: true, full: true, hint: 'Members never have to type it.' }, { key: 'title', label: 'Title members will see (empty: use the title in the case)', full: true },
        ...ticks.map((label, i) => ({ key: 'ok' + i, label, type: 'checkbox' }))],
      onSave: async v => {
        if (!ticks.every((x, i) => v['ok' + i])) throw new Error('Make each check and tick all three boxes first.');
        const f = fresh.find(x => x.id === v.file), size = Number(f.size), save = $('#editor-save'), was = save.textContent;
        try {
          save.textContent = 'Reading…';
          const c = await window.ROAR_CASE_FILE(await window.ROAR_CASE_FETCH(C.sb, { drive_id: f.id }, size, f.md5Checksum, n => { save.textContent = `Reading ${Math.round(n * 100)}%`; }), v.password || '');
          if (!c.cleaned) throw new Error('This case was locked with an older Case Locker, which left dates and other details in. Lock it again with the new one.');
          const title = (v.title || c.title).slice(0, 120); if (title.length < 3) throw new Error('Give the case a title.');
          const row = { title, tool: c.tool, md5: f.md5Checksum, password: v.password, size_bytes: size, checked_by: C.me.name }, old = cases.find(x => x.drive_id === f.id);
          if (old) await DB.update('tool_cases', old.id, row); else await DB.insert('tool_cases', { ...row, drive_id: f.id });
        } finally { save.textContent = was; }
      },
    });
  }
  C.register('tools', () => page().catch(e => { view().innerHTML = '<div class="panel glass empty">This page could not load. If the teaching tools are new, the database step in SETUP.md ("Teaching tools") may still be needed.</div>'; fail(e); }));
})();
