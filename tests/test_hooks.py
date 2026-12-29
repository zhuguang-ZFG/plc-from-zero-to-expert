"""Regression checks for SVG isolation and Markdown preservation."""
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
import re
import unittest
import xml.etree.ElementTree as ET

import hooks


SVG = '''<svg xmlns="http://www.w3.org/2000/svg" width="920" height="520"
viewBox="0 0 920 520" aria-labelledby="title" aria-describedby="desc">
<title id="title">Example</title><desc id="desc">Description</desc>
<defs><marker id="arrow"/><marker id="copy-arrow"/></defs>
<path id="path" marker-end="url(#arrow)"/>
<use href="#path"/><animate id="pulse" begin="0s; pulse.end+1s"/>
</svg>'''


class SvgHookTests(unittest.TestCase):
    def setUp(self):
        self.temp = TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.docs = Path(self.temp.name) / "docs"
        (self.docs / "assets").mkdir(parents=True)
        (self.docs / "assets/demo.svg").write_text(SVG, encoding="utf-8")

    def render(self, markdown, source="index.md"):
        return hooks.on_page_markdown(
            markdown, page=SimpleNamespace(file=SimpleNamespace(src_uri=source)),
            config={"docs_dir": str(self.docs)}, files=None)

    def test_repeated_images_have_disjoint_ids_and_valid_references(self):
        output = self.render("![a](assets/demo.svg)\n\n![b](assets/demo.svg)\n")
        figures = re.findall(r'<figure class="fig">(.*?)</figure>', output, re.S)
        self.assertEqual(len(figures), 2)
        seen = set()
        for figure in figures:
            root = ET.fromstring(figure)
            ids = {node.attrib["id"] for node in root.iter() if "id" in node.attrib}
            self.assertTrue(seen.isdisjoint(ids))
            seen.update(ids)
            for node in root.iter():
                for name, value in node.attrib.items():
                    if name in ("aria-labelledby", "aria-describedby"):
                        self.assertTrue(set(value.split()) <= ids)
                    if name == "href":
                        self.assertIn(value[1:], ids)
                    for reference in re.findall(r'url\(#([^)]+)\)', value):
                        self.assertIn(reference, ids)
            self.assertNotIn("width", root.attrib)
            self.assertEqual(root.attrib["viewBox"], "0 0 920 520")
            animation = root.find("{http://www.w3.org/2000/svg}animate")
            self.assertEqual(animation.attrib["begin"], f'0s; {animation.attrib["id"]}.end+1s')

    def test_nested_page_resolves_relative_to_page(self):
        self.assertIn('<figure class="fig">', self.render(
            "![a](../assets/demo.svg)", "chapters/example.md"))

    def test_missing_remote_and_outside_images_are_preserved(self):
        (self.docs.parent / "outside.svg").write_text(SVG, encoding="utf-8")
        for path in ("assets/missing.svg", "https://example.com/demo.svg",
                     "//example.com/demo.svg", "../outside.svg"):
            with self.subTest(path=path):
                markdown = f"![a]({path})\n"
                self.assertEqual(self.render(markdown), markdown)

    def test_fenced_and_indented_code_are_preserved(self):
        for fence in ("```", "~~~~", "`````"):
            with self.subTest(fence=fence):
                markdown = f"{fence}markdown\n![a](assets/demo.svg)\n{fence}\n"
                self.assertEqual(self.render(markdown), markdown)
        markdown = "    ![a](assets/demo.svg)\n"
        self.assertEqual(self.render(markdown), markdown)

    def test_shorter_fence_does_not_close_code_block(self):
        markdown = "````markdown\n```\n![a](assets/demo.svg)\n````\n"
        self.assertEqual(self.render(markdown), markdown)

    def test_newline_after_image_is_preserved(self):
        output = self.render("![a](assets/demo.svg)\n*Caption*\n")
        self.assertIn("</figure>\n*Caption*\n", output)

    def test_reference_rewrite_is_simultaneous_and_supports_single_quotes(self):
        source = "<svg><path id='arrow'/><path id='copy-arrow'/><use href='#arrow' style=\"fill:url('#copy-arrow')\"/></svg>"
        root = ET.fromstring(hooks._inline_svg(source, "copy"))
        self.assertEqual([p.attrib["id"] for p in root.findall("path")],
                         ["copy-arrow", "copy-copy-arrow"])
        self.assertEqual(root.find("use").attrib["href"], "#copy-arrow")
        self.assertEqual(root.find("use").attrib["style"], "fill:url('#copy-copy-arrow')")


if __name__ == "__main__":
    unittest.main()
