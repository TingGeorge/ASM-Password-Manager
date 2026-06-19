#!/usr/bin/env python3
"""
Inline CSS, JS, and Mermaid into a guide HTML shell.

Usage:
  python build-self-contained-guide.py \
    --html guide.shell.html \
    --css guide.css \
    --js guide.js \
    --mermaid mermaid.min.js \
    --output guide.html

The HTML file may use placeholders (replaced if present):
  <!-- INLINE_CSS -->
  <!-- INLINE_MERMAID -->
  <!-- INLINE_JS -->

If placeholders are absent, assets are injected before </head>, before the last
<script>, and as the first <script> in <body> respectively.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

EXTERNAL_REF_PATTERN = re.compile(
    r'(?:href|src)\s*=\s*["\'](?:https?:)?[^"\']*\.(?:css|js)["\']',
    re.IGNORECASE,
)


def read_text(path: Path) -> str:
    if not path.is_file():
        print(f"error: file not found: {path}", file=sys.stderr)
        sys.exit(1)
    return path.read_text(encoding="utf-8")


def inject(html: str, marker: str, content: str, wrapper: str) -> str:
    tag = f"<!-- {marker} -->"
    if tag in html:
        return html.replace(tag, wrapper.format(content=content), 1)

    if marker == "INLINE_CSS":
        return html.replace("</head>", f"<style>\n{content}\n</style>\n</head>", 1)

    if marker == "INLINE_MERMAID":
        scripts = list(re.finditer(r"<script\b", html, re.IGNORECASE))
        if scripts:
            pos = scripts[-1].start()
            block = f'<script>\n{content}\n</script>\n'
            return html[:pos] + block + html[pos:]
        return html.replace("</body>", f"<script>\n{content}\n</script>\n</body>", 1)

    if marker == "INLINE_JS":
        return html.replace("</body>", f"<script>\n{content}\n</script>\n</body>", 1)

    return html


def validate_no_external_refs(html: str) -> list[str]:
    return EXTERNAL_REF_PATTERN.findall(html)


def main() -> None:
    parser = argparse.ArgumentParser(description="Build self-contained guide.html")
    parser.add_argument("--html", required=True, help="Source HTML shell or draft")
    parser.add_argument("--css", required=True, help="CSS file to inline")
    parser.add_argument("--js", required=True, help="Guide JS file to inline")
    parser.add_argument("--mermaid", required=True, help="Mermaid min bundle to inline")
    parser.add_argument(
        "--output",
        help="Output path (default: overwrite --html path)",
    )
    parser.add_argument(
        "--skip-validate",
        action="store_true",
        help="Do not fail on external href/src references",
    )
    args = parser.parse_args()

    html_path = Path(args.html)
    out_path = Path(args.output) if args.output else html_path

    html = read_text(html_path)
    css = read_text(Path(args.css))
    js = read_text(Path(args.js))
    mermaid = read_text(Path(args.mermaid))

    html = inject(html, "INLINE_CSS", css, "<style>\n{content}\n</style>")
    html = inject(html, "INLINE_MERMAID", mermaid, "<script>\n{content}\n</script>")
    html = inject(html, "INLINE_JS", js, "<script>\n{content}\n</script>")

    refs = validate_no_external_refs(html)
    if refs and not args.skip_validate:
        print("error: external asset references remain:", file=sys.stderr)
        for ref in refs:
            print(f"  {ref}", file=sys.stderr)
        sys.exit(1)

    out_path.write_text(html, encoding="utf-8")
    print(f"wrote {out_path} ({len(html):,} bytes)")
    if refs:
        print(f"warning: {len(refs)} external ref(s) found (--skip-validate)")


if __name__ == "__main__":
    main()
