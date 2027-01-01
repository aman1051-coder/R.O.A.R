// "Today" on the members' home page (added 2027-01-01): what ROAR suggests from the member's own plan, and the member's own
// list for today or tomorrow. The list is private and kept in the database (day_tasks, schema PART 43), so it is the same on
// every device. Lines not finished move on to the next day by themselves.
//   const t = ROAR_TODAY.mount(box, ctx, { sug: [{ key, title, sub, href, go, done }], onCount(done, all) });  t.suggest(item)
(() => {
  'use strict';
  const F = window.ROAR_FLOW, esc = F.esc, TZ = 'Asia/Kolkata';
  const iso = (n = 0) => new Date(Date.now() + 5.5 * 36e5 + n * 864e5).toISOString().slice(0, 10);
  const PLUS = 'M12 5v14M5 12h14', TICK = 'M5 12.5l4.500 4.500L19 7.500', CLOCK = 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2';
  const KINDS = [['read', 'Reading from my exam plan'], ['quiz', 'Practice questions'], ['case', 'The case of the week'], ['reply', 'Mentorship requests to answer']];

  // "Journal club 4 pm" → ["Journal club", "16:00"]
  function parse(text) {
    let at = null;
    const t = text.replace(/(?:^|\s)(?:at\s+)?(?:(\d{1,2})(?:[:.]([0-5]\d))?\s*(am|pm)|([01]?\d|2[0-3]):([0-5]\d))(?=$|[\s,.])/i, (m, h, mi, ap, H, M) => {
      if (ap) { h = +h; if (h < 1 || h > 12) return m; h = h % 12 + (/pm/i.test(ap) ? 12 : 0); at = `${String(h).padStart(2, '0')}:${mi || '00'}`; } else at = `${H.padStart(2, '0')}:${M}`;
      return ' ';
    }).replace(/\s+([,.])/g, '$1').replace(/\s+/g, ' ').trim();
    return t ? [t.slice(0, 140), at] : [text.trim().slice(0, 140), null];
  }
  const clock = t => { const [h, m] = t.split(':'); return `${+h % 12 || 12}:${m} ${+h < 12 ? 'am' : 'pm'}`; };

  // ---------------------------------------------------------------- where the list is kept
  const live = (sb, uid) => {
    const ok = async q => { const { data, error } = await q; if (error) throw error; return data; };
    return {
      list: () => ok(sb.from('day_tasks').select('id, day, title, at, done_at, created_at').or(`day.gte.${iso()},done_at.is.null,done_at.gte.${iso()}T00:00:00+05:30`).order('created_at').limit(300)),
      add: r => ok(sb.from('day_tasks').insert(r).select('id, day, title, at, done_at, created_at').single()),
      set: (id, r) => ok(sb.from('day_tasks').update(r).eq('id', id).eq('user_id', uid)), del: id => ok(sb.from('day_tasks').delete().eq('id', id).eq('user_id', uid)),
    };
  };
  const demo = (ctx, uid) => {
    const all = () => ctx.Demo.s.day_tasks || (ctx.Demo.s.day_tasks = []), save = () => ctx.Demo.save();
    return {
      list: async () => all().filter(t => t.user === uid && (t.day >= iso() || !t.done_at || t.done_at >= new Date(iso() + 'T00:00:00+05:30').toISOString())).map(t => ({ ...t })),
      add: async r => { const t = { done_at: null, at: null, ...r, id: ctx.uid(), user: uid, created_at: new Date().toISOString() }; all().push(t); save(); return { ...t }; },
      set: async (id, r) => { Object.assign(all().find(t => t.id === id), r); save(); }, del: async id => { ctx.Demo.s.day_tasks = all().filter(t => t.id !== id); save(); },
    };
  };

  function mount(box, ctx, o) {
    const uid = ctx.LIVE ? ctx.sess.id : ctx.sess.email, D = ctx.LIVE ? live(ctx.sb, uid) : demo(ctx, uid), OFF = 'roar-today-off-' + uid;
    let own = [], sug = (o.sug || []).slice(), tab = 0, err = '', loaded = false, lastN = -1;
    const off = () => { try { return new Set(JSON.parse(localStorage.getItem(OFF) || 'null') || o.off || []); } catch (e) { return new Set(); } };
    const day = () => iso(tab);
    const mine = () => own.filter(t => tab ? t.day === day() : t.day <= iso()).sort((a, b) => (a.at || '99').localeCompare(b.at || '99') || a.created_at.localeCompare(b.created_at));
    const shown = () => tab ? [] : sug.filter(s => !off().has(s.key));
    const from = t => { if (tab || t.day === iso()) return ''; const d = new Date(t.day + 'T12:00:00Z'), n = Math.round((Date.parse(iso()) - Date.parse(t.day)) / 864e5); return n === 1 ? 'From yesterday' : `From ${d.toLocaleDateString('en-IN', n < 7 ? { weekday: 'long', timeZone: 'UTC' } : { day: 'numeric', month: 'short', timeZone: 'UTC' })}`; };

    box.classList.add('td');
    box.innerHTML = `<header class="td-h"><h2 id="td-h">${o.title || 'Today'}</h2><div class="fl-seg td-seg" data-key="td" role="group" aria-label="Day"><button type="button" class="on" data-tab="0">Today</button><button type="button" data-tab="1">Tomorrow</button></div></header>
      <p class="td-say" aria-live="polite"></p><ol class="td-list"></ol>
      <form class="td-add"><button type="submit" aria-label="Add to the list">${F.svg(PLUS, 22)}</button><label class="sr-only" for="td-new">Add to your list</label><input id="td-new" maxlength="160" placeholder="Add something, like “Journal club 4 pm”" autocomplete="off" enterkeyhint="done"></form>
      <p class="td-foot"><span>Only you see your list. Leave out patients' names.</span><button type="button" class="linklike" data-td="set">Change</button></p>`;
    const list = box.querySelector('.td-list'), say = box.querySelector('.td-say'), input = box.querySelector('#td-new');

    const draw = () => {
      const S = shown(), M = mine(), first = S.find(s => !s.done), n = S.filter(s => s.done).length + M.filter(t => t.done_at).length, all = S.length + M.length;
      const timed = M.filter(t => t.at), rest = M.filter(t => !t.at);
      const s1 = s => `<li class="td-i sug${s.done ? ' done' : ''}"><span class="td-t" role="img" aria-label="${s.done ? 'Done' : 'Not done yet'}" title="Ticks itself when you have done it">${F.svg(TICK, 18)}</span><a class="td-w" href="${esc(s.href)}"><b>${esc(s.title)}</b><small>${esc(s.sub || '')}</small></a>${s === first && s.go ? `<a class="btn btn-primary small" href="${esc(s.href)}">${esc(s.go)}</a>` : ''}</li>`;
      const m1 = t => { const sub = [t.at ? clock(t.at) : '', from(t)].filter(Boolean).join('. '); return `<li class="td-i${t.done_at ? ' done' : ''}" data-id="${esc(t.id)}"><button type="button" class="td-t" data-td="tick" aria-pressed="${!!t.done_at}" aria-label="${esc(t.title)}: done">${F.svg(TICK, 18)}</button><button type="button" class="td-w" data-td="edit" title="Change or remove"><b>${esc(t.title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</button></li>`; };
      list.innerHTML = timed.map(m1).join('') + S.map(s1).join('') + rest.map(m1).join('');
      say.textContent = err || (!loaded ? '' : tab ? (M.length ? `${M.length} planned for tomorrow` : 'Nothing planned for tomorrow yet') : !all ? 'Your list is empty. Add what you want to get done.' : n === all ? 'Everything is done. That is today finished.' : `${n} of ${all} done`);
      say.classList.toggle('n', loaded && !err && !tab && all > 0);
      say.classList.toggle('err', !!err);
      if (!tab && loaded && o.onCount) { o.onCount(n, all, lastN); lastN = n; }
    };
    const fail = e => { err = 'Your list could not be saved. ' + (/fetch|network/i.test(e.message || '') ? 'Check your connection and try again.' : e.message || ''); draw(); };
    const load = async () => { try { own = await D.list(); err = ''; } catch (e) { err = 'Your own list could not be loaded. Open the page again to retry.'; console.warn(e); } loaded = true; if (box.isConnected) draw(); };

    async function tick(t, b) {
      const was = t.done_at; t.done_at = was ? null : new Date().toISOString(); err = ''; draw();
      const el = list.querySelector(`[data-id="${CSS.escape(t.id)}"] .td-t`); if (el) { if (t.done_at) el.classList.add('pop'); el.focus({ preventScroll: true }); }
      try { await D.set(t.id, { done_at: t.done_at }); } catch (e) { t.done_at = was; fail(e); }
    }
    box.querySelector('.td-add').addEventListener('submit', async e => {
      e.preventDefault(); const v = input.value.trim(); if (!v) return input.focus();
      const [title, at] = parse(v), tmp = { id: 'new-' + Math.random(), day: day(), title, at, done_at: null, created_at: new Date().toISOString(), wait: true };
      input.value = ''; err = ''; own.push(tmp); draw();
      const li = list.querySelector(`[data-id="${CSS.escape(tmp.id)}"]`); if (li) { li.classList.add('in'); li.scrollIntoView({ block: 'nearest' }); }
      try { const r = await D.add({ day: tmp.day, title, at }); Object.assign(tmp, r, { wait: false }); draw(); } catch (x) { own = own.filter(t => t !== tmp); input.value = v; fail(x); }
    });
    box.addEventListener('click', e => {
      const seg = e.target.closest('[data-tab]');
      if (seg) { tab = +seg.dataset.tab; box.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b === seg)); input.placeholder = tab ? 'Plan tomorrow, like “Call the ward 9 am”' : 'Add something, like “Journal club 4 pm”'; return draw(); }
      const b = e.target.closest('[data-td]'); if (!b) return; if (b.dataset.td === 'set') return settings();
      const t = own.find(x => x.id === b.closest('li').dataset.id); if (!t || t.wait) return; if (b.dataset.td === 'tick') tick(t, b); else edit(t);
    });

    function dialog(title, html) {
      const d = document.createElement('dialog'); d.className = 'hub-dialog td-dlg'; d.setAttribute('aria-label', title);
      d.innerHTML = `<header><h2>${title}</h2><button type="button" class="td-x" aria-label="Close">${F.svg('M6 6l12 12M18 6L6 18', 20)}</button></header>${html}`;
      d.addEventListener('click', e => { if (e.target === d || e.target.closest('.td-x')) d.close(); }); d.addEventListener('close', () => setTimeout(() => d.remove(), 0));
      document.body.append(d); d.showModal(); return d;
    }
    function edit(t) {
      const d = dialog('Change this item', `<form class="pform"><div class="row one"><div><label for="te-t">What</label><input id="te-t" required maxlength="140" value="${esc(t.title)}"></div></div>
        <div class="row"><div><label for="te-d">Day</label><input id="te-d" type="date" required min="${t.day < iso() ? t.day : iso()}" max="${iso(365)}" value="${esc(t.day < iso() ? iso() : t.day)}"></div><div><label for="te-a">Time (optional)</label><input id="te-a" type="time" value="${esc((t.at || '').slice(0, 5))}"></div></div>
        <p class="msg" role="status"></p><div class="td-acts"><button type="submit" class="btn btn-primary">Save</button><button type="button" class="btn btn-glass" data-del>Remove</button></div></form>`), q = s => d.querySelector(s);
      const run = async (f, b) => { b.disabled = true; try { await f(); d.close(); draw(); } catch (e) { q('.msg').textContent = e.message || 'That did not work. Try again.'; q('.msg').className = 'msg err'; b.disabled = false; } };
      q('form').addEventListener('submit', e => { e.preventDefault(); const r = { title: q('#te-t').value.trim(), day: q('#te-d').value, at: q('#te-a').value || null }; if (!r.title) return q('#te-t').focus(); run(async () => { await D.set(t.id, r); Object.assign(t, r); }, e.submitter || q('[type=submit]')); });
      q('[data-del]').addEventListener('click', e => run(async () => { await D.del(t.id); own = own.filter(x => x !== t); }, e.currentTarget));
    }
    function settings() {
      const no = off(), sky = window.ROAR_SKY;
      const d = dialog('Your home page', `<div class="pform"><p class="td-l">Suggest in Today</p><div class="hub-checks stack">${KINDS.filter(k => k[0] !== 'reply').map(([k, l]) => `<label><input type="checkbox" data-k="${k}"${no.has(k) ? '' : ' checked'}> ${l}</label>`).join('')}</div>
        ${sky && o.sky ? `<p class="td-l" id="td-sky">Background</p><div class="td-skies" role="group" aria-labelledby="td-sky">${sky.CHOICES.map(([k, l]) => { const s = sky.SCENES[k], c = s ? [s] : Object.values(sky.SCENES); return `<button type="button" data-sky="${k}" aria-pressed="${o.sky().picked === k}"><i style="background:${s ? `linear-gradient(0deg,${s.hills[2]} 32%,transparent 32%),radial-gradient(circle at 66% 48%,${s.sun[1]} 11%,${s.sky[6]} 12% 26%,${s.sky[5]} 27% 40%,${s.sky[3]} 41% 62%,${s.sky[1]} 63%)` : `linear-gradient(90deg,${c.map((x, i) => `${x.sky[3]} ${i * 25}% ${i * 25 + 25}%`).join(',')})`}"></i><span>${l}</span></button>`; }).join('')}</div>` : ''}
        ${o.extra || ''}<div class="td-acts"><button type="button" class="btn btn-primary" data-ok>Done</button></div></div>`);
      d.addEventListener('change', e => { const k = e.target.dataset.k; if (!k) return; const s = off(); e.target.checked ? s.delete(k) : s.add(k); try { localStorage.setItem(OFF, JSON.stringify([...s])); } catch (x) { } draw(); });
      d.addEventListener('click', e => { const b = e.target.closest('[data-sky]'); if (b) { o.sky().scene(b.dataset.sky); d.querySelectorAll('[data-sky]').forEach(x => x.setAttribute('aria-pressed', x === b)); } if (e.target.closest('[data-ok]')) d.close(); });
      if (o.onSettings) o.onSettings(d);
    }
    draw(); load();
    return { suggest(s) { const i = sug.findIndex(x => x.key === s.key); if (i < 0) sug.push(s); else sug[i] = s; draw(); }, settings };
  }
  window.ROAR_TODAY = { mount, parse };
})();
