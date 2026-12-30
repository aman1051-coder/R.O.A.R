// Links inside text written by founders and members, in one place.
//   [Watch the talk](https://youtu.be/…)  becomes a hyperlink with those words
//   https://…                             becomes a hyperlink as it is
// Everything else is escaped, so no other HTML gets through. YouTube links get a small play mark (styles.css, .yt-link).
//   ROAR_RICH.html(text)   for the page        ROAR_RICH.plain(text)  for excerpts, search and calendar files
//   ROAR_RICH.ytId(url)    the video's id      ROAR_RICH.player(url)  an embedded player, or ''
//   ROAR_RICH.hours(event) "7:00 pm to 8:30 pm IST" for a session with a set time, or ''
(function () {
  'use strict';
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NAMED = /\[([^\]\n]{1,160})\]\((https?:\/\/[^\s<>)]+)\)/g;
  const ANY = /\[([^\]\n]{1,160})\]\((https?:\/\/[^\s<>)]+)\)|(https?:\/\/[^\s<]+[^\s<.,;:!?)\]'"])/g;
  function ytId(u) {
    const m = String(u || '').match(/^https?:\/\/(?:(?:www|m|music)\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#\s]*&)?v=|embed\/|live\/|shorts\/))([\w-]{11})(?![\w-])/i);
    return m ? m[1] : null;
  }
  const isYt = u => /^https?:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//i.test(u || '');
  const host = u => String(u).replace(/^https?:\/\/(www\.)?/i, '').split(/[/?#]/)[0];
  const short = u => { const s = String(u).replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''); return s.length > 60 ? s.slice(0, 59) + '…' : s; };
  // o.rel: extra rel words; o.showHost: name the site after the words (for text any member can write)
  function link(url, words, o) {
    return `<a${isYt(url) ? ' class="yt-link"' : ''} href="${esc(url)}" target="_blank" rel="noopener${o && o.rel ? ' ' + o.rel : ''}">${esc(words || short(url))}</a>${o && o.showHost && words ? ` <span class="link-host">(${esc(host(url))})</span>` : ''}`;
  }
  function html(text, o) {
    const s = String(text ?? ''); let out = '', i = 0;
    for (const m of s.matchAll(ANY)) { out += esc(s.slice(i, m.index)) + link(m[2] || m[3], m[1], o); i = m.index + m[0].length; }
    return out + esc(s.slice(i));
  }
  const plain = text => String(text ?? '').replace(NAMED, '$1');
  const player = (url, title) => { const id = ytId(url); return id ? `<div class="x-video"><iframe src="https://www.youtube-nocookie.com/embed/${id}?rel=0" title="${esc(title || 'YouTube video')}" allow="encrypted-media; picture-in-picture; fullscreen" loading="lazy"></iframe></div>` : ''; };
  const clock = v => new Date(v).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Kolkata' });
  const hours = e => e && e.starts_at ? `${clock(e.starts_at)}${e.ends_at ? ' to ' + clock(e.ends_at) : ''} IST` : '';
  window.ROAR_RICH = { html, plain, link, ytId, isYt, player, hours };
})();
