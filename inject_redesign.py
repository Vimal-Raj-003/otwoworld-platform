from pathlib import Path
import re

PAGES_DIR = Path(r"c:\Users\CT\gemini\otwoworld-clone\public\pages")

FONT_LINK = (
    '\n<link rel="preconnect" href="https://fonts.googleapis.com">\n'
    '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
    '<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">\n'
    '<link rel="stylesheet" href="/static/otwo-redesign.css?v=1">\n'
)

JS_TAG = '<script src="/static/otwo-redesign.js?v=1" defer></script>\n'

count = 0
for fp in sorted(PAGES_DIR.glob("*.html")):
    html = fp.read_text(encoding="utf-8", errors="ignore")

    # Remove any previous injection to stay idempotent
    html = re.sub(r'\s*<link[^>]*otwo-redesign\.css[^>]*>\s*', '\n', html)
    html = re.sub(r'\s*<script[^>]*otwo-redesign\.js[^>]*></script>\s*', '\n', html)
    html = re.sub(r'\s*<link[^>]*Cormorant\+Garamond[^>]*>\s*', '\n', html)

    if "</head>" in html:
        html = html.replace("</head>", FONT_LINK + "</head>", 1)
    if "</body>" in html:
        html = html.replace("</body>", JS_TAG + "</body>", 1)
    else:
        html += JS_TAG

    fp.write_text(html, encoding="utf-8")
    count += 1
    print(f"Updated {fp.name}")

print(f"SUCCESS: Injected new fonts + redesign CSS/JS into {count} pages (0 content/image changes!)")
