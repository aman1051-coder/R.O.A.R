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
        ['For members', [['Feed', 'portal/#community', 'Posts, cases and polls'], ['Interest groups', 'portal/#community/groups', 'Join yours'], ['Ask an expert', 'portal/#community/ama', 'Questions to consultants'], ['Member directory', 'portal/#community/directory', 'Find colleagues']]],
      ] },
  ];
  NAV.forEach(n => { n.items = n.cols.flatMap(c => c[1]); });

  // Signed-in members get this bar instead, on every page: the areas of My ROAR, Community first.
  // It is the only list of the members' pages: the side menus inside My ROAR are drawn from it too (window.ROAR_SECTIONS).
  // Each item is [path after #area/, label, optional group heading].
  const MEMBER_NAV = [
    { key: 'home', label: 'Home' },
    { key: 'community', label: 'Community', items: [['', 'Feed'], ['explore', 'Explore'], ['messages', 'Messages'], ['notifications', 'Notifications'], ['groups', 'Interest groups'], ['ama', 'Ask an expert'], ['directory', 'Member directory']] },
    { key: 'academy', label: 'Academy', items: [['', 'Study library', 'Study'], ['quiz', 'Practice questions'], ['cards', 'Flashcards'], ['mock', 'Mock paper'], ['plan', 'Exam plan'],
      ['eqd2', 'EQD2 and gaps', 'Clinical tools'], ['constraints', 'Dose constraints'], ['guidelines', 'Guidelines']] },
    { key: 'learning', label: 'Learning', items: [['', 'Certificates and CME'], ['events', 'Events'], ['recordings', 'Recordings'], ['cases', 'Case of the week'], ['journal-club', 'Journal club'], ['images', 'Image questions'], ['exam-groups', 'Exam groups'], ['calendar', 'Calendar']] },
    { key: 'careers', label: 'Careers', items: [['', 'Help and openings'], ['fellowships', 'Fellowships', 'Apply'], ['applications', 'My applications'], ['templates', 'Templates'], ['cv', 'CV builder'], ['passport', 'Observerships'],
      ['research', 'Research partners', 'Research'], ['publications', 'Publications'], ['conferences', 'Conferences'], ['pay', 'Stipend index', 'Workplaces'], ['reviews', 'Department reviews']] },
    { key: 'mentorship', label: 'Mentorship' },
    { key: 'welfare', label: 'Welfare', items: [['', 'Overview'], ['checkin', 'Monthly check-in'], ['listeners', 'Peer listeners']] },
    { key: 'roar', label: 'ROAR', site: true, items: [['index.html', 'Website home'], ['about.html', 'Who we are'], ['news.html', 'News'], ['events.html', 'Events calendar'], ['membership.html', 'Membership'], ['research.html', 'Research Collective'], ['survey/', 'National survey'], ['contact.html', 'Contact']] },
  ];
  window.ROAR_SECTIONS = MEMBER_NAV;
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
          <div class="acct" id="acct" hidden></div>
          <button class="theme-toggle" type="button" data-search-open aria-label="Search the site" title="Search (/)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></button>
          <button class="theme-toggle" type="button" data-theme-toggle aria-label="Switch between light and dark theme" title="Light / dark theme"><svg class="moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
          <button class="nav-toggle" aria-label="Open menu" aria-expanded="false" aria-controls="nav">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
        </button>
        </div>
      </div>
    </header>`;

  // ---- The main menu: the public one, or the members' one once an approved member or founder has signed in
  const CARET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const caretBtn = (i, label) => `<button class="nav-caret" type="button" aria-expanded="false" aria-controls="dd-${i}" aria-label="Show ${label} pages">${CARET}</button>`;
  const memberHref = (n, sub) => n.site ? root + sub : `${root}portal/#${n.key}${sub ? '/' + sub : ''}`;
  let navMode = null;
  const publicNav = () => NAV.map((n, i) => `<div class="nav-group${isCur(n) ? ' current' : ''}">
        <a href="${root}${n.href}" class="nav-top${isCur(n) ? ' active' : ''}"${isCur(n) ? ' aria-current="page"' : ''}>${n.label}</a>${caretBtn(i, n.label)}
        <div class="dropdown mega" id="dd-${i}" role="group" aria-label="${n.label}">
          ${n.cols.map(([title, links]) => `<div class="mega-col"><p class="mega-h">${title}</p>${links.map(([t, h, d, pop]) => `<a href="${h.startsWith('#') ? h : root + h}"${pop ? ` data-popup="${pop}"` : ''}><b>${t}</b><span>${d}</span></a>`).join('')}</div>`).join('')}
          <a class="mega-feature" href="${n.blurb[2].startsWith('#') ? n.blurb[2] : root + n.blurb[2]}"${n.blurb[4] ? ` data-popup="${n.blurb[4]}"` : ''}><b>${n.blurb[0]}</b><span>${n.blurb[1]}</span><em>${n.blurb[3]} →</em></a>
        </div>
      </div>`).join('') + `<a href="${root}portal/" data-guest>Sign in</a><a class="btn btn-primary" href="${root}membership.html" data-guest>Join</a>`;
  const memberNav = () => MEMBER_NAV.map((n, i) => !n.items ? `<a href="${memberHref(n)}" data-nav="${n.key}">${n.label}</a>`
    : `<div class="nav-group mini-group" data-group="${n.key}">
        <a href="${n.site ? root + 'index.html' : memberHref(n)}" class="nav-top" data-nav="${n.key}">${n.label}</a>${caretBtn(i, n.label)}
        <div class="dropdown mini${n.items.length > 7 ? ' wide' : ''}" id="dd-${i}" role="group" aria-label="${n.label}">
          ${n.items.map(([s, l]) => `<a href="${memberHref(n, s)}">${l}</a>`).join('')}
        </div>
      </div>`).join('');
  // Which area of My ROAR is open
  const memberArea = () => {
    if (page !== 'portal') return 'roar';
    const t = location.hash.slice(1).split('/')[0];
    return t === 'education' ? 'learning' : t || 'home';
  };
  function markArea() {
    if (navMode !== 'member') return;
    const a = memberArea();
    document.querySelectorAll('.site-header [data-nav]').forEach(x => {
      const on = x.dataset.nav === a;
      x.classList.toggle('active', on);
      if (on) x.setAttribute('aria-current', page === 'portal' ? 'page' : 'true'); else x.removeAttribute('aria-current');
    });
    const q = document.querySelector('.quick-links'), cur = q && q.querySelector('.active');   // keep the current area in view on phones
    if (cur && q.scrollWidth > q.clientWidth) q.scrollLeft = cur.offsetLeft - (q.clientWidth - cur.offsetWidth) / 2;
  }
  function drawNav(mode) {
    const nav = document.getElementById('nav'), quick = document.querySelector('.quick-links');
    if (!nav || mode === navMode) return;
    navMode = mode;
    const member = mode === 'member';
    nav.innerHTML = member ? memberNav() : publicNav();
    quick.innerHTML = member ? MEMBER_NAV.filter(n => !n.site).map(n => `<a href="${memberHref(n)}" data-nav="${n.key}">${n.label}</a>`).join('')
      : NAV.map(n => `<a href="${root}${n.href}"${isCur(n) ? ' aria-current="page" class="active"' : ''}>${n.label}</a>`).join('');
    document.querySelector('.site-header').classList.toggle('is-member', member);
    const brand = document.querySelector('.site-header .brand');
    brand.href = member ? root + 'portal/#home' : root + 'index.html';
    markArea();
    const cur = quick.querySelector('.active'); if (cur && !member) cur.scrollIntoView({ block: 'nearest', inline: 'center' });
    document.dispatchEvent(new CustomEvent('roar:nav'));   // push.js puts the unread count back on Community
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
    drawNav(me && me.full ? 'member' : 'public');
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
        <button type="button" role="menuitem" data-acct-out><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ACCT_ICON.out}</svg>Sign out</button>
      </div>`;
    const btn = box.querySelector('.acct-btn'), menu = box.querySelector('.acct-menu');
    btn.addEventListener('click', e => { e.stopPropagation(); const open = menu.hidden; menu.hidden = !open; btn.setAttribute('aria-expanded', String(open)); });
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
