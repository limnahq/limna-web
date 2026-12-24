# Bygger guidesidorna på limna.se från en gemensam mall.
# Mappar som börjar med "_" publiceras inte av GitHub Pages (Jekyll).
# Kör från repots rot:  python3 _verktyg/guider.py
# CSS:en hämtas från smart-bevattning/index.html så att alla guider ser likadana ut.
import json, re, html, pathlib

ROT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://limna.se/"
CSS = re.search(r"<style>(.*?)</style>", (ROT / "smart-bevattning/index.html").read_text(), re.S).group(1)
EXTRA_CSS = """
.body dl.faq dt{font-size:clamp(20px,1.7vw,24px);line-height:1.25;letter-spacing:-.01em}
.body .src{font-size:15px;color:var(--muted);margin-top:22px;max-width:34em}
.hub{padding-bottom:clamp(64px,9vw,128px)}
.hub ol{grid-column:1 / 13}
.hub a{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr) auto;gap:8px clamp(12px,2vw,28px);align-items:baseline;padding:22px 0 24px;border-top:1px solid var(--line);text-decoration:none}
.hub li:last-child a{border-bottom:1px solid var(--line)}
.hub b{font-weight:400;font-size:clamp(26px,2.6vw,40px);letter-spacing:-.025em;line-height:1.1}
.hub span.d{color:var(--ink-2)}
.hub .arrow{font-size:20px}
.hub a:hover .arrow{transform:translateX(6px)}
.hub a:hover b{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:.18em}
.calc{display:grid;gap:0;max-width:34em;margin-top:8px}
.calc label{display:grid;grid-template-columns:1fr 9em 2.4em;gap:12px;align-items:baseline;padding:14px 0;border-bottom:1px solid var(--line)}
.calc input,.calc select{font:inherit;color:var(--ink);background:transparent;border:0;border-bottom:1px solid var(--ink);padding:4px 0;width:100%;text-align:right;border-radius:0}
.calc select{text-align:left}
.calc input:focus,.calc select:focus{outline:2px solid var(--gold);outline-offset:2px}
.calc em{font-style:normal;color:var(--muted)}
.calc-ut{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px 24px;margin-top:36px;max-width:34em}
.calc-ut p{margin:0;display:grid}
.calc-ut b{font-weight:400;font-size:clamp(34px,4vw,56px);letter-spacing:-.03em;line-height:1}
.calc-ut span{color:var(--muted);font-size:15px;margin-top:6px}
@media (max-width:560px){.calc label{grid-template-columns:1fr 7em 2em}}
@media (max-width:560px){h1{font-size:clamp(34px,11vw,52px)}}
@media (max-width:900px){.hub a{grid-template-columns:1fr auto}.hub span.d{grid-column:1 / 2}}
"""

IMG = {
    "ax": ("ax.webp", 1999, 700, "Mogna sädesax i motljus"),
    "droppar": ("droppar.webp", 1400, 933, "Vattendroppar på gröna grässtrån"),
    "gard": ("gard.webp", 1400, 933, "En röd lada och två silor bakom ett fält med sojabönor"),
    "majs": ("majs.webp", 1400, 613, "En majskolv i lera mellan torkade stjälkar"),
    "sjo": ("sjo.webp", 900, 1125, "En blank sjö med grön strand, skog och berg bakom"),
    "vete": ("vete.webp", 1200, 798, "En knippe torkat vete mot mörk bakgrund"),
}

# Alla guider, i den ordning de visas på /guider/.
GUIDER = [
    ("sensorstyrd-bevattning", "Sensorstyrd bevattning", "Bevattna efter mätvärden från fält och damm, inte efter schema"),
    ("smart-bevattning", "Smart bevattning", "Markfuktsensorer, väder och data i lantbruket"),
    ("markfuktsensor", "Markfuktsensorer", "Vilka typer som finns, var de ska sitta och hur du läser värdena"),
    ("nar-ska-man-bevattna", "När ska man bevattna?", "Bevattningsbehov, givor i millimeter och vad det kostar i dammen"),
    ("bevattningsdamm", "Bevattningsdammen", "Så håller du koll på nivå och vattenkvalitet"),
    ("anlagga-bevattningsdamm", "Anlägga en bevattningsdamm", "Vattenuttag, anmälan, stöd och placering"),
    ("matboj", "Mätbojen", "Vad en mätboj gör och vad den mäter"),
    ("bevattningskalkylator", "Bevattningskalkylator", "Hur många givor räcker dammen till?"),
    ("bevattningsmetoder", "Kanon, ramp eller dropp?", "Så skiljer sig bevattningsmetoderna i vatten, energi och arbete"),
    ("droppbevattning", "Droppbevattning", "Vad det sparar, vad det kostar och vad som brukar gå fel"),
    ("bevattning-potatis", "Bevattning av potatis", "Hur mycket, när i säsongen och varför jämn fukt är viktigast"),
    ("bevattning-gronsaker", "Bevattning av grönsaker", "Givor och känsliga perioder för lök, morot, kål och gurka"),
    ("algblomning-bevattningsdamm", "Algblomning i dammen", "Tecken, risker för grödan och hur du förebygger"),
    ("vattenkvalitet-bevattningsvatten", "Bevattningsvattnets kvalitet", "E. coli, riktvärden och provtagning"),
    ("torka-lantbruk", "Torka och vattenbrist", "Så förbereder du bevattningen inför en torr sommar"),
    ("egenkontroll-vattenuttag", "Egenkontroll av vattenuttaget", "Vad du ska mäta och spara när du tar vatten"),
    ("iot-lantbruk", "IoT i lantbruket", "Uppkopplade sensorer på gården och vad du ska tänka på"),
    ("ai-lantbruk", "AI i lantbruket", "Vad AI faktiskt kan göra på gården, och vad som behövs först"),
]
NAMN = {s: (t, d) for s, t, d in GUIDER}


def esc(s):
    return html.escape(s, quote=True)


def head(p, ld, depth="../", nav=("../guider/", "Alla guider")):
    url = SITE + p["slug"] + "/"
    return f"""<!doctype html>
<html lang="sv">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(p['title'])}</title>
<meta name="description" content="{esc(p['desc'])}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="sv" href="{url}">
<link rel="alternate" hreflang="x-default" href="{url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#F2EFE7">
<meta property="og:site_name" content="Limna">
<meta property="og:locale" content="sv_SE">
<meta property="og:type" content="{p.get('ogtype', 'article')}">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{esc(p['og_title'])}">
<meta property="og:description" content="{esc(p['og_desc'])}">
<meta property="og:image" content="https://limna.se/img/delning.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{depth}img/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="{depth}img/apple-touch-icon.png">
<link rel="preload" href="{depth}fonts/albert-latin.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False, indent=1)}
</script>
<style>{CSS}{EXTRA_CSS}</style>
</head>
<body>
<header class="wrap top">
  <a class="mark" href="../" aria-label="Limna, till startsidan"><i class="ic" aria-hidden="true"></i><i class="wm" aria-hidden="true"></i></a>
  <a class="ul" href="{nav[0]}">{nav[1]}</a>
</header>
"""


ORG = {"@type": "Organization", "@id": SITE + "#organisation", "name": "Limna", "url": SITE,
       "logo": SITE + "img/limna-logo.png", "email": "info@limna.se",
       "sameAs": ["https://www.linkedin.com/company/limnaa"]}


def crumbs_ld(items):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


SLUT = """
  <section class="wrap grid end" aria-labelledby="h-end">
    <h2 id="h-end">Vill du testa på din gård?</h2>
    <div class="side">
      <p>Vi söker lantbrukare med en bevattningsdamm som vill testa bojen säsongen 2027, och folk som kan vatten, odling och teknik.</p>
      <a class="btn" href="../#var-med">Var med <span class="arrow" aria-hidden="true">→</span></a>
    </div>
  </section>
</main>

<footer>
  <div class="wrap foot">
    <span>Ett projekt på LTH · <a class="ul" href="mailto:info@limna.se">info@limna.se</a></span>
    <nav aria-label="Sidfot">
      <a class="ul" href="../">Startsidan</a>
      <a class="ul" href="../guider/">Guider</a>
      <a class="ul" href="../app/">Demo-app</a>
      <a class="ul" href="../dagbok/">Dagboken</a>
      <a class="ul" href="https://www.linkedin.com/company/limnaa" target="_blank" rel="noopener">LinkedIn</a>
      <a class="ul" href="../integritet.html">Integritetspolicy</a>
      <a class="ul" href="../villkor.html">Användarvillkor</a>
    </nav>
    <span>© 2026 Limna</span>
  </div>
</footer>

<script>
(() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  requestAnimationFrame(() => document.getElementById("hero").classList.add("go"));
  const els = document.querySelectorAll(".rise");
  if (reduce || !("IntersectionObserver" in window)) { els.forEach(e => e.classList.add("go")); return; }
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("go"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  els.forEach(e => io.observe(e));
})();
</script>
</body>
</html>
"""


def las_mer(slugs):
    li = "".join(f'<li><a href="../{s}/"><b>{NAMN[s][0]}</b><span>{NAMN[s][1]}</span></a></li>' for s in slugs)
    return f"""
  <section class="wrap grid more" aria-labelledby="h-more">
    <h2 id="h-more">Läs mer</h2>
    <ul>{li}</ul>
  </section>
"""


def srcset(f, w):
    """srcset med de mindre varianter som _verktyg/bilder.py har skapat."""
    img = ROT / "img"
    delar = [f"../img/{f[:-5]}-{b}.webp {b}w" for b in (480, 800, 1200) if (img / f"{f[:-5]}-{b}.webp").exists()]
    return f' srcset="{", ".join(delar + [f"../img/{f} {w}w"])}"' if delar else ""


def strip_tags(s):
    return re.sub(r"\s+", " ", re.sub(r"<[^>]+>", "", s)).strip()


def guide(p):
    url = SITE + p["slug"] + "/"
    secs = list(p["sections"])
    if p.get("faq"):
        dl = "".join(f"<dt>{q}</dt><dd>{a}</dd>" for q, a in p["faq"])
        secs.append(("fragor", "Vanliga frågor", f'<dl class="faq">{dl}</dl>'))
    graph = [
        {"@type": "Article", "headline": p["h1_plain"], "description": p["desc"], "inLanguage": "sv-SE",
         "datePublished": p["published"], "dateModified": p["modified"], "mainEntityOfPage": url,
         "image": SITE + "img/" + IMG[p["img"]][0], "about": p.get("about", []),
         "author": {"@id": SITE + "#organisation"}, "publisher": {"@id": SITE + "#organisation"}},
        ORG,
        crumbs_ld([("Limna", SITE), ("Guider", SITE + "guider/"), (p["crumb"], url)]),
    ]
    if p.get("faq"):
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": strip_tags(q), "acceptedAnswer": {"@type": "Answer", "text": strip_tags(a)}}
            for q, a in p["faq"]]})
    ld = {"@context": "https://schema.org", "@graph": graph}
    f, w, h, alt = IMG[p["img"]]
    toc = "".join(f'<li><a href="#{i}">{strip_tags(t)}</a></li>' for i, t, _ in secs)
    body = "\n      ".join(
        f'<section id="{i}" aria-labelledby="h-{i}"><h2 id="h-{i}">{t}</h2>\n{c}</section>' for i, t, c in secs)
    l1, l2 = p["h1"]
    out = head(p, ld) + f"""
<main>
  <article>
    <header class="wrap hero" id="hero">
      <p class="crumbs"><a href="../">Limna</a> / <a href="../guider/">Guider</a> / {p['crumb']}</p>
      <h1><span class="ln"><span>{l1}</span></span><span class="ln soft"><span>{l2}</span></span></h1>
      <p class="lead rise">{p['lead']}</p>
    </header>

    <figure class="wrap cover rise"><img src="../img/{f}"{srcset(f, w)} sizes="(min-width: 1440px) 1320px, 92vw" width="{w}" height="{h}" alt="{esc(alt)}" fetchpriority="high"><figcaption>{p['caption']}</figcaption></figure>

    <div class="wrap grid art">
      <nav class="toc" aria-label="Innehåll"><h2>På den här sidan</h2><ol>{toc}</ol></nav>
      <div class="body">
      {body}
      </div>
    </div>
  </article>
{las_mer(p['more'])}{SLUT}"""
    d = ROT / p["slug"]
    d.mkdir(exist_ok=True)
    (d / "index.html").write_text(out)


def hub():
    p = {"slug": "guider", "title": "Guider om bevattning, bevattningsdammar och sensorer | Limna",
         "desc": "Guider för lantbrukare om sensorstyrd bevattning, markfuktsensorer, bevattningsdammar, bevattningsbehov och AI i lantbruket. Från Limna, ett projekt på LTH.",
         "og_title": "Guider om bevattning och bevattningsdammar",
         "og_desc": "Sensorstyrd bevattning, markfuktsensorer, bevattningsdammar och AI i lantbruket, skrivet för dig som odlar.",
         "ogtype": "website"}
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "name": "Guider", "url": SITE + "guider/", "description": p["desc"],
         "inLanguage": "sv-SE", "publisher": {"@id": SITE + "#organisation"},
         "mainEntity": {"@type": "ItemList", "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "url": SITE + s + "/", "name": t} for i, (s, t, _) in enumerate(GUIDER)]}},
        ORG, crumbs_ld([("Limna", SITE), ("Guider", SITE + "guider/")])]}
    rows = "".join(
        f'<li><a href="../{s}/"><b>{t}</b><span class="d">{d}</span><span class="arrow" aria-hidden="true">→</span></a></li>'
        for s, t, d in GUIDER)
    out = head(p, ld, nav=("../", "Till startsidan")) + f"""
<main>
  <header class="wrap hero" id="hero">
    <p class="crumbs"><a href="../">Limna</a> / Guider</p>
    <h1><span class="ln"><span>Guider om vatten</span></span><span class="ln soft"><span>och bevattning.</span></span></h1>
    <p class="lead rise">Det vi har lärt oss om bevattningsdammar, sensorer och bevattning, från samtal med lantbrukare, rådgivare och forskare. Skrivet för dig som odlar.</p>
  </header>
  <section class="wrap grid hub" aria-label="Alla guider">
    <ol>{rows}</ol>
  </section>
{SLUT}"""
    (ROT / "guider").mkdir(exist_ok=True)
    (ROT / "guider/index.html").write_text(out)


from innehall import SIDOR  # noqa: E402
from innehall2 import SIDOR2  # noqa: E402
SIDOR = SIDOR + SIDOR2

for s in SIDOR:
    guide(s)
hub()
print("klart:", ", ".join(s["slug"] for s in SIDOR), "+ guider")
