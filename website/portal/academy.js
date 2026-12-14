// ROAR Academy (members only): the study library, practice quiz and clinical teaching tools
// brought over from the Beacon Oncology project (IDEAS/constraint-compass).
//   #academy                       home: subjects, continue reading, tools
//   #academy/s/<subject>           chapters and notes of a subject
//   #academy/n/<subject>/<slug>    a note: revision card, text, self-test, cautions, sources
//   #academy/search                search titles, summaries, key terms and questions
//   #academy/quiz                  practice questions (random, or the ones you missed)
//   #academy/eqd2                  BED / EQD2, iso-effective schedules and treatment-gap correction
//   #academy/constraints           OAR dose constraints, each with its source
//   #academy/guidelines[/<site>]   site-wise treatment guidelines
// Content lives in the private "academy" storage bucket (signed-in accounts only), built by tools/build_academy.py.
(() => {
  'use strict';
  let ctx, uid, idx = null;
  const cache = new Map();
  const esc = v => ctx.esc(v);
  const root = () => ctx.root;
  const $ = s => ctx.root.querySelector(s);
  const DISCLAIMER = 'A study aid written from the cited sources, not a treatment protocol. Check anything patient-specific against the primary sources and your unit\'s protocols.';

  // ---------------------------------------------------------------- content and progress
  async function get(path) {
    if (cache.has(path)) return cache.get(path);
    const p = (async () => {
      if (ctx.LIVE) {
        const { data, error } = await ctx.sb.storage.from('academy').download(path);
        if (error) throw new Error(/not found|object/i.test(error.message || '') ? 'The Academy content has not been uploaded yet. A founder can upload it in the Founders\' console → Academy.' : error.message);
        return JSON.parse(await data.text());
      }
      const r = await fetch('../_academy-local/' + path, { cache: 'no-store' });
      if (!r.ok) throw new Error('Demo mode: build the Academy first (tools/build_academy.py).');
      return r.json();
    })();
    cache.set(path, p);
    p.catch(() => cache.delete(path));
    return p;
  }
  const Progress = {
    s: null, q: null,
    async load() {
      if (this.s) return;
      if (ctx.LIVE) {
        const [a, b] = await Promise.all([ctx.sb.from('study_progress').select('note_key, status').eq('user_id', uid), ctx.sb.from('quiz_progress').select('*').eq('user_id', uid)]);
        this.s = Object.fromEntries((a.data || []).map(r => [r.note_key, r.status]));
        this.q = Object.fromEntries((b.data || []).map(r => [r.question_id, r]));
      } else {
        const d = JSON.parse(localStorage.getItem('roar-academy-progress') || '{}');
        this.s = d.s || {}; this.q = d.q || {};
      }
    },
    saveDemo() { try { localStorage.setItem('roar-academy-progress', JSON.stringify({ s: this.s, q: this.q })); } catch (e) { } },
    async mark(key, status) {
      if (status) this.s[key] = status; else delete this.s[key];
      if (ctx.LIVE) {
        if (status) await ctx.sb.from('study_progress').upsert({ user_id: uid, note_key: key, status, updated_at: new Date().toISOString() });
        else await ctx.sb.from('study_progress').delete().eq('user_id', uid).eq('note_key', key);
      } else this.saveDemo();
    },
    async answer(id, right) {
      const r = this.q[id] || { question_id: id, right_count: 0, wrong_count: 0 };
      r[right ? 'right_count' : 'wrong_count']++; r.last_result = right; this.q[id] = r;
      if (ctx.LIVE) await ctx.sb.from('quiz_progress').upsert({ user_id: uid, question_id: id, right_count: r.right_count, wrong_count: r.wrong_count, last_result: right, updated_at: new Date().toISOString() });
      else this.saveDemo();
    },
  };
  const lastRead = { get() { try { return JSON.parse(localStorage.getItem('roar-academy-last') || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('roar-academy-last', JSON.stringify(v)); } catch (e) { } } };

  // ---------------------------------------------------------------- a small Markdown renderer (headings, lists, tables, quotes, emphasis, links)
  function inline(t) {
    return esc(t)
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
      .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  }
  function md(src) {
    const lines = String(src || '').replace(/\r/g, '').split('\n');
    let html = '', i = 0, toc = [];
    const slugify = s => s.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
    while (i < lines.length) {
      const l = lines[i];
      if (!l.trim()) { i++; continue; }
      let m;
      if ((m = l.match(/^(#{1,6})\s+(.*)$/))) {
        const lvl = Math.min(6, Math.max(3, m[1].length + 1)), text = inline(m[2]), id = slugify(m[2]);
        if (m[1].length === 2) toc.push({ id, text: m[2] });
        html += `<h${lvl} id="ac-${id}">${text}</h${lvl}>`; i++; continue;
      }
      if (/^\s*\|.*\|\s*$/.test(l)) {
        const rows = [];
        while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) { rows.push(lines[i]); i++; }
        const cells = r => r.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
        const sep = rows[1] && /^\s*\|?\s*:?-{2,}/.test(rows[1]);
        const head = sep ? cells(rows[0]) : null, body = rows.slice(sep ? 2 : 0).map(cells);
        html += `<div class="ac-table"><table>${head ? `<thead><tr>${head.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${body.map(r => `<tr>${r.map(c => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
        continue;
      }
      if (/^>\s?/.test(l)) {
        const q = [];
        while (i < lines.length && /^>\s?/.test(lines[i])) { q.push(lines[i].replace(/^>\s?/, '')); i++; }
        html += `<blockquote>${inline(q.join(' '))}</blockquote>`; continue;
      }
      if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
        const ordered = /^\s*\d+[.)]\s+/.test(l), items = [];
        while (i < lines.length && (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && items.length))) {
          if (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i])) items.push({ sub: /^\s{2,}/.test(lines[i]), t: lines[i].replace(/^\s*([-*+]|\d+[.)])\s+/, '') });
          else items[items.length - 1].t += ' ' + lines[i].trim();
          i++;
        }
        const tag = ordered ? 'ol' : 'ul';
        html += `<${tag}>` + items.map(it => `<li${it.sub ? ' class="sub"' : ''}>${inline(it.t)}</li>`).join('') + `</${tag}>`; continue;
      }
      const para = [];
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|\s*([-*+]|\d+[.)])\s+|\s*\|)/.test(lines[i])) { para.push(lines[i].trim()); i++; }
      html += `<p>${inline(para.join(' '))}</p>`;
    }
    return { html, toc };
  }

  // ---------------------------------------------------------------- helpers
  const allNotes = () => idx.subjects.flatMap(s => s.chapters.flatMap(c => c.notes.map(n => ({ ...n, subject: s.key, subjectTitle: s.title, chapter: c.key, chapterTitle: c.title, file: c.file }))));
  const findNote = key => allNotes().find(n => n.key === key);
  const pct = (a, b) => b ? Math.round(a / b * 100) : 0;
  const statusLabel = { read: 'Read', revise: 'Revise', known: 'Known' };
  const nav = active => `<nav class="ac-nav" aria-label="Academy">
      ${[['', 'Library'], ['search', 'Search'], ['quiz', 'Practice quiz'], ['eqd2', 'EQD2 & gaps'], ['constraints', 'Dose constraints'], ['guidelines', 'Guidelines']]
        .map(([k, l]) => `<a href="#academy${k ? '/' + k : ''}" class="${active === k ? 'on' : ''}"${active === k ? ' aria-current="page"' : ''}>${l}</a>`).join('')}
    </nav>`;
  const page = (active, crumbs, body) => {
    root().innerHTML = `<div class="ac">
      <div class="dash-head"><div><span class="eyebrow">ROAR Academy · members only</span>${crumbs}</div></div>
      ${nav(active)}${body}</div>`;
  };
  const loading = active => page(active, '<h1>Academy</h1>', '<div class="card empty-state">Loading…</div>');
  const problem = (active, e) => page(active, '<h1>Academy</h1>', `<div class="panel glass"><h2>The Academy isn't available yet</h2><p style="margin:0">${esc(e.message || e)}</p></div>`);

  // ---------------------------------------------------------------- entry
  async function view(c, route) {
    ctx = c;
    uid = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    const [what, a, b] = route;
    const active = ['search', 'quiz', 'eqd2', 'constraints', 'guidelines'].includes(what) ? what : '';
    if (what === 'eqd2') return eqd2();
    loading(active);
    try {
      idx = idx || await get('index.json');
      await Progress.load();
    } catch (e) { return problem(active, e); }
    if (what === 's' && a) return subject(a);
    if (what === 'n' && a && b) return note(`${a}/${b}`);
    if (what === 'search') return search();
    if (what === 'quiz') return quiz();
    if (what === 'constraints') return constraints();
    if (what === 'guidelines') return guidelines(a);
    return home();
  }

  // ---------------------------------------------------------------- home
  function home() {
    const notes = allNotes(), t = idx.totals;
    const done = notes.filter(n => Progress.s[n.key] === 'known' || Progress.s[n.key] === 'read').length;
    const revise = notes.filter(n => Progress.s[n.key] === 'revise');
    const last = lastRead.get(), lastNote = last && findNote(last.key);
    const asked = Object.values(Progress.q), right = asked.reduce((n, r) => n + r.right_count, 0), wrong = asked.reduce((n, r) => n + r.wrong_count, 0);
    page('', `<h1>Study library</h1>`, `
      <p class="lead ac-lead">${t.notes} in-depth teaching notes in radiobiology, radiophysics, clinical radiation oncology, chemotherapy and biostatistics, with ${t.questions.toLocaleString('en-IN')} self-test questions, ${t.constraints} cited dose constraints and site-wise guidelines.</p>
      <div class="hub-tiles">
        <div class="hub-tile glass static"><span class="hub-tile-l">Your progress</span><b>${done} / ${notes.length}</b><span class="hub-tile-s">notes read (${pct(done, notes.length)}%)</span></div>
        <a class="hub-tile glass" href="#academy/quiz"><span class="hub-tile-l">Practice</span><b>${right + wrong ? pct(right, right + wrong) + '%' : 'Start'}</b><span class="hub-tile-s">${right + wrong ? `${right + wrong} answers · ${right} right` : 'Random questions from any subject'}</span><span class="hub-tile-cta">Practice quiz →</span></a>
        <a class="hub-tile glass" href="#academy/search"><span class="hub-tile-l">To revise</span><b>${revise.length}</b><span class="hub-tile-s">notes you marked to revise</span><span class="hub-tile-cta">Search →</span></a>
        ${lastNote ? `<a class="hub-tile glass" href="#academy/n/${esc(lastNote.key)}"><span class="hub-tile-l">Continue</span><b class="ac-tile-title">${esc(lastNote.title)}</b><span class="hub-tile-s">${esc(lastNote.subjectTitle)}</span><span class="hub-tile-cta">Carry on reading →</span></a>`
          : `<a class="hub-tile glass" href="#academy/eqd2"><span class="hub-tile-l">Tools</span><b>EQD2</b><span class="hub-tile-s">BED, iso-effective schedules, gap correction</span><span class="hub-tile-cta">Open →</span></a>`}
      </div>
      <div class="ac-subjects">${idx.subjects.map(s => {
        const ns = s.chapters.flatMap(c => c.notes), d = ns.filter(n => Progress.s[n.key]).length, planned = s.chapters.reduce((k, c) => k + c.planned.length, 0);
        return `<a class="ac-subject glass" href="#academy/s/${esc(s.key)}">
          <span class="ac-subject-t">${esc(s.title)}</span><span class="ac-subject-b">${esc(s.blurb)}</span>
          <span class="ac-subject-m">${ns.length} notes · ${s.chapters.filter(c => c.notes.length).length} chapters${planned ? ` · ${planned} planned` : ''}</span>
          <span class="ac-bar" aria-label="${pct(d, ns.length)}% read"><i style="width:${pct(d, ns.length)}%"></i></span></a>`;
      }).join('')}</div>
      ${revise.length ? `<div class="panel glass"><h2>Marked to revise</h2>${revise.slice(0, 12).map(n => `<a class="ac-row" href="#academy/n/${esc(n.key)}"><b>${esc(n.title)}</b><span>${esc(n.subjectTitle)}</span></a>`).join('')}</div>` : ''}
      <p class="ac-disclaimer">${DISCLAIMER} Content from the Beacon Oncology study library, updated ${esc(idx.generated)}.</p>`);
  }

  // ---------------------------------------------------------------- subject
  function subject(key) {
    const s = idx.subjects.find(x => x.key === key);
    if (!s) return home();
    page('', `<p class="ac-crumb"><a href="#academy">Library</a></p><h1>${esc(s.title)}</h1>`, `
      <p class="lead ac-lead">${esc(s.blurb)}</p>
      ${s.chapters.filter(c => c.notes.length || c.planned.length).map((c, i) => `<section class="panel glass ac-chapter">
        <div class="ac-ch-head"><span class="ac-ch-n">${String(i + 1).padStart(2, '0')}</span><div><h2>${esc(c.title)}</h2>${c.blurb ? `<p>${esc(c.blurb)}</p>` : ''}</div></div>
        ${c.notes.map(n => `<a class="ac-note" href="#academy/n/${esc(n.key)}">
            <span class="ac-dot ${esc(Progress.s[n.key] || '')}" aria-hidden="true"></span>
            <span><b>${esc(n.title)}</b><span class="ac-sum">${esc(n.summary)}</span></span>
            <span class="ac-meta">${Progress.s[n.key] ? `<span class="pill ${esc(Progress.s[n.key])}">${statusLabel[Progress.s[n.key]]}</span>` : ''}${n.nq ? `<small>${n.nq} Q</small>` : ''}</span></a>`).join('')}
        ${c.planned.map(p => `<div class="ac-note planned"><span class="ac-dot" aria-hidden="true"></span><span><b>${esc(p.title)}</b><span class="ac-sum">Planned: being written</span></span></div>`).join('')}
      </section>`).join('')}`);
  }

  // ---------------------------------------------------------------- note
  async function note(key) {
    const meta = findNote(key);
    if (!meta) return home();
    loading('');
    let n;
    try { n = (await get(meta.file)).notes.find(x => x.key === key); } catch (e) { return problem('', e); }
    if (!n) return home();
    lastRead.set({ key });
    const { html, toc } = md(n.body);
    const st = Progress.s[key];
    const siblings = allNotes().filter(x => x.subject === meta.subject);
    const pos = siblings.findIndex(x => x.key === key), prev = siblings[pos - 1], next = siblings[pos + 1];
    page('', `<p class="ac-crumb"><a href="#academy">Library</a> › <a href="#academy/s/${esc(meta.subject)}">${esc(meta.subjectTitle)}</a> › ${esc(meta.chapterTitle)}</p><h1 class="ac-title">${esc(n.title)}</h1>`, `
      <div class="ac-reader">
        <article class="ac-article panel glass">
          <p class="ac-summary">${esc(n.summary)}</p>
          ${n.key_points.length ? `<div class="ac-card"><h2>Revision card</h2><ul>${n.key_points.map(k => `<li>${inline(k)}</li>`).join('')}</ul></div>` : ''}
          <div class="ac-body">${html}</div>
          ${n.questions.length ? `<section class="ac-selftest"><h2 id="ac-self-test">Self-test</h2>${n.questions.map((q, i) => `<details class="ac-q"><summary><span class="ac-qn">Q${i + 1}</span>${inline(q.q)}</summary><div class="ac-a">${md(q.a).html}</div></details>`).join('')}</section>` : ''}
          ${n.cautions.length ? `<section class="ac-cautions"><h2>Cautions</h2><ul>${n.cautions.map(c => `<li>${inline(c)}</li>`).join('')}</ul></section>` : ''}
          ${n.sources.length ? `<section class="ac-sources"><h2>Sources</h2><ul>${n.sources.map(s => `<li>${esc(s)}</li>`).join('')}</ul></section>` : ''}
          <p class="ac-disclaimer">${DISCLAIMER}</p>
          <div class="ac-prevnext">${prev ? `<a href="#academy/n/${esc(prev.key)}">← ${esc(prev.title)}</a>` : '<span></span>'}${next ? `<a href="#academy/n/${esc(next.key)}">${esc(next.title)} →</a>` : ''}</div>
        </article>
        <aside class="ac-side">
          <div class="panel glass"><h2>Your progress</h2>
            <div class="ac-status" role="group" aria-label="Mark this note">${['read', 'revise', 'known'].map(s => `<button type="button" data-st="${s}" class="${st === s ? 'on' : ''}" aria-pressed="${st === s}">${statusLabel[s]}</button>`).join('')}</div>
            ${n.questions.length ? `<a class="btn btn-glass small" href="#academy/quiz" data-quiz-note="${esc(key)}" style="margin-top:12px">Quiz me on this note</a>` : ''}
          </div>
          ${toc.length ? `<div class="panel glass ac-toc"><h2>On this page</h2>${toc.map(t => `<a href="#" data-jump="ac-${esc(t.id)}">${inline(t.text)}</a>`).join('')}${n.questions.length ? '<a href="#" data-jump="ac-self-test">Self-test</a>' : ''}</div>` : ''}
          ${n.related.length ? `<div class="panel glass"><h2>Related</h2>${n.related.map(r => { const x = findNote(r); return x ? `<a class="ac-row" href="#academy/n/${esc(x.key)}"><b>${esc(x.title)}</b><span>${esc(x.subjectTitle)}</span></a>` : ''; }).join('')}</div>` : ''}
        </aside>
      </div>`);
    root().querySelectorAll('[data-st]').forEach(b => b.addEventListener('click', async () => {
      const s = b.dataset.st === Progress.s[key] ? null : b.dataset.st;
      try { await Progress.mark(key, s); root().querySelectorAll('[data-st]').forEach(x => { const on = x.dataset.st === s; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); ctx.toast(s ? `Marked ${statusLabel[s].toLowerCase()}` : 'Mark removed'); }
      catch (e) { ctx.fail(e); }
    }));
    root().querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    const qn = root().querySelector('[data-quiz-note]');
    if (qn) qn.addEventListener('click', () => { quizState.only = key; });
    window.scrollTo({ top: 0 });
  }

  // ---------------------------------------------------------------- search
  let searchQ = '';
  function search() {
    page('search', '<h1>Search the library</h1>', `
      <form class="ac-search" role="search" id="ac-sform"><input type="search" id="ac-q" placeholder="e.g. oxygen enhancement ratio, Stupp, hazard ratio, cord tolerance" aria-label="Search the library" value="${esc(searchQ)}" autocomplete="off"></form>
      <div id="ac-results" aria-live="polite"></div>`);
    const input = $('#ac-q');
    let t;
    const run = async () => {
      searchQ = input.value.trim();
      const box = $('#ac-results');
      const terms = searchQ.toLowerCase().split(/\s+/).filter(w => w.length > 1);
      if (!terms.length) { box.innerHTML = '<p class="muted">Search note titles, summaries, key terms and self-test questions.</p>'; return; }
      const score = (text, w) => { const s = String(text || '').toLowerCase(); return terms.reduce((n, term) => n + (s.includes(term) ? w : 0), 0); };
      const notes = allNotes().map(n => ({ n, s: score(n.title, 6) + score(n.aliases.join(' '), 4) + score(n.summary, 2) }))
        .filter(x => terms.every(term => (x.n.title + ' ' + x.n.aliases.join(' ') + ' ' + x.n.summary).toLowerCase().includes(term)) || x.s >= 6 * terms.length)
        .sort((a, b) => b.s - a.s).slice(0, 30);
      let qs = [];
      try { const all = await get('quiz.json'); qs = all.filter(q => terms.every(term => (q.q + ' ' + q.a).toLowerCase().includes(term))).slice(0, 12); } catch (e) { }
      const hl = s => esc(s).replace(new RegExp('(' + terms.map(x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')', 'gi'), '<mark>$1</mark>');
      box.innerHTML = `${notes.length ? `<div class="panel glass"><h2>Notes (${notes.length})</h2>${notes.map(({ n }) => `<a class="ac-note" href="#academy/n/${esc(n.key)}"><span class="ac-dot ${esc(Progress.s[n.key] || '')}" aria-hidden="true"></span><span><b>${hl(n.title)}</b><span class="ac-sum">${hl(n.summary)}</span></span><span class="ac-meta"><small>${esc(n.subjectTitle)}</small></span></a>`).join('')}</div>` : ''}
        ${qs.length ? `<div class="panel glass"><h2>Self-test questions (${qs.length})</h2>${qs.map(q => `<details class="ac-q"><summary>${hl(q.q)}</summary><div class="ac-a">${md(q.a).html}<p><a href="#academy/n/${esc(q.note)}">From: ${esc(q.title)} →</a></p></div></details>`).join('')}</div>` : ''}
        ${!notes.length && !qs.length ? `<p class="muted">Nothing found for “${esc(searchQ)}”. Try a shorter or different term.</p>` : ''}`;
    };
    input.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 250); });
    $('#ac-sform').addEventListener('submit', e => { e.preventDefault(); run(); });
    input.focus(); run();
  }

  // ---------------------------------------------------------------- practice quiz
  const quizState = { subjects: [], mode: 'random', count: 10, only: null };
  async function quiz() {
    loading('quiz');
    let all;
    try { all = await get('quiz.json'); } catch (e) { return problem('quiz', e); }
    if (quizState.only) {
      const only = quizState.only; quizState.only = null;
      return runQuiz(all.filter(q => q.note === only).sort(() => Math.random() - .5), findNote(only) ? findNote(only).title : 'This note');
    }
    const missed = all.filter(q => Progress.q[q.id] && Progress.q[q.id].last_result === false);
    page('quiz', '<h1>Practice quiz</h1>', `
      <form class="panel glass pform ac-quizset" id="ac-qform">
        <p style="margin-top:0">Questions are the self-test questions from the notes. Answer in your head (or on paper), reveal the model answer, then mark yourself honestly.</p>
        <label>Subjects</label>
        <div class="hub-checks">${idx.subjects.map(s => `<label><input type="checkbox" name="qs" value="${esc(s.key)}"${!quizState.subjects.length || quizState.subjects.includes(s.key) ? ' checked' : ''}> ${esc(s.title)}</label>`).join('')}</div>
        <div class="row" style="margin-top:14px">
          <div><label for="ac-qmode">Questions</label><select id="ac-qmode"><option value="random">Random</option><option value="missed"${quizState.mode === 'missed' ? ' selected' : ''}${missed.length ? '' : ' disabled'}>The ones I missed (${missed.length})</option><option value="new">Ones I haven't tried</option></select></div>
          <div><label for="ac-qcount">How many</label><select id="ac-qcount">${[5, 10, 20, 30].map(n => `<option${quizState.count === n ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
        </div>
        <button class="btn btn-primary" type="submit">Start</button>
      </form>`);
    $('#ac-qform').addEventListener('submit', e => {
      e.preventDefault();
      quizState.subjects = [...root().querySelectorAll('[name="qs"]:checked')].map(x => x.value);
      quizState.mode = $('#ac-qmode').value; quizState.count = +$('#ac-qcount').value;
      let pool = all.filter(q => !quizState.subjects.length || quizState.subjects.includes(q.subject));
      if (quizState.mode === 'missed') pool = pool.filter(q => Progress.q[q.id] && Progress.q[q.id].last_result === false);
      if (quizState.mode === 'new') pool = pool.filter(q => !Progress.q[q.id]);
      if (!pool.length) return ctx.toast('No questions match that choice', true);
      runQuiz(pool.sort(() => Math.random() - .5).slice(0, quizState.count), null);
    });
  }
  function runQuiz(qs, label) {
    let i = 0, right = 0;
    const missed = [];
    const draw = () => {
      if (i >= qs.length) {
        page('quiz', '<h1>Practice quiz</h1>', `<div class="panel glass ac-done"><h2>${right} of ${qs.length} right</h2>
          <p>${right === qs.length ? 'Excellent. Every one.' : 'Revisit the notes for the ones you missed:'}</p>
          ${missed.map(q => `<a class="ac-row" href="#academy/n/${esc(q.note)}"><b>${esc(q.title)}</b><span>${esc(q.q.slice(0, 100))}${q.q.length > 100 ? '…' : ''}</span></a>`).join('')}
          <div class="hub-dacts" style="justify-content:flex-start;margin-top:16px"><a class="btn btn-primary small" href="#academy/quiz" id="ac-again">Another round</a><a class="btn btn-glass small" href="#academy">Library</a></div></div>`);
        const again = $('#ac-again'); if (again) again.addEventListener('click', e => { e.preventDefault(); quiz(); });
        return;
      }
      const q = qs[i];
      page('quiz', `<h1>Practice quiz</h1>`, `<div class="panel glass ac-quiz">
          <div class="ac-qtop"><span>${label ? esc(label) + ' · ' : ''}Question ${i + 1} of ${qs.length}</span><span>${right} right so far</span></div>
          <div class="ac-bar"><i style="width:${pct(i, qs.length)}%"></i></div>
          <p class="ac-qfrom">${esc(q.title)}</p>
          <div class="ac-qtext">${inline(q.q)}</div>
          <div id="ac-ans" hidden><h3>Model answer</h3><div class="ac-a">${md(q.a).html}</div><p class="muted" style="font-size:.86rem">From <a href="#academy/n/${esc(q.note)}" target="_blank">${esc(q.title)}</a></p></div>
          <div class="ac-qbtns" id="ac-reveal"><button class="btn btn-primary" type="button" id="ac-show">Show the answer</button><button class="btn btn-glass" type="button" id="ac-skip">Skip</button></div>
          <div class="ac-qbtns" id="ac-mark" hidden><button class="btn btn-primary" type="button" data-r="1">I got it</button><button class="btn btn-glass" type="button" data-r="0">I missed it</button></div>
        </div>`);
      $('#ac-show').addEventListener('click', () => { $('#ac-ans').hidden = false; $('#ac-reveal').hidden = true; $('#ac-mark').hidden = false; });
      $('#ac-skip').addEventListener('click', () => { i++; draw(); });
      root().querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', async () => {
        const ok = b.dataset.r === '1';
        if (ok) right++; else missed.push(q);
        try { await Progress.answer(q.id, ok); } catch (e) { console.warn(e); }
        i++; draw();
      }));
    };
    draw();
  }

  // ---------------------------------------------------------------- EQD2, BED and gap correction (ported from Beacon's bed-eqd2 tool)
  function eqd2() {
    const AB = [['10', 'Tumour / early-responding (α/β 10)'], ['3', 'Late-responding tissue (α/β 3)'], ['2', 'Spinal cord (α/β 2)'], ['1.5', 'Prostate (α/β 1.5)'], ['4', 'Breast carcinoma (α/β 4)']];
    const abSel = (id, v) => `<select id="${id}">${AB.map(([k, l]) => `<option value="${k}"${k === v ? ' selected' : ''}>${l}</option>`).join('')}<option value="custom">Custom…</option></select><input type="number" id="${id}-c" step="0.1" min="0.1" value="${v}" hidden aria-label="Custom α/β">`;
    page('eqd2', '<h1>EQD2, BED and treatment gaps</h1>', `
      <p class="lead ac-lead">Linear-quadratic model: BED = n·d·(1 + d/(α/β)); EQD2 = BED / (1 + 2/(α/β)). A teaching and checking aid, not a prescription.</p>
      <div class="dash">
        <div>
          <form class="panel glass pform" id="eq-f" novalidate>
            <h2>Compare schedules</h2>
            <div class="row"><div><label>α/β</label>${abSel('eq-ab', '10')}</div><div></div></div>
            <div class="eq-sched"><b>Schedule A</b><div class="row"><div><label for="eq-d1">Dose per fraction (Gy)</label><input id="eq-d1" type="number" step="0.01" min="0" value="2"></div><div><label for="eq-n1">Fractions</label><input id="eq-n1" type="number" step="1" min="0" value="35"></div></div></div>
            <div class="eq-sched"><b>Schedule B</b><div class="row"><div><label for="eq-d2">Dose per fraction (Gy)</label><input id="eq-d2" type="number" step="0.01" min="0" value="2.75"></div><div><label for="eq-n2">Fractions</label><input id="eq-n2" type="number" step="1" min="0" value="20"></div></div></div>
            <div class="ac-table"><table><thead><tr><th></th><th>Total</th><th>BED</th><th>EQD2</th></tr></thead><tbody id="eq-out"></tbody></table></div>
            <div class="eq-iso"><b>Iso-effective schedule</b><div class="row"><div><label for="eq-target">Match schedule A with fractions of (Gy)</label><input id="eq-target" type="number" step="0.01" min="0.1" value="3"></div><div><label>Fractions needed</label><output id="eq-iso" class="eq-big">—</output></div></div></div>
          </form>
        </div>
        <div>
          <form class="panel glass pform" id="gc-f" novalidate>
            <h2>Treatment-gap correction</h2>
            <div class="row"><div><label>Tumour α/β</label>${abSel('gc-ab', '10')}</div><div><label for="gc-d">Dose per fraction (Gy)</label><input id="gc-d" type="number" step="0.01" min="0" value="2"></div></div>
            <div class="row"><div><label for="gc-n">Planned fractions</label><input id="gc-n" type="number" min="1" step="1" value="35"></div><div><label for="gc-done">Given before the gap</label><input id="gc-done" type="number" min="0" step="1" value="20"></div></div>
            <div class="row"><div><label for="gc-gap">Gap (extra days the course runs)</label><input id="gc-gap" type="number" min="0" step="1" value="5"></div>
              <div><label for="gc-drop">Fractions dropped altogether</label><input id="gc-drop" type="number" min="0" step="1" value="0"></div></div>
            <div class="row"><div><label for="gc-tk">Kickoff time T<sub>k</sub> (days)</label><input id="gc-tk" type="number" min="0" step="1" value="28"></div>
              <div><label for="gc-g">γ (Gy EQD2 lost per day beyond T<sub>k</sub>)</label><input id="gc-g" type="number" min="0" step="0.05" value="0.6"></div></div>
            <p class="muted" id="gc-note" style="font-size:.84rem;margin:0 0 12px">Best established for head and neck squamous cell carcinoma and cervix (γ ≈ 0.6–0.9 Gy/day beyond T<sub>k</sub> ≈ 21–28 days). A discussion prompt, not a precise correction.</p>
            <div class="eq-result" id="gc-out" aria-live="polite"></div>
          </form>
        </div>
      </div>
      <p class="ac-disclaimer">The gap correction is ported from the Beacon Oncology tool. It assumes daily Monday-to-Friday treatment and the standard Withers-style repopulation estimate; always discuss real gaps with your consultant and physicist.</p>`);
    const ab = id => { const s = $('#' + id), c = $('#' + id + '-c'); c.hidden = s.value !== 'custom'; return s.value === 'custom' ? parseFloat(c.value) : parseFloat(s.value); };
    const f = (n, k = 2) => isFinite(n) ? (+n).toFixed(k) : '—';
    const bed = (d, n, a) => n * d * (1 + d / a), eq = (d, n, a) => bed(d, n, a) / (1 + 2 / a);
    const calc = () => {
      const a = ab('eq-ab'), d1 = +$('#eq-d1').value, n1 = +$('#eq-n1').value, d2 = +$('#eq-d2').value, n2 = +$('#eq-n2').value;
      const row = (l, d, n) => d > 0 && n > 0 && a > 0 ? `<tr><th>${l}</th><td>${f(d * n, 1)} Gy</td><td>${f(bed(d, n, a), 1)} Gy</td><td><b>${f(eq(d, n, a), 1)} Gy</b></td></tr>` : `<tr><th>${l}</th><td colspan="3" class="muted">Enter dose and fractions</td></tr>`;
      $('#eq-out').innerHTML = row('A', d1, n1) + row('B', d2, n2);
      const t = +$('#eq-target').value, targetEq = eq(d1, n1, a);
      $('#eq-iso').textContent = t > 0 && targetEq > 0 ? `${f(targetEq / (t * (1 + t / a) / (1 + 2 / a)), 1)} × ${f(t, 2)} Gy` : '—';
    };
    const ott = fx => fx > 0 ? Math.floor((fx - 1) / 5) * 7 + ((fx - 1) % 5) + 1 : null;
    let autoG = 0.6;
    const gap = () => {
      const a = ab('gc-ab'), d = +$('#gc-d').value, n = +$('#gc-n').value, done = +$('#gc-done').value || 0, days = +$('#gc-gap').value || 0, drop = +$('#gc-drop').value || 0, tk = +$('#gc-tk').value, g = +$('#gc-g').value;
      const out = $('#gc-out');
      if (!(d > 0 && n > 0 && a > 0 && tk >= 0 && g >= 0 && done >= 0 && done <= n && drop >= 0 && drop <= n - done)) { out.innerHTML = '<p class="muted">Enter the regimen above.</p>'; return; }
      const eqPer = d * (1 + d / a) / (1 + 2 / a);
      const missed = drop * eqPer;
      const planned = ott(n), beyondP = Math.max(0, planned - tk), beyondA = Math.max(0, planned + days - tk);
      const repop = g * Math.max(0, beyondA - beyondP), total = missed + repop;
      const left = n - done - drop;
      if (total <= 1e-9) { out.innerHTML = `<p class="eq-big">No correction needed</p><p class="muted">Nothing permanently dropped, and the course doesn't reach the repopulation kickoff time.</p>`; return; }
      const exact = total / eqPer, extra = Math.max(1, Math.ceil(exact - 1e-9));
      out.innerHTML = `<p class="eq-big">Add ${extra} extra fraction${extra === 1 ? '' : 's'} <span>(${f(extra * d)} Gy)</span></p>
        <p>Restores the ${f(total)} Gy EQD2 shortfall. Deliver as soon as possible: further delay adds more repopulation loss. ${left > 0 ? `This is on top of the ${left} regular fraction${left === 1 ? '' : 's'} still to give.` : 'All planned fractions are given: add these at the end.'}</p>
        <div class="eq-break">${missed > 0 ? `<div><span>${drop} fraction${drop === 1 ? '' : 's'} dropped entirely</span><b>${f(missed)} Gy EQD2</b></div>` : ''}
        ${repop > 0 ? `<div><span>Course extended ${days} d (${beyondA} d vs ${beyondP} d beyond T<sub>k</sub>)</span><b>≈${f(repop)} Gy EQD2</b></div>` : ''}
        <div class="t"><span>Total ≈ ${f(exact)} fractions of ${f(d)} Gy</span><b>${f(total)} Gy EQD2</b></div></div>`;
    };
    $('#eq-f').addEventListener('input', calc);
    $('#gc-f').addEventListener('input', e => {
      if (e.target.id === 'gc-ab') {   // breast: no validated repopulation model for an ordinary gap, so γ defaults to 0
        const breast = $('#gc-ab').value === '4', g = $('#gc-g');
        $('#gc-note').textContent = breast ? 'Breast carcinoma has no well-validated accelerated-repopulation model for a gap of this length, so γ defaults to 0 and only dropped fractions are corrected. Raise it only on specific institutional guidance.' : 'Best established for head and neck squamous cell carcinoma and cervix (γ ≈ 0.6–0.9 Gy/day beyond Tk ≈ 21–28 days). A discussion prompt, not a precise correction.';
        if (+g.value === autoG) { g.value = breast ? 0 : 0.6; autoG = +g.value; }
      }
      if (e.target.id === 'gc-g') autoG = NaN;
      gap();
    });
    calc(); gap();
  }

  // ---------------------------------------------------------------- dose constraints
  let consFilter = { q: '', site: '', tech: '' };
  async function constraints() {
    let rows;
    try { rows = await get('constraints.json'); } catch (e) { return problem('constraints', e); }
    const sites = [...new Set(rows.map(r => r.site || r.file).filter(Boolean))].sort();
    const techs = [...new Set(rows.map(r => r.technique).filter(Boolean))].sort();
    page('constraints', '<h1>Dose constraints</h1>', `
      <p class="lead ac-lead">${rows.length} organ-at-risk limits from QUANTEC, TG-101, site-specific trials and guidelines, each with its source and whether it is a hard limit or a goal. Always use your own unit's protocol for treatment.</p>
      <div class="panel glass ac-filters">
        <input type="search" id="cs-q" placeholder="Organ, e.g. cord, parotid, rectum" aria-label="Organ" value="${esc(consFilter.q)}">
        <select id="cs-site" aria-label="Site"><option value="">All sites</option>${sites.map(s => `<option${consFilter.site === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
        <select id="cs-tech" aria-label="Technique"><option value="">All techniques</option>${techs.map(s => `<option${consFilter.tech === s ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select>
      </div>
      <div id="cs-list"></div>`);
    const draw = () => {
      const q = consFilter.q.toLowerCase();
      const inStruct = r => r.structure.toLowerCase().replace(/[_-]/g, ' ').includes(q);
      const word = new RegExp('\\b' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
      const byWord = r => word.test(((r.context || '') + ' ' + (r.note || '')).toLowerCase());
      // Organ-name matches first; a match elsewhere counts only as a whole word ("cord", not "according")
      const list = rows.filter(r => (!q || inStruct(r) || byWord(r)) && (!consFilter.site || (r.site || r.file) === consFilter.site) && (!consFilter.tech || r.technique === consFilter.tech))
        .sort((a, b) => (q ? (inStruct(b) ? 1 : 0) - (inStruct(a) ? 1 : 0) : 0) || a.structure.localeCompare(b.structure));
      $('#cs-list').innerHTML = list.length ? `<p class="muted" style="margin:0 0 10px">${list.length} constraint${list.length === 1 ? '' : 's'}</p><div class="cs-grid">${list.slice(0, 200).map(r => `<article class="cs-item">
          <div class="cs-top"><b>${esc(r.structure)}</b><span class="cs-val">${esc(r.metric)} ${/min/i.test(r.metric || '') ? '≥' : '≤'} ${esc(r.limit)}${r.unit === '%' ? '%' : ' ' + esc(r.unit || '')}</span></div>
          <div class="meta-row">${r.site ? `<span class="tag tag-quiet">${esc(r.site)}</span>` : ''}${r.technique ? `<span class="tag tag-quiet">${esc(r.technique)}</span>` : ''}${r.flexibility ? `<span class="tag${r.flexibility === 'hard' ? ' tag-roar' : ''}">${esc(r.flexibility === 'hard' ? 'Hard limit' : r.flexibility === 'soft' ? 'Goal' : r.flexibility)}</span>` : ''}</div>
          ${r.context ? `<p>${esc(r.context)}</p>` : ''}${r.note ? `<p class="muted">${esc(r.note)}</p>` : ''}
          <p class="cs-src">${esc(r.source || '')}</p></article>`).join('')}</div>${list.length > 200 ? '<p class="muted">Showing the first 200. Narrow the search to see more.</p>' : ''}`
        : '<p class="muted">No constraint matches.</p>';
    };
    $('#cs-q').addEventListener('input', e => { consFilter.q = e.target.value; draw(); });
    $('#cs-site').addEventListener('change', e => { consFilter.site = e.target.value; draw(); });
    $('#cs-tech').addEventListener('change', e => { consFilter.tech = e.target.value; draw(); });
    draw();
  }

  // ---------------------------------------------------------------- guidelines
  async function guidelines(site) {
    let gs;
    try { gs = await get('guidelines.json'); } catch (e) { return problem('guidelines', e); }
    const g = site && gs.find(x => x.site === site);
    if (!g) {
      page('guidelines', '<h1>Treatment guidelines</h1>', `
        <p class="lead ac-lead">Site-wise summaries of indications, dose and fractionation, volumes and evidence, written in our own words from the cited textbooks and guidelines.</p>
        <div class="ac-subjects">${gs.map(x => `<a class="ac-subject glass" href="#academy/guidelines/${esc(x.site)}"><span class="ac-subject-t">${esc(x.site_label)}</span><span class="ac-subject-b">${esc(String(x.intro).slice(0, 160))}${String(x.intro).length > 160 ? '…' : ''}</span><span class="ac-subject-m">${x.sections.length} sections</span></a>`).join('')}</div>`);
      return;
    }
    page('guidelines', `<p class="ac-crumb"><a href="#academy/guidelines">Guidelines</a></p><h1>${esc(g.site_label)}</h1>`, `
      <div class="ac-reader">
        <article class="ac-article panel glass">
          ${g.intro ? `<p class="ac-summary">${inline(g.intro)}</p>` : ''}
          ${g.sections.map(s => `<section class="ac-gsec" id="ac-g-${esc(s.id || '')}"><h2>${esc(s.title || '')}</h2>${s.body.map(b => md(b).html).join('')}${s.sources && s.sources.length ? `<p class="cs-src">Sources: ${s.sources.map(k => esc((g.sources[k] && g.sources[k].short) || k)).join('; ')}</p>` : ''}</section>`).join('')}
          ${Object.keys(g.sources || {}).length ? `<section class="ac-sources"><h2>Sources</h2><ul>${Object.values(g.sources).map(s => `<li>${esc(s.citation || s.short)}</li>`).join('')}</ul></section>` : ''}
          <p class="ac-disclaimer">${DISCLAIMER}</p>
        </article>
        <aside class="ac-side"><div class="panel glass ac-toc"><h2>Sections</h2>${g.sections.map(s => `<a href="#" data-jump="ac-g-${esc(s.id || '')}">${esc(s.title || '')}</a>`).join('')}</div></aside>
      </div>`);
    root().querySelectorAll('[data-jump]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = document.getElementById(a.dataset.jump); if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
  }

  window.ROAR_ACADEMY = { view };
})();
