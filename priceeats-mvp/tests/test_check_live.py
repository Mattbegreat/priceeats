"""Run python3 -m unittest discover -s tests -p test_check_live.py"""
import importlib.util
from io import BytesIO
import unittest
from email.message import Message
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError

spec = importlib.util.spec_from_file_location('live', Path(__file__).resolve().parents[1] / 'scripts/check-live.py')
live = importlib.util.module_from_spec(spec)
spec.loader.exec_module(live)
BASE = live.BASE
AREA = '/area/neihu/100'
VALIDATION = '/budget/validation'
PATHS = {'/', '/budget/', VALIDATION, AREA}
HOME = f'<link href="{BASE}/" rel="canonical"><a href="{AREA}">area</a>'


def issues(path, body, mime='text/html', tag='all'):
    h = Message()
    h['Content-Type'] = mime
    h['X-Robots-Tag'] = tag
    return list(live.inspect(path, h, body, PATHS))


class LiveTest(unittest.TestCase):
    def test_home(self):
        self.assertFalse(issues('/', HOME))
        self.assertTrue(issues('/', HOME.replace(AREA, '/missing')))
        self.assertTrue(issues('/', HOME.replace(BASE, BASE + '/wrong')))

    def test_noindex(self):
        self.assertTrue(issues('/', HOME, tag='googlebot: NOINDEX, follow'))
        self.assertTrue(issues('/', HOME + '<meta name="robots" content="none">'))

    def test_start(self):
        page = f'<link rel="canonical" href="{BASE}{AREA}">'
        self.assertTrue(issues(AREA, page))
        self.assertFalse(issues(AREA, page + '<a data-area-entry="start">go</a>'))

    def test_budget(self):
        self.assertIn('/budget/', live.SAMPLE)
        page = f'<link rel="canonical" href="{BASE}/budget/"><a href="{VALIDATION}">查看估算誤差</a>'
        self.assertFalse(issues('/budget/', page))
        self.assertTrue(issues('/budget/', page.replace('budget/', 'budget')))
        self.assertTrue(issues('/budget/', HOME))

    def test_validation(self):
        self.assertIn(VALIDATION, live.SAMPLE)
        page = f'<link rel="canonical" href="{BASE}{VALIDATION}">'
        self.assertFalse(issues(VALIDATION, page))
        self.assertTrue(issues(VALIDATION, page.replace(VALIDATION, VALIDATION + '.html')))
        self.assertTrue(issues(VALIDATION, page + page))
        self.assertTrue(issues(VALIDATION, page, tag='noindex'))
        budget = f'<link rel="canonical" href="{BASE}/budget/">'
        self.assertTrue(issues('/budget/', budget + '<a href="validation.html">查看估算誤差</a>'))

    def test_map(self):
        def check(paths, mime='application/xml'):
            urls = ''.join(f'<url><loc>{BASE}{p}</loc></url>' for p in paths)
            return issues(live.MAP, f'<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{urls}</urlset>', mime)
        self.assertFalse(check(PATHS))
        self.assertTrue(check(PATHS, 'text/html'))
        self.assertTrue(check([*PATHS, AREA]))
        self.assertTrue(check(['/', AREA, '/budget', VALIDATION]))
        self.assertTrue(check(PATHS - {VALIDATION}))
        self.assertTrue(check([*PATHS - {VALIDATION}, VALIDATION + '.html']))
        self.assertTrue(check(['/', AREA]))

    def test_robots(self):
        body = 'User-agent: *\nDisallow: /area/\nSitemap: ' + BASE + live.MAP
        self.assertTrue(issues('/robots.txt', body, 'text/plain'))
        self.assertFalse(issues('/robots.txt', body.replace('Disallow', 'Allow'), 'text/plain'))

    def test_network(self):
        with patch.object(live, 'fetch', side_effect=TimeoutError):
            self.assertEqual(live.check('/', PATHS)[0], 2)
        with patch.object(live, 'fetch', side_effect=HTTPError(BASE, 302, '', {}, None)):
            self.assertEqual(live.check('/', PATHS)[0], 1)

    def test_client_block_is_inconclusive(self):
        error = HTTPError(BASE, 403, '', {}, BytesIO(b'error code: 1010'))
        with patch.object(live, 'fetch', side_effect=error):
            self.assertEqual(live.check('/', PATHS)[0], 2)
