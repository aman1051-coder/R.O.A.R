// Shared header, footer and background for every public page.
// Edit the menu here once and every page updates.
// Each page has <body data-page="..."> plus empty #site-header and #site-footer placeholders.
(function () {
  // Top-level menu items. Each item links to its page; "items" become its dropdown.
  const page = document.body.dataset.page || '';
  // Seven areas, grouped the way large professional bodies (ESTRO, ASTRO, RCR, ESMO) group theirs:
  // each menu opens a panel with the public pages on the left and the members' tools on the right.
  // "pages" lists the data-page values that light the item up. A link marked {pop: '...'} opens a pop-up (js/popup.js).
  const NAV = [
    { key: 'about', label: 'About', href: 'about.html', pages: ['about', 'news', 'contact', 'status', 'privacy'],
      blurb: ['A national body for young radiation oncologists', 'Founded on 5 November 2026 by nine residents and young consultants. Registration as a Society is under way.', 'about.html', 'Who we are'],
      cols: [
        ['ROAR', [['Who we are', 'about.html', 'Vision, mission and principles'], ['Governance', 'about.html#governance', 'How ROAR is run'], ['Leadership', 'about.html#leadership', "The Founders' Council and cabinet"], ['Partnerships', 'about.html#partners', 'Other societies we work with'], ['Principles', 'about.html#principles', 'Independence and open books'], ['Legal status', 'about.html#status', 'Registration as a Society']]],
        ['Keep in touch', [['News', 'news.html', 'Announcements and updates'], ['Contact', 'contact.html', 'Questions, partnerships and media'], ['Service status', 'status.html', 'Is the site working?']]],
      ] },
    { key: 'membership', label: 'Membership', href: 'membership.html', pages: ['membership', 'certificate'],
      blurb: ['Join from your first year of PG', 'Residents and young radiation oncologists apply online; a founder verifies each application.', 'membership.html#join-steps', 'How to join'],
      cols: [
        ['Joining', [['Why join', 'membership.html', 'What membership includes'], ['Who can join', 'membership.html#categories', 'Categories and your voting window'], ['Mentors', 'membership.html#mentors', 'For senior radiation oncologists'], ['Membership types', 'membership.html#fees', 'Founding, mentor, annual and lifetime'], ['FAQ', 'membership.html#faq', 'Common questions']]],
        ['For members', [['My ROAR', 'portal/', 'Your dashboard'], ['Card, certificate and receipts', 'portal/#membership', 'Proof of membership and payments'], ['Invite a colleague', 'portal/#membership', 'Your invite link'], ['Check a certificate', 'certificate.html', 'Confirm one is genuine']]],
      ] },
    { key: 'learn', label: 'Education', href: 'learn.html', pages: ['learn', 'events'],
      blurb: ['ROAR Academy', '342 study notes and 2,219 practice questions for MD and DNB, for members.', 'learn.html#academy', 'See the Academy'],
      cols: [
        ['Programmes', [['Education at ROAR', 'learn.html', 'Contour Club, Passport and sessions'], ['Events calendar', 'events.html', 'Conferences, courses and deadlines'], ['Learning between sessions', 'learn.html#members-learning', 'What members can use']]],
        ['For members', [['ROAR Academy', 'portal/#academy', 'Notes, quiz and calculators'], ['Recorded sessions', 'portal/#learning/recordings', 'With chapters and CME'], ['Journal club', 'portal/#learning/journal-club', 'A paper a month'], ['Exam groups', 'portal/#learning/exam-groups', 'Plan and countdown'], ['Image questions', 'portal/#learning/images', 'CT, MRI, contours and DVHs'], ['CME log', 'portal/#learning', 'Certificates and hours']]],
      ] },
    { key: 'opportunities', label: 'Careers', href: 'opportunities.html', pages: ['opportunities', 'mentorship'],
      blurb: ['Fellowship directory', '30 radiation oncology fellowships in 8 countries, with requirements, deadlines and an application tracker.', 'opportunities.html#fellowship-help', 'How we help'],
      cols: [
        ['Careers', [['Jobs and fellowships', 'opportunities.html', 'Posts, fellowships and observerships'], ['Mentorship', 'mentorship.html', 'One-to-one help'], ['Fellowship help', 'opportunities.html#fellowship-help', 'Directory, templates and tracker']]],
        ['For members', [['Fellowship directory', 'portal/#careers/fellowships', 'India and abroad'], ['Templates', 'portal/#careers/templates', 'Statements and letters'], ['CV builder', 'portal/#careers/cv', 'Print as PDF'], ['Observerships', 'portal/#careers/passport', 'ROAR Passport'], ['Pay survey', 'portal/#careers/pay', 'Anonymous benchmarks'], ['Department reviews', 'portal/#careers/reviews', 'From residents']]],
      ] },
    { key: 'desks', label: 'Welfare', href: 'desks.html', pages: ['desks', 'survey'],
      blurb: ['Need help now?', 'Tele-MANAS 14416 is free, confidential and open 24 hours, in Indian languages.', '#help-now', 'Where to get help', 'help'],
      cols: [
        ['Welfare', [['Member Welfare Charter', 'desks.html', 'What ROAR does for members'], ['Support desks', 'desks.html#members', 'Training, pay and dignity'], ['National survey', 'survey/', 'Anonymous, for residents']]],
        ['For members', [['Raise a concern', 'portal/#welfare', 'In confidence'], ['Need help now?', '#help-now', 'Helplines and contacts', 'help']]],
      ] },
    { key: 'research', label: 'Research', href: 'research.html', pages: ['research'],
      blurb: ['Research Collective', 'Multi-centre projects led by residents, with authorship agreed at the start.', 'research.html', 'About the Collective'],
      cols: [
        ['Research', [['Research Collective', 'research.html', 'How projects work'], ['National survey', 'survey/', 'Training, pay and wellbeing']]],
        ['For members', [['Open projects', 'portal/#learning', 'Express interest'], ['Pay survey', 'portal/#careers/pay', 'Anonymous figures']]],
      ] },
    { key: 'community', label: 'Community', href: 'community.html', pages: ['community'],
      blurb: ['ROAR Community', 'Questions, cases and discussion with residents and consultants across India.', 'community.html', 'What it is for'],
      cols: [
        ['Community', [['About Community', 'community.html', 'What you can do there'], ['Interest groups', 'community.html#members-community', 'One for each area of practice']]],
        ['For members', [['Feed', 'portal/#community', 'Posts, cases and polls'], ['Study partners and study hall', 'portal/#community/partners', 'Prepare with a colleague'], ['How do you treat?', 'portal/#community/treat', 'Dose and fractions, compared'], ['Conference meet-ups', 'portal/#community/meet', 'See who is going'], ['Member directory', 'portal/#community/directory', 'Find colleagues']]],
      ] },
  ];
  NAV.forEach(n => { n.items = n.cols.flatMap(c => c[1]); });

  // Signed-in members get these five places instead, on every page. Inside My ROAR they stand in the menu on the left
  // (a wide screen), in the row beside the logo (a tablet on its side) or behind the menu button (a phone or an upright tablet); founders get a sixth, the Founders' Council.
  // This is the only list of the members' pages. Each item is [address after #, label, tabs]: "tabs" are the pages
  // that share the item, shown as a row at the top of each of them (on phones, in the list behind the "All pages" button).
  const MEMBER_NAV = [
    { key: 'home', label: 'Home', items: [] },
    { key: 'community', label: 'Community', items: [['community', 'Feed'], ['community/explore', 'Explore'],
      ['community/partners', 'Study together', [['community/partners', 'Study partners'], ['community/sit', 'Study timer'], ['community/atlas', 'Study atlas'], ['community/hall', 'Study hall']]],
      ['community/treat', 'How we treat', [['community/treat', 'How do you treat?'], ['community/fractions', 'Case in fractions']]],
      ['community/meet', 'Meet-ups', [['community/meet', 'Conferences and events'], ['community/tea', 'Tea break']]],
      ['community/groups', 'Groups', [['community/groups', 'Interest groups'], ['learning/exam-groups', 'Exam groups']]],
      ['community/ama', 'Ask an expert'], ['community/directory', 'Directory'], ['community/saved', 'Saved']] },
    { key: 'learn', label: 'Learn', items: [
      ['academy', 'Notes', [['academy', 'Study library'], ['academy/plan', 'Exam plan']]],
      ['academy/quiz', 'Questions', [['academy/quiz', 'Practice'], ['academy/cards', 'Flashcards'], ['academy/mock', 'Mock paper'], ['learning/images', 'Image questions']]],
      ['learning', 'Sessions and CME', [['learning', 'Certificates and CME'], ['learning/events', 'Events'], ['learning/journal-club', 'Journal club'], ['learning/cases', 'Case of the week'], ['learning/calendar', 'Calendar']]],
      ['learning/recordings', 'Recordings'],
      ['learning/tools', 'Teaching tools'],
      ['academy/eqd2', 'Tools', [['academy/eqd2', 'EQD2 and gaps'], ['academy/constraints', 'Dose constraints'], ['academy/guidelines', 'Guidelines']]]] },
    { key: 'careers', label: 'Careers', items: [
      ['careers/fellowships', 'Fellowships'],
      ['careers', 'Openings', [['careers', 'Help and openings'], ['careers/passport', 'Observerships'], ['careers/pay', 'Stipend index'], ['careers/reviews', 'Department reviews']]],
      ['careers/applications', 'My applications', [['careers/applications', 'Tracker'], ['careers/templates', 'Templates'], ['careers/cv', 'CV builder']]],
      ['mentorship', 'Mentorship'],
      ['careers/research', 'Research', [['careers/research', 'Research partners'], ['careers/publications', 'Publications'], ['careers/conferences', 'Conferences']]]] },
    { key: 'support', label: 'Support', items: [['welfare', 'Raise a concern'], ['welfare/listeners', 'Peer listeners'], ['welfare/checkin', 'Monthly check-in']] },
  ];
  // Where an address belongs: { sec, item, page }. Older addresses (#learning/log, #academy/n/…) still find their place.
  const ONE_OF = { case: 'cases', recording: 'recordings', 'exam-group': 'exam-groups', fellowship: 'fellowships', group: 'groups' };
  function place(hash) {
    const p = String(hash || '').replace(/^#/, '').split('/'), area = p[0] === 'education' ? 'learning' : p[0] || 'home';
    if (area === 'home') return { sec: MEMBER_NAV[0] };
    const find = to => {
      for (const sec of MEMBER_NAV) for (const item of sec.items) for (const pg of item[2] || [item]) if (pg[0] === to) return { sec, item, page: to };
      return null;
    };
    if (area === 'community' && /^(messages|notifications)$/.test(p[1] || '')) return { sec: MEMBER_NAV[1] };
    return (p[1] && find(area + '/' + (ONE_OF[p[1]] || p[1]))) || find(area) || {};
  }
  window.ROAR_MENU = { sections: MEMBER_NAV, place, icon: k => navIcon(k) };
  const isCur = n => (n.pages || [n.key]).includes(page);
  const root = document.body.dataset.root || '';   // '../' for pages inside a subfolder, e.g. /portal/

  document.body.insertAdjacentHTML('afterbegin', `<a class="skip-link" href="#main">Skip to content</a>`);

  // ROAR logo: the O is a linac gantry, with five weighted beams converging on the isocentre.
  // Letters follow the text colour, so the same logo works in the light and dark themes.
  // Source files (for print and social media) are in assets/logo/.
  const LOGO = `<svg class="logo-svg" viewBox="-6 -56 880 282" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M0 0H106A64 64 0 0 1 132 122L176 200H124L84 128H46V200H0ZM46 44H104A20 20 0 0 1 104 84H46ZM465 200L539 0H591L665 200H615L600 158H530L515 200ZM544 118H586L565 58ZM691 0H797A64 64 0 0 1 823 122L867 200H815L775 128H737V200H691ZM737 44H795A20 20 0 0 1 795 84H737Z"/><path d="M320 -8L331 -47L295 -47L306 -8Z" fill="#F2553A" fill-opacity="1.0"/><path d="M421 107L460 118L460 82L421 93Z" fill="#F2553A" fill-opacity="0.9"/><path d="M205 93L166 82L166 118L205 107Z" fill="#F2553A" fill-opacity="0.9"/><path d="M377.06 187.23L393.7 224.18L421.28 201.04L387.78 178.23Z" fill="#F2553A" fill-opacity="0.62"/><path d="M238.22 178.23L204.72 201.04L232.3 224.18L248.94 187.23Z" fill="#F2553A" fill-opacity="0.62"/><path fill="currentColor" fill-rule="evenodd" d="M211 100a102 102 0 1 0 204 0a102 102 0 1 0-204 0ZM251 100a62 62 0 1 0 124 0a62 62 0 1 0-124 0Z"/><path d="M314 85L318 43L308 43L312 85Z" fill="#F2553A" fill-opacity="1"/><path d="M328 101L370 105L370 95L328 99Z" fill="#F2553A" fill-opacity="1"/><path d="M298 99L256 95L256 105L298 101Z" fill="#F2553A" fill-opacity="1"/><path d="M321.88 112.13L345.81 146.88L353.47 140.45L323.41 110.85Z" fill="#F2553A" fill-opacity="0.72"/><path d="M302.59 110.85L272.53 140.45L280.19 146.88L304.12 112.13Z" fill="#F2553A" fill-opacity="0.72"/><circle cx="313" cy="100" r="31" fill="none" stroke="#F2553A" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="5 6"/><path d="M289 100H337M313 76V124" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><circle cx="313" cy="100" r="10" fill="#F2553A"/></svg>`;
  const LOGO_FULL = `<svg class="logo-svg" viewBox="-6 -56 880 440" aria-hidden="true" focusable="false"><path fill="currentColor" fill-rule="evenodd" d="M0 0H106A64 64 0 0 1 132 122L176 200H124L84 128H46V200H0ZM46 44H104A20 20 0 0 1 104 84H46ZM465 200L539 0H591L665 200H615L600 158H530L515 200ZM544 118H586L565 58ZM691 0H797A64 64 0 0 1 823 122L867 200H815L775 128H737V200H691ZM737 44H795A20 20 0 0 1 795 84H737Z"/><path d="M320 -8L331 -47L295 -47L306 -8Z" fill="#F2553A" fill-opacity="1.0"/><path d="M421 107L460 118L460 82L421 93Z" fill="#F2553A" fill-opacity="0.9"/><path d="M205 93L166 82L166 118L205 107Z" fill="#F2553A" fill-opacity="0.9"/><path d="M377.06 187.23L393.7 224.18L421.28 201.04L387.78 178.23Z" fill="#F2553A" fill-opacity="0.62"/><path d="M238.22 178.23L204.72 201.04L232.3 224.18L248.94 187.23Z" fill="#F2553A" fill-opacity="0.62"/><path fill="currentColor" fill-rule="evenodd" d="M211 100a102 102 0 1 0 204 0a102 102 0 1 0-204 0ZM251 100a62 62 0 1 0 124 0a62 62 0 1 0-124 0Z"/><path d="M314 85L318 43L308 43L312 85Z" fill="#F2553A" fill-opacity="1"/><path d="M328 101L370 105L370 95L328 99Z" fill="#F2553A" fill-opacity="1"/><path d="M298 99L256 95L256 105L298 101Z" fill="#F2553A" fill-opacity="1"/><path d="M321.88 112.13L345.81 146.88L353.47 140.45L323.41 110.85Z" fill="#F2553A" fill-opacity="0.72"/><path d="M302.59 110.85L272.53 140.45L280.19 146.88L304.12 112.13Z" fill="#F2553A" fill-opacity="0.72"/><circle cx="313" cy="100" r="31" fill="none" stroke="#F2553A" stroke-opacity=".45" stroke-width="2.5" stroke-dasharray="5 6"/><path d="M289 100H337M313 76V124" stroke="currentColor" stroke-width="4.5" stroke-linecap="round"/><circle cx="313" cy="100" r="10" fill="#F2553A"/><rect x="0" y="262" width="867" height="5" rx="2.5" fill="currentColor"/><text x="434" y="326" font-family="Inter, 'Helvetica Neue', Arial, sans-serif" font-weight="500" font-size="31" letter-spacing="7.4" fill="currentColor" text-anchor="middle">RISING ONCOLOGISTS’ ALLIANCE</text><text x="434" y="372" font-family="Inter, 'Helvetica Neue', Arial, sans-serif" font-weight="500" font-size="31" letter-spacing="7.4" fill="currentColor" text-anchor="middle">IN RADIATION ONCOLOGY · INDIA</text></svg>`;
  const FULL_NAME = "ROAR: Rising Oncologists' Alliance in Radiation Oncology";

  const header = document.getElementById('site-header');
  if (header) header.outerHTML = `
    <header class="site-header">
      <div class="bar">
        <a class="brand" href="${root}index.html" aria-label="${FULL_NAME}, home" title="Rising Oncologists' Alliance in Radiation Oncology">${LOGO}</a>
        <nav class="quick-links" aria-label="Sections"></nav>
        <nav class="nav" id="nav" aria-label="Main"></nav>
        <div class="header-tools">
          <button class="theme-toggle hdr-search" type="button" data-search-open aria-label="Search the site" title="Search (/)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Search ROAR</span></button>
          <div class="hdr-inbox" id="hdr-inbox"></div>
          <button class="theme-toggle hdr-theme" type="button" data-theme-toggle aria-label="Switch between light and dark theme" title="Light / dark theme"><svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
          <div class="acct" id="acct" hidden></div>
          <button class="nav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="nav">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        </div>
      </div>
    </header>`;

  // ---- The main menu: the public one, or the members' one once an approved member or founder has signed in
  const CARET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const caretBtn = (i, label) => `<button class="nav-caret" type="button" aria-expanded="false" aria-controls="dd-${i}" aria-label="Show ${label} pages">${CARET}</button>`;
  const memberHref = to => `${root}portal/#${to}`;
  const firstOf = n => n.items.length ? n.items[0][0] : n.key;
  let navMode = null;
  const publicNav = () => NAV.map((n, i) => `<div class="nav-group${isCur(n) ? ' current' : ''}">
        <a href="${root}${n.href}" class="nav-top${isCur(n) ? ' active' : ''}"${isCur(n) ? ' aria-current="page"' : ''}>${n.label}</a>${caretBtn(i, n.label)}
        <div class="dropdown mega" id="dd-${i}" role="group" aria-label="${n.label}">
          ${n.cols.map(([title, links]) => `<div class="mega-col"><p class="mega-h">${title}</p>${links.map(([t, h, d, pop]) => `<a href="${h.startsWith('#') ? h : root + h}"${pop ? ` data-popup="${pop}"` : ''}><b>${t}</b><span>${d}</span></a>`).join('')}</div>`).join('')}
          <a class="mega-feature" href="${n.blurb[2].startsWith('#') ? n.blurb[2] : root + n.blurb[2]}"${n.blurb[4] ? ` data-popup="${n.blurb[4]}"` : ''}><b>${n.blurb[0]}</b><span>${n.blurb[1]}</span><em>${n.blurb[3]} →</em></a>
        </div>
      </div>`).join('') + `<a href="${root}portal/" data-guest>Sign in</a><a class="btn btn-primary" href="${root}membership.html" data-guest>Join</a>`;
  const NAV_ICON = { home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', community: 'M4 5h16v11H9l-5 4z', learn: 'M4 5h6a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H4zM20 5h-6a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h6z',
    careers: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16', support: 'M12 20s-7-4.400-7-9.600A4 4 0 0 1 12 8a4 4 0 0 1 7 2.400C19 15.600 12 20 12 20z', council: 'M4 20h16M6 20V10M10 20V10M14 20V10M18 20V10M3 10l9-6 9 6z',
    messages: 'M4 6h16v12H4zM4 7l8 6 8-6', notifications: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4' };
  const navIcon = k => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${NAV_ICON[k]}"/></svg>`;
  const isFounderNow = () => { try { return !!(JSON.parse(localStorage.getItem('roar-me') || '{}') || {}).founder; } catch (e) { return false; } };
  const councilLink = cls => isFounderNow() ? `<a href="${root}council/"${cls ? ` class="${cls}"` : ''} data-nav="council">${cls ? navIcon('council') : ''}Founders' Council</a>` : '';
  const memberNav = () => MEMBER_NAV.map((n, i) => !n.items.length ? `<a href="${memberHref(n.key)}" data-nav="${n.key}">${n.label}</a>`
    : `<div class="nav-group mini-group" data-group="${n.key}">
        <a href="${memberHref(firstOf(n))}" class="nav-top" data-nav="${n.key}">${n.label}</a>${caretBtn(i, n.label)}
        <div class="dropdown mini" id="dd-${i}" role="group" aria-label="${n.label}">
          ${n.items.map(([to, l]) => `<a href="${memberHref(to)}">${l}</a>`).join('')}
        </div>
      </div>`).join('') + councilLink();
  // My ROAR on a wide screen: the menu stands on the left, with the pages of the open place under it
  function drawRail() {
    let r = document.getElementById('rail');
    const want = navMode === 'member' && page === 'portal';
    document.body.classList.toggle('has-rail', want);
    if (!want) { if (r) r.remove(); return; }
    if (!r) { r = document.createElement('nav'); r.id = 'rail'; r.className = 'rail'; r.setAttribute('aria-label', 'My ROAR'); document.querySelector('.site-header').before(r); }
    const at = place(location.hash);
    r.innerHTML = `<a class="brand" href="${root}index.html" aria-label="ROAR website" title="Open the ROAR website">${LOGO}</a>
      <div class="rail-nav">${MEMBER_NAV.map(n => {
        const on = at.sec === n;
        return `<a href="${memberHref(firstOf(n))}" class="rail-top${on ? ' on' : ''}" data-nav="${n.key}"${on && !at.item ? ' aria-current="page"' : ''}><span>${n.label}</span></a>`
          + (on && n.items.length ? `<div class="rail-sub">${n.items.map(it => `<a href="${memberHref(it[0])}"${it === at.item ? ' class="on" aria-current="page"' : ''}>${it[1]}</a>`).join('')}</div>` : '');
      }).join('')}${councilLink('rail-top')}</div><a class="rail-me" href="${memberHref('membership')}" title="Your membership card"><i aria-hidden="true"></i><span><b></b><small></small></span></a>`;
    railMe();
    document.dispatchEvent(new CustomEvent('roar:nav'));
  }
  function railMe() {   // name, photo and role at the foot of the menu; opens the membership card
    const a = document.querySelector('.rail-me'); if (!a) return;
    let m = {}; try { m = JSON.parse(localStorage.getItem('roar-me') || '{}') || {}; } catch (e) { }
    const name = m.name || m.username || '', pic = a.querySelector('i');
    a.hidden = !name;
    a.querySelector('b').textContent = name;
    a.querySelector('small').textContent = m.founder ? "Founders' Council" : m.username ? '@' + m.username : 'Membership';
    pic.style.backgroundImage = m.avatar ? `url("${m.avatar}")` : '';
    pic.textContent = m.avatar ? '' : name.replace(/^dr\.?\s+/i, '').split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
  }
  // Which of the five places is open
  function markArea() {
    if (navMode !== 'member') return;
    const at = page === 'portal' ? (place(location.hash).sec || {}).key : '';
    document.querySelectorAll('.site-header [data-nav]').forEach(x => {
      const on = x.dataset.nav === at;
      x.classList.toggle('active', on);
      if (on) x.setAttribute('aria-current', 'page'); else x.removeAttribute('aria-current');
    });
    const q = document.querySelector('.quick-links'), cur = q && q.querySelector('.active');   // keep the open place in view on phones
    if (cur && q.scrollWidth > q.clientWidth) q.scrollLeft = cur.offsetLeft - (q.clientWidth - cur.offsetWidth) / 2;
    drawRail();
  }
  function drawNav(mode) {
    const nav = document.getElementById('nav'), quick = document.querySelector('.quick-links');
    const sig = mode + (mode === 'member' && isFounderNow() ? '+founder' : '');
    if (!nav || sig === drawNav.sig) return;
    drawNav.sig = sig; navMode = mode;
    const member = mode === 'member';
    nav.innerHTML = member ? memberNav() : publicNav();
    quick.innerHTML = member ? MEMBER_NAV.map(n => `<a href="${memberHref(firstOf(n))}" data-nav="${n.key}">${n.label}</a>`).join('') + councilLink()
      : NAV.map(n => `<a href="${root}${n.href}"${isCur(n) ? ' aria-current="page" class="active"' : ''}>${n.label}</a>`).join('');
    document.querySelector('.site-header').classList.toggle('is-member', member);
    // Messages and notifications (js/inbox.js opens their panels)
    document.getElementById('hdr-inbox').innerHTML = member ? [['messages', 'Messages'], ['notifications', 'Notifications']].map(([k, l]) =>
      `<button class="hdr-btn" type="button" data-panel="${k}" aria-haspopup="dialog" aria-expanded="false" aria-label="${l}" title="${l}"><span class="hdr-i">${navIcon(k)}<b class="hdr-n" hidden></b></span><span class="hdr-t">${l}</span></button>`).join('') : '';
    markArea(); drawRail();
    const cur = quick.querySelector('.active'); if (cur && !member) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.dispatchEvent(new CustomEvent('roar:nav'));   // the unread counts are put back
  }
  // Drawn at once from what this browser remembers, so the menu doesn't change after the page appears; drawAccount() corrects it
  const guessMember = () => {
    try {
      const m = JSON.parse(localStorage.getItem('roar-me') || '{}') || {};
      return !!(m.full || m.founder) && Object.keys(localStorage).some(k => /^sb-.+-auth-token$/.test(k) || k === 'roar-portal-demo-user');
    } catch (e) { return false; }
  };
  if (header) {
    drawNav(guessMember() ? 'member' : 'public');
    window.addEventListener('hashchange', markArea);
  }

  const footer = document.getElementById('site-footer');
  if (footer) footer.outerHTML = `
    <footer class="site-footer">
      <div class="wrap">
        <div>
          <a class="brand brand-full" href="${root}index.html" aria-label="${FULL_NAME}, home">${LOGO_FULL}</a>
          <p style="margin-top:18px">A national, non-profit, non-political professional body for the young generation of radiation oncologists in India.</p>
        </div>
        <div>
          <h2>ROAR</h2>
          <ul>
            <li><a href="${root}about.html">Who we are</a></li>
            <li><a href="${root}about.html#governance">Governance &amp; leadership</a></li>
            <li><a href="${root}research.html">Research Collective</a></li>
            <li><a href="${root}news.html">News</a></li>
            <li><a href="${root}survey/">National survey</a></li>
          </ul>
        </div>
        <div>
          <h2>Members</h2>
          <ul>
            <li><a href="${root}membership.html">Membership</a></li>
            <li><a href="${root}portal/">My ROAR</a></li>
            <li><a href="${root}learn.html">Education &amp; events</a></li>
            <li><a href="${root}opportunities.html">Careers</a> &amp; <a href="${root}mentorship.html">mentorship</a></li>
            <li><a href="${root}desks.html">Welfare</a></li>
            <li><a href="${root}community.html">ROAR Community</a></li>
          </ul>
        </div>
        <div>
          <h2>Contact</h2>
          <ul>
            <li class="footer-contact"><a href="mailto:rising.oncologistsalliance@gmail.com">rising.oncologistsalliance@gmail.com</a></li>
            <li><a href="${root}contact.html">Contact &amp; FAQ</a></li>
            <li><a href="${root}certificate.html">Check a certificate</a></li>
            <!-- TODO: replace with ROAR's social links once created -->
            <li><a href="#" data-todo>Instagram</a></li>
            <li><a href="#" data-todo>LinkedIn</a></li>
            <li data-founder-slot hidden></li>
          </ul>
        </div>
        <div class="footer-base">ROAR is in the process of registration as a Society. An independent, non-profit professional body. · <a href="${root}privacy.html">Privacy</a> · <a href="${root}terms.html">Terms and conduct</a> · <a href="${root}status.html">Service status</a> · © ${new Date().getFullYear()} ROAR</div>
      </div>
    </footer>`;

  // ---- Subpages: a breadcrumb and an "In this section" box in the header, and other areas at the end ----
  const heroWrap = document.querySelector('main > .page-hero > .wrap');
  const area = NAV.find(isCur);
  const here = (location.pathname.split('/').pop() || 'index.html');
  const link = ([t, h, d, pop]) => {
    const cur = h === here || (h === area?.href && here === h);
    return `<a href="${h.startsWith('#') ? h : root + h}"${pop ? ` data-popup="${pop}"` : ''}${cur ? ' aria-current="page"' : ''}>${t}</a>`;
  };
  if (heroWrap && area) {
    const main = document.createElement('div'); main.className = 'hero-main';
    while (heroWrap.firstChild) main.appendChild(heroWrap.firstChild);
    heroWrap.appendChild(main);
    main.insertAdjacentHTML('afterbegin', `<nav class="crumbs" aria-label="Breadcrumb"><a href="${root}index.html">Home</a><span aria-hidden="true">/</span>${area.href === here ? `<span aria-current="page">${area.label}</span>` : `<a href="${root}${area.href}">${area.label}</a>`}</nav>`);
    heroWrap.classList.add('has-aside');
    heroWrap.insertAdjacentHTML('beforeend', `<nav class="hero-aside" aria-label="In this section">${area.cols.map(([title, links]) => `<p class="mega-h">${title === area.cols[0][0] ? 'In this section' : title}</p><div class="aside-links">${links.map(link).join('')}</div>`).join('')}</nav>`);
  }
  // On a phone each row of a table is read from top to bottom, so every cell carries its column's name
  document.querySelectorAll('.compare-table').forEach(t => { const h = [...t.querySelectorAll('thead th')].map(x => x.textContent.trim()); t.querySelectorAll('tbody tr').forEach(r => [...r.children].forEach((c, i) => { if (c.tagName === 'TD') { c.dataset.l = h[i] || ''; c.innerHTML = `<span>${c.innerHTML}</span>`; } })); });
  const mainEl = document.querySelector('main');
  if (heroWrap && mainEl && !document.querySelector('.explore')) {
    const others = NAV.filter(n => n !== area && n.blurb);
    mainEl.insertAdjacentHTML('beforeend', `<section class="explore" aria-labelledby="explore-h"><div class="wrap"><h2 id="explore-h" class="explore-h">More from ROAR</h2>
      <div class="explore-grid">${others.map(n => `<a class="explore-card" href="${root}${n.href}"><span class="eyebrow">${n.label}</span><b>${n.blurb[0]}</b><span>${n.blurb[1]}</span></a>`).join('')}</div></div></section>`);
  }

  // ---- One account for the whole site ----
  // The member portal, ROAR Community and the Founders' console share one sign-in (the same Supabase session),
  // so once someone signs in anywhere, every page shows their account menu instead of "Member login".
  const ACCT_ICON = {
    portal: '<path d="M4 20V8l8-5 8 5v12"/><path d="M9 20v-6h6v6"/>',
    card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
    settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
    profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-4 4-6 8-6s7 2 8 6"/>',
    console: '<path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z"/>',
    theme: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.900 4.900l1.400 1.400M17.700 17.700l1.400 1.400M2 12h2M20 12h2M4.900 19.100l1.400-1.400M17.700 6.300l1.400-1.400"/>',
    site: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
    out: '<path d="M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 17l5-5-5-5M15 12H3"/>',
  };
  const authKey = cfg => { try { return 'sb-' + new URL(cfg.supabaseUrl).hostname.split('.')[0] + '-auth-token'; } catch (e) { return null; } };
  function siteAccount() {
    const cfg = window.ROAR_CONFIG || {};
    let email = null, session = null;
    try {
      if (cfg.supabaseUrl && cfg.supabaseAnonKey) {
        session = JSON.parse(localStorage.getItem(authKey(cfg)) || 'null');
        const u = session && (session.user || (session.currentSession && session.currentSession.user));
        if (u && session.refresh_token) email = String(u.email || '').toLowerCase();
      } else if (window.ROAR_DEMO_OK) {
        const d = JSON.parse(localStorage.getItem('roar-portal-demo-user') || 'null');
        if (d && d.email) email = d.email.toLowerCase();
      }
    } catch (e) { }
    if (!email) return null;
    let me = {};
    try { me = JSON.parse(localStorage.getItem('roar-me') || '{}') || {}; } catch (e) { }
    if (me.email !== email) me = { email };
    const fd = '@' + (cfg.founderLoginDomain || 'founders.roar.invalid');
    if (email.endsWith(fd)) { me.founder = true; me.login = email.slice(0, -fd.length); }
    if (me.founder) me.full = true;
    me.session = session;
    return me;
  }
  async function siteSignOut() {
    const cfg = window.ROAR_CONFIG || {};
    const me = siteAccount();
    try {
      if (me && me.session && me.session.access_token) {
        await fetch(cfg.supabaseUrl + '/auth/v1/logout', { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + me.session.access_token } });
      }
    } catch (e) { }
    try { [authKey(cfg), 'roar-me', 'roar-portal-demo-user', 'roar-council-demo-user'].forEach(k => k && localStorage.removeItem(k)); } catch (e) { }
    try { if (window.caches) await caches.delete('roar-files-v2'); } catch (e) { }   // study files and photos kept on this device
    location.href = root + 'index.html';
  }
  // The header shows the member's profile picture on every page, not only after Community has been opened:
  // once per visit, read the photo from the Community profile (or, for a founder without one, the console photo)
  // and keep a small copy in this browser.
  async function loadAvatar(me) {
    const cfg = window.ROAR_CONFIG || {};
    const s = me.session, u = s && (s.user || (s.currentSession && s.currentSession.user));
    const token = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
    const flag = 'roar-avatar-checked:' + me.email;
    if (!cfg.supabaseUrl || !u || !token) return;
    try { if (sessionStorage.getItem(flag)) return; sessionStorage.setItem(flag, '1'); } catch (e) { return; }
    try {
      const h = { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };
      const rows = await (await fetch(cfg.supabaseUrl + '/rest/v1/profiles?select=avatar_path&id=eq.' + encodeURIComponent(u.id), { headers: h })).json();
      let path = Array.isArray(rows) && rows[0] && rows[0].avatar_path;
      if (!path && me.founder) {
        const f = await (await fetch(cfg.supabaseUrl + '/rest/v1/rpc/public_founders', { method: 'POST', headers: h, body: '{}' })).json();
        const mine = Array.isArray(f) && me.founder_id ? f.find(x => x.founder_id === me.founder_id) : null;
        path = mine && mine.avatar_path;
      }
      if (!path) return;
      const signed = await (await fetch(cfg.supabaseUrl + '/storage/v1/object/sign/community', { method: 'POST', headers: h, body: JSON.stringify({ expiresIn: 600, paths: [path] }) })).json();
      const url = Array.isArray(signed) && signed[0] && signed[0].signedURL;
      if (!url) return;
      const img = await new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = cfg.supabaseUrl + '/storage/v1' + url; });
      const c = document.createElement('canvas'); c.width = c.height = 96;
      const side = Math.min(img.naturalWidth, img.naturalHeight);
      c.getContext('2d').drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 96, 96);
      let prev = {}; try { prev = JSON.parse(localStorage.getItem('roar-me') || '{}') || {}; } catch (e) { }
      if (prev.email && prev.email !== me.email) return;
      localStorage.setItem('roar-me', JSON.stringify({ ...prev, email: me.email, avatar: c.toDataURL('image/jpeg', 0.82), avatarPath: path }));
      drawAccount();
    } catch (e) { console.warn('Profile picture unavailable', e); }
  }
  // A sign-in from before the members' menu existed: ask once whether this is an approved member
  async function checkMember(me) {
    const cfg = window.ROAR_CONFIG || {}, s = me.session, token = s && (s.access_token || (s.currentSession && s.currentSession.access_token));
    if (page === 'portal' || !cfg.supabaseUrl || !token || checkMember.done) return;   // the portal works it out itself
    checkMember.done = true;
    try {
      const ok = await (await fetch(cfg.supabaseUrl + '/rest/v1/rpc/can_learn', { method: 'POST', headers: { apikey: cfg.supabaseAnonKey, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: '{}' })).json();
      if (ok !== true && ok !== false) return;
      const prev = JSON.parse(localStorage.getItem('roar-me') || '{}') || {};
      if (prev.email && prev.email !== me.email) return;
      localStorage.setItem('roar-me', JSON.stringify({ ...prev, email: me.email, full: ok }));
      drawAccount();
    } catch (e) { /* the public menu stays */ }
  }
  const escA = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let acctWired = false;
  function drawAccount() {
    const box = document.getElementById('acct'); if (!box) return;
    const me = siteAccount();
    drawNav(me && me.full ? 'member' : 'public'); railMe();
    if (me && me.full === undefined) checkMember(me);
    document.querySelectorAll('[data-guest]').forEach(a => { a.hidden = !!me; });
    document.querySelectorAll('[data-founder-slot]').forEach(li => { li.hidden = !(me && me.founder); li.innerHTML = me && me.founder ? `<a href="${root}council/">Founders' console</a>` : ''; });   // the console link is for signed-in founders only
    if (!me) { box.hidden = true; box.innerHTML = ''; return; }
    if (!me.avatar) loadAvatar(me);
    const name = me.name || me.login || me.email.split('@')[0];
    const ini = String(name).replace(/^dr\.?\s+/i, '').split(/[\s.]+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
    const item = (href, icon, label) => `<a href="${href}" role="menuitem"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACCT_ICON[icon]}</svg>${label}</a>`;
    box.hidden = false;
    box.innerHTML = `<button type="button" class="acct-btn" aria-haspopup="menu" aria-expanded="false" aria-label="Your account: ${escA(name)}">
        <span class="acct-av${me.avatar ? ' has-photo' : ''}"${me.avatar ? ` style="background-image:url('${escA(me.avatar)}')"` : ''}>${me.avatar ? '' : escA(ini || '?')}</span></button>
      <div class="acct-menu" role="menu" hidden>
        <div class="acct-who"><b>${escA(name)}</b><small>${me.founder ? "Founders' Council" + (me.founder_id ? ' · ' + escA(me.founder_id) : '') : me.username ? '@' + escA(me.username) : escA(me.email)}</small></div>
        ${me.full ? '' : item(root + 'portal/', 'portal', 'My application')}
        ${me.full ? item(root + (me.username ? 'portal/#community/u/' + encodeURIComponent(me.username) : 'portal/#community/edit'), 'profile', 'My profile') : ''}
        ${me.full ? item(root + 'portal/#membership', 'card', 'Membership and certificate') : ''}
        ${me.full ? item(root + 'portal/#settings', 'settings', 'Settings') : ''}
        ${me.founder ? item(root + 'council/', 'console', "Founders' console") : ''}
        ${me.full ? item(root + 'index.html', 'site', 'ROAR website') : ''}
        ${me.full ? `<button type="button" role="menuitem" data-theme-toggle><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACCT_ICON.theme}</svg>Light or dark theme</button>` : ''}
        <button type="button" role="menuitem" data-acct-out><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACCT_ICON.out}</svg>Sign out</button>
      </div>`;
    const btn = box.querySelector('.acct-btn'), menu = box.querySelector('.acct-menu');
    btn.addEventListener('click', e => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open && window.ROAR_PANEL) window.ROAR_PANEL.close(); });
    box.querySelector('[data-acct-out]').addEventListener('click', siteSignOut);
    if (!acctWired) {
      acctWired = true;
      const close = () => { const m = box.querySelector('.acct-menu'), b = box.querySelector('.acct-btn'); if (m && !m.hidden) { m.hidden = true; b.setAttribute('aria-expanded', 'false'); return true; } };
      document.addEventListener('click', e => { if (!box.contains(e.target)) close(); });
      document.addEventListener('keydown', e => { if (e.key === 'Escape' && close()) box.querySelector('.acct-btn').focus(); });
    }
  }
  // config.js loads after this file, so wait for the page's scripts before reading the session
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', drawAccount); else setTimeout(drawAccount, 0);
  window.addEventListener('storage', e => { if (!e.key || /auth-token|roar-me|demo-user/.test(e.key)) drawAccount(); });
  window.ROAR_ACCOUNT = { refresh: drawAccount, signOut: siteSignOut, current: siteAccount };

  // Dropdowns: open on hover/focus (desktop, via CSS) or with the caret button (touch, keyboard, phone menu)
  const groupsNow = () => [...document.querySelectorAll('.nav-group')];
  const closeAll = except => groupsNow().forEach(g => { if (g !== except) { g.classList.remove('open'); g.querySelector('.nav-caret').setAttribute('aria-expanded', 'false'); } });
  const navEl = document.getElementById('nav');
  if (navEl) navEl.addEventListener('click', e => {
    const btn = e.target.closest('.nav-caret'), g = e.target.closest('.nav-group');
    if (btn) {
      e.stopPropagation();
      const open = !g.classList.contains('open');
      closeAll(g);
      g.classList.toggle('open', open);
      btn.setAttribute('aria-expanded', String(open));
    } else if (g && e.target.closest('a')) {   // links within the same page: fold the panel away under the pointer
      closeAll(); g.classList.add('shut'); if (document.activeElement) document.activeElement.blur();
      g.addEventListener('mouseleave', () => g.classList.remove('shut'), { once: true });
      setTimeout(() => g.classList.remove('shut'), 1500);
    }
  });
  document.addEventListener('click', e => { if (!e.target.closest('.nav-group')) closeAll(); });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    const g = groupsNow().find(x => x.classList.contains('open'));
    if (g) { closeAll(); g.querySelector('.nav-caret').focus(); }
  });

  // Site-wide search (js/search.js)
  const ver = ((document.querySelector('script[src*="js/layout.js"]') || {}).src || '').split('?')[1] || '';   // same release as this file
  const sc = document.createElement('script');
  sc.src = root + 'js/search.js' + (ver ? '?' + ver : '');
  document.body.appendChild(sc);
  const pp = document.createElement('script');
  pp.src = root + 'js/popup.js' + (ver ? '?' + ver : '');
  document.body.appendChild(pp);
  if (page !== 'portal') {   // My ROAR loads it itself, before Community
    const ib = document.createElement('script');
    ib.src = root + 'js/inbox.js' + (ver ? '?' + ver : '');
    document.body.appendChild(ib);
  }

  // Social links are placeholders until the accounts exist: hide them rather than show dead links
  document.querySelectorAll('[data-todo]').forEach(a => a.parentElement.remove());
})();

// ---- Back to top (long public pages), and the installable app (service worker)
(() => {
  const page = document.body.dataset.page || '';
  if (!/^(portal|council)$/.test(page)) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'to-top'; b.setAttribute('aria-label', 'Back to top'); b.hidden = true;
    b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M5 12l7-7 7 7"/></svg>';
    b.addEventListener('click', () => window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
    document.body.appendChild(b);
    let ticking = false;
    addEventListener('scroll', () => {
      if (ticking) return; ticking = true;
      requestAnimationFrame(() => { b.hidden = scrollY < innerHeight * 1.2; ticking = false; });
    }, { passive: true });
  }
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => navigator.serviceWorker.register((document.body.dataset.root || '') + 'sw.js').catch(() => { }));
  }
})();
