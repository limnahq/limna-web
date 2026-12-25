# Omgång 5 av guidesidor (2026-12-23): sökord kring app, smart lantbruk,
# precisionsodling, stöd, kartor och bevattningsmaskiner.
# Samma regler som innehall.py: bojen är inte färdig, ingen design är bestämd,
# Limna säljer inte AI. Priser och stödbelopp ska ha källa och datum.
from innehall2 import JV, src

PUB = "2026-12-23"

SJV_DAMM = ("Jordbruksverket, Investeringsstöd för bevattningsdammar",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/vatmarker-vattenvard-kalkfilterdiken-och-bevattningsdammar/bevattningsdammar")
SJV_KONK = ("Jordbruksverket, Investeringsstöd för ökad konkurrenskraft",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/investeringsstod-for-jordbruk-tradgard-och-rennaring/okad-konkurrenskraft")
SJV_PREC = ("Jordbruksverket, Ersättning för precisionsjordbruk – planering",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/jordbruksmark/precisionsjordbruk---planering")
CROPSAT = ("Greppa Näringen, CropSAT", "https://greppa.nu/rakna-och-gor-sjalv/rakna-sjalv/cropsat")
VERA = ("Greppa Näringen, Vera", "https://greppa.nu/rakna-och-gor-sjalv/rakna-sjalv/vera")
DATAVAXT = ("Dataväxt, Jämför paket", "https://datavaxt.com/sv/paket/jamfor/")
LIU = "https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/"
AGDA = ("Linköpings universitet, En digital rådgivare för svenska lantbrukare", LIU + "en-digitala-radgivare-for-svenska-lantbrukare")
CHARLIE = ("Linköpings universitet, Satellitmätning av markfukt", LIU + "satellitmatning-av-markfukt")
TOOLBOX = ("Linköpings universitet, Digital verktygslåda för smartare lantbruk", LIU + "digital-verktygslada-for-smartare-lantbruk")
DRONARE = ("Linköpings universitet, Användning av drönare i jordbruket", LIU + "anvandning-av-dronare-i-jordbruket")
LIU_TEKNIK = ("Linköpings universitet, Vi måste börja använda den teknik vi redan har (2025)",
              "https://liu.se/nyhet/vi-maste-borja-anvanda-den-teknik-vi-redan-har")
SMHI_MARK = ("SMHI, Markfuktighet", "https://www.smhi.se/vader/mark-och-vatten/markfuktighet")
SGU_GV = ("SGU, Aktuella grundvattennivåer", "https://www.sgu.se/grundvatten/grundvattennivaer/aktuella-grundvattennivaer/")
SGU_KART = ("SGU, Kartvisare", "https://www.sgu.se/produkter-och-tjanster/kartor/kartvisaren/")
DSMS = ("SLU och SGU, Digitala åkermarkskartan – DSMS 2025",
        "https://www.sgu.se/globalassets/samhallsplanering/planering-och-markanvandning/markanvandning/digitala-akermarkskartan---beskrivning.pdf")
LUOKO = ("Utbildningsföreningen för naturvård LUOKO, Bevattning i åkerbruket (2023)",
         "https://adm.greppa.nu/download/18.46ae4116195bf598eeecea2/1742896579830/Bevattning_i_akerbruket_SVE_Lopullinen_verkkoversio.cleaned.pdf")

KAPACITET = """
<form class="calc" id="kap" onsubmit="return false" aria-describedby="kap-ut">
<label><span>Areal att bevattna</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="20"><em>ha</em></label>
<label><span>Grödans behov per dygn</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="4"><em>mm</em></label>
<label><span>Drifttid per dygn</span><input type="number" inputmode="decimal" min="0" max="24" step="any" name="tim" value="16"><em>tim</em></label>
<label><span>Giva varje gång</span><input type="number" inputmode="decimal" min="0" step="any" name="giva" value="25"><em>mm</em></label>
</form>
<div class="calc-ut" id="kap-ut" aria-live="polite">
<p><b id="p-flode">–</b><span>kubikmeter per timme behövs</span></p>
<p><b id="p-dygn">–</b><span>kubikmeter per dygn</span></p>
<p><b id="p-ha">–</b><span>hektar hinner du per dygn</span></p>
<p><b id="p-varv">–</b><span>dagar för ett varv</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("kap"), $ = id => document.getElementById(id);
  const fmt = (n, d = 0) => isFinite(n) && n > 0 ? n.toLocaleString("sv-SE", {maximumFractionDigits: d}) : "–";
  const calc = () => {
    const v = k => parseFloat(String(f.elements[k].value).replace(",", ".")) || 0;
    const dygn = v("ha") * v("mm") * 10, perDygn = dygn / (v("giva") * 10);
    $("p-flode").textContent = fmt(dygn / v("tim"));
    $("p-dygn").textContent = fmt(dygn);
    $("p-ha").textContent = fmt(perDygn, 1);
    $("p-varv").textContent = fmt(v("ha") / perDygn, 1);
  };
  f.addEventListener("input", calc); calc();
})();
</script>"""

OMVANDLA = """
<form class="calc" id="omv" onsubmit="return false" aria-describedby="omv-ut">
<label><span>Regn eller giva</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="25"><em>mm</em></label>
<label><span>Areal</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="1"><em>ha</em></label>
</form>
<div class="calc-ut" id="omv-ut" aria-live="polite">
<p><b id="o-m3">–</b><span>kubikmeter vatten</span></p>
<p><b id="o-l">–</b><span>liter vatten</span></p>
<p><b id="o-lm">–</b><span>liter per kvadratmeter</span></p>
<p><b id="o-m2">–</b><span>kvadratmeter areal</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("omv"), $ = id => document.getElementById(id);
  const fmt = n => isFinite(n) ? n.toLocaleString("sv-SE", {maximumFractionDigits: 1}) : "–";
  const calc = () => {
    const v = k => parseFloat(String(f.elements[k].value).replace(",", ".")) || 0;
    const m3 = v("mm") * v("ha") * 10;
    $("o-m3").textContent = fmt(m3);
    $("o-l").textContent = fmt(m3 * 1000);
    $("o-lm").textContent = fmt(v("mm"));
    $("o-m2").textContent = fmt(v("ha") * 10000);
  };
  f.addEventListener("input", calc); calc();
})();
</script>"""

SIDOR3 = [
# ---------------------------------------------------------------------------
{
"slug": "app-lantbruk",
"title": "Appar för lantbrukare: gratis och betalda | Limna",
"desc": "Vilken app passar lantbruket? Appar och program för växtodling, satellitbilder, väder, bevattning och AI, med pris och vad som är gratis.",
"og_title": "Appar för lantbrukare",
"og_desc": "Växtodling, satellitbilder, väder, bevattning och AI. Vad som är gratis och vad som kostar.",
"h1": ("Appar för", "lantbrukare."),
"h1_plain": "Appar för lantbrukare: växtodling, väder, bevattning och AI",
"crumb": "Appar för lantbrukare",
"lead": "Det finns fler lantbruksappar än någon hinner prova. Här är ett urval som fungerar för svenska gårdar, sorterat efter vad det löser, med pris och vad som är gratis.",
"img": "gard", "caption": "Den bästa appen är den som används även i juli.",
"published": PUB, "modified": PUB,
"about": ["app lantbruk", "lantbruksapp", "växtodlingsprogram", "bevattningsapp", "digitala verktyg lantbruk"],
"sections": [
("oversikt", "Översikt: app, uppgift och pris", """
<div class="tabell"><table>
<thead><tr><th>Verktyg</th><th>Löser</th><th>Pris</th></tr></thead>
<tbody>
<tr><td>Vera</td><td>Gödslingsplan, växtnäring, klimat</td><td>Gratis</td></tr>
<tr><td>CropSAT</td><td>Satellitbilder och tilldelningsfiler</td><td>Gratis</td></tr>
<tr><td>Dataväxt</td><td>Växtodlingsplan, sprutjournal, dokumentation i fält</td><td>Från 2&nbsp;595 kr/år plus 8 kr/ha</td></tr>
<tr><td>Agda</td><td>AI-assistent för frågor och gårdens siffror</td><td>Gratis att börja</td></tr>
<tr><td>Charlie.ag</td><td>Markfukt från satellit</td><td>60 kr/ha för testpiloter 2026</td></tr>
<tr><td>SMHI och SGU</td><td>Markfuktighet och grundvatten på karta</td><td>Gratis</td></tr>
</tbody></table></div>
<p>Uppgifterna kommer från leverantörernas egna sidor, Greppa Näringen och Linköpings universitet i december 2026. Vi har inte testat allt själva, och priser ändras, så kontrollera innan du bestämmer dig. Ingen har betalat för att vara med.</p>"""),
("vaxtodling", "Växtodlingsplan och dokumentation", """
<dl>
<dt>Vera (gratis)</dt><dd>Greppa Näringens beräkningsprogram för dator. Du kan göra en gödslingsplan och hämta skiften, areal och gröda från en redan inskickad SAM-ansökan, så att du slipper fylla i dem igen. Programmet är kostnadsfritt, men du beställer en produktnyckel först.</dd>
<dt>Dataväxt</dt><dd>Växtodlingsprogrammet CropPLAN med en app för att dokumentera arbetet i fält. Paketet Standard kostar 2&nbsp;595 kronor per år plus 8 kronor per hektar, och Plus 4&nbsp;995 kronor plus 12 kronor per hektar.</dd>
</dl>
<p>Behöver du en växtodlingsplan för ersättningen för precisionsjordbruk? Läs om villkoren i guiden om <a class="ul" href="../precisionsodling/">precisionsodling</a>.</p>"""),
("satellit", "Satellitbilder av fälten", """
<p><b>CropSAT</b> visar variationen i biomassa på dina fält. Vid klart väder kommer nya bilder ungefär två dagar av fem. Du kan göra en behovskarta för kväve och ladda ner en tilldelningsfil till gödselspridaren.</p>
<p>För markfukt finns svenska <b>Charlie.ag</b>, som använder satellitdata för att visa hur blött eller torrt det är i olika delar av fältet, utan sensorer i marken.</p>"""),
("vader", "Väder, markfukt och grundvatten", """
<p>De flesta väderappar bygger på samma prognoser. Mer intressant för odlingen är hur läget är jämfört med det normala:</p>
<ul class="dots">
<li><b>SMHI:s karta över markfuktighet</b> visar om det finns mer eller mindre vatten för växterna än vad som är vanligt för dagen.</li>
<li><b>SGU:s kartor över grundvattennivåer</b> uppdateras varje tisdag.</li>
</ul>
<p>Vi har samlat dem i guiden om <a class="ul" href="../kartor-lantbruk/">kartor för lantbrukare</a>.</p>"""),
("ai", "AI-appar för lantbruk", """
<dl>
<dt>Agda</dt><dd>En svensk AI-assistent där du ställer frågor på vanlig svenska om odling, ekonomi och maskiner. Den kan kopplas till gårdens egna dokument, till exempel avräkningar. Gratis att börja använda.</dd>
<dt>FarmToolbox.ai</dt><dd>En samling små verktyg på webben, byggd av en svensk lantbrukare. Bland annat utsädesberäkning, väder och kalkyler. Flera är gratis och vissa delar använder AI.</dd>
</dl>
<p>AI kan ha fel och låta säker samtidigt. Kontrollera doser, regler och stöd mot originalkällan. Mer om vad tekniken klarar finns i <a class="ul" href="../ai-lantbruk/">AI i lantbruket</a>.</p>"""),
("bevattning", "App för bevattning på åker", """
<p>Söker du efter en bevattningsapp får du mest träffar på trädgårdsdatorer. För åker behövs något annat: hur mycket vatten marken har kvar, vad vädret gör och hur mycket som finns i dammen.</p>
<p>Det är den appen vi bygger i Limna, ett projekt på LTH. Den är inte en färdig produkt, men du kan <a class="ul" href="../app/">testa demon direkt i webbläsaren</a> utan att installera något. Där ser du fält, markfukt, väder och damm på samma ställe, med förslag på vad som ska bevattnas först.</p>"""),
("valja", "Så väljer du", """
<ul class="dots">
<li><b>Börja med problemet.</b> Vilken uppgift tar tid eller blir fel i dag? Välj en app för den, inte fem.</li>
<li><b>Prova under säsong.</b> En app som känns bra i januari kan vara för krånglig med handskar i juli.</li>
<li><b>Kan du få ut din data?</b> Fråga om export innan du matar in tio års historik.</li>
<li><b>Fungerar den utan täckning?</b> Testa längst bort på gården, inte vid köksbordet.</li>
<li><b>Vad kostar den på din areal?</b> Räkna med avgiften per hektar, inte bara grundpriset.</li>
</ul>"""
+ src(VERA, CROPSAT, DATAVAXT, AGDA, CHARLIE, TOOLBOX, SMHI_MARK)),
],
"faq": [
("Vilka appar för lantbruk är gratis?", "Bland de svenska verktygen är Vera från Greppa Näringen och CropSAT kostnadsfria. SMHI:s karta över markfuktighet och SGU:s kartor över grundvattennivåer är också gratis. AI-assistenten Agda är gratis att börja använda."),
("Finns det ett gratis växtodlingsprogram?", "Vera från Greppa Näringen är kostnadsfritt och innehåller en gödslingsplan som kan hämta skiften och grödor från din SAM-ansökan."),
("Finns det en app för bevattning på åker?", "Det finns tjänster för markfukt, till exempel från satellit eller sensorer. Limna bygger en app som väger ihop markfukt, väder och vattnet i dammen. Den finns som demo, men är inte en färdig produkt."),
],
"more": ["smart-lantbruk", "ai-lantbruk", "precisionsodling", "kartor-lantbruk", "smart-bevattning", "bevattningskalkylator"],
},
# ---------------------------------------------------------------------------
{
"slug": "smart-lantbruk",
"title": "Smart lantbruk: teknik som gör nytta på gården | Limna",
"desc": "Vad är smart lantbruk? Sensorer, satellitbilder, drönare, autostyrning och AI i jordbruket, vad som fungerar i dag och var du ska börja.",
"og_title": "Smart lantbruk",
"og_desc": "Sensorer, satelliter, drönare och AI. Vad som gör nytta och var du börjar.",
"h1": ("Smart lantbruk,", "på riktigt."),
"h1_plain": "Smart lantbruk: teknik som gör nytta på gården",
"crumb": "Smart lantbruk",
"lead": "Smart lantbruk, eller smart farming, betyder att besluten på gården bygger på mätningar och data. Mycket av tekniken finns redan i maskinerna. Här är vad som gör nytta, och var det är vettigt att börja.",
"img": "vete", "caption": "Det smarta är inte tekniken, utan beslutet den leder till.",
"published": PUB, "modified": PUB,
"about": ["smart lantbruk", "smart jordbruk", "smart farming", "digitalisering av jordbruket", "agtech", "lantbruksteknik"],
"sections": [
("vad-ar", "Vad är smart lantbruk?", """
<p>Smart lantbruk är ett samlingsnamn för teknik som mäter, samlar och använder data i jordbruket: sensorer, satellitbilder, GPS, uppkopplade maskiner, appar och AI. Andra ord för ungefär samma sak är smart jordbruk, digitalt lantbruk, smart farming och lantbruk 4.0. Företagen som utvecklar tekniken kallas ofta <b>agtech</b>.</p>
<p>Orden överlappar, men det finns en skillnad mot <a class="ul" href="../precisionsodling/">precisionsodling</a>. Precisionsodling handlar om att anpassa insatserna inom fältet. Smart lantbruk är bredare och omfattar även djur, vatten, byggnader och ekonomi.</p>"""),
("exempel", "Sex exempel från gården", """
<dl>
<dt>Autostyrning</dt><dd>GPS-styrning minskar överlappet och gör långa dagar lättare. Ofta det första steget, eftersom nyttan märks direkt i hytten.</dd>
<dt>Satellitbilder</dt><dd>Visar hur grödan varierar inom fältet och kan ge underlag för varierad gödsling. <a class="ul" href="../app-lantbruk/">CropSAT är gratis</a>.</dd>
<dt>Drönare</dt><dd>Används bland annat för att hitta rådjurskid före slåtter, kartlägga viltskador och se dåligt dränerade partier.</dd>
<dt>Sensorer i mark och vatten</dt><dd><a class="ul" href="../markfuktsensor/">Markfuktsensorer</a>, väderstationer och nivåmätare som skickar värden till mobilen. Mer i <a class="ul" href="../iot-lantbruk/">IoT i lantbruket</a>.</dd>
<dt>Smart bevattning</dt><dd>Markfukt, prognos och tillgängligt vatten avgör vilket fält som bevattnas och när. Se <a class="ul" href="../smart-bevattning/">smart bevattning</a>.</dd>
<dt>AI</dt><dd>Tolkar bilder, gör prognoser och svarar på frågor. Se <a class="ul" href="../ai-lantbruk/">AI i lantbruket</a>.</dd>
</dl>"""),
("hinder", "Tekniken finns, men används inte", """
<p>Det största problemet är sällan att tekniken saknas. Daniel Carlsson, specialist på precisionsjordbruk hos Åhmans Traktorcentrum, uppskattar att svenska lantbrukare bara använder 20 till 30 procent av kapaciteten i de högteknologiska maskiner de redan har. Det som saknas är ofta tid att lära sig, och rådgivning om hur tekniken ska användas i arbetet.</p>
<p>Andra vanliga hinder är att data fastnar i olika leverantörers system, att täckningen är dålig på fälten och att ingen har räknat på vad investeringen ska ge tillbaka.</p>"""),
("borja", "Var ska man börja?", """
<ul class="dots">
<li><b>Använd det du har.</b> Kolla vad traktorn, sprutan och tröskan redan kan logga innan du köper nytt.</li>
<li><b>Ta gratisverktygen först.</b> Satellitbilder, <a class="ul" href="../kartor-lantbruk/">jordartskartor och markfuktighetskartor</a> kostar inget.</li>
<li><b>Välj ett beslut att förbättra.</b> Till exempel när du ska bevattna, eller var i fältet kvävet behövs.</li>
<li><b>Räkna på nyttan.</b> Vad kostar beslutet när det blir fel i dag?</li>
<li><b>Utvärdera efter en säsong.</b> Behåll det som ändrade vad du gjorde. Släng resten.</li>
</ul>"""),
("vatten", "Vattnet är ofta den svaga punkten", """
<p>Utsäde och gödsel planeras ofta noggrant. Vattnet styrs oftare på känsla: hur mycket som finns i dammen, vilket fält som står på tur och om regnet i prognosen verkligen kommer.</p>
<p>Det är där Limna börjar. Vi är ett projekt på LTH som bygger ett beslutsstöd för bevattning, med en <a class="ul" href="../matboj/">mätboj</a> i dammen och en app som väger ihop vatten, markfukt och väder. Bojen är under utveckling, men du kan <a class="ul" href="../app/">testa appen som demo</a>.</p>"""
+ src(LIU_TEKNIK, DRONARE, CROPSAT)),
],
"faq": [
("Vad betyder smart lantbruk?", "Att beslut på gården bygger på mätningar och data från till exempel sensorer, satelliter och maskiner, i stället för bara på erfarenhet och fasta scheman."),
("Vad är skillnaden mellan smart lantbruk och precisionsodling?", "Precisionsodling betyder att anpassa gödsling, växtskydd och bevattning efter variationer inom fältet. Smart lantbruk är ett bredare begrepp som även omfattar djur, vatten, byggnader och ekonomi."),
("Vad är agtech?", "Agtech är en förkortning av agricultural technology och används om teknik och företag som utvecklar lösningar för jordbruket, till exempel sensorer, robotar, programvara och AI."),
("Är smart lantbruk bara för stora gårdar?", "Nej. Satellitbilder, kartor och flera program är gratis och fungerar oavsett areal. Dyr utrustning kräver däremot ofta mer areal eller högre värde per hektar för att betala sig."),
],
"more": ["ai-lantbruk", "app-lantbruk", "precisionsodling", "iot-lantbruk", "smart-bevattning", "kartor-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "precisionsodling",
"title": "Precisionsodling: så fungerar det och stödet | Limna",
"desc": "Precisionsodling i praktiken: markkartering, styrfiler, satellitbilder och precisionsbevattning. Plus villkor och belopp för stödet till precisionsjordbruk.",
"og_title": "Precisionsodling och precisionsjordbruk",
"og_desc": "Tekniken, stödet och var du börjar. Med belopp och villkor för 2026.",
"h1": ("Precisionsodling,", "från karta till fält."),
"h1_plain": "Precisionsodling: tekniken, stödet och var du börjar",
"crumb": "Precisionsodling",
"lead": "Precisionsodling, även kallat precisionsjordbruk, betyder att varje del av fältet får det den behöver. Här är hur det går till, vad som krävs och vilken ersättning du kan söka.",
"img": "ax", "caption": "Samma fält, olika jord. Därför räcker sällan en och samma giva.",
"published": PUB, "modified": PUB,
"about": ["precisionsodling", "precisionsjordbruk", "precisionsbevattning", "styrfil", "markkartering"],
"sections": [
("vad-ar", "Vad är precisionsodling?", """
<p>Ett fält är sällan likadant överallt. Lerhalt, mullhalt, lutning och dränering varierar, och därmed också vad grödan behöver. I precisionsodling mäter man variationen och anpassar kalk, gödsel, utsäde, växtskydd eller vatten efter den, i stället för att ge samma mängd över hela fältet.</p>"""),
("steg", "Så går det till, steg för steg", """
<ul class="dots">
<li><b>Kartlägg jorden.</b> En markkartering visar pH, fosfor och kalium. Digitala kartor visar lerhalt och jordart, se <a class="ul" href="../kartor-lantbruk/">kartor för lantbrukare</a>.</li>
<li><b>Följ grödan.</b> Satellitbilder, drönare eller en sensor på traktorn visar var grödan är tät eller gles.</li>
<li><b>Gör en styrfil.</b> Kartan görs om till en fil som talar om för spridaren hur mycket den ska ge var. Kallas också tilldelningsfil. I CropSAT kan du göra en gratis.</li>
<li><b>Kör med varierad giva.</b> Det kräver GPS och en maskin som kan ta emot filen.</li>
<li><b>Följ upp.</b> Jämför med skördekartan och justera nästa år.</li>
</ul>"""),
("stod", "Stöd för precisionsjordbruk", """
<p>Du som har åkermark kan söka <b>ersättning för precisionsjordbruk – planering</b>. För 2026 är den <b>31,28 euro per hektar</b>, vilket med årets växelkurs blir ungefär 354 kronor. Beloppet bestäms varje höst och ska ligga mellan 20 och 41 euro.</p>
<p>Ersättningen är alltså till för planeringen, inte för att köpa maskiner. För 2026 krävdes bland annat:</p>
<ul class="dots">
<li>en växtodlingsplan med gödslingsplan för alla skiften med åkermark</li>
<li>en växtnäringsbalans från något av de tre senaste åren</li>
<li>en markkartering som är högst tio år gammal, i huvudregel med minst ett jordprov per hektar</li>
<li>analys av flytgödsel, om du sprider sådan</li>
<li>en bevuxen zon runt dräneringsbrunnar med ytvattenintag</li>
<li>minst 4 hektar jordbruksmark i ansökan</li>
</ul>
<p>Du söker i SAM Internet. För 2026 var sista dagen 9 april. Kontrollera datum och villkor för det år du ska söka.</p>"""
+ src(SJV_PREC)),
("bevattning", "Precisionsbevattning", """
<p>Vatten kan också varieras inom fältet, men det är ovanligare. En kanon ger ungefär samma giva över hela draget. Med ramp eller <a class="ul" href="../droppbevattning/">droppbevattning</a> går det att styra noggrannare.</p>
<p>För de flesta ligger den stora vinsten ett steg tidigare: rätt fält, rätt dag och rätt mängd. Det kräver att du vet hur mycket vatten marken håller och hur mycket som är förbrukat. Läs mer i <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a> och <a class="ul" href="../sensorstyrd-bevattning/">sensorstyrd bevattning</a>.</p>"""),
("lonar", "Lönar det sig?", """
<p>Det beror på hur mycket fältet varierar. På ett jämnt fält gör en styrfil liten skillnad. På ett fält med både lera och sand kan den göra stor.</p>
<p>Grunderna måste vara på plats först. Dålig dränering, lågt pH eller brist på fosfor och kalium går inte att lösa med en satellitbild. Börja med markkarteringen, titta på gratis satellitbilder en säsong och investera sedan.</p>"""
+ src(CROPSAT, DSMS)),
("limna", "Var Limna passar in", """
<p>Limna är ett projekt på LTH. Vi arbetar med vattendelen: ett beslutsstöd som väger ihop markfukt, väder och vattnet i dammen och föreslår vilket fält som ska bevattnas först. Det är under utveckling. <a class="ul" href="../app/">Testa demon</a> med en påhittad gård.</p>"""),
],
"faq": [
("Hur mycket är stödet för precisionsjordbruk?", "Ersättningen för precisionsjordbruk – planering är 31,28 euro per hektar åkermark för 2026, ungefär 354 kronor. Beloppet fastställs varje höst och beror på hur många som söker."),
("Vad är en styrfil?", "En fil med en karta som talar om för till exempel gödselspridaren hur stor givan ska vara på varje plats i fältet. Den kallas också tilldelningsfil."),
("Är precisionsodling och precisionsjordbruk samma sak?", "I praktiken ja. Precisionsjordbruk används oftare av myndigheter, till exempel i namnet på Jordbruksverkets ersättning."),
],
"more": ["smart-lantbruk", "kartor-lantbruk", "app-lantbruk", "sensorstyrd-bevattning", "ai-lantbruk", "stod-bevattning"],
},
# ---------------------------------------------------------------------------
{
"slug": "stod-bevattning",
"title": "Stöd för bevattning och bevattningsdamm | Limna",
"desc": "Vilka stöd finns för bevattning i lantbruket? Investeringsstöd för bevattningsdamm med 40 procent, vad som inte ger stöd och hur du söker.",
"og_title": "Stöd och bidrag för bevattning",
"og_desc": "Vad du kan få stöd för, hur mycket och i vilken ordning du gör det.",
"h1": ("Stöd för", "bevattning."),
"h1_plain": "Stöd och bidrag för bevattning och bevattningsdammar",
"crumb": "Stöd för bevattning",
"lead": "Det går att få stöd för en bevattningsdamm, men sällan för bevattningsmaskinen. Här är vad som gäller enligt Jordbruksverket, och ordningen som gör att du inte blir utan pengar.",
"img": "dammrund", "caption": "Dammen kan ge stöd. Rören och kanonen gör det normalt inte.",
"published": PUB, "modified": PUB,
"about": ["investeringsstöd lantbruk", "stöd bevattningsdamm", "bidrag bevattning", "investeringsstöd bevattningsdammar"],
"sections": [
("kort", "Stöden i korthet", """
<div class="tabell"><table>
<thead><tr><th>Stöd</th><th>Andel</th><th>Lägsta utgift</th><th>Tak</th></tr></thead>
<tbody>
<tr><td>Bevattningsdammar</td><td>40 %</td><td>200&nbsp;000 kr</td><td>1,6 miljoner kr per damm</td></tr>
<tr><td>Ökad konkurrenskraft, växthus och odlingstunnlar</td><td>30 %, eller 40 % om du är 40 år eller yngre</td><td>200&nbsp;000 kr</td><td>2,4 miljoner kr på tre år i södra Sverige</td></tr>
</tbody></table></div>
<p>I Norrbotten, Västerbotten, Jämtland och Västernorrland är andelen i stödet för ökad konkurrenskraft tio procentenheter högre, och taket är högre. Uppgifterna är kontrollerade hos Jordbruksverket i december 2026.</p>"""),
("damm", "Investeringsstöd för bevattningsdamm", """
<p>Stödet gäller dammar som lagrar vatten under vinterhalvåret så att du kan bevattna under odlingssäsongen.</p>
<p><b>Det här kan ge stöd:</b></p>
<ul class="dots">
<li>anläggning av dammen, med material och entreprenad</li>
<li>projektering</li>
<li>fasta anordningar som leder in vatten, leder bort överskott och reglerar nivån i dammen</li>
</ul>
<p><b>Det här ger inte stöd:</b></p>
<ul class="dots">
<li>rörledningar och annat som mest används för att ta ut vatten till bevattningen</li>
<li>avgifter till myndigheter och domstolar</li>
<li>eget arbete, egen personal och eget material</li>
</ul>"""),
("villkor", "Tre villkor många missar", """
<ul class="dots">
<li><b>Vänta med att betala.</b> Bara utgifter med faktura och betalning från den dag ansökan kom in räknas.</li>
<li><b>Vattenuttaget först.</b> Uttaget som fyller dammen ska vara anmält eller godkänt av domstol innan stödet kan beslutas. Se <a class="ul" href="../anlagga-bevattningsdamm/">Anlägga en bevattningsdamm</a>.</li>
<li><b>Uttaget ska mätas.</b> Anläggningen ska ha en fast monterad vattenmätare som summerar hur mycket som används. Läs om <a class="ul" href="../egenkontroll-vattenuttag/">egenkontroll av vattenuttag</a>.</li>
</ul>
<p>Investeringen ska dessutom finnas kvar i minst fem år efter slututbetalningen.</p>"""),
("maskin", "Kan man få stöd för en bevattningsmaskin?", """
<p>Normalt inte. Stödet för ökad konkurrenskraft gäller mark och byggnader, och konventionella fältmaskiner är undantagna. Bevattning nämns bara som en del av växthus och odlingstunnlar.</p>
<p>Det finns en öppning för <b>ny teknik</b> som möjliggör innovativa och hållbara produktionssystem, med 40 procent i stöd. Tekniken får då inte ha funnits på den svenska marknaden i mer än fem år. Om sensorer eller styrning av bevattning räknas dit avgör länsstyrelsen, så fråga innan du köper.</p>"""),
("sa-soker", "Så söker du, i rätt ordning", """
<ul class="dots">
<li><b>1. Räkna på behovet.</b> Hur många kubikmeter behöver du? Använd <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a>.</li>
<li><b>2. Prata med länsstyrelsen.</b> De handlägger stödet och vet hur mycket pengar som finns kvar i länet.</li>
<li><b>3. Ordna vattenuttaget.</b> Anmälan eller tillstånd tar tid.</li>
<li><b>4. Ta in offerter och ansök</b> i Jordbruksverkets e-tjänst.</li>
<li><b>5. Vänta på beslut.</b> Handläggningen tar ungefär fem månader för dammstödet, och ofullständiga ansökningar tar längre tid.</li>
</ul>
<p>Planerar du för nästa säsong är vintern rätt tid att börja.</p>"""
+ src(SJV_DAMM, SJV_KONK)),
("limna", "Mät det du bygger", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som visar hur mycket vatten som finns kvar i dammen, och en app som räknar om det till givor. Vi söker gårdar som vill testa 2027.</p>"""),
],
"faq": [
("Hur mycket stöd kan man få för en bevattningsdamm?", "40 procent av de utgifter som ger rätt till stöd, högst 1 600 000 kronor per damm. Utgifterna måste vara minst 200 000 kronor."),
("Finns det bidrag för bevattningsutrustning?", "Normalt inte för kanoner, pumpar och ledningar på friland. Bevattning kan ingå när du bygger växthus eller odlingstunnlar. Fråga länsstyrelsen om stödet för ny teknik kan passa."),
("Hur lång tid tar det att få beslut?", "Ungefär fem månader för stödet till bevattningsdammar enligt Jordbruksverket, räknat från att ansökan skickats in. Ofullständiga ansökningar tar längre tid."),
],
"more": ["anlagga-bevattningsdamm", "egenkontroll-vattenuttag", "bevattningskalkylator", "bevattningsmaskin", "precisionsodling", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattningsmaskin",
"title": "Bevattningsmaskin för lantbruk: räkna ut rätt storlek | Limna",
"desc": "Vilken bevattningsmaskin behöver du? Räkna ut kapacitet i kubikmeter per timme, pump, slang och energi, och vad du ska kolla på en begagnad maskin.",
"og_title": "Bevattningsmaskin för lantbruk",
"og_desc": "Räkna ut kapaciteten du behöver innan du ringer säljaren.",
"h1": ("Bevattningsmaskin,", "i rätt storlek."),
"h1_plain": "Bevattningsmaskin för lantbruk: kapacitet, pump och energi",
"crumb": "Bevattningsmaskin",
"lead": "Det vanligaste felet är inte fel märke, utan fel kapacitet. Räkna ut hur mycket vatten du behöver per timme innan du jämför bevattningsmaskiner.",
"img": "spridare", "caption": "Maskinen ska hinna runt innan det första fältet är torrt igen.",
"published": PUB, "modified": PUB,
"about": ["bevattningsmaskin", "bevattningssystem lantbruk", "bevattningspump lantbruk", "bevattningskanon"],
"sections": [
("rakna", "Räkna ut kapaciteten", """
<p>Fyll i din areal och hur många timmar per dygn du realistiskt kan köra.</p>""" + KAPACITET),
("behov", "Hur mycket ska du räkna med?", """
<ul class="dots">
<li><b>Värdefulla grödor på lätt jord:</b> minst 5 mm per dygn, alltså 50 kubikmeter per hektar och dygn, enligt Jordbruksverket.</li>
<li><b>Mindre känsliga grödor och jordar som håller mer vatten:</b> 3 till 4 mm per dygn kan räcka.</li>
<li><b>Drifttiden:</b> räkna bort flytt, blåst och strul. Att flytta en maskin med kanon tar runt 30 minuter, med ramp runt 45.</li>
</ul>
<div class="ex"><b>Exempel.</b> 20 hektar med 4 mm per dygn är 800 kubikmeter. Kör du 16 timmar per dygn behövs 50 kubikmeter i timmen. Hinner du bara köra 10 timmar behövs 80, och då måste både pump och rör vara större.</div>"""
+ src(JV, LUOKO)),
("storlek", "Vanliga storlekar", """
<p>Bevattningsmaskiner finns från ungefär 0,5 hektar per dygn upp till omkring 8. Vattenbehovet är då mellan 5 och 80 kubikmeter i timmen. En kanon bevattnar ofta ett stråk som är 40 till 80 meter brett.</p>
<p>Slangens längd ska passa dina fält, och dess diameter ska passa flödet. En för klen slang äter tryck, och det betalar du för i energi varje timme.</p>"""),
("pump", "Pump: el eller diesel?", """
<p>Pumpen ska klara både flödet och trycket. Trycket går åt till tre saker: kanonens munstycke, friktionen i rör och slang, och höjdskillnaden mellan vattnet och fältet. Tio meters höjd kostar ungefär 1 bar.</p>
<ul class="dots">
<li><b>El</b> är billigare i drift och kräver mindre tillsyn, men du behöver en tillräcklig anslutning vid vattnet.</li>
<li><b>Diesel eller traktor</b> är flexibelt och lägre i inköp om traktorn redan finns, men dyrare per timme.</li>
<li><b>Frekvensstyrning</b> av en elpump kan sänka förbrukningen när du kör färre maskiner eller byter från kanon till ramp.</li>
</ul>
<div class="ex"><b>Räkneexempel för el.</b> Vid 10 bar vid pumpen och 60 procents verkningsgrad går det åt ungefär 0,46 kWh per kubikmeter. En giva på 25 mm över en hektar är 250 kubikmeter, alltså runt 115 kWh. Vår egen uträkning, dina siffror beror på tryck och pump.</div>"""),
("begagnad", "Köpa begagnad bevattningsmaskin", """
<ul class="dots">
<li><b>Slangen.</b> Dyrast att byta. Leta efter veck, skarvar och sprickor, och be att få se den helt utdragen.</li>
<li><b>Upprullningen.</b> Kontrollera att hastigheten är jämn och att automatstoppet fungerar.</li>
<li><b>Turbin och växellåda.</b> Lyssna efter missljud och leta läckage.</li>
<li><b>Munstycken.</b> Slitna munstycken ger ojämn spridning, men är billiga att byta.</li>
<li><b>Provkör med vatten.</b> Helst med det tryck du själv kommer att ha.</li>
<li><b>Köp på vintern.</b> Efterfrågan stiger snabbt när det är torrt.</li>
</ul>"""),
("vatten", "Räcker vattnet?", """
<p>Den största maskinen hjälper inte om dammen är tom i juli. Räkna ut hur många givor du har i <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a>, och kontrollera vad du får ta ut i guiden om <a class="ul" href="../egenkontroll-vattenuttag/">vattenuttag</a>. Är vattnet begränsat kan en ramp eller dropp vara bättre, se <a class="ul" href="../bevattningsmetoder/">jämförelsen mellan metoderna</a>.</p>
<p>Limna är ett projekt på LTH som bygger ett beslutsstöd för den som har fler fält än vatten. I <a class="ul" href="../app/">demo-appen</a> kan du se hur den prioriterar. Vi säljer inga bevattningsmaskiner.</p>"""),
],
"faq": [
("Hur stor bevattningsmaskin behöver jag?", "Multiplicera arealen i hektar med behovet i millimeter per dygn och med 10, och dela med drifttimmarna. 20 hektar, 4 mm och 16 timmar ger 50 kubikmeter i timmen."),
("Hur många hektar hinner en bevattningsmaskin per dygn?", "Från ungefär 0,5 upp till omkring 8 hektar per dygn beroende på storlek, enligt Jordbruksverket."),
("Kan man få stöd för en bevattningsmaskin?", "Normalt inte. Stödet för bevattningsdammar gäller själva dammen, och konventionella fältmaskiner är undantagna i stödet för ökad konkurrenskraft."),
],
"more": ["bevattningsmetoder", "bevattningskalkylator", "nar-ska-man-bevattna", "stod-bevattning", "droppbevattning", "mm-till-kubikmeter"],
},
# ---------------------------------------------------------------------------
{
"slug": "kartor-lantbruk",
"title": "Kartor för lantbrukare: jordart, lerhalt, markfukt | Limna",
"desc": "Gratis kartor för lantbruket: jordartskarta, lerhaltskarta, markfuktighet, grundvattennivåer och satellitbilder. Var de finns och vad de duger till.",
"og_title": "Gratis kartor för lantbrukare",
"og_desc": "Jordart, lerhalt, markfuktighet, grundvatten och satellitbilder på ett ställe.",
"h1": ("Gratis kartor", "för lantbrukare."),
"h1_plain": "Kartor för lantbrukare: jordart, lerhalt, markfuktighet och grundvatten",
"crumb": "Kartor för lantbrukare",
"lead": "Myndigheter och universitet har kartor över din jord, ditt vatten och din gröda. De är gratis, men utspridda. Här är de samlade, med vad de visar och vad de inte duger till.",
"img": "gard", "caption": "Kartan ger en första gissning. Spaden ger svaret.",
"published": PUB, "modified": PUB,
"about": ["jordartskarta", "lerhaltskarta", "markfuktighetskarta", "grundvattennivåer karta", "Digitala åkermarkskartan"],
"sections": [
("oversikt", "Vilken karta svarar på vad?", """
<div class="tabell"><table>
<thead><tr><th>Fråga</th><th>Karta</th><th>Från</th></tr></thead>
<tbody>
<tr><td>Hur mycket ler och sand har fältet?</td><td><a class="ul" href="#lerhalt">Digitala åkermarkskartan</a></td><td>SLU och SGU</td></tr>
<tr><td>Vilken jordart ligger under?</td><td><a class="ul" href="#jordart">Jordartskartan</a></td><td>SGU</td></tr>
<tr><td>Är det torrare än normalt?</td><td><a class="ul" href="#markfukt">Markfuktighet</a></td><td>SMHI</td></tr>
<tr><td>Hur står grundvattnet?</td><td><a class="ul" href="#grundvatten">Grundvattennivåer</a></td><td>SGU</td></tr>
<tr><td>Var växer grödan sämre?</td><td><a class="ul" href="#satellit">CropSAT</a></td><td>Greppa Näringen, Dataväxt</td></tr>
</tbody></table></div>"""),
("lerhalt", "Lerhaltskarta: Digitala åkermarkskartan", """
<p>Visar beräknad halt av ler, sand och organiskt material i matjorden, 0 till 20 cm, för jordbruksmark från Skåne till Gävleborg. Versionen från 2025 har rutor på 20 × 20 meter och ersätter den från 2019, som hade 50 × 50 meter.</p>
<p><b>Bra till:</b> att se hur ett fält varierar, välja plats för jordprov eller <a class="ul" href="../markfuktsensor/">markfuktsensor</a>, och uppskatta hur mycket vatten jorden håller.</p>
<p><b>Se upp med:</b> värdena är modellerade och kan avvika tydligt från ett riktigt jordprov. Mullhalten är särskilt osäker. SLU rekommenderar att jämföra med egna analyser.</p>"""),
("jordart", "Jordartskarta från SGU", """
<p>SGU:s kartvisare visar jordarternas utbredning i Sverige, till exempel morän, lera, isälvssediment och torv. Den beskriver jorden geologiskt, inte matjorden du brukar.</p>
<p><b>Bra till:</b> att bedöma om en damm kan hålla tätt, eller var en brunn kan ge vatten. <b>Räcker inte till:</b> att besluta. Gräv provgropar innan du <a class="ul" href="../anlagga-bevattningsdamm/">anlägger en damm</a>.</p>"""),
("markfukt", "Markfuktighetskarta från SMHI", """
<p>Visar om det finns mer eller mindre vatten för växterna än vad som är normalt för just den dagen, jämfört med 1981 till 2010. "Under normalt" betyder torrare än tre fjärdedelar av åren.</p>
<p><b>Bra till:</b> att se om torkan är på väg i din del av landet. <b>Räcker inte till:</b> att avgöra om ett visst fält ska bevattnas i dag. Kartan är en modell och känner inte till dina givor. Där behövs en sensor eller en <a class="ul" href="../nar-ska-man-bevattna/">vattenbalans</a>.</p>
<p>Blanda inte ihop den med markfuktighetskartorna för skogsbruk. De visar var marken brukar vara blöt på grund av terrängen, inte hur det är just nu.</p>"""),
("grundvatten", "Grundvattennivåer på karta", """
<p>SGU uppdaterar sina kartor varje tisdag klockan 12. Du kan välja små eller stora grundvattenmagasin och se avvikelsen från det normala för årstiden. Små magasin reagerar snabbt på regn, stora långsamt.</p>
<p><b>Bra till:</b> att förstå på våren om det finns risk för vattenbrist och uttagsbegränsningar. Läs mer i <a class="ul" href="../torka-lantbruk/">Torka och vattenbrist</a>. För din egen brunn behöver du <a class="ul" href="../mata-vattenniva/">mäta nivån själv</a>.</p>"""),
("satellit", "Satellitbilder: CropSAT", """
<p>Visar variationen i biomassa. Vid klart väder kommer nya bilder ungefär två dagar av fem. Du kan göra en behovskarta för kväve och ladda ner en tilldelningsfil. Mer om det i <a class="ul" href="../precisionsodling/">precisionsodling</a>.</p>"""),
("ihop", "Lägg kartorna ovanpå varandra", """
<p>En karta visar en skillnad. Två kartor kan förklara den. Om grödan alltid är gles där lerhalten är låg är det troligen vattnet som tar slut först. Då kan det löna sig att bevattna den delen tidigare.</p>
<p>I appen vi bygger i Limna, ett projekt på LTH, hämtas jordarten från SGU och prognosen från SMHI när du lägger in din gård. <a class="ul" href="../app/">Testa demon</a>.</p>"""
+ src(DSMS, SGU_KART, SMHI_MARK, SGU_GV, CROPSAT)),
],
"faq": [
("Var hittar jag en lerhaltskarta?", "Digitala åkermarkskartan från SLU och SGU visar beräknad lerhalt i matjorden för jordbruksmark från Skåne till Gävleborgs län. Versionen från 2025 har en upplösning på 20 gånger 20 meter."),
("Hur ofta uppdateras kartan över grundvattennivåer?", "SGU uppdaterar kartorna över aktuella grundvattennivåer varje tisdag klockan 12."),
("Visar SMHI:s markfuktighetskarta om jag ska bevattna?", "Nej. Den visar om området är torrare eller blötare än normalt. För ett enskilt fält behövs en markfuktsensor eller en egen vattenbalans, eftersom kartan inte känner till hur du har bevattnat."),
],
"more": ["precisionsodling", "markfuktsensor", "torka-lantbruk", "app-lantbruk", "mata-vattenniva", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "mm-till-kubikmeter",
"title": "Räkna om mm till liter och kubikmeter per hektar | Limna",
"desc": "Hur mycket är 1 mm regn? Räkna om millimeter till liter och kubikmeter per hektar direkt på sidan. Med tabell för vanliga givor och arealer.",
"og_title": "Millimeter till kubikmeter per hektar",
"og_desc": "1 mm är 1 liter per kvadratmeter och 10 kubikmeter per hektar. Räkna direkt.",
"h1": ("Millimeter till", "kubikmeter."),
"h1_plain": "Räkna om millimeter till liter och kubikmeter per hektar",
"crumb": "Millimeter till kubikmeter",
"lead": "1 mm regn är 1 liter per kvadratmeter, eller 10 kubikmeter per hektar. Räkna om din egen siffra här.",
"img": "droppar", "caption": "En millimeter låter lite. Över tio hektar är det hundra kubikmeter.",
"published": PUB, "modified": PUB,
"about": ["nederbörd mm", "mm till liter", "kubikmeter per hektar", "bevattningsgiva"],
"sections": [
("rakna", "Räkna om", OMVANDLA),
("tabell", "Tabell: mm till kubikmeter", """
<div class="tabell"><table>
<thead><tr><th>Mängd</th><th>1 ha</th><th>5 ha</th><th>10 ha</th><th>20 ha</th></tr></thead>
<tbody>
<tr><td>1 mm</td><td>10 m³</td><td>50 m³</td><td>100 m³</td><td>200 m³</td></tr>
<tr><td>5 mm</td><td>50 m³</td><td>250 m³</td><td>500 m³</td><td>1&nbsp;000 m³</td></tr>
<tr><td>10 mm</td><td>100 m³</td><td>500 m³</td><td>1&nbsp;000 m³</td><td>2&nbsp;000 m³</td></tr>
<tr><td>20 mm</td><td>200 m³</td><td>1&nbsp;000 m³</td><td>2&nbsp;000 m³</td><td>4&nbsp;000 m³</td></tr>
<tr><td>25 mm</td><td>250 m³</td><td>1&nbsp;250 m³</td><td>2&nbsp;500 m³</td><td>5&nbsp;000 m³</td></tr>
<tr><td>30 mm</td><td>300 m³</td><td>1&nbsp;500 m³</td><td>3&nbsp;000 m³</td><td>6&nbsp;000 m³</td></tr>
</tbody></table></div>"""),
("varfor", "Varför stämmer det?", """
<p>En millimeter vatten över en kvadratmeter är 0,001 m × 1 m² = 0,001 m³, alltså en liter. En hektar är 10&nbsp;000 kvadratmeter, så det blir 10&nbsp;000 liter eller 10 kubikmeter.</p>
<ul class="dots">
<li><b>mm till m³ per hektar:</b> multiplicera med 10.</li>
<li><b>m³ per hektar till mm:</b> dela med 10.</li>
<li><b>1 kubikmeter</b> = 1&nbsp;000 liter.</li>
<li><b>1 hektar</b> = 10&nbsp;000 m² = ungefär 2 tunnland.</li>
</ul>"""),
("giva", "Hur många mm gav maskinen?", """
<p>Vet du flödet kan du räkna baklänges: dela kubikmeterna med arealen i hektar och sedan med 10.</p>
<div class="ex"><b>Exempel.</b> Maskinen gav 40 kubikmeter i timmen i 10 timmar, alltså 400 kubikmeter. Fältet är 1,6 hektar. 400 ÷ 1,6 ÷ 10 = 25 mm. Lite försvinner på vägen, så det grödan får är mindre.</div>
<p>Säkrast är att ställa ut några regnmätare i draget och jämföra.</p>"""),
("vidare", "Räkna vidare", """
<ul class="dots">
<li><a class="ul" href="../bevattningskalkylator/">Hur många givor räcker dammen till?</a></li>
<li><a class="ul" href="../bevattningsmaskin/">Hur stor bevattningsmaskin behövs?</a></li>
<li><a class="ul" href="../nar-ska-man-bevattna/">Hur stor ska givan vara?</a></li>
</ul>
<p>Sidan är gjord av Limna, ett projekt på LTH som bygger ett beslutsstöd för bevattning. I <a class="ul" href="../app/">demo-appen</a> görs omräkningen åt dig.</p>"""),
],
"faq": [
("Hur många liter är 1 mm regn?", "1 mm regn är 1 liter per kvadratmeter. På en hektar blir det 10 000 liter, eller 10 kubikmeter."),
("Hur många kubikmeter är 20 mm på en hektar?", "200 kubikmeter. Multiplicera millimeter med 10 för att få kubikmeter per hektar."),
("Hur många kvadratmeter är en hektar?", "En hektar är 10 000 kvadratmeter, till exempel en yta på 100 gånger 100 meter."),
],
"more": ["bevattningskalkylator", "bevattningsmaskin", "nar-ska-man-bevattna", "mata-vattenniva", "bevattningsdamm", "app-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "mata-vattenniva",
"title": "Mäta vattennivå i damm, brunn och tank: metoder | Limna",
"desc": "Så mäter du vattennivån i en damm, grävd brunn, borrad brunn eller tank. Lod, pegel, trycksensor, ultraljud och radar, och hur du räknar om till liter.",
"og_title": "Mäta vattennivå i damm, brunn och tank",
"og_desc": "Från snöre med lod till trycksensor, och hur du räknar om nivån till liter.",
"h1": ("Mäta vattennivå", "i damm och brunn."),
"h1_plain": "Mäta vattennivå i damm, brunn och tank",
"crumb": "Mäta vattennivå",
"lead": "Du kan mäta en vattennivå med ett snöre eller med en sensor som skickar värdet till mobilen. Här är metoderna, vad de passar till och hur du räknar om nivån till liter.",
"img": "dammbrygga", "caption": "Nivån är lätt att mäta. Det svåra är att göra det varje dag.",
"published": PUB, "modified": PUB,
"about": ["mäta vattennivå", "vattennivåmätare", "nivåmätare brunn", "mäta vattendjup"],
"sections": [
("metoder", "Metoderna jämförda", """
<div class="tabell"><table>
<thead><tr><th>Metod</th><th>Passar</th><th>Tänk på</th></tr></thead>
<tbody>
<tr><td>Lod på snöre eller måttband</td><td>Brunn, vattendjup från båt</td><td>Billigt, men du måste vara där</td></tr>
<tr><td>Pegel (graderad stolpe)</td><td>Damm, sjö</td><td>Avläses på håll, kan rubbas av is</td></tr>
<tr><td>Trycksensor</td><td>Brunn, damm, tank</td><td>Exakt, men lufttrycket måste räknas bort</td></tr>
<tr><td>Ultraljud eller radar</td><td>Tank, damm med fast punkt ovanför</td><td>Rör inte vattnet, störs av skum och växter</td></tr>
<tr><td>Mätboj</td><td>Damm</td><td>Kan mäta vattenkvalitet samtidigt</td></tr>
</tbody></table></div>"""),
("damm", "Mäta vattennivån i en damm", """
<p>Börja med en pegel. Slå ner en stolpe med centimetermarkering på en plats du ser från kanten, och skriv upp värdet när dammen är full. Läs av samma tid varje gång, helst när det inte blåser.</p>
<p>För att veta hur mycket vatten nivån motsvarar behöver du dammens yta. 1 centimeter på 5&nbsp;000 kvadratmeter är 50 kubikmeter. Eftersom kanterna lutar blir ytan mindre när nivån sjunker. Räkna vidare i <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a>.</p>"""),
("djup", "Mäta vattendjup och räkna ut volymen", """
<p>Vet du inte hur djup dammen är? Ro ut med ett lod, ett snöre med vikt och en markering varje halvmeter, eller använd ett ekolod för fiske. Mät i ett rutnät, till exempel var tionde meter, och skriv upp djupen.</p>
<p>Medeldjupet gånger ytan ger ungefärlig volym. Ta med nollorna vid kanten i medelvärdet, annars överskattar du.</p>"""),
("gravd", "Grävd brunn", """
<p>Sänk ett måttband med en vikt tills den når vattnet och läs av avståndet till brunnskanten. Mät från samma punkt varje gång. Dra bort från brunnens djup, så har du vattenpelaren.</p>
<div class="ex"><b>Liter i en grävd brunn.</b> I en rund brunn med 1 meters innerdiameter är varje decimeter vatten ungefär 79 liter. Två meter vatten är alltså runt 1&nbsp;570 liter.</div>
<p>Gå aldrig ner i en brunn för att mäta. Luften kan sakna syre.</p>"""),
("borrad", "Borrad brunn", """
<p>Här är det trångt mellan pumprör och vägg, och ett måttband fastnar lätt. Vanligast är ett ljus- eller ljudlod, en kabel som signalerar när spetsen når vattnet, eller en trycksensor som sitter kvar i brunnen. Ta hjälp av en brunnsborrare om du är osäker.</p>
<p>Mät både när pumpen har vilat och när den går. Skillnaden visar hur mycket brunnen sänks av uttaget. Hur grundvattnet står i ditt område ser du på <a class="ul" href="../kartor-lantbruk/">SGU:s kartor</a>.</p>"""),
("tank", "Tank och cistern", """
<p>En genomskinlig slang på utsidan, ansluten i botten, visar nivån utan elektronik. Vill du ha värdet i mobilen är en ultraljudsgivare i locket eller en trycksensor i botten vanligast. Tio centimeter vatten ger ungefär 1 kPa.</p>"""),
("automatiskt", "När lönar sig automatisk mätning?", """
<p>När nivån ändras snabbt, när det är långt dit eller när du behöver kunna visa siffrorna i efterhand, till exempel för <a class="ul" href="../egenkontroll-vattenuttag/">egenkontroll av vattenuttag</a>. En nivå som loggas varje kvart visar också läckage, som är svåra att se med en avläsning i veckan.</p>
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som ska mäta nivå, temperatur och vattenkvalitet i bevattningsdammar och visa det i en app. Den är under utveckling. <a class="ul" href="../app/">Se demon</a>.</p>"""),
],
"faq": [
("Hur mäter man vattennivån i en grävd brunn?", "Sänk ett måttband med vikt tills den når vattenytan och läs av avståndet till brunnskanten. Mät från samma punkt varje gång, så att värdena går att jämföra."),
("Hur mäter man vattendjup i en damm?", "Med ett lod, alltså ett snöre med vikt och markeringar, eller med ett ekolod. Mät på flera ställen i ett rutnät och räkna ut medeldjupet."),
("Hur många liter vatten finns det i brunnen?", "För en rund brunn: radien i meter gånger sig själv, gånger 3,14, gånger vattendjupet i meter, gånger 1 000. En brunn med 1 meters diameter och 2 meter vatten rymmer ungefär 1 570 liter."),
],
"more": ["bevattningsdamm", "matboj", "bevattningskalkylator", "kartor-lantbruk", "egenkontroll-vattenuttag", "mm-till-kubikmeter"],
},
]
