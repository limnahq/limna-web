"""Skriver sitemap.xml utifrån sidorna som finns, med lastmod från git.

Kör:  python3 _verktyg/sitemap.py   (efter att du har ändrat eller lagt till en sida)

- Tar med varje .html-sida som har <link rel="canonical"> och inte är noindex.
- lastmod = senaste commit som rörde sidan (eller dess data, t.ex. dagbok/inlagg.js).
  Sidor med oincheckade ändringar får dagens datum.
- Bilder på sidan (med alt-text) listas som <image:image>, så att Google hittar
  dem. För dagboken läses bilderna från dagbok/inlagg.js.
- Sidor med en video (VideoObject i sidans JSON-LD, som film/) får <video:video>.
- Sidor som finns på båda språken får <xhtml:link hreflang>, läst ur sidans egna
  hreflang-länkar. En språkversion som inte finns ännu tas inte med.
- Ordning: svenska sidorna först, sedan de engelska (en/). Inom varje språk:
  startsidan, guidesidan, guiderna, sedan resten.
"""
import datetime, html, json, pathlib, posixpath, re, subprocess

ROT = pathlib.Path(__file__).resolve().parent.parent
EXTRA = {"dagbok/index.html": ["dagbok/inlagg.js"], "index.html": ["dagbok/inlagg.js"], "en/index.html": ["dagbok/inlagg.js"]}
SAJT = "https://limna.se/"
FORST = ("", "guider/", "en/", "en/guides/")
SIST = ("dagbok/", "app/", "film/", "spel/", "integritet.html", "villkor.html", "en/film/", "en/privacy.html", "en/terms.html")


def git(*a):
    return subprocess.run(["git", *a], cwd=ROT, capture_output=True, text=True, encoding="utf-8").stdout.strip()


def datum(filer):
    if git("status", "--porcelain", "--", *filer):
        return datetime.date.today().isoformat()
    d = git("log", "-1", "--format=%cs", "--", *filer)
    return d or datetime.date.today().isoformat()


def bilder(rel, s):
    """Absoluta adresser till sidans foton (inte dekorativa bilder med tom alt)."""
    mapp = posixpath.dirname(rel)
    srcs = [src for src, alt in re.findall(r'<img src="([^"]+)"[^>]*?alt="([^"]*)"', s) if alt.strip()]
    if rel == "dagbok/index.html":
        srcs += re.findall(r'src:\s*"([^"]+)"', (ROT / "dagbok/inlagg.js").read_text(encoding="utf-8"))
    ut = []
    for src in srcs:
        if src.startswith("http"):
            continue
        u = "https://limna.se/" + posixpath.normpath(posixpath.join(mapp, src)).lstrip("/")
        if u not in ut:
            ut.append(u)
    return ut


def videor(s):
    """<video:video> för varje VideoObject i sidans JSON-LD."""
    ut = ""
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', s, re.S):
        for v in json.loads(block).get("@graph", []):
            if v.get("@type") != "VideoObject":
                continue
            m, sek = re.fullmatch(r"PT(?:(\d+)M)?(?:(\d+)S)?", v["duration"]).groups()
            falt = [("thumbnail_loc", v["thumbnailUrl"]), ("title", v["name"]), ("description", v["description"]),
                    ("content_loc", v["contentUrl"]), ("duration", int(m or 0) * 60 + int(sek or 0)),
                    ("publication_date", v["uploadDate"])]
            ut += ("    <video:video>\n" + "".join(f"      <video:{n}>{html.escape(str(x), quote=False)}</video:{n}>\n" for n, x in falt)
                   + "    </video:video>\n")
    return ut


sidor, sedda = [], set()
for f in [f for m in ("*.html", "*/index.html", "en/*.html", "en/*/index.html") for f in sorted(ROT.glob(m))]:
    rel = f.relative_to(ROT).as_posix()
    if rel.startswith(("_", ".")):
        continue
    if rel in sedda:  # en/index.html hittas av två mönster
        continue
    sedda.add(rel)
    s = f.read_text(encoding="utf-8")
    m = re.search(r'<link rel="canonical" href="([^"]+)"', s)
    if not m or re.search(r'<meta name="robots" content="[^"]*noindex', s):
        continue
    sidor.append((m.group(1), datum([rel] + EXTRA.get(rel, [])), bilder(rel, s),
                  re.findall(r'<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"', s), videor(s)))


def ordning(x):
    u = x[0].removeprefix(SAJT)
    if u in FORST:
        grupp = (0, FORST.index(u), "")
    elif u in SIST:
        grupp = (2, SIST.index(u), "")
    else:
        grupp = (1, 0, u)
    return (u.startswith("en/"), *grupp)


adresser = {x[0] for x in sidor}


def sprak(lankar):
    """hreflang-raderna, om sidan finns på minst två språk."""
    lankar = [(h, u) for h, u in lankar if u in adresser]
    if len({u for _, u in lankar}) < 2:
        return ""
    return "".join(f'    <xhtml:link rel="alternate" hreflang="{h}" href="{u}"/>\n' for h, u in lankar)


sidor.sort(key=ordning)
rader = "".join(
    f"  <url>\n    <loc>{u}</loc>\n    <lastmod>{d}</lastmod>\n"
    + sprak(ll)
    + "".join(f"    <image:image><image:loc>{b}</image:loc></image:image>\n" for b in bl)
    + vl
    + "  </url>\n" for u, d, bl, ll, vl in sidor)
(ROT / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n'
                                 '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
                                 'xmlns:xhtml="http://www.w3.org/1999/xhtml" '
                                 'xmlns:image="http://www.google.com/schemas/sitemap-image/1.1" '
                                 'xmlns:video="http://www.google.com/schemas/sitemap-video/1.1">\n' + rader + "</urlset>\n",
                                 encoding="utf-8", newline="\n")
print(f"sitemap.xml: {len(sidor)} sidor")
