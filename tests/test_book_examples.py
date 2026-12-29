"""Execute the actual Python teaching snippets, including their expected outcomes."""
from pathlib import Path
import re
import unittest


class BookExamplesTests(unittest.TestCase):
    def test_published_python_examples(self):
        page = Path(__file__).resolve().parents[1] / 'manuscript/worked-examples.md'
        text = page.read_text(encoding='utf-8')
        snippets = re.findall(r'^~~~python\n(.*?)^~~~\s*$', text, re.M | re.S)
        self.assertEqual(len(snippets), 5, 'Every published Python example must run')
        for index, snippet in enumerate(snippets, 1):
            with self.subTest(example=index):
                exec(compile(snippet, str(page) + f':example-{index}', 'exec'), {})
