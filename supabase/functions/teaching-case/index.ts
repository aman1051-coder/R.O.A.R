// teaching-case: hands a locked teaching case from ROAR's Google Drive to someone who may open it now (schema PART 40).
//   { id, from }           a stored case, in parts of up to 8 MB. The database decides, on every part, whether this person may open it.
//   { list: true }         founders: the .roarcase files in the Drive folder, to add one to the library
//   { drive_id, from }     founders: a file from that folder that is not in the library yet, so the console can check it
// The Drive folder is shared with one Google service account, to view only, and never by link.
// Secrets (Supabase > Edge Functions > Secrets): GOOGLE_DRIVE_KEY (the whole key file) and GOOGLE_DRIVE_FOLDER (the folder's address or id).
// The cases stay encrypted here: this function never has the password. Files are passed on in parts, so a slow connection can't hit the time limit.
import { createClient } from 'npm:@supabase/supabase-js@2.45.4';

const PART = 8 * 1048576;
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const say = (status: number, error: string) => Response.json({ error }, { status, headers: CORS });
const b64 = (b: Uint8Array | string) => btoa(typeof b === 'string' ? b : String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

let token = '', until = 0;
async function google() {   // a one-hour pass to read the folder
  if (Date.now() < until) return token;
  const k = JSON.parse(Deno.env.get('GOOGLE_DRIVE_KEY') || '{}');
  if (!k.private_key || !k.client_email) throw new Error('setup');
  const now = Math.floor(Date.now() / 1000), der = Uint8Array.from(atob(k.private_key.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const body = b64(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64(JSON.stringify({ iss: k.client_email, scope: 'https://www.googleapis.com/auth/drive.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(body)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: body + '.' + b64(sig) }) });
  if (!r.ok) { console.error('Google sign-in', r.status, await r.text()); throw new Error('setup'); }
  token = (await r.json()).access_token; until = Date.now() + 50 * 60000;
  return token;
}
const drive = async (path: string, headers = {}) => fetch('https://www.googleapis.com/drive/v3/files' + path, { headers: { Authorization: 'Bearer ' + await google(), ...headers } });

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return say(405, 'POST only');
  try {
    // Everything the database is asked below is asked as the signed-in person
    const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { auth: { persistSession: false }, global: { headers: { Authorization: req.headers.get('Authorization') || '' } } });
    const q = await req.json().catch(() => ({})), raw = Deno.env.get('GOOGLE_DRIVE_FOLDER') || '', folder = (raw.match(/folders\/([\w-]+)/) || [])[1] || raw.trim();
    let id = '', md5 = '';
    if (q.id) {
      const { data, error } = await db.rpc('tool_case_open', { p_id: q.id });
      if (error || !data) return say(403, 'This case is not open for you at the moment.');
      id = data.drive_id; md5 = data.md5;
    } else {
      const { data } = await db.rpc('is_founder');
      if (data !== true) return say(403, 'Only the Founders\' Council can do this.');
      if (!/^[\w-]{10,}$/.test(folder)) throw new Error('setup');
      if (q.list) {
        const r = await drive('?' + new URLSearchParams({ q: `'${folder}' in parents and trashed = false`, fields: 'files(id,name,size,md5Checksum,modifiedTime)', orderBy: 'modifiedTime desc', pageSize: '200', supportsAllDrives: 'true', includeItemsFromAllDrives: 'true' }));
        if (!r.ok) { console.error('Drive list', r.status, await r.text()); throw new Error('setup'); }
        return Response.json({ files: ((await r.json()).files || []).filter((f: { name: string }) => /\.roarcase$/i.test(f.name)) }, { headers: CORS });
      }
      id = String(q.drive_id || '');
    }
    if (!/^[\w-]{10,}$/.test(id)) return say(400, 'Which case?');
    const m = await drive(`/${id}?fields=size,md5Checksum,parents,trashed&supportsAllDrives=true`);
    if (m.status === 404) return say(404, 'This case is no longer in ROAR\'s Google Drive. Tell the Founders\' Council.');
    if (!m.ok) { console.error('Drive file', m.status, await m.text()); return say(502, 'Google Drive did not answer. Try again in a minute.'); }
    const f = await m.json(), size = Number(f.size), from = Math.max(0, Math.floor(Number(q.from) || 0));
    if (f.trashed || !(f.parents || []).includes(folder)) return say(404, 'This case is no longer in ROAR\'s teaching folder. Tell the Founders\' Council.');
    if (md5 && f.md5Checksum !== md5) return say(409, 'This file was changed in Google Drive after it was checked. A founder needs to add it again.');
    if (from >= size) return say(416, 'Past the end of the file');
    const r = await drive(`/${id}?alt=media&supportsAllDrives=true`, { Range: `bytes=${from}-${Math.min(size, from + PART) - 1}` });
    if (r.status !== 206 && !(r.status === 200 && size <= PART && !from)) { console.error('Drive download', r.status); await r.body?.cancel(); return say(502, 'Google Drive did not send the case. Try again in a minute.'); }
    return new Response(r.body, { headers: { ...CORS, 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store' } });
  } catch (e) {
    if ((e as Error).message === 'setup') return say(503, 'The link to Google Drive is not set up yet (SETUP.md, Teaching tools).');
    console.error(e); return say(500, 'The case could not be fetched. Try again.');
  }
});
