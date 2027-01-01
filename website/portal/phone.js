// My ROAR on a phone (720 pixels wide or less): the bar at the foot, the bar at the top with its Back button, the sheets that
// rise from the foot of the screen, and the pieces the phone pages are made of. The pages themselves are drawn where they
// always were (hub.js, community.js, academy.js, extras.js, portal.js); each asks ROAR_PHONE.on and uses these pieces.
// Wider screens never see any of this. Styles are in phone.css, under "body.ph".
(() => {
  'use strict';
  const F = window.ROAR_FLOW, esc = F.esc;
  const small = matchMedia('(max-width: 720px)'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const root = document.getElementById('portal-root'), wrap = root.parentElement, header = document.querySelector('.site-header'), body = document.body;
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const ease = 'cubic-bezier(.2,.85,.25,1)';
  let ctx = null;

  const ICON = { home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', chat: 'M4 5h16v11H9l-5 4z', book: 'M12 6.5C10 5 7 4.500 4 5v13c3-.5 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.5-6 0-8 1.500zM12 6.500V19.500', bag: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', plus: 'M12 5v14M5 12h14',
    compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM15.500 8.500l-2 5-5 2 2-5z', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM16 16l4.500 4.500', save: 'M6 4h12v16l-6-4.500L6 20z', check: 'M5 12.500l4.500 4.500L19 7.500', x: 'M6 6l12 12M18 6L6 18', back: 'M15 5l-7 7 7 7', next: 'M9 5l7 7-7 7', down: 'M5 9l7 7 7-7', mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.500 2', people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7zM2.500 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6M18 14.500c2.200.8 3.500 2.800 3.500 5.500', person: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 21c0-4 3.300-6.500 7.500-6.500s7.500 2.500 7.500 6.500',
    cards: 'M8 4h12v13H8zM4 8v13h12', paper: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5', image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.500 9.500h.01', calc: 'M6 3h12v18H6zM9 7h6M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01', play: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM10 8.500l5.500 3.500-5.500 3.500z',
    cal: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', cup: 'M5 9h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 10h1.500a2.500 2.500 0 0 1 0 5H16M8 3v2.500M12 3v2.500', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', ear: 'M7 9a5 5 0 0 1 10 0c0 4-4 4.500-4 8a3 3 0 0 1-5.500 1.500M10 9.500a2 2 0 0 1 4 0', pulse: 'M3 12h4l2.500-6 4 12 2.500-6h5',
    cog: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.200 2.200M16.200 16.200l2.200 2.200M18.400 5.600l-2.200 2.200M7.800 16.200l-2.200 2.200', list: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01', text: 'M3 18l5-12 5 12M5 14h6M15 18l3-7.500 3 7.500M16 15.500h4', globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c3 3 3.500 6 3.500 9s-.5 6-3.500 9c-3-3-3.500-6-3.500-9S9 6 12 3z',
    pen: 'M4 20l1-5L16 4l4 4L9 19zM14 6l4 4', target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16.500a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9zM12 12h.01', door: 'M6 21V4l9-1v19zM15 5h4v16h-4M12 12h.01', star: 'M12 4l2.500 5.300 5.700.7-4.200 4 1.100 5.700L12 16.900 6.900 19.700 8 14 3.800 10l5.700-.7z', question: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.500 9.500a2.500 2.500 0 1 1 3.500 2.300c-.7.3-1 .8-1 1.700M12 16.500h.01',
    scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 15.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7z', poll: 'M5 20V11M12 20V4M19 20v-6', rupee: 'M7 5h10M7 9h10M8 5c6 0 6 8 0 8l7 7', hands: 'M8 12l3-3 3 2 3-2 4 4-7 6-3-1-6-5zM3 8l4-3 4 2', pinned: 'M9 4h6l-1 6 3 3H7l3-3zM12 13v7', out: 'M10 4H5v16h5M14 8l4 4-4 4M18 12H9', medal: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM9 13.500L7.500 21l4.500-2.500 4.500 2.500-1.500-7.500', layers: 'M12 4l9 5-9 5-9-5zM3 14l9 5 9-5', council: 'M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6z', card: 'M3 5h18v14H3zM3 10h18M7 15h4' };
  const ic = (n, s = 22) => F.svg(ICON[n] || ICON.next, s);

  // ---------------------------------------------------------------- every page, its picture and what it is called
  const PIC = { community: 'chat', 'community/explore': 'compass', 'community/partners': 'people', 'community/sit': 'clock', 'community/atlas': 'layers', 'community/hall': 'door', 'community/treat': 'target', 'community/fractions': 'scan', 'community/meet': 'pinned', 'community/tea': 'cup', 'community/groups': 'people', 'learning/exam-groups': 'paper', 'community/ama': 'question', 'community/directory': 'person', 'community/saved': 'save',
    academy: 'book', 'academy/plan': 'cal', 'academy/quiz': 'question', 'academy/cards': 'cards', 'academy/mock': 'paper', 'learning/images': 'image', learning: 'medal', 'learning/events': 'cal', 'learning/journal-club': 'chat', 'learning/cases': 'scan', 'learning/calendar': 'cal', 'learning/recordings': 'play', 'learning/tools': 'layers', 'academy/eqd2': 'calc', 'academy/constraints': 'shield', 'academy/guidelines': 'list',
    'careers/fellowships': 'globe', 'careers/help': 'bag', 'careers/passport': 'door', 'careers/pay': 'rupee', 'careers/reviews': 'star', 'careers/applications': 'check', 'careers/templates': 'paper', 'careers/cv': 'person', mentorship: 'hands', 'careers/research': 'people', 'careers/publications': 'book', 'careers/conferences': 'cal',
    you: 'person', membership: 'card', 'community/messages': 'mail', welfare: 'shield', 'welfare/listeners': 'ear', 'welfare/checkin': 'pulse', 'home/year': 'star', settings: 'cog' };
  const SHORT = { 'academy/eqd2': 'EQD2', 'careers/applications': 'Applications', 'academy/quiz': 'Questions', 'academy/constraints': 'Constraints', 'learning': 'CME', 'community/meet': 'Conferences', 'home/year': 'Your year', 'community/treat': 'How we treat', 'community/fractions': 'Case', 'careers/reviews': 'Reviews', 'careers/passport': 'Observe', academy: 'Notes', 'welfare/checkin': 'Check-in' };
  const LIST = (() => {   // [place, [[address, name]…]] from the one list of pages in js/layout.js
    const secs = Object.fromEntries(window.ROAR_MENU.sections.map(s => [s.key, s.items.flatMap(it => it[2] || [it]).map(([to, l]) => [to === 'careers' ? 'careers/help' : to, l])]));
    return [['Community', [...secs.community, ['community/messages', 'Messages']]], ['Learn', secs.learn], ['Careers', secs.careers], ['You', [['membership', 'Membership'], ...secs.support, ['home/year', 'Your year with ROAR'], ['settings', 'Settings']]]];
  })();
  const NAME = Object.fromEntries(LIST.flatMap(g => g[1])); Object.assign(NAME, { home: 'Home', community: 'Community', 'community/directory': 'People', academy: 'Learn', careers: 'Careers', you: 'You', 'community/notifications': 'Notifications', 'community/edit': 'Your profile', 'academy/quiz': 'Practice' });
  const seen = {};   // names of pages that are only known once opened: a note, a post, a person
  const clean = h => String(h || '').replace(/^#/, '') || 'home';

  // Where an address belongs: its place in the bar, the page above it, and whether it is one of the top pages
  const SEGS = { community: 'community', 'community/explore': 'community/explore', 'community/groups': 'community/groups', 'learning/exam-groups': 'community/groups', 'community/directory': 'community/directory' };
  const YOU = /^(membership|settings|welfare|home\/year|you|community\/(saved|edit))/;
  function info(h) {
    h = clean(h); if (h === 'education') h = 'learning';
    const p = h.split('/'), a = p[0], b = p[1] || '', c = p[2];
    const top = h === 'home' || h in SEGS || ['academy', 'careers', 'you'].includes(h);
    const tab = YOU.test(h) ? 'you' : a === 'community' ? (/^(messages|notifications)$/.test(b) ? '' : 'community') : h === 'learning/exam-groups' || b === 'exam-group' ? 'community' : a === 'academy' || a === 'learning' ? 'learn' : a === 'careers' || a === 'mentorship' ? 'careers' : 'home';
    let up = 'home';
    if (a === 'community') up = b === 'group' ? 'community/groups' : b === 'messages' && c && c !== 'requests' ? 'community/messages' : /^(messages|notifications)$/.test(b) ? 'home' : /^(saved|edit)$/.test(b) ? 'you' : /^(p|u)$/.test(b) ? 'community' : /^(t|tag)$/.test(b) ? 'community/explore' : c ? `community/${b}` : 'community/explore';
    else if (a === 'academy') up = b === 'n' ? 'academy/s/' + c : b === 'guidelines' && c ? 'academy/guidelines' : 'academy';
    else if (a === 'learning') up = b === 'exam-group' ? 'learning/exam-groups' : b === 'recording' ? 'learning/recordings' : b === 'case' ? 'learning/cases' : b === 'tools' && c ? 'learning/tools' : 'academy';
    else if (a === 'careers') up = b === 'fellowship' || (b === 'fellowships' && c) ? 'careers/fellowships' : b === 'applications' && c ? 'careers/applications' : 'careers';
    else if (a === 'mentorship') up = 'careers'; else if (tab === 'you') up = 'you';
    return { h, top, tab, up, seg: SEGS[h] || '', read: a === 'academy' && b === 'n', over: h === 'home' || (a === 'academy' && b === 's') || (a === 'community' && b === 'u'), chat: b === 'messages' && !!c && c !== 'requests' };
  }
  const nameOf = h => seen[h] || NAME[h] || { n: 'Note', s: 'Notes', p: 'Post', u: 'Profile', t: 'Topic', tag: 'Hashtag', group: 'Group', case: 'Case', recording: 'Recording', fellowship: 'Fellowship', 'exam-group': 'Exam group' }[h.split('/')[1]] || NAME[h.split('/').slice(0, 2).join('/')] || 'Back';
  // The page Back leads to: the one this was opened from, or the page above it. Never a page that lies below this one
  function before() {
    const T = ctx && ctx.trail, cur = clean(location.hash);
    const at = h => { try { return window.ROAR_MENU.place('#' + h).item; } catch (e) { return null; } }, mine = info(cur), kind = at(cur);
    if (T) for (let i = T.at - 1; i >= 0 && T.list[i]; i--) { const h = clean(T.list[i].h), x = info(h); if (h === cur || x.up === cur || (mine.read && x.read) || (!x.top && !/\/.+\//.test(h) && kind && at(h) === kind && !/\/.+\//.test(cur))) continue; return { h, go: i - T.at }; }
    return { h: mine.up };
  }
  // A note opened from a link in another note goes back to that note (the reader keeps track); any other goes back to where it was opened
  const noteBack = () => { const r = now && now.read && $('.rd-back', root); return r && /^#academy\/n\//.test(r.getAttribute('href')) ? r : null; };
  const back = () => { const r = noteBack(); if (r) return r.click(); const b = before(); if (b.go) history.go(b.go); else location.hash = b.h; };

  // ---------------------------------------------------------------- pieces
  const sec = (t, more = '', cls = '') => `<div class="p-sh${cls ? ' ' + cls : ''}"><h2>${t}</h2>${more}</div>`;
  const row = (to, sub = '', o = {}) => `<a class="p-rw" href="${o.href || '#' + to}"${o.attrs || ''}><i class="p-ri">${ic(o.icon || PIC[to], 22)}</i><span><b>${o.label || NAME[to]}</b>${sub ? `<small>${sub}</small>` : ''}</span>${o.end || ic('next', 18)}</a>`;
  const tile = (to, sub, o = {}) => `<a class="p-tl" href="${o.href || '#' + to}"${o.attrs || ''}>${ic(o.icon || PIC[to], 24)}<b>${o.label || NAME[to]}</b><small>${o.live ? '<i class="p-live"></i>' : ''}${sub}</small></a>`;
  const wait = (over, low) => `${over ? `<div class="p-hero p-skh${low ? ' s' : ''}"></div>` : ''}<div class="p-sk${over ? ' p-lift' : ''}" role="status"><span class="sr-only">Loading</span>${'<div><i></i><span><i></i><i></i></span></div>'.repeat(6)}</div>`;

  // A cover for each subject of the Academy
  const COVER = (() => {
    const P = (n, f) => Array.from({ length: n }, (_, i) => f(i)).join(''), L = (d, o = '') => `<path d="${d}" ${o}/>`;
    const hex = (x, y, r) => 'M' + Array.from({ length: 6 }, (_, i) => `${(x + r * Math.sin(i * Math.PI / 3)).toFixed(1)} ${(y - r * Math.cos(i * Math.PI / 3)).toFixed(1)}`).join('L') + 'Z';
    const wob = (x, y, r, k = .08, s = 0) => 'M' + Array.from({ length: 48 }, (_, i) => { const t = i / 48 * 6.283, q = r * (1 + k * Math.sin(3 * t + s) + k * .7 * Math.sin(5 * t + s * 2)); return `${(x + q * Math.cos(t)).toFixed(1)} ${(y + q * Math.sin(t)).toFixed(1)}`; }).join('L') + 'Z';
    const wave = ph => 'M' + Array.from({ length: 41 }, (_, i) => `${(102 + 27 * Math.sin(i / 40 * 9.4 + ph)).toFixed(1)} ${(i * 5.2 - 4).toFixed(1)}`).join('L');
    const art = {
      // a double helix, with the track of an electron crossing it
      radiobiology: ['#17616B', () => `<g stroke="#9ED4D4" stroke-width="3">${P(20, i => { const t = i / 20 * 9.4 + .24, y = i * 10.4 - 3, a = 102 + 27 * Math.sin(t), b = 102 + 27 * Math.sin(t + 3.1416); return i === 9 || Math.abs(a - b) < 12 ? '' : L(`M${a.toFixed(1)} ${y}L${b.toFixed(1)} ${y}`, 'opacity=".5"'); })}${L(wave(0))}${L(wave(3.1416))}</g>${P(13, i => `<circle cx="${8 + i * 13}" cy="${142 - i * 7.6 + (i % 2) * 3}" r="${i === 7 ? 6 : 2.6}" fill="#FF9C8A"/>`)}`],
      // a beam from the collimator and its depth-dose lines
      radiophysics: ['#14225A', () => `<path d="M88 0H124L119 30H93Z" fill="#8DBBEC"/><path d="M93 30H119L146 200H66Z" fill="#2F67B8" opacity=".55"/><g stroke="#8DBBEC" stroke-width="2.4">${L('M0 78H170')}${P(5, i => { const y = 104 + i * 22, w = 24 + i * 4.5; return L(`M${106 - w} 80C${106 - w - 2} ${y - 6} ${106 - w + 8} ${y} 106 ${y}S${106 + w + 2} ${y - 6} ${106 + w} 80`, `opacity="${1 - i * .15}"`); })}</g>`],
      // an outline with organs, and dose lines round the target
      clinical: ['#2A5FAE', () => `<g stroke="#CFE2F8" stroke-width="2.6">${L('M84 30C138 30 176 60 176 104S138 176 84 176 -8 150 -8 104 30 30 84 30Z')}<g opacity=".65">${L('M42 64C18 72 12 108 22 132S62 148 66 122 64 58 42 64Z')}<circle cx="86" cy="146" r="13"/></g><g stroke="#fff">${[34, 27, 20].map((r, i) => L(wob(116, 96, r, .07, 1), `opacity="${.35 + i * .2}"`)).join('')}</g></g><path d="${wob(116, 96, 12, .1, 2)}" fill="#FF9C8A"/>`],
      // rings and bonds of a drug molecule
      chemotherapy: ['#5D3F80', () => `<g stroke="#DCC9F0" stroke-width="3.4">${L(hex(76, 62, 26))}${L(hex(121, 88, 26))}${L(hex(76, 62, 17), 'opacity=".45"')}${L('M121 114V142M144 75L166 62M53 49L32 37M143 101L166 114')}</g><circle cx="121" cy="152" r="10" fill="#FF9C8A"/><circle cx="26" cy="33" r="8" fill="#DCC9F0"/><circle cx="121" cy="62" r="7" fill="#DCC9F0"/>`],
      // cells, one of them dividing
      'cancer-biology': ['#7A2F4B', () => `<g stroke="#F3C4D2" stroke-width="2.8">${[[50, 42, 24, 1], [150, 48, 26, 2], [44, 166, 30, 4], [158, 178, 22, 5]].map(c => L(wob(c[0], c[1], c[2], .07, c[3]), 'opacity=".6"') + `<circle cx="${c[0] + 3}" cy="${c[1] + 2}" r="${c[2] * .36}" fill="#F3C4D2" opacity=".45" stroke="none"/>`).join('')}${L('M84 76C62 78 58 108 76 118C88 124 94 118 102 120S124 130 134 118C148 102 138 74 116 78C106 80 98 74 84 76Z')}</g><g stroke="#FF9C8A" stroke-width="4">${P(4, i => L(`M82 ${86 + i * 7}l6 3M126 ${89 + i * 7}l-6 3`))}</g>`],
      // survival curves of two arms
      biostatistics: ['#7A5412', () => `<g stroke="#F6DFA6" stroke-width="3.2">${L('M14 24V178H170', 'opacity=".6"')}${L('M14 34H34V46H52V56H78V70H96V78H124V92H144V100H170')}${L('M14 34H28V58H42V82H58V104H74V124H98V142H126V154H170', 'stroke="#FF9C8A"')}${L('M64 51v10M110 73v10M88 119v10M140 149v10', 'stroke-width="2.4"')}</g>`],
    };
    const of = k => art[k] || art.clinical;
    return { bg: k => of(k)[0], svg: k => `<svg class="p-cover" viewBox="0 0 160 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="-10" y="-10" width="200" height="240" fill="${of(k)[0]}"/>${of(k)[1]()}</svg>` };
  })();
  // A globe with routes out of India, for the fellowships
  const GLOBE = `<svg viewBox="0 0 200 200" aria-hidden="true" fill="none" stroke="#8DBBEC" stroke-width="1.6"><circle cx="100" cy="100" r="92"/>${[26, 58, 82].map(r => `<ellipse cx="100" cy="100" rx="${r}" ry="92"/>`).join('')}<path d="M8 100H192M20 54H180M20 146H180"/><g fill="#F2553A" stroke="none"><circle cx="138" cy="92" r="6"/></g><g fill="#fff" stroke="none">${[[74, 50], [84, 58], [30, 62], [44, 66], [160, 128], [152, 104], [166, 82], [92, 64]].map(c => `<circle cx="${c[0]}" cy="${c[1]}" r="4"/>`).join('')}</g><g stroke="#FF9C8A" stroke-dasharray="2 5" stroke-width="2"><path d="M138 92C128 50 96 36 74 50M138 92C160 90 172 110 160 128M138 92C110 20 50 20 30 62"/></g></svg>`;

  // ---------------------------------------------------------------- sheets
  function sheet(title, html, { tall, cls = '', init } = {}) {
    const d = document.createElement('dialog'); d.className = `p-sheet${tall ? ' tall' : ''}${cls ? ' ' + cls : ''}`; d.setAttribute('aria-label', title);
    d.innerHTML = `<div class="p-grab"><i></i></div><header><h2>${esc(title)}</h2><button type="button" class="p-x" aria-label="Close">${ic('x', 20)}</button></header><div class="p-sb">${html}</div>`;
    let y = 0, gone = false;
    const close = now => {
      if (gone) return; gone = true; removeEventListener('hashchange', quick);
      const end = () => { if (d.open) d.close(); d.remove(); };
      if (now === true || calm.matches) return end();
      d.classList.add('leaving'); d.animate([{ transform: `translateY(${y}px)` }, { transform: 'translateY(100%)' }], { duration: 240, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' }); setTimeout(end, 240);
    }, quick = () => close();
    d.close_ = close;
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('.p-x')) close(); });
    addEventListener('hashchange', quick);
    $$('.p-grab, header', d).forEach(h => h.addEventListener('pointerdown', e => {   // pull it down to close it
      if (e.target.closest('button')) return; h.setPointerCapture(e.pointerId); const y0 = e.clientY; let v = 0, last = y0;
      h.onpointermove = m => { y = Math.max(0, m.clientY - y0); v = m.clientY - last; last = m.clientY; d.style.transform = `translateY(${y}px)`; };
      h.onpointerup = h.onpointercancel = () => { h.onpointermove = h.onpointerup = h.onpointercancel = null; if (y > 110 || v > 9) return close(); if (!calm.matches) d.animate([{ transform: `translateY(${y}px)` }, { transform: 'none' }], { duration: 300, easing: ease }); d.style.transform = ''; y = 0; };
    }));
    body.append(d); d.showModal(); if (init) init(d, close);
    if (!calm.matches) d.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,1,.3,1)' });
    return d;
  }
  const ok = e => { if (ctx) ctx.fail(e); else console.warn(e); };

  // Plus: what you can start from any page
  const START = [['pen', 'Post', { kind: 'general' }], ['question', 'Ask a question', { kind: 'question' }], ['scan', 'Share a case', { kind: 'case' }], ['poll', 'Poll', { kind: 'general', poll: true }], ['image', 'Add to your story', 'story'], ['clock', 'Start the study timer', 'timer']];
  let addTask = false;   // the plus menu was asked to add to the list, and the home page may still have to be drawn
  function listInput() { const i = addTask && $('#td-new'); if (!i) return; addTask = false; i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); }
  function plus() {
    sheet('Start something', `<div class="p-tls six">${START.map(([i, t], k) => `<button type="button" class="p-tl" data-new="${k}">${ic(i, 24)}<b>${t}</b></button>`).join('')}<button type="button" class="p-tl wide" data-list>${ic('check', 24)}<b>Add to today\'s list</b></button></div>`, { init: (d, close) => d.addEventListener('click', e => {
      if (e.target.closest('[data-list]')) { close(true); addTask = true; if (/^#?(home)?$/.test(location.hash)) listInput(); else location.hash = 'home'; return; }
      const b = e.target.closest('[data-new]'); if (!b) return; const w = START[+b.dataset.new][2], C = window.ROAR_COMMUNITY; close(true);
      if (w === 'timer') location.hash = 'community/sit'; else if (w === 'story') C.story(ctx).catch(ok); else C.write(ctx, { ...w }).catch(ok);
    }) });
  }

  // Go to: every page of My ROAR, notes and members. The same list chooses the four shortcuts on the home page.
  const DEF = ['community/sit', 'academy/eqd2', 'community/directory', 'careers/applications'], uid = () => ctx ? (ctx.LIVE ? ctx.sess.id : ctx.sess.email) : '';
  const pinned = id => { try { const p = JSON.parse(localStorage.getItem('roar-pins-' + id) || 'null'); if (Array.isArray(p)) return p.filter(x => NAME[x] && PIC[x]).slice(0, 4); } catch (e) { } return DEF; };
  const pins = id => pinned(id).map(to => `<a class="p-pin" href="#${to}"><i>${ic(PIC[to], 24)}</i><span>${SHORT[to] || (to === 'community/directory' ? 'Directory' : NAME[to])}</span></a>`).join('') + `<button type="button" class="p-pin ed" data-p="pins"><i>${ic('plus', 24)}</i><span>Change</span></button>`;
  function find(edit) {
    const id = uid(); let mine = pinned(id).slice(), turn = 0;
    const item = ([to, l]) => edit ? `<button type="button" class="p-rw" data-pin="${to}" aria-pressed="${mine.includes(to)}"><i class="p-ri">${ic(PIC[to], 20)}</i><span><b>${l}</b></span><em class="p-pk">${ic('check', 16)}</em></button>` : `<a class="p-rw" href="#${to}"><i class="p-ri">${ic(PIC[to], 20)}</i><span><b>${l}</b></span></a>`;
    sheet(edit ? 'Choose four shortcuts' : 'Go to', `<label class="p-find">${ic('search', 20)}<input type="search" placeholder="${edit ? 'Find a page' : 'Pages, notes and members'}" aria-label="${edit ? 'Find a page' : 'Find a page, a note or a member'}" autocomplete="off" enterkeyhint="search"></label>${edit ? '<p class="p-say" role="status">These show under Today on your home page.</p>' : ''}<div class="p-fr"></div>`, { tall: true, init: (d, close) => {
      const i = $('input', d), box = $('.p-fr', d);
      const draw = async () => {
        const q = i.value.trim().toLowerCase(), me = ++turn, hit = ([to, l], g) => q.split(/\s+/).every(w => `${g} ${l} ${SHORT[to] || ''}`.toLowerCase().includes(w));
        const pages = LIST.map(([g, l]) => [g, l.filter(p => !q || hit(p, g))]).filter(g => g[1].length).map(([g, l]) => `<h3>${g}</h3><div class="p-g2">${l.map(item).join('')}</div>`).join('');
        box.innerHTML = pages + (!edit && q.length > 1 ? '<div class="p-more"></div>' : '') + (!edit && q ? `<button type="button" class="p-rw p-all"><i class="p-ri">${ic('globe', 20)}</i><span><b>Search all of ROAR</b><small>News, events and the public pages too</small></span></button>` : '') || '<p class="muted">No page has these words. Try a shorter word.</p>';
        const more = $('.p-more', box); if (!more) return;
        await new Promise(r => setTimeout(r, 220)); if (me !== turn) return;
        const [notes, people] = await Promise.all([window.ROAR_ACADEMY.find(ctx, q).catch(() => []), window.ROAR_COMMUNITY.find(ctx, q).catch(() => [])]); if (me !== turn || !more.isConnected) return;
        more.innerHTML = (notes.length ? `<h3>Notes</h3><div class="p-rows">${notes.map(n => `<a class="p-rw" href="#academy/n/${esc(n.key)}"><i class="p-dot" style="background:${COVER.bg(n.subject)}"></i><span><b>${esc(n.title)}</b><small>${esc(n.subjectTitle)}</small></span></a>`).join('')}</div>` : '')
          + (people.length ? `<h3>Members</h3><div class="p-rows">${people.map(p => `<a class="p-rw" href="#community/u/${esc(p.username)}">${F.face({ name: p.display_name, photo: p.photo })}<span><b>${esc(p.display_name)}</b><small>${esc(p.institution || '@' + p.username)}</small></span></a>`).join('')}</div>` : '');
      };
      i.addEventListener('input', draw); draw();
      d.addEventListener('click', e => {
        if (e.target.closest('.p-all')) { const q = i.value; close(true); return window.ROAR_SEARCH.open(q); }
        const a = e.target.closest('a[href]'); if (a && a.getAttribute('href') === (location.hash || '#home')) { e.preventDefault(); return close(); }
        const b = e.target.closest('[data-pin]'); if (!b) return; const to = b.dataset.pin;
        if (mine.includes(to)) mine = mine.filter(x => x !== to); else if (mine.length === 4) { $('.p-say', d).textContent = 'You have four. Take one away first.'; return $('.p-say', d).classList.add('err'); } else mine.push(to);
        $('.p-say', d).textContent = mine.length === 4 ? 'Four chosen.' : `${mine.length} chosen. You can have four.`; $('.p-say', d).classList.remove('err');
        b.setAttribute('aria-pressed', mine.includes(to)); try { localStorage.setItem('roar-pins-' + id, JSON.stringify(mine)); } catch (x) { }
        const n = $('#p-pins'); if (n) n.innerHTML = pins(id);
      });
    } });
  }

  // ---------------------------------------------------------------- the bar at the foot, the bar at the top
  const bar = document.createElement('nav'); bar.className = 'p-bar'; bar.hidden = true; bar.setAttribute('aria-label', 'My ROAR');
  const TABS = [['home', 'Home', 'home', 'home'], ['community', 'Community', 'chat', 'community'], null, ['learn', 'Learn', 'book', 'academy'], ['careers', 'Careers', 'bag', 'careers'], ['you', 'You', '', 'you']];
  const mine = () => { try { return JSON.parse(localStorage.getItem('roar-me') || '{}') || {}; } catch (e) { return {}; } };
  const face = () => { const m = mine(); return F.face({ name: m.name || m.username || 'You', photo: m.avatar }); };
  let kind = '';
  function drawBar(k) {
    if (k === kind) return; const first = !kind; kind = k;
    bar.innerHTML = k === 'read' ? `<div class="p-tabs rt">${[['contents', 'list', 'Contents'], ['size', 'text', 'Text size'], ['quiz', 'question', 'Questions'], ['ask', 'chat', 'Ask']].map(b => `<button type="button" data-p="${b[0]}"><span class="p-bi">${ic(b[1], 23)}</span><small>${b[2]}</small></button>`).join('')}</div>`
      : `<div class="p-tabs" data-key="p-bar">${TABS.map(t => t ? `<a href="#${t[3]}" data-nav="${t[0]}"><span class="p-bi">${t[2] ? ic(t[2], 24) : face()}</span><small>${t[1]}</small></a>` : `<button type="button" class="p-plus" data-compose data-p="plus" aria-haspopup="dialog" aria-label="Post or start something">${ic('plus', 26)}</button>`).join('')}</div>`;
    if (!first && !calm.matches) bar.animate([{ transform: 'translateY(26px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 340, easing: ease });
    const t = $('[data-key]', bar); if (t) F.rubber(t);
  }
  const segs = document.createElement('div'); segs.className = 'p-segw'; segs.hidden = true;
  segs.innerHTML = `<nav class="p-seg" data-key="p-seg" aria-label="Community pages">${[['community', 'Feed'], ['community/explore', 'Explore'], ['community/groups', 'Groups'], ['community/directory', 'People']].map(([to, l]) => `<a href="#${to}">${l}</a>`).join('')}</nav><button type="button" class="p-ib" data-p="sort" aria-label="Order and filter the feed" aria-haspopup="dialog">${ic('list', 20)}</button>`;
  if (header) $('.bar .brand', header).insertAdjacentHTML('afterend', `<button type="button" class="p-back" data-p="back" hidden>${ic('back', 22)}<span></span></button><b class="p-t" aria-hidden="true"></b>`);
  if (header) $('.header-tools', header).insertAdjacentHTML('afterbegin', `<button type="button" class="p-sv hdr-btn" data-p="save" aria-label="Save this note" aria-pressed="false">${ic('save', 23)}</button>`);

  let now = null;
  function place() {   // at once when a page is asked for, before it has been drawn
    if (!P.on) return;
    const i = now = info(location.hash);
    body.classList.toggle('p-top', i.top); body.classList.toggle('p-over', i.over); body.classList.toggle('p-read', i.read); body.classList.toggle('p-athome', i.h === 'home'); body.classList.toggle('p-grp', i.seg === 'community/groups');
    drawBar(i.read ? 'read' : 'tabs');
    $$('[data-nav]', bar).forEach(a => { const on = a.dataset.nav === i.tab; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', i.top ? 'page' : 'true'); else a.removeAttribute('aria-current'); });
    segs.hidden = !i.seg; $$('a', segs).forEach(a => { const on = clean(a.getAttribute('href')) === i.seg; a.classList.toggle('on', on); if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    $('[data-p=sort]', segs).hidden = i.h !== 'community';
    requestAnimationFrame(() => [bar.firstElementChild, $('.p-seg', segs)].forEach(b => b && b._aim && b._aim()));
    const b = $('.p-back', header), from = before(); b.hidden = i.top; $('span', b).textContent = nameOf(from.h); b.setAttribute('aria-label', 'Back to ' + nameOf(from.h));
    $('.p-t', header).textContent = i.top ? (i.seg ? 'Community' : NAME[i.h]) : nameOf(i.h);
    onScroll();
  }
  let h1 = null, hero = null;
  // The bar is clear over a picture. Once the words or the face in it come up to the bar, the bar takes the picture's
  // own colour, so they pass behind it and never through the logo or the Back button.
  function under() {
    const el = header && hero && hero.isConnected && ($('h1', hero) || $('.cx-prof-av', root)), on = !!el && el.getBoundingClientRect().top < header.getBoundingClientRect().bottom;
    if (on && !body.classList.contains('p-under')) { const sky = $('.sky', hero), art = $('.cx-cv svg rect', hero); header.style.setProperty('--pic', (sky ? sky.style.getPropertyValue('--sky') : art ? art.getAttribute('fill') : hero.style.backgroundColor) || '#0F1A42'); }
    body.classList.toggle('p-under', on);
  }
  function onScroll() {
    if (!P.on) return; const y = scrollY;
    under();
    body.classList.toggle('p-sc', y > 6);
    body.classList.toggle('p-solid', !!hero && hero.isConnected && hero.getBoundingClientRect().bottom < 92);
    body.classList.toggle('p-tt', !!h1 && h1.isConnected && h1.getBoundingClientRect().bottom < 58);
  }
  addEventListener('scroll', onScroll, { passive: true });

  // A page has been drawn. portal.js calls this after every one.
  function page(c) {
    ctx = c; if (!P.on) return;
    clearTimeout(skT); place(); shown = now ? now.h : ''; entering = false;
    h1 = $('[data-title]', root) || $('h1', root); hero = $('.p-hero', root); if (now && now.over && !hero) body.classList.remove('p-over');   // no picture: the bar needs its own colour
    const t = h1 && h1.textContent.trim(); if (t && now && !now.top && !now.chat) { seen[now.h] = t; $('.p-t', header).textContent = t; }
    if (now && now.read) { drawSave(); const r = noteBack(); if (r) { $('.p-back span', header).textContent = r.textContent.trim(); $('.p-back', header).setAttribute('aria-label', 'Back to ' + r.textContent.trim()); } }
    const q = $('[data-p=quiz]', bar); if (q) q.disabled = !$('[data-quiz-note]', root);
    $$('input[type=number]', root).forEach(i => { i.inputMode = /\./.test(i.step) || i.step === 'any' ? 'decimal' : 'numeric'; });
    const f = $('[data-nav=you] .p-bi', bar); if (f && mine().avatar && !$('img', f)) f.innerHTML = face();
    onScroll();
  }
  // A page is being fetched: after a moment, its outline stands in for the page that is leaving
  // (between two tabs of one row only what is under the tabs changes; the tabs stay where they are)
  let skT = null, entering = false, shown = '', kin = false, grey = false;
  const tabRow = h => { h = clean(h); if (/^careers\/fellowships(\/all)?$/.test(h)) return 'fellowships'; try { const it = window.ROAR_MENU.place('#' + h).item; return it && it[2] && it[2].some(([to]) => to === h) ? it[0] : ''; } catch (e) { return ''; } };
  function leaving(c) {
    ctx = c; if (!P.on) return; entering = true; grey = false; h1 = hero = null; clearTimeout(skT);
    const was = root.firstElementChild, i = info(location.hash), part = $('.sec-body', root); kin = !!part && !!tabRow(shown) && tabRow(shown) === tabRow(i.h); shown = i.h;
    if (i.chat || (/^community\/messages/.test(i.h) && $('.dm', root))) return;   // the messages page draws itself in place (community.js)
    skT = setTimeout(() => { if (root.firstElementChild !== was) return; grey = true; if (kin) part.innerHTML = wait(false); else root.innerHTML = wait(i.over, /^community/.test(i.h)); }, was && was.matches('.card') ? 0 : 220);
  }
  // The new page moves in: from the side when it lies deeper, back from the other side, softly between tabs or after its outline
  function enter(el) {
    entering = false; clearTimeout(skT);
    if (!P.on || calm.matches || !ctx) return;
    const i = info(location.hash), T = ctx.trail, soft = kin || grey || (i.top && !T.back), side = T.back ? 'translateX(-26px)' : 'translateX(34px)';
    const a = el || (kin && $('.sec-body', root)) || root; grey = false;
    if (a === root && [...root.querySelectorAll('.dm-chat')].some(x => getComputedStyle(x).position === 'fixed')) return enter.chat($('.dm-chat', root), side);
    a.animate([{ opacity: 0, transform: soft ? (kin ? 'none' : 'translateY(10px)') : side }, { opacity: 1, transform: 'none' }], { duration: soft ? 220 : 300, easing: ease });
  }
  enter.chat = (x, side) => x.animate([{ opacity: 0, transform: side }, { opacity: 1, transform: 'none' }], { duration: 300, easing: ease });   // an open chat covers the screen, so it moves by itself
  new MutationObserver(() => {
    if (!P.on) return;
    const l = $('.card.empty-state', root); if (l && /^Loading/.test(l.textContent.trim())) l.outerHTML = wait(false);
    if (!entering || $('.p-sk', root)) return; clearTimeout(skT);
    hero = $('.p-hero', root); h1 = $('[data-title]', root) || $('h1', root); onScroll();
    enter();
  }).observe(root, { childList: true });

  const drawSave = () => { const b = $('#ac-save', root), s = $('.p-sv', header); if (b && s) ['aria-pressed', 'aria-label'].forEach(k => s.setAttribute(k, b.getAttribute(k))); };

  // ---------------------------------------------------------------- what you touch
  const SIZES = [['s', 'Small'], ['m', 'Normal'], ['l', 'Large']];
  const DO = {
    back, plus, pins: () => find(true), find: () => find(),
    contents: () => { const b = $('#rd-open'); if (b) b.click(); },
    save: () => { const b = $('#ac-save', root); if (b) { b.click(); setTimeout(drawSave, 400); } },
    quiz: () => { const b = $('[data-quiz-note]', root); if (b) b.click(); },
    ask: () => { const t = $('.rd-art h1', root); window.ROAR_COMMUNITY.write(ctx, { kind: 'question', topic: 'exams', title: t ? `About the note: ${t.textContent}`.slice(0, 200) : '' }).catch(ok); },
    size: () => { const rd = $('.rd', root); if (!rd) return; sheet('Text size', `<div class="p-size"><nav class="p-seg" data-key="p-size" aria-label="Text size">${SIZES.map(([k, l]) => `<button type="button" data-z="${k}" class="${rd.dataset.size === k ? 'on' : ''}">${l}</button>`).join('')}</nav><p>The page behind changes as you choose.</p></div>`, { init: d => { const s = $('.p-seg', d); F.rubber(s); s.addEventListener('click', e => { const b = e.target.closest('[data-z]'); if (!b) return; rd.dataset.size = b.dataset.z; try { localStorage.setItem('roar-read-size', b.dataset.z); } catch (x) { } $$('[data-z]', s).forEach(x => x.classList.toggle('on', x === b)); s._aim(); }); } }); },
    // the feed's own buttons (community.js) are there, out of sight; this sheet presses them
    sort: () => {
      const SAY = { foryou: 'Your topics and the people you follow', following: 'Only people you follow', latest: 'Newest first', top: 'Most answers and likes this week' };
      const order = $$('[data-home]', root), show = $$('.cx-show [data-show]', root); if (!order.length) return;
      sheet('Show in the feed', `<div class="p-rows pick">${order.map(b => `<button type="button" class="p-rw" data-o="${b.dataset.home}" aria-pressed="${b.classList.contains('on')}"><span><b>${esc(b.textContent)}</b><small>${SAY[b.dataset.home] || ''}</small></span><em class="p-pk">${ic('check', 16)}</em></button>`).join('')}</div><h3>Only show</h3><div class="p-chips">${show.map(b => `<button type="button" class="p-chip" data-s="${b.dataset.show}" aria-pressed="${b.classList.contains('on')}">${esc(b.textContent)}</button>`).join('')}</div>`, { init: (d, close) => d.addEventListener('click', e => {
        const b = e.target.closest('[data-o], [data-s]'); if (!b) return; close(); const t = $(b.dataset.o ? `[data-home="${b.dataset.o}"]` : `.cx-show [data-show="${b.dataset.s}"]`, root); if (t) t.click();
      }) });
    },
  };
  document.addEventListener('click', e => {
    if (!P.on) return; const t = e.target;
    const p = t.closest('[data-p]'); if (p && DO[p.dataset.p]) { e.preventDefault(); return DO[p.dataset.p](); }
    if (t.closest('.site-header [data-search-open]')) { e.preventDefault(); e.stopImmediatePropagation(); return find(); }
    if (t.closest('.site-header [data-panel="messages"]')) { e.preventDefault(); e.stopImmediatePropagation(); location.hash = 'community/messages'; return; }
    const out = t.closest('.dm-back'); if (out) { e.preventDefault(); return ctx.trail.go(out.getAttribute('href')); }   // leaving a chat steps back to the list
    const a = t.closest('.p-bar a, .p-seg a'); if (a && a.getAttribute('href') === (location.hash || '#home')) { e.preventDefault(); scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' }); }
  }, true);
  // While you type, the bar steps aside and leaves the room to the keyboard
  const types = el => el && el.matches && el.matches('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=button], [type=submit], [type=file]), [contenteditable=true]');
  document.addEventListener('focusin', e => body.classList.toggle('p-type', types(e.target)));
  document.addEventListener('focusout', () => setTimeout(() => body.classList.toggle('p-type', types(document.activeElement)), 60));

  const P = window.ROAR_PHONE = { on: false, ic, sec, row, tile, cover: COVER.svg, tint: COVER.bg, GLOBE, sheet, pins, page, leaving, enter, find, face,
    home() { listInput(); }, drawFace() { kind = ''; drawBar('tabs'); place(); } };
  function set() {
    const on = small.matches && !!header && header.classList.contains('is-member') && body.dataset.page === 'portal';
    if (on === P.on) return on && place(); P.on = on;
    body.classList.toggle('ph', on); bar.hidden = !on; if (!on) { segs.hidden = true; $('.p-back', header).hidden = true; }
    if (on) { if (!bar.isConnected) { body.append(bar); wrap.insertBefore(segs, root); F.rubber($('.p-seg', segs)); } place(); }
    if (ctx) document.dispatchEvent(new CustomEvent('roar:phone'));   // the open page is drawn again for the new width (portal.js)
  }
  addEventListener('hashchange', place);
  document.addEventListener('roar:nav', set);
  small.addEventListener('change', set);
  set();
})();
