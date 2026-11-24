#!/usr/bin/env python3
# Utility script to convert Markdown resume files to styled PDF documents using WeasyPrint
# Usage: python3 scripts/derive/md-to-pdf.py <input.md> <output.pdf>

import sys
import os
import re
import markdown
from weasyprint import HTML

CSS_STYLES = """
@page {
  size: A4;
  margin: 16mm 18mm 16mm 18mm;
  @bottom-right {
    content: counter(page) " / " counter(pages);
    font-size: 8pt;
    color: #64748b;
  }
}
body {
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  font-size: 9.5pt;
  line-height: 1.42;
  color: #1e293b;
}
h1 {
  font-size: 19pt;
  font-weight: 700;
  margin: 0 0 3pt 0;
  color: #0f172a;
}
h2 {
  font-size: 11pt;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.5pt;
  border-bottom: 1pt solid #cbd5e1;
  padding-bottom: 2pt;
  margin: 11pt 0 5pt 0;
  color: #0f172a;
}
h3 {
  font-size: 10pt;
  font-weight: 600;
  margin: 6pt 0 2pt 0;
  color: #1e293b;
}
p {
  margin: 0 0 4pt 0;
}
ul {
  margin: 2pt 0 5pt 0;
  padding-left: 14pt;
}
li {
  margin-bottom: 2pt;
}
hr {
  border: none;
  border-top: 1pt solid #e2e8f0;
  margin: 6pt 0;
}
strong {
  font-weight: 600;
  color: #0f172a;
}
a {
  color: #2563eb;
  text-decoration: none;
}
"""

def convert_md_to_pdf(input_path: str, output_path: str):
    if not os.path.exists(input_path):
        print(f"Error: Input file '{input_path}' not found.", file=sys.stderr)
        sys.exit(1)

    with open(input_path, "r", encoding="utf-8") as f:
        md_content = f.read()

    # Ensure empty lines before bullet lists so Markdown parser converts them to proper lists
    normalized_md = re.sub(r"([^\n])\n([ \t]*[-*+]\s+)", r"\1\n\n\2", md_content)

    # Convert Markdown to HTML with tables, definitions, and code extensions
    body_html = markdown.markdown(normalized_md, extensions=["extra"])

    full_html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
{CSS_STYLES}
</style>
</head>
<body>
{body_html}
</body>
</html>"""

    # Ensure parent output directory exists
    os.makedirs(os.path.dirname(os.path.abspath(output_path)), exist_ok=True)

    # Render PDF using WeasyPrint
    HTML(string=full_html).write_pdf(output_path)
    print(f"Successfully generated PDF: {output_path} ({os.path.getsize(output_path)} bytes)")

if __name__ == "__main__":
    if len(sys.argv) < 3:
        print("Usage: python3 scripts/derive/md-to-pdf.py <input.md> <output.pdf>", file=sys.stderr)
        sys.exit(1)

    convert_md_to_pdf(sys.argv[1], sys.argv[2])
