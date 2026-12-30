# Bygger guidesidorna på limna.se från en gemensam mall.
# Mappar som börjar med "_" publiceras inte av GitHub Pages (Jekyll).
# Kör från repots rot:  python3 _verktyg/guider.py
# Bygger både de svenska sidorna (/<slug>/) och de engelska (/en/<engelsk-slug>/).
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
.hub h2{grid-column:1 / 13;font-size:15px;font-weight:400;color:var(--muted);letter-spacing:.02em;margin:clamp(36px,5vw,72px) 0 12px;scroll-margin-top:24px}
.hub h2:first-child{margin-top:0}
.body .av{font-size:15px;color:var(--muted);margin:0 0 28px}
.tabell{overflow-x:auto;margin-top:24px}
.tabell table{border-collapse:collapse;width:100%;font-size:17px;line-height:1.4;font-variant-numeric:tabular-nums}
.tabell th{text-align:left;font-weight:400;font-size:15px;color:var(--muted);padding:0 16px 10px 0}
.tabell td{border-top:1px solid var(--line);padding:12px 16px 12px 0;vertical-align:top}
.tabell tr:last-child td{border-bottom:1px solid var(--line)}
.tabell + p{margin-top:24px}
.body .calc-ut p{margin:0}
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
.top .r{display:flex;gap:clamp(18px,2.4vw,32px);align-items:center}
"""

IMG = {
    "ax": ("ax.webp", 1999, 700, "Mogna sädesax i motljus"),
    "damm": ("damm.webp", 1400, 933, "En stilla damm bland gräs och träd under mörka moln"),
    "spridare": ("spridare.webp", 1400, 933, "En vattenspridare vattnar ett fält i lågt solljus"),
    "potatisrader": ("potatisrader.webp", 1400, 933, "Rader av unga potatisplantor i mörk jord"),
    "dammluft": ("dammluft.webp", 1400, 933, "En smal damm mellan åkrar, sedd från luften"),
    "dammrund": ("dammrund.webp", 1400, 933, "En grävd damm omgiven av gräs och träd"),
    "dammbrygga": ("dammbrygga.webp", 1400, 933, "En träbrygga ut i en stilla damm"),
    "droppar": ("droppar.webp", 1400, 933, "Vattendroppar på gröna grässtrån"),
    "gard": ("gard.webp", 1400, 933, "En röd lada och två silor bakom ett fält med sojabönor"),
    "majs": ("majs.webp", 1400, 613, "En majskolv i lera mellan torkade stjälkar"),
    "sjo": ("sjo.webp", 900, 1125, "En blank sjö med grön strand, skog och berg bakom"),
    "vete": ("vete.webp", 1200, 798, "En knippe torkat vete mot mörk bakgrund"),
}

# Alla guider i grupper, i den ordning de visas på /guider/.
GRUPPER = [
    ("smart", "Smart lantbruk, appar och AI", [
        ("smart-lantbruk", "Smart lantbruk", "Tekniken som gör nytta på gården, och var du börjar"),
        ("ai-lantbruk", "AI i lantbruket", "Verktyg, exempel och vad som behövs först"),
        ("app-lantbruk", "Appar för lantbrukare", "Växtodling, satellit, väder och AI, med pris"),
        ("precisionsodling", "Precisionsodling", "Från markkartering till styrfil, och stödet du kan söka"),
        ("iot-lantbruk", "IoT i lantbruket", "Uppkopplade sensorer på gården och vad du ska tänka på"),
    ]),
    ("bevattning", "Bevattning", [
        ("smart-bevattning", "Smart bevattning", "Markfuktsensorer, väder och data i lantbruket"),
        ("sensorstyrd-bevattning", "Sensorstyrd bevattning", "Bevattna efter mätvärden från fält och damm, inte efter schema"),
        ("nar-ska-man-bevattna", "När ska man bevattna?", "Bevattningsbehov, givor i millimeter och vad det kostar i dammen"),
        ("markfuktsensor", "Markfuktsensorer", "Vilka typer som finns, var de ska sitta och hur du läser värdena"),
        ("bevattningsmaskin", "Bevattningsmaskin", "Räkna ut rätt kapacitet, pump och energi"),
        ("bevattningsmetoder", "Kanon, ramp eller dropp?", "Så skiljer sig bevattningsmetoderna i vatten, energi och arbete"),
        ("droppbevattning", "Droppbevattning", "Vad det sparar, vad det kostar och vad som brukar gå fel"),
        ("bevattning-potatis", "Bevattning av potatis", "Hur mycket, när i säsongen och varför jämn fukt är viktigast"),
        ("bevattning-gronsaker", "Bevattning av grönsaker", "Givor och känsliga perioder för lök, morot, kål och gurka"),
    ]),
    ("vatten", "Dammen och vattnet", [
        ("bevattningsdamm", "Bevattningsdammen", "Så håller du koll på nivå och vattenkvalitet"),
        ("anlagga-bevattningsdamm", "Anlägga en bevattningsdamm", "Vattenuttag, anmälan, stöd och placering"),
        ("mata-vattenniva", "Mäta vattennivå", "Metoder för damm, brunn och tank"),
        ("matboj", "Mätbojen", "Vad en mätboj gör och vad den mäter"),
        ("vattenkvalitet-bevattningsvatten", "Bevattningsvattnets kvalitet", "E. coli, riktvärden och provtagning"),
        ("algblomning-bevattningsdamm", "Algblomning i dammen", "Tecken, risker för grödan och hur du förebygger"),
        ("torka-lantbruk", "Torka och vattenbrist", "Så förbereder du bevattningen inför en torr sommar"),
    ]),
    ("verktyg", "Räkna, kartor och stöd", [
        ("bevattningskalkylator", "Bevattningskalkylator", "Hur många givor räcker dammen till?"),
        ("mm-till-kubikmeter", "Millimeter till kubikmeter", "Räkna om regn och givor till liter och m³ per hektar"),
        ("kartor-lantbruk", "Kartor för lantbrukare", "Jordart, lerhalt, markfukt och grundvatten, gratis"),
        ("stod-bevattning", "Stöd för bevattning", "Vad du kan få stöd för, hur mycket och i vilken ordning"),
        ("egenkontroll-vattenuttag", "Egenkontroll av vattenuttaget", "Vad du ska mäta och spara när du tar vatten"),
    ]),
]
GUIDER = [g for _, _, gs in GRUPPER for g in gs]
NAMN = {s: (t, d) for s, t, d in GUIDER}

# Fler relaterade guider, utöver dem som står i sidans egen "more".
MER = {
    "sensorstyrd-bevattning": ["smart-bevattning", "precisionsodling", "smart-lantbruk"],
    "markfuktsensor": ["kartor-lantbruk", "smart-bevattning", "bevattning-potatis"],
    "nar-ska-man-bevattna": ["bevattningsmaskin", "mm-till-kubikmeter", "bevattningsmetoder"],
    "anlagga-bevattningsdamm": ["stod-bevattning", "bevattningskalkylator", "mata-vattenniva"],
    "ai-lantbruk": ["iot-lantbruk", "smart-bevattning", "sensorstyrd-bevattning"],
    "algblomning-bevattningsdamm": ["mata-vattenniva", "matboj", "droppbevattning"],
    "vattenkvalitet-bevattningsvatten": ["droppbevattning", "bevattningsdamm", "matboj"],
    "droppbevattning": ["bevattningsmaskin", "stod-bevattning", "smart-bevattning"],
    "bevattning-potatis": ["bevattningsmaskin", "bevattningsmetoder", "bevattning-gronsaker"],
    "torka-lantbruk": ["kartor-lantbruk", "stod-bevattning", "bevattningsmaskin"],
    "egenkontroll-vattenuttag": ["mata-vattenniva", "stod-bevattning", "bevattningskalkylator"],
    "bevattningsmetoder": ["bevattningsmaskin", "bevattning-gronsaker", "stod-bevattning"],
    "bevattningskalkylator": ["mm-till-kubikmeter", "bevattningsmaskin", "mata-vattenniva"],
    "bevattning-gronsaker": ["bevattningsmetoder", "markfuktsensor", "nar-ska-man-bevattna"],
    "iot-lantbruk": ["smart-lantbruk", "app-lantbruk", "mata-vattenniva"],
    # De tre handskrivna sidorna: hela listan.
    "smart-bevattning": ["sensorstyrd-bevattning", "markfuktsensor", "smart-lantbruk", "app-lantbruk", "ai-lantbruk", "nar-ska-man-bevattna"],
    "bevattningsdamm": ["anlagga-bevattningsdamm", "mata-vattenniva", "matboj", "bevattningskalkylator", "stod-bevattning", "algblomning-bevattningsdamm"],
    "matboj": ["bevattningsdamm", "mata-vattenniva", "sensorstyrd-bevattning", "iot-lantbruk", "vattenkvalitet-bevattningsvatten", "egenkontroll-vattenuttag"],
}
HANDSKRIVNA = ("smart-bevattning", "bevattningsdamm", "matboj")
# Räknesidor får även WebApplication i strukturerad data.
VERKTYG = {"bevattningskalkylator", "mm-till-kubikmeter", "bevattningsmaskin"}
# ---------------------------------------------------------------------------
# Engelska: adresser, namn och texter. Länkarna i innehållet skrivs med svenska
# slugar och pekas om här, så att innehållsfilerna kan jämföras rad för rad.
EN = {
    "guider": "guides",
    "sensorstyrd-bevattning": "sensor-based-irrigation", "markfuktsensor": "soil-moisture-sensors",
    "nar-ska-man-bevattna": "when-to-irrigate", "anlagga-bevattningsdamm": "building-an-irrigation-pond",
    "ai-lantbruk": "ai-in-agriculture", "algblomning-bevattningsdamm": "algal-blooms-irrigation-pond",
    "vattenkvalitet-bevattningsvatten": "irrigation-water-quality", "droppbevattning": "drip-irrigation",
    "bevattning-potatis": "irrigating-potatoes", "torka-lantbruk": "drought-on-the-farm",
    "egenkontroll-vattenuttag": "self-monitoring-water-abstraction", "bevattningsmetoder": "irrigation-methods",
    "bevattningskalkylator": "irrigation-calculator", "bevattning-gronsaker": "irrigating-vegetables",
    "iot-lantbruk": "iot-in-agriculture", "app-lantbruk": "farming-apps", "smart-lantbruk": "smart-farming",
    "precisionsodling": "precision-agriculture", "stod-bevattning": "irrigation-grants",
    "bevattningsmaskin": "irrigation-machines", "kartor-lantbruk": "maps-for-farmers",
    "mm-till-kubikmeter": "mm-to-cubic-metres", "mata-vattenniva": "measuring-water-level",
    "smart-bevattning": "smart-irrigation", "bevattningsdamm": "irrigation-pond", "matboj": "monitoring-buoy",
}
JURIDIK_EN = {"integritet": "privacy", "villkor": "terms"}
GRUPPER_EN = {
    "smart": "Smart farming, apps and AI", "bevattning": "Irrigation",
    "vatten": "The pond and the water", "verktyg": "Calculators, maps and grants",
}
NAMN_EN = {
    "smart-lantbruk": ("Smart farming", "The technology that pays off on the farm, and where to start"),
    "ai-lantbruk": ("AI in agriculture", "Tools, examples and what you need first"),
    "app-lantbruk": ("Apps for farmers", "Crop planning, satellite, weather and AI, with prices"),
    "precisionsodling": ("Precision agriculture", "From soil mapping to prescription file, and the payment you can apply for"),
    "iot-lantbruk": ("IoT in agriculture", "Connected sensors on the farm and what to think about"),
    "smart-bevattning": ("Smart irrigation", "Soil moisture sensors, weather and data on the farm"),
    "sensorstyrd-bevattning": ("Sensor-based irrigation", "Irrigate by readings from field and pond, not by schedule"),
    "nar-ska-man-bevattna": ("When should you irrigate?", "Irrigation needs, applications in millimetres and what they cost in the pond"),
    "markfuktsensor": ("Soil moisture sensors", "Which types there are, where they go and how to read them"),
    "bevattningsmaskin": ("Irrigation machines", "Work out the right capacity, pump and energy"),
    "bevattningsmetoder": ("Rain gun, boom or drip?", "How irrigation methods differ in water, energy and labour"),
    "droppbevattning": ("Drip irrigation", "What it saves, what it costs and what tends to go wrong"),
    "bevattning-potatis": ("Irrigating potatoes", "How much, when in the season and why even moisture matters most"),
    "bevattning-gronsaker": ("Irrigating vegetables", "Applications and sensitive periods for onion, carrot, cabbage and cucumber"),
    "bevattningsdamm": ("The irrigation pond", "How to keep track of level and water quality"),
    "anlagga-bevattningsdamm": ("Building an irrigation pond", "Water abstraction, notification, grants and placement"),
    "mata-vattenniva": ("Measuring water level", "Methods for pond, well and tank"),
    "matboj": ("The monitoring buoy", "What a monitoring buoy does and what it measures"),
    "vattenkvalitet-bevattningsvatten": ("Irrigation water quality", "E. coli, guideline values and sampling"),
    "algblomning-bevattningsdamm": ("Algal blooms in the pond", "Signs, risks for the crop and how to prevent them"),
    "torka-lantbruk": ("Drought and water shortage", "How to prepare your irrigation for a dry summer"),
    "bevattningskalkylator": ("Irrigation calculator", "How many applications will the pond give?"),
    "mm-till-kubikmeter": ("Millimetres to cubic metres", "Turn rain and applications into litres and m³ per hectare"),
    "kartor-lantbruk": ("Maps for farmers", "Soil type, clay content, soil moisture and groundwater, free"),
    "stod-bevattning": ("Grants for irrigation", "What you can get a grant for, how much and in what order"),
    "egenkontroll-vattenuttag": ("Self-monitoring of abstraction", "What to measure and keep when you take water"),
}
ALT_EN = {
    "ax": "Ripe ears of grain against the light",
    "damm": "A still pond among grass and trees under dark clouds",
    "spridare": "A sprinkler watering a field in low sunlight",
    "potatisrader": "Rows of young potato plants in dark soil",
    "dammluft": "A narrow pond between fields, seen from the air",
    "dammrund": "A dug pond surrounded by grass and trees",
    "dammbrygga": "A wooden jetty in a still pond",
    "droppar": "Water drops on green blades of grass",
    "gard": "A red barn and two silos behind a field of soybeans",
    "majs": "An ear of maize in mud between dried stalks",
    "sjo": "A still lake with a green shore, forest and mountains behind",
    "vete": "A bunch of dried wheat against a dark background",
}
MAN = ["januari", "februari", "mars", "april", "maj", "juni", "juli", "augusti", "september", "oktober", "november", "december"]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

T = {
    "sv": dict(lang="sv", locale="sv_SE", inl="sv-SE", home="Limna, till startsidan", all="Alla guider", tohome="Till startsidan",
               guides="Guider", more="Läs mer", toc_aria="Innehåll", toc="På den här sidan", faq="Vanliga frågor",
               av="Skriven av Limna-teamet på LTH. Uppdaterad {d}.", os="Alla, i webbläsaren",
               other="English", other_lang="en"),
    "en": dict(lang="en", locale="en_GB", inl="en-GB", home="Limna, to the home page", all="All guides", tohome="Home",
               guides="Guides", more="Read more", toc_aria="Contents", toc="On this page", faq="Common questions",
               av="Written by the Limna team at LTH, Lund University. Updated {d}.", os="Any, in the browser",
               other="Svenska", other_lang="sv"),
}


def path(slug, L):
    """Sökvägen från sajtens rot, med / på slutet."""
    return f"{slug}/" if L == "sv" else f"en/{EN[slug]}/"


def url(slug, L):
    return SITE + path(slug, L)


def namn(s, L):
    return NAMN[s] if L == "sv" else NAMN_EN[s]


def datum(iso, L="sv"):
    a, m, d = iso.split("-")
    return f"{int(d)} {(MAN if L == 'sv' else MONTHS)[int(m) - 1]} {a}"


def titel(t):
    """Google visar ungefär 60 tecken: är titeln längre tas "| Limna" bort (sajtnamnet visas ändå)."""
    return t if len(t) <= 60 else t.removesuffix(" | Limna")


def esc(s):
    return html.escape(s, quote=True)


def en_lankar(s):
    """Pekar om länkar i en engelsk sida: guider till engelska adresser, resten två nivåer upp."""
    s = re.sub(r'href="\.\./([\w-]+)/"', lambda m: f'href="../{EN[m.group(1)]}/"' if m.group(1) in EN else m.group(0) if m.group(1) in EN.values() else f'href="../../{m.group(1)}/"', s)
    s = re.sub(r'(?<![\w./])\.\./img/', "../../img/", s)
    # Integritetspolicyn och villkoren finns på engelska i en/ (även med #ankare).
    s = re.sub(r'href="\.\./(integritet|villkor)\.html', lambda m: f'href="../{JURIDIK_EN[m.group(1)]}.html', s)
    return s


def head(p, ld, L="sv", nav=None):
    slug = p["slug"]
    t = T[L]
    depth = "../" if L == "sv" else "../../"
    nav = nav or (("../guider/", t["all"]) if L == "sv" else ("../guides/", t["all"]))
    other = ("../" + path(slug, "en")) if L == "sv" else ("../../" + path(slug, "sv"))
    return f"""<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{esc(titel(p['title']))}</title>
<meta name="description" content="{esc(p['desc'])}">
<link rel="canonical" href="{url(slug, L)}">
<link rel="alternate" hreflang="sv" href="{url(slug, 'sv')}">
<link rel="alternate" hreflang="en" href="{url(slug, 'en')}">
<link rel="alternate" hreflang="x-default" href="{url(slug, 'sv')}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="theme-color" content="#F2EFE7">
<meta property="og:site_name" content="Limna">
<meta property="og:locale" content="{t['locale']}">
<meta property="og:type" content="{p.get('ogtype', 'article')}">
<meta property="og:url" content="{url(slug, L)}">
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
<style>{CSS if L == "sv" else CSS.replace("url(../", "url(../../")}{EXTRA_CSS}</style>
</head>
<body>
<header class="wrap top">
  <a class="mark" href="../" aria-label="{t['home']}"><i class="ic" aria-hidden="true"></i><i class="wm" aria-hidden="true"></i></a>
  <div class="r"><a class="ul" href="{nav[0]}">{nav[1]}</a><a class="ul" href="{other}" hreflang="{t['other_lang']}" lang="{t['other_lang']}">{t['other']}</a></div>
</header>
"""


ORG = {"@type": "Organization", "@id": SITE + "#organisation", "name": "Limna", "url": SITE,
       "logo": SITE + "img/limna-logo.png", "email": "info@limna.se",
       "sameAs": ["https://www.linkedin.com/company/limnaa", "https://www.youtube.com/@limnase"]}


def crumbs_ld(items):
    return {"@type": "BreadcrumbList", "itemListElement": [
        {"@type": "ListItem", "position": i + 1, "name": n, "item": u} for i, (n, u) in enumerate(items)]}


SKRIPT = """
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
      <a class="ul" href="../smart-lantbruk/">Smart lantbruk</a>
      <a class="ul" href="../ai-lantbruk/">AI i lantbruket</a>
      <a class="ul" href="../app-lantbruk/">Appar</a>
      <a class="ul" href="../smart-bevattning/">Smart bevattning</a>
      <a class="ul" href="../app/">Demo-app</a>
      <a class="ul" href="../dagbok/">Dagboken</a>
      <a class="ul" href="https://www.linkedin.com/company/limnaa" target="_blank" rel="noopener">LinkedIn</a>
      <a class="ul" href="https://www.youtube.com/@limnase" target="_blank" rel="noopener">YouTube</a>
      <a class="ul" href="../integritet.html">Integritetspolicy</a>
      <a class="ul" href="../villkor.html">Användarvillkor</a>
      <a class="ul" href="../en/" hreflang="en" lang="en">English</a>
    </nav>
    <span>© 2026 Limna</span>
  </div>
</footer>
""" + SKRIPT

SLUT_EN = """
  <section class="wrap grid end" aria-labelledby="h-end">
    <h2 id="h-end">Want to test it on your farm?</h2>
    <div class="side">
      <p>We are looking for farmers in Sweden with an irrigation pond who want to test the buoy in the 2027 season, and people who know water, crops and technology.</p>
      <a class="btn" href="../#var-med">Get involved <span class="arrow" aria-hidden="true">→</span></a>
    </div>
  </section>
</main>

<footer>
  <div class="wrap foot">
    <span>A project at LTH, Lund University · <a class="ul" href="mailto:info@limna.se">info@limna.se</a></span>
    <nav aria-label="Footer">
      <a class="ul" href="../">Home</a>
      <a class="ul" href="../guides/">Guides</a>
      <a class="ul" href="../smart-farming/">Smart farming</a>
      <a class="ul" href="../ai-in-agriculture/">AI in agriculture</a>
      <a class="ul" href="../farming-apps/">Apps</a>
      <a class="ul" href="../smart-irrigation/">Smart irrigation</a>
      <a class="ul" href="../../app/">Demo app (Swedish)</a>
      <a class="ul" href="https://www.linkedin.com/company/limnaa" target="_blank" rel="noopener">LinkedIn</a>
      <a class="ul" href="https://www.youtube.com/@limnase" target="_blank" rel="noopener">YouTube</a>
      <a class="ul" href="../privacy.html">Privacy policy</a>
      <a class="ul" href="../terms.html">Terms of use</a>
      <a class="ul" href="../../" hreflang="sv" lang="sv">Svenska</a>
    </nav>
    <span>© 2026 Limna</span>
  </div>
</footer>
""" + SKRIPT


def slut(L):
    return SLUT if L == "sv" else SLUT_EN


def las_mer(slugs, L="sv"):
    li = "".join(f'<li><a href="../{s if L == "sv" else EN[s]}/"><b>{namn(s, L)[0]}</b><span>{namn(s, L)[1]}</span></a></li>' for s in slugs)
    return f"""
  <section class="wrap grid more" aria-labelledby="h-more">
    <h2 id="h-more">{T[L]['more']}</h2>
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


def guide(p, L="sv"):
    t = T[L]
    u = url(p["slug"], L)
    secs = list(p["sections"])
    if p.get("faq"):
        dl = "".join(f"<dt>{q}</dt><dd>{a}</dd>" for q, a in p["faq"])
        secs.append(("fragor", t["faq"], f'<dl class="faq">{dl}</dl>'))
    graph = [
        {"@type": "Article", "headline": p["h1_plain"], "description": p["desc"], "inLanguage": t["inl"],
         "datePublished": p["published"], "dateModified": p["modified"], "mainEntityOfPage": u,
         "image": SITE + "img/" + IMG[p["img"]][0], "about": p.get("about", []),
         "author": {"@id": SITE + "#organisation"}, "publisher": {"@id": SITE + "#organisation"}},
        ORG,
        crumbs_ld([("Limna", SITE if L == "sv" else SITE + "en/"), (t["guides"], url("guider", L)), (p["crumb"], u)]),
    ]
    if p.get("faq"):
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": strip_tags(q), "acceptedAnswer": {"@type": "Answer", "text": strip_tags(a)}}
            for q, a in p["faq"]]})
    if p["slug"] in VERKTYG:
        graph.append({"@type": "WebApplication", "name": p["h1_plain"], "url": u, "inLanguage": t["inl"],
                      "applicationCategory": "UtilitiesApplication", "operatingSystem": t["os"],
                      "isAccessibleForFree": True, "publisher": {"@id": SITE + "#organisation"}})
    ld = {"@context": "https://schema.org", "@graph": graph}
    f, w, h, alt = IMG[p["img"]]
    if L == "en":
        alt = ALT_EN[p["img"]]
    toc = "".join(f'<li><a href="#{i}">{strip_tags(tt)}</a></li>' for i, tt, _ in secs)
    body = "\n      ".join(
        f'<section id="{i}" aria-labelledby="h-{i}"><h2 id="h-{i}">{tt}</h2>\n{c}</section>' for i, tt, c in secs)
    l1, l2 = p["h1"]
    guider = "../guider/" if L == "sv" else "../guides/"
    mitt = f"""
<main>
  <article>
    <header class="wrap hero" id="hero">
      <p class="crumbs"><a href="../">Limna</a> / <a href="{guider}">{t['guides']}</a> / {p['crumb']}</p>
      <h1><span class="ln"><span>{l1}</span></span><span class="ln soft"><span>{l2}</span></span></h1>
      <p class="lead rise">{p['lead']}</p>
    </header>

    <figure class="wrap cover rise"><img src="../img/{f}"{srcset(f, w)} sizes="(min-width: 1440px) 1320px, 92vw" width="{w}" height="{h}" alt="{esc(alt)}" fetchpriority="high"><figcaption>{p['caption']}</figcaption></figure>

    <div class="wrap grid art">
      <nav class="toc" aria-label="{t['toc_aria']}"><h2>{t['toc']}</h2><ol>{toc}</ol></nav>
      <div class="body">
      <p class="av">{t['av'].format(d=datum(p['modified'], L))}</p>
      {body}
      </div>
    </div>
  </article>
"""
    if L == "en":
        mitt = en_lankar(mitt)
    out = head(p, ld, L) + mitt + las_mer(p["more"] + [s for s in MER.get(p["slug"], []) if s not in p["more"]], L) + slut(L)
    d = ROT / path(p["slug"], L)
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(out, newline="\n")


HUB = {
    "sv": dict(title="Guider för lantbrukare: bevattning, teknik och AI | Limna",
               desc="Guider för lantbrukare om smart lantbruk, AI, appar, precisionsodling, bevattning och bevattningsdammar. Med kalkylatorer och källor. Av Limna på LTH.",
               og_title="Guider för lantbrukare",
               og_desc="Smart lantbruk, AI, appar, bevattning och dammar, skrivet för dig som odlar.",
               h1=("Guider om vatten", "och smart lantbruk."),
               lead="Det vi har lärt oss om bevattning, dammar, sensorer, appar och AI, från samtal med lantbrukare, rådgivare och forskare. Skrivet för dig som odlar.",
               aria="Alla guider"),
    "en": dict(title="Guides for farmers: irrigation, technology and AI | Limna",
               desc="Guides for farmers on smart farming, AI, apps, precision agriculture, irrigation and ponds. With calculators and sources. By Limna at LTH, Lund University.",
               og_title="Guides for farmers",
               og_desc="Smart farming, AI, apps, irrigation and ponds, written for growers.",
               h1=("Guides on water", "and smart farming."),
               lead="What we have learned about irrigation, ponds, sensors, apps and AI, from talking to farmers, advisers and researchers. Written for growers, with Swedish conditions and rules as the starting point.",
               aria="All guides"),
}


def hub(L="sv"):
    t, hb = T[L], HUB[L]
    p = {"slug": "guider", "title": hb["title"], "desc": hb["desc"], "og_title": hb["og_title"], "og_desc": hb["og_desc"], "ogtype": "website"}
    ld = {"@context": "https://schema.org", "@graph": [
        {"@type": "CollectionPage", "name": t["guides"], "url": url("guider", L), "description": p["desc"],
         "inLanguage": t["inl"], "publisher": {"@id": SITE + "#organisation"},
         "mainEntity": {"@type": "ItemList", "itemListElement": [
             {"@type": "ListItem", "position": i + 1, "url": url(s, L), "name": namn(s, L)[0]} for i, (s, _, _) in enumerate(GUIDER)]}},
        ORG, crumbs_ld([("Limna", SITE if L == "sv" else SITE + "en/"), (t["guides"], url("guider", L))])]}
    rows = ""
    for gid, gnamn, gs in GRUPPER:
        li = "".join(
            f'<li><a href="../{s if L == "sv" else EN[s]}/"><b>{namn(s, L)[0]}</b><span class="d">{namn(s, L)[1]}</span><span class="arrow" aria-hidden="true">→</span></a></li>'
            for s, _, _ in gs)
        rows += f'<h2 id="{gid}">{gnamn if L == "sv" else GRUPPER_EN[gid]}</h2>\n    <ol>{li}</ol>\n    '
    l1, l2 = hb["h1"]
    out = head(p, ld, L, nav=("../", t["tohome"])) + f"""
<main>
  <header class="wrap hero" id="hero">
    <p class="crumbs"><a href="../">Limna</a> / {t['guides']}</p>
    <h1><span class="ln"><span>{l1}</span></span><span class="ln soft"><span>{l2}</span></span></h1>
    <p class="lead rise">{hb['lead']}</p>
  </header>
  <section class="wrap grid hub" aria-label="{hb['aria']}">
    {rows}
  </section>
{slut(L)}"""
    d = ROT / path("guider", L)
    d.mkdir(parents=True, exist_ok=True)
    (d / "index.html").write_text(out, newline="\n")


def handskriven(slug):
    """Uppdaterar "Läs mer", sidfoten, hreflang och språklänken på de svenska sidor som inte byggs från mallen."""
    f = ROT / slug / "index.html"
    s = f.read_text()
    s, a = re.subn(r'\n  <section class="wrap grid more".*?</section>\n', lambda _: las_mer(MER[slug]), s, count=1, flags=re.S)
    s, b = re.subn(r"\n<footer>.*?</footer>\n", lambda _: re.search(r"\n<footer>.*?</footer>\n", SLUT, re.S).group(0), s, count=1, flags=re.S)
    assert a == b == 1, slug
    en = f'<link rel="alternate" hreflang="en" href="{url(slug, "en")}">'
    if en not in s:
        s = re.sub(r'(<link rel="alternate" hreflang="sv" href="[^"]+">)', lambda m: m.group(1) + "\n" + en, s, count=1)
    s = re.sub(r'(<header class="wrap top">.*?)\n  <a class="ul" href="\.\./guider/">Alla guider</a>\n</header>',
               lambda m: m.group(1) + f'\n  <div class="r"><a class="ul" href="../guider/">Alla guider</a><a class="ul" href="../{path(slug, "en")}" hreflang="en" lang="en">English</a></div>\n</header>',
               s, count=1, flags=re.S)
    if ".top .r{" not in s:
        s = s.replace("</style>", ".top .r{display:flex;gap:clamp(18px,2.4vw,32px);align-items:center}\n</style>", 1)
    f.write_text(s, newline="\n")


from innehall import SIDOR  # noqa: E402
from innehall2 import SIDOR2  # noqa: E402
from innehall3 import SIDOR3  # noqa: E402
from en_innehall import SIDOR as EN1  # noqa: E402
from en_innehall2 import SIDOR2 as EN2  # noqa: E402
from en_innehall3 import SIDOR3 as EN3  # noqa: E402
from en_handskrivna import SIDOR_HAND  # noqa: E402
SIDOR = SIDOR + SIDOR2 + SIDOR3
SIDOR_EN = EN1 + EN2 + EN3 + SIDOR_HAND

assert {s["slug"] for s in SIDOR} | set(HANDSKRIVNA) == set(NAMN), "GRUPPER och innehållet stämmer inte överens"
assert {s["slug"] for s in SIDOR_EN} == set(NAMN) == set(NAMN_EN), "den engelska översättningen saknar eller har för många guider"
for s in SIDOR:
    guide(s)
for s in HANDSKRIVNA:
    handskriven(s)
hub()
for s in SIDOR_EN:
    guide(s, "en")
hub("en")
print("klart:", len(SIDOR), "guider +", len(HANDSKRIVNA), "handskrivna + guider, och", len(SIDOR_EN), "engelska guider + guides")
