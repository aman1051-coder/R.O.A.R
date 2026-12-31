// Reads a locked teaching case (.roarcase, made by the ROAR Case Locker) in this browser, to learn which tool it is for
// and whether it was cleaned. Used by the Teaching tools page (portal/tools.js) and the Council's page for cases (council/tools.js).
// The file is not sent anywhere from here.
window.ROAR_CASE_FILE = async (file, password) => {
  const say = m => { throw new Error(m); };
  const raw = new Uint8Array(await file.arrayBuffer()), text = b => new TextDecoder().decode(b), b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  if (raw.length < 20 || text(raw.subarray(0, 8)) !== 'ROARCAS1') say('That is not a .roarcase file.');
  const n = new DataView(raw.buffer).getUint32(8, true);
  let head; try { head = JSON.parse(text(raw.subarray(12, 12 + n))); } catch (e) { say('This file is damaged. Download it again.'); }
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  const key = await crypto.subtle.deriveKey({ name: 'PBKDF2', salt: b64(head.salt), iterations: Math.min(head.iter, 2e6), hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
  let z; try { z = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(head.iv) }, key, raw.subarray(12 + n)); } catch (e) { say('Wrong password. Check it and try again.'); }
  // Only the list of contents at the start is needed, so stop unpacking there
  const reader = new Blob([z]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  let got = new Uint8Array(0), want = 4;
  while (got.length < want) {
    const { value, done } = await reader.read(); if (done) say('This file is damaged. Download it again.');
    const next = new Uint8Array(got.length + value.length); next.set(got); next.set(value, got.length); got = next;
    if (want === 4 && got.length >= 4) want = 4 + Math.min(new DataView(got.buffer).getUint32(0, true), 5e6);
  }
  reader.cancel().catch(() => { });
  const m = JSON.parse(text(got.subarray(4, want)));
  return {
    tool: m.tool === 'review' ? 'review' : 'contour', title: m.title || m.caseId || '', expires: m.expires || null,
    // The Case Locker gives every image a plain new name since it began removing dates and hidden details (31 December 2026)
    cleaned: (m.files || []).length > 1 && m.files.every(f => f.name === 'roar_case.json' || /^(BT\d+__)?[A-Z]+_\d{4,}\.dcm$/.test(f.name)),
  };
};

// Fetches a locked case from ROAR's Google Drive, through the Edge Function teaching-case, in parts of 8 MB.
// body is { id } for a stored case, or { drive_id } for a founder adding one. key (the file's fingerprint) lets a case that
// was already downloaded open again without a second download: the locked copy is kept in this browser until sign-out.
window.ROAR_CASE_FETCH = async (sb, body, size, key, onPart) => {
  const PART = 8 * 1048576, KEEP = 'roar-files-v2', name = location.origin + '/__files/teaching-case/' + key, parts = [];
  try { const hit = await (await caches.open(KEEP)).match(name); if (hit) return await hit.blob(); } catch (e) { }
  for (let from = 0; from < size; from += PART) {
    const want = Math.min(PART, size - from);
    for (let go = 1; ; go++) {
      const { data, error } = await sb.functions.invoke('teaching-case', { body: { ...body, from } });
      if (data instanceof Blob && data.size === want) { parts.push(data); break; }
      const status = error && error.context && error.context.status, text = status && status < 500 || status === 503 ? await error.context.json().catch(() => ({})) : {};
      if (text.error || go === 3) throw new Error(text.error || 'The case could not be fetched. Check your connection and try again.');
      await new Promise(r => setTimeout(r, 1500 * go));
    }
    if (onPart) onPart(Math.min(size, from + PART) / size);
  }
  const all = new Blob(parts, { type: 'application/octet-stream' });
  try { await (await caches.open(KEEP)).put(name, new Response(all)); } catch (e) { }   // no room: fetched again next time
  return all;
};
