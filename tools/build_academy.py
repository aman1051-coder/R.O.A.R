# Builds the ROAR Academy content (members only) from the Beacon Oncology project in IDEAS/constraint-compass.
#
#   Study notes   data/study/<subject>/<NNN>-<slug>.md   (original teaching notes with cited sources)
#   Constraints   data/constraints/*.yaml                (OAR dose limits, each with its literature source)
#   Guidelines    data/guidelines/*.yaml                 (original site-wise summaries, each with sources)
#
# Figures (data/study/figures) are crops from copyrighted textbooks and handouts. The Founders' Council chose
# (Dec 2026) to show them to approved members only, each with its source credit. They go to figures/ in the
# private bucket, which only approved members and founders can read; a publisher's takedown request means
# deleting figures/ and rebuilding. A figure without an image keeps a one-line description.
# NOT included (copyright): the AJCC staging tables (data/staging, copied from the manual), and any PDF or
# source file from Training Files or Contouring Guidelines.
#
# Output: academy-build/ (git-ignored). Upload its files to the private Supabase storage bucket "academy"
# (Founders' console -> Academy, or Supabase -> Storage). A copy also goes to website/_academy-local/
# (git-ignored) so the Academy works in demo mode on your own computer.
#
# Two levels of access (enforced by the storage rules in supabase/schema.sql, PART 17):
#   index.json and preview/   any signed-in account: the library outline, the first note of every chapter
#                             and the questions from those notes
#   everything else           approved members and founders
# website/assets/academy-taster.json (public, committed) holds a few preview questions for the
# "question of the day" on the Education page.
#
# Run with Beacon's Python (it has PyYAML):
#   ..\IDEAS\constraint-compass\.venv\Scripts\python.exe tools\build_academy.py
import json, os, re, shutil, sys, datetime
import yaml

HERE = os.path.dirname(os.path.abspath(__file__))
ROAR = os.path.dirname(HERE)
BEACON = os.environ.get('BEACON_DIR') or os.path.join(os.path.dirname(ROAR), 'IDEAS', 'constraint-compass')
DATA = os.path.join(BEACON, 'data')
OUT = os.path.join(ROAR, 'academy-build')
LOCAL = os.path.join(ROAR, 'website', '_academy-local')

def load_yaml(p):
    with open(p, encoding='utf8') as f:
        return yaml.safe_load(f)

def split_front(text):
    m = re.match(r'^---\s*\n(.*?)\n---\s*\n(.*)$', text, re.S)
    return (yaml.safe_load(m.group(1)) or {}, m.group(2)) if m else ({}, text)

FIG = re.compile(r'!\[([^\]]*)\]\(([^)]*)\)')
FIGDIR = os.path.join(DATA, 'study', 'figures')
FIGS_USED = set()
def clean_body(md, figmeta=None):
    # A figure becomes a line "@@fig name|caption|credit"; the portal shows it from the members-only store
    figmeta = figmeta or {}
    def sub(m):
        cap, ref = m.group(1).strip(), m.group(2).strip()
        name = ref[4:] if ref.startswith('fig:') else ''
        meta = figmeta.get(name) or {}
        if name and os.path.exists(os.path.join(FIGDIR, name + '.jpg')):
            FIGS_USED.add(name)
            clean = lambda s: str(s or '').replace('|', '/').replace('\n', ' ').strip()
            return f"@@fig {name}|{clean(cap or meta.get('caption'))}|{clean(meta.get('credit') or meta.get('file'))}"
        return f'> *Figure in the source:* {cap}' if cap else ''
    md = FIG.sub(sub, md)
    return md.strip()

def as_list(v):
    return v if isinstance(v, list) else ([] if v is None else [v])

def source_text(s):
    if isinstance(s, dict):
        f, w = s.get('file') or s.get('title') or '', s.get('where') or ''
        return f'{f}{" (" + w + ")" if w else ""}'.strip()
    return str(s)

def build():
    if not os.path.isdir(DATA):
        sys.exit(f'Beacon data not found at {DATA}. Set BEACON_DIR to the constraint-compass folder.')
    shutil.rmtree(OUT, ignore_errors=True)
    os.makedirs(os.path.join(OUT, 'notes'), exist_ok=True)
    os.makedirs(os.path.join(OUT, 'preview', 'notes'), exist_ok=True)
    preview_quiz = []
    subjects = load_yaml(os.path.join(DATA, 'study', 'subjects.yaml'))
    plan = load_yaml(os.path.join(DATA, 'study', 'plan.yaml')) or []
    index = {'generated': datetime.date.today().isoformat(), 'subjects': []}
    quiz = []
    totals = {'notes': 0, 'questions': 0, 'planned': 0}
    for subj in subjects:
        skey = subj['key']
        folder = os.path.join(DATA, 'study', skey)
        notes = {}
        if os.path.isdir(folder):
            for name in sorted(os.listdir(folder)):
                if not name.endswith('.md'):
                    continue
                front, body = split_front(open(os.path.join(folder, name), encoding='utf8').read())
                slug = re.sub(r'^\d+-', '', name[:-3])
                order = int(re.match(r'^(\d+)', name).group(1)) if re.match(r'^\d+', name) else 999
                n = {
                    'key': f'{skey}/{slug}', 'slug': slug, 'order': order,
                    'title': front.get('title') or slug.replace('-', ' ').capitalize(),
                    'chapter': front.get('chapter') or 'other', 'level': front.get('level') or '',
                    'summary': front.get('summary') or '',
                    'aliases': [str(a) for a in as_list(front.get('aliases'))][:30],
                    'key_points': [str(k) for k in as_list(front.get('key_points'))],
                    'questions': [{'q': str(q.get('q', '')), 'a': str(q.get('a', ''))} for q in as_list(front.get('questions')) if isinstance(q, dict)],
                    'cautions': [str(c) for c in as_list(front.get('cautions'))],
                    'sources': [source_text(s) for s in as_list(front.get('sources'))],
                    'related': [str(r) for r in as_list(front.get('related'))],
                    'body': clean_body(body, {f.get('name'): f for f in as_list(front.get('figures')) if isinstance(f, dict)}),
                }
                notes.setdefault(n['chapter'], []).append(n)
                for i, q in enumerate(n['questions']):
                    quiz.append({'id': f"{n['key']}#{i}", 'note': n['key'], 'title': n['title'], 'subject': skey, 'q': q['q'], 'a': q['a']})
        chapters_out = []
        known = [c['key'] for c in subj.get('chapters') or []]
        extra = [k for k in notes if k not in known]
        for ch in (subj.get('chapters') or []) + [{'key': k, 'title': k.replace('-', ' ').capitalize(), 'blurb': ''} for k in extra]:
            ckey = ch['key']
            items = sorted(notes.get(ckey, []), key=lambda n: (n['order'], n['title']))
            planned = [p for p in plan if p.get('subject') == skey and p.get('chapter') == ckey and not any(n['slug'] == p.get('slug') for n in items)]
            if items:
                with open(os.path.join(OUT, 'notes', f'{skey}--{ckey}.json'), 'w', encoding='utf8') as f:
                    json.dump({'subject': skey, 'chapter': ckey, 'notes': items}, f, ensure_ascii=False, separators=(',', ':'))
                # Free preview: the first note of each chapter
                with open(os.path.join(OUT, 'preview', 'notes', f'{skey}--{ckey}.json'), 'w', encoding='utf8') as f:
                    json.dump({'subject': skey, 'chapter': ckey, 'notes': items[:1]}, f, ensure_ascii=False, separators=(',', ':'))
                preview_quiz += [q for q in quiz if q['note'] == items[0]['key']]
            chapters_out.append({
                'key': ckey, 'title': ch.get('title') or ckey, 'blurb': ch.get('blurb') or '',
                'file': f'notes/{skey}--{ckey}.json' if items else None,
                'notes': [{'key': n['key'], 'slug': n['slug'], 'title': n['title'], 'summary': n['summary'], 'level': n['level'],
                           'aliases': n['aliases'][:12], 'nq': len(n['questions']), **({'p': 1} if i == 0 else {})} for i, n in enumerate(items)],
                'planned': [{'slug': p.get('slug'), 'title': p.get('title')} for p in planned],
            })
            totals['notes'] += len(items); totals['questions'] += sum(len(n['questions']) for n in items); totals['planned'] += len(planned)
        if any(c['notes'] or c['planned'] for c in chapters_out):
            index['subjects'].append({'key': skey, 'title': subj.get('title') or skey, 'blurb': subj.get('blurb') or '', 'chapters': chapters_out})
    index['totals'] = totals

    # Dose constraints: one flat list, each row with its source
    cons = []
    for p in sorted(os.listdir(os.path.join(DATA, 'constraints'))):
        if not p.endswith('.yaml'):
            continue
        d = load_yaml(os.path.join(DATA, 'constraints', p)) or {}
        for c in as_list(d.get('constraints')):
            if not isinstance(c, dict) or not c.get('structure'):
                continue
            cons.append({k: c.get(k) for k in ('structure', 'metric', 'limit', 'unit', 'context', 'source', 'flexibility', 'note', 'site', 'technique', 'fractions', 'fraction_size', 'fractionation') if c.get(k) is not None}
                        | {'file': p[:-5]})
    index['totals']['constraints'] = len(cons)

    # Treatment guidelines by site
    guides = []
    for p in sorted(os.listdir(os.path.join(DATA, 'guidelines'))):
        if not p.endswith('.yaml'):
            continue
        g = load_yaml(os.path.join(DATA, 'guidelines', p)) or {}
        if not g.get('sections'):
            continue
        guides.append({'site': g.get('site') or p[:-5], 'site_label': g.get('site_label') or p[:-5], 'intro': g.get('intro') or '',
                       'sources': {k: {'short': v.get('short', ''), 'citation': v.get('citation', '')} for k, v in (g.get('sources') or {}).items() if isinstance(v, dict)},
                       'sections': [{'id': s.get('id'), 'title': s.get('title'), 'sources': as_list(s.get('sources')), 'body': [str(b) if not isinstance(b, (dict, list)) else json.dumps(b, ensure_ascii=False) for b in as_list(s.get('body'))]}
                                    for s in g['sections'] if isinstance(s, dict)]})
    index['totals']['guideline_sites'] = len(guides)

    def dump(name, obj):
        with open(os.path.join(OUT, name), 'w', encoding='utf8') as f:
            json.dump(obj, f, ensure_ascii=False, separators=(',', ':'))
    dump('index.json', index)
    dump('quiz.json', quiz)
    dump('constraints.json', cons)
    dump('guidelines.json', guides)
    dump('preview/quiz.json', preview_quiz)

    # Public taster: up to 40 short preview questions, taken in turn from each subject
    by_subject = {}
    for q in preview_quiz:
        if 40 <= len(q['a']) <= 900 and len(q['q']) <= 300:
            by_subject.setdefault(q['subject'], []).append(q)
    taster = []
    while len(taster) < 40 and any(by_subject.values()):
        for k in list(by_subject):
            if by_subject[k]:
                taster.append(by_subject[k].pop(0))
    taster_out = {'generated': index['generated'], 'totals': index['totals'],
                  'subjects': [{'title': s['title'], 'notes': sum(len(c['notes']) for c in s['chapters'])} for s in index['subjects']],
                  'questions': [{k: q[k] for k in ('q', 'a', 'title', 'subject')} for q in taster[:40]]}
    with open(os.path.join(ROAR, 'website', 'assets', 'academy-taster.json'), 'w', encoding='utf8') as f:
        json.dump(taster_out, f, ensure_ascii=False, separators=(',', ':'))

    os.makedirs(os.path.join(OUT, 'figures'), exist_ok=True)
    for name in sorted(FIGS_USED):
        shutil.copy2(os.path.join(FIGDIR, name + '.jpg'), os.path.join(OUT, 'figures', name + '.jpg'))
    print(f"Figures: {len(FIGS_USED)} copied to academy-build/figures/ (members only)")

    shutil.rmtree(LOCAL, ignore_errors=True)
    shutil.copytree(OUT, LOCAL)
    size = sum(os.path.getsize(os.path.join(r, f)) for r, _, fs in os.walk(OUT) for f in fs)
    files = sum(len(fs) for _, _, fs in os.walk(OUT))
    print(f"Academy built: {totals['notes']} notes, {totals['questions']} questions, {totals['planned']} planned topics, "
          f"{len(cons)} constraints, {len(guides)} guideline sites -> {files} files, {size / 1e6:.1f} MB in academy-build/")
    print(f"Free preview: {len(os.listdir(os.path.join(OUT, 'preview', 'notes')))} notes, {len(preview_quiz)} questions; "
          f"public taster: {len(taster_out['questions'])} questions in website/assets/academy-taster.json")

if __name__ == '__main__':
    build()
