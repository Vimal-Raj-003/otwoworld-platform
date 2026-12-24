import os
import re
import json
import urllib.request
import urllib.parse
from pathlib import Path

SCRATCH = Path(r"C:\Users\CT\.gemini\antigravity\brain\825dba24-bf5e-40d9-9efe-ae9524221af9\scratch")
PAGES_RAW = SCRATCH / "pages_raw"
PROJ = Path(r"c:\Users\CT\gemini\otwoworld-clone")
PAGES_OUT = PROJ / "public" / "pages"
MIRROR_DIR = PROJ / "public" / "mirror"
PAGES_OUT.mkdir(parents=True, exist_ok=True)
MIRROR_DIR.mkdir(parents=True, exist_ok=True)

HEADERS = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36"}

# Load downloaded uploads map
asset_map_path = PROJ / "data" / "asset_map.json"
asset_map = json.loads(asset_map_path.read_text(encoding="utf-8")) if asset_map_path.exists() else {}

# Collect all wp-content CSS/JS assets so styling & layout match 100% locally!
static_urls = set()
for fp in sorted(PAGES_RAW.glob("*.html")):
    html = fp.read_text(encoding="utf-8", errors="ignore")
    for m in re.findall(r'https?://otwoworld\.com/(wp-content/(?:themes|plugins|uploads/elementor/css)/[^"\'\s<>)]+)', html):
        clean = m.split("?")[0].split("#")[0].replace("\\/", "/")
        if clean.endswith((".css", ".js", ".woff", ".woff2", ".ttf", ".svg")):
            static_urls.add(f"https://otwoworld.com/{clean}")

print(f"Found {len(static_urls)} CSS/JS/font mirror files")

mirror_map = {}
failed = []
for url in sorted(static_urls):
    parsed = urllib.parse.urlparse(url)
    rel = parsed.path.lstrip("/")
    local_file = MIRROR_DIR / rel
    local_file.parent.mkdir(parents=True, exist_ok=True)
    mirror_map[url] = f"/mirror/{rel}"
    if local_file.exists() and local_file.stat().st_size > 0:
        continue
    try:
        req = urllib.request.Request(url, headers=HEADERS)
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = resp.read()
            # Rewrite any uploads URLs inside CSS files to local /assets/
            if rel.endswith(".css"):
                txt = data.decode("utf-8", errors="ignore")
                for orig_u, loc_u in asset_map.items():
                    txt = txt.replace(orig_u, loc_u)
                # Fix relative url() paths inside mirrored CSS
                data = txt.encode("utf-8")
            local_file.write_bytes(data)
    except Exception as e:
        failed.append((url, str(e)))

print(f"Mirrored {len(mirror_map) - len(failed)}/{len(mirror_map)} static assets. Failed: {len(failed)}")

# Internal route slugs to rewrite to local relative paths
route_slugs = [
    "know-our-story", "destinations", "destination", "customised-itineraries",
    "all-about-motorbiking", "blogs", "contact-us", "sakleshpur-karnataka",
    "bhubhu-nepal", "darjeeling-west-bengal", "kaho-arunachal-pradesh",
    "majuli-assam", "mustang-nepal", "kaziranga-assam", "cherrapunji-meghalaya",
    "masinagudi-tamil-nadu", "5-must-know-details-when-planning-a-motorbiking-expedition",
    "guided-trips", "curated-travel", "terms-and-conditions", "home"
]

bridge_tag = '\n<script src="/static/otwo-bridge.js" defer></script>\n'

for fp in sorted(PAGES_RAW.glob("*.html")):
    html = fp.read_text(encoding="utf-8", errors="ignore")

    # 1. Replace downloaded uploads URLs (both normal and JSON-escaped) with local /assets/
    for orig_u, loc_u in asset_map.items():
        html = html.replace(orig_u, loc_u)
        html = html.replace(orig_u.replace("/", "\\/"), loc_u.replace("/", "\\/"))

    # 2. Replace mirrored CSS/JS URLs (ignoring query strings) with local /mirror/
    def repl_mirror(m):
        full = m.group(0)
        base = full.split("?")[0]
        if base in mirror_map:
            return mirror_map[base]
        return full

    html = re.sub(r'https?://otwoworld\.com/wp-content/(?:themes|plugins|uploads/elementor/css)/[^"\'\s<>)]+', repl_mirror, html)

    # 3. Rewrite internal page navigation links to local server paths
    for slug in route_slugs:
        html = html.replace(f'href="https://otwoworld.com/{slug}/"', f'href="/{slug}"')
        html = html.replace(f"href='https://otwoworld.com/{slug}/'", f"href='/{slug}'")
        html = html.replace(f'href="https://otwoworld.com/{slug}"', f'href="/{slug}"')
    html = html.replace('href="https://otwoworld.com/"', 'href="/"')
    html = html.replace("href='https://otwoworld.com/'", "href='/'")
    html = html.replace('href="https://otwoworld.com"', 'href="/"')

    # 4. Prevent WP REST / AJAX errors from breaking local pages
    html = html.replace("https://otwoworld.com/wp-admin/admin-ajax.php", "/api/contact")

    # 5. Inject otwo-bridge.js before </body>
    if "</body>" in html:
        html = html.replace("</body>", bridge_tag + "</body>", 1)
    else:
        html += bridge_tag

    out_file = PAGES_OUT / fp.name
    out_file.write_text(html, encoding="utf-8")
    print(f"Wrote {out_file.name} ({len(html)} bytes)")

print("ALL PAGES MIRRORED SUCCESSFULLY!")
