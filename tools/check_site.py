"""Check every built page's local resources, fragments and duplicate IDs."""
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
import sys
from urllib.parse import unquote, urlsplit


class Page(HTMLParser):
    def __init__(self, text):
        super().__init__(convert_charrefs=True)
        self.ids, self.links, self.canonical = [], [], ''
        self.feed(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'link' and attrs.get('rel') == 'canonical':
            self.canonical = attrs.get('href', '')
        if attrs.get('id'):
            self.ids.append(attrs['id'])
        key = 'href' if tag in ('a', 'link') else 'src' if tag in ('img', 'script', 'source', 'video') else None
        if key and attrs.get(key):
            self.links.append(attrs[key])


def audit(root):
    root = Path(root).resolve()
    pages = {path: Page(path.read_text(encoding='utf-8')) for path in root.rglob('*.html')}
    mount = urlsplit(pages[root / 'index.html'].canonical).path.rstrip('/') + '/'
    issues = []
    for path, page in sorted(pages.items()):
        relative = path.relative_to(root)
        for value, count in Counter(page.ids).items():
            if count > 1:
                issues.append(f'{relative}: duplicate id {value!r} ({count})')
        for link in page.links:
            url = urlsplit(link)
            if url.scheme or url.netloc:
                continue
            decoded = unquote(url.path)
            if decoded.startswith(mount):
                decoded = '/' + decoded[len(mount):]
            target = (root / decoded.lstrip('/') if decoded.startswith('/') else path.parent / decoded).resolve() if decoded else path
            if not target.is_relative_to(root):
                issues.append(f'{relative}: local link escapes site: {link}')
                continue
            if target.is_dir():
                target /= 'index.html'
            if not target.is_file():
                issues.append(f'{relative}: missing local resource: {link}')
            elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
                issues.append(f'{relative}: missing fragment: {link}')
    return len(pages), sorted(set(issues))


if __name__ == '__main__':
    root = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[1] / 'site'
    if not (root / 'index.html').is_file():
        raise SystemExit('Build the site first: python -m mkdocs build --strict')
    count, issues = audit(root)
    for issue in issues:
        print(issue)
    print(f'Checked {count} HTML pages; {len(issues)} local link/resource/ID issues.')
    raise SystemExit(bool(issues))
