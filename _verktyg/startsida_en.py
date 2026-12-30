# Bygger den engelska startsidan en/index.html från den svenska index.html.
# Kör från repots rot efter att startsidan har ändrats:  PYTHONUTF8=1 python _verktyg/startsida_en.py
#
# Varje svensk text byts mot sin engelska. Hittas inte en svensk text (för att den
# har skrivits om) skriver skriptet ut den, så att översättningen kan uppdateras.
# Länkar pekas om: guiderna till sina engelska adresser, allt annat en nivå upp.
# Formuläret skickar med de svenska frågorna som nycklar, så att svaren hamnar i
# samma kolumner i teamets kalkylark, plus en kolumn "Språk".
import pathlib, re, sys

ROT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROT / "_verktyg"))
import importlib.util  # noqa: E402
_spec = importlib.util.spec_from_file_location("g", ROT / "_verktyg" / "guider.py")
EN = {}
# guider.py bygger alla sidor när den laddas; läs bara ut tabellen EN ur källkoden i stället.
_src = (ROT / "_verktyg" / "guider.py").read_text(encoding="utf-8")
exec(re.search(r"^EN = \{.*?^\}", _src, re.S | re.M).group(0), {}, ns := {})
EN = ns["EN"]

s = (ROT / "index.html").read_text(encoding="utf-8")
saknas = []


def byt(sv, en, alla=False):
    global s
    if sv not in s:
        saknas.append(sv)
        return
    s = s.replace(sv, en) if alla else s.replace(sv, en, 1)


# ---------------------------------------------------------------- head
PAR = [
    ('<html lang="sv">', '<html lang="en">'),
    ('<title>Limna: beslutsstöd för bevattning</title>',
     '<title>Limna: decision support for irrigation</title>'),
    ('<link rel="canonical" href="https://limna.se/">', '<link rel="canonical" href="https://limna.se/en/">'),
    ('<meta property="og:locale" content="sv_SE">', '<meta property="og:locale" content="en_GB">'),
    ('<meta property="og:url" content="https://limna.se/">', '<meta property="og:url" content="https://limna.se/en/">'),
    ('<meta property="og:title" content="Limna: beslutsstöd för bevattning">', '<meta property="og:title" content="Limna: decision support for irrigation">'),
    ('content="Limnas logotyp"', 'content="The Limna logo"'),
    ('"@id": "https://limna.se/#startsida",\n      "url": "https://limna.se/",\n      "name": "Limna: beslutsstöd för bevattning",\n      "inLanguage": "sv-SE",',
     '"@id": "https://limna.se/en/#startpage",\n      "url": "https://limna.se/en/",\n      "name": "Limna: decision support for irrigation",\n      "inLanguage": "en-GB",'),
    # ------------------------------------------------------------ nav and menu
    ('Hoppa till innehållet', 'Skip to content'),
    ('<nav class="nav-l" aria-label="Sidor">', '<nav class="nav-l" aria-label="Pages">'),
    ('<a href="#problemet">Problemet</a>', '<a href="#problemet">The problem</a>', True),
    ('<a href="#appen">Appen</a>', '<a href="#appen">The app</a>', True),
    ('<a href="#om-oss">Om oss</a>', '<a href="#om-oss">About us</a>', True),
    ('<a href="#dagbok">Dagbok</a>', '<a href="#dagbok">Diary</a>', True),
    ('aria-label="Limna, till början av sidan"', 'aria-label="Limna, to the top of the page"'),
    ('<a class="ul lang" href="en/" hreflang="en" lang="en" aria-label="English">EN</a>',
     '<a class="ul lang" href="../" hreflang="sv" lang="sv" aria-label="Svenska">SV</a>'),
    ('<a class="ul cta" href="#var-med">Var med</a>', '<a class="ul cta" href="#var-med">Get involved</a>'),
    ('aria-controls="sheet">Meny</button>', 'aria-controls="sheet">Menu</button>'),
    ('<div class="sheet" id="sheet" aria-label="Meny">', '<div class="sheet" id="sheet" aria-label="Menu">'),
    ('data-film-open hidden>Filmen</button>', 'data-film-open hidden>The film</button>'),
    ('  <a href="#var-med">Var med</a>\n', '  <a href="#var-med">Get involved</a>\n'),
    ('style="align-self:flex-start">Testa demo-appen</a>', 'style="align-self:flex-start">Try the demo app</a>'),
    ('<a class="small ul" href="en/" hreflang="en" lang="en" style="align-self:flex-start;margin-top:12px">English</a>',
     '<a class="small ul" href="../" hreflang="sv" lang="sv" style="align-self:flex-start;margin-top:12px">Svenska</a>'),
    # ------------------------------------------------------------ hero
    ('alt="En röd lada och två silor bakom ett fält med sojabönor"', 'alt="A red barn and two silos behind a field of soybeans"'),
    ('alt="En stuga vid en blank sjö med skog och berg bakom"', 'alt="A cabin by a still lake with forest and mountains behind"'),
    ('data-film-open hidden>Se filmen, 1 minut</button>', 'data-film-open hidden>Watch the film, 1 minute</button>'),
    # ------------------------------------------------------------ statement
    ('alt="En majskolv ligger i lera mellan torkade stjälkar"', 'alt="An ear of maize lies in mud between dried stalks"'),
    # ------------------------------------------------------------ band
    ('<span class="c-gron">Skåne från satellit, 25 juni 2020</span><span class="c-torr">Samma åkrar, 4 juli 2018</span>',
     '<span class="c-gron">Skåne, southern Sweden, from satellite, 25 June 2020</span><span class="c-torr">The same fields, 4 July 2018</span>'),
    # ------------------------------------------------------------ problem
    ('alt="Vattendroppar på gröna grässtrån"', 'alt="Water drops on green blades of grass"'),
    # ------------------------------------------------------------ buoy
    ('Så fungerar en mätboj <span class="arrow"', 'How a monitoring buoy works <span class="arrow"'),
    # ------------------------------------------------------------ gains
    # ------------------------------------------------------------ film
    ('<span>Se hela filmen</span>', '<span>Watch the whole film</span>'),
    ('Innehåller modifierade Copernicus Sentinel-data 2018 och 2020', 'Contains modified Copernicus Sentinel data 2018 and 2020'),
    ('id="filmen" aria-label="Filmen om Limna"', 'id="filmen" aria-label="The film about Limna"'),
    ('data-src="film/introfilm-svenska.mp4"', 'data-src="film/introfilm-engelska.mp4"'),
    ('<button class="f-close" type="button" autofocus>Stäng</button>', '<button class="f-close" type="button" autofocus>Close</button>'),
    ('Delar av filmen är gjorda med AI, bland annat berättarrösten. Fälten, dammen och siffrorna under säsongen är påhittade exempel. <span>Traktorer: ”Aankomst van tractors” (1932), Polygoon Hollands Nieuws / Beeld en Geluid, via Open Beelden. ”Beet labor film 1” (1924), Great Western Sugar, via Wikimedia Commons. ”Video Codec Test tractor”, via Wikimedia Commons, CC0. Skåne: innehåller modifierade Copernicus Sentinel-data 2017 och 2018. Fältbilder: Canterbury, Nya Zeeland, från ', 'Parts of the film were made with AI, including the narration. The fields, the pond and the figures for the season are made-up examples. <span>Tractors: “Aankomst van tractors” (1932), Polygoon Hollands Nieuws / Beeld en Geluid, via Open Beelden. “Beet labor film 1” (1924), Great Western Sugar, via Wikimedia Commons. “Video Codec Test tractor”, via Wikimedia Commons, CC0. Skåne: contains modified Copernicus Sentinel data 2017 and 2018. Field images: Canterbury, New Zealand, sourced from '),
    ('<a href="film/">Filmen på egen sida</a>', '<a href="film/">The film on its own page</a>'),
    ('</a>, licensgivare Environment Canterbury, <a href="https://creativecommons.org/licenses/by/4.0/deed.sv"', '</a>, licensor Environment Canterbury, <a href="https://creativecommons.org/licenses/by/4.0/"'),
    ('CC BY 4.0</a>, färgjusterade.', 'CC BY 4.0</a>, colour-adjusted.'),
    ('<section class="filmdel" id="film" aria-label="Filmen om Limna"', '<section class="filmdel" id="film" aria-label="The film about Limna"'),
    ('aria-label="Spela filmen om Limna, 1 minut och 3 sekunder, med ljud"', 'aria-label="Play the film about Limna, 1 minute and 3 seconds, with sound"'),
    ('<span>Se filmen om Limna</span> <small>1:03, med ljud</small>', '<span>Watch the film about Limna</span> <small>1:03, with sound</small>'),
    ('src="film/introfilm-svenska.vtt" srclang="sv" label="Svenska"', 'src="film/introfilm-engelska.vtt" srclang="en" label="English"'),
    # ------------------------------------------------------------ the game (in Swedish only)
    ('Vilket fält får vattnet i natt?</span>', 'Which field gets the water tonight?</span>'),
    ('Sista droppen är ett litet spel om en gård i Skåne, en damm och för lite regn.', 'Sista droppen (The Last Drop) is a small game about a farm in southern Sweden, a pond and too little rain. In Swedish.'),
    ('<span class="s-go">Spela ', '<span class="s-go">Play '),
    ('aria-label="Spelet Sista droppen"', 'aria-label="The game Sista droppen"'),
    ('>Öppna på egen sida</a><button type="button" autofocus>Stäng</button>', '>Open on its own page</a><button type="button" autofocus>Close</button>'),
    ('style="align-self:flex-start">Spela Sista droppen</a>', 'style="align-self:flex-start">Play Sista droppen (in Swedish)</a>'),
    ('<a class="ul" href="film/">Filmen</a>', '<a class="ul" href="film/">The film</a>'),
    ('<a class="ul" href="spel/">Spelet</a>', '<a class="ul" href="spel/">The game (Swedish)</a>'),

    # ------------------------------------------------------------ app
    ('<span class="open" aria-hidden="true">Öppna demon →</span>', '<span class="open" aria-hidden="true">Open the demo →</span>'),
    ('Öppna demo-appen <span class="arrow"', 'Open the demo app <span class="arrow"'),
    # ------------------------------------------------------------ guides
    ('<p class="kicker rise">Guider</p>', '<p class="kicker rise">Guides</p>'),
    ('<span class="ln"><span>Mer om vatten</span></span><span class="ln soft"><span>och bevattning.</span></span>',
     '<span class="ln"><span>More about water</span></span><span class="ln soft"><span>and irrigation.</span></span>'),
    ('Det vi har lärt oss om bevattning, dammar, appar och smart lantbruk, skrivet för dig som odlar.',
     'What we have learned about irrigation, ponds, apps and smart farming, written for growers. Swedish conditions and rules are the starting point.'),
    ('<b>Bevattning</b><span class="d">När, hur mycket och med vad. Givor, markfukt, maskiner och grödor.</span><span class="c">9 guider',
     '<b>Irrigation</b><span class="d">When, how much and with what. Applications, soil moisture, machines and crops.</span><span class="c">9 guides'),
    ('<b>Dammen och vattnet</b><span class="d">Nivå, vattenkvalitet, alger och hur du anlägger en damm.</span><span class="c">7 guider',
     '<b>The pond and the water</b><span class="d">Level, water quality, algae and how to build a pond.</span><span class="c">7 guides'),
    ('<b>Smart lantbruk</b><span class="d">Appar, sensorer, AI och precisionsodling.</span><span class="c">5 guider',
     '<b>Smart farming</b><span class="d">Apps, sensors, AI and precision agriculture.</span><span class="c">5 guides'),
    ('<b>Räkna och stöd</b><span class="d">Kalkylatorer, kartor, omräkning och stöd du kan söka.</span><span class="c">5 guider',
     '<b>Calculators and grants</b><span class="d">Calculators, maps, conversions and grants you can apply for.</span><span class="c">5 guides'),
    ('>Alla 26 guider</a>', '>All 26 guides</a>'),
    # ------------------------------------------------------------ team
    ('<span class="ln"><span>Ett projekt</span></span><span class="ln"><span>från LTH.</span></span>',
     '<span class="ln"><span>A project</span></span><span class="ln"><span>from LTH.</span></span>'),
    ('alt="En knippe torkat vete mot mörk bakgrund"', 'alt="A bunch of dried wheat against a dark background"'),
    ('på LinkedIn" title="LinkedIn"', 'on LinkedIn" title="LinkedIn"', True),
    ('<span class="role">Affär och utveckling</span>', '<span class="role">Business and development</span>'),
    ('<span class="role">Teknik och CAD</span>', '<span class="role">Engineering and CAD</span>'),
    ('<span class="role">Prototyp, hemsida och app</span>', '<span class="role">Prototype, website and app</span>', True),
    # ------------------------------------------------------------ diary
    ('<p class="kicker rise">Dagboken</p>', '<p class="kicker rise">The diary</p>'),
    ('<span class="ln"><span>Hur går det,</span></span><span class="ln soft"><span>då?</span></span>',
     '<span class="ln"><span>So how is</span></span><span class="ln soft"><span>it going?</span></span>'),
    ('Vad vi har gjort, vad vi håller på med och vad som står på tur. Med bilder, och inte alltid så seriöst.',
     'What we have done, what we are working on and what is next. With pictures, and not always that serious. The diary is written in Swedish.'),
    ('Läs hela dagboken</a>', 'Read the whole diary (in Swedish)</a>'),
    # ------------------------------------------------------------ join
    ('<span class="ln"><span>Vi behöver</span></span><span class="ln"><span>din hjälp.</span></span>',
     '<span class="ln"><span>We need</span></span><span class="ln"><span>your help.</span></span>'),
    ('Hellre ett mejl? Skriv till', 'Prefer email? Write to'),
    (', eller följ oss på <a class="ul" href="https://www.linkedin.com/company/limnaa"', ', or follow us on <a class="ul" href="https://www.linkedin.com/company/limnaa"'),
    ('aria-label="Hur vill du vara med?"', 'aria-label="How do you want to be involved?"'),
    ('<b>Gå med i teamet</b><span class="arrow" aria-hidden="true">→</span><span class="d">Som teammedlem, i ett exjobb, en projektkurs eller praktik.</span>',
     '<b>Join the team</b><span class="arrow" aria-hidden="true">→</span><span class="d">As a team member, in a thesis, a project course or an internship.</span>'),
    ('<b>Vara bollplank</b><span class="arrow" aria-hidden="true">→</span><span class="d">Vi hör av oss med en konkret fråga 2–3 gånger per termin. Max 15 minuter.</span>',
     '<b>Be a sounding board</b><span class="arrow" aria-hidden="true">→</span><span class="d">We get in touch with a concrete question 2–3 times a term. 15 minutes at most.</span>'),
    ('<b>Följa projektet</b><span class="arrow" aria-hidden="true">→</span><span class="d">Få uppdateringar om hur det går några gånger per termin.</span>',
     '<b>Follow the project</b><span class="arrow" aria-hidden="true">→</span><span class="d">Get updates on how it is going a few times a term.</span>'),
    ('id="qsBack">Tillbaka</button>', 'id="qsBack">Back</button>'),
    # ------------------------------------------------------------ footer
    ('<nav aria-label="Sidfot">', '<nav aria-label="Footer">'),
    ('<a class="ul" href="app/">Demo-app</a>', '<a class="ul" href="app/">Demo app (Swedish)</a>'),
    ('          <a class="ul" href="#var-med">Var med</a>\n', '          <a class="ul" href="#var-med">Get involved</a>\n'),
    ('<a class="ul" href="dagbok/">Dagboken</a>', '<a class="ul" href="dagbok/">Diary (Swedish)</a>'),
    ('<a class="ul" href="guider/">Guider</a>', '<a class="ul" href="guider/">Guides</a>'),
    ('<a class="ul" href="smart-lantbruk/">Smart lantbruk</a>', '<a class="ul" href="smart-lantbruk/">Smart farming</a>'),
    ('<a class="ul" href="ai-lantbruk/">AI i lantbruket</a>', '<a class="ul" href="ai-lantbruk/">AI in agriculture</a>'),
    ('<a class="ul" href="app-lantbruk/">Appar för lantbrukare</a>', '<a class="ul" href="app-lantbruk/">Apps for farmers</a>'),
    ('<a class="ul" href="smart-bevattning/">Smart bevattning</a>', '<a class="ul" href="smart-bevattning/">Smart irrigation</a>'),
    ('<a class="ul" href="bevattningsdamm/">Bevattningsdamm</a>', '<a class="ul" href="bevattningsdamm/">Irrigation pond</a>'),
    ('<a class="ul" href="integritet.html">Integritetspolicy</a>', '<a class="ul" href="integritet.html">Privacy policy</a>'),
    ('<a class="ul" href="villkor.html">Användarvillkor</a>', '<a class="ul" href="villkor.html">Terms of use</a>'),
    ('<a class="ul" href="en/" hreflang="en" lang="en">English</a>\n      </div>', '<a class="ul" href="../" hreflang="sv" lang="sv">Svenska</a>\n      </div>'),
    # ------------------------------------------------------------ scripts
    ('const MAN = ["jan","feb","mar","apr","maj","jun","jul","aug","sep","okt","nov","dec"];',
     'const MAN = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];'),
    ('const fix = s => s.startsWith("../") ? s.slice(3) : "dagbok/" + s;', 'const fix = s => s.startsWith("../") ? s : "../dagbok/" + s;'),
    ('`<li class="rise"><a href="dagbok/#d-', '`<li class="rise"><a href="../dagbok/#d-'),
    ('document.getElementById("logFeat").href = "dagbok/#d-" + pic.datum;', 'document.getElementById("logFeat").href = "../dagbok/#d-" + pic.datum;'),
    ('mb.textContent = open ? "Stäng" : "Meny";', 'mb.textContent = open ? "Close" : "Menu";'),
    # ------------------------------------------------------------ texten från december 2026
    ('Limna bygger beslutsstöd för bevattning: mätning av vattenkälla och markfukt, och en veckoplan som visar vilka fält som ska vattnas och när. Ett projekt från LTH.',
     'Limna is building decision support for irrigation: measuring the water source and soil moisture, and a weekly plan showing which fields to irrigate and when. A project from LTH, Lund University.'),
    ('Rätt fält, rätt dag. Limna hjälper lantbrukare att lägga vattnet där det gör mest nytta. Ett projekt från LTH.',
     'The right field, the right day. Limna helps farmers put their water where it does the most good. A project from LTH, Lund University.'),
    ('Limna utvecklar ett beslutsstöd för bevattning, som väger ihop vattenkällan, markfukten, vädret och grödorna till en plan för veckan. Ett studentprojekt på LTH, Lunds tekniska högskola.',
     'Limna is developing decision support for irrigation that weighs the water source, soil moisture, weather and crops into a plan for the week. A student project at LTH, the Faculty of Engineering at Lund University.'),
    ('<a href="#losningen">Lösningen</a>',
     '<a href="#losningen">The solution</a>', True),
    ('<span>Rätt fält,</span>',
     '<span>Right field,</span>'),
    ('<span>rätt dag.</span>',
     '<span>right day.</span>'),
    ('Limna hjälper lantbrukare att lägga bevattningsvattnet där det gör mest nytta. Vi bygger ett system som mäter vattenkällan och fukten i marken, och räknar fram vilka fält som ska vattnas, när och i vilken ordning, efter vad vattnet är värt på varje fält.',
     'Limna helps farmers put their irrigation water where it does the most good. We are building a system that measures the water source and the moisture in the soil, and works out which fields to irrigate, when and in what order, by what the water is worth on each field.'),
    ('Bli pilotgård 2027 <span class="arrow"',
     'Become a 2027 pilot farm <span class="arrow"'),
    ('Testa demo-appen med en påhittad gård</a>',
     'Try the demo app with a made-up farm (in Swedish)</a>'),
    ('Ett projekt från LTH. Bojen och modellen byggs nu.',
     'A project from LTH, Lund University, in southern Sweden. The buoy and the model are being built now.'),
    ('En torr sommar räcker vattnet sällan till alla fält. Någon måste välja vilka som får det, och det valet görs ofta på känsla.',
     'In a dry summer there is rarely enough water for every field. Someone has to choose which ones get it, and that choice is often made by feel.'),
    ('Nästan hälften av gårdarna som bevattnar kan inte mäta hur mycket vatten de använder, enligt Jordbruksverket. För lite vatten är också det problem som oftast kommer upp när vi pratar med lantbrukare. Därför bygger vi Limna.',
     'Almost half of the Swedish farms that irrigate cannot measure how much water they use, according to the Swedish Board of Agriculture. Too little water is also the problem that comes up most often when we talk to farmers. That is why we are building Limna.'),
    ('Grönt,<br>så långt man ser.',
     'Green,<br>as far as you can see.'),
    ('Sommaren 2018. Minsta spannmålsskörden sedan 1959.',
     "Summer 2018. Sweden's smallest cereal harvest since 1959."),
    ('Sydsveriges åkrar, sedda uppifrån i slutet av juni.',
     'The fields of southern Sweden, seen from above in late June.'),
    ('När regnet uteblir får vattnet i dammen och brunnen räcka. Då gäller det att veta hur mycket som finns kvar.',
     'When the rain stays away, the water in the pond and the well has to last. Then you need to know how much is left.'),
    ('<span>Torkan kommer tillbaka.</span>',
     '<span>Drought keeps returning.</span>'),
    ('<span>Vattnet räcker inte till allt.</span>',
     "<span>There is not enough water for it all.</span>"),
    ('Behovet växer.',
     'The need is growing.'),
    ('SMHI och Lunds universitet räknar med att behovet av bevattning i Sverige ökar med 58–116 procent till slutet av seklet. LRF säger att bevattningen behöver tredubblas till 2050.',
     "The Swedish weather service SMHI and Lund University expect the need for irrigation in Sweden to rise by 58–116 per cent by the end of the century. The farmers' federation LRF says irrigation needs to triple by 2050."),
    ('Ån kan stängas.',
     'The river can be closed.'),
    ('Somrarna 2018, 2023 och 2026 var flödena i Skåne så låga att den som saknar tillstånd inte fick ta vatten ur åar och bäckar. Då får gården klara sig på det egna vattnet.',
     'In the summers of 2018, 2023 and 2026, flows in Skåne were so low that anyone without a permit was not allowed to take water from rivers and streams. Then the farm has to manage on its own water.'),
    ('Hur länge räcker det?',
     'How long will it last?'),
    ('En vattenkälla som inte mäts går bara att uppskatta. Hur många dygn den räcker blir en gissning.',
     "A water source that isn't measured can only be estimated. How many days it will last becomes a guess."),
    ('Samma tre frågor varje dag.',
     'The same three questions every day.'),
    ('Vilket fält först, vem flyttar maskinen och vart ska den? Det tar tid varje vecka, hela säsongen.',
     'Which field first, who moves the machine, and where does it go? It takes time every week, all season.'),
    ('Torrast är inte alltid viktigast.',
     "Driest isn't always most important."),
    ('När vattnet inte räcker till alla fält är frågan vilket fält som är mest värt att rädda. Det svarar ingen fuktmätare på.',
     "When there isn't enough water for every field, the question is which one is most worth saving. No moisture meter answers that."),
    ('Mer vatten går inte alltid att få fram. Det som finns går att använda bättre.',
     "More water can't always be found. What there is can be used better."),
    ('<span>Mät det som saknas.</span>',
     "<span>Measure what's missing.</span>"),
    ('<span>Räkna på resten.</span>',
     '<span>Calculate the rest.</span>'),
    ('Limna utgår från det gården redan vet: vad som odlas, var fälten ligger och vilken jord de har. Till det lägger vi väderprognosen, en boj i vattenkällan och några få markfuktsensorer.',
     'Limna starts from what the farm already knows: what is grown, where the fields are and what soil they have. To that we add the weather forecast, a buoy in the water source and a few soil moisture sensors.'),
    ('Av det blir en plan för veckan: vilka fält som ska vattnas, när och hur mycket. Varje råd kommer med en förklaring. Limna styr ingenting. Du bestämmer.',
     'That becomes a plan for the week: which fields to irrigate, when and how much. Every recommendation comes with an explanation. Limna controls nothing. You decide.'),
    ('aria-label="Det här väger Limna ihop"',
     'aria-label="What Limna weighs together"'),
    ('Vattenkällan <span>nivå, uttag och kvalitet</span>',
     'The water source <span>level, abstraction and quality</span>'),
    ('Markfukten <span>några sensorer och jordart</span>',
     'Soil moisture <span>a few sensors and soil type</span>'),
    ('Vädret <span>prognos och nederbörd</span>',
     'The weather <span>forecast and rainfall</span>'),
    ('Grödorna <span>behov och vad skörden är värd</span>',
     'The crops <span>needs and what the harvest is worth</span>'),
    ('Veckans plan <span>fält, tid, mängd och varför</span>',
     "The week's plan <span>field, time, amount and why</span>"),
    ('Det här bygger vi nu. Bojen och modellen är inte klara, och hur väl markfukten går att räkna ut mellan sensorerna är inte testat i fält. Appen finns som demo med simulerade värden.',
     'This is what we are building now. The buoy and the model are not finished, and how well soil moisture can be worked out between the sensors has not been tested in the field. The app exists as a demo with simulated values.'),
    ('<p class="kicker rise">Ett exempel</p>',
     '<p class="kicker rise">An example</p>'),
    ('<span>Vattnet räcker</span>',
     '<span>There is water</span>'),
    ('<span>till ett fält i natt.</span>',
     '<span>for one field tonight.</span>'),
    ('alt="Åkrar i olika färger runt en smal damm, sedda rakt uppifrån"', 'alt="Fields in different colours around a narrow pond, seen from straight above"'),
    ('alt="Moget vete på ett fält i Glumslöv"', 'alt="Ripe wheat in a field in Glumslöv, southern Sweden"'),
    ('alt="Rader av unga potatisplantor i mörk jord"', 'alt="Rows of young potato plants in dark soil"'),
    ('alt="En vattenspridare vattnar ett fält i lågt solljus"', 'alt="A sprinkler watering a field in low sunlight"'),
    ('<dt>Höstvete</dt><dd><b>Torrast</b><span>Kan vänta. Samma vatten är värt mindre här.</span>',
     '<dt>Winter wheat</dt><dd><b>Driest</b><span>Can wait. The same water is worth less here.</span>'),
    ('<dt>Potatis</dt><dd><b>Lite fuktigare</b><span>Vattnas först. Här räddar vattnet mest värde.</span>',
     '<dt>Potatoes</dt><dd><b>Slightly moister</b><span>Irrigated first. This is where the water saves the most value.</span>'),
    ('Känslan säger vetet. Limna räknar i kronor, inte bara i fukt, och visar varför potatisen går först. Sedan bestämmer du.',
     'Your gut says the wheat. Limna counts in money, not just moisture, and shows why the potatoes go first. Then you decide.'),
    ('<span>Vattnet där det</span>',
     '<span>Water where it</span>'),
    ('<span>är värt mest.</span>',
     '<span>is worth the most.</span>'),
    ('Veckans plan, klar när veckan börjar',
     "The week's plan, ready when the week starts"),
    ('Mindre tid på att planera och ringa runt.',
     'Less time planning and phoning around.'),
    ('Rätt gröda först',
     'The right crop first'),
    ('Räknat i kronor per fält, inte bara i fukt.',
     'Counted in money per field, not just in moisture.'),
    ('Koll på vattnet som är kvar',
     'Know what water is left'),
    ('Nivå, uttag och kvalitet i vattenkällan, och hur många dygn det räcker.',
     'Level, abstraction and quality in the water source, and how many days it will last.'),
    ('Inget vatten i onödan',
     'No water wasted'),
    ('Ingen bevattning strax före regn, och ingen på ett fält som redan är blött. Läs mer om <a class="ul" href="smart-bevattning/">smart bevattning</a>.',
     'No irrigation just before rain, and none on a field that is already wet. Read more about <a class="ul" href="smart-bevattning/">smart irrigation</a>.'),
    ('Rätt tid att åka ut',
     'The right time to drive out'),
    ('Planerat: markfukten ska visa när fältet bär maskinen.',
     'Planned: soil moisture will show when the field can carry the machine.'),
    ('Det här är målet. Hur mycket tid och vatten Limna sparar mäter vi på en pilotgård 2027.',
     'This is the goal. How much time and water Limna saves is something we will measure on a pilot farm in 2027.'),
    ('<span>Många ger en del</span>',
     '<span>Many give part</span>'),
    ('<span>av svaret.</span>',
     '<span>of the answer.</span>'),
    ('Markfuktsensorer visar hur torrt det är. Satellittjänster räknar ut vad grödan behöver. Andra system håller ordning på maskinerna. Vart och ett är bra på sin del.',
     'Soil moisture sensors show how dry it is. Satellite services work out what the crop needs. Other systems keep track of the machines. Each is good at its part.'),
    ('Limna ska väga vattnet som finns kvar mot vad varje fält är värt, och göra det till en plan. Vi har inte hittat någon annan som gör just det.',
     'Limna will weigh the water that is left against what each field is worth, and turn it into a plan. We have not found anyone else who does exactly that.'),
    ('aria-label="Öppna demon: Limna-appen med en påhittad gård"',
     'aria-label="Open the demo: the Limna app with a made-up farm (in Swedish)"'),
    ('title="Limna-appen med en påhittad gård"',
     'title="The Limna app with a made-up farm"'),
    ('<span>Testa appen</span>',
     '<span>Try the app</span>'),
    ('<span>innan piloten.</span>',
     '<span>before the pilot.</span>'),
    ('Flygfotot i telefonen är från Canterbury, Nya Zeeland: LINZ och Environment Canterbury, <a href="https://creativecommons.org/licenses/by/4.0/deed.sv">CC BY 4.0</a>, bearbetat.',
     'The aerial photo in the phone is from Canterbury, New Zealand: LINZ and Environment Canterbury, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, edited.'),
    ('Klicka runt på en påhittad gård, direkt i webbläsaren: fälten på kartan, markfukten, vattnet som är kvar och vad appen föreslår. Alla mätvärden är simulerade och appen är under utveckling.',
     'Click around a made-up farm, right in the browser: the fields on the map, soil moisture, the water that is left and what the app suggests. All readings are simulated, the app is under development, and for now it is in Swedish.'),
    ('<span>Var vi står.</span>',
     '<span>Where we are.</span>'),
    ('<h3>Gjort</h3>',
     '<h3>Done</h3>'),
    ('<h3>Pågår</h3>',
     '<h3>Under way</h3>'),
    ('<h3>På tur</h3>',
     '<h3>Next</h3>'),
    ('Intervjuat 7 lantbrukare och 5 forskare',
     'Interviewed 7 farmers and 5 researchers'),
    ('Träffat 25 lantbrukare i Sjöbo och föreläst på SLU Alnarp',
     'Met 25 farmers in Sjöbo and lectured at the agricultural university SLU in Alnarp'),
    ('Byggt en demo-app med karta och veckoplan',
     'Built a demo app with a map and a weekly plan'),
    ('<li>Fått 45 000 kr i bidrag</li>', '<li>Received SEK 45,000 in grants</li>'),
    ('Vunnit Best Summer Progress i Leapfrogs och gått till regionfinal i Venture Cup',
     'Won Best Summer Progress in the Leapfrogs accelerator and reached the regional final of Venture Cup'),
    ('Den första bojen, som ska vara klar före vårsådden 2027',
     'The first buoy, due before spring sowing in 2027'),
    ('Modellen som väger ihop vatten, mark, väder och gröda',
     'The model that weighs water, soil, weather and crop together'),
    ('Planen räknar än så länge bara med dammens vatten, inte med brunnar',
     'For now the plan only counts the water in the pond, not in wells'),
    ('Våren 2027: mätdata från en pilotgård',
     'Spring 2027: readings from a pilot farm'),
    ('Sommaren 2027: en veckoplan som bygger på riktiga mätningar',
     'Summer 2027: a weekly plan based on real readings'),
    ('Fler pilotgårdar, främst i Skåne och södra Sverige',
     'More pilot farms, mainly in Skåne and southern Sweden'),
    ('Vi är fem: fyra maskinteknologer från LTH och en lantbrukare med egen erfarenhet av bevattning. Till vår hjälp har vi rådgivare som kan vattenkvalitet, sensorer och dammbygge.',
     'There are five of us: four mechanical engineering students from LTH and a farmer with first-hand experience of irrigation. We are helped by advisers who know water quality, sensors and pond building.'),
    ('<p class="kicker rise">Var med</p>',
     '<p class="kicker rise">Get involved</p>'),
    ('Vi söker framför allt gårdar som vill testa Limna säsongen 2027. Vi behöver också folk som kan lantbruk, bevattning och teknik. Välj hur du vill vara med, så får du bara de frågor som gäller dig. Det tar ett par minuter.',
     'Above all we are looking for farms in Sweden that want to test Limna in the 2027 season. We also need people who know farming, irrigation and technology. Choose how you want to be involved, and you only get the questions that apply to you. It takes a couple of minutes.'),
    ('<b>Bli pilotgård</b>',
     '<b>Become a pilot farm</b>'),
    ('Testa bojen, sensorerna och veckoplanen på din gård säsongen 2027.',
     'Test the buoy, the sensors and the weekly plan on your farm in the 2027 season.'),
    ('pilot: { name: "Bli pilotgård",',
     'pilot: { name: "Become a pilot farm",'),
    ('<b>Jag godkänner att Limna sparar mina svar</b><small>Vi sparar dem bara för att kontakta dig om det du valt, och skicka uppdateringar om du valt att följa projektet. De lagras hos Google och i vår mejl, och bara vi i teamet läser dem. Vi raderar dem när du ber om det, eller senast två år efter vår senaste kontakt. Läs mer i vår <a class="ul" href="integritet.html" target="_blank" rel="noopener">integritetspolicy</a>.',
     '<b>I agree that Limna may store my answers</b><small>We only keep them to contact you about what you chose, and to send updates if you chose to follow the project. They are stored with Google and in our email, and only we in the team read them. We delete them when you ask, or at the latest two years after our last contact. Read more in our <a class="ul" href="integritet.html" target="_blank" rel="noopener">privacy policy</a>.'),
    ('<p>Ett projekt från LTH.</p>', '<p>A project from LTH, Lund University.</p>'),
    ('<p class="f-h">Projektet</p>', '<p class="f-h">The project</p>'),
    ('<p class="f-h">Läs mer</p>', '<p class="f-h">Read more</p>'),
    ('"Vill": PATHS[path].sv || PATHS[path].name };',
     '"Vill": PATHS[path].sv || PATHS[path].name, "Språk": "Engelska" };'),
]
for par in PAR:
    byt(par[0], par[1], len(par) > 2)

# ---------------------------------------------------------------- the form
# Engelska frågor och svar; "k" är den svenska frågan, som blir kolumnnamn i kalkylarket.
FORM = [
    ('lockar: { t: "radio", l: "Vad lockar mest?", r: R, o: ["Att vara teammedlem", "Examensarbete eller kandidatarbete", "Projektkurs eller praktik", "Vet inte än"] }',
     'lockar: { t: "radio", k: "Vad lockar mest?", l: "What appeals to you most?", r: R, o: ["Being a team member", "Master\'s or bachelor\'s thesis", "Project course or internship", "Don\'t know yet"] }'),
    ('tid: { t: "radio", l: "Hur mycket tid kan du lägga?", r: R, two: 1, o: ["1–2 h/vecka", "3–5 h/vecka", "5–8 h/vecka", "Mer än 8 h/vecka", "Det varierar"] }',
     'tid: { t: "radio", k: "Hur mycket tid kan du lägga?", l: "How much time can you put in?", r: R, two: 1, o: ["1–2 h/week", "3–5 h/week", "5–8 h/week", "More than 8 h/week", "It varies"] }'),
    ('fran: { t: "radio", l: "Från när?", r: R, two: 1, o: ["Så fort som möjligt", "VT 2027", "HT 2027", "Senare"] }',
     'fran: { t: "radio", k: "Från när?", l: "From when?", r: R, two: 1, o: ["As soon as possible", "Spring term 2027", "Autumn term 2027", "Later"] }'),
    ('varfor: { t: "area", l: "Varför vill du vara med?", h: "Två eller tre meningar räcker.", r: R }',
     'varfor: { t: "area", k: "Varför vill du vara med?", l: "Why do you want to be involved?", h: "Two or three sentences is enough.", r: R }'),
    ('bidra: { t: "check", l: "Inom vad kan du bidra?", h: "Välj så många du vill.", o: ["Bevattning och vattenhushållning", "Dammar, våtmarker och vattenkvalitet", "Mark och markfukt", "Växtodling", "Lantbruksekonomi och stöd, till exempel investeringsstöd", "Elektronik, programmering eller data", "Kommunikation och marknad"] }',
     'bidra: { t: "check", k: "Inom vad kan du bidra?", l: "What can you contribute with?", h: "Choose as many as you like.", o: ["Irrigation and water management", "Ponds, wetlands and water quality", "Soil and soil moisture", "Crop production", "Farm economics and grants, for example investment grants", "Electronics, programming or data", "Communication and marketing"] }'),
    ('harPlats: { t: "radio", l: "Har du, eller någon du känner, en gård eller plats där vi skulle kunna testa systemet säsongen 2027?", r: R, o: ["Ja, min eller familjens", "Ja, någon jag känner", "Nej"] }',
     'harPlats: { t: "radio", k: "Har du, eller någon du känner, en gård eller plats där vi skulle kunna testa systemet säsongen 2027?", l: "Do you, or someone you know, have a farm or site in Sweden where we could test the system in the 2027 season?", r: R, o: ["Ja, min eller familjens", "Ja, någon jag känner", "Nej"], ol: ["Yes, mine or my family\'s", "Yes, someone I know", "No"] }'),
    ('relation: { t: "radio", l: "Din relation till platsen", r: R, two: 1, o: ["Jag äger eller driver den", "Familjens", "Jag jobbar där", "Jag känner ägaren"] }',
     'relation: { t: "radio", k: "Din relation till platsen", l: "Your relation to the site", r: R, two: 1, o: ["I own or run it", "My family\'s", "I work there", "I know the owner"] }'),
    ('ort: { t: "text", l: "Var ligger den?", h: "Ort eller kommun.", r: R, ac: "address-level2" }',
     'ort: { t: "text", k: "Var ligger den?", l: "Where is it?", h: "Town or municipality.", r: R, ac: "address-level2" }'),
    ('produceras: { t: "check", l: "Vad produceras?", r: R, two: 1, o: ["Frilandsgrönsaker", "Frukt eller bär", "Potatis", "Spannmål eller oljeväxter", "Plantskola eller växthus"] }',
     'produceras: { t: "check", k: "Vad produceras?", l: "What is produced?", r: R, two: 1, o: ["Field vegetables", "Fruit or berries", "Potatoes", "Cereals or oilseeds", "Nursery or greenhouse"] }'),
    ('vatten: { t: "radio", l: "Varifrån kommer bevattningsvattnet?", r: R, two: 1, o: ["Egen damm", "Brunn", "Å, sjö eller bäck", "Kommunalt", "Bevattnar inte i dag"] }',
     'vatten: { t: "radio", k: "Varifrån kommer bevattningsvattnet?", l: "Where does the irrigation water come from?", r: R, two: 1, o: ["Own pond", "Well", "River, lake or stream", "Municipal supply", "Don\'t irrigate today"] }'),
    ('areal: { t: "radio", l: "Ungefär hur stor areal bevattnas?", two: 1, o: ["Under 10 ha", "10–50 ha", "50–200 ha", "Över 200 ha", "Vet inte"] }',
     'areal: { t: "radio", k: "Ungefär hur stor areal bevattnas?", l: "Roughly how large an area is irrigated?", two: 1, o: ["Under 10 ha", "10–50 ha", "50–200 ha", "Over 200 ha", "Don\'t know"] }'),
    ('beslut: { t: "radio", l: "Vem fattar investeringsbeslutet?", o: ["Jag", "En förälder eller släkting till mig", "Någon annan"] }',
     'beslut: { t: "radio", k: "Vem fattar investeringsbeslutet?", l: "Who makes the investment decision?", o: ["I do", "A parent or relative of mine", "Someone else"] }'),
    ('vidare: { t: "radio", l: "Hur går vi vidare?", r: R, o: ["Jag introducerar er för den som bestämmer", "Kontakta mig så tar vi det därifrån", "Jag vill veta mer själv först"] }',
     'vidare: { t: "radio", k: "Hur går vi vidare?", l: "How do we take it from here?", r: R, o: ["I\'ll introduce you to whoever decides", "Contact me and we\'ll take it from there", "I want to know more myself first"] }'),
    ('platsMer: { t: "area", l: "Något mer vi borde veta om platsen?" }',
     'platsMer: { t: "area", k: "Något mer vi borde veta om platsen?", l: "Anything else we should know about the site?" }'),
    ('namn: { t: "text", l: "Namn", r: R, ac: "name" }', 'namn: { t: "text", k: "Namn", l: "Name", r: R, ac: "name" }'),
    ('epost: { t: "email", l: "E-post", r: R, ac: "email" }', 'epost: { t: "email", k: "E-post", l: "Email", r: R, ac: "email" }'),
    ('telefon: { t: "tel", l: "Telefon", h: "Om du hellre vill bli uppringd.", ac: "tel" }',
     'telefon: { t: "tel", k: "Telefon", l: "Phone", h: "If you would rather we called.", ac: "tel" }'),
    ('gor: { t: "check", l: "Vad gör du?", h: "Välj högst två.", r: R, max: 2, o: ["Pluggar på SLU", "Forskar eller jobbar på SLU", "Jobbar i eller driver lantbruk", "Något annat"] }',
     'gor: { t: "check", k: "Vad gör du?", l: "What do you do?", h: "Choose at most two.", r: R, max: 2, o: ["Pluggar på SLU", "Forskar eller jobbar på SLU", "Jobbar i eller driver lantbruk", "Något annat"], ol: ["Studying at SLU", "Research or work at SLU", "Work in or run a farm", "Something else"] }'),
    ('program: { t: "text", l: "Program och årskurs", show: v => (v.gor || []).includes("Pluggar på SLU") }',
     'program: { t: "text", k: "Program och årskurs", l: "Programme and year", show: v => (v.gor || []).includes("Pluggar på SLU") }'),
    ('koppling: { t: "radio", l: "Din koppling till lantbruket", r: R, o: ["Driver eller äger en gård", "Familjen har en gård", "Har jobbat eller jobbar på gård", "Ingen koppling, men det är relevant för mig", "Ingen koppling, jag var bara nyfiken"] }',
     'koppling: { t: "radio", k: "Din koppling till lantbruket", l: "Your connection to farming", r: R, o: ["Run or own a farm", "My family has a farm", "Have worked or work on a farm", "No connection, but it is relevant to me", "No connection, I was just curious"] }'),
    ('team: { h: "Teamet", p: "Kul! Berätta lite om vad du är ute efter.", q:', 'team: { h: "The team", p: "Great! Tell us a little about what you are looking for.", q:'),
    ('bidra: { h: "Vad kan du?", q:', 'bidra: { h: "What do you know?", q:'),
    ('plats: { h: "Plats för pilot", p: "Vi letar efter gårdar och dammar att testa på säsongen 2027.", q:',
     'plats: { h: "Pilot site", p: "We are looking for farms and ponds in Sweden to test on in the 2027 season.", q:'),
    ('pilot: { h: "Pilotplatsen", p: "Det här hjälper oss att se om platsen passar för ett första test.", q:',
     'pilot: { h: "The pilot site", p: "This helps us see whether the site suits a first test.", q:'),
    ('om: { h: "Om dig", p: "Sist, vem är du och hur når vi dig?", q:', 'om: { h: "About you", p: "Finally, who are you and how do we reach you?", q:'),
    ('team: { name: "Gå med i teamet",', 'team: { name: "Join the team", sv: "Gå med i teamet",'),
    ('bollplank: { name: "Vara bollplank",', 'bollplank: { name: "Be a sounding board", sv: "Vara bollplank",'),
    ('folj: { name: "Följa projektet",', 'folj: { name: "Follow the project", sv: "Följa projektet",'),
    # Options shown in English but compared in Swedish (harPlats, gor): show ol[i], keep o[i] as the value.
    ('const os = q.o.map(o => `<label class="opt"><input type="${ty}" name="${k}" value="${esc(o)}"${(ty === "radio" ? cur === o : (cur || []).includes(o)) ? " checked" : ""}><span class="mk" aria-hidden="true"></span><span>${esc(o)}</span></label>`).join("");',
     'const os = q.o.map((o, i) => `<label class="opt"><input type="${ty}" name="${k}" value="${esc(o)}"${(ty === "radio" ? cur === o : (cur || []).includes(o)) ? " checked" : ""}><span class="mk" aria-hidden="true"></span><span>${esc(q.ol ? q.ol[i] : o)}</span></label>`).join("");'),
    ("' <span class=\"opt-req\">(frivilligt)</span>'", "' <span class=\"opt-req\">(optional)</span>'"),
    ('$("#qsCount").textContent = `Steg ${idx + 1} av ${st.length}`;', '$("#qsCount").textContent = `Step ${idx + 1} of ${st.length}`;'),
    ('${s.last ? "Svaren går direkt till oss i teamet." : "Du kan gå tillbaka och ändra när som helst."}',
     '${s.last ? "The answers go straight to us in the team." : "You can go back and change things at any time."}'),
    ('${s.last ? "Skicka" : "Nästa"}', '${s.last ? "Send" : "Next"}'),
    ('"Vi behöver ditt godkännande för att spara svaren."', '"We need your consent to store the answers."'),
    ('"Skriv en e-postadress vi kan svara på."', '"Enter an email address we can reply to."'),
    ('"Välj ett alternativ." : "Fyll i det här."', '"Choose an option." : "Please fill this in."'),
    ('row[Q[k].l] = Array.isArray(v) ? v.join(", ") : (v || "");', 'row[Q[k].k || Q[k].l] = Array.isArray(v) ? v.join(", ") : (v || "");'),
    ('btn.firstChild.textContent = "Skickar ";', 'btn.firstChild.textContent = "Sending ";'),
    ('<h3 tabindex="-1">Tack${first ? ", " + first : ""}.</h3>', '<h3 tabindex="-1">Thank you${first ? ", " + first : ""}.</h3>'),
    ('"Vi har fått dina svar och hör av oss till " + esc(vals.epost) + " snart."', '"We have received your answers and will get back to you at " + esc(vals.epost) + " soon."'),
    ('"Ditt mejlprogram bör ha öppnats med svaren ifyllda, tryck bara skicka. Hände inget? Mejla <a class=\\"ul\\" href=\\"mailto:info@limna.se\\">info@limna.se</a>."',
     '"Your email program should have opened with the answers filled in, just press send. Nothing happened? Email <a class=\\"ul\\" href=\\"mailto:info@limna.se\\">info@limna.se</a>."'),
]
for sv, en in FORM:
    byt(sv, en)

# ---------------------------------------------------------------- links one level up
INTE = ("#", "http", "mailto:", "../", "/", "data:", "javascript:", "$")


JURIDIK = {"integritet.html": "privacy.html", "villkor.html": "terms.html"}


def peka(u):
    if u in JURIDIK:
        return JURIDIK[u]
    if u == "film/":  # filmens sida finns på engelska (en/film/), filmfilerna ligger kvar i film/
        return u
    if u.startswith(INTE):
        return u
    m = re.match(r"([\w-]+)/(.*)$", u)
    if m and m.group(1) in EN:
        return EN[m.group(1)] + "/" + m.group(2)
    return "../" + u


s = re.sub(r'((?:href|src|poster)=")([^"]+)"', lambda m: m.group(1) + peka(m.group(2)) + '"', s)
s = re.sub(r'(srcset=")([^"]+)"', lambda m: m.group(1) + ", ".join(
    " ".join([peka(d.strip().split(" ")[0])] + d.strip().split(" ")[1:]) for d in m.group(2).split(",")) + '"', s)
s = re.sub(r"url\((?!['\"]?(?:https?:|data:|\.\./))", "url(../", s)
# the language links point back: on the English page "../" is Swedish
s = s.replace('<link rel="alternate" hreflang="x-default" href="https://limna.se/">', '<link rel="alternate" hreflang="x-default" href="https://limna.se/">')

# Swedish words that should not be left over in visible text
rest = [w for w in ("Var med", "Dagbok", "Guider", "Testa", "dammen", "bevattning ") if re.search(r">[^<]*\b" + w, s)]
ut = ROT / "en" / "index.html"
ut.parent.mkdir(exist_ok=True)
ut.write_text(s, encoding="utf-8", newline="\n")
print("klart: en/index.html")
if saknas:
    print("\nDe här svenska texterna hittades inte (har startsidan ändrats?):")
    for t in saknas:
        print("  -", t[:110])
if rest:
    print("\nKolla om det finns svensk text kvar:", rest)
