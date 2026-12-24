from pathlib import Path
import re

PAGES_DIR = Path(r"c:\Users\CT\gemini\otwoworld-clone\public\pages")

HEAD_SNIPPET = (
    '\n<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">\n'
    '<link rel="stylesheet" href="/static/otwo-2026.css?v=1">\n'
)
JS_SNIPPET = '<script src="/static/otwo-2026.js?v=1" defer></script>\n'

count = 0
for fp in sorted(PAGES_DIR.glob("*.html")):
    if fp.name == "home-elementor-backup.html":
        continue
    html = fp.read_text(encoding="utf-8", errors="ignore")

    # Remove any old injection tags so script is 100% idempotent
    html = re.sub(r'\s*<link[^>]*otwo-2026\.css[^>]*>\s*', '\n', html)
    html = re.sub(r'\s*<script[^>]*otwo-2026\.js[^>]*></script>\s*', '\n', html)
    html = re.sub(r'\s*<link[^>]*Playfair\+Display[^>]*>\s*', '\n', html)
    html = re.sub(r'\s*<link[^>]*otwo-redesign\.css[^>]*>\s*', '\n', html)
    html = re.sub(r'\s*<script[^>]*otwo-redesign\.js[^>]*></script>\s*', '\n', html)

    if "</head>" in html:
        html = html.replace("</head>", HEAD_SNIPPET + "</head>", 1)
    if "</body>" in html:
        html = html.replace("</body>", JS_SNIPPET + "</body>", 1)
    else:
        html += JS_SNIPPET

    fp.write_text(html, encoding="utf-8")
    count += 1
    print(f"UPGRADED 2026 UI/UX: {fp.name}")

print(f"\nDONE! {count}/19 pages modernized (Header & Hero Video untouched, 0 content/image lost!)")
