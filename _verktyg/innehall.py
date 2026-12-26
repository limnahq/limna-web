# Texterna till guidesidorna. Håll påståendena ärliga: bojen är inte färdig,
# ingen design är bestämd, och Limna säljer inte AI.
PUB = "2026-12-09"

SIDOR = [
# ---------------------------------------------------------------------------
{
"slug": "sensorstyrd-bevattning",
"title": "Sensorstyrd bevattning: så styr du bevattningen med sensorer | Limna",
"desc": "Sensorstyrd bevattning (sensorbevattning) i lantbruket: markfuktsensorer, väderdata och dammens nivå. Så fungerar det, vad det kostar och hur du börjar.",
"og_title": "Sensorstyrd bevattning i lantbruket",
"og_desc": "Bevattna efter mätvärden från fältet och dammen, inte efter schema eller känsla.",
"h1": ("Sensorstyrd bevattning,", "steg för steg."),
"h1_plain": "Sensorstyrd bevattning i lantbruket",
"crumb": "Sensorstyrd bevattning",
"lead": "Sensorstyrd bevattning betyder att mätvärden från fältet och vattenkällan avgör när, var och hur mycket du bevattnar. Här går vi igenom vilka sensorer som behövs, hur besluten tas och var de flesta börjar.",
"img": "droppar", "caption": "Rätt mängd vatten vid rätt tidpunkt, och vetskap om hur mycket som finns kvar.",
"published": PUB, "modified": PUB,
"about": ["sensorstyrd bevattning", "sensorbevattning", "bevattningsstyrning", "markfuktsensor"],
"sections": [
("vad-ar", "Vad är sensorstyrd bevattning?", """
<p>Sensorstyrd bevattning, ibland kallad sensorbevattning eller behovsstyrd bevattning, är när beslutet att bevattna bygger på mätningar i stället för på ett fast schema. Sensorer i fältet mäter hur mycket vatten som finns i marken, och den informationen avgör när nästa giva behövs.</p>
<p>Det låter självklart, men i praktiken bevattnar många fortfarande efter kalendern, efter grannens kanon eller efter hur jorden ser ut i ytan. Det fungerar ofta, men det är lätt att bevattna för tidigt, för sent eller på fel skifte.</p>"""),
("delar", "Tre saker som behöver mätas", """
<p>En fungerande sensorstyrd bevattning brukar bygga på tre typer av data:</p>
<ul class="dots">
<li><b>Markfukten i fältet.</b> Hur mycket vatten rötterna har tillgång till just nu. Det mäts med <a class="ul" href="../markfuktsensor/">markfuktsensorer</a> på ett eller flera djup.</li>
<li><b>Vädret de närmaste dagarna.</b> Väntat regn, temperatur och vind. Det avgör hur fort marken torkar och om det lönar sig att vänta.</li>
<li><b>Vattnet du har att ta av.</b> Nivån i <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a> eller hur mycket du får ta ur vattendraget. Utan den siffran går det inte att planera mer än några dagar framåt.</li>
</ul>
<p>Den tredje punkten glöms ofta bort. De flesta system för sensorstyrd bevattning handlar bara om fältet, men den som bevattnar från en damm vet att det är vattnet som tar slut först.</p>"""),
("beslut", "Från mätvärde till beslut", """
<p>Sensorerna ger siffror. För att de ska bli beslut behövs en gräns: vid vilken markfukt ska du börja bevattna på just det här skiftet? Gränsen beror på jordart och gröda, och den brukar sättas så att grödan aldrig hinner få torkstress.</p>
<p>När markfukten närmar sig gränsen tittar du på prognosen. Väntas rejält med regn kan du vänta. Annars planerar du in en giva, och räknar ut om dammen räcker för de skiften som står på tur.</p>
<div class="ex"><b>Exempel.</b> Två skiften närmar sig gränsen samma vecka, men dammen räcker bara till en full giva. Med markfukten framför dig kan du välja det skifte där grödan har mest att förlora, i stället för det som råkar ligga närmast.</div>"""),
("automatisk", "Måste bevattningen vara automatisk?", """
<p>Nej. Sensorstyrd betyder inte att sensorerna startar pumpen själva. Fullt automatisk styrning är vanligast i växthus och i droppbevattning av frukt och grönsaker. På friland, där bevattningen ofta görs med kanon eller ramp, är det vanligare att sensorerna ger underlaget och att lantbrukaren tar beslutet.</p>
<p>Att börja med beslutsstöd är också lättare. Du lär dig hur dina fält beter sig innan du lämnar över något till en automatik.</p>"""),
("komma-igang", "Så kommer du igång", """
<ul class="dots">
<li><b>Börja med ett eller två skiften.</b> Välj dem där bevattningen kostar mest eller där vattnet oftast tar slut.</li>
<li><b>Placera sensorerna på typiska ställen.</b> Inte i den torraste svackan och inte vid dammen. Läs mer om <a class="ul" href="../markfuktsensor/">placering av markfuktsensorer</a>.</li>
<li><b>Jämför med det du redan gör.</b> Följ värdena en säsong bredvid din vanliga bevattning och se när de skiljer sig.</li>
<li><b>Lägg till vattenkällan.</b> Mät nivån i dammen så att du vet hur många givor som finns kvar.</li>
</ul>"""),
("limna", "Så tänker vi på Limna", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> för bevattningsdammen och en app som samlar dammens nivå och vattenkvalitet, markfukten från fälten och väderprognosen på ett ställe. Tanken är att appen ska föreslå när och var det är dags att bevattna, och visa hur många givor dammen räcker till.</p>
<p>Bojen är under utveckling. Du kan redan <a class="ul" href="../app/">testa demo-appen</a> med en påhittad gård.</p>"""),
],
"faq": [
("Vad är skillnaden mellan sensorstyrd och smart bevattning?", "Orden används ofta om samma sak. Sensorstyrd bevattning betonar att besluten bygger på sensorer i fältet. Smart bevattning är ett bredare begrepp som även kan omfatta väderprognoser, appar och automatik."),
("Hur många markfuktsensorer behövs?", "Det beror på hur olika skiftena är. Ett vanligt upplägg är minst en mätpunkt per skifte med samma jordart och gröda, gärna med givare på två djup."),
("Lönar sig sensorstyrd bevattning?", "Det beror på hur mycket bevattningen kostar dig i el, diesel och arbetstid, och hur ofta vattnet tar slut. Störst nytta brukar det göra där vattnet är begränsat och grödan är känslig för torka."),
],
"more": ["markfuktsensor", "nar-ska-man-bevattna", "bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "markfuktsensor",
"title": "Markfuktsensor: typer, placering och gränsvärden | Limna",
"desc": "Allt om markfuktsensorer för bevattning: kapacitiva givare, tensiometrar och TDR. Var och hur djupt de ska sitta, och hur du sätter gränsen för bevattning.",
"og_title": "Markfuktsensorer för bevattning",
"og_desc": "Vilka typer som finns, var de ska sitta och hur du läser värdena.",
"h1": ("Markfuktsensorn,", "och vad den säger."),
"h1_plain": "Markfuktsensorer för bevattning",
"crumb": "Markfuktsensorer",
"lead": "En markfuktsensor mäter hur mycket vatten som finns i jorden där rötterna är. Det är grunden för sensorstyrd bevattning. Här är de vanligaste typerna, hur du placerar dem och hur du tolkar värdena.",
"img": "majs", "caption": "Ytan kan vara torr medan det finns gott om vatten längre ner, och tvärtom.",
"published": PUB, "modified": PUB,
"about": ["markfuktsensor", "jordfuktighet", "tensiometer", "fuktgivare"],
"sections": [
("vad-mater", "Vad mäter en markfuktsensor?", """
<p>Markfuktsensorer, även kallade fuktgivare eller jordfuktighetssensorer, mäter antingen <b>hur mycket vatten</b> som finns i jorden eller <b>hur hårt jorden håller fast vattnet</b>. Det första anges som volymprocent vatten. Det andra kallas vattenpotential eller marktension och anges i kilopascal (kPa) eller centibar.</p>
<p>Båda säger något om hur lätt rötterna kommer åt vattnet. Volymprocent är lättare att förstå. Marktension säger mer direkt hur ansträngt grödan har det, eftersom samma volymprocent betyder olika saker i lera och i sand.</p>"""),
("typer", "Vanliga typer av markfuktsensorer", """
<dl>
<dt>Kapacitiva givare</dt><dd>Mäter jordens dielektriska egenskaper, som ändras med vatteninnehållet. De är billiga, tåliga och vanligast i trådlösa system. De behöver kalibreras mot jordarten för att visa exakta värden, men visar förändringar bra även utan det.</dd>
<dt>TDR och FDR</dt><dd>Bygger på samma princip men med noggrannare elektronik. De är dyrare och används ofta i forskning och i odlingar där precision är viktig.</dd>
<dt>Tensiometrar</dt><dd>Ett rör med vatten och en porös keramisk spets som mäter marktensionen direkt. De ger ett tydligt mått på hur svårt grödan har att ta upp vatten, men kräver skötsel och fungerar bäst i fuktigare jordar.</dd>
<dt>Gipsblock och granulära givare</dt><dd>Billiga givare som mäter motstånd. Enkla och robusta, men långsammare och mindre noggranna.</dd>
</dl>"""),
("placering", "Var ska sensorn sitta?", """
<ul class="dots">
<li><b>I rotzonen.</b> Givaren ska sitta där huvuddelen av rötterna finns. För många lantbruksgrödor betyder det 20 till 40 cm djup.</li>
<li><b>På två djup.</b> En grund och en djupare givare visar om vattnet från en giva når ner till rötterna, och om du bevattnar mer än jorden kan hålla.</li>
<li><b>På ett typiskt ställe.</b> Undvik svackor, vändtegar, körspår och kanter. Välj en plats som representerar det mesta av skiftet.</li>
<li><b>En per jordart.</b> Har skiftet tydligt olika jordar, till exempel sand och lera, behöver de var sin mätpunkt.</li>
<li><b>God kontakt med jorden.</b> Luftfickor runt givaren ger fel värden. Packa jorden försiktigt när du installerar.</li>
</ul>"""),
("gransvarde", "När ska du börja bevattna?", """
<p>Jorden kan bara hålla en viss mängd växttillgängligt vatten, från fältkapacitet (full) ner till vissningsgränsen (där grödan inte längre kan ta upp vatten). Ett vanligt råd är att bevattna innan ungefär hälften av det växttillgängliga vattnet är förbrukat, och tidigare för känsliga grödor som potatis och grönsaker.</p>
<p>Var gränsen hamnar i sensorns siffror beror på jordarten. Det enklaste sättet att hitta den är att följa sensorn under en säsong och notera var värdet låg när grödan började visa tecken på torka. Rådgivare och sensorleverantörer har ofta riktvärden för olika jordar.</p>
<p>Läs mer om hur stor givan ska vara i guiden <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a></p>"""),
("data", "Från sensor till mobilen", """
<p>Moderna markfuktsensorer är ofta trådlösa och skickar mätvärden flera gånger i timmen. Värdena hamnar i en app där du ser kurvan över tid. Det är kurvan som är intressant: hur fort marken torkar efter en giva, och hur mycket ett regn faktiskt gav.</p>
<p>I Limnas <a class="ul" href="../app/">demo-app</a> visas markfukten bredvid nivån i <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a> och väderprognosen, så att du ser både behovet och hur mycket vatten som finns.</p>"""),
],
"faq": [
("Hur djupt ska en markfuktsensor sitta?", "Där huvuddelen av rötterna finns, för många grödor 20 till 40 cm. Med två givare, till exempel på 20 och 40 cm, ser du också om vattnet når ner."),
("Vad kostar en markfuktsensor?", "Från några hundralappar för enkla kapacitiva givare till flera tusen kronor för trådlösa givare med flera djup och abonnemang. Professionella TDR-givare kostar mer."),
("Behöver sensorn kalibreras?", "För exakta volymprocent ja, mot jordarten. För att se när marken torkar och när en giva nått ner räcker ofta okalibrerade värden, eftersom det är förändringen som är intressant."),
],
"more": ["sensorstyrd-bevattning", "iot-lantbruk", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "nar-ska-man-bevattna",
"title": "När ska man bevattna? Bevattningsbehov och givor i mm | Limna",
"desc": "Så räknar du ut bevattningsbehovet: millimeter, kubikmeter och hektar, hur stor givan ska vara och hur många givor dammen räcker till. Med räkneexempel.",
"og_title": "När ska man bevattna?",
"og_desc": "Bevattningsbehov, givor i millimeter och vad det kostar i dammen. Med räkneexempel.",
"h1": ("När ska man", "bevattna?"),
"h1_plain": "När ska man bevattna? Bevattningsbehov och givor",
"crumb": "När ska man bevattna?",
"lead": "Bevattningsbehovet styrs av grödan, jorden och vädret. Här är grunderna, och hur du räknar om millimeter på fältet till kubikmeter ur dammen.",
"img": "ax", "caption": "Torkan kommer ofta när grödan behöver vattnet som mest.",
"published": PUB, "modified": PUB,
"about": ["bevattningsbehov", "bevattning", "bevattningsplan", "vattenbalans"],
"sections": [
("behov", "Vad styr bevattningsbehovet?", """
<p>En gröda behöver vatten för att växa och för att kyla sig. Hur mycket som går åt beror framför allt på tre saker:</p>
<ul class="dots">
<li><b>Grödan och utvecklingsstadiet.</b> Behovet är störst när grödan har mycket blad och sätter skörd, till exempel vid blomning och knölansättning.</li>
<li><b>Vädret.</b> Sol, värme och vind ökar avdunstningen. En varm, blåsig sommardag kan ta flera millimeter vatten från fältet.</li>
<li><b>Jorden.</b> Lerjordar och mulljordar håller mer vatten än sandjordar. På sand tar vattnet slut fortare och givorna behöver vara mindre men tätare.</li>
</ul>"""),
("rakna", "Millimeter, kubikmeter och hektar", """
<p>Bevattning mäts i millimeter, precis som regn. Omräkningen är enkel:</p>
<ul class="dots">
<li><b>1 mm</b> = 1 liter per kvadratmeter</li>
<li><b>1 mm på 1 hektar</b> = 10 kubikmeter</li>
<li><b>25 mm på 1 hektar</b> = 250 kubikmeter</li>
</ul>
<div class="ex"><b>Räkneexempel.</b> Du vill ge 25 mm på 12 hektar <a class="ul" href="../bevattning-potatis/">potatis</a>. Det är 12 × 250 = 3 000 kubikmeter. Har dammen 20 000 kubikmeter användbart vatten räcker den till ungefär sex sådana givor, om inget regn eller tillrinning kommer emellan. Räkna på din egen damm med <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a>.</div>
<p>Därför är nivån i <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a> lika viktig som markfukten. Den säger hur många givor du har kvar att fördela.</p>"""),
("giva", "Hur stor ska givan vara?", """
<p>En giva ska fylla på rotzonen utan att vattnet rinner förbi rötterna. På friland ligger givorna ofta runt 20 till 30 mm. På sandjord blir de mindre, på lerjord kan de vara större.</p>
<p>För stora givor ger ytavrinning och läckage av näring. För små givor blöter bara ytan och avdunstar fort. Med en <a class="ul" href="../markfuktsensor/">markfuktsensor</a> på två djup ser du om vattnet når dit det ska.</p>"""),
("tid", "Vilken tid på dygnet?", """
<p>Mitt på dagen avdunstar en stor del av vattnet innan det når marken, och vinden gör spridningen ojämn. Bevattning tidigt på morgonen, på kvällen eller på natten ger mer vatten i marken för samma mängd ur dammen.</p>"""),
("tecken", "Tecken på att det är för sent", """
<p>Slokande blad mitt på dagen, blad som rullar ihop sig eller en grå ton i beståndet betyder att grödan redan har torkstress. Då har den ofta tappat tillväxt. Målet med <a class="ul" href="../sensorstyrd-bevattning/">sensorstyrd bevattning</a> är att bevattna innan det syns.</p>"""),
("plan", "Gör en bevattningsplan", """
<p>En enkel bevattningsplan inför säsongen tar dig långt:</p>
<ul class="dots">
<li>Vilka skiften och grödor ska bevattnas, och i vilken ordning om vattnet tar slut?</li>
<li>Hur mycket vatten finns i dammen vid säsongsstart, och hur mycket får du ta ut?</li>
<li>Hur många givor räcker det till, och när på säsongen är de viktigast?</li>
<li>Vem kör bevattningen, och hur mycket tid tar en giva per skifte?</li>
</ul>
<p>Det är just den planeringen som Limnas app ska hjälpa till med. Du kan <a class="ul" href="../app/">testa demo-appen</a> redan nu.</p>"""),
],
"faq": [
("Hur mycket vatten är 1 mm bevattning?", "1 mm är 1 liter per kvadratmeter, eller 10 kubikmeter per hektar."),
("Är det bäst att bevattna på morgonen eller kvällen?", "Båda fungerar bättre än mitt på dagen, eftersom mindre vatten avdunstar och vinden ofta är svagare. Morgon har fördelen att bladen torkar upp under dagen, vilket kan minska risken för svampangrepp."),
("Hur vet jag när det är dags att bevattna?", "Säkrast är att mäta markfukten i rotzonen och bevattna innan omkring hälften av det växttillgängliga vattnet är förbrukat. Väderprognosen avgör om det lönar sig att vänta."),
],
"more": ["bevattningskalkylator", "bevattning-potatis", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "anlagga-bevattningsdamm",
"title": "Anlägga bevattningsdamm: tillstånd, stöd och kostnad | Limna",
"desc": "Anlägga en bevattningsdamm? Om vattenuttag och anmälan till länsstyrelsen, investeringsstöd, storlek, kostnad och placering.",
"og_title": "Anlägga en bevattningsdamm",
"og_desc": "Vattenuttag, anmälan, stöd och placering. Det här behöver du veta innan du gräver.",
"h1": ("Anlägga en", "bevattningsdamm."),
"h1_plain": "Anlägga en bevattningsdamm",
"crumb": "Anlägga bevattningsdamm",
"lead": "En bevattningsdamm lagrar vinterns och vårens vatten till sommaren, när vattendragen är låga och grödan behöver det mest. Här är det viktigaste att tänka på innan du gräver.",
"img": "dammrund", "caption": "En damm fylls när det finns gott om vatten, och töms när det behövs.",
"published": PUB, "modified": PUB,
"about": ["bevattningsdamm", "vattenverksamhet", "vattenuttag för bevattning"],
"sections": [
("varfor", "Varför en bevattningsdamm?", """
<p>Torra somrar har blivit vanligare, och samtidigt är det ofta just då som uttag ur vattendrag och grundvatten begränsas. En bevattningsdamm, eller ett bevattningsmagasin, fylls under höst, vinter och vår när det finns överskott av vatten, och används under växtsäsongen.</p>
<p>Länsstyrelserna lyfter dammar som en bra åtgärd just för att de flyttar uttaget till perioder med högt flöde. Flera lantbrukare beskriver den största vinsten som att kunna planera odlingen annorlunda, till exempel med fler vattenkrävande grödor.</p>"""),
("tillstand", "Tillstånd och anmälan för vattenuttag", """
<p>Det är oftast <b>uttaget av vatten</b>, inte själva grävningen, som kräver anmälan eller tillstånd. Uttag av ytvatten och grundvatten för bevattning räknas som vattenverksamhet enligt miljöbalken.</p>
<ul class="dots">
<li><b>Tillstånd</b> söks hos mark- och miljödomstolen och ger den säkraste rätten till vattnet.</li>
<li><b>Anmälan</b> till länsstyrelsen kan räcka för mindre ytvattenuttag. Enligt Länsstyrelsen Skåne gäller det upp till 600 m³ per dygn och 100 000 m³ per år från vattendrag, och upp till 1 000 m³ per dygn och 200 000 m³ per år från andra vattenområden.</li>
<li><b>Husbehov</b> undantas, men bevattning av grödor räknas inte som husbehov.</li>
</ul>
<p>Prata med länsstyrelsen tidigt. Reglerna och tolkningen kan skilja sig mellan län, och de ändras. Den som tar ut vatten ska också följa upp sitt uttag, så kallad <a class="ul" href="../egenkontroll-vattenuttag/">egenkontroll</a>, även utan tillstånd.</p>
<p class="src">Källor: <a class="ul" href="https://www.lansstyrelsen.se/skane/natur-och-landsbygd/mark-och-odling/vattenuttag-for-bevattning.html" rel="noopener">Länsstyrelsen Skåne, Vattenuttag för bevattning</a> och <a class="ul" href="https://www.lansstyrelsen.se/nationellt-innehall/miljo-och-vatten/atgarder-och-verksamheter-i-vatten/vattenverksamhet.html" rel="noopener">Länsstyrelsen, Vattenverksamhet</a>. Kontrollera alltid vad som gäller i ditt län.</p>"""),
("stod", "Investeringsstöd", """
<p>Det finns investeringsstöd för bevattningsdammar via länsstyrelsen. Läs mer i guiden om <a class="ul" href="../stod-bevattning/">stöd för bevattning</a>. Enligt Länsstyrelsen Gotland (december 2025) är stödet oftast 40 procent av de stödberättigande kostnaderna, med ett tak på 1,6 miljoner kronor, och dammen behöver vara klar och betald före utgången av 2028. Själva dammen och projekteringen kan ge stöd, men inte rör, bevattningsutrustning, avgifter eller eget arbete.</p>
<p>Vattenuttaget behöver vara godkänt innan stöd kan beviljas, så börja med tillståndsfrågan.</p>
<p class="src">Källa: <a class="ul" href="https://www.lansstyrelsen.se/gotland/natur-och-landsbygd/landsbygdsaktuellt/landsbygdsnyheter/2025-12-16-anlagga-bevattningsdamm.html" rel="noopener">Länsstyrelsen Gotland, Anlägga bevattningsdamm</a>. Villkoren ändras, kontrollera aktuella regler.</p>"""),
("storlek", "Storlek och kostnad", """
<p>Räkna baklänges från behovet: hur många hektar ska bevattnas, med hur många millimeter under en torr säsong? Varje millimeter på en hektar är 10 kubikmeter. Läs mer i <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a></p>
<p>Kostnaden varierar mycket med jorden och terrängen. Länsstyrelsen Gotland nämner ungefär 2 miljoner kronor för en damm på 100 000 m³ under goda förhållanden, och att en tätduk kan fördubbla kostnaden.</p>"""),
("placering", "Placering och utformning", """
<ul class="dots">
<li><b>Nära fälten och tillrinningen.</b> Korta ledningar sparar pengar, och dammen behöver kunna fyllas.</li>
<li><b>Tät mark.</b> Lerjord håller vattnet. På genomsläpplig mark kan duk behövas.</li>
<li><b>Skugga mot alger.</b> Solljus och värme gynnar algtillväxt. Skugga, till exempel från träd eller flytande solpaneler, kan hjälpa.</li>
<li><b>Titta på andras dammar.</b> Besök gårdar som redan har en, och jämför flera platser på din mark innan du bestämmer dig.</li>
</ul>"""),
("drift", "När dammen väl finns", """
<p>En damm är en investering som ska räcka i decennier. Håll koll på nivån så att du vet hur många givor som finns kvar, och på vattenkvaliteten, så att du upptäcker algblomning och syrebrist i tid. Det kan du läsa mer om i guiden om <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a>.</p>
<p>Det är här Limna kommer in. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som ska mäta nivå och vattenkvalitet i dammen dygnet runt.</p>"""),
],
"faq": [
("Behöver man tillstånd för att anlägga en bevattningsdamm?", "Oftast är det vattenuttaget som kräver anmälan till länsstyrelsen eller tillstånd från mark- och miljödomstolen. Själva dammen kan också beröra till exempel strandskydd eller markavvattning. Kontakta länsstyrelsen i ditt län tidigt."),
("Finns det bidrag för bevattningsdammar?", "Ja, det finns investeringsstöd via länsstyrelsen, oftast 40 procent av de stödberättigande kostnaderna enligt Länsstyrelsen Gotland. Villkoren ändras, så kontrollera aktuella regler."),
("Hur stor ska en bevattningsdamm vara?", "Räkna på hur många hektar som ska bevattnas och hur många millimeter de behöver under en torr säsong. 25 mm på 10 hektar är 2 500 kubikmeter per giva."),
],
"more": ["bevattningsdamm", "egenkontroll-vattenuttag", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "ai-lantbruk",
"title": "AI i lantbruket: verktyg, exempel och risker | Limna",
"desc": "Hur används AI i lantbruket? Exempel från jordbruket, svenska AI-verktyg som Agda, vad AI kan göra för bevattningen och vad som behövs först.",
"og_title": "AI i lantbruket: verktyg, exempel och risker",
"og_desc": "Vad AI faktiskt kan göra på gården, och varför sensordata kommer först.",
"h1": ("AI i lantbruket,", "verktyg och exempel."),
"h1_plain": "AI i lantbruket: verktyg, exempel och risker",
"crumb": "AI i lantbruket",
"lead": "AI och digitalt lantbruk nämns i nästan varje framtidsspaning. Men vad kan det faktiskt göra på en gård idag, och vad behövs innan det fungerar? Här är en jordnära genomgång.",
"img": "vete", "caption": "AI kan inte bättre än datan den har lärt sig av.",
"published": PUB, "modified": "2026-12-23",
"about": ["AI i lantbruket", "AI i jordbruket", "AI-verktyg för lantbrukare", "precisionsodling"],
"sections": [
("vad-ar", "Vad menas med AI i lantbruket?", """
<p>AI, artificiell intelligens, är i lantbrukssammanhang oftast maskininlärning: datorprogram som hittar mönster i stora mängder data och använder dem för att göra prognoser eller känna igen saker. Det kan vara att uppskatta skörden, att hitta ogräs i en bild eller att förutsäga när ett fält blir för torrt.</p>
<p>AI är en del av det som kallas <a class="ul" href="../smart-lantbruk/">smart lantbruk</a>, digitalt lantbruk eller smart farming. Dit hör också GPS-styrning, sensorer, satellitbilder och <a class="ul" href="../app-lantbruk/">appar</a> för planering.</p>"""),
("idag", "Där AI används på gårdar idag", """
<ul class="dots">
<li><b><a class="ul" href="../precisionsodling/">Precisionsodling</a>.</b> Satellit- och drönarbilder analyseras för att ta fram styrfiler för gödsling och sprutning, så att varje del av fältet får det den behöver.</li>
<li><b>Bildigenkänning.</b> Kameror på redskap eller robotar som känner igen ogräs och sprutar eller hackar bara där det behövs.</li>
<li><b>Djurhållning.</b> Mjölkrobotar och sensorer som upptäcker brunst, sjukdom eller förändrat beteende hos djuren.</li>
<li><b>Prognoser.</b> Modeller som förutsäger skörd, sjukdomstryck eller hur fort marken torkar, utifrån väder och tidigare säsonger.</li>
</ul>"""),
("verktyg", "Svenska AI-verktyg för lantbrukare", """
<dl>
<dt>Agda</dt><dd>En svensk AI-assistent från GreenAdvisor. Du ställer frågor på vanlig svenska om odling, ekonomi och maskiner, och kan koppla in egna dokument som avräkningar. Gratis att börja använda.</dd>
<dt>FarmToolbox.ai</dt><dd>En samling små webbverktyg byggda av en svensk lantbrukare, där vissa delar använder AI, till exempel för att analysera hur effektivt ett fält går att köra.</dd>
<dt>Allmänna assistenter som ChatGPT, Claude och Gemini</dt><dd>Bra på att förklara, skriva, räkna och sammanfatta dokument. De känner inte till din gård om du inte berättar, och kan ha fel om svenska regler.</dd>
</dl>
<p class="src">Källor: <a class="ul" href="https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/en-digitala-radgivare-for-svenska-lantbrukare" rel="noopener">Linköpings universitet om Agda</a> · <a class="ul" href="https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/digital-verktygslada-for-smartare-lantbruk" rel="noopener">Linköpings universitet om FarmToolbox.ai</a>.</p>"""),
("prova", "Fem saker att prova redan i dag", """
<ul class="dots">
<li><b>Sammanfatta villkor.</b> Klistra in texten om ett stöd och be om en checklista. Kontrollera den mot originalet.</li>
<li><b>Förstå en manual.</b> Fråga vad en felkod betyder och vilken sida det står på.</li>
<li><b>Räkna om.</b> Givor, doser per hektar och utsädesmängd. Be om uträkningen, inte bara svaret.</li>
<li><b>Jämför offerter.</b> Be om en tabell med vad som ingår och vad som saknas.</li>
<li><b>Planera veckan.</b> Beskriv fält, väder och maskiner och be om ett förslag att utgå från.</li>
</ul>
<p>Lita aldrig på AI för preparatdoser, karenstider eller stödregler utan att läsa etiketten eller myndighetens sida.</p>"""),
("bevattning", "AI och bevattning", """
<p>Bevattning är ett område där prognoser kan göra stor nytta. Om en modell vet hur fort just ditt fält brukar torka vid en viss temperatur och vind, kan den föreslå när nästa giva behövs flera dagar i förväg. Kombinerat med hur mycket vatten som finns kvar i <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a> går det att planera hela säsongen.</p>
<p>Men en sådan modell behöver data att lära sig av: markfukt, väder och bevattning från samma fält under flera säsonger. Utan mätningarna finns inget att räkna på.</p>"""),
("data-forst", "Data kommer före AI", """
<p>Det är lätt att börja i fel ände. Mycket av nyttan med digitalt lantbruk kommer från enkla saker: att mäta det som spelar roll, att se det på ett ställe och att få en påminnelse i rätt tid. Det kräver ingen AI alls.</p>
<ul class="dots">
<li><b>Mät först.</b> <a class="ul" href="../markfuktsensor/">Markfuktsensorer</a> i fälten och nivån i dammen.</li>
<li><b>Samla på ett ställe.</b> Data i fem olika appar blir sällan använd.</li>
<li><b>Använd enkla regler.</b> En gräns för när det är dags att bevattna gör stor skillnad. Det är grunden i <a class="ul" href="../sensorstyrd-bevattning/">sensorstyrd bevattning</a>.</li>
<li><b>Låt AI komma sen.</b> När det finns några säsonger med data kan prognoser göra besluten ännu bättre.</li>
</ul>"""),
("kopa", "Frågor att ställa innan du köper", """
<ul class="dots">
<li>Vem äger datan som samlas in på gården, och kan du ta med den om du byter system?</li>
<li>Vad bygger rekommendationerna på, och går det att förstå varför systemet föreslår något?</li>
<li>Fungerar det utan bra mobiltäckning?</li>
<li>Vad kostar det per år, inte bara att köpa in?</li>
</ul>"""),
("limna", "Så tänker vi på Limna", """
<p>Limna är ett projekt på LTH. Vi börjar med mätningarna: en <a class="ul" href="../matboj/">mätboj</a> för bevattningsdammen och en app som samlar dammen, markfukten och vädret. Smartare prognoser kan komma när det finns data att bygga dem på. Följ arbetet i <a class="ul" href="../dagbok/">dagboken</a>.</p>"""),
],
"faq": [
("Vad är AI i lantbruket?", "Oftast maskininlärning: program som hittar mönster i data från sensorer, bilder och väder för att göra prognoser eller känna igen ogräs, sjukdomar och djurbeteende."),
("Vad är skillnaden mellan precisionsodling och AI?", "Precisionsodling betyder att anpassa insatserna efter variationer inom fältet. AI är ett av verktygen som kan användas för det, till exempel för att tolka satellitbilder."),
("Vilka AI-verktyg finns för svenska lantbrukare?", "Till exempel AI-assistenten Agda och verktygslådan FarmToolbox.ai. Allmänna assistenter som ChatGPT, Claude och Gemini fungerar också, men kan ha fel om svenska regler."),
("Kan AI hjälpa till med bevattning?", "Ja, främst med prognoser för när marken blir för torr. Men det kräver mätdata från fältet under flera säsonger. Börja med markfuktsensorer och koll på vattenkällan."),
],
"more": ["smart-lantbruk", "app-lantbruk", "precisionsodling"],
},
]
