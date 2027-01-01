// Pop-ups for small things that don't need their own page. Loaded on every page by js/layout.js.
//   [data-popup="help"]       helplines and where to raise a concern
//   members-only links        a link into My ROAR (portal/...) while signed out explains what it is and how to get in
//   [data-founder-card]       a founder's profile, on the home page and the About page
//   ROAR_POPUP.photo(...)     a profile picture, large
// Uses the native <dialog> element: Escape and the close button close it, focus returns to the link.
(() => {
  'use strict';
  const root = document.body.dataset.root || '';
  const page = document.body.dataset.page || '';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const dlg = document.createElement('dialog');
  dlg.className = 'popup';
  dlg.setAttribute('aria-labelledby', 'popup-title');
  document.body.appendChild(dlg);
  let opener = null;
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-popup-close]')) dlg.close(); });
  dlg.addEventListener('close', () => { if (opener && opener.focus) opener.focus(); opener = null; });

  function open({ eyebrow, title, body, actions = [] }, from) {
    opener = from || document.activeElement;
    dlg.innerHTML = `<div class="popup-box">
      <button class="popup-x" type="button" data-popup-close aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button>
      ${eyebrow ? `<span class="eyebrow">${eyebrow}</span>` : ''}<h2 id="popup-title">${title}</h2>
      <div class="popup-body">${body}</div>
      ${actions.length ? `<div class="popup-actions">${actions.map(a => `<a class="btn ${a.primary ? 'btn-primary' : 'btn-glass'}" href="${a.href}"${a.signup ? ' data-signup' : ''}>${a.label}</a>`).join('')}</div>` : ''}</div>`;
    if (dlg.open) dlg.close();
    dlg.showModal();
    dlg.querySelector('.popup-x').focus();
  }

  // A profile picture, large: it grows out of the small one (from) and goes back into it. A tap anywhere, Escape or the
  // cross closes it. act = { label, run }: one more thing to do with it, such as opening the person's story.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  function photo({ src, name, sub, from, act }) {
    if (!src || document.querySelector('dialog.pv')) return;
    const d = document.createElement('dialog'); d.className = 'pv'; d.setAttribute('aria-label', `${name}: profile picture`);
    d.innerHTML = `<figure><img alt="${esc(name)}" src="${esc(src)}"><figcaption><b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}${act ? `<button type="button" class="btn pv-act">${esc(act.label)}</button>` : ''}</figcaption></figure>
      <button type="button" class="pv-x" aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    document.body.appendChild(d); d.showModal();
    const img = d.querySelector('img'), b = img.getBoundingClientRect();
    const small = () => { const a = from && from.isConnected && from.getBoundingClientRect(); return a && a.width ? { transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width})`, borderRadius: '50%' } : { transform: 'scale(.9)', opacity: 0 }; };
    const big = { transform: 'none', borderRadius: getComputedStyle(img).borderRadius, opacity: 1 };
    if (!calm.matches) img.animate([small(), big], { duration: 380, easing: 'cubic-bezier(.2,1,.3,1)' });
    let going = false;
    const close = after => {
      if (going) return; going = true;
      const end = () => { if (!d.isConnected) return; d.close(); d.remove(); if (from && from.isConnected) from.focus({ preventScroll: true }); if (typeof after === 'function') after(); };
      if (calm.matches) return end();
      d.classList.add('leaving'); img.animate([big, small()], { duration: 220, easing: 'cubic-bezier(.4,0,.6,1)', fill: 'forwards' }).onfinish = end; setTimeout(end, 400);
    };
    d.addEventListener('cancel', e => { e.preventDefault(); close(); });
    d.addEventListener('click', e => close(act && e.target.closest('.pv-act') ? act.run : null));
    img.addEventListener('error', () => close());
    addEventListener('hashchange', () => close(), { once: true });
    d.querySelector('.pv-x').focus({ preventScroll: true });
  }
  window.ROAR_POPUP = { open, photo, close: () => dlg.close() };

  const POPUPS = {
    help: () => ({
      eyebrow: 'Welfare', title: 'Need help now?',
      body: `<p>You don't need an account for any of these.</p>
        <ul class="popup-list">
          <li><b><a href="tel:14416">Tele-MANAS: 14416</a></b> or <a href="tel:18008914416">1-800-891-4416</a>. India's free, confidential mental health helpline, open 24 hours, in Indian languages.</li>
          <li><b>Emergency: <a href="tel:112">112</a></b>, the national emergency number.</li>
          <li><b>Harassment or ragging:</b> your institution's Internal Committee under the POSH Act, or its anti-ragging committee. You can also use the UGC anti-ragging helpline, <a href="tel:18001805522">1800-180-5522</a>.</li>
          <li><b>A problem with training, pay or working conditions:</b> members can raise it with ROAR in confidence, by text or phone call. Nothing is shared without written consent.</li>
        </ul>`,
      actions: [{ label: 'Raise a concern', href: root + 'portal/#welfare', primary: true }, { label: 'How the welfare desks work', href: root + 'desks.html#members' }],
    }),
  };

  // Founders: one line on what each portfolio covers (from the first Executive Cabinet)
  const ROLE_NOTE = {
    'FC-01': 'Leads ROAR and its Executive Cabinet.',
    'FC-02': "Proposed ROAR, drafted its constitution and chairs the Founders' Council.",
    'FC-03': "Looks after ROAR's meetings, records and correspondence.",
    'FC-04': 'Speaks for ROAR in public and to the media.',
    'FC-05': "Looks after ROAR's social media and the national surveys.",
    'FC-06': 'Leads the Academic Society (teaching and the Academy) and ROAR\'s graphics.',
    'FC-07': 'Leads the Research Society and the Research Collective.',
    'FC-08': 'Handles members\' grievances and ROAR\'s legal matters.',
    'FC-09': "Keeps ROAR's accounts and verifies membership applications.",
  };
  function founderPopup(card) {
    const id = card.dataset.founderCard;
    const name = card.querySelector('b')?.textContent || '';
    const role = card.querySelector('span')?.textContent || '';
    const av = card.querySelector('.avatar');
    const bg = av && av.style.backgroundImage && av.style.backgroundImage !== 'none' ? av.style.backgroundImage : '';
    open({
      eyebrow: "Founders' Council · " + esc(id),
      title: esc(name),
      body: `<div class="popup-person">${bg ? `<button type="button" class="avatar avatar-lg pv-from" aria-label="Show ${esc(name)}'s picture" style="background-image:${esc(bg)}"></button>` : `<div class="avatar avatar-lg">${esc(av ? av.textContent : '')}</div>`}
        <div><p class="popup-role">${esc(role)}</p><p>${esc(ROLE_NOTE[id] || '')}</p></div></div>
        <p class="note">The Founders' Council runs ROAR until the first election. <a href="${root}about.html#governance">How ROAR is governed</a></p>`,
      actions: [{ label: 'Contact ROAR', href: root + 'contact.html', primary: true }],
    }, card);
    const pic = dlg.querySelector('.pv-from'); if (pic) pic.onclick = () => photo({ src: bg.replace(/^url\((['"]?)(.*)\1\)$/, '$2'), name, from: pic });
  }
  document.querySelectorAll('[data-founder-card]').forEach(c => {
    c.setAttribute('role', 'button'); c.tabIndex = 0;
    c.setAttribute('aria-label', (c.querySelector('b')?.textContent || 'Founder') + ': show profile');
  });

  // Members-only links while signed out
  const signedIn = () => !!(window.ROAR_ACCOUNT && window.ROAR_ACCOUNT.current());
  function gate(a) {
    const name = (a.querySelector('b') || a).textContent.trim().replace(/\s*→$/, '');
    const href = a.getAttribute('href');
    open({
      eyebrow: "Members' area",
      title: esc(name),
      body: `<p><b>${esc(name)}</b> is in My ROAR, for ROAR members. Sign in with your member account to open it.</p>
        <ul class="popup-list"><li><b>Members</b> get the full Academy, recordings and CME, the fellowship directory and templates, Community, mentorship and the welfare desk.</li>
        <li><b>Not a member yet?</b> Apply online. A founder verifies your application, and then everything opens.</li></ul>`,
      actions: [{ label: 'Sign in', href, primary: true }, { label: 'Apply for membership', href: root + 'membership.html#join-steps' }, { label: 'What members get', href: root + 'membership.html#benefits' }],
    }, a);
  }

  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
    const p = e.target.closest('[data-popup]');
    if (p && POPUPS[p.dataset.popup]) { e.preventDefault(); document.querySelectorAll('.nav-group.open').forEach(g => g.classList.remove('open')); open(POPUPS[p.dataset.popup](), p); return; }
    const f = e.target.closest('[data-founder-card]');
    if (f) { e.preventDefault(); founderPopup(f); return; }   // on the home page the card is also a link, for browsers without scripts
    const a = e.target.closest('a[href]');
    if (!a || page === 'portal' || page === 'council' || dlg.contains(a)) return;
    if (a.matches('[data-guest], [data-signup], .gate-actions a, .acct-menu a, [data-no-popup]')) return;
    if (!/(^|\/)portal\/(#|$|\?)/.test(a.getAttribute('href') || '')) return;
    if (signedIn()) return;
    e.preventDefault();
    gate(a);
  });
  document.addEventListener('keydown', e => {
    const f = e.target.closest && e.target.closest('[data-founder-card]');
    if (f && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); founderPopup(f); }
  });
  if (location.hash === '#help-now') open(POPUPS.help());
})();
