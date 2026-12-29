"""Every shipped SVG must remain a complete, parseable document."""
from pathlib import Path
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]

class IllustrationTests(unittest.TestCase):
    def test_all_shipped_svgs_are_well_formed(self):
        paths = sorted((ROOT / "manuscript/assets").rglob("*.svg"))
        self.assertTrue(paths)
        for path in paths:
            with self.subTest(path=path.name):
                svg = ET.parse(path).getroot()
                self.assertEqual(svg.tag, "{http://www.w3.org/2000/svg}svg")
                self.assertIn("viewBox", svg.attrib)

if __name__ == "__main__":
    unittest.main()
