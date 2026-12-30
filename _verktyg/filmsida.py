"""Bygger filmens egen sida på svenska (film/) och engelska (en/film/).

Kör:  python3 _verktyg/filmsida.py    och sedan  python3 _verktyg/sitemap.py

Google visar bara en video i sina videosökningar om den har en egen sida där den är
huvudinnehållet, så filmen ligger överst och laddas utan klick.
- Det som sägs i filmen läses ur undertexterna i film/*.vtt.
- Texten om AI och källorna läses ur filmrutan på startsidan (index.html och en/index.html),
  så att den bara behöver ändras där. Bygg startsidorna först om du har ändrat den.
- Byter du filmfil: ändra UPPLADDAD och LANGD, och gör en ny bild till img/filmen-limna.jpg.
"""
import html, json, pathlib, re

ROT = pathlib.Path(__file__).resolve().parent.parent
SAJT = "https://limna.se/"
BILD = "img/filmen-limna.jpg"  # filmens slutbild, 1600x900
UPPLADDAD = "2026-12-25T17:23:25+01:00"
LANGD, LANGD_TEXT = "PT1M3S", "1:03"

SV = dict(
    lang="sv", locale="sv_SE", inlang="sv-SE", adress="film/", upp="../", hem="", rot="../",
    fil="film/introfilm-svenska", startsida="index.html", sprak="Svenska",
    titel="Filmen om Limna: rätt vatten, på rätt fält, i rätt tid",
    namn="Filmen om Limna",
    besk="En film på en minut om torka och bevattning: från 1920-talets åkrar, via den torra sommaren 2018 i Skåne, till en damm där vattnet räcker hela säsongen.",
    bildalt="En vit lilja mot mörk bakgrund och Limnas logotyp",
    hemlabel="Limna, till startsidan", bytlank='<a class="ul" href="../en/film/" hreflang="en" lang="en">English</a>',
    guider='<a class="ul" href="../guider/">Guider</a>',
    lead="En minut om torka, bevattning och hur vattnet i dammen kan räcka hela sommaren.",
    fakta="Med ljud och svenska undertexter",
    h_ser="Det här ser du",
    ser="""<p>Filmen börjar på åkrarna för hundra år sedan och går till dagens stora maskiner. Sedan kommer den torra sommaren 2018, när Skåne blev brunt på satellitbilderna.</p>
<p>Därefter följer du en påhittad gård med en <a class="ul" href="../bevattningsdamm/">bevattningsdamm</a> genom en säsong. Ett fält får vatten, betorna kan vänta, och när det väntas regn får dammen vila. När sommaren är slut finns det vatten kvar.</p>""",
    h_limna="Vad Limna är på riktigt",
    limna="""<p>Limna är ett projekt på LTH. Vi bygger ett beslutsstöd för bevattning som väger ihop vattnet i dammen, markfukten, vädret och grödorna till en plan för veckan. Det är under utveckling, men du kan redan <a class="ul" href="../app/">testa demo-appen</a> med en påhittad gård.</p>
<p>Vill du läsa mer om hur det fungerar kan du börja med guiden om <a class="ul" href="../smart-bevattning/">smart bevattning</a>.</p>""",
    h_sagt="Det som sägs i filmen", h_om="Så är filmen gjord",
    slut="Vill du testa på din gård?",
    sluttext="Vi söker lantbrukare med en bevattningsdamm som vill testa säsongen 2027, och folk som kan vatten, odling och teknik.",
    knapp="Var med",
    fot="Ett projekt på LTH", fotlabel="Sidfot",
    lankar=[("../", "Startsidan"), ("../guider/", "Guider"), ("../app/", "Demo-app"), ("../spel/", "Spelet"), ("../dagbok/", "Dagboken"),
            ("https://www.linkedin.com/company/limnaa", "LinkedIn"), ("https://www.youtube.com/@limnase", "YouTube"), ("../integritet.html", "Integritetspolicy"), ("../villkor.html", "Användarvillkor")],
)
EN = dict(
    lang="en", locale="en_GB", inlang="en-GB", adress="en/film/", upp="../", hem="en/", rot="../../",
    fil="film/introfilm-engelska", startsida="en/index.html", sprak="English",
    titel="The Limna film: the right water, on the right field",
    namn="The film about Limna",
    besk="A one-minute film about drought and irrigation: from the fields of the 1920s, through the dry summer of 2018 in Sweden, to a pond that lasts all season.",
    bildalt="A white lily against a dark background and the Limna logo",
    hemlabel="Limna, to the home page", bytlank='<a class="ul" href="../../film/" hreflang="sv" lang="sv">Svenska</a>',
    guider='<a class="ul" href="../guides/">Guides</a>',
    lead="One minute about drought, irrigation and how the water in the pond can last all summer.",
    fakta="With sound and English subtitles",
    h_ser="What you will see",
    ser="""<p>The film starts in the fields a hundred years ago and moves on to the big machines of today. Then comes the dry summer of 2018, when Skåne in southern Sweden turned brown in the satellite images.</p>
<p>After that you follow a made-up farm with an <a class="ul" href="../irrigation-pond/">irrigation pond</a> through one season. One field gets water, the beets can wait, and when rain is expected the pond gets a rest. When the summer is over there is water left.</p>""",
    h_limna="What Limna is in real life",
    limna="""<p>Limna is a project at LTH, Lund University. We are building decision support for irrigation that weighs together the water in the pond, soil moisture, the weather and the crops into a plan for the week. It is still in development, but you can already <a class="ul" href="../../app/">try the demo app</a> (in Swedish) with a made-up farm.</p>
<p>To read more about how it works, start with the guide to <a class="ul" href="../smart-irrigation/">smart irrigation</a>.</p>""",
    h_sagt="What is said in the film", h_om="How the film was made",
    slut="Want to try it on your farm?",
    sluttext="We are looking for farmers with an irrigation pond who want to test during the 2027 season, and people who know water, growing and technology.",
    knapp="Get involved",
    fot="A project at LTH, Lund University", fotlabel="Footer",
    lankar=[("../", "Home"), ("../guides/", "Guides"), ("../../app/", "Demo app (Swedish)"), ("../../spel/", "The game (Swedish)"), ("../../dagbok/", "Diary (Swedish)"),
            ("https://www.linkedin.com/company/limnaa", "LinkedIn"), ("https://www.youtube.com/@limnase", "YouTube"), ("../privacy.html", "Privacy policy"), ("../terms.html", "Terms of use")],
)


def repliker(vtt):
    """Raderna i undertextfilen, utan tider."""
    block = (ROT / vtt).read_text(encoding="utf-8").strip().split("\n\n")[1:]
    return [" ".join(r for r in b.splitlines() if "-->" not in r) for b in block]


def kallor(startsida):
    s = (ROT / startsida).read_text(encoding="utf-8")
    text = re.search(r'<dialog class="filmbox".*?<p>(.*?)</p>', s, re.S).group(1)
    text = re.sub(r'^<a href="film/">.*?</a>\. ', "", text)  # länken hit
    ai, resten = re.fullmatch(r"(.*?) <span>(.*)</span>", text, re.S).groups()
    return f"<p>{ai}</p>\n<p class=\"note\">{resten}</p>"


def jsonld(t):
    url, org = SAJT + t["adress"], {"@id": SAJT + "#organisation"}
    return json.dumps({"@context": "https://schema.org", "@graph": [
        {"@type": "WebPage", "@id": url + "#sida", "url": url, "name": t["titel"], "inLanguage": t["inlang"],
         "isPartOf": {"@id": SAJT + "#webbplats"}, "mainEntity": {"@id": url + "#video"}},
        {"@type": "VideoObject", "@id": url + "#video", "name": t["namn"], "description": t["besk"],
         "thumbnailUrl": SAJT + BILD, "uploadDate": UPPLADDAD, "duration": LANGD,
         "contentUrl": SAJT + t["fil"] + ".mp4", "url": url, "inLanguage": t["inlang"],
         "transcript": " ".join(repliker(t["fil"] + ".vtt")), "creator": org, "publisher": org},
        {"@type": "Organization", "@id": SAJT + "#organisation", "name": "Limna", "url": SAJT,
         "logo": SAJT + "img/limna-kvadrat.png", "email": "info@limna.se"},
        {"@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Limna", "item": SAJT + t["hem"]},
            {"@type": "ListItem", "position": 2, "name": t["namn"], "item": url}]},
    ]}, ensure_ascii=False, indent=1)


CSS = """
@font-face{font-family:"Albert Sans";font-style:normal;font-weight:300 700;font-display:swap;src:url(ROTfonts/albert-latin-ext.woff2) format("woff2");unicode-range:U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C4,U+2113,U+2C60-2C7F,U+A720-A7FF}
@font-face{font-family:"Albert Sans";font-style:normal;font-weight:300 700;font-display:swap;src:url(ROTfonts/albert-latin.woff2) format("woff2");unicode-range:U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD}
:root{--bg:#F2EFE7;--ink:#1D4743;--ink-2:#2D5955;--muted:#557069;--line:rgba(29,71,67,.22);--gold:#E3C567;--deep:#163A37;--sal:#081917;--gut:clamp(16px,4vw,56px);--ease:cubic-bezier(.22,.8,.18,1);--ease-io:cubic-bezier(.7,0,.2,1);--lead:clamp(18px,1.45vw,21px)}
*,*::before,*::after{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font-family:"Albert Sans",ui-sans-serif,system-ui,sans-serif;font-size:17px;line-height:1.6;-webkit-font-smoothing:antialiased;overflow-x:hidden}
h1,h2,p{margin:0;padding:0;font-weight:400}
h1,h2{text-wrap:balance}
p{text-wrap:pretty}
a{color:inherit}
::selection{background:var(--gold);color:var(--deep)}
:focus-visible{outline:2px solid currentColor;outline-offset:4px;border-radius:2px}
.ul{text-decoration:none;background:linear-gradient(currentColor,currentColor) 0 100%/100% 1px no-repeat;padding-bottom:2px}
.ul:hover{animation:redraw .7s var(--ease)}
@keyframes redraw{0%{background-size:100% 1px;background-position:100% 100%}45%{background-size:0 1px;background-position:100% 100%}46%{background-position:0 100%}100%{background-size:100% 1px;background-position:0 100%}}
.arrow{display:inline-block;transition:transform .5s var(--ease)}
a:hover .arrow{transform:translateX(4px)}
.wrap{width:100%;max-width:calc(1320px + 2*var(--gut));margin:0 auto;padding:0 var(--gut)}
.grid{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:clamp(12px,2vw,28px)}

/* salongen: filmen överst, på mörk botten, så stor som ryms med rubriken under */
.sal{background:var(--sal);color:var(--bg);padding-bottom:clamp(20px,3vw,40px)}
.top{display:flex;justify-content:space-between;align-items:center;height:72px}
.mark{display:inline-flex;align-items:center;gap:10px;text-decoration:none;padding:8px 0}
.mark i{display:block;background:currentColor;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}
.mark .ic{--m:url(ROTimg/mask-ikon.png);width:26px;height:26px;transition:transform .8s var(--ease)}
.mark .wm{--m:url(ROTimg/mask-ord.png);width:86px;height:19px}
.mark:hover .ic{transform:rotate(90deg)}
.top .ul{padding:10px 0 2px}
.top .r{display:flex;gap:clamp(18px,2.4vw,32px);align-items:center}
.sal video{display:block;width:100%;max-width:max(320px,calc((100svh - 270px)*16/9));height:auto;aspect-ratio:16/9;margin:0 auto;background:#000}

.rub{padding-block:clamp(28px,4vw,56px) clamp(48px,7vw,96px);align-items:end;row-gap:18px}
h1{grid-column:1 / 8;font-size:clamp(44px,6.4vw,96px);line-height:.96;letter-spacing:-.04em}
.rub div{grid-column:8 / 13}
.lead{font-size:var(--lead);color:var(--ink-2);max-width:26em}
.fakta{margin-top:8px;font-size:15px;color:var(--muted)}

.del{padding-block:clamp(36px,5vw,72px);background:linear-gradient(var(--line),var(--line)) var(--gut) 0/calc(100% - 2*var(--gut)) 1px no-repeat}
.del h2{grid-column:1 / 6;font-size:clamp(28px,3vw,44px);line-height:1.06;letter-spacing:-.03em}
.del .t{grid-column:7 / 13;font-size:var(--lead);color:var(--ink-2)}
.t p{max-width:34em}
.t p+p{margin-top:14px}
.sagt p+p{margin-top:6px}
.t .note{font-size:15px;color:var(--muted)}
.note a{text-underline-offset:.2em}

.end{padding-block:clamp(56px,8vw,112px) clamp(72px,10vw,140px);background:linear-gradient(var(--line),var(--line)) var(--gut) 0/calc(100% - 2*var(--gut)) 1px no-repeat}
.end h2{grid-column:1 / 8;font-size:clamp(40px,6.2vw,96px);line-height:.95;letter-spacing:-.04em}
.end .side{grid-column:8 / 13;align-self:end}
.end p{color:var(--ink-2);font-size:var(--lead);max-width:24em}
.btn{display:inline-flex;align-items:center;gap:12px;min-height:52px;padding:0 24px;margin-top:28px;background:var(--ink);color:var(--bg);border-radius:2px;font-size:17px;font-weight:500;text-decoration:none;position:relative;overflow:hidden;isolation:isolate;transition:transform .2s}
.btn::before{content:"";position:absolute;inset:0;background:var(--deep);transform:translateY(101%);transition:transform .5s var(--ease-io);z-index:-1}
.btn:hover::before{transform:none}
.btn:active{transform:scale(.97)}

footer{padding:18px 0 22px;border-top:1px solid var(--line)}
.foot{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:4px 28px;font-size:15px;color:var(--muted)}
.foot nav{display:flex;flex-wrap:wrap;gap:6px 24px}
.foot a{padding:10px 0;display:inline-block}

@media (max-width:900px){
  h1,.rub div,.del h2,.del .t,.end h2,.end .side{grid-column:1 / 13}
  .del h2{margin-bottom:18px}
  .end .side{margin-top:28px}
}
@media (max-width:700px){
  .sal{padding-bottom:0}
  .sal .bio{padding:0}
}
@media (prefers-reduced-motion:reduce){
  .ul:hover{animation:none}
  .arrow,.mark .ic,.btn,.btn::before{transition:none}
}
"""


def sida(t):
    e = html.escape
    url, rot = SAJT + t["adress"], t["rot"]
    lankar = "\n".join(
        f'      <a class="ul" href="{u}"' + (' target="_blank" rel="noopener"' if u.startswith("http") else "") + f">{n}</a>"
        for u, n in t["lankar"])
    return f"""<!doctype html>
<html lang="{t['lang']}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{e(t['titel'])}</title>
<meta name="description" content="{e(t['besk'])}">
<link rel="canonical" href="{url}">
<link rel="alternate" hreflang="sv" href="{SAJT}{SV['adress']}">
<link rel="alternate" hreflang="en" href="{SAJT}{EN['adress']}">
<link rel="alternate" hreflang="x-default" href="{SAJT}{SV['adress']}">
<meta name="robots" content="index, follow, max-image-preview:large, max-video-preview:-1">
<meta name="theme-color" content="#081917">
<meta property="og:site_name" content="Limna">
<meta property="og:locale" content="{t['locale']}">
<meta property="og:type" content="video.other">
<meta property="og:url" content="{url}">
<meta property="og:title" content="{e(t['namn'])}">
<meta property="og:description" content="{e(t['lead'])}">
<meta property="og:image" content="{SAJT}{BILD}">
<meta property="og:image:width" content="1600">
<meta property="og:image:height" content="900">
<meta property="og:image:alt" content="{e(t['bildalt'])}">
<meta property="og:video" content="{SAJT}{t['fil']}.mp4">
<meta property="og:video:type" content="video/mp4">
<meta property="og:video:width" content="1920">
<meta property="og:video:height" content="1080">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="{rot}img/favicon-96.png" type="image/png" sizes="96x96">
<link rel="apple-touch-icon" href="{rot}img/apple-touch-icon.png">
<link rel="preload" href="{rot}fonts/albert-latin.woff2" as="font" type="font/woff2" crossorigin>
<script type="application/ld+json">
{jsonld(t)}
</script>
<style>{CSS.replace("ROT", rot)}</style>
</head>
<body>
<!-- byggs av _verktyg/filmsida.py, ändra där -->
<div class="sal">
  <header class="wrap top">
    <a class="mark" href="{t['upp']}" aria-label="{t['hemlabel']}"><i class="ic" aria-hidden="true"></i><i class="wm" aria-hidden="true"></i></a>
    <div class="r">{t['guider']}{t['bytlank']}</div>
  </header>
  <div class="wrap bio">
    <video id="film" controls playsinline preload="metadata" src="{rot}{t['fil']}.mp4" poster="{rot}{BILD}" width="1920" height="1080" aria-label="{t['namn']}"><track kind="subtitles" src="{rot}{t['fil']}.vtt" srclang="{t['lang']}" label="{t['sprak']}"></video>
  </div>
</div>

<main>
  <header class="wrap grid rub">
    <h1>{t['namn']}</h1>
    <div>
      <p class="lead">{t['lead']}</p>
      <p class="fakta">{LANGD_TEXT} · {t['fakta']}</p>
    </div>
  </header>

  <section class="wrap grid del" aria-labelledby="h-ser">
    <h2 id="h-ser">{t['h_ser']}</h2>
    <div class="t">{t['ser']}</div>
  </section>

  <section class="wrap grid del" aria-labelledby="h-limna">
    <h2 id="h-limna">{t['h_limna']}</h2>
    <div class="t">{t['limna']}</div>
  </section>

  <section class="wrap grid del" aria-labelledby="h-sagt">
    <h2 id="h-sagt">{t['h_sagt']}</h2>
    <div class="t sagt">{"".join(f"<p>{e(r)}</p>" for r in repliker(t['fil'] + '.vtt'))}</div>
  </section>

  <section class="wrap grid del" aria-labelledby="h-om">
    <h2 id="h-om">{t['h_om']}</h2>
    <div class="t">{kallor(t['startsida'])}</div>
  </section>

  <section class="wrap grid end" aria-labelledby="h-end">
    <h2 id="h-end">{t['slut']}</h2>
    <div class="side">
      <p>{t['sluttext']}</p>
      <a class="btn" href="{t['upp']}#var-med">{t['knapp']} <span class="arrow" aria-hidden="true">→</span></a>
    </div>
  </section>
</main>

<footer>
  <div class="wrap foot">
    <span>{t['fot']} · <a class="ul" href="mailto:info@limna.se">info@limna.se</a></span>
    <nav aria-label="{t['fotlabel']}">
{lankar}
      {t['bytlank']}
    </nav>
    <span>© 2026 Limna</span>
  </div>
</footer>

<script>
/* utan ljud kommer undertexterna fram av sig själva, som på startsidan */
(() => {{
  const v = document.getElementById("film");
  v.addEventListener("volumechange", () => {{
    const t = v.textTracks[0];
    if (t && (v.muted || !v.volume)) t.mode = "showing";
  }});
}})();
</script>
</body>
</html>
"""


for t in (SV, EN):
    ut = ROT / t["adress"] / "index.html"
    ut.parent.mkdir(parents=True, exist_ok=True)
    ut.write_text(sida(t), encoding="utf-8", newline="\n")
    print("klart:", ut.relative_to(ROT).as_posix())
