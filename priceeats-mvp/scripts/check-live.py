"""Run python3 scripts/check-live.py [--all] from a checkout. No JS or GA hits.
Exit 0 = public checks passed, 1 = discrepancy, 2 = incomplete network check.
This does not measure Google's crawl status or confirm analytics ingestion.
"""
import argparse
import json
import re
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener
from urllib.robotparser import RobotFileParser

BASE = 'https://priceeats.pages.dev'
MAP = '/sitemap.xml'
VALIDATION = '/budget/validation'
SAMPLE = {'/', '/budget/', VALIDATION} | {'/area/' + a + '/100' for a in ('neihu', 'nangang', 'xinyi', 'songshan')}


class Direct(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def fetch(path):
    # Request only paths from the repository, never follow links from the response.
    request = Request(BASE + path, headers={"User-Agent": "PriceEats-HealthCheck/1.0 (+https://priceeats.pages.dev/about/source)"})
    with build_opener(Direct).open(request, timeout=22) as res:
        if res.status != 200:
            raise ValueError(f'HTTP {res.status}')
        return res.headers, res.read().decode('utf-8-sig')


def blocked(value):
    return bool(re.search(r'\b(noindex|none)\b', value, re.I))


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.canonical = []
        self.links = set()
        self.noindex = False
        self.start = 0

    def handle_starttag(self, tag, attrs):
        a = {k: v or '' for k, v in attrs}
        if tag == 'link' and 'canonical' in a.get('rel', '').lower().split():
            self.canonical.append(a.get('href', ''))
        if tag == 'meta' and a.get('name', '').lower() in ('robots', 'googlebot'):
            self.noindex |= blocked(a.get('content', ''))
        if tag == 'a':
            self.links.add(a.get('href'))
            self.start += a.get('data-area-entry') == 'start'


def inspect(path, headers, body, paths):
    mime = headers.get_content_type()
    if path == '/robots.txt':
        if mime != 'text/plain':
            yield 'expected text/plain'
        robots = RobotFileParser()
        robots.parse(body.splitlines())
        if BASE + MAP not in (robots.site_maps() or []):
            yield 'missing sitemap declaration'
        for p in paths | {MAP}:
            if not robots.can_fetch('Googlebot', BASE + p):
                yield 'robots blocks ' + p
    elif path == MAP:
        if mime not in ('text/xml', 'application/xml'):
            yield 'expected XML'
        root = ET.fromstring(body)
        ns = '{http://www.sitemaps.org/schemas/sitemap/0.9}'
        if root.tag != ns + 'urlset':
            yield 'unexpected sitemap root'
        locs = [(n.text or '').strip() for n in root.findall(ns + 'url/' + ns + 'loc')]
        if len(locs) != len(set(locs)):
            yield 'duplicate loc'
        expected = {BASE + p for p in paths}
        if set(locs) != expected:
            yield f'missing {sorted(expected-set(locs))}, unexpected URLs {len(set(locs)-expected)}'
    else:
        if mime != 'text/html':
            yield 'expected HTML'
        page = Page()
        page.feed(body)
        # 首頁可省略根斜線，/budget/ 則須與 sitemap 的目錄網址完全相符。
        if page.canonical != [BASE + path] and not (path == '/' and page.canonical == [BASE]):
            yield 'canonical mismatch'
        if page.noindex or any(map(blocked, headers.get_all('X-Robots-Tag', []))):
            yield 'noindex'
        if path == '/' and any(p not in page.links for p in paths if p.startswith('/area/')):
            yield 'missing area links'
        if path == '/budget/' and VALIDATION not in page.links:
            yield 'missing direct validation link'
        if path.startswith('/area/') and page.start != 1:
            yield 'missing or duplicate search entry'


def check(path, paths):
    for attempt in range(2):
        try:
            issues = list(inspect(path, *fetch(path), paths))
            return (1 if issues else 0), issues
        except HTTPError as exc:
            if exc.code == 403 and exc.fp and b"error code: 1010" in exc.read(256):
                return 2, ["HTTP 403 Cloudflare 1010 for this client; verify separately"]
            if exc.code < 500 or attempt:
                return 1, [f'HTTP {exc.code}']
        except (OSError, EOFError) as exc:
            if attempt:
                return 2, [type(exc).__name__]
        except (ET.ParseError, ValueError) as exc:
            return 1, [str(exc)]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--all', action='store_true')
    args = parser.parse_args()
    stats = Path(__file__).resolve().parents[1] / 'src/data/area-stats.json'
    areas = json.loads(stats.read_text(encoding='utf-8'))['areas']
    paths = {'/', '/budget/', VALIDATION, '/about/source', '/about/privacy', '/about/report'}
    paths.update(f'/area/{a}/{b}' for a, budgets in areas.items() for b in budgets)
    targets = sorted((paths if args.all else SAMPLE) | {MAP, '/robots.txt'})
    results = {}
    status = 0
    with ThreadPoolExecutor(4) as pool:
        for path, (code, issues) in zip(targets, pool.map(lambda p: check(p, paths), targets)):
            status = max(status, code)
            if issues:
                results[path] = issues
    print(json.dumps(dict(expected_urls=len(paths), checked=len(targets), issues=results,
                          scope='Public HTTP only. GSC and GA4 not verified.')))
    return status


if __name__ == '__main__':
    raise SystemExit(main())
