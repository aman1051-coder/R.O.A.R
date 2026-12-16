// Mobile menu
const toggle = document.querySelector('.nav-toggle');
const nav = document.getElementById('nav');
if (toggle && nav) {
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', open);
  });
  nav.querySelectorAll('a').forEach(a => a.addEventListener('click', () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  }));
}

// "Become an Ambassador" button pre-ticks the ambassador box
document.querySelectorAll('[data-ambassador]').forEach(btn =>
  btn.addEventListener('click', () => { const box = document.getElementById('ambassador'); if (box) box.checked = true; })
);

// "Create an account" buttons open the portal on its sign-up tab
document.addEventListener('click', e => { if (e.target.closest('[data-signup]')) { try { sessionStorage.setItem('roar-signup', '1'); } catch (err) { } } });

// Current year in footer
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();

// Invite links (membership.html?ref=CODE): remember who invited this visitor for their application
try {
  const ref = new URLSearchParams(location.search).get('ref');
  if (ref && /^[A-Fa-f0-9]{8}$/.test(ref)) localStorage.setItem('roar-ref', JSON.stringify(ref.toUpperCase()));
} catch (e) { /* private mode */ }
