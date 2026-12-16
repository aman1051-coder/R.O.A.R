// Question of the day on the Education page: one free question from the ROAR Academy preview,
// with its model answer. The questions come from assets/academy-taster.json (built by tools/build_academy.py).
(function () {
  var box = document.getElementById('taster');
  if (!box) return;
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  // Just enough Markdown for the model answers: bold, italics, bullet and numbered lists, paragraphs
  var inline = function (s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>'); };
  function md(src) {
    var out = '', list = null;
    String(src).replace(/\r/g, '').split('\n').forEach(function (l) {
      var m = l.match(/^\s*(?:[-*+]|\d+[.)])\s+(.*)$/);
      if (m) { if (!list) { out += '<ul>'; list = true; } out += '<li>' + inline(m[1]) + '</li>'; return; }
      if (list) { out += '</ul>'; list = null; }
      if (l.trim()) out += '<p>' + inline(l.trim()) + '</p>';
    });
    return out + (list ? '</ul>' : '');
  }
  var data, i;
  function draw() {
    var q = data.questions[i % data.questions.length];
    box.innerHTML =
      '<p class="taster-k">Question of the day</p>' +
      '<p class="taster-from">' + esc(q.title) + '</p>' +
      '<p class="taster-q">' + inline(q.q) + '</p>' +
      '<div class="taster-a" id="taster-a" hidden><p class="taster-k">Model answer</p>' + md(q.a) + '</div>' +
      '<div class="taster-btns"><button class="btn btn-primary" type="button" id="taster-show">Show the model answer</button>' +
      '<button class="btn btn-glass" type="button" id="taster-next">Another question</button></div>' +
      '<p class="note">From the free preview of ROAR Academy. Members get all ' + data.totals.questions.toLocaleString('en-IN') + ' questions.</p>';
    document.getElementById('taster-show').addEventListener('click', function () {
      document.getElementById('taster-a').hidden = false; this.hidden = true;
    });
    document.getElementById('taster-next').addEventListener('click', function () { i++; draw(); });
  }
  fetch('assets/academy-taster.json').then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).then(function (d) {
    if (!d.questions || !d.questions.length) throw new Error('empty');
    data = d;
    i = Math.floor((Date.now() + 5.5 * 3600e3) / 864e5) % d.questions.length;   // changes each day in India
    draw();
  }).catch(function () { box.hidden = true; });
})();
