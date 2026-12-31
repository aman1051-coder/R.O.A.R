// Notifications in My ROAR:
//  * live counts on the message and notification buttons in the header (js/inbox.js), and a short pop-up
//    when something new arrives while the page is open;
//  * phone and desktop notifications (web push), switched on per device. The send-push Edge Function sends them
//    (schema PART 26). iPhones and iPads get them only once ROAR is added to the Home Screen (iOS 16.4 or later).
(() => {
  let ctx = null, chan = null, timer = null, last = { notifs: 0, chats: 0, requests: 0 }, started = false;
  const baseTitle = document.title.replace(/^\(\d+\+?\)\s*/, '');
  const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const deviceName = () => {
    const u = navigator.userAgent;
    const os = /Android/.test(u) ? 'Android' : isIOS() ? 'iPhone/iPad' : /Windows/.test(u) ? 'Windows' : /Mac/.test(u) ? 'Mac' : /Linux/.test(u) ? 'Linux' : 'Device';
    const br = /Edg\//.test(u) ? 'Edge' : /SamsungBrowser/.test(u) ? 'Samsung Internet' : /Firefox\//.test(u) ? 'Firefox' : /Chrome\//.test(u) ? 'Chrome' : /Safari\//.test(u) ? 'Safari' : 'Browser';
    return `${br} on ${os}`;
  };
  const b64 = s => { const p = '='.repeat((4 - s.length % 4) % 4), r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from([...r].map(c => c.charCodeAt(0))); };
  async function reg() {
    const scope = new URL('../', location.href).href;
    return (await navigator.serviceWorker.getRegistration(scope)) || navigator.serviceWorker.register('../sw.js', { scope: '../' }).then(() => navigator.serviceWorker.ready);
  }

  // ---------------------------------------------------------------- unread badge, live updates
  function paint() {
    const n = last.notifs + last.chats + last.requests;
    document.title = (n ? `(${n > 99 ? '99+' : n}) ` : '') + baseTitle;
    if (window.ROAR_PANEL) window.ROAR_PANEL.counts(last);   // the message and notification buttons (js/inbox.js)
  }
  document.addEventListener('roar:nav', paint);   // the menu was redrawn
  async function refresh() {
    if (!ctx || !window.ROAR_COMMUNITY || !window.ROAR_COMMUNITY.unread) return;
    try {
      const was = last;
      last = await window.ROAR_COMMUNITY.unread(ctx);
      paint();
      const onNotifs = /^#community\/notifications/.test(location.hash), onChats = /^#community\/messages/.test(location.hash);
      if (started && document.visibilityState === 'visible') {
        if (last.chats + last.requests > was.chats + was.requests && !onChats) await landMessage();
        else if (last.notifs > was.notifs && !onNotifs) await landNote(last.notifs - was.notifs);
      }
      started = true;
    } catch (e) { }
  }
  // A new message or notification lands as a paper plane and opens into a card (flow.js); a message can be answered there
  const photoOf = async path => path ? ((await window.ROAR_COMMUNITY.peek.photos([path]).catch(() => ({})))[path] || '') : '';
  async function landMessage() {
    const P = window.ROAR_COMMUNITY.peek, list = (await P.messages()).filter(c => c.last && c.last.sender_id !== P.myId && !c.muted && (c.status === 'request' || +c.unread > 0));
    const c = list.sort((a, b) => String(b.last.created_at).localeCompare(String(a.last.created_at)))[0]; if (!c) return;
    const from = (c.members || []).find(m => m.id === c.last.sender_id) || {}, name = c.is_group ? c.title || 'Group' : from.display_name || 'ROAR member', l = c.last;
    const said = l.deleted ? 'Message deleted' : l.body || (l.post ? 'Shared a post' : 'Sent a photo'), text = c.status === 'request' ? 'Wants to send you a message' : (c.is_group && from.display_name ? from.display_name + ': ' : '') + said;
    window.ROAR_FLOW.arrive({ name, text: text.length > 140 ? text.slice(0, 139) + '…' : text, photo: await photoOf(from.avatar_path), href: '#community/messages/' + c.id,
      onReply: c.status === 'request' ? null : async t => { await P.send(c.id, t); setTimeout(refresh, 600); } });
  }
  async function landNote(n) {
    if (n > 1) return window.ROAR_FLOW.arrive({ name: 'ROAR Community', text: `You have ${n} new notifications`, href: '#community/notifications' });
    const one = (await window.ROAR_COMMUNITY.peek.notifications()).filter(x => !x.read).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0]; if (!one) return;
    const d = window.ROAR_PANEL.describe(one);
    window.ROAR_FLOW.arrive({ name: d.own ? 'ROAR' : d.name, text: d.own ? d.note : d.verb.charAt(0).toUpperCase() + d.verb.slice(1), photo: await photoOf(d.avatar), href: d.href,
      onOpen: () => window.ROAR_COMMUNITY.peek.markRead(one.id).then(refresh).catch(() => { }) });
  }
  function live(c) {
    ctx = c;
    if (timer) return refresh();
    refresh();
    // Realtime when the database allows it; a gentle poll as well, for chats and for demo mode
    if (ctx.LIVE && ctx.sess && ctx.sb && ctx.sb.channel) {
      try {
        chan = ctx.sb.channel('roar-unread-' + ctx.sess.id)
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: 'user_id=eq.' + ctx.sess.id }, () => refresh())
          .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, () => refresh())
          .subscribe();
      } catch (e) { }
    }
    timer = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') refresh(); });
    window.addEventListener('hashchange', () => setTimeout(refresh, 800));
    if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.roarGo) location.href = e.data.roarGo; });
  }

  // ---------------------------------------------------------------- phone and desktop notifications
  async function current() {
    if (!supported()) return null;
    const r = await navigator.serviceWorker.getRegistration(new URL('../', location.href).href);
    const sub = r && await r.pushManager.getSubscription();
    if (!sub) return null;
    let kinds = ['community', 'messages'];
    if (ctx.LIVE) {
      const { data } = await ctx.sb.from('push_subscriptions').select('kinds').eq('endpoint', sub.endpoint).maybeSingle();
      if (!data) return { sub, kinds: null };   // this browser is subscribed, but not for this account
      kinds = data.kinds;
    } else kinds = JSON.parse(localStorage.getItem('roar-push-demo') || '["community","messages"]');
    return { sub, kinds };
  }
  async function enable(kinds) {
    if (Notification.permission === 'denied') throw new Error('Notifications are blocked for this site. Allow them in your browser\'s site settings, then try again.');
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') throw new Error('Notifications were not allowed.');
    const r = await reg();
    let sub = await r.pushManager.getSubscription();
    if (!sub) {
      if (!ctx.LIVE && !ctx.cfg.vapidPublicKey) throw new Error('No push key is set up.');
      sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(ctx.cfg.vapidPublicKey) });
    }
    const j = sub.toJSON();
    if (ctx.LIVE) {
      const { error } = await ctx.sb.rpc('push_subscribe', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_kinds: kinds, p_agent: deviceName() });
      if (error) throw error;
    } else localStorage.setItem('roar-push-demo', JSON.stringify(kinds));
  }
  async function disable() {
    const c = await current();
    if (!c) return;
    if (ctx.LIVE) await ctx.sb.rpc('push_unsubscribe', { p_endpoint: c.sub.endpoint });
    else localStorage.removeItem('roar-push-demo');
    await c.sub.unsubscribe().catch(() => { });
  }
  async function test() {
    const r = await reg();
    await r.showNotification('ROAR notifications are on', { body: 'This is how Community notifications will look on this device.', icon: new URL('../assets/icons/icon-192.png', location.href).href, tag: 'roar-test', data: { url: location.href } });
  }

  async function panel(c, el, compact) {
    ctx = c;
    if (!el) return;
    const esc = ctx.esc;
    const draw = async () => {
      if (!supported()) {
        el.innerHTML = isIOS() && !installed()
          ? `<div class="push-card"><b>Notifications on this iPhone or iPad</b><p>First add ROAR to your Home Screen: tap the Share button in Safari, then <b>Add to Home Screen</b>. Open ROAR from that icon and turn notifications on here. (Needs iOS 16.4 or later.)</p></div>`
          : (compact ? '' : `<div class="push-card"><b>Phone and desktop notifications</b><p class="muted">This browser can't show notifications from websites. Try Chrome, Edge, Firefox or Safari.</p></div>`);
        return;
      }
      let cur = null; try { cur = await current(); } catch (e) { }
      const on = !!(cur && cur.kinds && cur.kinds.length);
      const k = (cur && cur.kinds) || ['community', 'messages'];
      if (compact && on) { el.innerHTML = `<p class="push-mini">Notifications are on for this device. <a href="#settings">Change</a></p>`; return; }
      el.innerHTML = `<div class="push-card${compact ? ' compact' : ''}">
        <b>${on ? 'Notifications are on for this device' : 'Get notifications on this device'}</b>
        <p class="muted">${on ? esc(deviceName()) + '. ' : ''}Likes, comments, replies, mentions, new followers and messages, even when ROAR is closed. Messages show who wrote, never what they wrote.</p>
        <label class="hub-switch"><input type="checkbox" data-k="community"${k.includes('community') ? ' checked' : ''}><span><b>Community activity</b></span></label>
        <label class="hub-switch"><input type="checkbox" data-k="messages"${k.includes('messages') ? ' checked' : ''}><span><b>Messages</b></span></label>
        <div class="push-actions">
          ${on ? '<button type="button" class="btn btn-glass small" data-act="save">Save choices</button><button type="button" class="btn btn-glass small" data-act="test">Send a test</button><button type="button" class="btn btn-glass small" data-act="off">Turn off on this device</button>'
               : '<button type="button" class="btn btn-primary small" data-act="on">Turn on notifications</button>'}
        </div>
        <p class="msg" role="status"></p>
        ${Notification.permission === 'denied' ? '<p class="muted" style="font-size:.84rem;margin:6px 0 0">Notifications are blocked for this site in your browser. Allow them in the site settings (the icon left of the address), then reload.</p>' : ''}
      </div>`;
      const msg = (t, err) => { const m = el.querySelector('.msg'); m.textContent = t; m.className = 'msg' + (err ? ' err' : ''); };
      const kinds = () => [...el.querySelectorAll('[data-k]')].filter(x => x.checked).map(x => x.dataset.k);
      el.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', async () => {
        b.disabled = true;
        try {
          const a = b.dataset.act;
          if (a === 'on' || a === 'save') {
            if (!kinds().length) throw new Error('Choose at least one kind, or turn notifications off.');
            msg(a === 'on' ? 'Asking your browser…' : 'Saving…');
            await enable(kinds());
            if (a === 'on') await test().catch(() => { });
            ctx.toast(a === 'on' ? 'Notifications are on for this device' : 'Saved');
          } else if (a === 'off') { await disable(); ctx.toast('Notifications are off for this device'); }
          else if (a === 'test') { await test(); msg('Sent. If nothing appeared, check your device\'s notification settings for this browser.'); b.disabled = false; return; }
          await draw();
        } catch (e) { msg(e.message || String(e), true); b.disabled = false; }
      }));
    };
    await draw();
  }

  window.ROAR_PUSH = { live, refresh, panel };
})();
