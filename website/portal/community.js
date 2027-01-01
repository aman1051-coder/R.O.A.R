// ROAR Community: the members' social space inside the portal.
//   Instagram: 24-hour stories, photo carousels, double-tap to like, saved posts, profile grid, explore.
//   Reddit:    topic communities, threaded replies, up/down votes on answers, accepted answers, pinned posts.
//   Twitter:   follow, reposts, quote posts, polls, #hashtags, @mentions, trending, notifications, block and mute.
//   Messages:  private one-to-one and group chats with photos, shared posts, replies, reactions, read status and requests.
// Live mode uses Supabase (schema.sql PARTs 11-12 and 23, private 'community' and 'dm' buckets). Demo mode keeps everything
// in this browser. portal.js calls ROAR_COMMUNITY.view(ctx, route) for #community routes:
//   #community  #community/explore  #community/notifications  #community/saved  #community/edit
//   #community/p/<id>  #community/u/<username>  #community/t/<topic>  #community/tag/<hashtag>
//   #community/messages  #community/messages/requests  #community/messages/<chat id>
(() => {
  'use strict';
  const FX = window.ROAR_FLOW;   // the send button, the bell and the tabs (flow.js)
  const KINDS = [['question', 'Question'], ['article', 'Article'], ['case', 'Case discussion'], ['news', 'News'], ['general', 'General']];
  const KIND = Object.fromEntries(KINDS);
  const TOPICS = [
    ['general', 'General', 210, 'Anything about life and work in radiation oncology'],
    ['headneck', 'Head & Neck', 12, 'Oral cavity, oropharynx, larynx, nasopharynx, salivary and thyroid'],
    ['breast', 'Breast', 330, 'Whole breast, partial breast, nodal and post-mastectomy RT'],
    ['cns', 'CNS', 265, 'Gliomas, metastases, meningiomas and benign tumours'],
    ['thoracic', 'Thoracic', 195, 'Lung, oesophagus, thymus and mesothelioma'],
    ['gi', 'GI', 28, 'Rectum, anal canal, pancreas, liver and stomach'],
    ['gu', 'GU', 175, 'Prostate, bladder, kidney and testis'],
    ['gynae', 'Gynae', 300, 'Cervix, endometrium, vulva and vagina'],
    ['heme', 'Lymphoma & Haem', 350, 'Lymphoma, myeloma, TBI and TMLI'],
    ['paeds', 'Paediatrics', 45, 'Paediatric tumours, sedation and late effects'],
    ['palliative', 'Palliative', 145, 'Bone and brain metastases, SVCO, bleeding and pain'],
    ['sbrt', 'SBRT & SRS', 225, 'Stereotactic radiosurgery and body radiotherapy'],
    ['brachy', 'Brachytherapy', 15, 'Intracavitary, interstitial and intraluminal brachy'],
    ['physics', 'Physics & Planning', 240, 'Planning, QA, imaging, IGRT and dosimetry'],
    ['contouring', 'Contouring', 160, 'Target and organ-at-risk delineation'],
    ['exams', 'Exams & Training', 50, 'MD/DNB exams, viva, curriculum and logbooks'],
    ['careers', 'Careers', 100, 'Jobs, fellowships, observerships and contracts'],
    ['research', 'Research', 280, 'Theses, trials, statistics and publishing'],
    ['wellbeing', 'Wellbeing', 125, 'Burnout, balance and looking after each other'],
  ];
  const TOPIC = Object.fromEntries(TOPICS.map(t => [t[0], t]));
  const REASONS = ['Patient privacy', 'Harassment or disrespect', 'Misinformation', 'Spam or advertising', 'Other'];
  const PAGE = 15;
  const USERNAME_RE = /^[a-z0-9._]{3,30}$/;
  const TAG_RE = /(^|[^A-Za-z0-9_&/])#([A-Za-z][A-Za-z0-9_]{1,39})/g;
  const MENTION_RE = /(^|[^A-Za-z0-9_.])@([A-Za-z0-9._]{3,30})/g;

  let ctx, D, me = null, myId = null;
  const cache = { badges: {}, following: new Set(), storyAuthors: new Set(), posts: new Map(), blocked: new Set(), muted: new Set() };
  const state = { home: pref('home', 'foryou'), topicSort: 'hot', profileTab: 'grid', q: '', commentSort: 'best' };
  const esc = v => ctx.esc(v);
  const root = () => ctx.root;
  const $ = s => ctx.root.querySelector(s);
  function pref(k, d) { try { return localStorage.getItem('roar-cm-' + k) || d; } catch (e) { return d; } }
  function setPref(k, v) { try { localStorage.setItem('roar-cm-' + k, v); } catch (e) { } }

  // ------------------------------------------------------------------ icons
  const ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h5v-6h4v6h5V10"/>',
    explore: '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/>',
    bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10 21a2 2 0 0 0 4 0"/>',
    bookmark: '<path d="M6 3h12v18l-6-4-6 4z"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    heart: '<path d="M12 20.5s-7.5-4.6-9.6-9.4A5.2 5.2 0 0 1 12 6.3a5.2 5.2 0 0 1 9.6 4.8c-2.1 4.8-9.6 9.4-9.6 9.4z"/>',
    comment: '<path d="M21 11.5a8.5 8.5 0 0 1-12.3 7.6L3.5 20.5l1.4-4.8A8.5 8.5 0 1 1 21 11.5z"/>',
    quote: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15"/><path d="M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    share: '<path d="M4 13v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6"/><path d="M12 3v12M7 8l5-5 5 5"/>',
    more: '<circle cx="5" cy="12" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="19" cy="12" r="1.3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
    poll: '<path d="M5 20V11M12 20V5M19 20v-6"/>',
    link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
    up: '<path d="M12 4l7 9h-4.5v7h-5v-7H5z"/>',
    down: '<path d="M12 20l7-9h-4.5V4h-5v7H5z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    pin: '<path d="M9 3h6l-1 6 4 4H6l4-4z"/><path d="M12 13v8"/>',
    grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1"/><rect x="13.5" y="3.5" width="7" height="7" rx="1"/><rect x="3.5" y="13.5" width="7" height="7" rx="1"/><rect x="13.5" y="13.5" width="7" height="7" rx="1"/>',
    list: '<path d="M4 6h16M4 12h16M4 18h10"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    hash: '<path d="M5 9h14M4 15h14M10 3L8 21M16 3l-2 18"/>',
    flame: '<path d="M12 22a7 7 0 0 0 7-7c0-4.5-3.5-6.5-4.5-11-2 2-3.5 4.5-3.5 7-1-.8-2-2-2.2-3.8C6.6 9.4 5 12 5 15a7 7 0 0 0 7 7z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4M7 5H4a3 3 0 0 0 3 4"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.3-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.7c2 .7 3.2 2.5 3.6 5.3"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    chevl: '<path d="M15 5l-7 7 7 7"/>',
    chevr: '<path d="M9 5l7 7-7 7"/>',
    shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    eyeoff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    send: '<path d="M21 3L10.5 13.5"/><path d="M21 3l-6.5 18-4-7.5L3 9.5z"/>',
    compose: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
    block: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
    mute: '<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>',
    reply: '<path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 5 5v6"/>',
    smile: '<circle cx="12" cy="12" r="9"/><path d="M8.5 14.5a4.5 4.5 0 0 0 7 0"/><path d="M9 9.5h.01M15 9.5h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5h.01"/>',
    filter: '<path d="M4 7h16M7 12h10M10 17h4"/>',
    gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-2.82 1.18V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-2.9-1.18l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.09 14H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.18-2.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 10 3.09V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 2.82 1.18l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.91 10H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
    cup: '<path d="M5 8h12v6a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z"/><path d="M17 9.5h1.5a2.500 2.500 0 0 1 0 5H17M9 2.500v2.500M13 2.500v2.500"/>',
    place: '<path d="M12 21.500s-7-6-7-11.500a7 7 0 0 1 14 0c0 5.500-7 11.500-7 11.500z"/><circle cx="12" cy="10" r="2.500"/>',
    dose: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.300"/>',
    copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  };
  const ic = (n, cls) => `<svg class="ic${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]}</svg>`;

  // ------------------------------------------------------------------ helpers
  const now = () => new Date().toISOString();
  const daysAgo = d => new Date(Date.now() - d * 864e5).toISOString();
  const ago = v => {
    const s = (Date.now() - new Date(v).getTime()) / 1000;
    if (s < 60) return 'now';
    if (s < 3600) return Math.floor(s / 60) + 'm';
    if (s < 86400) return Math.floor(s / 3600) + 'h';
    if (s < 7 * 86400) return Math.floor(s / 86400) + 'd';
    const d = new Date(v);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric', timeZone: 'Asia/Kolkata' });
  };
  const left = v => { const s = (new Date(v).getTime() - Date.now()) / 1000; if (s <= 0) return 'Final results'; if (s < 3600) return Math.ceil(s / 60) + ' minutes left'; if (s < 86400) return Math.ceil(s / 3600) + ' hours left'; return Math.ceil(s / 86400) + ' days left'; };
  const num = n => n >= 10000 ? (n / 1000).toFixed(0) + 'k' : n >= 1000 ? (n / 1000).toFixed(1).replace('.0', '') + 'k' : String(n || 0);
  const plural = (n, w) => `${num(n)} ${w}${n === 1 ? '' : 's'}`;
  const extractTags = t => [...new Set([...String(t || '').matchAll(TAG_RE)].map(m => m[2].toLowerCase()))].slice(0, 20);
  const extractMentions = t => [...new Set([...String(t || '').matchAll(MENTION_RE)].map(m => m[2].toLowerCase().replace(/\.+$/, '')))].slice(0, 10);
  const TOKEN_RE = /\[([^\]\n]{1,160})\]\((https?:\/\/[^\s<>)]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])|((?<=^|[^A-Za-z0-9_&/])#[A-Za-z][A-Za-z0-9_]{1,39})|((?<=^|[^A-Za-z0-9_.])@[A-Za-z0-9._]{3,30})/g;
  function richText(t) {
    const s = String(t || ''); let out = '', i = 0;
    for (const m of s.matchAll(TOKEN_RE)) {
      out += esc(s.slice(i, m.index)); i = m.index + m[0].length;
      if (m[2] || m[3]) out += window.ROAR_RICH.link(m[2] || m[3], m[1], { showHost: true, rel: 'nofollow ugc' });
      else if (m[4]) out += `<a class="cx-tag" href="#community/tag/${esc(m[4].slice(1).toLowerCase())}">${esc(m[4])}</a>`;
      else { const u = m[5].slice(1).replace(/\.+$/, ''); const dots = m[5].slice(1 + u.length); out += `<a class="cx-mention" href="#community/u/${esc(u.toLowerCase())}">@${esc(u)}</a>${esc(dots)}`; }
    }
    return (out + esc(s.slice(i))).replace(/\n/g, '<br>');
  }
  // A post that belongs to a case in fractions, a "How do you treat?" question or a meet-up opens that page here, not in a new tab
  const ownPage = u => {
    const m = /\/portal\/#(community\/(fractions|treat|meet)(?:\/[A-Za-z0-9-]+)?)$/.exec(u || ''); if (!m) return '';
    const [icon, title, text] = { fractions: ['list', 'Take part in this case', 'One part opens a day'], treat: ['dose', 'Give your dose and fractions', 'Then see how others treat'], meet: ['place', 'See who is going', 'Meet-ups'] }[m[2]];
    return `<a class="cx-linkcard own" href="#${esc(m[1])}">${ic(icon)}<span><b>${title}</b><small>${text}</small></span></a>`;
  };
  const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
  const initials = n => String(n || '?').replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('') || '?';
  const slug = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/^dr\.?\s+/, '').replace(/[^a-z0-9._]+/g, '.').replace(/^[._]+|[._]+$/g, '').replace(/\.{2,}/g, '.').slice(0, 30);
  const go = h => { if (location.hash === h) ctx.rerender(); else location.hash = h; };
  const postUrl = id => location.origin + location.pathname + '#community/p/' + id;
  const topicChip = k => { const t = TOPIC[k] || TOPIC.general; return `<a class="cx-topic" href="#community/t/${t[0]}" style="--h:${t[2]}">${esc(t[1])}</a>`; };
  const seen = { get() { try { return new Set(JSON.parse(localStorage.getItem('roar-cm-seen') || '[]')); } catch (e) { return new Set(); } },
    add(ids) { const s = this.get(); ids.forEach(i => s.add(i)); try { localStorage.setItem('roar-cm-seen', JSON.stringify([...s].slice(-400))); } catch (e) { } } };

  function avatar(p, size, opts) {
    const cls = `cm-av${size ? ' ' + size : ''}`;
    const inner = p && p.avatar_path ? `<img alt="" data-path="${esc(p.avatar_path)}">` : esc(initials(p && p.display_name));
    const ring = opts !== false && p && cache.storyAuthors.has(p.id);
    return ring ? `<span class="cx-ring"><span class="${cls}" aria-hidden="true">${inner}</span></span>` : `<span class="${cls}" aria-hidden="true">${inner}</span>`;
  }
  function badges(b) {
    if (!b) return '';
    return (b.founder ? `<span class="cm-badge f" title="Founders' Council">Founder${b.founder_id ? ' · ' + esc(b.founder_id) : ''}</span>` : '')
      + (b.member ? `<span class="cm-badge m" title="Approved ROAR member">${ic('check')}Member</span>` : '');
  }

  // Resize in the browser before upload. Re-encoding also strips EXIF data such as GPS location.
  async function shrink(file, max, square, quality) {
    const heic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name || '');
    if (file.type && !/^image\//.test(file.type)) throw new Error('Please choose a photo (JPG, PNG, WebP or iPhone HEIC).');
    if (file.size > 30 * 1024 * 1024) throw new Error('That picture is too large (over 30 MB).');
    // createImageBitmap applies the camera's rotation; fall back to <img> where it isn't available
    let img = null;
    try { if (window.createImageBitmap) img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch (e) { img = null; }
    if (!img) img = await new Promise((res, rej) => {
      const i = new Image(); const u = URL.createObjectURL(file);
      i.onload = () => { URL.revokeObjectURL(u); res(i); };
      i.onerror = () => { URL.revokeObjectURL(u); rej(new Error(heic
        ? "This browser can't open iPhone HEIC photos. On the iPhone, open the photo, tap Share › Save to Files as JPEG (or take a screenshot of it) and choose that instead."
        : "Couldn't read that picture. Try a JPG or PNG, or take a screenshot of the photo and choose that.")); };
      i.src = u;
    });
    let sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height, sx = 0, sy = 0;
    if (square) { const s = Math.min(sw, sh); sx = (sw - s) / 2; sy = (sh - s) / 2; sw = sh = s; }
    const k = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas'); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
    if (img.close) img.close();
    const out = await new Promise(r => c.toBlob(r, 'image/jpeg', quality));
    if (!out) throw new Error("Couldn't prepare that picture. Try another one.");
    return out;
  }
  const blobToDataUrl = b => new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); });
  const pickFiles = (multiple) => new Promise(res => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.multiple = !!multiple;
    i.addEventListener('change', () => res([...i.files])); i.click();
  });

  // Fill in <img data-path> once the HTML is on the page (signed links for the private bucket)
  async function hydrate(scope) {
    const dmImgs = [...(scope || root()).querySelectorAll('img[data-dmpath]:not([src])')];
    if (dmImgs.length) D.dmUrls([...new Set(dmImgs.map(i => i.dataset.dmpath))]).then(map => dmImgs.forEach(i => { const u = map[i.dataset.dmpath]; if (u) i.src = u; })).catch(e => console.warn(e));
    const imgs = [...(scope || root()).querySelectorAll('img[data-path]:not([src])')];
    if (!imgs.length) return;
    try {
      const map = await D.urls([...new Set(imgs.map(i => i.dataset.path))]);
      imgs.forEach(i => { const u = map[i.dataset.path]; if (u) i.src = u; else if (i.closest('.cm-av')) i.remove(); else if (i.closest('.cx-cv')) i.dispatchEvent(new Event('error')); });
    } catch (e) { console.warn(e); }
  }

  // ------------------------------------------------------------------ live data layer (Supabase)
  function liveLayer(sb) {
    const AUTHOR = 'id, username, display_name, avatar_path';
    const POST_SEL = `*, author:profiles!posts_author_id_fkey(${AUTHOR}), likes:post_likes(count), ncomments:comments!comments_post_id_fkey(count)`;
    const urlCache = new Map();
    const unwrap = ({ data, error }) => { if (error) throw error; return data; };
    const clean = s => String(s || '').replace(/[^\p{L}\p{N} ._-]/gu, ' ').trim().slice(0, 60);
    const upload = async (blob, prefix) => {
      const path = `${myId}/${prefix || ''}${ctx.uid()}.jpg`;
      unwrap(await sb.storage.from('community').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      return path;
    };
    const removeFiles = async paths => { const own = paths.filter(p => p && p.startsWith(myId + '/')); if (own.length) await sb.storage.from('community').remove(own); };
    const shape = async rows => {
      if (!rows.length) return [];
      const ids = rows.map(r => r.id);
      const qids = [...new Set(rows.map(r => r.quote_of).filter(Boolean))];
      const [mine, saved, quotes, quoted, reps, watch] = await Promise.all([
        sb.from('post_likes').select('post_id').eq('user_id', myId).in('post_id', ids).then(unwrap),
        sb.from('bookmarks').select('post_id').eq('user_id', myId).in('post_id', ids).then(unwrap),
        sb.from('posts').select('quote_of').in('quote_of', ids).then(unwrap),
        qids.length ? sb.from('posts').select(`id, kind, topic, title, body, image_paths, created_at, author_id, author:profiles!posts_author_id_fkey(${AUTHOR})`).in('id', qids).then(unwrap) : [],
        sb.from('reposts').select('post_id, user_id').in('post_id', ids).then(unwrap).catch(() => []),
        sb.from('post_follows').select('post_id').eq('user_id', myId).in('post_id', ids).then(unwrap).catch(() => []),
      ]);
      const rc = {}; reps.forEach(r => { rc[r.post_id] = (rc[r.post_id] || 0) + 1; });
      const myReps = new Set(reps.filter(r => r.user_id === myId).map(r => r.post_id));
      const liked = new Set(mine.map(r => r.post_id)), sv = new Set(saved.map(r => r.post_id)), wt = new Set(watch.map(r => r.post_id));
      const qc = {}; quotes.forEach(q => { qc[q.quote_of] = (qc[q.quote_of] || 0) + 1; });
      const qm = Object.fromEntries(quoted.map(q => [q.id, q]));
      return rows.map(r => ({ ...r, nlikes: (r.likes && r.likes[0] && r.likes[0].count) || 0, ncomments: (r.ncomments && r.ncomments[0] && r.ncomments[0].count) || 0,
        nquotes: qc[r.id] || 0, nreposts: rc[r.id] || 0, reposted: myReps.has(r.id), liked: liked.has(r.id), saved: sv.has(r.id), watched: wt.has(r.id), quoted: r.quote_of ? qm[r.quote_of] || { missing: true } : null }));
    };
    return {
      async myProfile() { return unwrap(await sb.from('profiles').select('*').eq('id', myId).maybeSingle()); },
      async profile(u) { return unwrap(await sb.from('profiles').select('*').eq('username', u.toLowerCase()).maybeSingle()); },
      async pinToProfile(id) { unwrap(await sb.from('profiles').update({ pinned_post_id: id }).eq('id', myId)); },
      async usernameTaken(u) { const r = unwrap(await sb.from('profiles').select('id').eq('username', u).maybeSingle()); return !!(r && r.id !== myId); },
      async saveProfile(f, av) {
        const old = me && me.avatar_path;
        if (av === 'remove') f.avatar_path = null; else if (av) f.avatar_path = await upload(av, 'avatar-');
        f.updated_at = now();
        const row = me ? unwrap(await sb.from('profiles').update(f).eq('id', myId).select().single()) : unwrap(await sb.from('profiles').insert(f).select().single());
        if (old && av) removeFiles([old]).catch(() => { });
        return row;
      },
      async saveCover(cover, y, blob) {   // a photo goes in first, and the one it replaces is deleted afterwards
        const old = me.cover; if (blob) cover = await upload(blob, 'cover-');
        let row;
        try { row = unwrap(await sb.from('profiles').update({ cover, cover_y: y, updated_at: now() }).eq('id', myId).select().single()); }
        catch (e) { if (blob) removeFiles([cover]).catch(() => { }); throw e; }
        if (old && old !== cover) removeFiles([old]).catch(() => { });
        return row;
      },
      async posts(o = {}) {
        let q = sb.from('posts').select(POST_SEL).order('created_at', { ascending: false }).limit(o.limit || PAGE);
        if (o.ids) q = q.in('id', o.ids);
        if (o.topic) q = q.eq('topic', o.topic);
        if (o.tag) q = q.contains('hashtags', [o.tag]);
        if (o.author) q = q.eq('author_id', o.author);
        if (o.authors) q = q.in('author_id', o.authors);
        if (o.since) q = q.gte('created_at', o.since);
        if (o.before) q = q.lt('created_at', o.before);
        if (o.pinned) q = q.eq('pinned', true);
        if (o.kind) q = q.eq('kind', o.kind);
        if (o.open) q = q.is('accepted_comment_id', null);
        if (o.imagesOnly) q = q.neq('image_paths', '{}');
        if (o.search) { const s = clean(o.search); if (!s) return []; q = q.or(`body.ilike.%${s}%,title.ilike.%${s}%`); }
        return shape(unwrap(await q));
      },
      async count(o) {
        let q = sb.from('posts').select('id', { count: 'exact', head: true });
        if (o.topic) q = q.eq('topic', o.topic); if (o.tag) q = q.contains('hashtags', [o.tag]); if (o.author) q = q.eq('author_id', o.author);
        const { count, error } = await q; if (error) throw error; return count || 0;
      },
      async saved() { const rows = unwrap(await sb.from('bookmarks').select('post_id, created_at').eq('user_id', myId).order('created_at', { ascending: false }).limit(60)); return rows.length ? this.posts({ ids: rows.map(r => r.post_id), limit: 60 }) : []; },
      async createPost(f, blobs) {
        const paths = [];
        try { for (const b of blobs) paths.push(await upload(b)); } catch (e) { removeFiles(paths).catch(() => { }); throw e; }
        return unwrap(await sb.from('posts').insert({ ...f, image_paths: paths }).select('id').single());
      },
      putPicture: b => upload(b, 'case-'),
      async updatePost(id, patch) { unwrap(await sb.from('posts').update(patch).eq('id', id)); },
      async deletePost(p) { unwrap(await sb.from('posts').delete().eq('id', p.id)); removeFiles(p.image_paths || []).catch(() => { }); },
      async setHidden(table, id, hidden, reason) { unwrap(await sb.from(table).update(table === 'posts' ? { hidden, hidden_reason: hidden ? (reason || null) : null } : { hidden }).eq('id', id)); },
      async like(p, on) {
        if (on) { const { error } = await sb.from('post_likes').insert({ post_id: p.id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('post_likes').delete().eq('post_id', p.id).eq('user_id', myId));
      },
      async save(p, on) {
        if (on) { const { error } = await sb.from('bookmarks').insert({ post_id: p.id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('bookmarks').delete().eq('post_id', p.id).eq('user_id', myId));
      },
      async watch(p, on) {
        if (on) { const { error } = await sb.from('post_follows').insert({ post_id: p.id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('post_follows').delete().eq('post_id', p.id).eq('user_id', myId));
      },
      async pollResults(ids) { return ids.length ? unwrap(await sb.rpc('post_poll_results', { p_posts: ids })) || {} : {}; },
      async votePoll(pid, option) { unwrap(await sb.from('poll_votes').insert({ post_id: pid, option })); },
      async comments(pid) {
        const rows = unwrap(await sb.from('comments').select(`*, author:profiles!comments_author_id_fkey(${AUTHOR}), votes:comment_votes(value, user_id)`).eq('post_id', pid).order('created_at'));
        return rows.map(c => ({ ...c, score: (c.votes || []).reduce((s, v) => s + v.value, 0), myVote: ((c.votes || []).find(v => v.user_id === myId) || {}).value || 0 }));
      },
      async addComment(pid, body, parent) { unwrap(await sb.from('comments').insert({ post_id: pid, body, parent_id: parent || null })); },
      async deleteComment(c) { unwrap(await sb.from('comments').delete().eq('id', c.id)); },
      async voteComment(c, v) {
        if (!v) unwrap(await sb.from('comment_votes').delete().eq('comment_id', c.id).eq('user_id', myId));
        else unwrap(await sb.from('comment_votes').upsert({ comment_id: c.id, user_id: myId, value: v }, { onConflict: 'comment_id,user_id' }));
      },
      async report(r) { unwrap(await sb.from('post_reports').insert(r)); },
      async badges(ids) { return ids.length ? unwrap(await sb.rpc('community_badges_for', { p_users: ids })) || {} : {}; },
      async followingIds() { return unwrap(await sb.from('follows').select('followee_id').eq('follower_id', myId)).map(r => r.followee_id); },
      async follow(id, on) {
        if (on) { const { error } = await sb.from('follows').insert({ followee_id: id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('follows').delete().eq('follower_id', myId).eq('followee_id', id));
      },
      async followCounts(id) {
        const [a, b] = await Promise.all([sb.from('follows').select('followee_id', { count: 'exact', head: true }).eq('followee_id', id), sb.from('follows').select('follower_id', { count: 'exact', head: true }).eq('follower_id', id)]);
        return { followers: a.count || 0, following: b.count || 0 };
      },
      async followList(id, which) {
        const rows = which === 'followers'
          ? unwrap(await sb.from('follows').select(`p:profiles!follows_follower_id_fkey(${AUTHOR}, stage)`).eq('followee_id', id).order('created_at', { ascending: false }).limit(200))
          : unwrap(await sb.from('follows').select(`p:profiles!follows_followee_id_fkey(${AUTHOR}, stage)`).eq('follower_id', id).order('created_at', { ascending: false }).limit(200));
        return rows.map(r => r.p).filter(Boolean);
      },
      async people(o = {}) {
        let q = sb.from('profiles').select(`${AUTHOR}, stage, institution`).order('created_at', { ascending: false }).limit(o.limit || 30);
        if (o.search) { const s = clean(o.search); if (!s) return []; q = q.or(`username.ilike.%${s}%,display_name.ilike.%${s}%,institution.ilike.%${s}%`); }
        return unwrap(await q);
      },
      async trending() { return unwrap(await sb.rpc('community_trending', { p_days: 14 })) || []; },
      async reputation(ids) { return ids.length ? unwrap(await sb.rpc('community_reputation', { p_users: ids })) || {} : {}; },
      async topContributors() { return unwrap(await sb.rpc('top_contributors', { p_days: 30 })) || []; },
      async publications(uid) { return unwrap(await sb.from('publications').select('kind, title, authors, venue, year, link').eq('user_id', uid).order('year', { ascending: false }).limit(50)); },
      async stories() { return unwrap(await sb.from('stories').select(`*, author:profiles!stories_author_id_fkey(${AUTHOR})`).gt('expires_at', now()).order('created_at')); },
      async addStory(blob, caption) { const path = await upload(blob, 'story-'); unwrap(await sb.from('stories').insert({ image_path: path, caption: caption || null })); },
      async deleteStory(s) { unwrap(await sb.from('stories').delete().eq('id', s.id)); removeFiles([s.image_path]).catch(() => { }); },
      async notifications() {
        return unwrap(await sb.from('notifications').select(`*, actor:profiles!notifications_actor_id_fkey(${AUTHOR}), post:posts!notifications_post_id_fkey(id, title, body, image_paths), comment:comments!notifications_comment_id_fkey(id, body)`)
          .order('created_at', { ascending: false }).limit(80));
      },
      async unread() { const { count } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('read', false); return count || 0; },
      async markRead(id, post) { let q = sb.from('notifications').update({ read: true }).eq('read', false); if (id) q = q.eq('id', id); if (post) q = q.eq('post_id', post); unwrap(await q); },   // one, those about a post, or all
      // ---- messages (schema.sql PART 23; photos in the private 'dm' bucket)
      async inbox() { return unwrap(await sb.rpc('dm_inbox')) || []; },
      async dmUnread() { return unwrap(await sb.rpc('dm_unread')) || { chats: 0, requests: 0 }; },
      async conversation(cid) {
        const c = unwrap(await sb.from('conversations').select(`id, is_group, title, last_message_at, cm:conversation_members(user_id, role, status, muted, last_read_at, joined_at, p:profiles(${AUTHOR}))`).eq('id', cid).maybeSingle());
        if (!c) return null;
        const mine = c.cm.find(x => x.user_id === myId) || {};
        return { id: c.id, is_group: c.is_group, title: c.title, last_message_at: c.last_message_at, status: mine.status, muted: mine.muted, role: mine.role, unread: 0, last: null, n: c.cm.length,
          members: c.cm.sort((a, b) => a.joined_at.localeCompare(b.joined_at)).map(x => ({ ...(x.p || { id: x.user_id, display_name: 'Former member', username: '' }), role: x.role, last_read_at: x.last_read_at })) };
      },
      async dmOpen(uid) { return unwrap(await sb.rpc('dm_open', { p_user: uid })); },
      async dmGroup(title, ids) { return unwrap(await sb.rpc('dm_group', { p_title: title, p_users: ids })); },
      async dmAdd(cid, ids) { return unwrap(await sb.rpc('dm_add', { p_conv: cid, p_users: ids })); },
      async dmRename(cid, t) { unwrap(await sb.rpc('dm_rename', { p_conv: cid, p_title: t })); },
      async dmMember(cid, uid, action) { unwrap(await sb.rpc('dm_member', { p_conv: cid, p_user: uid, p_action: action })); },
      async dmSet(cid, action) { unwrap(await sb.rpc('dm_set', { p_conv: cid, p_action: action })); },
      async canMessage(cid) { return unwrap(await sb.rpc('can_message', { p_conv: cid })); },
      async messages(cid, o = {}) {
        let q = sb.from('dm_messages').select('*').eq('conversation_id', cid).order('created_at', { ascending: false }).limit(o.limit || 40);
        if (o.before) q = q.lt('created_at', o.before);
        const rows = unwrap(await q).reverse();
        const ids = rows.map(r => r.id);
        const reacts = ids.length ? unwrap(await sb.from('dm_reactions').select('message_id, user_id, emoji').in('message_id', ids)) : [];
        return rows.map(r => ({ ...r, reactions: reacts.filter(x => x.message_id === r.id) }));
      },
      async sendMessage(cid, f, blob) {
        let image_path = null;
        if (blob) { image_path = `${cid}/${myId}/${ctx.uid()}.jpg`; unwrap(await sb.storage.from('dm').upload(image_path, blob, { contentType: 'image/jpeg', upsert: false })); }
        try { return unwrap(await sb.from('dm_messages').insert({ conversation_id: cid, body: f.body || null, post_id: f.post_id || null, reply_to: f.reply_to || null, image_path }).select().single()); }
        catch (e) { if (image_path) sb.storage.from('dm').remove([image_path]).catch(() => { }); throw e; }
      },
      async editMessage(m, body) { unwrap(await sb.from('dm_messages').update({ body }).eq('id', m.id)); },
      async deleteMessage(m) { const img = m.image_path; unwrap(await sb.from('dm_messages').update({ deleted: true }).eq('id', m.id)); if (img) sb.storage.from('dm').remove([img]).catch(() => { }); },
      async react(m, emoji) {
        if (!emoji) unwrap(await sb.from('dm_reactions').delete().eq('message_id', m.id).eq('user_id', myId));
        else unwrap(await sb.from('dm_reactions').upsert({ message_id: m.id, user_id: myId, emoji }, { onConflict: 'message_id,user_id' }));
      },
      async reportMessage(m, reason, details) { unwrap(await sb.rpc('dm_report', { p_message: m.id, p_reason: reason, p_details: details })); },
      async reportChat(conv, ids, reason, details) { unwrap(await sb.rpc('dm_report_chat', { p_conv: conv.id, p_messages: ids, p_reason: reason, p_details: details })); },
      async dmUrls(paths) {
        const out = {}, need = [];
        paths.forEach(p => { const c = urlCache.get('dm:' + p); if (c && c.exp > Date.now()) out[p] = c.url; else need.push(p); });
        if (need.length) {
          const rows = unwrap(await sb.storage.from('dm').createSignedUrls(need, 3600));
          rows.forEach(r => { if (r.signedUrl) { out[r.path] = r.signedUrl; urlCache.set('dm:' + r.path, { url: r.signedUrl, exp: Date.now() + 50 * 60000 }); } });
        }
        return out;
      },
      // New messages arrive straight away through Supabase Realtime; "typing…" goes over a broadcast channel
      live(cid, onMsg, onTyping) {
        try {
          const api = { realtime: false };
          const ch = sb.channel('dm-' + cid, { config: { broadcast: { self: false } } })
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_messages', filter: 'conversation_id=eq.' + cid }, () => onMsg())
            .on('postgres_changes', { event: '*', schema: 'public', table: 'dm_reactions' }, () => onMsg())
            .on('broadcast', { event: 'typing' }, m => onTyping(m.payload))
            .subscribe(s => { api.realtime = s === 'SUBSCRIBED'; });
          api.typing = name => ch.send({ type: 'broadcast', event: 'typing', payload: { id: myId, name } });
          api.close = () => sb.removeChannel(ch);
          return api;
        } catch (e) { return null; }
      },
      // ---- blocking, muting, reposts
      async blocks() { return unwrap(await sb.from('user_blocks').select('blocked_id')).map(r => r.blocked_id); },
      async mutes() { return unwrap(await sb.from('user_mutes').select('muted_id')).map(r => r.muted_id); },
      async block(id, on) {
        if (on) { const { error } = await sb.from('user_blocks').insert({ blocked_id: id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('user_blocks').delete().eq('blocker_id', myId).eq('blocked_id', id));
      },
      async mute(id, on) {
        if (on) { const { error } = await sb.from('user_mutes').insert({ muted_id: id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('user_mutes').delete().eq('muter_id', myId).eq('muted_id', id));
      },
      async repost(p, on) {
        if (on) { const { error } = await sb.from('reposts').insert({ post_id: p.id }); if (error && error.code !== '23505') throw error; }
        else unwrap(await sb.from('reposts').delete().eq('user_id', myId).eq('post_id', p.id));
      },
      async repostsBy(ids, before) {
        let q = sb.from('reposts').select(`user_id, post_id, created_at, user:profiles!reposts_user_id_fkey(${AUTHOR})`).in('user_id', ids).order('created_at', { ascending: false }).limit(PAGE);
        if (before) q = q.lt('created_at', before);
        return unwrap(await q);
      },
      async urls(paths) {
        const out = {}, need = [];
        paths.forEach(p => { const c = urlCache.get(p); if (c && c.exp > Date.now()) out[p] = c.url; else need.push(p); });
        if (need.length) {
          const rows = unwrap(await sb.storage.from('community').createSignedUrls(need, 3600));
          rows.forEach(r => { if (r.signedUrl) { out[r.path] = r.signedUrl; urlCache.set(r.path, { url: r.signedUrl, exp: Date.now() + 50 * 60000 }); } });
        }
        return out;
      },
    };
  }

  // ------------------------------------------------------------------ demo data layer (this browser only)
  function demoLayer() {
    const TABLES = ['profiles', 'posts', 'comments', 'likes', 'watches', 'reports', 'follows', 'bookmarks', 'poll_votes', 'comment_votes', 'stories', 'notifications',
      'convs', 'conv_members', 'dms', 'dm_reactions', 'blocks', 'mutes', 'reposts'];
    const S = () => { const s = ctx.Demo.s; s.community = s.community || {}; TABLES.forEach(k => { s.community[k] = s.community[k] || []; }); return s.community; };
    const save = () => { try { localStorage.setItem('roar-cm-probe', JSON.stringify(ctx.Demo.s)); localStorage.removeItem('roar-cm-probe'); } catch (e) { throw new Error('This browser is out of space for demo pictures. Delete a few demo posts or stories and try again.'); } ctx.Demo.save(); };
    const prof = id => S().profiles.find(p => p.id === id) || null;
    const author = id => { const a = prof(id); return a ? { id: a.id, username: a.username, display_name: a.display_name, avatar_path: a.avatar_path, stage: a.stage, institution: a.institution } : null; };
    const visible = p => !p.hidden || p.author_id === myId || ctx.isFounder;
    const notify = (user, actor, kind, post_id, comment_id) => {
      if (!user || user === actor || !prof(user)) return;
      const s = S();
      if (kind === 'like' || kind === 'follow') s.notifications = s.notifications.filter(n => !(n.user_id === user && n.actor_id === actor && n.kind === kind && (n.post_id || null) === (post_id || null)));
      s.notifications.push({ id: ctx.uid(), user_id: user, actor_id: actor, kind, post_id: post_id || null, comment_id: comment_id || null, read: false, created_at: now() });
    };
    const mentions = (text, actor, pid, cid) => extractMentions(text).forEach(u => { const p = S().profiles.find(x => x.username === u); if (p) notify(p.id, actor, 'mention', pid, cid); });
    const shape = p => {
      const s = S(); const q = p.quote_of ? s.posts.find(x => x.id === p.quote_of && visible(x)) : null;
      return { topic: 'general', hashtags: [], pinned: false, poll: null, quote_of: null, accepted_comment_id: null, ...p, author: author(p.author_id),
        nlikes: s.likes.filter(l => l.post_id === p.id).length,
        ncomments: s.comments.filter(c => c.post_id === p.id && (!c.hidden || c.author_id === myId || ctx.isFounder)).length,
        nquotes: s.posts.filter(x => x.quote_of === p.id && visible(x)).length,
        nreposts: s.reposts.filter(r => r.post_id === p.id).length, reposted: s.reposts.some(r => r.post_id === p.id && r.user_id === myId),
        liked: s.likes.some(l => l.post_id === p.id && l.user_id === myId), saved: s.bookmarks.some(b => b.post_id === p.id && b.user_id === myId), watched: s.watches.some(w => w.post_id === p.id && w.user_id === myId),
        quoted: p.quote_of ? (q ? { ...q, author: author(q.author_id) } : { missing: true }) : null };
    };
    let lastTs = '';
    const tick = () => { let v = now(); if (v <= lastTs) v = new Date(new Date(lastTs).getTime() + 1).toISOString(); lastTs = v; return v; };   // messages keep their order
    const sys = (cid, text) => { const c = S().convs.find(x => x.id === cid); const m = { id: ctx.uid(), conversation_id: cid, sender_id: myId, kind: 'system', body: text, image_path: null, post_id: null, reply_to: null, created_at: tick(), edited_at: null, deleted: false }; S().dms.push(m); if (c) c.last_message_at = m.created_at; };
    const listeners = {};
    const REPLIES = ['Thanks! Let me check and get back to you.', 'Makes sense. Are you coming to Contour Club this week?', 'Good question. I usually follow the RTOG atlas for this.', "Sure, send me the plan and I'll take a look 👍", "Agreed. Let's discuss it at the tumour board."];
    // The sample colleagues read your message and answer, so the demo feels alive
    const autoReply = cid => {
      const s = S(); const c = s.convs.find(x => x.id === cid); if (!c) return;
      const bots = s.conv_members.filter(m => m.conversation_id === cid && m.user_id !== myId && /@demo\.roar$/.test(m.user_id));
      if (!bots.length) return;
      const bot = bots[Math.floor(Math.random() * bots.length)];
      setTimeout(() => { bot.last_read_at = now(); save(); const l = listeners[cid]; if (l) { l.onMsg(); l.onTyping({ id: bot.user_id, name: (prof(bot.user_id) || {}).display_name }); } }, 900);
      clearTimeout(timers[cid]);
      timers[cid] = setTimeout(() => {
        const m = { id: ctx.uid(), conversation_id: cid, sender_id: bot.user_id, kind: 'text', body: REPLIES[Math.floor(Math.random() * REPLIES.length)], image_path: null, post_id: null, reply_to: null, created_at: tick(), edited_at: null, deleted: false };
        S().dms.push(m); c.last_message_at = m.created_at; bot.last_read_at = m.created_at; save();
        const l = listeners[cid]; if (l) l.onMsg();
      }, 2800);
    };
    const timers = {};
    seedDemo(S());
    seedChats(S());
    return {
      async myProfile() { return prof(myId); },
      async profile(u) { return S().profiles.find(p => p.username === u.toLowerCase()) || null; },
      async pinToProfile(id) { const p = prof(myId); if (id && !S().posts.some(x => x.id === id && x.author_id === myId)) throw new Error('You can only pin your own posts.'); p.pinned_post_id = id; save(); },
      async usernameTaken(u) { return S().profiles.some(p => p.username === u && p.id !== myId); },
      async saveProfile(f, av) {
        if (av === 'remove') f.avatar_path = null; else if (av) f.avatar_path = await blobToDataUrl(av);
        let p = prof(myId);
        if (p) Object.assign(p, f, { updated_at: now() });
        else { p = { id: myId, created_at: now(), bio: null, institution: null, stage: null, avatar_path: null, ...f }; S().profiles.push(p); }
        save(); return { ...p };
      },
      async saveCover(cover, y, blob) { const p = prof(myId); Object.assign(p, { cover: blob ? await blobToDataUrl(blob) : cover, cover_y: y }); save(); return { ...p }; },
      async posts(o = {}) {
        const q = o.search ? o.search.toLowerCase() : null;
        return S().posts.filter(p => visible(p) && (!o.ids || o.ids.includes(p.id)) && (!o.topic || (p.topic || 'general') === o.topic) && (!o.tag || (p.hashtags || []).includes(o.tag))
          && (!o.author || p.author_id === o.author) && (!o.authors || o.authors.includes(p.author_id)) && (!o.since || p.created_at >= o.since) && (!o.before || p.created_at < o.before)
          && (!o.pinned || p.pinned) && (!o.kind || p.kind === o.kind) && (!o.open || !p.accepted_comment_id) && (!o.imagesOnly || (p.image_paths || []).length) && (!q || (p.body + ' ' + (p.title || '')).toLowerCase().includes(q)))
          .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, o.limit || PAGE).map(shape);
      },
      async count(o) { return (await this.posts({ ...o, limit: 1e6 })).length; },
      async saved() { const ids = S().bookmarks.filter(b => b.user_id === myId).sort((a, b) => b.created_at.localeCompare(a.created_at)).map(b => b.post_id); return ids.length ? this.posts({ ids, limit: 60 }) : []; },
      putPicture: blobToDataUrl,
      async createPost(f, blobs) {
        const paths = []; for (const b of blobs) paths.push(await blobToDataUrl(b));
        const p = { id: ctx.uid(), author_id: myId, created_at: now(), edited_at: null, hidden: false, hidden_reason: null, title: null, link_url: null, topic: 'general', poll: null, quote_of: null, pinned: false, accepted_comment_id: null,
          ...f, image_paths: paths, hashtags: extractTags((f.title || '') + ' ' + f.body) };
        S().posts.push(p);
        try { save(); } catch (e) { S().posts.pop(); throw e; }
        if (p.quote_of) { const q = S().posts.find(x => x.id === p.quote_of); if (q) notify(q.author_id, myId, 'quote', p.id); }
        mentions((p.title || '') + ' ' + p.body, myId, p.id); save();
        return { id: p.id };
      },
      async updatePost(id, patch) {
        const p = S().posts.find(x => x.id === id); if (!p) return;
        if (!ctx.isFounder) delete patch.pinned;
        if ('accepted_comment_id' in patch && patch.accepted_comment_id && patch.accepted_comment_id !== p.accepted_comment_id) {
          const c = S().comments.find(x => x.id === patch.accepted_comment_id && x.post_id === id); if (!c) throw new Error('That answer belongs to another post');
          notify(c.author_id, myId, 'accepted', id, c.id);
        }
        if ('body' in patch || 'title' in patch) { patch.edited_at = now(); patch.hashtags = extractTags((patch.title || '') + ' ' + (patch.body || '')); }   // as the database trigger does
        Object.assign(p, patch); save();
      },
      async deletePost(p) { const s = S(); s.posts = s.posts.filter(x => x.id !== p.id); s.comments = s.comments.filter(c => c.post_id !== p.id); s.likes = s.likes.filter(l => l.post_id !== p.id); s.bookmarks = s.bookmarks.filter(b => b.post_id !== p.id); s.notifications = s.notifications.filter(n => n.post_id !== p.id); s.posts.forEach(x => { if (x.quote_of === p.id) x.quote_of = null; }); save(); },
      async setHidden(table, id, hidden, reason) { const r = S()[table].find(x => x.id === id); if (!r) return; r.hidden = hidden; if (table === 'posts') r.hidden_reason = hidden ? (reason || null) : null; save(); },
      async like(p, on) { const s = S(); s.likes = s.likes.filter(l => !(l.post_id === p.id && l.user_id === myId)); if (on) { s.likes.push({ post_id: p.id, user_id: myId, created_at: now() }); notify(p.author_id, myId, 'like', p.id); } save(); },
      async watch(p, on) { const s = S(); s.watches = s.watches.filter(w => !(w.post_id === p.id && w.user_id === myId)); if (on) s.watches.push({ post_id: p.id, user_id: myId }); save(); },
      async save(p, on) { const s = S(); s.bookmarks = s.bookmarks.filter(b => !(b.post_id === p.id && b.user_id === myId)); if (on) s.bookmarks.push({ post_id: p.id, user_id: myId, created_at: now() }); save(); },
      async pollResults(ids) {
        const out = {}; ids.forEach(id => { const p = S().posts.find(x => x.id === id); if (!p || !p.poll) return; const v = S().poll_votes.filter(x => x.post_id === id);
          out[id] = { counts: p.poll.options.map((_, i) => v.filter(x => x.option === i).length), total: v.length, mine: (v.find(x => x.user_id === myId) || { option: null }).option }; });
        return out;
      },
      async votePoll(pid, option) { const s = S(); if (s.poll_votes.some(v => v.post_id === pid && v.user_id === myId)) throw new Error('You have already voted in this poll.'); s.poll_votes.push({ post_id: pid, user_id: myId, option, created_at: now() }); save(); },
      async comments(pid) {
        const s = S();
        return s.comments.filter(c => c.post_id === pid && (!c.hidden || c.author_id === myId || ctx.isFounder)).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(c => {
          const v = s.comment_votes.filter(x => x.comment_id === c.id);
          return { parent_id: null, ...c, author: author(c.author_id), score: v.reduce((n, x) => n + x.value, 0), myVote: (v.find(x => x.user_id === myId) || {}).value || 0 };
        });
      },
      async addComment(pid, body, parent) {
        const s = S(); const c = { id: ctx.uid(), post_id: pid, parent_id: parent || null, author_id: myId, body, created_at: now(), hidden: false }; s.comments.push(c);
        const post = s.posts.find(x => x.id === pid); const par = parent ? s.comments.find(x => x.id === parent) : null;
        if (par) notify(par.author_id, myId, 'reply', pid, c.id);
        if (post && (!par || par.author_id !== post.author_id)) notify(post.author_id, myId, 'comment', pid, c.id);
        mentions(body, myId, pid, c.id);
        s.watches.filter(w => w.post_id === pid && post && w.user_id !== post.author_id && !s.notifications.some(n => n.user_id === w.user_id && n.comment_id === c.id)).forEach(w => notify(w.user_id, myId, 'watch', pid, c.id));
        save();
      },
      async deleteComment(c) { const s = S(); const gone = new Set([c.id]); let grew = true; while (grew) { grew = false; s.comments.forEach(x => { if (x.parent_id && gone.has(x.parent_id) && !gone.has(x.id)) { gone.add(x.id); grew = true; } }); } s.comments = s.comments.filter(x => !gone.has(x.id)); s.posts.forEach(p => { if (gone.has(p.accepted_comment_id)) p.accepted_comment_id = null; }); save(); },
      async voteComment(c, v) { const s = S(); s.comment_votes = s.comment_votes.filter(x => !(x.comment_id === c.id && x.user_id === myId)); if (v) s.comment_votes.push({ comment_id: c.id, user_id: myId, value: v, created_at: now() }); save(); },
      async report(r) { S().reports.push({ id: ctx.uid(), reporter_id: myId, status: 'open', created_at: now(), details: null, comment_id: null, post_id: null, ...r }); save(); },
      async badges(ids) {
        const out = {};
        ids.forEach(id => { const f = (ctx.Demo.s.founders || []).find(x => x.email === id); out[id] = { founder: !!f, founder_id: f ? f.founder_id : null, member: (ctx.Demo.s.members || []).some(m => m.email === id && m.status === 'approved') }; });
        return out;
      },
      async followingIds() { return S().follows.filter(f => f.follower_id === myId).map(f => f.followee_id); },
      async follow(id, on) { const s = S(); s.follows = s.follows.filter(f => !(f.follower_id === myId && f.followee_id === id)); if (on && id !== myId) { s.follows.push({ follower_id: myId, followee_id: id, created_at: now() }); notify(id, myId, 'follow'); } save(); },
      async followCounts(id) { const f = S().follows; return { followers: f.filter(x => x.followee_id === id).length, following: f.filter(x => x.follower_id === id).length }; },
      async followList(id, which) { return S().follows.filter(f => which === 'followers' ? f.followee_id === id : f.follower_id === id).map(f => author(which === 'followers' ? f.follower_id : f.followee_id)).filter(Boolean); },
      async people(o = {}) { const q = (o.search || '').toLowerCase(); return S().profiles.filter(p => !q || (p.username + ' ' + p.display_name + ' ' + (p.institution || '')).toLowerCase().includes(q)).slice().reverse().slice(0, o.limit || 30).map(p => author(p.id)); },
      async trending() { const c = {}; S().posts.filter(p => visible(p) && p.created_at >= daysAgo(14)).forEach(p => (p.hashtags || []).forEach(t => { c[t] = (c[t] || 0) + 1; })); return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 10).map(([tag, n]) => ({ tag, n })); },
      async stories() { const t = now(); return S().stories.filter(s => s.expires_at > t).sort((a, b) => a.created_at.localeCompare(b.created_at)).map(s => ({ ...s, author: author(s.author_id) })); },
      async addStory(blob, caption) { const s = S(); s.stories.push({ id: ctx.uid(), author_id: myId, image_path: await blobToDataUrl(blob), caption: caption || null, created_at: now(), expires_at: new Date(Date.now() + 864e5).toISOString() }); try { save(); } catch (e) { s.stories.pop(); throw e; } },
      async deleteStory(st) { const s = S(); s.stories = s.stories.filter(x => x.id !== st.id); save(); },
      async reputation(ids) {
        const s = S(), o = {};
        ids.forEach(id => {
          const mine = s.posts.filter(p => p.author_id === id).map(p => p.id);
          const likes = s.likes.filter(l => mine.includes(l.post_id) && l.user_id !== id).length, reps = s.reposts.filter(r => mine.includes(r.post_id) && r.user_id !== id).length;
          const pts = likes + 2 * reps;
          o[id] = { points: pts, accepted: 0, badges: pts >= 100 ? ['Contributor'] : [] };
        });
        return o;
      },
      async topContributors() {
        const s = S(), by = {};
        s.likes.forEach(l => { const p = s.posts.find(x => x.id === l.post_id); if (p && p.author_id !== l.user_id) by[p.author_id] = (by[p.author_id] || 0) + 1; });
        return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, points]) => ({ ...author(id), id, points }));
      },
      async publications(uid) { return ((ctx.Demo.s.publications) || []).filter(p => p.user_id === uid).sort((a, b) => b.year - a.year); },
      async notifications() {
        const s = S();
        return s.notifications.filter(n => n.user_id === myId).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 80)
          .map(n => ({ ...n, actor: author(n.actor_id), post: n.post_id ? s.posts.find(p => p.id === n.post_id) || null : null, comment: n.comment_id ? s.comments.find(c => c.id === n.comment_id) || null : null }));
      },
      async unread() { return S().notifications.filter(n => n.user_id === myId && !n.read).length; },
      async markRead(id, post) { S().notifications.forEach(n => { if (n.user_id === myId && (!id || n.id === id) && (!post || n.post_id === post)) n.read = true; }); save(); },
      // ---- messages (demo: kept in this browser; the sample colleagues answer back)
      async inbox() {
        const s = S();
        return s.conv_members.filter(m => m.user_id === myId).map(me_ => {
          const c = s.convs.find(x => x.id === me_.conversation_id); if (!c) return null;
          const ms = s.dms.filter(m => m.conversation_id === c.id && (!me_.cleared_at || m.created_at > me_.cleared_at)).sort((a, b) => a.created_at.localeCompare(b.created_at));
          if (!ms.length) return null;
          const l = ms[ms.length - 1];
          const mem = s.conv_members.filter(m => m.conversation_id === c.id).sort((a, b) => a.joined_at.localeCompare(b.joined_at));
          return { id: c.id, is_group: c.is_group, title: c.title, last_message_at: c.last_message_at, status: me_.status, muted: me_.muted, pinned: !!me_.pinned, role: me_.role, last_read_at: me_.last_read_at,
            unread: ms.filter(m => m.created_at > me_.last_read_at && m.sender_id !== myId && m.kind === 'text' && !m.deleted).length,
            last: { id: l.id, kind: l.kind, body: (l.body || '').slice(0, 140), sender_id: l.sender_id, deleted: l.deleted, image: !!l.image_path, post: !!l.post_id, created_at: l.created_at },
            n: mem.length, members: mem.map(m => ({ ...(author(m.user_id) || { id: m.user_id, display_name: 'Former member', username: '' }), role: m.role, last_read_at: m.last_read_at })) };
        }).filter(Boolean).sort((a, b) => (b.pinned - a.pinned) || b.last_message_at.localeCompare(a.last_message_at));
      },
      async dmUnread() { const l = await this.inbox(); return { chats: l.filter(c => c.status === 'active' && !c.muted && c.unread).length, requests: l.filter(c => c.status === 'request').length }; },
      async conversation(cid) {
        const s = S(); const c = s.convs.find(x => x.id === cid); const me_ = s.conv_members.find(m => m.conversation_id === cid && m.user_id === myId);
        if (!c || !me_) return null;
        const mem = s.conv_members.filter(m => m.conversation_id === cid);
        return { id: c.id, is_group: c.is_group, title: c.title, last_message_at: c.last_message_at, status: me_.status, muted: me_.muted, role: me_.role, unread: 0, last: null, n: mem.length,
          members: mem.map(m => ({ ...author(m.user_id), role: m.role, last_read_at: m.last_read_at })) };
      },
      async dmOpen(uid) {
        const s = S(); if (uid === myId) throw new Error("You can't message yourself.");
        if (s.blocks.some(b => (b.blocker_id === myId && b.blocked_id === uid) || (b.blocker_id === uid && b.blocked_id === myId))) throw new Error("You can't message this person.");
        const k = [myId, uid].sort().join(':');
        let c = s.convs.find(x => x.dm_key === k);
        if (c) return c.id;
        const p = prof(uid); if (!p) throw new Error('That person is not on ROAR Community.');
        const follows = s.follows.some(f => f.follower_id === uid && f.followee_id === myId);
        if (p.dm_policy === 'nobody') throw new Error('This person has turned off new messages.');
        if (p.dm_policy === 'following' && !follows) throw new Error('This person only accepts messages from people they follow.');
        c = { id: ctx.uid(), is_group: false, title: null, dm_key: k, created_by: myId, created_at: now(), last_message_at: now() };
        s.convs.push(c);
        s.conv_members.push({ conversation_id: c.id, user_id: myId, role: 'admin', status: 'active', muted: false, last_read_at: now(), cleared_at: null, joined_at: now() },
          { conversation_id: c.id, user_id: uid, role: 'member', status: follows ? 'active' : 'request', muted: false, last_read_at: '1970-01-01T00:00:00Z', cleared_at: null, joined_at: now() });
        save(); return c.id;
      },
      async dmGroup(title, ids) {
        const s = S(); const t = String(title || '').trim(); if (!t) throw new Error('Give the group a name (up to 80 characters).');
        const c = { id: ctx.uid(), is_group: true, title: t.slice(0, 80), dm_key: null, created_by: myId, created_at: now(), last_message_at: now() };
        s.convs.push(c);
        s.conv_members.push({ conversation_id: c.id, user_id: myId, role: 'admin', status: 'active', muted: false, last_read_at: now(), cleared_at: null, joined_at: now() });
        sys(c.id, `${prof(myId).display_name} created the group "${c.title}"`);
        await this.dmAdd(c.id, ids); return c.id;
      },
      async dmAdd(cid, ids) {
        const s = S(); let n = [];
        ids.forEach(u => { if (u === myId || s.conv_members.some(m => m.conversation_id === cid && m.user_id === u)) return;
          s.conv_members.push({ conversation_id: cid, user_id: u, role: 'member', status: 'active', muted: false, last_read_at: '1970-01-01T00:00:00Z', cleared_at: null, joined_at: now() }); n.push(prof(u).display_name); });
        if (n.length) sys(cid, `${prof(myId).display_name} added ${n.join(', ')}`);
        save(); return n.length;
      },
      async dmRename(cid, t) { const c = S().convs.find(x => x.id === cid); t = String(t || '').trim(); if (!t) throw new Error('Give the group a name (up to 80 characters).'); c.title = t.slice(0, 80); sys(cid, `${prof(myId).display_name} renamed the group "${c.title}"`); save(); },
      async dmMember(cid, uid, action) {
        const s = S(); const nm = (prof(uid) || {}).display_name;
        if (action === 'leave') { s.conv_members = s.conv_members.filter(m => !(m.conversation_id === cid && m.user_id === myId)); sys(cid, nm + ' left the group'); }
        else if (action === 'remove') { s.conv_members = s.conv_members.filter(m => !(m.conversation_id === cid && m.user_id === uid)); sys(cid, `${prof(myId).display_name} removed ${nm}`); }
        else if (action === 'admin') { const m = s.conv_members.find(x => x.conversation_id === cid && x.user_id === uid); if (m) m.role = 'admin'; sys(cid, nm + ' is now an admin'); }
        save();
      },
      async dmSet(cid, action) {
        const m = S().conv_members.find(x => x.conversation_id === cid && x.user_id === myId); if (!m) return;
        if (action === 'read') m.last_read_at = now(); if (action === 'mute') m.muted = true; if (action === 'unmute') m.muted = false;
        if (action === 'accept') m.status = 'active'; if (action === 'clear') { m.cleared_at = now(); m.pinned = false; }
        if (action === 'pin') { if (S().conv_members.filter(x => x.user_id === myId && x.pinned).length >= 5) throw new Error('You can pin up to 5 chats.'); m.pinned = true; }
        if (action === 'unpin') m.pinned = false;
        save();
      },
      async canMessage(cid) {
        const s = S(); const c = s.convs.find(x => x.id === cid); if (!c) return false;
        if (c.is_group) return s.conv_members.some(m => m.conversation_id === cid && m.user_id === myId);
        const other = s.conv_members.find(m => m.conversation_id === cid && m.user_id !== myId);
        return !other || !s.blocks.some(b => (b.blocker_id === myId && b.blocked_id === other.user_id) || (b.blocker_id === other.user_id && b.blocked_id === myId));
      },
      async messages(cid, o = {}) {
        const s = S(); const me_ = s.conv_members.find(m => m.conversation_id === cid && m.user_id === myId); if (!me_) return [];
        return s.dms.filter(m => m.conversation_id === cid && (!me_.cleared_at || m.created_at > me_.cleared_at) && (!o.before || m.created_at < o.before))
          .sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, o.limit || 40).reverse()
          .map(m => ({ ...m, reactions: s.dm_reactions.filter(r => r.message_id === m.id) }));
      },
      async sendMessage(cid, f, blob) {
        const s = S();
        if (!(await this.canMessage(cid))) throw new Error("You can't message this person.");
        const m = { id: ctx.uid(), conversation_id: cid, sender_id: myId, kind: 'text', body: f.body || null, image_path: blob ? await blobToDataUrl(blob) : null, post_id: f.post_id || null, reply_to: f.reply_to || null, created_at: tick(), edited_at: null, deleted: false };
        s.dms.push(m);
        const c = s.convs.find(x => x.id === cid); c.last_message_at = m.created_at;
        const mine = s.conv_members.find(x => x.conversation_id === cid && x.user_id === myId); mine.last_read_at = m.created_at; mine.status = 'active';
        try { save(); } catch (e) { s.dms.pop(); throw e; }
        autoReply(cid);
        return { ...m };
      },
      async editMessage(m, body) { const x = S().dms.find(y => y.id === m.id); if (Date.now() - new Date(x.created_at) > 15 * 60000) throw new Error('Messages can be edited for 15 minutes after sending'); x.body = body; x.edited_at = now(); save(); },
      async deleteMessage(m) { const x = S().dms.find(y => y.id === m.id); Object.assign(x, { deleted: true, body: null, image_path: null, post_id: null }); save(); },
      async react(m, emoji) { const s = S(); s.dm_reactions = s.dm_reactions.filter(r => !(r.message_id === m.id && r.user_id === myId)); if (emoji) s.dm_reactions.push({ message_id: m.id, user_id: myId, emoji, created_at: now() }); save(); },
      async reportMessage(m, reason, details) { const a = prof(m.sender_id) || {}; S().reports.push({ id: ctx.uid(), reporter_id: myId, status: 'open', created_at: now(), reason, details: details || null, post_id: null, comment_id: null, message_id: m.id, excerpt: (m.body || '[photo]') + ` (from ${a.display_name} @${a.username})` }); save(); },
      async reportChat(conv, ids, reason, details) {
        const lines = S().dms.filter(m => m.conversation_id === conv.id && ids.includes(m.id) && m.sender_id !== myId).sort((x, y) => x.created_at.localeCompare(y.created_at))
          .map(m => { const a = prof(m.sender_id) || {}; return `${new Date(m.created_at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })} · ${a.display_name} @${a.username}: ${(m.body || '[photo]').slice(0, 400)}`; });
        const other = !conv.is_group && prof((conv.members || []).map(x => x.id).find(x => x !== myId)) || {};
        const who = conv.is_group ? `Group chat "${conv.title || 'untitled'}"` : `Private chat with ${other.display_name} @${other.username}`;
        S().reports.push({ id: ctx.uid(), reporter_id: myId, status: 'open', created_at: now(), reason, details: details || null, post_id: null, comment_id: null, message_id: null, excerpt: (who + (lines.length ? `\n${lines.length} message${lines.length > 1 ? 's' : ''} shared:\n` + lines.join('\n') : '\n(No messages were shared.)')).slice(0, 4000) }); save();
      },
      async dmUrls(paths) { return Object.fromEntries(paths.map(p => [p, p])); },
      live(cid, onMsg, onTyping) { listeners[cid] = { onMsg, onTyping }; return { realtime: true, typing() { }, close() { delete listeners[cid]; } }; },
      // ---- blocking, muting, reposts
      async blocks() { return S().blocks.filter(b => b.blocker_id === myId).map(b => b.blocked_id); },
      async mutes() { return S().mutes.filter(b => b.muter_id === myId).map(b => b.muted_id); },
      async block(id, on) { const s = S(); s.blocks = s.blocks.filter(b => !(b.blocker_id === myId && b.blocked_id === id)); if (on) { s.blocks.push({ blocker_id: myId, blocked_id: id, created_at: now() }); s.follows = s.follows.filter(f => !((f.follower_id === myId && f.followee_id === id) || (f.follower_id === id && f.followee_id === myId))); } save(); },
      async mute(id, on) { const s = S(); s.mutes = s.mutes.filter(b => !(b.muter_id === myId && b.muted_id === id)); if (on) s.mutes.push({ muter_id: myId, muted_id: id, created_at: now() }); save(); },
      async repost(p, on) { const s = S(); s.reposts = s.reposts.filter(r => !(r.user_id === myId && r.post_id === p.id)); if (on) { s.reposts.push({ user_id: myId, post_id: p.id, created_at: now() }); notify(p.author_id, myId, 'repost', p.id); } save(); },
      async repostsBy(ids, before) { return S().reposts.filter(r => ids.includes(r.user_id) && (!before || r.created_at < before)).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, PAGE).map(r => ({ ...r, user: author(r.user_id) })); },
      async urls(paths) { return Object.fromEntries(paths.map(p => [p, p])); },
    };
  }

  // Sample chats for the demo: one with a colleague, a request from someone you don't follow, and a group
  function seedChats(c) {
    if (c.seededDM) return;
    c.seededDM = true;
    const t = h => new Date(Date.now() - h * 36e5).toISOString();
    const me_ = ctx.sess.email;
    if (!c.profiles.some(p => p.id === 'sana@demo.roar')) c.profiles.push({ id: 'sana@demo.roar', username: 'dr.sana', display_name: 'Dr. Sana Iqbal', stage: 'MD resident, year 1', institution: 'Demo Regional Cancer Centre', bio: 'New to radiation oncology. Gynae and brachy.', avatar_path: null, created_at: t(200) });
    const conv = (id, is_group, title, key) => { c.convs.push({ id, is_group, title, dm_key: key, created_by: me_, created_at: t(50), last_message_at: t(50) }); return id; };
    const mem = (cid, u, o = {}) => c.conv_members.push({ conversation_id: cid, user_id: u, role: 'member', status: 'active', muted: false, last_read_at: t(0.5), cleared_at: null, joined_at: t(50), ...o });
    const msg = (cid, u, h, body, o = {}) => { const m = { id: ctx.uid(), conversation_id: cid, sender_id: u, kind: 'text', body, image_path: null, post_id: null, reply_to: null, created_at: t(h), edited_at: null, deleted: false, ...o }; c.dms.push(m); const cv = c.convs.find(x => x.id === cid); if (cv && m.created_at > cv.last_message_at) cv.last_message_at = m.created_at; return m; };
    const k = conv(ctx.uid(), false, null, [me_, 'kabir@demo.roar'].sort().join(':'));
    mem(k, me_, { role: 'admin', last_read_at: t(3) }); mem(k, 'kabir@demo.roar', { last_read_at: t(2.9) });
    const sbrt = c.posts.find(p => /Lung SBRT/.test(p.title || ''));
    msg(k, me_, 6, 'Hi Kabir, could you share how you contour the proximal bronchial tree for central SBRT?');
    const a = msg(k, 'kabir@demo.roar', 5.5, 'Sure! I follow the RTOG 0813 definition: from 2 cm above the carina down to the lobar bronchi.');
    if (sbrt) msg(k, 'kabir@demo.roar', 5.4, 'This is the case from Monday:', { post_id: sbrt.id });
    msg(k, me_, 3, 'Perfect, thank you 🙏', { reply_to: a.id });
    c.dm_reactions.push({ message_id: a.id, user_id: me_, emoji: '❤️', created_at: t(3) });
    msg(k, 'kabir@demo.roar', 1.2, 'Also, Contour Club is on head and neck nodes this Thursday. Coming?');
    const r = conv(ctx.uid(), false, null, [me_, 'sana@demo.roar'].sort().join(':'));
    mem(r, 'sana@demo.roar', { role: 'admin', last_read_at: t(2) }); mem(r, me_, { status: 'request', last_read_at: '1970-01-01T00:00:00Z' });
    msg(r, 'sana@demo.roar', 2, "Hello! I'm a first-year resident. Could I ask you a few questions about preparing for the brachytherapy posting?");
    const g = conv(ctx.uid(), true, 'Contour Club: Head & Neck', null);
    mem(g, me_, { role: 'admin', last_read_at: t(4) }); mem(g, 'riya@demo.roar', { last_read_at: t(0.6) }); mem(g, 'kabir@demo.roar', { last_read_at: t(0.6) });
    c.dms.push({ id: ctx.uid(), conversation_id: g, sender_id: me_, kind: 'system', body: 'You created the group "Contour Club: Head & Neck"', image_path: null, post_id: null, reply_to: null, created_at: t(48), edited_at: null, deleted: false });
    msg(g, 'riya@demo.roar', 26, 'Uploading the anonymised oropharynx case tonight. Level II to IV, both sides.');
    msg(g, 'kabir@demo.roar', 25, 'Great. Shall we use the 2013 consensus guidelines for the nodal levels?');
    msg(g, me_, 24, "Yes, and let's compare everyone's CTV60 on Thursday.");
    msg(g, 'riya@demo.roar', 0.8, 'Case is up. See you all at 8 pm!');
    ctx.Demo.save();
  }


  // Sample conversations so the demo community isn't empty
  function seedDemo(c) {
    if (c.seeded2) return;
    c.seeded2 = true;
    const art = (h1, h2, label) => { try { const cv = document.createElement('canvas'); cv.width = 720; cv.height = 720; const g = cv.getContext('2d'); const gr = g.createLinearGradient(0, 0, 720, 720); gr.addColorStop(0, `hsl(${h1} 60% 32%)`); gr.addColorStop(1, `hsl(${h2} 70% 55%)`); g.fillStyle = gr; g.fillRect(0, 0, 720, 720);
      g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; for (let r = 60; r < 330; r += 55) { g.beginPath(); g.ellipse(360, 380, r * 1.15, r, 0, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(255,255,255,.9)'; g.font = '600 46px Inter, sans-serif'; g.fillText(label, 40, 80); return cv.toDataURL('image/jpeg', 0.7); } catch (e) { return null; } };
    const t = h => new Date(Date.now() - h * 36e5).toISOString();
    const f = (ctx.Demo.s.founders || []).find(x => x.founder_id === 'FC-02') || (ctx.Demo.s.founders || [])[0];
    const add = p => { if (!c.profiles.some(x => x.id === p.id)) c.profiles.push({ bio: null, institution: null, stage: null, avatar_path: null, created_at: t(400), ...p }); };
    if (f) add({ id: f.email, username: slug(f.username || f.email.split('@')[0]), display_name: f.name || 'ROAR Founder', bio: "Founders' Council, ROAR. Ask me about #ROARsurvey and the Contour Club.", stage: 'Founder' });
    add({ id: 'riya@demo.roar', username: 'dr.riya', display_name: 'Dr. Riya Menon', stage: 'MD resident, year 3', institution: 'Demo Medical College', bio: 'Head and neck, brachy, and too much coffee.', avatar_path: art(330, 20, 'RM') });
    add({ id: 'kabir@demo.roar', username: 'kabir.sbrt', display_name: 'Dr. Kabir Rao', stage: 'Senior resident', institution: 'Demo Cancer Centre', bio: 'SBRT nerd. Planning, QA and #contouring tips.', avatar_path: art(200, 250, 'KR') });
    const fid = f ? f.email : 'riya@demo.roar';
    const P = (o) => { const p = { id: ctx.uid(), title: null, link_url: null, image_paths: [], kind: 'general', topic: 'general', poll: null, quote_of: null, pinned: false, accepted_comment_id: null, hidden: false, hidden_reason: null, edited_at: null, ...o }; p.hashtags = extractTags((p.title || '') + ' ' + p.body); c.posts.push(p); return p; };
    const welcome = c.posts.find(p => /Welcome to ROAR Community/.test(p.title || ''));
    if (welcome) Object.assign(welcome, { pinned: true, topic: 'general', hashtags: [] }); else P({ author_id: fid, created_at: t(90), pinned: true, title: 'Welcome to ROAR Community', body: 'A space for radiation oncology residents and young consultants across India to ask questions, share articles and discuss cases.\n\nBe kind, cite your sources, and never post anything that could identify a patient. #ROAR' });
    const q1 = P({ author_id: 'riya@demo.roar', created_at: t(5), kind: 'question', topic: 'palliative', title: 'Single 8 Gy or 20 Gy in 5 for painful bone mets?', body: 'Unit protocol says 8 Gy single for most uncomplicated bone mets, but some consultants still prefer 20/5. What do you follow and why? #bonemets #palliativeRT', poll: { options: ['8 Gy × 1', '20 Gy / 5', '30 Gy / 10', 'Depends on the case'], ends_at: new Date(Date.now() + 2 * 864e5).toISOString() } });
    const pics = [art(210, 260, 'PTV'), art(160, 200, 'OAR'), art(20, 45, 'DVH')].filter(Boolean);
    const p2 = P({ author_id: 'kabir@demo.roar', created_at: t(9), kind: 'case', topic: 'sbrt', title: 'Lung SBRT: central tumour planning', body: 'Anonymised plan from this week: 60 Gy in 8 fractions for a central lesion. Swipe for the PTV, organs at risk and the DVH. How would you handle the proximal bronchial tree? #SBRT #contouring', image_paths: pics });
    P({ author_id: fid, created_at: t(26), kind: 'news', topic: 'research', title: 'National survey of radiation oncology residents', body: "ROAR's first national survey is being finalised. It covers training, duty hours, stipends and wellbeing. Tag what you'd like us to ask. #ROARsurvey" });
    P({ author_id: 'riya@demo.roar', created_at: t(3), kind: 'general', topic: 'contouring', body: 'This is exactly what I needed before my viva. Thanks @kabir.sbrt! #contouring', quote_of: p2.id });
    const c1 = { id: ctx.uid(), post_id: q1.id, parent_id: null, author_id: 'kabir@demo.roar', body: '8 Gy single for uncomplicated mets. Same pain relief, fewer visits, slightly more retreatment. Fractionate for neuropathic pain or cord compression.', created_at: t(4), hidden: false };
    const c2 = { id: ctx.uid(), post_id: q1.id, parent_id: c1.id, author_id: 'riya@demo.roar', body: 'Thanks. What about long bones with a high fracture risk?', created_at: t(3.5), hidden: false };
    const c3 = { id: ctx.uid(), post_id: q1.id, parent_id: c2.id, author_id: 'kabir@demo.roar', body: 'Get an ortho opinion first (Mirels score). Post-op RT is usually 20/5.', created_at: t(3.2), hidden: false };
    c.comments.push(c1, c2, c3);
    c.comment_votes.push({ comment_id: c1.id, user_id: 'riya@demo.roar', value: 1, created_at: t(3) });
    q1.accepted_comment_id = c1.id;
    c.likes.push({ post_id: p2.id, user_id: 'riya@demo.roar', created_at: t(8) }, { post_id: q1.id, user_id: 'kabir@demo.roar', created_at: t(4) });
    c.poll_votes.push({ post_id: q1.id, user_id: 'kabir@demo.roar', option: 0, created_at: t(4) }, { post_id: q1.id, user_id: 'riya@demo.roar', option: 3, created_at: t(4) });
    c.follows.push({ follower_id: 'riya@demo.roar', followee_id: 'kabir@demo.roar', created_at: t(30) });
    const s1 = art(280, 330, 'Contour Club'), s2 = art(30, 60, 'Tumour board');
    if (s1) c.stories.push({ id: ctx.uid(), author_id: 'kabir@demo.roar', image_path: s1, caption: 'Contour Club tonight, 8 pm. Bring your head and neck cases!', created_at: t(2), expires_at: new Date(Date.now() + 20 * 36e5).toISOString() });
    if (s2) c.stories.push({ id: ctx.uid(), author_id: 'riya@demo.roar', image_path: s2, caption: 'Tumour board prep 📚', created_at: t(1), expires_at: new Date(Date.now() + 22 * 36e5).toISOString() });
    ctx.Demo.save();
  }

  // ------------------------------------------------------------------ shared loading
  async function decorate(posts) {
    const need = [...new Set(posts.flatMap(p => [p.author_id, p.quoted && p.quoted.author_id]).filter(id => id && !cache.badges[id]))];
    const polls = posts.filter(p => p.poll).map(p => p.id);
    const [b, pr] = await Promise.all([need.length ? D.badges(need) : {}, D.pollResults(polls)]);
    Object.assign(cache.badges, b);
    posts.forEach(p => { p.pollRes = pr[p.id] || null; cache.posts.set(p.id, p); });
    return posts;
  }
  const engagement = p => (p.nlikes || 0) + 2 * (p.ncomments || 0) + 3 * (p.nquotes || 0);
  function rankHot(ps) {
    const t = Date.now();
    const score = p => (cache.following.has(p.author_id) ? 1.4 : 1) * (engagement(p) + 1) / Math.pow((t - new Date(p.created_at)) / 36e5 + 2, 1.35);
    return ps.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || score(b) - score(a));
  }
  async function loadPosts(mode, o, before) {
    let ps;
    if (mode === 'hot') ps = rankHot(await D.posts({ ...o, since: daysAgo(45), limit: 100 })).slice(0, 40);
    else if (mode === 'top') ps = (await D.posts({ ...o, since: daysAgo(7), limit: 100 })).sort((a, b) => engagement(b) - engagement(a)).slice(0, 40);
    else ps = await D.posts({ ...o, before });
    if (!o.author) ps = ps.filter(p => !cache.blocked.has(p.author_id) && !cache.muted.has(p.author_id));
    return decorate(ps);
  }

  // ------------------------------------------------------------------ entry
  // Badges, stories, poll results and trending tags are extras: a page without one of them is still worth showing
  const EXTRAS = { badges: () => ({}), pollResults: () => ({}), trending: () => [], stories: () => cache.stories || [] };
  function layer() {
    const d = ctx.LIVE ? liveLayer(ctx.sb) : demoLayer();
    for (const k in EXTRAS) { const f = d[k].bind(d); d[k] = (...a) => ctx.soft(f(...a), EXTRAS[k]); }
    return d;
  }
  // Your profile, the people you follow, mute or block, and the stories: needed by every page here
  let keptAt = 0, changes = 0;
  async function account() {
    keptAt = Date.now(); const n = changes;
    let r;
    try { r = await Promise.all([D.myProfile(), D.followingIds(), D.stories(), D.blocks().catch(() => []), D.mutes().catch(() => [])]); }
    catch (e) { keptAt = 0; throw e; }
    if (n !== changes) return;   // you followed or blocked someone while this was on its way
    const [p, fol, st, bl, mu] = r;
    me = p;
    cache.following = new Set(fol);
    cache.blocked = new Set(bl); cache.muted = new Set(mu);
    cache.stories = st;
    cache.storyAuthors = new Set(st.map(s => s.author_id));
  }
  async function view(c, route) {
    ctx = c;
    myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || layer();
    const [what, arg] = route;
    if (!ctx.quick || !me || me.id !== myId || Date.now() - keptAt > 12e4) await account().catch(e => { if (!me || me.id !== myId) throw e; ctx.missing(); });
    else if (Date.now() - keptAt > 3e4) account().catch(() => { });   // moving about: what is known is shown at once, and read again for the next page
    stopChat();
    if (!me) return setupView(false);
    shareMe();
    if (what === 'edit') return setupView(true);
    if (what === 'p' && arg) return postView(arg);
    if (what === 'u' && arg) { if (state.profileTab === 'saved') state.profileTab = 'grid'; return profileView(decodeURIComponent(arg)); }
    if (what === 'saved') {
      state.profileTab = 'saved';
      shell('saved', `${head('Saved posts', 'Only you can see these', '#community')}<div id="cx-pbody"></div><div id="cx-more"></div>`);
      return profileTab(me, [], true);
    }
    if (what === 't' && arg) return topicView(arg);
    if (what === 'tag' && arg) return tagView(decodeURIComponent(arg).toLowerCase());
    if (what === 'explore') return exploreView();
    if (what === 'notifications') return notificationsView();
    if (what === 'messages') return messagesView(arg ? decodeURIComponent(arg) : null);
    return homeView();
  }

  // ------------------------------------------------------------------ app shell: left rail, centre, right rail, phone tab bar
  function shell(active, center) {
    const nav = (key, href, label, icon) => `<a href="${href}" class="cx-nav${active === key ? ' on' : ''}"${active === key ? ' aria-current="page"' : ''}>${ic(icon)}<span>${label}</span>${key === 'notifications' ? '<b class="cx-dot" data-unread hidden></b>' : key === 'messages' ? '<b class="cx-dot" data-dmunread hidden></b>' : ''}</a>`;
    root().innerHTML = `<div class="cx">
      <nav class="cx-rail" aria-label="Community">
        <a class="cx-brand" href="#community"><img class="cx-logo" src="../favicon.svg" alt=""><span>Community</span></a>
        ${nav('home', '#community', 'Home', 'home')}
        ${nav('explore', '#community/explore', 'Explore', 'explore')}
        ${nav('notifications', '#community/notifications', 'Notifications', 'bell')}
        ${nav('messages', '#community/messages', 'Messages', 'send')}
        ${nav('saved', '#community/saved', 'Saved', 'bookmark')}
        ${nav('partners', '#community/partners', 'Study together', 'clock')}
        ${nav('treat', '#community/treat', 'How we treat', 'dose')}
        ${nav('meet', '#community/meet', 'Meet-ups', 'place')}
        ${nav('groups', '#community/groups', 'Groups', 'users')}
        ${nav('ama', '#community/ama', 'Ask an expert', 'comment')}
        ${nav('directory', '#community/directory', 'Directory', 'search')}
        ${nav('profile', '#community/u/' + esc(me.username), 'Profile', 'user')}
        <button type="button" class="cx-post-btn" data-compose>${ic('plus')}<span>Post</span></button>
        <a class="cx-mecard" href="#community/u/${esc(me.username)}">${avatar(me, 'sm')}<span><b>${esc(me.display_name)}</b><small>@${esc(me.username)}</small></span></a>
      </nav>
      <section class="cx-center" id="cx-center">${center}</section>
      <aside class="cx-right" id="cx-right" aria-label="Trending and suggestions"></aside>
      ${tabbar(active)}
    </div>`;
    root().querySelectorAll('[data-compose]').forEach(b => b.addEventListener('click', () => compose({ topic: shell.topic })));
    const center_ = $('#cx-center');
    center_.addEventListener('click', onCenterClick);
    refreshDmBadge();
    if (active !== 'notifications') D.unread().then(n => root().querySelectorAll('[data-unread]').forEach(d => { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; })).catch(() => { });
    if (active !== 'messages' && !phone()) rightRail().catch(e => console.warn(e));
    hydrate(root().querySelector('.cx-rail')); if (root().querySelector('.cx-tabbar')) hydrate(root().querySelector('.cx-tabbar'));
    window.scrollTo({ top: 0 });
    return center_;
  }
  // The bar at the foot on a narrow window where phone.js isn't running (its own bar serves every page of My ROAR)
  const phone = () => { const P = window.ROAR_PHONE; return P && P.on ? P : null; };
  const tabbar = active => phone() ? '' : `<nav class="cx-tabbar" aria-label="Community">
      <a href="#community" class="${active === 'home' ? 'on' : ''}" aria-label="Home">${ic('home')}</a>
      <a href="#community/explore" class="${active === 'explore' ? 'on' : ''}" aria-label="Explore">${ic('explore')}</a>
      <button type="button" class="cx-tab-post" data-compose aria-label="New post">${ic('plus')}</button>
      <a href="#community/notifications" class="${active === 'notifications' ? 'on' : ''}" aria-label="Notifications">${ic('bell')}<b class="cx-dot" data-unread hidden></b></a>
      <a href="#community/messages" class="${active === 'messages' ? 'on' : ''}" aria-label="Messages">${ic('send')}<b class="cx-dot" data-dmunread hidden></b></a>
      <a href="#community/u/${esc(me.username)}" class="${active === 'profile' ? 'on' : ''}" aria-label="Profile">${avatar(me, 'xs', false)}</a>
    </nav>`;
  async function mountBar(box, c) {
    if (phone()) return;
    ctx = c; myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || layer();
    me = me || await D.myProfile();
    if (!me || !box.isConnected) return;
    box.innerHTML = tabbar('explore');
    box.querySelector('[data-compose]').addEventListener('click', () => compose({}));
    refreshDmBadge(); hydrate(box);
    D.unread().then(n => box.querySelectorAll('[data-unread]').forEach(d => { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; })).catch(() => { });
  }
  // Phones: a sheet that rises from the foot of the screen, with a list to choose from
  function sheet(title, items) {
    const d = dialog('cx-dialog cx-sheet', `<div><h2 id="cx-sheet-h">${title}</h2>${items.map((it, i) => `<button type="button" data-i="${i}"${it.on ? ' class="on" aria-current="true"' : ''}>${it.svg || ''}<span><b>${it.label}</b>${it.sub ? `<small>${it.sub}</small>` : ''}</span>${it.on ? ic('check') : ''}</button>`).join('')}</div>`);
    d.setAttribute('aria-labelledby', 'cx-sheet-h');
    d.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => { d.close(); items[+b.dataset.i].run(); }));
  }
  // The header's account menu, opened from your own profile (the header has no photo button in Community on phones)
  const accountSheet = () => sheet('Your account', [...document.querySelectorAll('.acct-menu [role="menuitem"]')].filter(x => !/My profile/.test(x.textContent))
    .map(x => ({ label: esc(x.textContent.trim()), svg: x.querySelector('svg').outerHTML, run: () => x.click() })));
  const head = (title, sub, backHref) => `<header class="cx-head">${backHref ? `<a class="cx-back" href="${backHref}" aria-label="Back">${ic('back')}</a>` : ''}<div><h1>${title}</h1>${sub ? `<small>${sub}</small>` : ''}</div></header>`;

  async function rightRail() {
    const box = $('#cx-right'); if (!box) return;
    const [tr, people] = await Promise.all([D.trending(), D.people({ limit: 30 })]);
    const sugg = people.filter(p => p.id !== myId && !cache.following.has(p.id)).slice(0, 3);
    const nb = sugg.filter(p => !cache.badges[p.id]).map(p => p.id);
    if (nb.length) Object.assign(cache.badges, await D.badges(nb));
    box.innerHTML = `<div class="cx-rcol">
      <button type="button" class="btn btn-primary cx-new" id="cx-new">${ic('plus')}New post</button>
      <form class="cx-search" role="search" id="cx-rsearch">${ic('search')}<input type="search" placeholder="Search Community" aria-label="Search Community" value="${esc(state.q)}"></form>
      <section class="cx-card"><h2>Trending</h2>
        ${tr.length ? tr.slice(0, 6).map((t, i) => `<a class="cx-trend" href="#community/tag/${esc(t.tag)}"><small>${i + 1} · Trending in ROAR</small><b>#${esc(t.tag)}</b><small>${plural(Number(t.n), 'post')}</small></a>`).join('') : '<p class="muted cx-pad">Hashtags you use in posts show up here. Try #contouring.</p>'}
      </section></div><div class="cx-rcol">
      ${sugg.length ? `<section class="cx-card"><h2>Who to follow</h2>${sugg.map(personRow).join('')}<a class="cx-more" href="#community/explore">Show more</a></section>` : ''}
      <section class="cx-card"><h2>Topics</h2><div class="cx-topic-cloud">${TOPICS.slice(1, 11).map(t => topicChip(t[0])).join('')}</div><a class="cx-more" href="#community/explore">All topics</a></section>
      <details class="cx-card cx-rules"><summary>${ic('shield')} Community guidelines</summary>
        <ul><li><b>Protect patients.</b> No names, faces, hospital numbers, dates of birth or anything else that could identify a patient.</li>
        <li><b>Respect everyone:</b> seniors, peers and other specialties. Disagree with ideas, not people.</li>
        <li><b>Cite sources.</b> Link the trial or guideline you're quoting.</li>
        <li><b>No advertising</b> without the Founders' Council's approval.</li></ul>
        <p class="muted">Only signed-in ROAR accounts can see Community. The Founders' Council reviews reports.</p></details></div>`;
    box.querySelector('#cx-new').addEventListener('click', () => compose({ topic: shell.topic }));
    box.querySelector('#cx-rsearch').addEventListener('submit', e => { e.preventDefault(); state.q = e.target.querySelector('input').value.trim(); go('#community/explore'); });
    wireFollow(box);
    hydrate(box);
  }
  function personRow(p) {
    const f = cache.following.has(p.id);
    return `<div class="cx-person"><a href="#community/u/${esc(p.username)}">${avatar(p, 'sm')}</a><a class="cx-pname" href="#community/u/${esc(p.username)}"><b>${esc(p.display_name)}</b>${badges(cache.badges[p.id])}<small>@${esc(p.username)}${p.stage ? ' · ' + esc(p.stage) : ''}</small></a>
      ${p.id === myId ? '' : `<button type="button" class="cx-follow${f ? ' on' : ''}" data-follow="${esc(p.id)}">${f ? 'Following' : 'Follow'}</button>`}</div>`;
  }
  function wireFollow(scope) {
    scope.querySelectorAll('[data-follow]').forEach(b => b.addEventListener('click', async e => {
      e.stopPropagation();
      const id = b.dataset.follow, on = !cache.following.has(id);
      const show = on => { on ? cache.following.add(id) : cache.following.delete(id); document.querySelectorAll(`[data-follow="${CSS.escape(id)}"]`).forEach(x => { x.classList.toggle('on', on); x.textContent = on ? 'Following' : 'Follow'; }); };   // also in a list that is open above the page
      changes++; show(on);
      try { await D.follow(id, on); const el = b.dataset.counts && $('#cx-nfollowers'); if (el) { el.dataset.n = +el.dataset.n + (on ? 1 : -1); el.textContent = num(+el.dataset.n); } } catch (err) { show(!on); ctx.fail(err); }
    }));
  }

  // One account for the whole site: the header on every page shows this name and picture
  async function thumbOf(url) {
    const blob = await (await fetch(url)).blob();
    const u = URL.createObjectURL(blob);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = u; });
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const s = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext('2d').drawImage(img, (img.naturalWidth - s) / 2, (img.naturalHeight - s) / 2, s, s, 0, 0, 96, 96);
      return c.toDataURL('image/jpeg', 0.82);
    } finally { URL.revokeObjectURL(u); }
  }
  async function shareMe() {
    try {
      let prev = JSON.parse(localStorage.getItem('roar-me') || '{}') || {};
      if (prev.email !== ctx.sess.email) prev = { email: ctx.sess.email };
      Object.assign(prev, { name: me.display_name, username: me.username });
      if (ctx.isFounder) prev.founder = true;
      if (!me.avatar_path) { delete prev.avatar; delete prev.avatarPath; }
      else if (prev.avatarPath !== me.avatar_path || !prev.avatar) {
        const url = (await D.urls([me.avatar_path]))[me.avatar_path];
        if (url) { prev.avatar = await thumbOf(url); prev.avatarPath = me.avatar_path; }
      }
      localStorage.setItem('roar-me', JSON.stringify(prev));
      if (window.ROAR_ACCOUNT) window.ROAR_ACCOUNT.refresh();
    } catch (e) { console.warn(e); }
  }

  // ------------------------------------------------------------------ profile setup / edit
  function setupView(editing) {
    const p = me || {};
    const sess = ctx.sess;
    const fd = '@' + (ctx.cfg.founderLoginDomain || 'founders.roar.invalid');
    const suggest = slug(sess.email.endsWith(fd) ? sess.email.split('@')[0] : (sess.name || sess.email.split('@')[0]));
    let avBlob = null, avPreview = null;
    const form = `
      <form class="cx-card cx-setup pform" id="cm-prof" novalidate>
        ${editing ? '' : `<div class="cx-setup-hero"><img class="cx-logo big" src="../favicon.svg" alt=""><h1>Join ROAR Community</h1><p>Ask questions, share articles and cases, follow colleagues, and post stories, with radiation oncology residents and young consultants across India. Only signed-in ROAR accounts can see it.</p></div>`}
        <div class="cm-av-edit">
          <button type="button" class="cx-av-pick" id="cm-av-pick" aria-label="Choose a profile picture"><span id="cm-av-prev">${avatar(me ? p : { display_name: sess.name || sess.email }, 'xl', false)}</span><span class="cx-av-cam">${ic('image')}</span></button>
          <div><b>Profile picture</b><p class="muted" style="font-size:.86rem;margin:4px 0 8px">A clear photo of you. We crop it to a square and remove location data from the file.${ctx.isFounder ? " <b>As a member of the Founders' Council, your picture is also shown on the public website wherever the founders are listed.</b>" : ''}</p>
            ${p.avatar_path ? '<button type="button" class="linklike" id="cm-av-rm">Remove picture</button>' : ''}<p class="msg" id="cm-av-msg" role="status"></p></div>
        </div>
        ${editing ? `<div class="cx-cvx">${coverHtml(p, ctx.isFounder)}<div><b>Cover</b><button type="button" class="linklike" id="cm-cv">Change cover</button></div></div>` : ''}
        <div class="row">
          <div><label for="cm-name">Display name</label><input id="cm-name" required minlength="2" maxlength="80" value="${esc(p.display_name || sess.name || '')}" placeholder="Dr. Your Name"></div>
          <div><label for="cm-user">Username</label><div class="cm-at"><span>@</span><input id="cm-user" required pattern="[a-z0-9._]{3,30}" maxlength="30" value="${esc(p.username || suggest)}" autocapitalize="none" spellcheck="false"></div>
            <small class="muted">3–30 characters: lowercase letters, numbers, dots and underscores.</small></div>
        </div>
        <div class="row">
          <div><label for="cm-stage">Stage of training</label><input id="cm-stage" maxlength="80" value="${esc(p.stage || '')}" placeholder="e.g. MD resident, year 2"></div>
          <div><label for="cm-inst">Institution</label><input id="cm-inst" maxlength="200" value="${esc(p.institution || '')}" placeholder="Optional"></div>
        </div>
        <div class="row one"><div><label for="cm-dm">Who can message you</label><select id="cm-dm">
          <option value="everyone"${(p.dm_policy || 'everyone') === 'everyone' ? ' selected' : ''}>Any ROAR member (people you don't follow arrive as requests)</option>
          <option value="following"${p.dm_policy === 'following' ? ' selected' : ''}>Only people I follow</option>
          <option value="nobody"${p.dm_policy === 'nobody' ? ' selected' : ''}>No one can start a new chat with me</option></select></div></div>
        <div class="row one"><div><label for="cm-bio">Bio</label><textarea id="cm-bio" maxlength="500" rows="3" placeholder="Interests, sites you treat, what you'd like to learn or share. #hashtags and @mentions work here.">${esc(p.bio || '')}</textarea></div></div>
        <div class="cx-form-actions">${editing ? `<a class="btn btn-glass small" href="#community/u/${esc(p.username)}">Cancel</a>` : ''}<button class="btn btn-primary" type="submit">${editing ? 'Save profile' : 'Create my profile'}</button></div>
        <p class="msg" id="cm-msg" role="status"></p>
      </form>`;
    if (editing) shell('profile', head('Edit profile', '', '#community/u/' + esc(p.username)) + form); else root().innerHTML = `<div class="cx-solo">${form}</div>`;
    const msg = (t, k) => { const m = $('#cm-msg'); m.textContent = t; m.className = 'msg ' + (k || ''); };
    const userIn = $('#cm-user');
    userIn.addEventListener('input', () => { userIn.value = userIn.value.toLowerCase().replace(/[^a-z0-9._]/g, ''); });
    $('#cm-av-pick').addEventListener('click', async () => {
      const [f] = await pickFiles(false); if (!f) return;
      const am = $('#cm-av-msg'); am.className = 'msg'; am.textContent = 'Preparing the photo…';
      try {
        avBlob = await shrink(f, 640, true, 0.88);
        if (avPreview) URL.revokeObjectURL(avPreview);
        avPreview = URL.createObjectURL(avBlob);
        $('#cm-av-prev').innerHTML = `<span class="cm-av xl"><img alt="" src="${avPreview}"></span>`;
        am.className = 'msg ok'; am.textContent = 'Looks good. Press Save below to keep it.';
      } catch (err) { avBlob = null; am.className = 'msg err'; am.textContent = err.message; }
    });
    const cv = $('#cm-cv'); if (cv) { cv.addEventListener('click', () => coverSheet(ctx.isFounder)); wireCover(root(), p, ctx.isFounder); }
    const rm = $('#cm-av-rm');
    if (rm) rm.addEventListener('click', () => { avBlob = 'remove'; $('#cm-av-prev').innerHTML = `<span class="cm-av xl">${esc(initials($('#cm-name').value))}</span>`; rm.remove(); });
    $('#cm-prof').addEventListener('submit', async e => {
      e.preventDefault();
      if (!e.target.reportValidity()) return;
      const username = userIn.value.trim();
      if (!USERNAME_RE.test(username)) return msg('Usernames use 3–30 lowercase letters, numbers, dots or underscores.', 'err');
      try {
        msg(avBlob && avBlob !== 'remove' ? 'Uploading your photo…' : 'Saving…');
        if (await D.usernameTaken(username)) return msg(`@${username} is taken. Try another.`, 'err');
        changes++; me = await D.saveProfile({ username, display_name: $('#cm-name').value.trim(), stage: $('#cm-stage').value.trim() || null, institution: $('#cm-inst').value.trim() || null, bio: $('#cm-bio').value.trim() || null, dm_policy: $('#cm-dm').value }, avBlob);
        shareMe();
        ctx.toast(editing ? 'Profile saved' : 'Welcome to ROAR Community');
        go(editing ? '#community/u/' + me.username : '#community');
      } catch (err) { msg(/duplicate|unique/i.test(err.message) ? `@${username} is taken. Try another.` : err.message, 'err'); }
    });
    hydrate();
  }

  // ------------------------------------------------------------------ home
  async function homeView() {
    shell.topic = null;
    const TABS = [['foryou', 'For you', 'flame'], ['following', 'Following', 'users'], ['latest', 'Latest', 'clock'], ['top', 'Top<i> this week</i>', 'trophy']];
    const SHOW = [['all', 'Everything'], ['question', 'Questions'], ['open', 'Needs an answer'], ['case', 'Cases']];
    if (!SHOW.some(s => s[0] === state.show)) state.show = 'all';
    const only = state.show === 'all' ? {} : state.show === 'open' ? { kind: 'question', open: true } : { kind: state.show };
    const c = shell('home', `
      <header class="cx-head cx-head-tabs"><h1>Community</h1>
        <div class="cx-tabs" role="tablist">${TABS.map(([k, l, i]) => `<button type="button" role="tab" data-home="${k}" aria-selected="${state.home === k}" class="${state.home === k ? 'on' : ''}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
        <button type="button" class="cx-filter${state.show === 'all' ? '' : ' on'}" id="cx-filter" aria-label="Filter posts" aria-haspopup="dialog">${ic('filter')}</button></header>
      ${state.show === 'all' ? '' : `<p class="cx-showing">Showing: <b>${SHOW.find(x => x[0] === state.show)[1]}</b><button type="button" class="linklike" data-show="all">Show everything</button></p>`}
      <div class="cx-stories" id="cx-stories" aria-label="Stories"></div>
      <div class="cx-quick" data-act="compose">${avatar(me, 'md', false)}<span class="cx-qtext">Ask a question or share a case</span>
        <i>${ic('image')}${ic('poll')}</i></div>
      <div class="cx-now" id="cx-now" hidden></div>
      ${!me.avatar_path && !pref('nophoto', '') ? `<div class="cx-nudge" id="cx-nudge">${avatar(me, 'md', false)}<span><b>Add a profile photo</b><small>Colleagues recognise you faster.${cache.badges[myId] && cache.badges[myId].founder ? ' As a founder, it also appears on the About page.' : ''}</small></span><a class="btn btn-primary small" href="#community/edit">Add photo</a><button type="button" class="cx-icon-btn" id="cx-nudge-x" aria-label="Not now">${ic('x')}</button></div>` : ''}
      <div class="cx-show" role="group" aria-label="Show">${SHOW.map(([k, l]) => `<button type="button" class="chip${state.show === k ? ' on' : ''}" data-show="${k}" aria-pressed="${state.show === k}">${l}</button>`).join('')}</div>
      <div id="cx-feed" class="cx-feed"></div><div id="cx-more"></div>`);
    const nx = $('#cx-nudge-x'); if (nx) nx.addEventListener('click', () => { setPref('nophoto', '1'); $('#cx-nudge').remove(); });
    drawStories();
    hydrate(c);   // your own photo in the "Ask a question" row
    if (window.ROAR_TOGETHER) window.ROAR_TOGETHER.nowInto($('#cx-now'), ctx, 3);   // who is studying, whose case is open, who is going (together.js)
    const ABOUT = { all: 'Every post', question: 'Posts asking something', open: 'Questions with no accepted answer yet', case: 'Case discussions' };
    $('#cx-filter').addEventListener('click', () => sheet('Show', SHOW.map(([k, l]) => ({ label: l, sub: ABOUT[k], on: state.show === k, run: () => { state.show = k; homeView(); } }))));
    c.querySelectorAll('[data-show]').forEach(b => b.addEventListener('click', () => { state.show = b.dataset.show; homeView(); }));
    c.querySelectorAll('[data-home]').forEach(b => b.addEventListener('click', () => { state.home = b.dataset.home; setPref('home', state.home); homeView(); }));
    await feedInto($('#cx-feed'), $('#cx-more'), async before => {
      if (state.home === 'foryou') return loadPosts('hot', only);
      if (state.home === 'top') return loadPosts('top', only);
      if (state.home === 'following') return !cache.following.size ? [] : only.kind ? loadPosts('new', { ...only, authors: [...cache.following, myId] }, before) : followingFeed(before);
      return loadPosts('new', only, before);
    }, state.home === 'latest' || state.home === 'following', state.home === 'following' && !cache.following.size
      ? `<div class="cx-empty">${ic('users', 'big')}<h2>Follow people to fill this feed</h2><p>Posts from people you follow appear here, newest first.</p><a class="btn btn-primary small" href="#community/explore">Find people</a></div>` : state.show === 'open' ? `<div class="cx-empty">${ic('check', 'big')}<h2>Every question here has an answer</h2><p>Ask your own, or look at all questions.</p><button type="button" class="btn btn-primary small" data-act="compose">Ask a question</button></div>` : null);
  }

  // Following: posts by people you follow, plus what they reposted (Twitter), newest first
  async function followingFeed(before) {
    const [own, reps] = await Promise.all([loadPosts('new', { authors: [...cache.following, myId] }, before), D.repostsBy([...cache.following], before).catch(() => [])]);
    const have = new Set(own.map(p => p.id));
    const need = [...new Set(reps.map(r => r.post_id).filter(id => !have.has(id)))];
    const extra = need.length ? await decorate((await D.posts({ ids: need, limit: need.length })).filter(p => !cache.blocked.has(p.author_id) && !cache.muted.has(p.author_id))) : [];
    const byId = new Map([...own, ...extra].map(p => [p.id, p]));
    const items = own.map(p => ({ p, at: p.created_at }));
    reps.forEach(r => { const p = byId.get(r.post_id); if (p && !have.has(r.post_id) && !items.some(i => i.p.id === p.id)) items.push({ p: { ...p, repostedBy: r.user, _at: r.created_at }, at: r.created_at }); });
    return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, PAGE).map(i => i.p);
  }
  async function feedInto(box, more, loader, paged, emptyHtml) {
    box.innerHTML = skeleton(3);
    const first = await loader();
    box.innerHTML = '';
    if (!first.length) { box.innerHTML = emptyHtml || `<div class="cx-empty">${ic('comment', 'big')}<h2>Nothing here yet</h2><p>Be the first to start the conversation.</p><button type="button" class="btn btn-primary small" data-act="compose">Write a post</button></div>`; return; }
    const append = ps => {
      const tmp = document.createElement('div'); tmp.innerHTML = ps.map(p => postCard(p)).join('');
      const nodes = [...tmp.children]; nodes.forEach(n => box.appendChild(n));
      nodes.forEach(wireMedia); hydrate(box);
    };
    append(first);
    let last = first;
    const btn = () => {
      more.innerHTML = paged && last.length === PAGE ? '<button type="button" class="btn btn-glass wide" id="cx-load">Show older posts</button>' : (first.length > 3 ? '<p class="cx-end">You\'re all caught up</p>' : '');
      const b = more.querySelector('#cx-load');
      if (b) b.addEventListener('click', async () => { b.disabled = true; b.textContent = 'Loading…'; try { last = await loader(last[last.length - 1]._at || last[last.length - 1].created_at); append(last); btn(); } catch (e) { ctx.fail(e); b.disabled = false; } });
    };
    btn();
  }
  const rowsWait = n => `<div class="cx-rwait" role="status"><span class="sr-only">Loading</span>${'<div class="cx-skel"><span class="cm-av"></span><span><i class="cx-sk-line"></i><i class="cx-sk-line"></i></span></div>'.repeat(n)}</div>`;   // a list of people or chats
  const skeleton = n => Array.from({ length: n }, () => '<div class="cx-post cx-skel"><div class="cx-ph"><span class="cm-av"></span><span class="cx-sk-line" style="width:40%"></span></div><span class="cx-sk-line"></span><span class="cx-sk-line" style="width:80%"></span><span class="cx-sk-line" style="width:60%"></span></div>').join('');

  // ------------------------------------------------------------------ stories (Instagram)
  function drawStories() {
    const box = $('#cx-stories'); if (!box) return;
    const groups = storyGroups();
    const s = seen.get();
    const mine = groups.find(g => g.author.id === myId);
    const others = groups.filter(g => g.author.id !== myId).sort((a, b) => (a.items.every(i => s.has(i.id)) ? 1 : 0) - (b.items.every(i => s.has(i.id)) ? 1 : 0));
    box.innerHTML = `<button type="button" class="cx-story mine" data-story="${mine ? esc(myId) : ''}" aria-label="${mine ? 'View your story' : 'Add to your story'}">
        <span class="cx-sring${mine ? '' : ' none'}">${avatar(me, 'lg', false)}</span><span class="cx-splus" data-add-story>${ic('plus')}</span><small>Your story</small></button>
      ${others.map(g => `<button type="button" class="cx-story${g.items.every(i => s.has(i.id)) ? ' seen' : ''}" data-story="${esc(g.author.id)}"><span class="cx-sring">${avatar(g.author, 'lg', false)}</span><small>${esc(g.author.username)}</small></button>`).join('')}`;
    box.querySelectorAll('[data-story]').forEach(b => b.addEventListener('click', e => {
      if (e.target.closest('[data-add-story]') || !b.dataset.story) return addStory();
      const order = [...(mine ? [mine] : []), ...others];
      openStories(order, order.findIndex(g => g.author.id === b.dataset.story));
    }));
    hydrate(box);
  }
  function storyGroups() {
    const m = new Map();
    (cache.stories || []).forEach(s => { if (!s.author) return; if (!m.has(s.author_id)) m.set(s.author_id, { author: s.author, items: [] }); m.get(s.author_id).items.push(s); });
    return [...m.values()];
  }
  async function addStory() {
    const [f] = await pickFiles(false); if (!f) return;
    let blob; try { blob = await shrink(f, ctx.LIVE ? 1440 : 900, false, ctx.LIVE ? 0.85 : 0.72); } catch (e) { return ctx.fail(e); }
    const url = URL.createObjectURL(blob);
    const d = dialog('cx-dialog cx-story-new', `<form method="dialog">
      <header class="cx-dhead"><button value="cancel" class="cx-icon-btn" aria-label="Cancel" formnovalidate>${ic('x')}</button><h2>New story</h2><span></span></header>
      <div class="cx-story-prev"><img alt="" src="${url}"><input id="cx-scap" maxlength="200" placeholder="Add a caption…" aria-label="Caption"></div>
      <p class="muted cx-pad" style="font-size:.84rem;margin:0">Stories disappear after 24 hours. Never share anything that could identify a patient.</p>
      <footer class="cx-dfoot"><span class="spacer"></span><button value="share" class="btn btn-primary small">Share to story</button></footer></form>`);
    d.addEventListener('close', async () => {
      if (d.returnValue === 'share') {
        try { await D.addStory(blob, d.querySelector('#cx-scap').value.trim()); ctx.toast('Added to your story'); ctx.rerender(); } catch (e) { ctx.fail(e); }
      }
      URL.revokeObjectURL(url);
    });
  }
  function openStories(groups, gi) {
    if (gi < 0 || !groups.length) return;
    let si = 0, timer = null, paused = false, t0 = 0, elapsed = 0;
    const DUR = 6000;
    const d = document.createElement('dialog'); d.className = 'cx-sviewer'; document.body.appendChild(d);
    const close = () => { clearTimeout(timer); cancelAnimationFrame(raf); d.close(); };
    let raf = 0;
    const draw = () => {
      const g = groups[gi], s = g.items[si];
      seen.add([s.id]);
      const own = s.author_id === myId;
      d.innerHTML = `<div class="cx-sv">
        <div class="cx-sv-bars">${g.items.map((x, i) => `<span><i style="width:${i < si ? 100 : 0}%"></i></span>`).join('')}</div>
        <div class="cx-sv-top"><a href="#community/u/${esc(g.author.username)}" class="cx-sv-who">${avatar(g.author, 'sm', false)}<b>${esc(g.author.display_name)}</b><small>${ago(s.created_at)}</small></a>
          <span class="spacer"></span>${own || ctx.isFounder ? `<button class="cx-icon-btn" data-sdel aria-label="Delete story">${ic('trash')}</button>` : ''}<button class="cx-icon-btn" data-sclose aria-label="Close">${ic('x')}</button></div>
        <img class="cx-sv-img" alt="${esc(s.caption || 'Story')}" data-path="${esc(s.image_path)}">
        ${s.caption ? `<p class="cx-sv-cap">${richText(s.caption)}</p>` : ''}
        <button class="cx-sv-nav prev" aria-label="Previous"></button><button class="cx-sv-nav next" aria-label="Next"></button>
      </div>`;
      hydrate(d);
      d.querySelector('[data-sclose]').onclick = close;
      d.querySelector('.cx-sv-who').onclick = close;
      const del = d.querySelector('[data-sdel]');
      if (del) del.onclick = async () => { if (!confirm('Delete this story?')) return; try { await D.deleteStory(s); close(); ctx.toast('Story deleted'); ctx.rerender(); } catch (e) { ctx.fail(e); } };
      d.querySelector('.prev').onclick = () => step(-1);
      d.querySelector('.next').onclick = () => step(1);
      const v = d.querySelector('.cx-sv');
      v.onpointerdown = e => { if (e.target.closest('button,a')) return; paused = true; };
      v.onpointerup = v.onpointercancel = () => { paused = false; };
      elapsed = 0; t0 = performance.now(); tick();
    };
    const tick = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(ts => {
        if (!d.open) return;
        if (paused) { t0 = ts - elapsed; } else elapsed = ts - t0;
        const bar = d.querySelectorAll('.cx-sv-bars i')[si]; if (bar) bar.style.width = Math.min(100, elapsed / DUR * 100) + '%';
        if (elapsed >= DUR) step(1); else tick();
      });
    };
    const step = k => {
      si += k;
      if (si >= groups[gi].items.length) { gi++; si = 0; }
      else if (si < 0) { gi--; si = gi >= 0 ? groups[gi].items.length - 1 : 0; }
      if (gi < 0) { gi = 0; si = 0; }
      if (gi >= groups.length) return close();
      draw();
    };
    d.addEventListener('keydown', e => { if (e.key === 'ArrowRight') step(1); if (e.key === 'ArrowLeft') step(-1); });
    d.addEventListener('close', () => { cancelAnimationFrame(raf); d.remove(); drawStories(); });
    d.showModal(); draw();
  }

  // ------------------------------------------------------------------ a post card
  function postCard(p, full) {
    const a = p.author || { display_name: 'Former member', username: '' };
    const b = cache.badges[p.author_id];
    const long = !full && p.body.length > 480;
    const body = long ? p.body.slice(0, 400).replace(/\s+\S*$/, '') + '…' : p.body;
    const imgs = p.image_paths || [];
    const answered = p.kind === 'question' && p.accepted_comment_id;
    return `<article class="cx-post${full ? ' full' : ''}${p.hidden ? ' is-hidden' : ''}" data-id="${esc(p.id)}"${full ? '' : ' data-open'}>
      ${p.repostedBy ? `<div class="cx-pinned cx-rp">${ic('quote')}<a href="#community/u/${esc(p.repostedBy.username)}">${p.repostedBy.id === myId ? 'You' : esc(p.repostedBy.display_name)}</a> reposted</div>` : ''}
      ${p.pinned ? `<div class="cx-pinned">${ic('pin')}Pinned by the Founders' Council</div>` : ''}
      ${p.hidden ? `<div class="notice warn" style="margin:0 0 12px">Hidden by the Founders' Council${p.hidden_reason ? ': ' + esc(p.hidden_reason) : ''}. Only the author and the founders can see it.</div>` : ''}
      <header class="cx-ph">
        <a href="#community/u/${esc(a.username)}" class="cx-ph-av" tabindex="-1" aria-hidden="true">${avatar(a, 'md')}</a>
        <div class="cx-ph-who"><a href="#community/u/${esc(a.username)}" class="cx-name">${esc(a.display_name)}</a>${badges(b)}
          <div class="cx-ph-sub"><span>@${esc(a.username)}</span> · <a href="#community/p/${esc(p.id)}" title="${esc(ctx.fmtTime(p.created_at))}">${ago(p.created_at)}</a>${p.edited_at ? ' · edited' : ''}</div></div>
        <button type="button" class="cx-icon-btn" data-act="menu" aria-label="More options">${ic('more')}</button>
      </header>
      <div class="cx-flair">${topicChip(p.topic)}${p.kind !== 'general' ? `<span class="cx-kind k-${esc(p.kind)}">${esc(KIND[p.kind] || p.kind)}</span>` : ''}${answered ? `<span class="cx-answered">${ic('check')}Answered</span>` : ''}</div>
      ${p.title ? `<h3 class="cx-title">${full ? esc(p.title) : `<a href="#community/p/${esc(p.id)}">${esc(p.title)}</a>`}</h3>` : ''}
      <div class="cx-body${full ? ' big' : ''}">${richText(body)}${long ? ` <a href="#community/p/${esc(p.id)}" class="cx-more-link">Show more</a>` : ''}</div>
      ${p.contours && imgs.length === 2 ? contourView(imgs) : imgs.length ? carousel(imgs) : ''}
      ${p.poll ? pollHtml(p) : ''}
      ${p.quoted ? quoteCard(p.quoted) : ''}
      ${ownPage(p.link_url) || window.ROAR_RICH.player(p.link_url, p.title) || (safeUrl(p.link_url) ? `<a class="cx-linkcard" href="${safeUrl(p.link_url)}" target="_blank" rel="noopener nofollow ugc">${ic('link')}<span><b>${esc(p.link_url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0])}</b><small>${esc(p.link_url.replace(/^https?:\/\/(www\.)?/i, '').slice(0, 90))}</small></span></a>` : '')}
      <footer class="cx-acts">
        <button type="button" class="cx-act like${p.liked ? ' on' : ''}" data-act="like" aria-pressed="${!!p.liked}" aria-label="Like">${ic('heart', p.liked ? 'fill' : '')}<span>${p.nlikes ? num(p.nlikes) : ''}</span></button>
        <a class="cx-act" href="#community/p/${esc(p.id)}" aria-label="${p.kind === 'question' ? 'Answers' : 'Comments'}">${ic('comment')}<span>${p.ncomments ? num(p.ncomments) : ''}</span></a>
        <button type="button" class="cx-act rp${p.reposted ? ' on' : ''}" data-act="repost" aria-label="Repost or quote" aria-pressed="${!!p.reposted}">${ic('quote')}<span>${(p.nreposts || 0) + (p.nquotes || 0) ? num((p.nreposts || 0) + (p.nquotes || 0)) : ''}</span></button>
        <button type="button" class="cx-act" data-act="send" aria-label="Send in a message">${ic('send')}</button>
        <span class="spacer"></span>
        <button type="button" class="cx-act save${p.saved ? ' on' : ''}" data-act="save" aria-pressed="${!!p.saved}" aria-label="${p.saved ? 'Remove from saved' : 'Save'}">${ic('bookmark', p.saved ? 'fill' : '')}</button>
        ${p.author_id === myId || p.hidden ? '' : FX.bellHTML(p.watched)}
      </footer>
      ${!full && p.ncomments ? `<a class="cx-viewall" href="#community/p/${esc(p.id)}">View ${p.ncomments === 1 ? 'the' : 'all ' + p.ncomments} ${p.kind === 'question' ? (p.ncomments === 1 ? 'answer' : 'answers') : (p.ncomments === 1 ? 'comment' : 'comments')}</a>` : ''}
    </article>`;
  }
  // A case with the plain slice and the same slice contoured: one picture with a switch
  function contourView(imgs) {
    return `<div class="cx-car cx-cont"><div class="cx-car-track"><div class="cx-slide" data-act="media" data-i="0"><img alt="Scan without contours" loading="lazy" data-path="${esc(imgs[0])}"><img class="cx-over" alt="Scan with contours" loading="lazy" data-path="${esc(imgs[1])}"></div></div>
      <button type="button" class="cx-switch" role="switch" aria-checked="false" data-act="contours"><i aria-hidden="true"></i>Contours</button><span class="cx-burst" aria-hidden="true">${ic('heart', 'fill')}</span></div>`;
  }
  function carousel(imgs) {
    return `<div class="cx-car${imgs.length > 1 ? ' multi' : ''}">
      <div class="cx-car-track" tabindex="0" aria-label="${imgs.length} photo${imgs.length > 1 ? 's' : ''}">${imgs.map((src, i) => `<div class="cx-slide" data-act="media" data-i="${i}"><img alt="Photo ${i + 1} of ${imgs.length}" loading="lazy" data-path="${esc(src)}"></div>`).join('')}</div>
      ${imgs.length > 1 ? `<span class="cx-car-n">1/${imgs.length}</span><button type="button" class="cx-car-btn prev" aria-label="Previous photo" hidden>${ic('chevl')}</button><button type="button" class="cx-car-btn next" aria-label="Next photo">${ic('chevr')}</button>
        <div class="cx-dots">${imgs.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}
      <span class="cx-burst" aria-hidden="true">${ic('heart', 'fill')}</span>
    </div>`;
  }
  function wireMedia(scope) {
    scope.querySelectorAll('.cx-car').forEach(car => {
      const tr = car.querySelector('.cx-car-track'); const n = tr.children.length;
      if (n < 2) return;
      const upd = () => { const i = Math.round(tr.scrollLeft / tr.clientWidth); car.querySelectorAll('.cx-dots i').forEach((d, k) => d.classList.toggle('on', k === i)); car.querySelector('.cx-car-n').textContent = `${i + 1}/${n}`; car.querySelector('.prev').hidden = i === 0; car.querySelector('.next').hidden = i === n - 1; };
      tr.addEventListener('scroll', () => { cancelAnimationFrame(tr._r); tr._r = requestAnimationFrame(upd); }, { passive: true });
      car.querySelector('.prev').addEventListener('click', e => { e.stopPropagation(); tr.scrollBy({ left: -tr.clientWidth, behavior: 'smooth' }); });
      car.querySelector('.next').addEventListener('click', e => { e.stopPropagation(); tr.scrollBy({ left: tr.clientWidth, behavior: 'smooth' }); });
    });
  }
  function quoteCard(q) {
    if (q.missing) return '<div class="cx-quote muted">This post is unavailable.</div>';
    const a = q.author || { display_name: 'Former member', username: '' };
    const img = (q.image_paths || [])[0];
    return `<a class="cx-quote" href="#community/p/${esc(q.id)}">
      <span class="cx-quote-head">${avatar(a, 'xs', false)}<b>${esc(a.display_name)}</b>${badges(cache.badges[q.author_id])}<small>@${esc(a.username)} · ${ago(q.created_at)}</small></span>
      <span class="cx-quote-body">${img ? `<img alt="" data-path="${esc(img)}">` : ''}<span>${q.title ? `<b>${esc(q.title)}</b> ` : ''}${esc(String(q.body).slice(0, 220))}${q.body.length > 220 ? '…' : ''}</span></span></a>`;
  }
  function pollHtml(p) {
    const r = p.pollRes || { counts: p.poll.options.map(() => 0), total: 0, mine: null };
    const ended = p.poll.ends_at && new Date(p.poll.ends_at) < new Date();
    const voted = r.mine !== null && r.mine !== undefined;
    const showRes = voted || ended || p.author_id === myId;
    const max = Math.max(...r.counts, 0);
    return `<div class="cx-poll" data-poll="${esc(p.id)}">
      ${p.poll.options.map((o, i) => showRes
        ? `<div class="cx-poll-row${r.counts[i] === max && max ? ' lead' : ''}${r.mine === i ? ' mine' : ''}"><i style="width:${r.total ? Math.round(r.counts[i] / r.total * 100) : 0}%"></i><span>${esc(o)}${r.mine === i ? ` ${ic('check')}` : ''}</span><b>${r.total ? Math.round(r.counts[i] / r.total * 100) : 0}%</b></div>`
        : `<button type="button" class="cx-poll-opt" data-act="vote" data-opt="${i}">${esc(o)}</button>`).join('')}
      <small class="muted">${plural(r.total, 'vote')}${p.poll.ends_at ? ' · ' + left(p.poll.ends_at) : ''}${!showRes ? ' · Results show after you vote' : ''}</small>
    </div>`;
  }

  // One click handler for every card in the centre column
  let tapT = 0, tapTimer = null;
  async function onCenterClick(e) {
    const t = e.target;
    if (t.closest('[data-act="compose"]')) return compose({ topic: shell.topic, kind: t.closest('[data-act="compose"]').dataset.kind });
    const card = t.closest('.cx-post'); if (!card) return;
    const p = cache.posts.get(card.dataset.id); if (!p) return;
    const act = t.closest('[data-act]');
    if (!act) {
      if (card.hasAttribute('data-open') && !t.closest('a, button, input, textarea, .cx-car, .cx-poll, .cx-quote') && !String(getSelection())) go('#community/p/' + p.id);
      return;
    }
    const a = act.dataset.act;
    if (a === 'like') return toggleLike(p, card);
    if (a === 'save') return toggleSave(p, card);
    if (a === 'watch') return toggleWatch(p, act);
    if (a === 'quote') return compose({ quote: p, topic: p.topic });
    if (a === 'share') return share(p);
    if (a === 'send') return sendPostDialog(p);
    if (a === 'repost') return menu(act, [
      { icon: 'quote', label: p.reposted ? 'Undo repost' : 'Repost', run: () => toggleRepost(p, card) },
      { icon: 'edit', label: 'Quote post', run: () => compose({ quote: p, topic: p.topic }) },
    ]);
    if (a === 'menu') return postMenu(p, act, card);
    if (a === 'vote') { try { await D.votePoll(p.id, +act.dataset.opt); const res = await D.pollResults([p.id]); p.pollRes = res[p.id]; card.querySelector('.cx-poll').outerHTML = pollHtml(p); } catch (err) { ctx.fail(err); } return; }
    if (a === 'contours') { const on = act.getAttribute('aria-checked') !== 'true', box = act.closest('.cx-cont'); act.setAttribute('aria-checked', on); box.classList.toggle('on', on); box.querySelector('.cx-slide').dataset.i = on ? 1 : 0; return; }
    if (a === 'media') {   // Instagram: double-tap to like, single tap to view
      const nowT = Date.now();
      if (nowT - tapT < 320) { clearTimeout(tapTimer); tapT = 0; burst(act.closest('.cx-car')); if (!p.liked) toggleLike(p, card); return; }
      tapT = nowT; clearTimeout(tapTimer);
      tapTimer = setTimeout(() => lightbox(card, +act.dataset.i), 320);
    }
  }
  function burst(car) { const b = car && car.querySelector('.cx-burst'); if (!b) return; b.classList.remove('go'); void b.offsetWidth; b.classList.add('go'); }
  async function toggleLike(p, card) {
    const on = !p.liked; p.liked = on; p.nlikes = Math.max(0, (p.nlikes || 0) + (on ? 1 : -1));
    const btn = card.querySelector('.cx-act.like');
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.querySelector('svg').classList.toggle('fill', on); btn.querySelector('span').textContent = p.nlikes ? num(p.nlikes) : '';
    if (on) { btn.classList.remove('pop'); void btn.offsetWidth; btn.classList.add('pop'); }
    try { await D.like(p, on); } catch (e) { ctx.fail(e); }
  }
  async function toggleRepost(p, card) {
    const on = !p.reposted; p.reposted = on; p.nreposts = Math.max(0, (p.nreposts || 0) + (on ? 1 : -1));
    const btn = card.querySelector('.cx-act.rp'); const n = (p.nreposts || 0) + (p.nquotes || 0);
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.querySelector('span').textContent = n ? num(n) : '';
    try { await D.repost(p, on); ctx.toast(on ? 'Reposted to your followers' : 'Repost removed'); } catch (e) { ctx.fail(e); }
  }
  async function toggleSave(p, card) {
    const on = !p.saved; p.saved = on;
    const btn = card.querySelector('.cx-act.save');
    btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); btn.querySelector('svg').classList.toggle('fill', on);
    try { await D.save(p, on); ctx.toast(on ? 'Saved. Find it under Saved.' : 'Removed from saved'); } catch (e) { ctx.fail(e); }
  }
  // "Notify me": hear about new answers and comments on somebody else's post (schema PART 38)
  async function toggleWatch(p, btn) {
    const on = !p.watched; p.watched = on; FX.bell(btn, on);
    try { await D.watch(p, on); if (!btn.querySelector('.bell-t').offsetWidth) ctx.toast(on ? "You'll be notified about new replies" : 'Notifications off for this post'); }
    catch (e) { p.watched = !on; FX.bell(btn, !on); ctx.fail(e); }
  }
  async function share(p) {
    const url = postUrl(p.id);
    try {
      if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ title: p.title || 'ROAR Community', url }); return; }
      await navigator.clipboard.writeText(url); ctx.toast('Link copied. Only signed-in ROAR accounts can open it.');
    } catch (e) { if (e && e.name !== 'AbortError') prompt('Copy this link:', url); }
  }
  function menu(anchor, items) {
    document.querySelectorAll('.cx-menu').forEach(m => m.remove());
    const m = document.createElement('div'); m.className = 'cx-menu'; m.setAttribute('role', 'menu');
    m.innerHTML = items.filter(Boolean).map((it, i) => `<button type="button" role="menuitem" data-i="${i}" class="${it.danger ? 'danger' : ''}">${ic(it.icon)}${esc(it.label)}</button>`).join('');
    document.body.appendChild(m);
    const r = anchor.getBoundingClientRect();
    m.style.top = (window.scrollY + r.bottom + 6) + 'px';
    m.style.left = Math.max(8, Math.min(window.scrollX + r.right - m.offsetWidth, window.scrollX + document.documentElement.clientWidth - m.offsetWidth - 8)) + 'px';
    const list = items.filter(Boolean);
    const off = e => { if (!m.contains(e.target)) close(); };
    const key = e => { if (e.key === 'Escape') close(); };
    const close = () => { m.remove(); document.removeEventListener('pointerdown', off, true); document.removeEventListener('keydown', key); anchor.focus(); };
    m.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; close(); list[+b.dataset.i].run(); });
    setTimeout(() => { document.addEventListener('pointerdown', off, true); document.addEventListener('keydown', key); }, 0);
    m.querySelector('button').focus();
  }
  function postMenu(p, anchor, card) {
    const own = p.author_id === myId, F = ctx.isFounder;
    menu(anchor, [
      { icon: 'copy', label: 'Copy link', run: () => share(p) },
      { icon: 'send', label: 'Send in a message', run: () => sendPostDialog(p) },
      own && !p.hidden && { icon: 'edit', label: 'Edit post', run: () => compose({ edit: p }) },
      own && !p.hidden && { icon: 'pin', label: me.pinned_post_id === p.id ? 'Unpin from your profile' : 'Pin to your profile', run: async () => { try { const v = me.pinned_post_id === p.id ? null : p.id; await D.pinToProfile(v); me.pinned_post_id = v; ctx.toast(v ? 'Pinned to the top of your profile' : 'Unpinned'); } catch (e) { ctx.fail(e); } } },
      { icon: 'bookmark', label: p.saved ? 'Remove from saved' : 'Save', run: () => toggleSave(p, card) },
      !own && { icon: 'users', label: (cache.following.has(p.author_id) ? 'Unfollow @' : 'Follow @') + (p.author ? p.author.username : ''), run: async () => { const on = !cache.following.has(p.author_id); on ? cache.following.add(p.author_id) : cache.following.delete(p.author_id); try { await D.follow(p.author_id, on); ctx.toast(on ? 'Following' : 'Unfollowed'); } catch (e) { ctx.fail(e); } } },
      F && { icon: 'pin', label: p.pinned ? 'Unpin' : 'Pin to the top', run: async () => { try { await D.updatePost(p.id, { pinned: !p.pinned }); ctx.toast(p.pinned ? 'Unpinned' : 'Pinned'); ctx.rerender(); } catch (e) { ctx.fail(e); } } },
      F && { icon: p.hidden ? 'eye' : 'eyeoff', label: p.hidden ? 'Unhide' : 'Hide (moderation)', run: async () => { let reason = null; if (!p.hidden) { reason = prompt('Reason shown to the author (optional):', 'Under review'); if (reason === null) return; } try { await D.setHidden('posts', p.id, !p.hidden, reason); ctx.toast(p.hidden ? 'Visible again' : 'Hidden'); ctx.rerender(); } catch (e) { ctx.fail(e); } } },
      (own || F) && { icon: 'trash', label: 'Delete', danger: true, run: async () => { if (!confirm(own ? 'Delete this post? This cannot be undone.' : "Delete this member's post permanently? Hiding it is usually enough.")) return; try { await D.deletePost(p); ctx.toast('Post deleted'); if (card.classList.contains('full')) go('#community'); else card.remove(); } catch (e) { ctx.fail(e); } } },
      !own && p.author && { icon: 'mute', label: (cache.muted.has(p.author_id) ? 'Unmute @' : 'Mute @') + p.author.username, run: async () => { try { const on = !cache.muted.has(p.author_id); await setMute({ id: p.author_id, display_name: p.author.display_name }, on); if (on && !card.classList.contains('full')) removeAuthor(p.author_id); } catch (e) { ctx.fail(e); } } },
      !own && p.author && { icon: 'block', label: 'Block @' + p.author.username, danger: true, run: async () => { if (!confirm(`Block ${p.author.display_name}? They won't be able to follow you, message you or comment on your posts, and you won't see their posts.`)) return; try { await setBlock({ id: p.author_id, display_name: p.author.display_name }, true); if (card.classList.contains('full')) go('#community'); else removeAuthor(p.author_id); } catch (e) { ctx.fail(e); } } },
      !own && { icon: 'flag', label: 'Report', danger: true, run: () => reportDialog({ post_id: p.id }) },
    ]);
  }
  function removeAuthor(id) {
    root().querySelectorAll('.cx-post').forEach(x => { const q = cache.posts.get(x.dataset.id); if (q && q.author_id === id) x.remove(); });
  }

  function dialog(cls, html) {
    const d = document.createElement('dialog'); d.className = cls; d.innerHTML = html;
    d.addEventListener('click', e => { if (e.target === d) d.close('cancel'); });
    d.addEventListener('close', () => setTimeout(() => d.remove(), 0));
    document.body.appendChild(d); d.showModal(); hydrate(d);
    return d;
  }
  function lightbox(card, i) {
    const imgs = [...card.querySelectorAll('.cx-slide img')].map(x => x.src).filter(Boolean);
    if (!imgs.length) return;
    let k = Math.min(i, imgs.length - 1);
    const d = dialog('cm-lightbox', '');
    const draw = () => {
      d.innerHTML = `<img alt="Photo ${k + 1} of ${imgs.length}" src="${imgs[k]}">${imgs.length > 1 ? `<button class="cm-lb prev" aria-label="Previous">‹</button><button class="cm-lb next" aria-label="Next">›</button>` : ''}<button class="cm-lb close" aria-label="Close">×</button>`;
      d.querySelector('.close').onclick = () => d.close();
      if (imgs.length > 1) { d.querySelector('.prev').onclick = () => { k = (k + imgs.length - 1) % imgs.length; draw(); }; d.querySelector('.next').onclick = () => { k = (k + 1) % imgs.length; draw(); }; }
    };
    draw();
    d.addEventListener('keydown', e => { if (imgs.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) { k = (k + (e.key === 'ArrowRight' ? 1 : imgs.length - 1)) % imgs.length; draw(); } });
  }
  function reportDialog(target) {
    const d = dialog('cx-dialog', `<form method="dialog" class="pform cx-pad2">
      <h2>Report ${target.message ? 'this message' : target.comment_id ? 'this comment' : 'this post'}</h2>
      <p class="muted" style="margin:0 0 14px;font-size:.9rem">${target.message ? "The Founders' Council will see a copy of this one message, not the rest of the chat. The sender isn't told who reported." : "Only the Founders' Council sees reports. The author isn't told who reported."}</p>
      <div class="cm-reasons">${REASONS.map((r, i) => `<label><input type="radio" name="r" value="${esc(r)}"${i === 0 ? ' checked' : ''}> ${esc(r)}</label>`).join('')}</div>
      <label for="cm-rdet" style="margin-top:12px">Anything else? (optional)</label>
      <textarea id="cm-rdet" rows="3" maxlength="1000"></textarea>
      <div class="cx-form-actions"><button value="cancel" class="btn btn-glass small" formnovalidate>Cancel</button><button value="send" class="btn btn-primary small">Send report</button></div>
    </form>`);
    d.addEventListener('close', async () => {
      if (d.returnValue !== 'send') return;
      if (target.message) { try { await D.reportMessage(target.message, d.querySelector('[name="r"]:checked').value, d.querySelector('#cm-rdet').value.trim() || null); ctx.toast("Thanks. The Founders' Council will review it."); } catch (e) { ctx.fail(e); } return; }
      try { await D.report({ ...target, reason: d.querySelector('[name="r"]:checked').value, details: d.querySelector('#cm-rdet').value.trim() || null }); ctx.toast("Thanks. The Founders' Council will review it."); } catch (e) { ctx.fail(e); }
    });
  }

  // ------------------------------------------------------------------ composer (Twitter-style dialog)
  function compose(o = {}) {
    const blobs = [];
    const E = o.edit || null;
    if (E) o.topic = E.topic;
    let kind = E ? E.kind : o.kind || (o.quote ? 'general' : 'question'), pollOn = false;
    const topics = TOPICS.map(t => `<option value="${t[0]}"${(o.topic || 'general') === t[0] ? ' selected' : ''}>${esc(t[1])}</option>`).join('');
    const d = dialog('cx-dialog cx-compose', `<form method="dialog" novalidate>
      <header class="cx-dhead"><button value="cancel" class="cx-icon-btn" aria-label="Close" formnovalidate>${ic('x')}</button><h2>${E ? 'Edit post' : o.quote ? 'Quote post' : 'New post'}</h2><span></span></header>
      <div class="cx-cbody">
        <div class="cx-cside">${avatar(me, 'md', false)}</div>
        <div class="cx-cmain">
          <div class="cx-crow"><label class="cx-select">${ic('hash')}<select id="cx-topic" aria-label="Topic">${topics}</select></label>
            <div class="cm-kinds" role="radiogroup" aria-label="Type of post">${KINDS.map(([k, l]) => `<label><input type="radio" name="cx-kind" value="${k}"${k === kind ? ' checked' : ''}><span>${l}</span></label>`).join('')}</div></div>
          <input id="cx-title" class="cx-ctitle" maxlength="200" placeholder="Title (optional)" aria-label="Title">
          <textarea id="cx-text" class="cx-ctext" rows="4" maxlength="10000" placeholder="${o.quote ? 'Add your thoughts…' : "What's your question? Add the site, stage and what you've considered."}" aria-label="Post"></textarea>
          ${o.quote ? quoteCard(o.quote) : ''}
          <div class="cm-thumbs" id="cx-thumbs"></div>
          <label class="cm-consent" id="cx-contl" hidden><input type="checkbox" id="cx-cont"><span>Photo 2 is the same slice as photo 1 with the contours drawn. Readers get a switch to show or hide them.</span></label>
          <div class="cx-pollb" id="cx-pollb" hidden>
            <div id="cx-popts">${[0, 1].map(i => `<input class="cx-popt" maxlength="60" placeholder="Choice ${i + 1}" aria-label="Choice ${i + 1}">`).join('')}</div>
            <div class="cx-crow"><button type="button" class="linklike" id="cx-padd">+ Add a choice</button><span class="spacer"></span>
              <label class="cx-select small">${ic('clock')}<select id="cx-plen" aria-label="Poll length"><option value="1">1 day</option><option value="3" selected>3 days</option><option value="7">1 week</option></select></label>
              <button type="button" class="linklike" id="cx-prm">Remove poll</button></div>
          </div>
          <input id="cx-link" type="url" class="cx-clink" placeholder="Paste a link: a paper, a guideline, or a YouTube video (it plays in the post)" aria-label="Link" hidden>
          <label class="cm-consent" id="cx-consent" hidden><input type="checkbox" id="cx-ok"><span>I confirm nothing in this post or its photos can identify a patient: no names, faces, hospital or ID numbers, dates of birth, or burned-in scan details.</span></label>
          <p class="msg" id="cx-cmsg" role="status"></p>
        </div>
      </div>
      <footer class="cx-dfoot">
        <button type="button" class="cx-icon-btn accent" id="cx-addimg" aria-label="Add photos" title="Photos (up to 4)">${ic('image')}</button>
        <button type="button" class="cx-icon-btn accent" id="cx-addpoll" aria-label="Add a poll" title="Poll">${ic('poll')}</button>
        <button type="button" class="cx-icon-btn accent" id="cx-addlink" aria-label="Add a link" title="Link or YouTube video">${ic('link')}</button>
        <span class="spacer"></span><span class="cx-count" id="cx-count"></span>
        ${FX.foldHTML('Post', { w: 100, id: 'cx-send', value: 'post' })}
      </footer></form>`);
    const q = s => d.querySelector(s);
    d.querySelector('form').addEventListener('submit', e => { if (!e.submitter || e.submitter.value !== 'cancel') e.preventDefault(); });   // Enter in a field must not close the dialog
    const msg = (t, k) => { const m = q('#cx-cmsg'); m.textContent = t; m.className = 'msg ' + (k || ''); };
    const text = q('#cx-text');
    const DRAFT = 'roar-cm-draft';
    if (!E && !o.quote) {
      try { const dr = JSON.parse(localStorage.getItem(DRAFT) || 'null'); if (dr && (dr.body || dr.title)) { q('#cx-title').value = dr.title || ''; text.value = dr.body || ''; setTimeout(() => msg('Your unsent draft is back.'), 0); } } catch (e) { }
      const keep = () => { try { const b = text.value.trim(), ti = q('#cx-title').value.trim(); if (b || ti) localStorage.setItem(DRAFT, JSON.stringify({ title: ti, body: text.value })); else localStorage.removeItem(DRAFT); } catch (e) { } };
      text.addEventListener('input', keep); q('#cx-title').addEventListener('input', keep);
    }
    if (E) {
      q('#cx-title').value = E.title || ''; text.value = E.body || '';
      if (E.link_url) { q('#cx-link').value = E.link_url; q('#cx-link').hidden = false; }
      ['#cx-addimg', '#cx-addpoll'].forEach(s => { q(s).hidden = true; });
      FX.fold(q('#cx-send')).label('Save');
      if ((E.image_paths || []).length || E.poll) q('#cx-thumbs').innerHTML = '<p class="muted" style="font-size:.86rem;margin:0">Photos and polls can\'t be changed after posting.</p>';
    }
    const grow = () => { text.style.height = 'auto'; text.style.height = Math.min(text.scrollHeight, 420) + 'px'; const n = text.value.length; q('#cx-count').textContent = n > 8000 ? `${10000 - n}` : ''; };
    text.addEventListener('input', grow); setTimeout(() => text.focus(), 30);
    const sync = () => {
      kind = (q('[name="cx-kind"]:checked') || {}).value || 'general';
      q('#cx-consent').hidden = !(blobs.length || kind === 'case' || (E && (E.image_paths || []).length));
      q('#cx-contl').hidden = !(kind === 'case' && blobs.length === 2);
      q('#cx-addimg').disabled = pollOn || blobs.length >= 4; q('#cx-addpoll').disabled = !!blobs.length;
    };
    d.querySelectorAll('[name="cx-kind"]').forEach(r => r.addEventListener('change', sync));
    const drawThumbs = () => {
      q('#cx-thumbs').innerHTML = blobs.map((b, i) => `<span class="cm-thumb"><img alt="" src="${b.url}"><button type="button" data-i="${i}" aria-label="Remove photo ${i + 1}">×</button></span>`).join('');
      q('#cx-thumbs').querySelectorAll('button').forEach(x => x.addEventListener('click', () => { URL.revokeObjectURL(blobs[x.dataset.i].url); blobs.splice(+x.dataset.i, 1); drawThumbs(); sync(); }));
    };
    q('#cx-addimg').addEventListener('click', async () => {
      const files = await pickFiles(true);
      for (const f of files) {
        if (blobs.length >= 4) { msg('You can add up to 4 photos.', 'err'); break; }
        try { const b = await shrink(f, ctx.LIVE ? 1600 : 900, false, ctx.LIVE ? 0.85 : 0.72); b.url = URL.createObjectURL(b); blobs.push(b); } catch (err) { msg(err.message, 'err'); }
      }
      drawThumbs(); sync();
    });
    q('#cx-addpoll').addEventListener('click', () => { pollOn = true; q('#cx-pollb').hidden = false; q('.cx-popt').focus(); sync(); });
    q('#cx-prm').addEventListener('click', () => { pollOn = false; q('#cx-pollb').hidden = true; sync(); });
    q('#cx-padd').addEventListener('click', () => { const n = d.querySelectorAll('.cx-popt').length; if (n >= 4) return; q('#cx-popts').insertAdjacentHTML('beforeend', `<input class="cx-popt" maxlength="60" placeholder="Choice ${n + 1} (optional)" aria-label="Choice ${n + 1}">`); if (n + 1 >= 4) q('#cx-padd').hidden = true; });
    q('#cx-addlink').addEventListener('click', () => { const l = q('#cx-link'); l.hidden = !l.hidden; if (!l.hidden) l.focus(); });
    if (o.title && !q('#cx-title').value) q('#cx-title').value = o.title;
    if (o.poll) q('#cx-addpoll').click();
    sync();
    q('#cx-send').addEventListener('click', async e => {
      e.preventDefault();
      const body = text.value.trim(), title = q('#cx-title').value.trim(), link = q('#cx-link').value.trim();
      if (!body) return msg('Write something first.', 'err');
      if (link && !/^https?:\/\//i.test(link)) return msg('Links start with http:// or https://', 'err');
      let poll = null;
      if (pollOn) {
        const opts = [...d.querySelectorAll('.cx-popt')].map(x => x.value.trim()).filter(Boolean);
        if (opts.length < 2) return msg('A poll needs at least 2 choices.', 'err');
        poll = { options: opts, ends_at: new Date(Date.now() + (+q('#cx-plen').value) * 864e5).toISOString() };
      }
      if (!q('#cx-consent').hidden && !q('#cx-ok').checked) return msg('Please confirm that no patient can be identified.', 'err');
      const btn = q('#cx-send'); btn.disabled = true;
      if (E) {
        try {
          await D.updatePost(E.id, { kind, topic: q('#cx-topic').value, title: title || null, body, link_url: link || null });
          Object.assign(E, { kind, topic: q('#cx-topic').value, title: title || null, body, link_url: link || null, edited_at: new Date().toISOString(), hashtags: extractTags(title + ' ' + body) });
          d.close('done'); ctx.toast('Post updated'); ctx.rerender();
        } catch (err) { msg(err.message, 'err'); btn.disabled = false; }
        return;
      }
      try {
        msg(blobs.length ? 'Uploading photos…' : 'Posting…');
        const r = await FX.fold(btn).play(() => D.createPost({ kind, topic: q('#cx-topic').value, title: title || null, body, link_url: link || null, poll, quote_of: o.quote ? o.quote.id : null, ...(!q('#cx-contl').hidden && q('#cx-cont').checked ? { contours: true } : {}) }, blobs), { done: 'Posted' });
        blobs.forEach(b => URL.revokeObjectURL(b.url));
        try { if (!o.quote) localStorage.removeItem('roar-cm-draft'); } catch (e) { }
        d.close('done');
        ctx.toast('Posted');
        if (location.hash === '#community' || location.hash === '') { state.home = 'latest'; setPref('home', 'latest'); ctx.rerender(); } else go('#community/p/' + r.id);
      } catch (err) { msg(err.message, 'err'); btn.disabled = false; }
    });
  }

  // ------------------------------------------------------------------ post page with threaded comments (Reddit)
  async function postView(id) {
    const c = shell('', head('Post', '', '#community') + skeleton(1));
    let [ps, cs] = await Promise.all([D.posts({ ids: [id], limit: 1 }), D.comments(id)]);
    D.markRead(null, id).then(() => window.ROAR_PUSH && window.ROAR_PUSH.refresh()).catch(() => { });   // you have seen what its notifications were about
    const p = ps[0];
    if (!p) { c.innerHTML = head('Post', '', '#community') + `<div class="cx-empty">${ic('comment', 'big')}<h2>Post not found</h2><p>It may have been deleted.</p><a class="btn btn-glass small" href="#community">Back to Community</a></div>`; return; }
    await decorate([p]);
    const nb = [...new Set(cs.map(x => x.author_id))].filter(x => !cache.badges[x]);
    if (nb.length) Object.assign(cache.badges, await D.badges(nb));
    const isQ = p.kind === 'question';
    c.innerHTML = head(isQ ? 'Question' : 'Post', '', '#community') + postCard(p, true) + `
      <section class="cx-thread" aria-labelledby="cx-th">
        <div class="cx-thread-head"><h2 id="cx-th">${cs.length ? plural(cs.length, isQ ? 'answer' : 'comment') : (isQ ? 'Answers' : 'Comments')}</h2>
          <label class="cx-select small">${ic('list')}<select id="cx-csort" aria-label="Sort"><option value="best"${state.commentSort === 'best' ? ' selected' : ''}>Best</option><option value="new"${state.commentSort === 'new' ? ' selected' : ''}>Newest</option><option value="old"${state.commentSort === 'old' ? ' selected' : ''}>Oldest</option></select></label></div>
        ${p.hidden ? '' : `<form class="cx-reply root" data-parent="">${avatar(me, 'sm', false)}<textarea rows="1" maxlength="3000" placeholder="${isQ ? 'Write an answer…' : 'Add a comment…'}" aria-label="${isQ ? 'Answer' : 'Comment'}"></textarea>${FX.foldHTML(isQ ? 'Answer' : 'Reply')}</form>`}
        <div id="cx-tree">${tree(cs, p)}</div>
      </section>`;
    wireMedia(c); hydrate(c);
    const reload = () => postView(id);
    $('#cx-csort').addEventListener('change', e => { state.commentSort = e.target.value; $('#cx-tree').innerHTML = tree(cs, p); hydrate($('#cx-tree')); });
    const wireReply = f => {
      const ta = f.querySelector('textarea');
      ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 300) + 'px'; });
      ta.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) f.requestSubmit(); });
      f.addEventListener('submit', async e => {
        e.preventDefault(); const t = ta.value.trim(); if (!t) return;
        ta.value = ''; ta.style.height = '';
        try {
          await FX.fold(f.querySelector('.fold')).play(() => D.addComment(id, t, f.dataset.parent || null));
          if (!f.isConnected) return;
          cs = await D.comments(id);
          const nb = [...new Set(cs.map(x => x.author_id))].filter(x => !cache.badges[x]); if (nb.length) Object.assign(cache.badges, await D.badges(nb));
          p.ncomments = cs.length;
          $('#cx-th').textContent = plural(cs.length, isQ ? 'answer' : 'comment');
          const n = c.querySelector('.cx-post.full a.cx-act span'); if (n) n.textContent = num(cs.length);
          const tr = $('#cx-tree'); tr.innerHTML = tree(cs, p); hydrate(tr);
          const newest = cs.filter(x => x.author_id === myId).sort((x, y) => y.created_at.localeCompare(x.created_at))[0], at = newest && tr.querySelector(`[data-cid="${CSS.escape(newest.id)}"]`);
          if (at) { at.classList.add('just'); at.scrollIntoView({ block: 'nearest', behavior: FX.calm.matches ? 'auto' : 'smooth' }); }
        } catch (err) { ctx.fail(err); if (f.isConnected && !ta.value) { ta.value = t; ta.focus(); } }
      });
    };
    const rootForm = c.querySelector('.cx-reply.root'); if (rootForm) wireReply(rootForm);
    $('#cx-tree').addEventListener('click', async e => {
      const el = e.target.closest('[data-cact]'); if (!el) return;
      const node = el.closest('.cx-c'); const cm = cs.find(x => x.id === node.dataset.cid);
      const a = el.dataset.cact;
      if (a === 'collapse') { node.classList.toggle('collapsed'); el.setAttribute('aria-expanded', !node.classList.contains('collapsed')); return; }
      if (a === 'up' || a === 'down') {
        const v = a === 'up' ? 1 : -1; const nv = cm.myVote === v ? 0 : v;
        cm.score += nv - cm.myVote; cm.myVote = nv;
        const box = el.closest('.cx-vote'); box.querySelector('b').textContent = num(cm.score); box.dataset.v = nv;
        try { await D.voteComment(cm, nv); } catch (err) { ctx.fail(err); } return;
      }
      if (a === 'reply') {
        const slot = node.querySelector(':scope > .cx-c-main > .cx-c-slot');
        if (slot.innerHTML) { slot.innerHTML = ''; return; }
        slot.innerHTML = `<form class="cx-reply" data-parent="${esc(cm.id)}">${avatar(me, 'xs', false)}<textarea rows="1" maxlength="3000" aria-label="Reply to ${esc(cm.author ? cm.author.display_name : '')}">${cm.author ? '@' + esc(cm.author.username) + ' ' : ''}</textarea>${FX.foldHTML('Reply')}</form>`;
        const f = slot.querySelector('form'); wireReply(f); hydrate(f); const ta = f.querySelector('textarea'); ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); return;
      }
      if (a === 'accept') { try { await D.updatePost(p.id, { accepted_comment_id: p.accepted_comment_id === cm.id ? null : cm.id }); ctx.toast(p.accepted_comment_id === cm.id ? 'Answer unmarked' : 'Marked as the accepted answer'); reload(); } catch (err) { ctx.fail(err); } return; }
      if (a === 'more') {
        const own = cm.author_id === myId, F = ctx.isFounder;
        menu(el, [
          F && { icon: cm.hidden ? 'eye' : 'eyeoff', label: cm.hidden ? 'Unhide' : 'Hide (moderation)', run: async () => { try { await D.setHidden('comments', cm.id, !cm.hidden); reload(); } catch (err) { ctx.fail(err); } } },
          (own || F) && { icon: 'trash', label: 'Delete', danger: true, run: async () => { if (!confirm('Delete this comment and its replies?')) return; try { await D.deleteComment(cm); reload(); } catch (err) { ctx.fail(err); } } },
          !own && { icon: 'flag', label: 'Report', danger: true, run: () => reportDialog({ comment_id: cm.id, post_id: p.id }) },
          { icon: 'copy', label: 'Copy link to post', run: () => share(p) },
        ]);
      }
    });
  }
  function tree(cs, p) {
    if (!cs.length) return `<div class="cx-empty small">${ic('comment', 'big')}<p>${p.kind === 'question' ? 'No answers yet. Share what you know.' : 'No comments yet. Start the conversation.'}</p></div>`;
    const kids = {}; cs.forEach(c => { const k = c.parent_id || 'root'; (kids[k] = kids[k] || []).push(c); });
    const sorter = list => {
      const l = [...list];
      if (state.commentSort === 'new') l.sort((a, b) => b.created_at.localeCompare(a.created_at));
      else if (state.commentSort === 'old') l.sort((a, b) => a.created_at.localeCompare(b.created_at));
      else l.sort((a, b) => (b.id === p.accepted_comment_id) - (a.id === p.accepted_comment_id) || b.score - a.score || a.created_at.localeCompare(b.created_at));
      return l;
    };
    const count = id => (kids[id] || []).reduce((n, c) => n + 1 + count(c.id), 0);
    const node = (c, depth) => {
      const a = c.author || { display_name: 'Former member', username: '' };
      const acc = c.id === p.accepted_comment_id;
      const canAccept = p.kind === 'question' && p.author_id === myId && !c.parent_id && c.author_id !== myId;
      const n = count(c.id);
      return `<div class="cx-c${acc ? ' accepted' : ''}${c.hidden ? ' is-hidden' : ''}${depth > 5 ? ' flat' : ''}" data-cid="${esc(c.id)}">
        <div class="cx-c-side"><a href="#community/u/${esc(a.username)}" tabindex="-1" aria-hidden="true">${avatar(a, 'sm')}</a>${n ? `<button type="button" class="cx-c-line" data-cact="collapse" aria-expanded="true" aria-label="Collapse ${n} ${n === 1 ? 'reply' : 'replies'}"></button>` : ''}</div>
        <div class="cx-c-main">
          ${acc ? `<div class="cx-acc">${ic('check')}Accepted answer</div>` : ''}
          <div class="cx-c-head"><a href="#community/u/${esc(a.username)}" class="cx-name">${esc(a.display_name)}</a>${badges(cache.badges[c.author_id])}${c.author_id === p.author_id ? '<span class="cx-op" title="Original poster">OP</span>' : ''}<small>· ${ago(c.created_at)}</small>${c.hidden ? '<span class="tag tag-quiet">Hidden</span>' : ''}<span class="cx-c-folded">${n ? plural(n, 'reply').replace('replys', 'replies') : ''}</span></div>
          <div class="cx-c-body">${richText(c.body)}</div>
          <div class="cx-c-acts">
            <span class="cx-vote" data-v="${c.myVote}"><button type="button" data-cact="up" aria-label="Upvote">${ic('up')}</button><b>${num(c.score)}</b><button type="button" data-cact="down" aria-label="Downvote">${ic('down')}</button></span>
            ${p.hidden ? '' : `<button type="button" data-cact="reply">${ic('comment')}Reply</button>`}
            ${canAccept ? `<button type="button" data-cact="accept" class="${acc ? 'on' : ''}">${ic('check')}${acc ? 'Accepted' : 'Accept answer'}</button>` : ''}
            <button type="button" data-cact="more" aria-label="More options">${ic('more')}</button>
          </div>
          <div class="cx-c-slot"></div>
          ${n ? `<div class="cx-c-kids">${sorter(kids[c.id]).map(k => node(k, depth + 1)).join('')}</div>` : ''}
        </div>
      </div>`;
    };
    return sorter(kids.root || []).map(c => node(c, 0)).join('');
  }

  // ------------------------------------------------------------------ profile (Instagram grid + Twitter follows)
  async function profileView(username) {
    const p = await D.profile(username);
    const self = p && p.id === myId;
    if (!p) { shell('', head('Profile', '', '#community') + `<div class="cx-empty">${ic('user', 'big')}<h2>@${esc(username)} isn't on ROAR Community</h2><a class="btn btn-glass small" href="#community/explore">Find people</a></div>`); return; }
    if (state.profileTab === 'saved' && !self) state.profileTab = 'grid';
    const [n, fc, b, rep, pubs] = await Promise.all([D.count({ author: p.id }), D.followCounts(p.id), cache.badges[p.id] ? cache.badges : D.badges([p.id]),
      D.reputation ? D.reputation([p.id]).catch(() => ({})) : {}, D.publications ? D.publications(p.id).catch(() => []) : []]);
    const rp = rep[p.id] || { points: 0, badges: [] };
    Object.assign(cache.badges, b);
    const hasStory = cache.storyAuthors.has(p.id);
    const fol = cache.following.has(p.id);
    const blocked = !self && cache.blocked.has(p.id), muted = !self && cache.muted.has(p.id);
    if (state.profileTab === 'pubs' && !pubs.length && !self) state.profileTab = 'grid';
    const tabs = [['grid', 'Posts', 'grid'], ['list', 'Threads', 'list'], ...(pubs.length || self ? [['pubs', 'Publications', 'edit']] : []), ...(self ? [['saved', 'Saved', 'bookmark']] : [])];
    const bd = cache.badges[p.id] || {}, role = [p.stage, p.institution].filter(Boolean).map(esc).join('<br>'), tags = p.listed && (p.interests || []).length ? p.interests : [];
    const c = shell(self ? 'profile' : '', `${head(self ? 'Your profile' : 'Profile', '', '#community')}${self ? `<button type="button" class="cx-gear" id="cx-gear" aria-label="Settings and account" aria-haspopup="dialog">${ic('gear')}</button>` : ''}
      <section class="cx-prof">
        <div class="cx-cover p-hero">${coverHtml(p, bd.founder)}${self ? `<button type="button" class="cx-cvb" id="cx-cover">${ic('image')}<span>Change cover</span></button>` : ''}</div>
        <div class="cx-pin">
          <button type="button" class="cx-prof-av" id="cx-pic"${p.avatar_path || self ? '' : ' disabled'} aria-label="${p.avatar_path ? 'Show the profile picture' : self ? 'Add a profile picture' : 'No profile picture'}">${hasStory ? '<span class="cx-sring big">' : ''}${avatar(p, 'xxl', false)}${hasStory ? '</span>' : ''}</button>
          <div class="cx-prof-ic"><button type="button" class="cx-rb" id="cx-pshare" aria-label="Copy the link to this profile" title="Copy link">${ic('share')}</button>${self ? '' : `<button type="button" class="cx-rb" id="cx-pmore" aria-label="More options" title="More">${ic('more')}</button>`}</div>
          <div class="cx-who">
            <div class="cx-prof-name"><h2 data-title>${esc(p.display_name)}</h2>${badges(bd)}</div>
            ${role ? `<p class="cx-prof-role">${role}</p>` : ''}
            <p class="cx-prof-user">@${esc(p.username)}<span>Joined ${esc(new Date(p.created_at).toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' }))}</span></p>
            ${p.bio ? `<p class="cx-prof-bio">${richText(p.bio)}</p>` : self ? '<a class="cx-prof-add" href="#community/edit">Add a few words about yourself</a>' : ''}
            ${tags.length || (rp.badges || []).length ? `<div class="rep-badges">${[...(rp.badges || []), ...tags].map(x => `<span class="rep-badge">${esc(x)}</span>`).join('')}</div>` : ''}
          </div>
          <div class="cx-prof-btns">
            ${self ? `<a class="btn btn-primary small" href="#community/edit">${ic('edit')} Edit profile</a><button type="button" class="btn btn-glass small" id="cx-addstory">${ic('plus')} Add story</button>`
              : blocked ? `<button type="button" class="btn btn-glass small" id="cx-unblock">${ic('block')} Unblock</button>`
              : `<button type="button" class="btn ${fol ? 'btn-glass' : 'btn-primary'} small cx-follow-big${fol ? ' on' : ''}" data-follow="${esc(p.id)}" data-counts="1">${fol ? 'Following' : 'Follow'}</button><button type="button" class="btn btn-glass small" id="cx-msg">${ic('send')} Message</button>`}
          </div>
          <div class="cx-prof-stats">
            <span><b>${num(n)}</b><small>${n === 1 ? 'post' : 'posts'}</small></span>
            <button type="button" data-flist="followers"><b id="cx-nfollowers" data-n="${fc.followers}">${num(fc.followers)}</b><small>followers</small></button>
            <button type="button" data-flist="following"><b>${num(fc.following)}</b><small>following</small></button>
            <span title="1 point for each like on their posts, 2 for each upvote on an answer or comment, 2 for each repost, 15 for each accepted answer"><b>${num(rp.points)}</b><small>points</small></span>
          </div>
          ${blocked ? `<div class="notice warn">You blocked @${esc(p.username)}. They can't follow you, message you or comment on your posts, and you don't see their posts in your feeds.</div>` : muted ? `<div class="notice">You muted @${esc(p.username)}. Their posts and notifications are hidden from you; they aren't told.</div>` : ''}
        </div>
      </section>
      <div class="cx-ptabs" role="tablist" aria-label="On this profile" data-key="cx-ptabs">${tabs.map(([k, l, i]) => `<button type="button" role="tab" data-ptab="${k}" aria-selected="${state.profileTab === k}" class="${state.profileTab === k ? 'on' : ''}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
      <div id="cx-pbody"></div><div id="cx-more"></div>`);
    wireFollow(c); wireCover(c, p, bd.founder);
    const cb = $('#cx-cover'); if (cb) cb.addEventListener('click', () => coverSheet(bd.founder));
    c.querySelectorAll('[data-ptab]').forEach(t => t.addEventListener('click', () => {   // only the part under the tabs is drawn again
      state.profileTab = t.dataset.ptab; c.querySelectorAll('[data-ptab]').forEach(x => { const on = x === t; x.classList.toggle('on', on); x.setAttribute('aria-selected', on); });
      const row = c.querySelector('.cx-ptabs'); if (row._aim) row._aim(); profileTab(p, pubs, self).catch(ctx.fail);
    }));
    window.ROAR_FLOW.rubber(c.querySelector('.cx-ptabs'));
    c.querySelectorAll('[data-flist]').forEach(t => t.addEventListener('click', () => followDialog(p, t.dataset.flist)));
    const gr = $('#cx-gear'); if (gr) gr.addEventListener('click', accountSheet);
    // The picture opens large; someone's story is one tap further, from there
    $('#cx-pic').addEventListener('click', e => {
      if (!p.avatar_path) return go('#community/edit');
      const img = e.currentTarget.querySelector('img');
      if (img && img.src) window.ROAR_POPUP?.photo({ src: img.src, name: p.display_name, sub: '@' + p.username, from: img.parentElement,
        act: hasStory ? { label: self ? 'View your story' : 'View story', run: () => { const g = storyGroups(); openStories(g, g.findIndex(x => x.author.id === p.id)); } } : null });
    });
    const as = $('#cx-addstory'); if (as) as.addEventListener('click', addStory);
    const mb = $('#cx-msg'); if (mb) mb.addEventListener('click', () => messageUser(p));
    const ub = $('#cx-unblock'); if (ub) ub.addEventListener('click', async () => { try { await setBlock(p, false); profileView(username); } catch (e) { ctx.fail(e); } });
    const pm = $('#cx-pmore'); if (pm) pm.addEventListener('click', () => menu(pm, [
      { icon: 'copy', label: 'Copy profile link', run: () => $('#cx-pshare').click() },
      !blocked && { icon: 'send', label: 'Message', run: () => messageUser(p) },
      { icon: 'mute', label: muted ? 'Unmute' : 'Mute', run: async () => { try { await setMute(p, !muted); profileView(username); } catch (e) { ctx.fail(e); } } },
      { icon: 'block', label: blocked ? 'Unblock' : 'Block', danger: !blocked, run: async () => { if (!blocked && !confirm(`Block ${p.display_name}? They won't be able to follow you, message you or comment on your posts, and you won't see their posts.`)) return; try { await setBlock(p, !blocked); profileView(username); } catch (e) { ctx.fail(e); } } },
    ]));
    $('#cx-pshare').addEventListener('click', async () => { const url = location.origin + location.pathname + '#community/u/' + p.username; try { await navigator.clipboard.writeText(url); ctx.toast('Profile link copied'); } catch (e) { prompt('Copy this link:', url); } });
    hydrate(c);
    return profileTab(p, pubs, self);
  }
  // ---- the cover: drawn (see cover in sky.js), or the member's own photo
  const isPhoto = v => !!v && !v.startsWith('plan:');
  const coverHtml = (p, founder) => `<div class="cx-cv${isPhoto(p.cover) ? ' photo' : ''}">${isPhoto(p.cover) ? `<img alt="" data-path="${esc(p.cover)}" style="object-position:50% ${+p.cover_y || 0}%">` : window.ROAR_SKY ? window.ROAR_SKY.cover(p.username, founder, p.cover) : ''}</div>`;
  function wireCover(box, p, founder) {
    box.querySelectorAll('.cx-cv img').forEach(i => {
      i.addEventListener('load', () => i.classList.add('on'));
      i.addEventListener('error', () => { const v = i.closest('.cx-cv'); if (v) v.outerHTML = coverHtml({ username: p.username }, founder); });   // the photo is gone: the drawing instead
    });
  }
  function coverSheet(founder) {
    const S = window.ROAR_SKY, P = phone(), real = $('.cx-prof .cx-cover'), r = real ? real.getBoundingClientRect() : P ? { width: 390, height: 204 } : { width: 777, height: 190 };
    let cover = me.cover || null, y = me.cover_y == null ? 50 : me.cover_y, blob = null, url = '', room = 0;
    const plan = () => S.coverPlan(me.username, founder, isPhoto(cover) ? null : cover);
    const html = `<div class="cx-cvs"><div class="cx-cvp" style="aspect-ratio:${Math.round(r.width)}/${Math.round(r.height)}"></div>
      <div class="cx-cvm" hidden><label for="cx-cvy">Drag the photo, or use this, to move it up or down</label><input type="range" id="cx-cvy" min="0" max="100"></div>
      <button type="button" class="btn btn-glass cx-cvf" data-photo>${ic('image')}<span></span></button>
      <h3 id="cx-cvc">Colour</h3><div class="cx-cvt" role="group" aria-labelledby="cx-cvc">${S.COVER_TINTS.map((t, i) => i || founder ? `<button type="button" data-colour="${i}" aria-label="${S.COVER_NAMES[i]}" title="${S.COVER_NAMES[i]}"><i style="background:radial-gradient(circle,${t[2]} 24%,${t[1]} 25% 56%,${t[0]} 57%)"></i></button>` : '').join('')}</div>
      <h3 id="cx-cvn">Beams</h3><div class="cx-cvt n" role="group" aria-labelledby="cx-cvn">${S.BEAMS.map((b, i) => `<button type="button" data-shape="${i}" aria-label="${b} beams">${b}</button>`).join('')}</div>
      <p class="msg" role="status"></p>
      <div class="cx-cva"><button type="button" class="linklike" data-first>Back to my first cover</button><button type="button" class="btn btn-primary" data-save>Save cover</button></div></div>`;
    const init = (d, close) => {
      const q = s => d.querySelector(s), box = q('.cx-cvp'), slide = q('#cx-cvy'), msg = (t, k) => { q('.msg').textContent = t; q('.msg').className = 'msg ' + (k || ''); };
      const photo = () => blob || isPhoto(cover);
      const marks = () => {
        const v = plan(), on = photo();
        d.querySelectorAll('[data-colour]').forEach(b => b.setAttribute('aria-pressed', !on && +b.dataset.colour === v.colour));
        d.querySelectorAll('[data-shape]').forEach(b => b.setAttribute('aria-pressed', !on && +b.dataset.shape === v.shape));
        q('[data-photo] span').textContent = on ? 'Choose another photo' : 'Use a photo'; q('[data-first]').hidden = !on && !cover; q('.cx-cvm').hidden = !on || room < 2;
      };
      const place = v => { y = Math.round(Math.max(0, Math.min(100, v))); slide.value = y; const i = box.querySelector('img'); if (i) i.style.objectPosition = `50% ${y}%`; };
      const draw = recolour => {
        const was = box.querySelector('svg'); box.classList.toggle('photo', !!photo());
        if (!photo()) {
          const t = document.createElement('div'); t.innerHTML = S.cover(me.username, founder, cover); const next = t.firstChild;
          if (recolour && was) { const a = was.querySelectorAll('[fill]'); next.querySelectorAll('[fill]').forEach((e, i) => a[i] && a[i].setAttribute('fill', e.getAttribute('fill'))); }   // the same shape fades into the new colour
          else box.replaceChildren(next);
          return marks();
        }
        const i = new Image(); i.alt = 'Your cover photo'; i.draggable = false;
        i.onload = () => { const b = box.getBoundingClientRect(); room = i.naturalHeight * Math.max(b.width / i.naturalWidth, b.height / i.naturalHeight) - b.height; i.classList.add('on'); place(y); marks(); };
        i.onerror = () => { cover = null; blob = null; draw(); msg("Couldn't open that photo.", 'err'); };
        if (blob) i.src = url; else D.urls([cover]).then(m => { i.src = m[cover] || ''; if (!m[cover]) i.onerror(); }).catch(() => i.onerror());
        box.replaceChildren(i); marks();
      };
      const pick = (c, s) => { const v = plan(), from = photo(); blob = null; cover = `plan:${c == null ? v.colour : c}:${s == null ? v.shape : s}`; msg(''); draw(s == null && !from); };
      d.addEventListener('click', async e => {
        const b = e.target.closest('button'); if (!b) return;
        if (b.dataset.colour) return pick(+b.dataset.colour, null);
        if (b.dataset.shape) return pick(null, +b.dataset.shape);
        if ('first' in b.dataset) { cover = null; blob = null; msg(''); return draw(); }
        if ('photo' in b.dataset) {
          const [f] = await pickFiles(false); if (!f) return;
          msg('Preparing the photo…');
          try { const out = await shrink(f, 1600, false, .84); blob = out; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(out); y = 50; msg("Other members will see this, so please don't use a photo that shows a patient."); draw(); }
          catch (err) { msg(err.message, 'err'); }
        }
        if ('save' in b.dataset) {
          b.disabled = true; msg(blob ? 'Uploading your photo…' : 'Saving…');
          try {
            changes++; me = await D.saveCover(cover, photo() ? y : 50, blob);
            document.querySelectorAll('.cx-prof .cx-cv, .cx-cvx .cx-cv').forEach(v => { v.outerHTML = coverHtml(me, founder); }); wireCover(root(), me, founder); hydrate();
            ctx.toast('Cover changed'); close();
          } catch (err) { b.disabled = false; msg(err.message || 'That did not work. Try again.', 'err'); }
        }
      });
      slide.addEventListener('input', () => place(+slide.value));
      box.addEventListener('pointerdown', e => {
        if (!photo() || room < 2) return; box.setPointerCapture(e.pointerId); const y0 = e.clientY, s = y;
        box.onpointermove = m => place(s - (m.clientY - y0) / room * 100); box.onpointerup = box.onpointercancel = () => { box.onpointermove = null; };
      });
      d.addEventListener('close', () => { if (url) URL.revokeObjectURL(url); });
      draw();
    };
    if (P) return P.sheet('Change cover', html, { init });
    const d = dialog('cx-dialog cx-cvd', `<div><div class="cx-dhead"><span></span><h2>Change cover</h2><button type="button" class="cx-icon-btn" data-x aria-label="Close">${ic('x')}</button></div>${html}</div>`);
    d.querySelector('[data-x]').onclick = () => d.close(); init(d, () => d.close());
  }
  // What is under the tabs of a profile, and the page of saved posts
  async function profileTab(p, pubs, self) {
    const tab = state.profileTab, body = document.createElement('div'), more = document.createElement('div'); body.id = 'cx-pbody'; more.id = 'cx-more';
    $('#cx-pbody').replaceWith(body); $('#cx-more').replaceWith(more);   // a slower tab that is still loading writes to the old ones
    if (tab === 'pubs') {
      body.innerHTML = pubs.length ? `<div class="cx-pubs">${pubs.map(x => `<div class="cx-pub"><b>${esc(x.title)}</b><small class="muted">${esc([x.kind, x.venue, x.year].filter(Boolean).join(' · '))}</small>${x.authors ? `<small>${esc(x.authors)}</small>` : ''}${/^https?:\/\//i.test(x.link || '') ? `<a href="${esc(x.link)}" target="_blank" rel="noopener">Open</a>` : ''}</div>`).join('')}</div>`
        : `<div class="cx-empty">${ic('edit', 'big')}<h2>No publications yet</h2><p>Add papers, posters and talks in My ROAR → Careers → Research → Publications.</p><a class="btn btn-glass small" href="#careers/publications">Add publications</a></div>`;
      return;
    }
    if (tab === 'list') return feedInto(body, more, before => loadPosts('new', { author: p.id }, before), true,
      `<div class="cx-empty">${ic('list', 'big')}<p>${self ? "You haven't posted yet." : 'No posts yet.'}</p></div>`);
    body.innerHTML = '<div class="cx-grid">' + Array.from({ length: 6 }, () => '<span class="cx-tile cx-skel"></span>').join('') + '</div>';
    let posts = await decorate(tab === 'saved' ? await D.saved() : await D.posts({ author: p.id, limit: 60 }));
    if (tab !== 'saved' && p.pinned_post_id) {
      const i = posts.findIndex(x => x.id === p.pinned_post_id);
      if (i > 0) posts = [posts[i], ...posts.slice(0, i), ...posts.slice(i + 1)];
      if (posts[0] && posts[0].id === p.pinned_post_id) posts[0] = { ...posts[0], _pin: true };
    }
    body.innerHTML = posts.length ? `<div class="cx-grid">${posts.map(tileHtml).join('')}</div>`
      : tab === 'saved' ? `<div class="cx-empty">${ic('bookmark', 'big')}<h2>Nothing saved yet</h2><p>Press the bookmark on any post to keep it here. Only you can see what you save.</p></div>`
      : self ? `<div class="cx-first"><h2>Share your first post</h2><p>It will appear here, and in the feed for other members.</p><div class="cx-grid">${[['question', 'comment', 'Ask a question', 210], ['case', 'image', 'Share a case', 186], ['article', 'edit', 'Post an article', 322]].map(([k, i, l, h]) => `<button type="button" class="cx-tile cx-start" data-act="compose" data-kind="${k}" style="--h:${h}">${ic(i)}<b>${l}</b></button>`).join('')}</div></div>`
      : `<div class="cx-empty">${ic('image', 'big')}<h2>No posts yet</h2></div>`;
    hydrate(body);
  }
  function tileHtml(p) {
    const imgs = p.image_paths || [];
    const t = TOPIC[p.topic] || TOPIC.general;
    const label = esc((p.title || p.body).slice(0, 140));
    return `<a class="cx-tile${imgs.length ? ' pic' : ''}${p.hidden ? ' is-hidden' : ''}" href="#community/p/${esc(p.id)}" style="--h:${t[2]}" aria-label="${esc(KIND[p.kind] || 'Post')}: ${label}">
      ${imgs.length ? `<img alt="" loading="lazy" data-path="${esc(imgs[0])}">${imgs.length > 1 ? `<span class="cx-multi">${ic('copy')}</span>` : ''}` : `<span class="cx-tkind">${esc(KIND[p.kind] || '')}</span><span class="cx-ttext">${label}</span><span class="cx-ttopic">${esc(t[1])}</span>`}
      ${p.poll ? `<span class="cx-multi">${ic('poll')}</span>` : ''}${p._pin ? `<span class="cx-tpin">${ic('pin')} Pinned</span>` : ''}
      <span class="cx-tover" aria-hidden="true"><span>${ic('heart', 'fill')} ${num(p.nlikes)}</span><span>${ic('comment', 'fill')} ${num(p.ncomments)}</span></span>
    </a>`;
  }
  async function followDialog(p, which) {
    const d = dialog('cx-dialog cx-people', `<div><div class="cx-dhead"><span></span><h2>${which === 'followers' ? 'Followers' : 'Following'}</h2><button type="button" class="cx-icon-btn" data-x aria-label="Close">${ic('x')}</button></div><div class="cx-dlist">${rowsWait(4)}</div></div>`);
    d.querySelector('[data-x]').onclick = () => d.close();
    const box = d.querySelector('.cx-dlist');
    let list;
    try {
      list = await D.followList(p.id, which);
      const nb = list.map(x => x.id).filter(x => !cache.badges[x]); if (nb.length) Object.assign(cache.badges, await D.badges(nb));
    } catch (e) { box.innerHTML = '<p class="muted cx-pad">The list could not be loaded. Close it and try again.</p>'; return ctx.fail(e); }
    box.innerHTML = list.length ? list.map(personRow).join('') : `<p class="muted cx-pad">${which === 'followers' ? 'No followers yet.' : 'Not following anyone yet.'}</p>`;
    box.querySelectorAll('a').forEach(a => a.addEventListener('click', () => d.close()));
    wireFollow(box); hydrate(box);
    if (which === 'following' && p.id === myId) d.addEventListener('close', () => { const n = $('[data-flist=following] b'); if (n) n.textContent = num(cache.following.size); });
  }

  // ------------------------------------------------------------------ explore (Instagram explore + search)
  async function exploreView() {
    shell.topic = null;
    const c = shell('explore', `<header class="cx-head cx-head-search"><form class="cx-search big" role="search" id="cx-esearch">${ic('search')}<input type="search" id="cx-q" placeholder="Search people, posts and #hashtags" aria-label="Search" value="${esc(state.q)}" autocomplete="off"></form></header><div id="cx-ebody"></div>`);
    const input = $('#cx-q');
    let tmr;
    input.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { state.q = input.value.trim(); drawExplore(); }, 280); });
    $('#cx-esearch').addEventListener('submit', e => { e.preventDefault(); state.q = input.value.trim(); drawExplore(); });
    if (state.q) input.focus();
    await drawExplore();
    c.querySelector('#cx-ebody').addEventListener('click', e => { if (e.target.closest('a')) state.q = ''; });
  }
  async function drawExplore() {
    const box = $('#cx-ebody'); if (!box) return;
    const q = state.q;
    if (q) {
      box.innerHTML = skeleton(2);
      const tag = q.replace(/^#/, '').toLowerCase();
      const [people, posts, tr] = await Promise.all([D.people({ search: q.replace(/^[@#]/, ''), limit: 8 }), loadPosts('new', { search: q.replace(/^[@#]/, '') }), D.trending()]);
      const tags = tr.filter(t => t.tag.includes(tag)).slice(0, 5);
      if (/^[a-z][a-z0-9_]{1,39}$/i.test(tag) && !tags.some(t => t.tag === tag)) tags.unshift({ tag, n: null });
      const nb = people.map(x => x.id).filter(x => !cache.badges[x]); if (nb.length) Object.assign(cache.badges, await D.badges(nb));
      box.innerHTML = `
        ${people.length ? `<section class="cx-sec"><h2>People</h2>${people.map(personRow).join('')}</section>` : ''}
        ${tags.length ? `<section class="cx-sec"><h2>Hashtags</h2>${tags.map(t => `<a class="cx-tagrow" href="#community/tag/${esc(t.tag)}"><span class="cx-hashic">${ic('hash')}</span><span><b>#${esc(t.tag)}</b><small>${t.n === null ? 'See posts' : plural(Number(t.n), 'recent post')}</small></span></a>`).join('')}</section>` : ''}
        <section class="cx-sec"><h2>Posts</h2><div class="cx-feed">${posts.length ? posts.map(p => postCard(p)).join('') : `<p class="muted cx-pad">No posts match “${esc(q)}”.</p>`}</div></section>`;
      wireFollow(box); box.querySelectorAll('.cx-post').forEach(wireMedia); hydrate(box);
      return;
    }
    const P = phone();
    box.innerHTML = P ? `${P.sec('Study together')}<div class="p-tls">${P.tile('community/partners', 'Someone on the same chapter')}${P.tile('community/sit', 'On your own or with others')}${P.tile('community/hall', 'Who is studying now')}${P.tile('community/atlas', 'Everything you have finished')}</div>
      ${P.sec('Talk')}<div class="p-tls">${P.tile('community/treat', 'Answer, then see what others do')}${P.tile('community/fractions', 'One case, a part at a time')}${P.tile('community/ama', 'Questions for a consultant')}${P.tile('community/tea', 'Two members, one conversation')}</div>
      <div class="p-rows" style="margin-top:12px">${P.row('community/meet', 'Who is going, and where you can meet')}</div>
      <section class="cx-sec" id="cx-etrend"></section>
      <section class="cx-sec"><h2>Topics</h2><div class="cx-topics">${TOPICS.map(t => `<a class="cx-topic-card" href="#community/t/${t[0]}" style="--h:${t[2]}"><b>${esc(t[1])}</b><small>${esc(t[3])}</small></a>`).join('')}</div></section>
      <section class="cx-sec" id="cx-etop"></section><section class="cx-sec" id="cx-epics"></section><section class="cx-sec" id="cx-epeople"></section>
      <p class="p-guide"><a href="../terms.html#guidelines">Community guidelines</a></p>` : `<nav class="cx-doors" aria-label="Community pages">${[['partners', 'Study partners', 'users'], ['sit', 'Study timer', 'clock'], ['hall', 'Study hall', 'users'], ['treat', 'How we treat', 'dose'], ['fractions', 'Case in fractions', 'list'], ['meet', 'Meet-ups', 'place'], ['tea', 'Tea break', 'cup'], ['groups', 'Groups', 'hash'], ['ama', 'Ask an expert', 'comment'], ['directory', 'Directory', 'user']].map(([k, l, i]) => `<a href="#community/${k}">${ic(i)}<span>${l}</span></a>`).join('')}</nav>
      <section class="cx-sec"><h2>Topics</h2><div class="cx-topics">${TOPICS.map(t => `<a class="cx-topic-card" href="#community/t/${t[0]}" style="--h:${t[2]}"><b>${esc(t[1])}</b><small>${esc(t[3])}</small></a>`).join('')}</div></section>
      <section class="cx-sec" id="cx-etrend"></section><section class="cx-sec" id="cx-etop"></section><section class="cx-sec" id="cx-epics"></section><section class="cx-sec" id="cx-epeople"></section>`;
    if (D.topContributors) D.topContributors().then(top => { const el = $('#cx-etop'); if (el && top.length) el.innerHTML = `<h2>Top contributors this month</h2><p class="muted x-small" style="margin:-4px 0 8px">Points for likes, upvoted answers, reposts and accepted answers.</p>${top.map((u, i) => `<a class="cx-toprow" href="#community/u/${esc(u.username)}"><span class="cx-rank">${i + 1}</span>${avatar(u, 'sm')}<span><b>${esc(u.display_name)}</b> <small class="muted">@${esc(u.username)}</small></span><b class="cx-pts">${num(u.points)}</b></a>`).join('')}`; hydrate(el); }).catch(() => { });
    const [tr, pics, people] = await Promise.all([D.trending(), D.posts({ imagesOnly: true, limit: 30 }), D.people({ limit: 12 })]);
    if (tr.length) $('#cx-etrend').innerHTML = `<h2>Trending hashtags</h2><div class="cx-topic-cloud">${tr.map(t => `<a class="cx-hashchip" href="#community/tag/${esc(t.tag)}">#${esc(t.tag)}<small>${num(Number(t.n))}</small></a>`).join('')}</div>`;
    await decorate(pics);
    if (pics.length) $('#cx-epics').innerHTML = `<h2>Photos</h2><div class="cx-grid mosaic">${pics.map(tileHtml).join('')}</div>`;
    const others = people.filter(p => p.id !== myId);
    const nb = others.map(x => x.id).filter(x => !cache.badges[x]); if (nb.length) Object.assign(cache.badges, await D.badges(nb));
    if (others.length) $('#cx-epeople').innerHTML = `<h2>New on ROAR Community</h2>${others.slice(0, 8).map(personRow).join('')}`;
    wireFollow(box); hydrate(box);
  }

  // ------------------------------------------------------------------ topic (Reddit community) and hashtag pages
  async function topicView(key) {
    const t = TOPIC[key]; if (!t) return go('#community/explore');
    shell.topic = key;
    const SORTS = [['hot', 'Hot', 'flame'], ['new', 'New', 'clock'], ['top', 'Top', 'trophy']];
    const c = shell('explore', `${head(esc(t[1]), 'Topic', '#community/explore')}
      <section class="cx-banner" style="--h:${t[2]}"><div><h2>${esc(t[1])}</h2><p>${esc(t[3])}</p><small id="cx-tcount"></small></div><button type="button" class="btn btn-primary small" data-act="compose">${ic('plus')} Post in ${esc(t[1])}</button></section>
      <div class="cx-tabs bar" role="tablist">${SORTS.map(([k, l, i]) => `<button type="button" role="tab" data-tsort="${k}" aria-selected="${state.topicSort === k}" class="${state.topicSort === k ? 'on' : ''}">${ic(i)}<span>${l}</span></button>`).join('')}</div>
      <div id="cx-feed" class="cx-feed"></div><div id="cx-more"></div>`);
    D.count({ topic: key }).then(n => { const el = $('#cx-tcount'); if (el) el.textContent = plural(n, 'post'); }).catch(() => { });
    c.querySelectorAll('[data-tsort]').forEach(b => b.addEventListener('click', () => { state.topicSort = b.dataset.tsort; topicView(key); }));
    await feedInto($('#cx-feed'), $('#cx-more'), before => loadPosts(state.topicSort, { topic: key }, before), state.topicSort === 'new',
      `<div class="cx-empty">${ic('comment', 'big')}<h2>No posts in ${esc(t[1])} yet</h2><p>Start the first discussion.</p><button type="button" class="btn btn-primary small" data-act="compose">Write a post</button></div>`);
  }
  async function tagView(tag) {
    shell.topic = null;
    shell('explore', `${head('#' + esc(tag), '<span id="cx-tcount"></span>', '#community/explore')}<div id="cx-feed" class="cx-feed"></div><div id="cx-more"></div>`);
    D.count({ tag }).then(n => { const el = $('#cx-tcount'); if (el) el.textContent = plural(n, 'post'); }).catch(() => { });
    await feedInto($('#cx-feed'), $('#cx-more'), before => loadPosts('new', { tag }, before), true,
      `<div class="cx-empty">${ic('hash', 'big')}<h2>No posts with #${esc(tag)} yet</h2><p>Add #${esc(tag)} to a post to start the conversation.</p></div>`);
  }

  // ------------------------------------------------------------------ notifications (Twitter)
  async function notificationsView() {
    shell.topic = null;
    const c = shell('notifications', head('Notifications') + skeleton(2));
    const list = await D.notifications();
    const nb = [...new Set(list.map(n => n.actor_id).filter(x => x && !cache.badges[x]))]; if (nb.length) Object.assign(cache.badges, await D.badges(nb));
    const groups = [['Today', n => Date.now() - new Date(n.created_at) < 864e5], ['This week', n => Date.now() - new Date(n.created_at) < 7 * 864e5], ['Earlier', () => true]];
    const used = new Set();
    const rows = groups.map(([label, test]) => { const g = list.filter(n => !used.has(n.id) && test(n)); g.forEach(n => used.add(n.id)); return g.length ? `<h2 class="cx-ngroup">${label}</h2>` + g.map(n => {
      const { icon, verb, own, href, snip } = window.ROAR_PANEL.describe(n);
      const a = n.actor || { display_name: 'Someone', username: '' };
      if (own) return `<a class="cx-notif${n.read ? '' : ' unread'} k-${esc(n.kind)}" href="${esc(href)}"><span class="cx-nic">${ic(icon)}</span>${n.actor ? avatar(n.actor, 'sm') : ''}<span class="cx-ntext"><span>${esc(n.note || '')} <small class="muted">${ago(n.created_at)}</small></span></span></a>`;
      const img = n.post && (n.post.image_paths || [])[0];
      return `<a class="cx-notif${n.read ? '' : ' unread'} k-${esc(n.kind)}" href="${esc(href)}">
        <span class="cx-nic">${ic(icon, n.kind === 'like' ? 'fill' : '')}</span>
        ${avatar(a, 'sm')}
        <span class="cx-ntext"><span><b>${esc(a.display_name)}</b>${badges(cache.badges[n.actor_id])} ${verb} <small class="muted">${ago(n.created_at)}</small></span>${snip ? `<small class="muted">${esc(String(snip).slice(0, 140))}</small>` : ''}</span>
        ${img ? `<span class="cx-nthumb"><img alt="" data-path="${esc(img)}"></span>` : ''}
      </a>`; }).join('') : ''; }).join('');
    c.innerHTML = head('Notifications') + '<div id="cx-push"></div>' + (list.length ? `<div class="cx-notifs">${rows}</div>` : `<div class="cx-empty">${ic('bell', 'big')}<h2>No notifications yet</h2><p>Likes, replies, mentions, quotes and new followers show up here.</p></div>`);
    hydrate(c);
    if (list.some(n => !n.read)) D.markRead().then(() => window.ROAR_PUSH && window.ROAR_PUSH.refresh()).catch(() => { });
    if (window.ROAR_PUSH) window.ROAR_PUSH.panel(ctx, c.querySelector('#cx-push'), true);
  }


  // ------------------------------------------------------------------ messages (Instagram / WhatsApp style)
  //   #community/messages            inbox (chats) and, on wide screens, an empty chat pane
  //   #community/messages/requests   chats from people you don't follow, waiting for you to accept
  //   #community/messages/<chat id>  one chat
  const EMOJI = ['👍', '❤️', '😂', '😮', '🙏', '✅'];
  const dm = { cid: null, conv: null, msgs: [], timer: null, live: null, typingT: null, reply: null, edit: null, blob: null, inbox: [], canSend: true, sentTyping: 0 };
  function stopChat() {
    clearInterval(dm.timer); dm.timer = null;
    if (dm.live) { try { dm.live.close(); } catch (e) { } dm.live = null; }
    if (dm.blob && dm.blob.url) URL.revokeObjectURL(dm.blob.url);
    Object.assign(dm, { cid: null, conv: null, msgs: [], reply: null, edit: null, blob: null });
    document.documentElement.classList.remove('cx-chat-open');
  }
  // Leaving a chat for another part of My ROAR closes it at once, so what arrives later stays unread
  addEventListener('hashchange', () => { if (dm.cid && !/^#community/.test(location.hash)) stopChat(); });
  const others = c => (c.members || []).filter(m => m.id !== myId);
  const convTitle = c => c.is_group ? (c.title || 'Group') : ((others(c)[0] || {}).display_name || 'Former member');
  function convAvatar(c, size) {
    const o = others(c);
    if (!c.is_group) return avatar(o[0] || { display_name: '?' }, size, false);
    const [a, b] = o;
    return `<span class="dm-stack ${size || ''}">${avatar(a || { display_name: c.title }, 'xs', false)}${b ? avatar(b, 'xs', false) : ''}</span>`;
  }
  function lastLine(c) {
    const l = c.last; if (!l) return '';
    if (l.kind === 'system') return esc(l.body || '');
    const who = l.sender_id === myId ? 'You: ' : c.is_group ? esc(((c.members || []).find(m => m.id === l.sender_id) || { display_name: '' }).display_name.replace(/^Dr\.?\s+/i, '').split(' ')[0]) + ': ' : '';
    const what = l.deleted ? '<i>Message deleted</i>' : l.image && !l.body ? 'Sent a photo' : l.post && !l.body ? 'Shared a post' : esc(l.body || '');
    return who + what;
  }
  async function refreshDmBadge() {
    try {
      const u = await D.dmUnread();
      const n = (u.chats || 0) + (u.requests || 0);
      root().querySelectorAll('[data-dmunread]').forEach(d => { d.hidden = !n; d.textContent = n > 9 ? '9+' : n; });
      return u;
    } catch (e) { return { chats: 0, requests: 0 }; }
  }

  const NOCHAT = () => `<div class="dm-empty">${ic('send', 'big')}<h2>Your messages</h2><p>Send private messages, photos and posts to colleagues, or start a group for your department or study circle.</p><button type="button" class="btn btn-primary small" data-dmnew>New message</button></div>`;
  function listTab(req) {
    dm.reqs = req;
    root().querySelectorAll('.dm-ltabs a').forEach((a, i) => { const on = !!i === req; a.classList.toggle('on', on); a.setAttribute('aria-selected', on); });
  }
  async function messagesView(arg) {
    shell.topic = null;
    const cid = arg && arg !== 'requests' ? arg : null, P = phone();
    if (!cid || !dm.reqs) dm.reqs = arg === 'requests';   // a chat opened from Requests leaves Requests in the list beside it
    const open = root().querySelector('.dm');
    if (open) {   // the messages page is already open: only what changes is drawn
      open.classList.toggle('has-chat', !!cid); listTab(dm.reqs);
      if (!cid) { $('#dm-chat').innerHTML = NOCHAT(); $('#dm-chat [data-dmnew]').addEventListener('click', () => newMessageDialog()); }
      dm.drawList();
      if (P) P.enter(cid ? $('#dm-chat') : null);
      D.inbox().then(l => { dm.inbox = l; if (dm.drawList) dm.drawList(); }).catch(() => { });
      if (cid) await openChat(cid);
      return;
    }
    const requests = dm.reqs;
    const c = shell('messages', `<div class="dm${cid ? ' has-chat' : ''}">
      <aside class="dm-list" aria-label="Chats">
        <header class="dm-lhead"><h1>Messages</h1><button type="button" class="cx-icon-btn" id="dm-new" aria-label="New message" title="New message">${ic('compose')}</button></header>
        <div class="dm-ltabs" role="tablist"><a role="tab" href="#community/messages" class="${requests ? '' : 'on'}" aria-selected="${!requests}">Chats</a><a role="tab" href="#community/messages/requests" class="${requests ? 'on' : ''}" aria-selected="${requests}">Requests <b id="dm-nreq" hidden></b></a></div>
        <label class="cx-search dm-find">${ic('search')}<input type="search" id="dm-q" placeholder="Search chats" aria-label="Search chats" autocomplete="off"></label>
        <div class="dm-rows" id="dm-rows">${rowsWait(5)}</div>
      </aside>
      <section class="dm-chat" id="dm-chat" aria-label="Chat">${cid ? '' : NOCHAT()}</section>
    </div>`);
    root().querySelector('.cx').classList.add('cx-wide');
    c.querySelectorAll('#dm-new, [data-dmnew]').forEach(b => b.addEventListener('click', () => newMessageDialog()));
    const draw = () => {
      const q = ($('#dm-q') || {}).value ? $('#dm-q').value.trim().toLowerCase() : '';
      const requests = dm.reqs, list = dm.inbox.filter(x => (requests ? x.status === 'request' : x.status !== 'request') && (!q || (convTitle(x) + ' ' + others(x).map(m => m.username).join(' ')).toLowerCase().includes(q)));
      const nreq = dm.inbox.filter(x => x.status === 'request').length;
      const b = $('#dm-nreq'); if (b) { b.hidden = !nreq; b.textContent = nreq; }
      const box = $('#dm-rows'); if (!box) return;
      const html = list.length ? list.map(x => {
        const unread = +x.unread > 0 && x.status !== 'request';
        return `<a class="dm-row${x.id === dm.cid ? ' on' : ''}${unread ? ' unread' : ''}" href="#community/messages/${esc(x.id)}">
          ${convAvatar(x, 'md')}<span class="dm-row-main"><b>${esc(convTitle(x))}</b><small>${lastLine(x)}</small></span>
          <span class="dm-row-side"><small>${x.pinned ? ic('pin', 'tiny') + ' ' : ''}${x.last ? ago(x.last.created_at) : ''}</small>${x.muted ? ic('mute', 'tiny') : unread ? `<i class="dm-badge">${+x.unread > 9 ? '9+' : +x.unread}</i>` : ''}</span></a>`;
      }).join('') : `<p class="muted dm-none">${q ? 'No chats match.' : requests ? 'No message requests. Messages from people you don\'t follow wait here until you accept them.' : 'No chats yet. Start one with the pencil button.'}</p>`;
      if (box._is === html) return;   // nothing new: the photos stay as they are
      box._is = box.innerHTML = html; hydrate(box);
    };
    dm.drawList = draw;
    $('#dm-q').addEventListener('input', draw);
    // Chats and Requests: the list changes at once, the page stays
    c.querySelector('.dm-ltabs').addEventListener('click', e => {
      const a = e.target.closest('a'); if (!a) return; e.preventDefault();
      const req = /requests$/.test(a.getAttribute('href')); if (req === dm.reqs && !dm.cid) return;
      if (dm.cid) return go(a.getAttribute('href'));   // on a wide screen, with a chat open beside the list
      listTab(req); ctx.trail.swap(a.getAttribute('href')); draw(); $('#dm-rows').scrollTop = 0;
      if (!FX.calm.matches) $('#dm-rows').animate([{ opacity: 0, transform: `translateX(${req ? 22 : -22}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1)' });
      D.inbox().then(l => { dm.inbox = l; if (dm.drawList) dm.drawList(); }).catch(() => { });
    });
    if (dm.inbox.length) draw();   // the chats seen last, until the new list is here
    const inbox = D.inbox();
    if (cid && dm.inbox.some(x => x.id === cid)) { inbox.then(l => { dm.inbox = l; draw(); }).catch(() => { }); return await openChat(cid); }
    dm.inbox = await inbox;
    draw();
    if (cid) await openChat(cid);
  }

  async function openChat(cid) {
    stopChat();
    dm.cid = cid;
    const box = $('#dm-chat'); if (!box) return;
    let conv = dm.inbox.find(x => x.id === cid);
    if (!conv) { dm.inbox = await D.inbox(); conv = dm.inbox.find(x => x.id === cid); }
    if (!conv) conv = await D.conversation(cid);   // a chat you just opened, with no messages yet
    if (!conv) { box.innerHTML = `<div class="dm-empty">${ic('send', 'big')}<h2>Chat not found</h2><p>You may have left it.</p><a class="btn btn-glass small" href="#community/messages">All chats</a></div>`; return; }
    dm.conv = conv;
    if (dm.reqs !== (conv.status === 'request')) listTab(conv.status === 'request');
    document.documentElement.classList.add('cx-chat-open');
    if (dm.drawList) dm.drawList();
    const other = !conv.is_group ? others(conv)[0] : null;
    const sub = conv.is_group ? `${conv.n || (conv.members || []).length} people` : other ? '@' + esc(other.username) : '';
    box.innerHTML = `
      <header class="dm-head"><a class="cx-icon-btn dm-back" href="#community/messages${conv.status === 'request' ? '/requests' : ''}" aria-label="Back to chats">${ic('back')}</a>
        <a class="dm-who" ${other ? `href="#community/u/${esc(other.username)}"` : 'href="javascript:void 0" data-info'}>${convAvatar(conv, 'sm')}<span><b>${esc(convTitle(conv))}</b><small id="dm-sub">${sub}</small></span></a>
        <button type="button" class="cx-icon-btn" data-info aria-label="Chat details" title="Details">${ic('info')}</button></header>
      <div class="dm-scroll" id="dm-scroll"><div class="dm-earlier" id="dm-earlier"></div><div class="dm-msgs" id="dm-msgs">${'<div class="dm-wait cx-skel"></div>'.repeat(4)}</div><div class="dm-typing" id="dm-typing" hidden><span></span><i></i><i></i><i></i></div></div>
      <div id="dm-foot"></div>`;
    box.querySelectorAll('[data-info]').forEach(b => b.addEventListener('click', e => { e.preventDefault(); chatInfo(); }));
    hydrate(box.querySelector('.dm-head'));
    const [msgs, can] = await Promise.all([D.messages(cid), D.canMessage(cid).catch(() => true)]);
    if (dm.cid !== cid) return;
    dm.msgs = msgs; dm.canSend = can;
    await loadSharedPosts(msgs);
    drawMsgs(true);
    drawFoot();
    $('#dm-scroll').addEventListener('click', onMsgClick);
    if (msgs.length >= 40) earlierBtn();
    if (conv.status !== 'request') D.dmSet(cid, 'read').then(() => { conv.unread = 0; if (dm.drawList) dm.drawList(); refreshDmBadge(); }).catch(() => { });
    dm.live = D.live(cid, () => poll(), t => showTyping(t));
    dm.timer = setInterval(() => { if (!document.getElementById('dm-scroll') || dm.cid !== cid) return stopChat(); poll(); }, dm.live && dm.live.realtime ? 15000 : 5000);
  }
  function earlierBtn() {
    const e = $('#dm-earlier'); if (!e) return;
    e.innerHTML = '<button type="button" class="linklike">Load earlier messages</button>';
    e.querySelector('button').addEventListener('click', async () => {
      const sc = $('#dm-scroll'), h = sc.scrollHeight;
      const older = await D.messages(dm.cid, { before: dm.msgs[0].created_at });
      await loadSharedPosts(older);
      dm.msgs = [...older, ...dm.msgs];
      drawMsgs(false);
      sc.scrollTop = sc.scrollHeight - h;
      if (older.length < 40) e.innerHTML = '<p class="muted">Start of the chat</p>';
    });
  }
  let polling = false;
  async function poll() {
    if (polling || !dm.cid) return; polling = true;
    const cid = dm.cid;
    try {
      const [recent, inbox] = await Promise.all([D.messages(cid), D.inbox()]);
      if (dm.cid !== cid) return;
      dm.inbox = inbox;
      const fresh = inbox.find(x => x.id === cid); if (fresh) dm.conv = Object.assign(dm.conv, fresh);
      const known = new Map(dm.msgs.map(m => [m.id, m]));
      const before = JSON.stringify(dm.msgs.slice(-40).map(m => [m.id, m.body, m.deleted, m.edited_at, (m.reactions || []).map(r => r.user_id + r.emoji).join()]));
      recent.forEach(m => known.set(m.id, m));
      const all = [...known.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
      const added = all.length > dm.msgs.length;
      dm.msgs = all;
      await loadSharedPosts(recent);
      const after = JSON.stringify(dm.msgs.slice(-40).map(m => [m.id, m.body, m.deleted, m.edited_at, (m.reactions || []).map(r => r.user_id + r.emoji).join()]));
      if (before !== after || added) { const sc = $('#dm-scroll'); const atEnd = sc && sc.scrollHeight - sc.scrollTop - sc.clientHeight < 120; drawMsgs(atEnd); if (added) hideTyping(); }
      else drawSeen();
      if (added && dm.conv.status !== 'request' && document.visibilityState === 'visible') { await D.dmSet(cid, 'read'); dm.conv.unread = 0; }
      if (dm.drawList) dm.drawList();
      refreshDmBadge();
    } catch (e) { console.warn(e); } finally { polling = false; }
  }
  async function loadSharedPosts(msgs) {
    const ids = [...new Set(msgs.map(m => m.post_id).filter(id => id && !cache.posts.has(id)))];
    if (ids.length) { try { await decorate(await D.posts({ ids, limit: ids.length })); } catch (e) { console.warn(e); } }
  }
  const dayLabel = v => { const d = new Date(v), t = new Date(); const y = new Date(Date.now() - 864e5);
    const same = (a, b) => a.toDateString() === b.toDateString();
    return same(d, t) ? 'Today' : same(d, y) ? 'Yesterday' : d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: d.getFullYear() === t.getFullYear() ? undefined : 'numeric', timeZone: 'Asia/Kolkata' }); };
  const clock = v => new Date(v).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' });
  function msgHtml(m, prev, next) {
    const day = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString() ? `<div class="dm-day"><span>${dayLabel(m.created_at)}</span></div>` : '';
    if (m.kind === 'system') return day + `<div class="dm-sys">${esc(m.body)}</div>`;
    const mine = m.sender_id === myId;
    const near = (a, b) => a && b && a.kind !== 'system' && b.kind !== 'system' && a.sender_id === b.sender_id && Math.abs(new Date(a.created_at) - new Date(b.created_at)) < 5 * 60000 && new Date(a.created_at).toDateString() === new Date(b.created_at).toDateString();
    const first = !near(prev, m), last = !near(m, next);
    const who = (dm.conv.members || []).find(x => x.id === m.sender_id) || { display_name: 'Former member', username: '' };
    let inner;
    if (m.deleted) inner = `<div class="dm-bubble deleted">${ic('trash', 'tiny')}Message deleted</div>`;
    else {
      const rep = m.reply_to ? dm.msgs.find(x => x.id === m.reply_to) : null;
      const repWho = rep ? (rep.sender_id === myId ? 'You' : ((dm.conv.members || []).find(x => x.id === rep.sender_id) || { display_name: 'Someone' }).display_name) : '';
      const post = m.post_id ? cache.posts.get(m.post_id) : null;
      inner = `<div class="dm-bubble${m.image_path && !m.body && !m.post_id ? ' pic' : ''}">
        ${m.reply_to ? `<button type="button" class="dm-quote" data-jump="${esc(m.reply_to)}"><b>${esc(repWho || 'Reply')}</b><span>${rep ? (rep.deleted ? 'Message deleted' : esc((rep.body || (rep.image_path ? 'Photo' : rep.post_id ? 'Shared post' : '')).slice(0, 120))) : 'Earlier message'}</span></button>` : ''}
        ${m.image_path ? `<button type="button" class="dm-img" data-m="view"><img alt="Photo" data-dmpath="${esc(m.image_path)}"></button>` : ''}
        ${m.post_id ? (post ? `<a class="dm-post" href="#community/p/${esc(post.id)}">${(post.image_paths || [])[0] ? `<img alt="" data-path="${esc(post.image_paths[0])}">` : ''}<span><span class="dm-post-who">${avatar(post.author || {}, 'xs', false)}<b>${esc((post.author || {}).display_name || '')}</b></span><span class="dm-post-text">${post.title ? `<b>${esc(post.title)}</b> ` : ''}${esc(String(post.body).slice(0, 140))}</span></span></a>` : '<span class="dm-post gone">This post is unavailable.</span>') : ''}
        ${m.body ? `<div class="dm-text">${richText(m.body)}</div>` : ''}
        <span class="dm-meta">${m.edited_at ? 'edited · ' : ''}${clock(m.created_at)}</span>
      </div>`;
    }
    const groups = {}; (m.reactions || []).forEach(r => { (groups[r.emoji] = groups[r.emoji] || []).push(r.user_id); });
    const reacts = Object.keys(groups).length ? `<div class="dm-reacts">${Object.entries(groups).map(([e, us]) => `<button type="button" class="${us.includes(myId) ? 'on' : ''}" data-m="react1" data-e="${esc(e)}" title="${esc(us.map(u => u === myId ? 'You' : ((dm.conv.members || []).find(x => x.id === u) || { display_name: 'Someone' }).display_name).join(', '))}">${e}${us.length > 1 ? `<small>${us.length}</small>` : ''}</button>`).join('')}</div>` : '';
    const tools = m.deleted ? '' : `<div class="dm-tools">${dm.canSend ? `<button type="button" data-m="react" aria-label="React">${ic('smile')}</button><button type="button" data-m="reply" aria-label="Reply">${ic('reply')}</button>` : ''}<button type="button" data-m="more" aria-label="More">${ic('more')}</button></div>`;
    return day + `<div class="dm-msg ${mine ? 'mine' : 'theirs'}${first ? ' first' : ''}${last ? ' last' : ''}" data-mid="${esc(m.id)}" id="dm-${esc(m.id)}">
      ${!mine && dm.conv.is_group ? `<span class="dm-av">${last ? `<a href="#community/u/${esc(who.username)}" tabindex="-1">${avatar(who, 'xs', false)}</a>` : ''}</span>` : ''}
      <div class="dm-col">${!mine && dm.conv.is_group && first ? `<span class="dm-name">${esc(who.display_name)}</span>` : ''}<div class="dm-line">${inner}${tools}</div>${reacts}</div></div>`;
  }
  function drawMsgs(scroll) {
    const box = $('#dm-msgs'); if (!box) return;
    const ms = dm.msgs;
    box.innerHTML = ms.length ? ms.map((m, i) => msgHtml(m, ms[i - 1], ms[i + 1])).join('') : `<div class="dm-hello">${convAvatar(dm.conv, 'lg')}<b>${esc(convTitle(dm.conv))}</b><small>${dm.conv.is_group ? 'Say hello to the group.' : 'Say hello. Only the two of you can see this chat.'}</small></div>`;
    drawSeen();
    hydrate(box);
    if (scroll) {
      const sc = $('#dm-scroll'); const end = () => { sc.scrollTop = sc.scrollHeight; };
      requestAnimationFrame(end); setTimeout(end, 150);
      box.querySelectorAll('img').forEach(i => { if (!i.complete || !i.src) i.addEventListener('load', () => { if (sc.scrollHeight - sc.scrollTop - sc.clientHeight < 400) end(); }, { once: true }); });
    }
  }
  // "Seen" under your last message: in a one-to-one chat when they have read it; in a group, how many have
  function drawSeen() {
    const box = $('#dm-msgs'); if (!box) return;
    box.querySelectorAll('.dm-seen').forEach(x => x.remove());
    const lastMine = [...dm.msgs].reverse().find(m => m.sender_id === myId && m.kind === 'text');
    if (!lastMine || dm.msgs[dm.msgs.length - 1].id !== lastMine.id) return;
    const readers = others(dm.conv).filter(o => o.last_read_at && o.last_read_at >= lastMine.created_at);
    const el = document.getElementById('dm-' + lastMine.id); if (!el) return;
    const txt = dm.conv.is_group ? (readers.length ? `Seen by ${readers.length === others(dm.conv).length ? 'everyone' : readers.map(r => r.display_name.replace(/^Dr\.?\s+/i, '').split(' ')[0]).join(', ')}` : 'Sent') : readers.length ? 'Seen' : 'Sent';
    el.querySelector('.dm-col').insertAdjacentHTML('beforeend', `<span class="dm-seen">${txt}</span>`);
  }
  function showTyping(t) {
    if (!t || t.id === myId) return;
    const el = $('#dm-typing'); if (!el) return;
    el.querySelector('span').textContent = (dm.conv.is_group ? (t.name || 'Someone').replace(/^Dr\.?\s+/i, '').split(' ')[0] : '') + ' ';
    el.hidden = false;
    const sc = $('#dm-scroll'); if (sc.scrollHeight - sc.scrollTop - sc.clientHeight < 160) sc.scrollTop = sc.scrollHeight;
    clearTimeout(dm.typingT); dm.typingT = setTimeout(hideTyping, 4000);
  }
  function hideTyping() { const el = $('#dm-typing'); if (el) el.hidden = true; }

  function drawFoot() {
    const f = $('#dm-foot'); if (!f) return;
    const conv = dm.conv, other = !conv.is_group ? others(conv)[0] : null;
    if (conv.status === 'request') {
      const from = (conv.members || []).find(m => m.id === (conv.last || {}).sender_id) || other || {};
      f.innerHTML = `<div class="dm-request"><p><b>${esc(from.display_name || 'Someone')}</b> wants to send you a message. They won't know you've seen it until you accept.</p>
        <div><button type="button" class="btn btn-glass small" data-req="block">Block</button><button type="button" class="btn btn-glass small" data-req="delete">Delete</button><button type="button" class="btn btn-primary small" data-req="accept">Accept</button></div></div>`;
      f.querySelectorAll('[data-req]').forEach(b => b.addEventListener('click', async () => {
        try {
          if (b.dataset.req === 'accept') { await D.dmSet(conv.id, 'accept'); await D.dmSet(conv.id, 'read'); conv.status = 'active'; ctx.toast('Accepted'); go('#community/messages/' + conv.id); return; }
          if (b.dataset.req === 'block') { if (!confirm(`Block ${from.display_name}? They won't be able to message you, follow you or comment on your posts.`)) return; await setBlock(from, true, true); }
          await D.dmSet(conv.id, 'clear'); ctx.toast('Request deleted'); go('#community/messages/requests');
        } catch (e) { ctx.fail(e); }
      }));
      return;
    }
    if (other && cache.blocked.has(other.id)) {
      f.innerHTML = `<div class="dm-request"><p>You blocked ${esc(other.display_name)}. Unblock them to send messages.</p><div><button type="button" class="btn btn-glass small" id="dm-unblock">Unblock</button></div></div>`;
      $('#dm-unblock').addEventListener('click', async () => { await setBlock(other, false); openChat(conv.id); });
      return;
    }
    if (!dm.canSend) { f.innerHTML = `<div class="dm-request"><p>You can't reply to this chat.</p></div>`; return; }
    f.innerHTML = `<form class="dm-composer" id="dm-form" autocomplete="off">
      <div class="dm-ctx" id="dm-ctx" hidden></div>
      <div class="dm-attach" id="dm-attach" hidden></div>
      <div class="dm-crow">
        <button type="button" class="cx-icon-btn accent" id="dm-photo" aria-label="Send a photo" title="Photo">${ic('image')}</button>
        <textarea id="dm-text" rows="1" maxlength="4000" placeholder="Message…" aria-label="Message"></textarea>
        ${FX.foldHTML('Send', { w: 76, h: 42, id: 'dm-send', disabled: true })}
      </div></form>`;
    const ta = $('#dm-text'), send = $('#dm-send');
    const upd = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight + 2, 160) + 'px'; ta.style.overflowY = ta.scrollHeight > 160 ? 'auto' : 'hidden'; send.disabled = !ta.value.trim() && !dm.blob; };
    ta.addEventListener('input', () => {
      upd();
      if (dm.live && ta.value && Date.now() - dm.sentTyping > 2500) { dm.sentTyping = Date.now(); try { dm.live.typing(me.display_name); } catch (e) { } }
    });
    ta.addEventListener('keydown', e => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); $('#dm-form').requestSubmit(); }
      if (e.key === 'Escape' && (dm.reply || dm.edit)) { setCtx(null); }
      if (e.key === 'ArrowUp' && !ta.value) { const m = [...dm.msgs].reverse().find(x => x.sender_id === myId && x.kind === 'text' && !x.deleted && x.body && Date.now() - new Date(x.created_at) < 15 * 60000); if (m) { e.preventDefault(); setCtx('edit', m); } }
    });
    $('#dm-photo').addEventListener('click', async () => {
      const [file] = await pickFiles(false); if (!file) return;
      try { const b = await shrink(file, ctx.LIVE ? 1600 : 900, false, ctx.LIVE ? 0.85 : 0.72); if (dm.blob && dm.blob.url) URL.revokeObjectURL(dm.blob.url); b.url = URL.createObjectURL(b); dm.blob = b; drawAttach(); upd(); } catch (err) { ctx.fail(err); }
    });
    $('#dm-form').addEventListener('submit', async e => {
      e.preventDefault();
      const body = ta.value.trim();
      if (!body && !dm.blob) return;
      if (dm.blob && !($('#dm-ok') || {}).checked) { ctx.toast('Please confirm the photo shows nothing that could identify a patient.'); return; }
      send.disabled = true;
      try {
        if (dm.edit) { const m = dm.edit; await D.editMessage(m, body); m.body = body; m.edited_at = new Date().toISOString(); setCtx(null); ta.value = ''; drawMsgs(false); }
        else {
          const blob = dm.blob, reply = dm.reply;
          ta.value = ''; dm.blob = null; drawAttach(); setCtx(null);
          const cid = dm.cid; upd(); ta.focus();
          try {
            await FX.fold(send).play(async () => {
              const m = await D.sendMessage(cid, { body: body || null, reply_to: reply ? reply.id : null }, blob);
              if (blob && blob.url) URL.revokeObjectURL(blob.url);
              if (dm.cid !== cid) return;   // another chat was opened meanwhile
              if (m && !dm.msgs.some(x => x.id === m.id)) dm.msgs.push({ reactions: [], ...m });
              dm.conv.last = { ...m, image: !!m.image_path, post: !!m.post_id }; dm.conv.last_message_at = m.created_at;
              drawMsgs(true);
              dm.inbox = [dm.conv, ...dm.inbox.filter(x => x.id !== dm.cid)]; if (dm.drawList) dm.drawList();
            });
          } catch (err) {   // nothing is lost: the words and the photo go back where they were
            if (dm.cid === cid && !ta.value) ta.value = body;
            if (dm.cid === cid && blob && !dm.blob) { dm.blob = blob; drawAttach(); }
            throw err;
          }
        }
      } catch (err) { ctx.fail(err); }
      upd(); ta.focus();
    });
    upd();
    if (!matchMedia('(pointer: coarse)').matches) ta.focus();
  }
  function drawAttach() {
    const a = $('#dm-attach'); if (!a) return;
    a.hidden = !dm.blob;
    a.innerHTML = dm.blob ? `<span class="cm-thumb"><img alt="" src="${dm.blob.url}"><button type="button" aria-label="Remove photo">×</button></span>
      <label class="dm-ok"><input type="checkbox" id="dm-ok"> Nothing in this photo can identify a patient (no names, faces, ID numbers or burned-in scan details).</label>` : '';
    if (dm.blob) a.querySelector('button').addEventListener('click', () => { URL.revokeObjectURL(dm.blob.url); dm.blob = null; drawAttach(); const ta = $('#dm-text'); if (ta) ta.dispatchEvent(new Event('input')); });
  }
  function setCtx(kind, m) {
    dm.reply = kind === 'reply' ? m : null; dm.edit = kind === 'edit' ? m : null;
    const c = $('#dm-ctx'), ta = $('#dm-text'); if (!c) return;
    c.hidden = !kind; const sb = $('#dm-send'); if (sb) FX.fold(sb).label(kind === 'edit' ? 'Save' : 'Send');
    if (!kind) { c.innerHTML = ''; if (ta && ta.dataset.editing) { ta.value = ''; delete ta.dataset.editing; ta.dispatchEvent(new Event('input')); } return; }
    const who = m.sender_id === myId ? 'yourself' : ((dm.conv.members || []).find(x => x.id === m.sender_id) || { display_name: 'them' }).display_name;
    c.innerHTML = `${ic(kind === 'edit' ? 'edit' : 'reply')}<span><b>${kind === 'edit' ? 'Editing message' : 'Replying to ' + esc(who)}</b><small>${esc((m.body || (m.image_path ? 'Photo' : 'Shared post')).slice(0, 100))}</small></span><button type="button" class="cx-icon-btn" aria-label="Cancel">${ic('x')}</button>`;
    c.querySelector('button').addEventListener('click', () => setCtx(null));
    if (kind === 'edit') { ta.value = m.body || ''; ta.dataset.editing = '1'; ta.dispatchEvent(new Event('input')); }
    ta.focus();
  }

  let pressT = null;
  async function onMsgClick(e) {
    const jump = e.target.closest('[data-jump]');
    if (jump) { const el = document.getElementById('dm-' + jump.dataset.jump); if (el) { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1200); } return; }
    const row = e.target.closest('.dm-msg'); if (!row) return;
    const m = dm.msgs.find(x => x.id === row.dataset.mid); if (!m) return;
    const b = e.target.closest('[data-m]');
    if (!b) { if (matchMedia('(pointer: coarse)').matches && !e.target.closest('a')) { document.querySelectorAll('.dm-msg.sel').forEach(x => x !== row && x.classList.remove('sel')); row.classList.toggle('sel'); } return; }
    const a = b.dataset.m;
    if (a === 'view') { const img = b.querySelector('img'); if (img && img.src) { const d = dialog('cm-lightbox', `<img alt="Photo" src="${img.src}"><button class="cm-lb close" aria-label="Close">×</button>`); d.querySelector('.close').onclick = () => d.close(); } return; }
    if (a === 'reply') return setCtx('reply', m);
    if (a === 'react1') return react(m, b.dataset.e);
    if (a === 'react') {
      document.querySelectorAll('.dm-picker').forEach(x => x.remove());
      const p = document.createElement('div'); p.className = 'dm-picker'; p.setAttribute('role', 'menu');
      p.innerHTML = EMOJI.map(x => `<button type="button" role="menuitem" aria-label="React ${x}">${x}</button>`).join('');
      document.body.appendChild(p);
      const r = b.getBoundingClientRect();
      p.style.top = (window.scrollY + r.top - p.offsetHeight - 6) + 'px';
      p.style.left = Math.max(8, Math.min(window.scrollX + r.left + r.width / 2 - p.offsetWidth / 2, document.documentElement.clientWidth - p.offsetWidth - 8)) + 'px';
      const close = () => { p.remove(); document.removeEventListener('pointerdown', off, true); };
      const off = ev => { if (!p.contains(ev.target)) close(); };
      p.addEventListener('click', ev => { const x = ev.target.closest('button'); if (!x) return; close(); react(m, x.textContent); });
      setTimeout(() => document.addEventListener('pointerdown', off, true), 0);
      p.querySelector('button').focus();
      return;
    }
    if (a === 'more') {
      const mine = m.sender_id === myId, fresh = Date.now() - new Date(m.created_at) < 15 * 60000;
      menu(b, [
        m.body && { icon: 'copy', label: 'Copy text', run: async () => { try { await navigator.clipboard.writeText(m.body); ctx.toast('Copied'); } catch (err) { } } },
        dm.canSend && { icon: 'reply', label: 'Reply', run: () => setCtx('reply', m) },
        mine && fresh && m.body && { icon: 'edit', label: 'Edit', run: () => setCtx('edit', m) },
        mine && { icon: 'trash', label: 'Delete for everyone', danger: true, run: async () => { if (!confirm('Delete this message for everyone in the chat?')) return; try { await D.deleteMessage(m); Object.assign(m, { deleted: true, body: null, image_path: null, post_id: null }); drawMsgs(false); } catch (err) { ctx.fail(err); } } },
        !mine && { icon: 'flag', label: 'Report message', danger: true, run: () => reportDialog({ message: m }) },
      ]);
    }
  }
  async function react(m, emoji) {
    const mine = (m.reactions || []).find(r => r.user_id === myId);
    const next = mine && mine.emoji === emoji ? null : emoji;
    m.reactions = (m.reactions || []).filter(r => r.user_id !== myId);
    if (next) m.reactions.push({ message_id: m.id, user_id: myId, emoji: next });
    drawMsgs(false);
    try { await D.react(m, next); } catch (e) { ctx.fail(e); }
  }

  // Chat details: people, mute, rename, add people, leave or delete, block
  async function chatInfo() {
    const conv = dm.conv; if (!conv) return;
    const me_ = (conv.members || []).find(m => m.id === myId) || {};
    const admin = conv.is_group && (conv.role === 'admin' || me_.role === 'admin');
    const other = !conv.is_group ? others(conv)[0] : null;
    const d = dialog('cx-dialog dm-info', `<div><div class="cx-dhead"><span></span><h2>Details</h2><button class="cx-icon-btn" data-x aria-label="Close">${ic('x')}</button></div>
      <div class="dm-info-body">
        <div class="dm-info-top">${other && other.avatar_path ? `<button type="button" class="dm-pic" aria-label="Show ${esc(other.display_name)}'s picture">${convAvatar(conv, 'lg')}</button>` : convAvatar(conv, 'lg')}<b>${esc(convTitle(conv))}</b>${other ? `<a href="#community/u/${esc(other.username)}" data-close>@${esc(other.username)} · View profile</a>` : `<small>${(conv.members || []).length} people</small>`}</div>
        ${conv.is_group ? `<form class="dm-rename" id="dm-rename"><input id="dm-title" maxlength="80" value="${esc(conv.title || '')}" aria-label="Group name"><button class="btn btn-glass small">Rename</button></form>` : ''}
        <label class="dm-switch"><input type="checkbox" id="dm-pin"${conv.pinned ? ' checked' : ''}><span>Pin to the top</span><small>Keep it above your other chats (up to 5)</small></label>
        <label class="dm-switch"><input type="checkbox" id="dm-mute"${conv.muted ? ' checked' : ''}><span>Mute this chat</span><small>No unread count for it</small></label>
        ${conv.is_group ? `<h3>People</h3><div class="dm-people">${(conv.members || []).map(m => `<div class="cx-person"><a href="#community/u/${esc(m.username)}" data-close>${avatar(m, 'sm', false)}</a><a class="cx-pname" href="#community/u/${esc(m.username)}" data-close><b>${esc(m.display_name)}${m.id === myId ? ' (you)' : ''}</b><small>@${esc(m.username)}${m.role === 'admin' ? ' · Admin' : ''}</small></a>
            ${admin && m.id !== myId ? `<button type="button" class="cx-icon-btn" data-person="${esc(m.id)}" aria-label="Options for ${esc(m.display_name)}">${ic('more')}</button>` : ''}</div>`).join('')}</div>
          ${admin ? `<button type="button" class="btn btn-glass small wide" id="dm-addppl">${ic('plus')} Add people</button>` : ''}` : ''}
        <div class="dm-info-danger">
          ${conv.is_group ? '<button type="button" class="linklike danger" id="dm-leave">Leave group</button>' : `<button type="button" class="linklike danger" id="dm-block">${cache.blocked.has(other && other.id) ? 'Unblock' : 'Block'} ${esc(other ? other.display_name : '')}</button>`}
          <button type="button" class="linklike danger" id="dm-report">Report ${conv.is_group ? 'this group' : esc(other ? other.display_name : 'this chat')}</button>
          <button type="button" class="linklike danger" id="dm-clear">Delete chat for me</button>
        </div>
        <p class="muted dm-private">${ic('shield', 'tiny')} Only the people in this chat can read it. The Founders' Council can't. If someone is abusive, report the chat or a single message: the Council sees only the messages you choose to include.</p>
      </div></div>`);
    const q = s => d.querySelector(s);
    q('[data-x]').onclick = () => d.close();
    d.querySelectorAll('[data-close]').forEach(a => a.addEventListener('click', () => d.close()));
    q('#dm-pin').addEventListener('change', async e => { try { await D.dmSet(conv.id, e.target.checked ? 'pin' : 'unpin'); conv.pinned = e.target.checked; const i = dm.inbox.find(x => x.id === conv.id); if (i) i.pinned = conv.pinned; dm.inbox.sort((a, b) => (b.pinned - a.pinned) || b.last_message_at.localeCompare(a.last_message_at)); if (dm.drawList) dm.drawList(); } catch (err) { e.target.checked = !e.target.checked; ctx.fail(err); } });
    q('#dm-mute').addEventListener('change', async e => { try { await D.dmSet(conv.id, e.target.checked ? 'mute' : 'unmute'); conv.muted = e.target.checked; if (dm.drawList) dm.drawList(); refreshDmBadge(); } catch (err) { ctx.fail(err); } });
    const rn = q('#dm-rename'); if (rn) rn.addEventListener('submit', async e => { e.preventDefault(); try { await D.dmRename(conv.id, q('#dm-title').value); d.close(); poll(); ctx.toast('Group renamed'); const t = root().querySelector('.dm-who b'); if (t) t.textContent = q('#dm-title').value.trim(); } catch (err) { ctx.fail(err); } });
    const pic = d.querySelector('.dm-pic'); if (pic) pic.addEventListener('click', () => { const i = pic.querySelector('img'); if (i && i.src) window.ROAR_POPUP?.photo({ src: i.src, name: other.display_name, sub: '@' + other.username, from: pic }); });
    d.querySelectorAll('[data-person]').forEach(b => b.addEventListener('click', () => {
      const m = conv.members.find(x => x.id === b.dataset.person);
      menu(b, [
        m.role !== 'admin' && { icon: 'shield', label: 'Make admin', run: async () => { try { await D.dmMember(conv.id, m.id, 'admin'); d.close(); poll(); } catch (e) { ctx.fail(e); } } },
        { icon: 'x', label: 'Remove from group', danger: true, run: async () => { if (!confirm(`Remove ${m.display_name} from the group?`)) return; try { await D.dmMember(conv.id, m.id, 'remove'); d.close(); poll(); } catch (e) { ctx.fail(e); } } },
      ]);
    }));
    const add = q('#dm-addppl'); if (add) add.addEventListener('click', () => { d.close(); newMessageDialog({ addTo: conv }); });
    const lv = q('#dm-leave'); if (lv) lv.addEventListener('click', async () => { if (!confirm('Leave this group? You will stop getting its messages.')) return; try { await D.dmMember(conv.id, myId, 'leave'); d.close(); ctx.toast('You left the group'); go('#community/messages'); } catch (e) { ctx.fail(e); } });
    const bl = q('#dm-block'); if (bl) bl.addEventListener('click', async () => { const on = !cache.blocked.has(other.id); if (on && !confirm(`Block ${other.display_name}? They won't be able to message you, follow you or comment on your posts, and you won't see their posts.`)) return; try { await setBlock(other, on); d.close(); openChat(conv.id); } catch (e) { ctx.fail(e); } });
    q('#dm-report').addEventListener('click', () => { d.close(); reportChatDialog(conv, other); });
    q('#dm-clear').addEventListener('click', async () => { if (!confirm('Delete this chat from your list? The messages disappear for you only. If they write again, the chat comes back.')) return; try { await D.dmSet(conv.id, 'clear'); d.close(); ctx.toast('Chat deleted'); go('#community/messages'); } catch (e) { ctx.fail(e); } });
  }

  // Report a whole chat: the reporter picks which of the other people's messages the Council sees
  function reportChatDialog(conv, other) {
    const pick = (dm.msgs || []).filter(m => m.sender_id !== myId && m.kind === 'text' && !m.deleted).slice(-30).reverse();
    const fmt = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    const d = dialog('cx-dialog', `<form method="dialog" class="pform cx-pad2">
      <h2>Report ${conv.is_group ? 'this group chat' : 'chat with ' + esc(other ? other.display_name : 'this person')}</h2>
      <p class="muted" style="margin:0 0 14px;font-size:.9rem">The Founders' Council sees only the messages you tick below, not the rest of the chat. ${conv.is_group ? 'Nobody' : esc(other ? other.display_name : 'The other person')} isn't told who reported.</p>
      <div class="cm-reasons">${REASONS.map((r, i) => `<label><input type="radio" name="r" value="${esc(r)}"${i === 0 ? ' checked' : ''}> ${esc(r)}</label>`).join('')}</div>
      ${pick.length ? `<fieldset class="cm-pick"><legend>Messages to include <small class="muted">(up to 20, newest first)</small></legend>
        ${pick.map(m => { const a = conv.is_group ? ((conv.members || []).find(x => x.id === m.sender_id) || {}).display_name : ''; return `<label><input type="checkbox" name="m" value="${esc(m.id)}"> <span><small class="muted">${esc(fmt(m.created_at))}${a ? ' · ' + esc(a) : ''}</small><br>${m.body ? esc(m.body.slice(0, 200)) + (m.body.length > 200 ? '…' : '') : m.image_path ? '[photo]' : '[shared post]'}</span></label>`; }).join('')}
      </fieldset>` : '<p class="muted" style="font-size:.9rem">There are no messages from others in this chat to include.</p>'}
      <label for="cm-rdet" style="margin-top:12px">Anything else? (optional)</label>
      <textarea id="cm-rdet" rows="3" maxlength="1000"></textarea>
      <p class="msg" id="cm-rmsg" role="status"></p>
      <div class="cx-form-actions"><button value="cancel" class="btn btn-glass small" formnovalidate>Cancel</button><button value="send" class="btn btn-primary small" id="cm-rsend">Send report</button></div>
    </form>`);
    const boxes = [...d.querySelectorAll('[name="m"]')];
    boxes.forEach(b => b.addEventListener('change', () => {
      const n = boxes.filter(x => x.checked).length;
      boxes.forEach(x => { if (!x.checked) x.disabled = n >= 20; });
      d.querySelector('#cm-rmsg').textContent = n ? `${n} message${n > 1 ? 's' : ''} will be shared with the Council.` : '';
    }));
    d.addEventListener('close', async () => {
      if (d.returnValue !== 'send') return;
      const ids = boxes.filter(b => b.checked).map(b => b.value);
      try { await D.reportChat(conv, ids, d.querySelector('[name="r"]:checked').value, d.querySelector('#cm-rdet').value.trim() || null); ctx.toast("Thanks. The Founders' Council will review it."); } catch (e) { ctx.fail(e); }
    });
  }

  // New chat, new group, or add people to a group
  function newMessageDialog(o = {}) {
    const picked = new Map();
    const d = dialog('cx-dialog dm-new', `<form method="dialog" novalidate><div class="cx-dhead"><button value="cancel" class="cx-icon-btn" aria-label="Close" formnovalidate>${ic('x')}</button><h2>${o.addTo ? 'Add people' : 'New message'}</h2><span></span></div>
      <div class="dm-new-body">
        <div class="dm-to"><span>To:</span><span id="dm-chips"></span><input id="dm-search" placeholder="Search people" aria-label="Search people" autocomplete="off"></div>
        <div class="dm-group" id="dm-group" hidden><input id="dm-gname" maxlength="80" placeholder="Group name (required for a group)" aria-label="Group name"></div>
        <div class="cx-dlist" id="dm-people"></div>
        <p class="msg" id="dm-msg" role="status"></p>
      </div>
      <footer class="cx-dfoot"><span class="muted" id="dm-hint">${o.addTo ? 'Choose people to add.' : 'Choose one person for a private chat, or several for a group.'}</span><span class="spacer"></span><button class="btn btn-primary small" id="dm-go" disabled>${o.addTo ? 'Add' : 'Chat'}</button></footer></form>`);
    const q = s => d.querySelector(s);
    d.querySelector('form').addEventListener('submit', e => { if (!e.submitter || e.submitter.value !== 'cancel') e.preventDefault(); });
    const sync = () => {
      q('#dm-chips').innerHTML = [...picked.values()].map(p => `<button type="button" class="dm-chip" data-un="${esc(p.id)}">${esc(p.display_name)} ×</button>`).join('');
      q('#dm-chips').querySelectorAll('[data-un]').forEach(b => b.addEventListener('click', () => { picked.delete(b.dataset.un); sync(); list(); }));
      const group = !o.addTo && picked.size > 1;
      q('#dm-group').hidden = !group;
      q('#dm-go').disabled = !picked.size;
      q('#dm-go').textContent = o.addTo ? 'Add' : group ? 'Create group' : 'Chat';
    };
    const already = new Set(o.addTo ? (o.addTo.members || []).map(m => m.id) : []);
    let t;
    const list = async () => {
      const s = q('#dm-search').value.trim();
      let ppl = await D.people({ search: s, limit: 40 });
      if (!s) { const f = ppl.filter(p => cache.following.has(p.id)); ppl = [...f, ...ppl.filter(p => !cache.following.has(p.id))]; }
      ppl = ppl.filter(p => p.id !== myId && !already.has(p.id) && !cache.blocked.has(p.id)).slice(0, 25);
      const box = q('#dm-people');
      box.innerHTML = ppl.length ? ppl.map(p => `<label class="cx-person dm-pick"><span>${avatar(p, 'sm', false)}</span><span class="cx-pname"><b>${esc(p.display_name)}</b><small>@${esc(p.username)}${p.stage ? ' · ' + esc(p.stage) : ''}</small></span><input type="checkbox" data-id="${esc(p.id)}"${picked.has(p.id) ? ' checked' : ''} aria-label="Choose ${esc(p.display_name)}"></label>`).join('') : '<p class="muted cx-pad">No one found.</p>';
      box.querySelectorAll('input[data-id]').forEach(c => c.addEventListener('change', () => { const p = ppl.find(x => x.id === c.dataset.id); if (c.checked) picked.set(p.id, p); else picked.delete(p.id); sync(); }));
      hydrate(box);
    };
    q('#dm-search').addEventListener('input', () => { clearTimeout(t); t = setTimeout(list, 250); });
    setTimeout(() => q('#dm-search').focus(), 30);
    list();
    q('#dm-go').addEventListener('click', async e => {
      e.preventDefault();
      const ids = [...picked.keys()];
      const msg = (x, k) => { q('#dm-msg').textContent = x; q('#dm-msg').className = 'msg ' + (k || ''); };
      try {
        q('#dm-go').disabled = true;
        if (o.addTo) { await D.dmAdd(o.addTo.id, ids); d.close(); ctx.toast('Added'); dm.inbox = await D.inbox(); openChat(o.addTo.id); return; }
        let cid;
        if (ids.length === 1) cid = await D.dmOpen(ids[0]);
        else { const name = q('#dm-gname').value.trim(); if (!name) { q('#dm-go').disabled = false; q('#dm-gname').focus(); return msg('Give the group a name.', 'err'); } cid = await D.dmGroup(name, ids); }
        d.close();
        go('#community/messages/' + cid);
      } catch (err) { msg(err.message, 'err'); q('#dm-go').disabled = false; }
    });
  }

  // Send a post to people or chats (Instagram's paper plane)
  async function sendPostDialog(p) {
    const d = dialog('cx-dialog dm-new', `<form method="dialog" novalidate><div class="cx-dhead"><button value="cancel" class="cx-icon-btn" aria-label="Close" formnovalidate>${ic('x')}</button><h2>Send</h2><span></span></div>
      <div class="dm-new-body">
        <label class="cx-search">${ic('search')}<input id="dm-search" placeholder="Search people" aria-label="Search people" autocomplete="off"></label>
        <div class="dm-sendgrid" id="dm-targets">${rowsWait(3)}</div>
        <input id="dm-note" class="dm-note" maxlength="1000" placeholder="Write a message (optional)" aria-label="Message">
        <p class="msg" id="dm-msg" role="status"></p>
      </div>
      <footer class="cx-dfoot"><button type="button" class="btn btn-glass small" id="dm-copy">${ic('link')} Copy link</button><span class="spacer"></span><button class="btn btn-primary small" id="dm-go" disabled>Send</button></footer></form>`);
    const q = s => d.querySelector(s);
    d.querySelector('form').addEventListener('submit', e => { if (!e.submitter || e.submitter.value !== 'cancel') e.preventDefault(); });
    q('#dm-copy').addEventListener('click', () => { d.close(); share(p); });
    const picked = new Map();   // key -> {cid} or {user}
    const inbox = await D.inbox().catch(() => []);
    const draw = async () => {
      const s = q('#dm-search').value.trim().toLowerCase();
      let items = inbox.filter(c => c.status !== 'request' && (!s || convTitle(c).toLowerCase().includes(s))).slice(0, 12).map(c => ({ key: 'c' + c.id, cid: c.id, title: convTitle(c), av: convAvatar(c, 'md') }));
      const ppl = (await D.people({ search: s, limit: 30 })).filter(x => x.id !== myId && !cache.blocked.has(x.id) && !inbox.some(c => !c.is_group && others(c)[0] && others(c)[0].id === x.id));
      items = [...items, ...ppl.slice(0, 18 - items.length).map(x => ({ key: 'u' + x.id, user: x.id, title: x.display_name, av: avatar(x, 'md', false) }))];
      const box = q('#dm-targets');
      box.innerHTML = items.length ? items.map(i => `<button type="button" class="dm-target${picked.has(i.key) ? ' on' : ''}" data-key="${esc(i.key)}">${i.av}<span>${esc(i.title)}</span><i>${ic('check')}</i></button>`).join('') : '<p class="muted cx-pad">No one found.</p>';
      box.querySelectorAll('[data-key]').forEach(b => b.addEventListener('click', () => { const i = items.find(x => x.key === b.dataset.key); if (picked.has(i.key)) picked.delete(i.key); else picked.set(i.key, i); b.classList.toggle('on'); q('#dm-go').disabled = !picked.size; q('#dm-go').textContent = picked.size > 1 ? `Send separately (${picked.size})` : 'Send'; }));
      hydrate(box);
    };
    let t; q('#dm-search').addEventListener('input', () => { clearTimeout(t); t = setTimeout(draw, 250); });
    await draw();
    q('#dm-go').addEventListener('click', async e => {
      e.preventDefault(); q('#dm-go').disabled = true;
      const note = q('#dm-note').value.trim();
      let sent = 0;
      for (const i of picked.values()) {
        try { const cid = i.cid || await D.dmOpen(i.user); await D.sendMessage(cid, { post_id: p.id, body: note || null }); sent++; }
        catch (err) { q('#dm-msg').textContent = `${i.title}: ${err.message}`; q('#dm-msg').className = 'msg err'; }
      }
      if (sent) { ctx.toast(sent === 1 ? 'Sent' : `Sent to ${sent} chats`); refreshDmBadge(); }
      if (sent === picked.size) d.close(); else q('#dm-go').disabled = false;
    });
  }

  // Block and mute (Twitter): blocking works both ways; muting is private
  async function setBlock(p, on, quiet) {
    changes++; await D.block(p.id, on);
    if (on) { cache.blocked.add(p.id); cache.following.delete(p.id); } else cache.blocked.delete(p.id);
    if (!quiet) ctx.toast(on ? `Blocked ${p.display_name}` : `Unblocked ${p.display_name}`);
  }
  async function setMute(p, on) {
    changes++; await D.mute(p.id, on);
    if (on) cache.muted.add(p.id); else cache.muted.delete(p.id);
    ctx.toast(on ? `Muted ${p.display_name}. You won't see their posts or notifications.` : `Unmuted ${p.display_name}`);
  }
  async function messageUser(p) {
    try { const cid = await D.dmOpen(p.id); go('#community/messages/' + cid); } catch (e) { ctx.fail(e); }
  }

  // Unread counts for the badge on the Community tab (used by push.js on every page of My ROAR)
  async function unread(c) {
    if (!ctx) { ctx = c; myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email; }
    D = D || layer();
    const [n, d] = await Promise.all([D.unread().catch(() => 0), D.dmUnread().catch(() => ({ chats: 0, requests: 0 }))]);
    return { notifs: n || 0, chats: (d && d.chats) || 0, requests: (d && d.requests) || 0 };
  }
  // For the panels in the header (js/inbox.js)
  const ready = () => { if (!D) throw new Error('Still loading. Try again in a moment.'); return D; };
  const peek = {
    get myId() { return myId; },
    notifications: async () => ready().notifications(), messages: async () => ready().inbox(), markRead: async id => ready().markRead(id),
    photos: async paths => ready().urls(paths),
    send: async (cid, text) => { const m = await ready().sendMessage(cid, { body: text, reply_to: null }); ready().dmSet(cid, 'read').catch(() => { }); return m; },
  };
  // "Message" on a member's card, from the home page or the directory
  async function message(c, username) {
    ctx = c; myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || layer();
    try { const p = await D.profile(username); if (!p) throw new Error('This member has no Community profile yet.'); await messageUser(p); } catch (e) { ctx.fail(e); }
  }
  // What the pages in together.js need from here: your profile, signed photo links, pictures and a new post
  async function kit(c) {
    ctx = c; myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || layer();
    return { profile: () => D.myProfile(), photos: paths => D.urls(paths), pickFiles, shrink, upload: b => D.putPicture(b), createPost: f => D.createPost(f, []) };
  }
  // The plus button and the "Go to" list of the phone (phone.js) work from any page of My ROAR
  async function enter(c) {
    ctx = c; myId = ctx.LIVE ? ctx.sess.id : ctx.sess.email;
    D = D || layer();
    me = me && me.id === myId ? me : await D.myProfile();
    if (!me) { ctx.toast('Choose a name for Community first.'); go('#community'); return false; }
    return true;
  }
  const write = async (c, o) => { if (await enter(c)) compose(o || {}); };
  const story = async c => { if (await enter(c)) await addStory(); };
  async function find(c, q) {
    if (!await enter(c)) return [];
    const l = await D.people({ search: q.replace(/^[@#]/, ''), limit: 5 }), map = await D.urls(l.map(p => p.avatar_path).filter(Boolean)).catch(() => ({}));
    return l.map(p => ({ ...p, photo: map[p.avatar_path] || '' }));
  }

  window.ROAR_COMMUNITY = { view, TOPICS, unread, peek, mountBar, message, kit, write, story, find };
})();
