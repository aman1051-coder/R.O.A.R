// Founders' Council cards on the home page: they rise into place as the strip scrolls into view,
// and tilt towards the pointer with a soft glare. Nothing moves for visitors who prefer reduced motion.
(() => {
  'use strict';
  const deck = document.querySelector('[data-founder-deck]');
  if (!deck) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  // Scroll: cards start lower and tipped back, then settle one after another
  deck.classList.add('fc-reveal');
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.2, rootMargin: '0px 0px -8% 0px' });
  deck.querySelectorAll('.founder').forEach(c => io.observe(c));

  // Hover: tilt towards the pointer (mouse and pen only; touch scrolls normally)
  const MAX = 7;
  deck.querySelectorAll('.founder').forEach(card => {
    let raf = 0, px = 0.5, py = 0;
    const paint = () => {
      raf = 0;
      card.style.setProperty('--ry', ((px - 0.5) * 2 * MAX).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - py) * 2 * MAX).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (px * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (py * 100).toFixed(1) + '%');
    };
    card.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch') return;
      const r = card.getBoundingClientRect();
      px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
      py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
      card.classList.add('tilting');
      if (!raf) raf = requestAnimationFrame(paint);
    });
    card.addEventListener('pointerleave', () => {
      card.classList.remove('tilting');
      card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
    });
  });
})();
