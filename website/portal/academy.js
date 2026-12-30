// ROAR Academy (members only): the study library, practice quiz and clinical teaching tools
// brought over from the Beacon Oncology project (IDEAS/constraint-compass).
//   #academy                       home: subjects, continue reading, tools
//   #academy/s/<subject>           chapters and notes of a subject
//   #academy/n/<subject>/<slug>    a note: revision card, text, self-test, cautions, sources
//   #academy/search                search titles, summaries, key terms and questions
//   #academy/quiz[/due]            practice questions (random, missed, new, or due for review)
//   #academy/cards                 flashcards from the revision cards, on spaced repetition
//   #academy/mock                  a timed mock theory paper, marked against the model answers
//   #academy/plan                  exam date, daily goal and what to read next
//   #academy/members               what the full Academy adds (shown to accounts on the free preview)
//   #academy/eqd2                  BED / EQD2, iso-effective schedules and treatment-gap correction
//   #academy/constraints           OAR dose constraints, each with its source
//   #academy/guidelines[/<site>]   site-wise treatment guidelines
// Content lives in the private "academy" storage bucket, built by tools/build_academy.py. Approved members and
// founders read everything; other signed-in accounts read index.json and preview/ (the first note of each chapter).
(() => {
  'use strict';
  let ctx, uid, idx = null, idxAt = 0, full = null, fullFor = null;
  const cache = new Map();
  const esc = v => ctx.esc(v);
  const root = () => ctx.root;
  const $ = s => ctx.root.querySelector(s);
  const DISCLAIMER = 'A study aid written from the cited sources, not a treatment protocol. Check anything patient-specific against the primary sources and your unit\'s protocols.';

  // ---------------------------------------------------------------- content and progress
  async function get(path) {
    if (!full && path !== 'index.json') path = 'preview/' + path;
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
      if (status && !this.s[key] && status !== 'revise') Extra.bump('notes');
      if (status) this.s[key] = status; else delete this.s[key];
      if (ctx.LIVE) {
        if (status) await ctx.sb.from('study_progress').upsert({ user_id: uid, note_key: key, status, updated_at: new Date().toISOString() });
        else await ctx.sb.from('study_progress').delete().eq('user_id', uid).eq('note_key', key);
      } else this.saveDemo();
    },
    async answer(id, right) {
      const r = this.q[id] || { question_id: id, right_count: 0, wrong_count: 0 };
      r[right ? 'right_count' : 'wrong_count']++; r.last_result = right; r.updated_at = new Date().toISOString(); this.q[id] = r;
      Extra.bump('answers');
      if (ctx.LIVE) await ctx.sb.from('quiz_progress').upsert({ user_id: uid, question_id: id, right_count: r.right_count, wrong_count: r.wrong_count, last_result: right, updated_at: new Date().toISOString() });
      else this.saveDemo();
    },
  };
  // Study tools: daily activity (streaks), saved notes with a private memo, the exam plan, mock papers
  const today = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);   // date in India
  const dayAdd = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const Extra = {
    act: null, saved: null, prefs: null, mocks: null,
    async load() {
      if (this.act) return;
      if (ctx.LIVE) {
        const from = dayAdd(today(), -120);
        const [a, s, p, m] = await Promise.all([
          ctx.sb.from('academy_activity').select('day, answers, notes').eq('user_id', uid).gte('day', from),
          ctx.sb.from('academy_saved').select('note_key, memo, updated_at').eq('user_id', uid),
          ctx.sb.from('academy_prefs').select('*').eq('user_id', uid).maybeSingle(),
          ctx.sb.from('academy_mocks').select('*').eq('user_id', uid).order('taken_at', { ascending: false }).limit(20)]);
        this.act = Object.fromEntries((a.data || []).map(r => [r.day, r]));
        this.saved = Object.fromEntries((s.data || []).map(r => [r.note_key, r]));
        this.prefs = p.data || { daily_goal: 10 };
        this.mocks = m.data || [];
      } else {
        const d = JSON.parse(localStorage.getItem('roar-academy-extra') || '{}');
        this.act = d.act || {}; this.saved = d.saved || {}; this.prefs = d.prefs || { daily_goal: 10 }; this.mocks = d.mocks || [];
      }
    },
    saveDemo() { try { localStorage.setItem('roar-academy-extra', JSON.stringify({ act: this.act, saved: this.saved, prefs: this.prefs, mocks: this.mocks })); } catch (e) { } },
    bump(kind) {
      if (!this.act) return;
      const d = today(), r = this.act[d] || (this.act[d] = { day: d, answers: 0, notes: 0 });
      r[kind]++;
      if (ctx.LIVE) ctx.sb.from('academy_activity').upsert({ user_id: uid, day: d, answers: r.answers, notes: r.notes }).then(({ error }) => error && console.warn(error));
      else this.saveDemo();
    },
    streak() {
      let d = today(), n = 0;
      if (!this.active(d)) d = dayAdd(d, -1);          // today not started yet: count up to yesterday
      while (this.active(d)) { n++; d = dayAdd(d, -1); }
      return n;
    },
    active(d) { const r = this.act[d]; return !!r && (r.answers + r.notes) > 0; },
    async save(key, memo) {
      if (memo === null) delete this.saved[key]; else this.saved[key] = { note_key: key, memo, updated_at: new Date().toISOString() };
      if (ctx.LIVE) {
        const { error } = memo === null ? await ctx.sb.from('academy_saved').delete().eq('user_id', uid).eq('note_key', key)
          : await ctx.sb.from('academy_saved').upsert({ user_id: uid, note_key: key, memo: memo || null, updated_at: new Date().toISOString() });
        if (error) throw error;
      } else this.saveDemo();
    },
    async setPrefs(p) {
      Object.assign(this.prefs, p);
      if (ctx.LIVE) { const { error } = await ctx.sb.from('academy_prefs').upsert({ user_id: uid, exam_name: this.prefs.exam_name || null, exam_date: this.prefs.exam_date || null, daily_goal: this.prefs.daily_goal, updated_at: new Date().toISOString() }); if (error) throw error; }
      else this.saveDemo();
    },
    async addMock(m) {
      if (ctx.LIVE) { const { data, error } = await ctx.sb.from('academy_mocks').insert({ user_id: uid, ...m }).select().single(); if (error) throw error; this.mocks.unshift(data); }
      else { this.mocks.unshift({ id: String(Date.now()), taken_at: new Date().toISOString(), ...m }); this.saveDemo(); }
    },
  };
  // Spaced review: a missed question comes back the next day; one you got right comes back after 2, 4, 8 ... days (at most 60)
  const dueAt = r => Date.parse(r.updated_at || 0) + (r.last_result === false ? 1 : Math.min(60, 2 ** Math.max(1, r.right_count - r.wrong_count))) * 864e5;
  const isDue = r => !!r && Date.now() >= dueAt(r);

  const lastRead = { get() { try { return JSON.parse(localStorage.getItem('roar-academy-last') || 'null'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('roar-academy-last', JSON.stringify(v)); } catch (e) { } } };

  // ---------------------------------------------------------------- a small Markdown renderer (headings, lists, tables, quotes, emphasis, links)
  // Formulas between $$ and $$ (a small part of LaTeX) become MathML, which browsers draw themselves
  const TEX = { alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', mu: 'μ', pi: 'π', phi: 'ϕ', Delta: 'Δ' };
  const TEX_OP = { times: '×', cdot: '·', approx: '≈', propto: '∝', dots: '…', Longleftrightarrow: '⟺', leq: '≤', geq: '≥', pm: '±' };
  const TEX_SPACE = { ',': '.17em', ';': '.28em', ' ': '.28em', quad: '1em', qquad: '2em' };
  function formula(src) {
    const tk = src.match(/\\[a-zA-Z]+|\\.|\d+(?:\.\d+)?|[^\s]|\s+/g) || [];
    let p = 0;
    const skip = () => { while (p < tk.length && !tk[p].trim()) p++; };
    const row = a => (a.length === 1 ? a[0] : `<mrow>${a.join('')}</mrow>`);
    const op = (s, extra = '') => `<mo${extra}>${esc(s)}</mo>`;
    function words() {                                   // the plain words inside \text{…}
      skip(); let out = '';
      if (tk[p] === '{') { p++; while (p < tk.length && tk[p] !== '}') out += tk[p++]; p++; }
      return `<mtext>${esc(out).replace(/^ | $/g, '\u00a0')}</mtext>`;
    }
    const arg = () => { skip(); return tk[p] === '{' ? (p++, list(t => t === '}')) : atom(); };
    function list(end) {
      const out = [];
      for (;;) {
        skip();
        if (p >= tk.length) break;
        if (end && end(tk[p])) { p++; break; }
        let a = atom(), sub = null, sup = null;
        for (skip(); tk[p] === '_' || tk[p] === '^'; skip()) { if (tk[p++] === '_') sub = arg(); else sup = arg(); }
        if (sub && sup) a = `<msubsup>${a}${sub}${sup}</msubsup>`; else if (sub) a = `<msub>${a}${sub}</msub>`; else if (sup) a = `<msup>${a}${sup}</msup>`;
        out.push(a);
      }
      return row(out);
    }
    function atom() {
      skip();
      const t = tk[p++];
      if (t === undefined) return '<mrow></mrow>';
      if (t === '{') return list(x => x === '}');
      if (/^\d/.test(t)) return `<mn>${t}</mn>`;
      if (/^[a-zA-Z]$/.test(t)) return `<mi>${t}</mi>`;
      if (t === '-') return op('−');
      if (t === "'") return op('′');
      if (t[0] !== '\\') return op(t, /[()[\]]/.test(t) ? ' stretchy="false"' : '');
      const c = t.slice(1);
      if (c === 'text') return words();
      if (c === 'frac') { const a = arg(), b = arg(); return `<mfrac>${a}${b}</mfrac>`; }
      if (c === 'sqrt') return `<msqrt>${arg()}</msqrt>`;
      if (c === 'left') { skip(); const open = tk[p++]; const inner = list(x => x === '\\right'); skip(); const close = tk[p++]; return `<mrow>${op(open)}${inner}${op(close)}</mrow>`; }
      if (TEX_SPACE[c]) return `<mspace width="${TEX_SPACE[c]}"></mspace>`;
      if (TEX[c]) return `<mi>${TEX[c]}</mi>`;
      if (TEX_OP[c]) return op(TEX_OP[c]);
      return /^[a-z]+$/i.test(c) ? `<mi>${c}</mi>` : op(c);  // \ln, \exp, \%
    }
    return `<div class="ac-math"><math display="block">${list(null)}</math></div>`;
  }
  function inline(t) {
    return esc(t)
      .replace(/\[\[([a-z0-9/-]+)\]\]/g, (m, k) => { const n = findNote(k); return n ? `<a href="#academy/n/${k}">${esc(n.title)}</a>` : k.split('/').pop().replace(/-/g, ' '); })
      .replace(/`([^`]+)`/g, '<code>$1</code>')
      .replace(/\*\*(?!\s)(.+?)\*\*(?!\*)/g, '<strong>$1</strong>')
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
      if ((m = l.match(/^\s*\$\$(.+)\$\$\s*$/))) { html += formula(m[1]); i++; continue; }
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
      if ((m = l.match(/^@@fig ([a-z0-9-]+)\|([^|]*)\|(.*)$/))) {
        html += `<figure class="ac-fig" data-fig="${esc(m[1])}"><button type="button" class="ac-fig-img" aria-label="Enlarge the figure"><span class="ac-fig-wait">Loading the figure…</span></button><figcaption>${inline(m[2])}${m[3] ? `<span class="ac-fig-src">Source: ${esc(m[3])}</span>` : ''}</figcaption></figure>`;
        i++; continue;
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
      while (i < lines.length && lines[i].trim() && !/^(#{1,6}\s|>|\s*\$\$|@@fig |\s*([-*+]|\d+[.)])\s+|\s*\|)/.test(lines[i])) { para.push(lines[i].trim()); i++; }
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
      ${[['', 'Library'], ['quiz', 'Practice'], ['cards', 'Flashcards'], ['mock', 'Mock paper'], ['plan', 'Exam plan'], ['search', 'Search'], ['eqd2', 'EQD2 & gaps'], ['constraints', 'Dose constraints'], ['guidelines', 'Guidelines']]
        .map(([k, l]) => `<a href="#academy${k ? '/' + k : ''}" class="${active === k ? 'on' : ''}"${active === k ? ' aria-current="page"' : ''}>${l}</a>`).join('')}
    </nav>`;
  const page = (active, crumbs, body) => {
    root().innerHTML = `<div class="ac">
      <div class="dash-head"><div><span class="eyebrow">ROAR Academy${full ? '' : ' · free preview'}</span>${crumbs}</div></div>
      ${full ? '' : `<div class="ac-preview-bar"><span>You're using the free preview: the first note of each chapter and its questions. Members get all ${idx ? idx.totals.notes : ''} notes, ${idx ? idx.totals.questions.toLocaleString('en-IN') : 'all'} questions, mock papers and the clinical tools.</span><a class="btn btn-primary small" href="#academy/members">See membership</a></div>`}
      ${nav(active)}${body}</div>`;
  };
  const loading = active => page(active, '<h1>Academy</h1>', '<div class="card empty-state">Loading…</div>');
  const problem = (active, e) => page(active, '<h1>Academy</h1>', `<div class="panel glass"><h2>The Academy isn't available yet</h2><p style="margin:0">${esc(e.message || e)}</p></div>`);

  // ---------------------------------------------------------------- flashcards: each note's revision card, on spaced repetition
  // Box 0 comes back tomorrow; each "Got it" moves the card up a box: 1, 3, 7, 14, 30 and 60 days.
  const BOX_DAYS = [1, 1, 3, 7, 14, 30, 60];
  const Cards = {
    r: null,
    async load() {
      if (this.r) return;
      if (ctx.LIVE) {
        const { data, error } = await ctx.sb.from('flashcard_reviews').select('note_key, box, due').eq('user_id', uid);
        if (error) throw error;
        this.r = Object.fromEntries((data || []).map(x => [x.note_key, x]));
      } else this.r = JSON.parse(localStorage.getItem('roar-cards-' + uid) || '{}');
    },
    async rate(key, how) {
      const old = this.r[key] || { box: 0 };
      const box = how === 'again' ? 0 : how === 'hard' ? old.box : Math.min(6, old.box + 1);
      const row = { note_key: key, box, due: dayAdd(today(), BOX_DAYS[box]) };
      this.r[key] = row;
      if (ctx.LIVE) { const { error } = await ctx.sb.from('flashcard_reviews').upsert({ user_id: uid, ...row, reviewed_at: new Date().toISOString() }); if (error) throw error; }
      else localStorage.setItem('roar-cards-' + uid, JSON.stringify(this.r));
    },
  };
  async function cards() {
    try { await Cards.load(); } catch (e) { return problem('cards', e); }
    const notes = allNotes().filter(n => full || n.p);
    const due = notes.filter(n => Cards.r[n.key] && Cards.r[n.key].due <= today());
    const started = notes.filter(n => Cards.r[n.key]).length;
    const unread = n => !Cards.r[n.key];
    const readNew = notes.filter(n => unread(n) && Progress.s[n.key]);
    page('cards', '<h1>Flashcards</h1>', `<p class="lead" style="margin-top:-8px">Each note's revision card as a flashcard. Recall the key points, turn the card, and say how it went. Cards you know come back less often (after 1, 3, 7, 14, 30 and then 60 days); cards you miss come back tomorrow.</p>
      <div class="hub-tiles" style="margin-bottom:18px">
        <div class="hub-tile glass"><span class="hub-tile-l">Due today</span><b>${due.length}</b><span class="hub-tile-s">cards to review</span></div>
        <div class="hub-tile glass"><span class="hub-tile-l">In your deck</span><b>${started}</b><span class="hub-tile-s">cards started</span></div>
        <div class="hub-tile glass"><span class="hub-tile-l">Ready to add</span><b>${readNew.length}</b><span class="hub-tile-s">notes you have read</span></div>
      </div>
      <form class="panel glass pform" id="fc-start"><h2>Start a round</h2>
        <div class="row"><div><label for="fc-from">New cards from</label><select id="fc-from"><option value="read">Notes I have read or marked</option><option value="all">Any note</option>${idx.subjects.map(s => `<option value="s:${esc(s.key)}">${esc(s.title)}</option>`).join('')}</select></div>
          <div><label for="fc-new">How many new cards</label><select id="fc-new">${[0, 5, 10, 20].map(n => `<option${n === 10 ? ' selected' : ''}>${n}</option>`).join('')}</select></div></div>
        <p class="hint">A round has every card due today, then the new cards. Keys: Space turns the card; 1 Again, 2 Hard, 3 Got it.</p>
        <button class="btn btn-primary">Start</button></form>`);
    $('#fc-start').addEventListener('submit', async e => {
      e.preventDefault();
      const from = $('#fc-from').value, nNew = +$('#fc-new').value;
      let pool = notes.filter(unread);
      if (from === 'read') pool = pool.filter(n => Progress.s[n.key]);
      else if (from.startsWith('s:')) pool = pool.filter(n => n.subject === from.slice(2));
      const deck = [...due.sort(() => Math.random() - .5), ...pool.slice(0, nNew)];
      if (!deck.length) return ctx.toast(from === 'read' ? 'No cards due and no read notes to add. Choose "Any note" or a subject.' : 'No cards to show.', true);
      round(deck);
    });
  }
  async function round(deck) {
    let i = 0, tally = { again: 0, hard: 0, good: 0 }, flipped = false, card = null;
    const keys = e => {
      if (!root().querySelector('.fc-card')) return document.removeEventListener('keydown', keys);
      if (e.target.closest('input, textarea, select')) return;
      if (e.key === ' ' && !flipped) { e.preventDefault(); flip(); }
      else if (flipped && ['1', '2', '3'].includes(e.key)) rate(['again', 'hard', 'good'][+e.key - 1]);
    };
    document.addEventListener('keydown', keys);
    const show = async () => {
      if (i >= deck.length) {
        document.removeEventListener('keydown', keys);
        return page('cards', '<h1>Flashcards</h1>', `<div class="panel glass ac-done"><h2>Round done: ${deck.length} ${deck.length === 1 ? 'card' : 'cards'}</h2>
          <p>Got it ${tally.good} · Hard ${tally.hard} · Again ${tally.again}</p><div class="hub-dacts" style="justify-content:flex-start;margin-top:16px"><a class="btn btn-primary small" href="#academy/cards" id="fc-back">Back to flashcards</a><a class="btn btn-glass small" href="#academy">Library</a></div></div>`), $('#fc-back').addEventListener('click', e => { e.preventDefault(); cards(); });
      }
      const n = deck[i]; flipped = false;
      try { card = (await get(n.file)).notes.find(x => x.key === n.key); } catch (e) { card = null; }
      const pts = card && card.key_points && card.key_points.length ? card.key_points : [card ? card.summary : 'This card could not be loaded.'];
      page('cards', '<h1>Flashcards</h1>', `<p class="muted" style="margin:-6px 0 12px">Card ${i + 1} of ${deck.length}${Cards.r[n.key] ? '' : ' · new'}</p>
        <div class="panel glass fc-card" aria-live="polite">
          <p class="ac-crumb" style="margin:0">${esc(n.subjectTitle)} › ${esc(n.chapterTitle)}</p>
          <h2 class="fc-front">${esc(n.title)}</h2>
          <p class="muted fc-prompt">What are the key points? Say them to yourself, then turn the card.</p>
          <div class="fc-back" hidden><ul>${pts.map(k => `<li>${inline(k)}</li>`).join('')}</ul><p class="x-small"><a href="#academy/n/${esc(n.key)}">Read the full note</a></p></div>
          <div class="fc-acts"><button class="btn btn-primary" type="button" id="fc-flip">Turn the card</button>
            <span class="fc-rate" hidden><button class="btn btn-glass" type="button" data-r="again">Again</button><button class="btn btn-glass" type="button" data-r="hard">Hard</button><button class="btn btn-primary" type="button" data-r="good">Got it</button></span></div>
        </div>`);
      $('#fc-flip').addEventListener('click', flip);
      root().querySelectorAll('[data-r]').forEach(b => b.addEventListener('click', () => rate(b.dataset.r)));
    };
    function flip() { flipped = true; $('.fc-back').hidden = false; $('.fc-prompt').hidden = true; $('#fc-flip').hidden = true; $('.fc-rate').hidden = false; root().querySelector('[data-r="good"]').focus(); }
    async function rate(how) {
      if (!flipped) return; flipped = false;
      try { await Cards.rate(deck[i].key, how); tally[how]++; i++; show(); } catch (e) { ctx.fail(e); flipped = true; }
    }
    show();
  }

  // ---------------------------------------------------------------- entry
  async function view(c, route) {
    ctx = c;
    uid = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    const [what, a, b] = route;
    const active = ['search', 'quiz', 'cards', 'mock', 'plan', 'eqd2', 'constraints', 'guidelines'].includes(what) ? what : '';
    if (fullFor !== uid) {
      full = null; fullFor = uid; idx = null; cache.clear(); Progress.s = null; Extra.act = null;
      try { const m = ctx.isFounder ? null : await ctx.me(); full = ctx.isFounder || !!(m && m.status === 'approved'); }
      catch (e) { full = false; }
    }
    if (what === 'eqd2') return eqd2();
    loading(active);
    try {
      // A tab left open looks for new notes when the library is opened again after 10 minutes
      if (idx && (!what || what === 's') && Date.now() - idxAt > 6e5) {
        cache.delete('index.json');
        const now = await get('index.json').catch(() => idx);
        if (JSON.stringify(now) !== JSON.stringify(idx)) { cache.clear(); idx = now; }
        idxAt = Date.now();
      }
      if (!idx) {
        try { if (window.caches) await caches.delete('roar-files-v1'); } catch (e) { }   // copies kept by the older version of the site
        idx = await get('index.json'); idxAt = Date.now();
      }
      await Promise.all([Progress.load(), Extra.load()]);
    } catch (e) { return problem(active, e); }
    if (what === 'members') return members();
    if (!full && ['constraints', 'guidelines', 'mock'].includes(what)) return members(what);
    if (what === 's' && a) return subject(a);
    if (what === 'n' && a && b) return note(`${a}/${b}`);
    if (what === 'search') return search();
    if (what === 'quiz') return quiz(a);
    if (what === 'cards') return cards();
    if (what === 'mock') return mock();
    if (what === 'plan') return plan();
    if (what === 'constraints') return constraints();
    if (what === 'guidelines') return guidelines(a);
    return home();
  }

  // ---------------------------------------------------------------- home
  function home() {
    const notes = allNotes(), t = idx.totals;
    const done = notes.filter(n => Progress.s[n.key] === 'known' || Progress.s[n.key] === 'read').length;
    const revise = notes.filter(n => Progress.s[n.key] === 'revise');
    const last = lastRead.get(), lastNote = last && findNote(last.key) && (full || findNote(last.key).p) ? findNote(last.key) : null;
    const asked = Object.values(Progress.q), right = asked.reduce((n, r) => n + r.right_count, 0), wrong = asked.reduce((n, r) => n + r.wrong_count, 0);
    const due = Object.values(Progress.q).filter(isDue).length;
    const goal = Extra.prefs.daily_goal || 10, todayN = (Extra.act[today()] || {}).answers || 0, streak = Extra.streak();
    const saved = Object.keys(Extra.saved).map(findNote).filter(Boolean);
    const exam = Extra.prefs.exam_date ? Math.ceil((Date.parse(Extra.prefs.exam_date) - Date.parse(today())) / 864e5) : null;
    page('', `<h1>Study library</h1>`, `
      <div class="ac-today panel glass">
        <div><span class="ac-k">Streak</span><b>${streak} ${streak === 1 ? 'day' : 'days'}</b><span class="ac-s">${Extra.active(today()) ? 'Studied today' : streak ? 'Study today to keep it going' : 'Answer a question to start one'}</span></div>
        <div><span class="ac-k">Today</span><b>${todayN} / ${goal}</b><span class="ac-bar" aria-label="${pct(todayN, goal)}% of today's goal"><i style="width:${Math.min(100, pct(todayN, goal))}%"></i></span><span class="ac-s">questions toward your daily goal</span></div>
        <div><span class="ac-k">Due for review</span><b>${due}</b>${due ? '<a class="btn btn-primary small" href="#academy/quiz/due">Review now</a>' : '<span class="ac-s">Questions come back on a schedule as you answer them</span>'}</div>
        <div><span class="ac-k">${exam !== null && exam >= 0 ? esc(Extra.prefs.exam_name || 'Exam') : 'Exam plan'}</span><b>${exam !== null && exam >= 0 ? `${exam} ${exam === 1 ? 'day' : 'days'}` : '—'}</b><a class="ac-s" href="#academy/plan">${exam !== null && exam >= 0 ? 'See your plan →' : 'Set your exam date →'}</a></div>
      </div>
      <p class="lead ac-lead">${t.notes} in-depth teaching notes in radiobiology, radiophysics, clinical radiation oncology, chemotherapy, cancer biology and biostatistics, with ${t.questions.toLocaleString('en-IN')} self-test questions, ${t.constraints} cited dose constraints and site-wise guidelines.</p>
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
      ${saved.length ? `<div class="panel glass"><h2>Saved notes</h2>${saved.slice(0, 12).map(n => `<a class="ac-row" href="#academy/n/${esc(n.key)}"><b>${esc(n.title)}</b><span>${Extra.saved[n.key].memo ? esc(Extra.saved[n.key].memo.slice(0, 120)) : esc(n.subjectTitle)}</span></a>`).join('')}</div>` : ''}
      ${heatmap()}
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
        ${c.notes.map(n => !full && !n.p ? `<a class="ac-note locked" href="#academy/members"><span class="ac-lock" aria-hidden="true">${LOCK}</span><span><b>${esc(n.title)}</b><span class="ac-sum">${esc(n.summary)}</span></span><span class="ac-meta"><small>Members</small></span></a>` : `<a class="ac-note" href="#academy/n/${esc(n.key)}">
            <span class="ac-dot ${esc(Progress.s[n.key] || '')}" aria-hidden="true"></span>
            <span><b>${esc(n.title)}</b><span class="ac-sum">${esc(n.summary)}</span></span>
            <span class="ac-meta">${Progress.s[n.key] ? `<span class="pill ${esc(Progress.s[n.key])}">${statusLabel[Progress.s[n.key]]}</span>` : ''}${n.nq ? `<small>${n.nq} Q</small>` : ''}</span></a>`).join('')}
        ${c.planned.map(p => `<div class="ac-note planned"><span class="ac-dot" aria-hidden="true"></span><span><b>${esc(p.title)}</b><span class="ac-sum">Planned: being written</span></span></div>`).join('')}
      </section>`).join('')}`);
  }

  // ---------------------------------------------------------------- note
  // Figures are textbook crops kept in the members-only store (figures/<name>.jpg), each shown with its source.
  const figUrls = new Map();
  async function showFigures(box) {
    const figs = [...(box ? box.querySelectorAll('.ac-fig[data-fig]') : [])];
    if (!figs.length) return;
    const names = [...new Set(figs.map(f => f.dataset.fig))].filter(n => !figUrls.has(n));
    if (names.length) {
      if (ctx.LIVE) {
        const { data } = await ctx.sb.storage.from('academy').createSignedUrls(names.map(n => `figures/${n}.jpg`), 3600);
        (data || []).forEach((d, i) => figUrls.set(names[i], d && !d.error && d.signedUrl ? d.signedUrl : null));
      } else names.forEach(n => figUrls.set(n, `../_academy-local/figures/${n}.jpg`));
    }
    figs.forEach(f => {
      const url = figUrls.get(f.dataset.fig), btn = f.querySelector('.ac-fig-img');
      if (!url) { btn.outerHTML = '<span class="ac-fig-none">This figure hasn\'t been uploaded yet.</span>'; return; }
      const img = new Image();
      img.alt = f.querySelector('figcaption').firstChild ? f.querySelector('figcaption').textContent.replace(/Source:.*$/, '').trim() : '';
      img.loading = 'lazy'; img.decoding = 'async';
      img.onerror = () => { btn.outerHTML = '<span class="ac-fig-none">This figure hasn\'t been uploaded yet.</span>'; };
      img.src = url;
      btn.replaceChildren(img);
      btn.addEventListener('click', () => {
        const d = document.createElement('dialog'); d.className = 'ac-lightbox';
        d.innerHTML = `<button type="button" class="ac-lb-close" aria-label="Close">✕</button><img src="${esc(url)}" alt="${esc(img.alt)}"><p>${f.querySelector('figcaption').innerHTML}</p>`;
        document.body.appendChild(d);
        d.addEventListener('close', () => d.remove());
        d.addEventListener('click', e => { if (e.target === d || e.target.closest('.ac-lb-close')) d.close(); });
        d.showModal();
      });
    });
  }

  async function note(key) {
    const meta = findNote(key);
    if (!meta) return home();
    if (!full && !meta.p) return members('note');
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
          <div class="panel glass"><h2>Your notes</h2>
            <button type="button" class="btn btn-glass small" id="ac-save" aria-pressed="${!!Extra.saved[key]}">${Extra.saved[key] ? 'Saved ✓' : 'Save this note'}</button>
            <label for="ac-memo" class="ac-memo-l">Private memo (only you see it)</label>
            <textarea id="ac-memo" rows="4" maxlength="4000" placeholder="Mnemonics, your unit's practice, exam tips…">${esc((Extra.saved[key] || {}).memo || '')}</textarea>
            <span class="ac-s" id="ac-memo-st"></span>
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
    const saveBtn = $('#ac-save'), memo = $('#ac-memo'), memoSt = $('#ac-memo-st');
    const drawSave = () => { const on = !!Extra.saved[key]; saveBtn.textContent = on ? 'Saved ✓' : 'Save this note'; saveBtn.setAttribute('aria-pressed', on); };
    saveBtn.addEventListener('click', async () => {
      try { await Extra.save(key, Extra.saved[key] ? null : memo.value.trim()); if (!Extra.saved[key]) memo.value = ''; drawSave(); ctx.toast(Extra.saved[key] ? 'Saved to your library' : 'Removed from saved notes'); }
      catch (e) { ctx.fail(e); }
    });
    let mt;
    memo.addEventListener('input', () => {
      clearTimeout(mt); memoSt.textContent = '';
      mt = setTimeout(async () => { try { await Extra.save(key, memo.value.trim()); drawSave(); memoSt.textContent = 'Saved'; } catch (e) { ctx.fail(e); } }, 700);
    });
    const qn = root().querySelector('[data-quiz-note]');
    if (qn) qn.addEventListener('click', () => { quizState.only = key; });
    showFigures(root().querySelector('.ac-body'));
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
  async function quiz(sub) {
    loading('quiz');
    let all;
    try { all = await get('quiz.json'); } catch (e) { return problem('quiz', e); }
    const dueQs = all.filter(q => isDue(Progress.q[q.id]));
    if (sub === 'due') {
      if (!dueQs.length) { ctx.toast('Nothing is due for review.'); location.hash = '#academy/quiz'; return; }
      return runQuiz(dueQs.sort(() => Math.random() - .5).slice(0, 30), 'Review');
    }
    if (quizState.only) {
      const only = quizState.only; quizState.only = null;
      return runQuiz(all.filter(q => q.note === only).sort(() => Math.random() - .5), findNote(only) ? findNote(only).title : 'This note');
    }
    const missed = all.filter(q => Progress.q[q.id] && Progress.q[q.id].last_result === false);
    page('quiz', '<h1>Practice quiz</h1>', `
      <form class="panel glass pform ac-quizset" id="ac-qform">
        ${dueQs.length ? `<p class="notice" style="margin-top:0"><b>${dueQs.length} ${dueQs.length === 1 ? 'question is' : 'questions are'} due for review.</b> <a href="#academy/quiz/due">Review them now →</a></p>` : ''}
        <p style="margin-top:0">Questions are the self-test questions from the notes. Answer in your head (or on paper), reveal the model answer, then mark yourself honestly.</p>
        <label>Subjects</label>
        <div class="hub-checks">${idx.subjects.map(s => `<label><input type="checkbox" name="qs" value="${esc(s.key)}"${!quizState.subjects.length || quizState.subjects.includes(s.key) ? ' checked' : ''}> ${esc(s.title)}</label>`).join('')}</div>
        <div class="row" style="margin-top:14px">
          <div><label for="ac-qmode">Questions</label><select id="ac-qmode"><option value="random">Random</option><option value="missed"${quizState.mode === 'missed' ? ' selected' : ''}${missed.length ? '' : ' disabled'}>The ones I missed (${missed.length})</option><option value="new">Ones I haven't tried</option><option value="due"${quizState.mode === 'due' ? ' selected' : ''}${dueQs.length ? '' : ' disabled'}>Due for review (${dueQs.length})</option></select></div>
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
      if (quizState.mode === 'due') pool = pool.filter(q => isDue(Progress.q[q.id]));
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
          <p>${right === qs.length ? 'All correct.' : 'The ones you missed come back for review tomorrow. The notes they come from:'}</p>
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

  // ---------------------------------------------------------------- activity calendar (last 16 weeks)
  const LOCK = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
  function heatmap() {
    const end = today(), dow = (new Date(end + 'T00:00:00Z').getUTCDay() + 6) % 7;   // Monday = 0
    const start = dayAdd(end, -(15 * 7 + dow));
    const cells = [];
    let total = 0, days = 0;
    for (let d = start; d <= end; d = dayAdd(d, 1)) {
      const r = Extra.act[d], n = r ? r.answers + r.notes * 3 : 0;
      if (n) { total += r.answers; days++; }
      const lvl = !n ? 0 : n < 5 ? 1 : n < 15 ? 2 : n < 30 ? 3 : 4;
      cells.push(`<i class="l${lvl}" title="${d}: ${r ? `${r.answers} answers, ${r.notes} notes` : 'no study'}"></i>`);
    }
    return `<div class="panel glass ac-heat"><div class="ac-heat-h"><h2>Your study, last 16 weeks</h2><span class="ac-s">${days} study ${days === 1 ? 'day' : 'days'} · ${total} answers</span></div>
      <div class="ac-heat-g" role="img" aria-label="Study activity calendar: ${days} study days in the last 16 weeks">${cells.join('')}</div></div>`;
  }

  // ---------------------------------------------------------------- what members get (free preview)
  function members(what) {
    const t = idx.totals;
    const why = { constraints: 'The dose-constraint finder is for members.', guidelines: 'The site-wise guidelines are for members.', mock: 'Mock theory papers are for members.', note: 'This note is for members.' }[what] || 'The full Academy is for members.';
    page(what === 'note' ? '' : (what || ''), `<h1>${why}</h1>`, `
      <div class="panel glass ac-members">
        <p class="lead" style="margin-top:0">Your free account opens the first note of every chapter and its questions, the EQD2 calculator, streaks, saved notes and the exam plan. ROAR members get the whole library:</p>
        <ul class="ac-get">
          <li><b>${t.notes} teaching notes</b> across ${idx.subjects.length} subjects, each with a revision card, self-test, cautions and sources</li>
          <li><b>${t.questions.toLocaleString('en-IN')} self-test questions</b> with model answers, and review that brings back the ones you missed</li>
          <li><b>Mock theory papers</b>: up to ten questions against the clock, marked against the model answers, with your scores kept</li>
          <li><b>${t.constraints} dose constraints</b> with their sources, and <b>treatment guidelines for ${t.guideline_sites} sites</b></li>
          <li>Contour Club, members' sessions with CME certificates, mentoring, careers help and the welfare desks</li>
        </ul>
        <div class="hub-dacts" style="justify-content:flex-start"><a class="btn btn-primary" href="#membership">Apply for membership</a><a class="btn btn-glass" href="#academy">Back to the preview</a></div>
        <p class="ac-s" style="margin:14px 0 0">Membership is open to radiation oncology residents and young radiation oncologists in India. The Founders' Council checks each application.</p>
      </div>`);
  }

  // ---------------------------------------------------------------- mock theory paper
  const mockState = { subjects: [], n: 10, minutes: 180 };
  async function mock() {
    loading('mock');
    let all;
    try { all = await get('quiz.json'); } catch (e) { return problem('mock', e); }
    const hist = Extra.mocks;
    page('mock', '<h1>Mock theory paper</h1>', `
      <form class="panel glass pform" id="ac-mform">
        <p style="margin-top:0">Set like an MD/DNB theory paper: long-answer questions against the clock. Write your answers here or on paper, then mark each one out of 10 against the model answer. Your answers stay on this device; only the marks are saved.</p>
        <label>Subjects</label>
        <div class="hub-checks">${idx.subjects.map(s => `<label><input type="checkbox" name="ms" value="${esc(s.key)}"${!mockState.subjects.length || mockState.subjects.includes(s.key) ? ' checked' : ''}> ${esc(s.title)}</label>`).join('')}</div>
        <div class="row" style="margin-top:14px">
          <div><label for="ac-mn">Questions</label><select id="ac-mn">${[5, 10].map(n => `<option${mockState.n === n ? ' selected' : ''}>${n}</option>`).join('')}</select></div>
          <div><label for="ac-mt">Time</label><select id="ac-mt">${[[30, '30 minutes'], [90, '1½ hours'], [180, '3 hours (full paper)']].map(([v, l]) => `<option value="${v}"${mockState.minutes === v ? ' selected' : ''}>${l}</option>`).join('')}</select></div>
        </div>
        <button class="btn btn-primary" type="submit">Start the paper</button>
      </form>
      ${hist.length ? `<div class="panel glass"><h2>Your papers</h2><div class="table-scroll"><table class="ac-mtable"><thead><tr><th>Date</th><th>Questions</th><th>Time</th><th>Mark</th></tr></thead><tbody>
        ${hist.map(m => `<tr><td>${esc(ctx.fmt(m.taken_at))}</td><td>${(m.questions || []).length}</td><td>${m.minutes} min</td><td><b>${pct(+m.score, m.max_score)}%</b> (${+m.score} / ${m.max_score})</td></tr>`).join('')}</tbody></table></div></div>` : ''}`);
    $('#ac-mform').addEventListener('submit', e => {
      e.preventDefault();
      mockState.subjects = [...root().querySelectorAll('[name="ms"]:checked')].map(x => x.value);
      mockState.n = +$('#ac-mn').value; mockState.minutes = +$('#ac-mt').value;
      // Long-answer questions only, at most one per note, across the chosen subjects
      const pool = all.filter(q => (!mockState.subjects.length || mockState.subjects.includes(q.subject)) && q.a.length > 250).sort(() => Math.random() - .5);
      const seen = new Set(), qs = [];
      for (const q of pool) { if (seen.has(q.note)) continue; seen.add(q.note); qs.push(q); if (qs.length === mockState.n) break; }
      if (qs.length < 3) return ctx.toast('Not enough long-answer questions in those subjects. Choose more subjects.', true);
      sitPaper(qs, mockState.minutes);
    });
  }
  function sitPaper(qs, minutes) {
    const ends = Date.now() + minutes * 60e3, started = Date.now();
    page('mock', '<h1>Mock theory paper</h1>', `<div class="ac-paper">
      <div class="ac-clock panel glass"><span>${qs.length} questions · 10 marks each</span><b id="ac-time"></b><button class="btn btn-primary small" type="button" id="ac-finish">Finish and mark</button></div>
      ${qs.map((q, i) => `<div class="panel glass ac-pq"><p class="ac-qfrom">Q${i + 1} · ${esc(q.title)}</p><div class="ac-qtext">${inline(q.q)}</div>
        <label class="sr-only" for="ac-pa${i}">Your answer to question ${i + 1}</label><textarea id="ac-pa${i}" rows="6" placeholder="Your answer (or write on paper)"></textarea></div>`).join('')}
    </div>`);
    let timer;
    const answers = () => qs.map((_, i) => { const el = $('#ac-pa' + i); return el ? el.value : ''; });
    const finish = () => { clearInterval(timer); markPaper(qs, answers(), Math.max(1, Math.round((Date.now() - started) / 60e3))); };
    const tick = () => {
      const el = $('#ac-time');
      if (!el) return clearInterval(timer);                 // the member left the paper
      const left = Math.max(0, ends - Date.now());
      el.textContent = `${Math.floor(left / 3600e3)}:${String(Math.floor(left / 60e3) % 60).padStart(2, '0')}:${String(Math.floor(left / 1e3) % 60).padStart(2, '0')} left`;
      if (!left) { ctx.toast('Time is up. Mark your answers now.'); finish(); }
    };
    timer = setInterval(tick, 1000); tick();
    $('#ac-finish').addEventListener('click', () => { if (confirm('Finish the paper and mark your answers?')) finish(); });
    window.scrollTo({ top: 0 });
  }
  function markPaper(qs, ans, minutes) {
    page('mock', '<h1>Mark your paper</h1>', `<p class="lead ac-lead">Compare each answer with the model answer and give yourself a mark out of 10, as strictly as an examiner would.</p>
      ${qs.map((q, i) => `<div class="panel glass ac-pq"><p class="ac-qfrom">Q${i + 1} · <a href="#academy/n/${esc(q.note)}" target="_blank">${esc(q.title)}</a></p><div class="ac-qtext">${inline(q.q)}</div>
        <div class="ac-mark2"><div><h3>Your answer</h3>${ans[i].trim() ? `<div class="ac-yours">${esc(ans[i])}</div>` : '<p class="muted">Written on paper.</p>'}</div><div><h3>Model answer</h3><div class="ac-a">${md(q.a).html}</div></div></div>
        <label for="ac-sc${i}">Your mark</label><select id="ac-sc${i}" class="ac-sc">${Array.from({ length: 11 }, (_, k) => `<option value="${k}"${k === 5 ? ' selected' : ''}>${k} / 10</option>`).join('')}</select></div>`).join('')}
      <div class="panel glass"><button class="btn btn-primary" type="button" id="ac-msave">Save my marks</button></div>`);
    $('#ac-msave').addEventListener('click', async () => {
      const sc = qs.map((_, i) => +$('#ac-sc' + i).value), total = sc.reduce((a, b) => a + b, 0);
      try {
        await Extra.addMock({ minutes, score: total, max_score: qs.length * 10, questions: qs.map((q, i) => ({ id: q.id, s: sc[i] })) });
        for (let i = 0; i < qs.length; i++) await Progress.answer(qs[i].id, sc[i] >= 5);
        ctx.toast(`Saved: ${total} / ${qs.length * 10}`);
        mock();
      } catch (e) { ctx.fail(e); }
    });
    window.scrollTo({ top: 0 });
  }

  // ---------------------------------------------------------------- exam plan
  function plan() {
    const p = Extra.prefs, notes = allNotes().filter(n => full || n.p);
    const unread = notes.filter(n => !Progress.s[n.key]);
    const left = p.exam_date ? Math.ceil((Date.parse(p.exam_date) - Date.parse(today())) / 864e5) : null;
    const studyDays = left !== null ? Math.max(1, left - 14) : null;          // the last two weeks are kept for revision
    const perDay = studyDays ? Math.ceil(unread.length / studyDays) : null;
    const next = unread.slice(0, Math.max(5, Math.min(15, (perDay || 2) * 7)));
    const revise = notes.filter(n => Progress.s[n.key] === 'revise');
    const exams = ['MD Radiation Oncology final', 'DNB Radiation Oncology final', 'DNB practical', 'FRCR or another international exam', 'Other'];
    page('plan', '<h1>Exam plan</h1>', `
      <div class="dash"><div>
        ${left !== null && left >= 0 ? `<div class="panel glass ac-plan-sum">
          <div><b>${left}</b><span>${left === 1 ? 'day' : 'days'} to ${esc(p.exam_name || 'your exam')}</span></div>
          <div><b>${unread.length}</b><span>notes not yet read${full ? '' : ' in the preview'}</span></div>
          <div><b>${perDay}</b><span>${perDay === 1 ? 'note' : 'notes'} a day, keeping the last two weeks for revision</span></div>
        </div>` : left !== null ? '<div class="notice">Your exam date has passed. Set the next one.</div>' : ''}
        <div class="panel glass"><h2>${left !== null && left >= 0 ? 'Read next' : 'Start here'}</h2>
          ${next.length ? next.map(n => `<a class="ac-row" href="#academy/n/${esc(n.key)}"><b>${esc(n.title)}</b><span>${esc(n.subjectTitle)} · ${esc(n.chapterTitle)}</span></a>`).join('') : '<p class="muted" style="margin:0">You have read every note. Use review and mock papers to keep it fresh.</p>'}
        </div>
        ${revise.length ? `<div class="panel glass"><h2>Marked to revise (${revise.length})</h2>${revise.slice(0, 10).map(n => `<a class="ac-row" href="#academy/n/${esc(n.key)}"><b>${esc(n.title)}</b><span>${esc(n.subjectTitle)}</span></a>`).join('')}</div>` : ''}
      </div><div>
        <form class="panel glass pform" id="ac-pform"><h2>Your exam</h2>
          <label for="ac-en">Exam</label><select id="ac-en"><option value="">Choose…</option>${exams.map(x => `<option${p.exam_name === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
          <label for="ac-ed">Date of the exam</label><input type="date" id="ac-ed" value="${esc(p.exam_date || '')}" min="${today()}">
          <label for="ac-eg">Daily goal (questions)</label><select id="ac-eg">${[5, 10, 20, 30, 50].map(n => `<option${(p.daily_goal || 10) === n ? ' selected' : ''}>${n}</option>`).join('')}</select>
          <button class="btn btn-primary" type="submit">Save</button>
        </form>
      </div></div>`);
    $('#ac-pform').addEventListener('submit', async e => {
      e.preventDefault();
      try { await Extra.setPrefs({ exam_name: $('#ac-en').value || null, exam_date: $('#ac-ed').value || null, daily_goal: +$('#ac-eg').value }); ctx.toast('Plan saved'); plan(); }
      catch (err) { ctx.fail(err); }
    });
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
