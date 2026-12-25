"""Säger till Bing och andra sökmotorer med IndexNow att sidorna har ändrats.

Kör:  python3 _verktyg/indexnow.py          efter att ändringarna ligger på limna.se
      python3 _verktyg/indexnow.py --visa   visar bara vad som skulle skickas

Google använder inte IndexNow. Där räcker sitemap.xml, och "Begär indexering" i Search Console
för enstaka sidor. Nyckeln är publik och ska ligga som <nyckel>.txt i roten.
"""
import json, pathlib, re, sys, urllib.request

ROT = pathlib.Path(__file__).resolve().parent.parent
NYCKEL = next(f.stem for f in ROT.glob("*.txt") if re.fullmatch(r"[0-9a-f]{32}", f.stem))
urls = re.findall(r"<loc>([^<]+)</loc>", (ROT / "sitemap.xml").read_text(encoding="utf-8"))
if "--visa" in sys.argv:
    print("\n".join(urls))
    raise SystemExit
req = urllib.request.Request(
    "https://api.indexnow.org/indexnow",
    json.dumps({"host": "limna.se", "key": NYCKEL, "urlList": urls}).encode(),
    {"Content-Type": "application/json; charset=utf-8"})
with urllib.request.urlopen(req, timeout=30) as r:
    print(r.status, len(urls), "adresser skickade")
