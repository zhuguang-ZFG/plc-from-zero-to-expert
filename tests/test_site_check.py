from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools'))
from check_site import audit


class SiteCheckTests(unittest.TestCase):
    def test_mount_prefix_unicode_anchor_and_local_resources(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'chapter').mkdir()
            (root / 'index.html').write_text(
                '<link rel="canonical" href="https://example.test/book/">'
                '<a href="/book/chapter/#%E5%A4%8D%E4%BD%8D">go</a>', encoding='utf-8')
            (root / 'chapter/index.html').write_text('<h2 id="复位">Reset</h2><img src="../photo.png">', encoding='utf-8')
            (root / 'photo.png').write_bytes(b'fixture')
            self.assertEqual(audit(root), (2, []))

    def test_reports_missing_resources_fragments_duplicate_ids_and_escape(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            (root / 'index.html').write_text(
                '<p id="same"></p><p id="same"></p>'
                '<a href="#missing">bad anchor</a><img src="missing.png">'
                '<a href="../outside.txt">escape</a>'
                '<a href="https://example.test/external">external</a>', encoding='utf-8')
            count, issues = audit(root)
            self.assertEqual(count, 1)
            self.assertEqual(len(issues), 4)
            for phrase in ('duplicate id', 'missing fragment', 'missing local resource', 'escapes site'):
                self.assertTrue(any(phrase in issue for issue in issues), phrase)


if __name__ == '__main__':
    unittest.main()
