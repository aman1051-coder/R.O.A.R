// send-push: phone and desktop notifications for ROAR Community (web push).
// Called by the database (public.push_hook, schema PART 26) when a Community notification or a message is created.
// It checks the shared secret, works out who should be told, and sends the push to their devices.
// Keys and the secret are read from Supabase Vault through public.push_config(); nothing secret is in this file.
// Deploy with "Verify JWT" off: the database calls it with the x-roar-hook secret instead.
// Message pushes say who wrote, never what they wrote.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
let cfg: Record<string, string> | null = null;

const WHAT: Record<string, string> = {
  like: 'liked your post', comment: 'commented on your post', reply: 'replied to your comment', follow: 'started following you',
  mention: 'mentioned you', quote: 'quoted your post', accepted: 'accepted your answer', repost: 'reposted your post', watch: 'replied on a post you follow',
};
// The database writes the whole sentence for these (schema PART 27 and PART 39): title, and the page when the row names none
const OWN: Record<string, [string, string]> = {
  deadline: ['Conference deadline', 'careers/conferences'], interest: ['Research partners', 'careers/research'], pair: ['Study partners', 'community/partners'],
  hall: ['Study hall', 'community/hall'], meet: ['Meet-ups', 'community/meet'], tea: ['Tea break', 'community/tea'], part: ['Case in fractions', 'community/fractions'],
};
const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('POST only', { status: 405 });
  if (!cfg) { const { data } = await db.rpc('push_config'); cfg = data || {}; }
  if (!cfg!.push_hook_secret || req.headers.get('x-roar-hook') !== cfg!.push_hook_secret) return new Response('Forbidden', { status: 403 });
  if (!cfg!.vapid_public || !cfg!.vapid_private) return new Response('Push keys missing', { status: 503 });
  webpush.setVapidDetails(cfg!.vapid_subject || 'mailto:noreply@roar.invalid', cfg!.vapid_public, cfg!.vapid_private);

  const { table, id } = await req.json().catch(() => ({}));
  let users: string[] = [], kind = '', payload: Record<string, unknown> = {};

  if (table === 'notifications') {
    const { data: n } = await db.from('notifications').select('user_id, actor_id, kind, post_id, read, note, link').eq('id', id).maybeSingle();
    if (!n || n.read) return Response.json({ skipped: 'gone' });
    const own = OWN[n.kind];
    if (own) {
      users = [n.user_id]; kind = 'community';
      payload = { title: own[0], body: cut(String(n.note || 'Something new for you'), 160), url: `portal/#${n.link || own[1]}`, tag: `n-${n.kind}-${id}` };
    } else {
    const [{ data: actor }, { data: post }] = await Promise.all([
      db.from('profiles').select('display_name').eq('id', n.actor_id).maybeSingle(),
      n.post_id ? db.from('posts').select('title, body').eq('id', n.post_id).maybeSingle() : Promise.resolve({ data: null }),
    ]);
    const who = actor?.display_name || 'Someone';
    users = [n.user_id]; kind = 'community';
    payload = {
      title: `${who} ${WHAT[n.kind] || 'interacted with you'}`,
      body: post ? cut(String(post.title || post.body || '').replace(/\s+/g, ' ').trim(), 120) : 'ROAR Community',
      url: n.post_id ? `portal/#community/p/${n.post_id}` : 'portal/#community/notifications',
      tag: n.post_id ? `post-${n.post_id}-${n.kind}` : `n-${n.kind}`,
    };
    }
  } else if (table === 'dm_messages') {
    const { data: m } = await db.from('dm_messages').select('conversation_id, sender_id, kind, deleted').eq('id', id).maybeSingle();
    if (!m || m.kind !== 'text' || m.deleted) return Response.json({ skipped: 'not a message' });
    const [{ data: conv }, { data: sender }, { data: members }, { data: blocks }] = await Promise.all([
      db.from('conversations').select('is_group, title').eq('id', m.conversation_id).maybeSingle(),
      db.from('profiles').select('display_name').eq('id', m.sender_id).maybeSingle(),
      db.from('conversation_members').select('user_id').eq('conversation_id', m.conversation_id).eq('status', 'active').eq('muted', false).neq('user_id', m.sender_id),
      db.from('user_blocks').select('blocker_id, blocked_id').or(`blocker_id.eq.${m.sender_id},blocked_id.eq.${m.sender_id}`),
    ]);
    const blocked = new Set((blocks || []).flatMap(b => [b.blocker_id, b.blocked_id]));
    users = (members || []).map(x => x.user_id).filter(u => !blocked.has(u));
    kind = 'messages';
    const who = sender?.display_name || 'A member';
    payload = conv?.is_group
      ? { title: conv.title || 'Group chat', body: `${who} sent a message`, url: `portal/#community/messages/${m.conversation_id}`, tag: `dm-${m.conversation_id}` }
      : { title: who, body: 'Sent you a message', url: `portal/#community/messages/${m.conversation_id}`, tag: `dm-${m.conversation_id}` };
  } else return new Response('Unknown event', { status: 400 });

  if (!users.length) return Response.json({ sent: 0 });
  const { data: subs } = await db.from('push_subscriptions').select('endpoint, p256dh, auth, kinds').in('user_id', users);
  let sent = 0, removed = 0;
  await Promise.all((subs || []).filter(s => (s.kinds || []).includes(kind)).map(async s => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 24, urgency: kind === 'messages' ? 'high' : 'normal' });
      sent++;
      await db.from('push_subscriptions').update({ last_sent: new Date().toISOString() }).eq('endpoint', s.endpoint);
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) { removed++; await db.from('push_subscriptions').delete().eq('endpoint', s.endpoint); }
    }
  }));
  return Response.json({ sent, removed });
});
