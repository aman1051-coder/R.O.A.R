"""Build website/events.ics from ROAR's published events, so members can subscribe in their calendar app.
Run by the Pages workflow on every deploy and once a day. Uses only the public (anon) key from js/config.js."""
import json, re, sys, urllib.request, datetime, hashlib, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
cfg = (ROOT / 'website' / 'js' / 'config.js').read_text(encoding='utf-8')
url = re.search(r"supabaseUrl:\s*'([^']*)'", cfg).group(1)
key = re.search(r"supabaseAnonKey:\s*'([^']*)'", cfg).group(1)
out = ROOT / 'website' / 'events.ics'

def esc(s):
    return str(s or '').replace('\\', '\\\\').replace(';', '\;').replace(',', '\\,').replace('\r', '').replace('\n', '\\n')

def fold(line):
    b = line.encode('utf-8'); parts = []
    while len(b) > 74:
        cut = 74
        while (b[cut] & 0xC0) == 0x80: cut -= 1
        parts.append(b[:cut].decode('utf-8')); b = b[cut:]
    parts.append(b.decode('utf-8'))
    return '\r\n '.join(parts)

events = []
if url and key:
    since = (datetime.date.today() - datetime.timedelta(days=180)).isoformat()
    req = urllib.request.Request(f"{url}/rest/v1/events?select=*&published=eq.true&starts_on=gte.{since}&order=starts_on",
                                 headers={'apikey': key, 'Authorization': 'Bearer ' + key})
    try:
        events = json.load(urllib.request.urlopen(req, timeout=30))
    except Exception as e:  # keep the last file rather than failing the deploy
        print('Could not fetch events:', e, file=sys.stderr)
        sys.exit(0)

now = datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ROAR//Events//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
         'X-WR-CALNAME:ROAR events', 'X-WR-TIMEZONE:Asia/Kolkata', 'REFRESH-INTERVAL;VALUE=DURATION:PT12H', 'X-PUBLISHED-TTL:PT12H']
for e in events:
    start = datetime.date.fromisoformat(e['starts_on'])
    end = datetime.date.fromisoformat(e.get('ends_on') or e['starts_on']) + datetime.timedelta(days=1)
    title = ('ROAR: ' if e.get('roar_event') else '') + e['title']
    desc = '\n'.join(x for x in [e.get('kind'), e.get('format'), e.get('organiser') and 'Organised by ' + e['organiser'],
                                  e.get('cme_hours') and f"{e['cme_hours']} CME hours", e.get('description'), e.get('url')] if x)
    lines += ['BEGIN:VEVENT', 'UID:' + hashlib.md5(e['id'].encode()).hexdigest() + '@roar', 'DTSTAMP:' + now,
              'DTSTART;VALUE=DATE:' + start.strftime('%Y%m%d'), 'DTEND;VALUE=DATE:' + end.strftime('%Y%m%d'),
              fold('SUMMARY:' + esc(title)), fold('DESCRIPTION:' + esc(desc))]
    if e.get('city'): lines.append(fold('LOCATION:' + esc(e['city'])))
    if e.get('url'): lines.append(fold('URL:' + e['url']))
    lines.append('END:VEVENT')
lines.append('END:VCALENDAR')
out.write_bytes(('\r\n'.join(lines) + '\r\n').encode('utf-8'))
print(f'Wrote {len(events)} events to {out}')
