"""Tell the browser about a page's scripts at the top of the page, so they download together.

The security setting in each page's <meta> tag stops browsers looking ahead for files, so without this
they fetch the scripts one after another. Run when the site is published (.github/workflows/pages.yml);
the pages in the repository stay as they are. The scripts still run in the same order.

    python tools/preload.py website
"""
import pathlib
import re
import sys

SCRIPT = re.compile(r'<script\s+src="([^":]+)"\s*></script>')   # our own files only, not deferred ones


def add(html):
    head, sep, body = html.partition('</head>')
    first = head.find('<script src=')
    files = list(dict.fromkeys(SCRIPT.findall(body)))
    if not sep or not files or 'rel="preload" as="script"' in head:
        return html
    at = first if first >= 0 else len(head)
    links = ''.join(f'<link rel="preload" as="script" href="{f}">\n  ' for f in files)
    return head[:at] + links + head[at:] + sep + body


if __name__ == '__main__':
    done = 0
    for page in sorted(pathlib.Path(sys.argv[1]).rglob('*.html')):
        old = page.read_bytes().decode('utf-8')
        new = add(old)
        if new != old:
            page.write_bytes(new.encode('utf-8'))
            done += 1
    print(f'{done} pages')
