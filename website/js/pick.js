// Small pickers on the public pages: choose one thing, see what goes with it.
//   [data-picker]  holds [data-pick="value"] buttons or radios and the [data-when="value"] parts they show
//   [data-quiz]    one practice question; the right button has [data-right]
//   the interest form and the page after it: the next step depends on the career stage
(() => {
  'use strict';
  document.querySelectorAll('[data-picker]').forEach(box => {
    const picks = [...box.querySelectorAll('[data-pick]')], parts = [...box.querySelectorAll('[data-when]')];
    const show = v => {
      picks.forEach(p => { if (p.tagName === 'BUTTON') p.setAttribute('aria-pressed', p.dataset.pick === v); });
      parts.forEach(p => { p.hidden = p.dataset.when !== v; });
    };
    picks.forEach(p => p.addEventListener(p.tagName === 'BUTTON' ? 'click' : 'change', () => show(p.dataset.pick)));
    const on = picks.find(p => p.checked); if (on) show(on.dataset.pick);
  });

  document.querySelectorAll('[data-quiz]').forEach(q => {
    const say = q.querySelector('.quiz-say'), opts = [...q.querySelectorAll('.quiz-opts button')];
    opts.forEach(b => b.addEventListener('click', () => {
      opts.forEach(o => { o.classList.toggle('right', 'right' in o.dataset); o.classList.toggle('wrong', o === b && !('right' in o.dataset)); o.setAttribute('aria-pressed', o === b); });
      say.innerHTML = ''; const v = document.createElement('b'); v.textContent = 'right' in b.dataset ? say.dataset.ok : say.dataset.no;
      say.append(v, ' ' + say.dataset.why);
    }));
  });

  const KEY = 'roar-start', form = document.querySelector('form[name="interest"]');
  if (form) form.addEventListener('submit', () => {
    try { sessionStorage.setItem(KEY, JSON.stringify({ name: form.elements.name.value.trim(), email: form.elements.email.value.trim(), phone: form.elements.phone.value.trim(), stage: form.elements.stage.value })); } catch (e) { }
  }, true);
  const next = document.querySelector('[data-next]');
  if (next) {
    let s = null; try { s = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) { }
    const stage = (s && s.stage) || '';
    const to = /more than 6/i.test(stage) ? 'mentor' : /^RO/.test(stage) ? 'founding' : 'wait';
    document.querySelectorAll('[data-next]').forEach(e => { e.hidden = e.dataset.next !== to; });
  }
})();
