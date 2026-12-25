# Omgång 3 av guidesidor (2026-12-09). Samma regler som innehall.py:
# bojen är inte färdig, ingen design är bestämd, Limna säljer inte AI.
PUB = "2026-12-09"


def src(*par):
    """Källrad. par = (namn, url)."""
    lankar = " · ".join(f'<a class="ul" href="{u}" rel="noopener">{n}</a>' for n, u in par)
    return f'<p class="src">Källor: {lankar}.</p>'


LV = ("Livsmedelsverket m.fl. (2019), Bevattningsvatten – kunskapsunderlag",
      "https://www.livsmedelsverket.se/globalassets/publikationsdatabas/rapporter/2019/s-2019-nr-02---bevattningsvatten.pdf")
JV = ("Jordbruksverket/Greppa Näringen, Bevattning och växtnäringsutnyttjande",
      "https://www2.jordbruksverket.se/webdav/files/SJV/trycksaker/Pdf_jo/jo07_5.pdf")
LST_UTTAG = ("Länsstyrelsen Skåne, Vattenuttag för bevattning",
             "https://www.lansstyrelsen.se/skane/natur-och-landsbygd/mark-och-odling/vattenuttag-for-bevattning.html")

SIDOR2 = [
# ---------------------------------------------------------------------------
{
"slug": "algblomning-bevattningsdamm",
"title": "Algblomning i bevattningsdammen: tecken, risker och åtgärder | Limna",
"desc": "Alger och cyanobakterier i bevattningsdammen: så känner du igen en algblomning, vad den betyder för grödan och hur du minskar risken nästa sommar.",
"og_title": "Algblomning i bevattningsdammen",
"og_desc": "Tecken, risker för grödor och utrustning, och vad du kan göra åt saken.",
"h1": ("Algblomning", "i bevattningsdammen."),
"h1_plain": "Algblomning i bevattningsdammen",
"crumb": "Algblomning",
"lead": "En varm vecka i juli, lite vind och mycket näring i vattnet, så kan dammen slå om på några dagar. Här är hur du känner igen en algblomning, vad den betyder för bevattningen och vad som minskar risken.",
"img": "damm", "caption": "Stilla, varmt och näringsrikt vatten är det algerna trivs bäst i.",
"published": PUB, "modified": PUB,
"about": ["algblomning", "cyanobakterier", "blågröna alger", "bevattningsdamm", "vattenkvalitet"],
"sections": [
("varfor", "Varför blommar dammen?", """
<p>Alger finns i allt sötvatten. Det blir en blomning när de får allt de behöver på en gång: värme, ljus, näring och stilla vatten. En bevattningsdamm har ofta alla fyra i juli och augusti. Vattnet är grunt i kanterna, det rinner in näring från omgivande åkrar, och när nivån sjunker blir det som finns kvar både varmare och mer koncentrerat.</p>
<p>Det är framför allt fosfor som styr. Den kommer med jordpartiklar som spolas in vid kraftiga regn, med gödsel och från bottenslammet, som kan släppa fosfor när det blir syrefritt vid botten.</p>
<p>De blomningar man oroar sig mest för är cyanobakterier, som ofta kallas blågröna alger. En del av dem kan bilda gifter.</p>"""),
("tecken", "Så känner du igen en blomning", """
<ul class="dots">
<li><b>Färgen.</b> Vattnet blir grönt, blågrönt, gulgrönt eller brunrött och grumligt.</li>
<li><b>Ytan.</b> Ett skum eller en hinna längs kanten och i vikar där vinden samlar det. Ibland små gröna korn eller trådar som liknar barr.</li>
<li><b>Lukten.</b> En jordig eller rutten lukt, särskilt när blomningen börjar dö.</li>
<li><b>Siktdjupet.</b> Ser du inte botten på en halv till en meters djup där du brukar göra det, har något hänt.</li>
</ul>
<p>Det går inte att se på vattnet om en blomning är giftig. Länsstyrelserna råder därför att behandla alla blomningar som om de vore det.</p>"""),
("risker", "Vad betyder det för bevattningen?", """
<p><b>Utrustningen.</b> Alger och död organisk massa sätter igen filter, munstycken och droppslangar. Det är ofta det första man märker.</p>
<p><b>Grödan.</b> Gifterna kan sitta kvar på blad och frukt en tid. Störst risk är det för grödor som äts råa och där vattnet träffar det man äter, som sallad, kål, jordgubbar och andra bär. Risken är mindre när vattnet bara når marken, till exempel med droppbevattning.</p>
<p><b>Djur och människor.</b> Djur som dricker ur en damm med blomning kan bli allvarligt sjuka. Håll betande djur borta från dammen och från nybevattnat bete en tid. Undvik också att själv få vattnet på huden när du rensar filter.</p>
<p>Råden här kommer till stor del från jordbruksmyndigheten i delstaten Victoria i Australien, där problemen med blomning i gårdsdammar är vanliga och väl beskrivna.</p>"""),
("gora", "Vad gör du när det har hänt?", """
<ul class="dots">
<li><b>Byt vattenkälla om du kan</b>, åtminstone för grödor som äts råa.</li>
<li><b>Bevattna inte ovanifrån</b> på den ätbara delen. Droppbevattning eller bevattning mellan raderna är bättre än kanon.</li>
<li><b>Ta vattnet från rätt djup.</b> Blomningen ligger ofta i ytan. Ett intag en bit under ytan, men inte i bottenslammet, kan ge bättre vatten.</li>
<li><b>Skicka ett prov till ett laboratorium</b> om du är osäker. De kan avgöra vilka arter det rör sig om.</li>
<li><b>Var försiktig med kemikalier.</b> Algbekämpning i en damm är en sista utväg och kan kräva kontakt med kommunen eller länsstyrelsen. När cellerna dör släpps gifterna ut i vattnet.</li>
</ul>"""),
("forebygga", "Så minskar du risken nästa år", """
<ul class="dots">
<li><b>Minska näringen som rinner in.</b> Gräsbevuxna kantzoner och skyddszoner fångar jord och fosfor. Gödsla inte ända fram till kanten.</li>
<li><b>Håll djuren borta</b> från dammen och dess stränder.</li>
<li><b>Bygg djupt snarare än brett.</b> En djup damm håller sig svalare och har mindre grunda, varma kanter. Det är något att tänka på om du ska <a class="ul" href="../anlagga-bevattningsdamm/">anlägga en bevattningsdamm</a>.</li>
<li><b>Skugga och vind.</b> Träd på söder- och västersidan ger skugga, men låt vinden komma åt ytan och blanda vattnet.</li>
<li><b>Rensa slam ibland.</b> Bottenslammet är ett förråd av fosfor.</li>
<li><b>Mät innan det syns.</b> Stigande temperatur, sjunkande syre vid botten och ökad grumling kommer ofta före den synliga blomningen.</li>
</ul>"""
+ src(("Agriculture Victoria, Minimising algal growth in farm dams", "https://agriculture.vic.gov.au/farm-management/water/managing-dams/minimising-algal-growth-in-farm-dams"),
      ("Agriculture Victoria, Blue-green algae and irrigation water", "https://agriculture.vic.gov.au/farm-management/water/blue-green-algae-in-water/bluegreen-algae-and-irrigation-water"),
      ("Länsstyrelsen Gävleborg, Algblomning", "https://www.lansstyrelsen.se/gavleborg/miljo-och-vatten/algblomning.html"))),
("limna", "Därför mäter vi i dammen", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som ska ligga i bevattningsdammen och följa bland annat temperatur, syre och grumling dygnet runt, så att du ser när vattnet börjar ändra sig och inte först när det blivit grönt. Bojen är under utveckling. Läs mer om vad som går att mäta i <a class="ul" href="../bevattningsdamm/">guiden om bevattningsdammen</a>.</p>"""),
],
"faq": [
("Kan man bevattna med vatten som har algblomning?", "Helst inte på grödor som äts råa, och inte ovanifrån på den ätbara delen. Använd en annan vattenkälla om det går, annars droppbevattning eller bevattning mot marken. Räkna med att filter och munstycken sätts igen fortare."),
("Hur ser man om algerna är giftiga?", "Det går inte att se med ögat. Bara en analys på laboratorium kan visa vilka arter som finns och om de bildar gifter. Behandla därför varje blomning som om den vore giftig."),
("Hjälper det att lufta dammen?", "Luftning och cirkulation kan minska skiktning och syrebrist vid botten, så att mindre fosfor släpps från slammet. Det är ingen garanti, och det viktigaste är fortfarande att minska näringen som rinner in."),
],
"more": ["bevattningsdamm", "vattenkvalitet-bevattningsvatten", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "vattenkvalitet-bevattningsvatten",
"title": "Bevattningsvatten: kvalitet, E. coli och provtagning | Limna",
"desc": "Vad gäller för bevattningsvattnets kvalitet i Sverige? Riktvärden för E. coli, hur ofta du ska ta prov, risker med dammvatten och sista dagarna före skörd.",
"og_title": "Bevattningsvattnets kvalitet",
"og_desc": "Riktvärden för E. coli, provtagning och risker med vatten från dammar och vattendrag.",
"h1": ("Bevattningsvatten,", "och hur rent det är."),
"h1_plain": "Bevattningsvattnets kvalitet: E. coli, provtagning och riktvärden",
"crumb": "Bevattningsvattnets kvalitet",
"lead": "Vatten som ser rent ut kan ändå bära bakterier som hamnar på grönsakerna. För den som odlar sådant som äts rått är bevattningsvattnet en del av livsmedelssäkerheten. Här är vad som gäller, vilka riktvärden som används och hur du tar prov.",
"img": "droppar", "caption": "Det som hamnar på bladet följer ofta med hela vägen till tallriken.",
"published": PUB, "modified": PUB,
"about": ["bevattningsvatten", "vattenkvalitet", "E. coli", "livsmedelssäkerhet", "provtagning"],
"sections": [
("regler", "Finns det regler för bevattningsvatten?", """
<p>Sverige har ingen särskild lag med gränsvärden för bevattningsvatten. Däremot ansvarar du som odlar för att det du säljer är säkert att äta, och flera certifieringar och kvalitetsprogram ställer krav på att vattnet kontrolleras. Ofta används EU-kommissionens vägledning från 2017 om mikrobiella risker i odling av frukt och grönsaker som referens.</p>
<p>Livsmedelsverket gav 2019 ut ett kunskapsunderlag om bevattningsvatten tillsammans med bland andra SLU, SVA och Folkhälsomyndigheten. Mycket av den här guiden bygger på det.</p>"""),
("riktvarden", "Riktvärden för E. coli", """
<p>E. coli används som tecken på att vattnet innehåller avföring från djur eller människor. Värdena anges i antal bakterier (cfu) per 100 ml vatten. Några riktvärden som nämns i Livsmedelsverkets underlag:</p>
<ul class="dots">
<li><b>EU:s vägledning, grödor som äts råa och där vattnet träffar den ätbara delen:</b> högst 100 cfu per 100 ml.</li>
<li><b>EU:s vägledning, grödor som äts råa men där vattnet inte träffar den ätbara delen:</b> högst 1&nbsp;000 cfu per 100 ml.</li>
<li><b>Finland:</b> högst 300 per 100 ml när vattnet kommer i kontakt med den ätbara delen.</li>
<li><b>Tyskland:</b> högst 200 per 100 ml för grödor som ska ätas färska.</li>
</ul>
<p>Grödor som ska kokas, och grödor som inte är livsmedel, har betydligt lägre krav. Fråga din certifierare vad som gäller för just dig.</p>"""),
("risker", "Var kommer smittan ifrån?", """
<p>I Livsmedelsverkets undersökningar hittades sjukdomsframkallande bakterier, som Campylobacter, Salmonella och EHEC, bara i ytvatten. Brunnsvattnet var fritt från dem. Några saker som stack ut:</p>
<ul class="dots">
<li><b>Dammar kan försämra vattnet.</b> Vatten som lagrats i öppna dammar blev i flera fall sämre, bland annat för att fåglar och vilt besöker dem. Det mesta förorenade brunnsvattnet hade passerat en damm på vägen.</li>
<li><b>Ledningarna spelar roll.</b> Halten av koliforma bakterier ökade i snitt från cirka 37 till 210 per 100 ml efter att vattnet gått genom bevattningssystemet.</li>
<li><b>Jordstänk.</b> Kraftigt regn eller bevattning som slår upp jord på grödan var i modellerna den viktigaste orsaken till hög förorening.</li>
<li><b>Gödsel och djur</b> i närheten av vattenkällan eller fältet.</li>
</ul>"""),
("prov", "Så tar du prov", """
<ul class="dots">
<li><b>Hur ofta.</b> EU:s vägledning föreslår ungefär en gång i månaden för vattenkällor med hög risk, två gånger per år för medelrisk och en gång per år för låg risk. Ytvatten och dammar räknas oftast som högre risk än djupa brunnar.</li>
<li><b>Var.</b> Ta provet där vattnet kommer ut på fältet, inte bara vid intaget, så att även ledningarna kommer med.</li>
<li><b>När.</b> Ta extra prov efter skyfall, vid låg nivå i dammen och under värmeböljor, när kvaliteten lättast ändras.</li>
<li><b>Hur.</b> Beställ sterila flaskor från ett ackrediterat laboratorium och skicka provet kylt samma dag. Spara alla svar, de är en del av din egenkontroll.</li>
</ul>
<p>Ett enstaka prov säger inte så mycket. Det är serien över tid som visar om vattnet är stabilt.</p>"""),
("skord", "De sista dagarna före skörd", """
<p>Underlaget pekar på att tiden mellan sista bevattning och skörd är det som gör mest skillnad:</p>
<ul class="dots">
<li>Två veckors uppehåll mellan sista bevattningen och skörd skulle i riskmodellen förhindra i princip alla fall. Det kräver förstås att grödan klarar sig, eller att du har en annan vattenkälla.</li>
<li>Måste du använda ytvatten de sista två veckorna bör du ha ett provtagningsprogram som visar låga halter och ingen Salmonella.</li>
<li>De sista två dygnen bör bara vatten av dricksvattenkvalitet användas. IP Sigill har en liknande regel om 48 timmar.</li>
</ul>"""),
("atgarder", "Vad kan du göra?", """
<ul class="dots">
<li><b>Spola systemet</b> några minuter innan du börjar bevattna, och undvik ledningsdelar där vattnet står still.</li>
<li><b>Håll djur och gödsel borta</b> från dammen och intaget.</li>
<li><b>Bevattna mot marken</b> i stället för över grödan när det går, särskilt sent i säsongen.</li>
<li><b>Behandla vattnet.</b> I fältförsöken minskade UV-behandling halten av E. coli ungefär hundra gånger.</li>
<li><b>Håll koll på dammen.</b> Grumling, temperatur och algblomning hänger ihop med bakteriehalterna. Läs mer om <a class="ul" href="../algblomning-bevattningsdamm/">algblomning i bevattningsdammen</a>.</li>
</ul>"""
+ src(LV)),
("limna", "Var Limna kommer in", """
<p>En boj i dammen kan inte mäta bakterier, det kräver fortfarande ett prov på lab. Men den kan visa när förhållandena ändras, som vid kraftig grumling efter ett skyfall eller när vattnet blir varmt och syrefattigt. Det är så vi tänker med <a class="ul" href="../matboj/">Limnas mätboj</a>, som är under utveckling på LTH: att du ska veta när det är läge att ta ett extra prov.</p>"""),
],
"faq": [
("Finns det gränsvärden för bevattningsvatten i Sverige?", "Nej, det finns ingen särskild svensk lagstiftning. Ofta används EU-kommissionens vägledning från 2017, som anger högst 100 E. coli per 100 ml när vattnet träffar den ätbara delen av en gröda som äts rå, och högst 1 000 per 100 ml när det inte gör det."),
("Hur ofta ska man ta vattenprov på bevattningsvatten?", "EU:s vägledning föreslår ungefär månadsvis för källor med hög risk, som dammar och vattendrag, två gånger per år för medelrisk och en gång per år för låg risk. Ta gärna extra prov efter skyfall och vid låg nivå."),
("Är dammvatten sämre än brunnsvatten?", "Ofta, ja. I Livsmedelsverkets underlag hittades sjukdomsframkallande bakterier bara i ytvatten, och vatten som lagrats i öppna dammar blev i flera fall sämre."),
],
"more": ["algblomning-bevattningsdamm", "bevattning-gronsaker", "droppbevattning"],
},
# ---------------------------------------------------------------------------
{
"slug": "droppbevattning",
"title": "Droppbevattning på friland: kostnad, fördelar och fallgropar | Limna",
"desc": "Droppbevattning i lantbruket och på friland: hur det fungerar, hur mycket vatten det sparar, vad det kostar per hektar och vad svenska försök har visat.",
"og_title": "Droppbevattning på friland",
"og_desc": "Hur mycket vatten det sparar, vad det kostar och vad som brukar gå fel.",
"h1": ("Droppbevattning,", "droppe för droppe."),
"h1_plain": "Droppbevattning på friland",
"crumb": "Droppbevattning",
"lead": "Med droppbevattning går vattnet direkt till raden, i små mängder och ofta. Det sparar vatten och håller bladen torra, men det kostar mer i material och kräver rent vatten. Här är vad det innebär på friland i Sverige.",
"img": "gard", "caption": "Droppbevattning passar radodlade grödor, frukt och bär bäst.",
"published": PUB, "modified": PUB,
"about": ["droppbevattning", "droppslang", "fertigation", "bevattning friland", "vattenbesparing"],
"sections": [
("hur", "Hur fungerar droppbevattning?", """
<p>En slang med små hål eller droppare ligger längs raden, på marken eller nedgrävd några centimeter. Vattnet trycks ut med lågt tryck, ofta runt en halv bar, och sprider sig i jorden runt rötterna. Det tar längre tid att ge en giva än med kanon, men nästan inget vatten går förlorat i luften.</p>
<p>Systemet består oftast av pump, filter, huvudledning, matarslang och själva droppslangarna, och gärna en doseringspump för gödsel.</p>"""),
("fordelar", "Fördelar", """
<ul class="dots">
<li><b>Mindre vatten.</b> Enligt Jordbruksverket och Greppa Näringen tar grödan upp 85 till 95 procent av vattnet vid droppbevattning, mot 80 till 90 procent med bevattningskanon. På sandjord och i blåsigt väder blir skillnaden större.</li>
<li><b>Torra blad.</b> Mindre risk för svampsjukdomar, och vatten av sämre kvalitet hamnar inte på det du ska skörda.</li>
<li><b>Gödsling med vattnet.</b> Flytande gödsel kan doseras direkt i slangen, så kallad fertigation, i små portioner när grödan behöver det.</li>
<li><b>Oberoende av vind.</b> Du kan bevattna mitt på dagen och när det blåser.</li>
<li><b>Ingen flytt av utrustning</b> under säsongen.</li>
</ul>"""),
("nackdelar", "Nackdelar och fallgropar", """
<p>Hushållningssällskapets försök i Skåne 2020, med morot och lök, visar vad som kan gå fel i praktiken:</p>
<ul class="dots">
<li><b>Läckor och skarvar.</b> Skarvar som släppte och ojämna bäddar gjorde att vissa delar fick för lite vatten. I en löksådd tog det omkring 40 timmar att laga läckor.</li>
<li><b>Djur.</b> Harar och fåglar gnagde hål på slangar som låg grunt. Rådet är att gräva ned slangen minst 5 cm, helst före sådd.</li>
<li><b>Igensättning.</b> Hålen ska vara vända uppåt, och vattnet måste vara fritt från partiklar. Filter är ett måste, särskilt med vatten från en damm.</li>
<li><b>Gödsel som inte löser sig.</b> En del produkter löste sig inte helt i tanken och gav doseringsproblem.</li>
<li><b>Slangen är engångs.</b> Den ska tas upp och tas om hand efter skörd, vilket tar tid.</li>
</ul>"""),
("kostnad", "Vad kostar det?", """
<p>I försöket i Skåne blev materialkostnaden ungefär 12&nbsp;000 kronor per hektar och år. Det inkluderar filter, doseringsutrustning, mätutrustning och matarslang utslaget på tre till fem år, och engångsslang för cirka 8&nbsp;500 kronor till 11&nbsp;000 meter. Systemet var dimensionerat för två hektar men användes på en, så kostnaden per hektar kan bli nästan hälften i en större odling. Arbetstid och drift ingår inte.</p>
<p>Om skördeökningen täcker kostnaden kunde försöket inte svara på. Det beror mycket på gröda, jord och hur dyrt vattnet är för dig.</p>"""
+ src(("Hushållningssällskapet, Droppbevattning i frilandsgrönsaker (2020)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-gronsaksodling-slutrapport.pdf"), JV)),
("bygga", "Att tänka på när du bygger systemet", """
<p>Hushållningssällskapets guide om droppbevattning i bärodling från 2018 tar upp det mesta som brukar gå fel när systemet planeras:</p>
<ul class="dots">
<li><b>Analysera vattnet först.</b> Järn över 0,5 mg per liter räknas som oanvändbart utan rening, och problem kan börja redan vid 0,15 till 0,2 mg. Ta också med pH, konduktivitet och alkalinitet.</li>
<li><b>Filtrera.</b> Vanligt är 100 till 150 mikrometer. Sandfilter tar järn och alger, med ett silfilter efter. Mät trycket före och efter filtret så ser du när det behöver rensas.</li>
<li><b>Ta inte vattnet från botten</b> av dammen eller tanken, där slam och järn samlas.</li>
<li><b>Tryckkompenserad slang i lutning.</b> Lutar fältet mer än cirka 2 procent, eller är raderna långa, ger vanlig slang ojämn bevattning. En meters höjdskillnad motsvarar ungefär 0,1 bar.</li>
<li><b>Dimensionera generöst.</b> För klena huvudledningar ger stora tryckförluster. Låt pumpen och de viktigaste delarna gå under 70 procent av sin kapacitet.</li>
<li><b>Spola och vinterförvara.</b> Spola ledningarna vår och höst, och töm dem före frosten.</li>
</ul>"""
+ src(("Hushållningssällskapet, Droppbevattning i bärodling (2018)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-i-barodling-nov-2018-1.pdf"))),
("styra", "Styr efter markfukten", """
<p>Droppbevattning ger små givor ofta, så det är lätt att bevattna för mycket eller för lite utan att märka det. En <a class="ul" href="../markfuktsensor/">markfuktsensor</a> i raden visar om vattnet når rötterna. I försöket i Skåne var målet 10 till 25 kPa på 20 cm djup, men det nåddes inte alltid eftersom bevattningen inte slogs av och på i tid. Det är ett argument för att koppla sensorerna till larm eller automatik.</p>"""),
("passar", "När passar droppbevattning?", """
<ul class="dots">
<li>Radodlade grönsaker, frukt och bär med högt värde per hektar. Se <a class="ul" href="../bevattning-gronsaker/">bevattning av frilandsgrönsaker</a>.</li>
<li>Där vattnet är begränsat, till exempel när en <a class="ul" href="../bevattningsdamm/">bevattningsdamm</a> ska räcka till många hektar.</li>
<li>Där vattenkvaliteten gör att du inte vill få vattnet på grödan. Se guiden om <a class="ul" href="../vattenkvalitet-bevattningsvatten/">bevattningsvattnets kvalitet</a>.</li>
</ul>
<p>För stråsäd och stora arealer är det sällan lönsamt. Där är <a class="ul" href="../bevattningsmetoder/">kanon eller ramp</a> fortfarande det vanliga.</p>"""),
],
"faq": [
("Hur mycket vatten sparar droppbevattning?", "Jämfört med kanon tar grödan upp en större andel av vattnet, 85 till 95 procent mot 80 till 90 procent enligt Jordbruksverket. Den verkliga besparingen beror på jord, väder och hur väl bevattningen styrs."),
("Vad kostar droppbevattning per hektar?", "I Hushållningssällskapets försök i Skåne 2020 låg materialkostnaden på ungefär 12 000 kronor per hektar och år, utan arbete och drift. I en större odling blir kostnaden per hektar lägre."),
("Behöver man filter för droppbevattning?", "Ja. Hålen i droppslangen är små och sätts lätt igen av partiklar, alger och järn, särskilt med vatten från dammar och vattendrag."),
],
"more": ["bevattningsmetoder", "markfuktsensor", "vattenkvalitet-bevattningsvatten"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattning-potatis",
"title": "Bevattning av potatis: när, hur mycket och varför jämnt | Limna",
"desc": "Så bevattnar du potatis: vattenbehovet i olika delar av Sverige, när bevattningen gör mest nytta, givans storlek och kopplingen till skorv och sprickor.",
"og_title": "Bevattning av potatis",
"og_desc": "Hur mycket, när i säsongen och varför jämn markfukt betyder mer än stora givor.",
"h1": ("Bevattning", "av potatis."),
"h1_plain": "Bevattning av potatis",
"crumb": "Bevattning av potatis",
"lead": "Potatis är en av de grödor som oftast bevattnas i Sverige, och en av de mest känsliga för torka. Här är hur mycket vatten den behöver, när i säsongen bevattningen gör mest nytta och varför jämn fukt är viktigare än stora givor.",
"img": "potatisrader", "caption": "Jämn fukt i marken ger jämnare knölar.",
"published": PUB, "modified": PUB,
"about": ["bevattning potatis", "potatisodling", "vanlig skorv", "bevattningsbehov"],
"sections": [
("behov", "Hur mycket vatten behöver potatis?", """
<p>Enligt Jordbruksverket och Greppa Näringen är det genomsnittliga bevattningsbehovet för potatis ungefär:</p>
<ul class="dots">
<li>65 mm i Haparanda</li>
<li>85 mm i Kristianstad</li>
<li>95 mm i Uppsala</li>
<li>130 mm i Visby</li>
</ul>
<p>Ett blött år kan behovet vara 0,7 till 0,8 gånger så stort, och ett torrt år 1,3 till 1,5 gånger. I Kristianstad betyder det alltså runt 110 till 130 mm en torr sommar, eller 1&nbsp;100 till 1&nbsp;300 kubikmeter per hektar.</p>
<p>För din egen region och jordart kan du titta i SMHI:s verktyg för bevattningsbehov, som visar behovet per avrinningsområde och gröda, även i framtida klimat.</p>"""),
("nar", "När i säsongen gör bevattningen mest nytta?", """
<ul class="dots">
<li><b>Före knölbildning.</b> Potatisen tål torka ganska bra tidigt. Jordbruksverkets råd är att börja bevattna 7 till 14 dagar efter uppkomst.</li>
<li><b>Knölbildning.</b> Rikligt med vatten nu ger fler knölar. Torka nu ökar risken för vanlig skorv.</li>
<li><b>Knöltillväxt.</b> Här ger bevattningen störst skördeökning. Torka mitt i tillväxten är det som kostar mest skörd.</li>
<li><b>Mot slutet.</b> När blasten mognar av behövs mindre vatten. För blöt jord sent ökar risken för röta i lagret.</li>
</ul>"""),
("jamnt", "Jämn markfukt, inte stora givor", """
<p>Potatis vill ha jämn fukt. Om jorden torkar ut och sedan blir blöt igen kan knölarna få andra tillväxt, knölar på knölarna och tillväxtsprickor. Det sänker kvaliteten även om skörden i kilo blir hyfsad.</p>
<p>En vanlig tumregel i rådgivningen är att bevattna innan ungefär hälften av det växttillgängliga vattnet i rotzonen är förbrukat, och att hålla marginalen större under knölbildning och tillväxt. Med en <a class="ul" href="../markfuktsensor/">markfuktsensor</a> på två djup i kupan ser du när det är dags.</p>"""),
("giva", "Hur stor ska givan vara?", """
<p>Givans storlek beror på jorden. Jordbruksverkets riktvärden är ungefär:</p>
<ul class="dots">
<li>15 mm på mullfattig sand</li>
<li>20 mm på lerig sand</li>
<li>25 mm på lätt lera</li>
<li>30 mm på mellanlera och styv lera</li>
</ul>
<p>Med kanon bör du lägga på ungefär 15 procent extra för att täcka förlusterna i luften. På sandjordar, där mycket potatis odlas, blir det alltså små givor ofta. Läs mer om omräkningen mellan millimeter och kubikmeter i <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a></p>"""
+ src(JV, ("SMHI, Bevattningsbehov", "https://www.smhi.se/tema/hantera-vatten-och-klimat/hantera-torka/bevattningsbehov"),
      ("University of Maine Extension, Irrigating Potatoes in Maine", "https://extension.umaine.edu/publications/2439e/"))),
("damm", "Räcker vattnet hela säsongen?", """
<p>Potatis bevattnas oftast från damm, brunn eller vattendrag med kanon. Räkna på det innan säsongen. Tio hektar potatis med 100 mm under en torr sommar är 10&nbsp;000 kubikmeter vatten. Räkna på din egen damm med <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a>. Om dammen inte räcker, är det bättre att veta det i juni och prioritera skiftena under knöltillväxten än att få slut i juli.</p>
<p>Limna, ett projekt på LTH, bygger en <a class="ul" href="../matboj/">mätboj</a> som ska visa nivån i dammen och en app som räknar om den till antal givor. Du kan <a class="ul" href="../app/">testa demo-appen</a> redan nu.</p>"""),
],
"faq": [
("Hur mycket ska man vattna potatis?", "Det genomsnittliga behovet i Sverige ligger mellan ungefär 65 och 130 mm per säsong beroende på region, och mer ett torrt år. Givorna är ofta 15 till 30 mm beroende på jordart."),
("När ska man börja vattna potatis?", "Jordbruksverkets råd är att börja ungefär 7 till 14 dagar efter uppkomst. Viktigast är att undvika torka under knölbildning och knöltillväxt."),
("Hjälper bevattning mot skorv?", "Jämn markfukt under knölbildningen minskar risken för vanlig skorv. Torka under just den perioden ökar den."),
],
"more": ["nar-ska-man-bevattna", "bevattning-gronsaker", "bevattningskalkylator"],
},
# ---------------------------------------------------------------------------
{
"slug": "torka-lantbruk",
"title": "Torka och vattenbrist i lantbruket: så förbereder du bevattningen | Limna",
"desc": "Torra somrar och uttagsförbud blir vanligare. Så förbereder du gården: planera vattnet, prioritera skiften, följ länsstyrelsen och bygg ett vattenlager.",
"og_title": "Torka och vattenbrist i lantbruket",
"og_desc": "Så förbereder du bevattningen inför en torr sommar.",
"h1": ("Torka och", "vattenbrist på gården."),
"h1_plain": "Torka och vattenbrist i lantbruket",
"crumb": "Torka och vattenbrist",
"lead": "Sommaren 2026 stoppade länsstyrelsen i Skåne alla uttag ur vattendrag utan tillstånd, mitt i bevattningssäsongen. Det var inte första gången. Här är vad du kan göra före och under en torr sommar för att ha vatten när grödan behöver det.",
"img": "vete", "caption": "Torka märks först i grödan, men problemet börjar ofta med vattnet.",
"published": PUB, "modified": PUB,
"about": ["torka", "vattenbrist", "bevattning", "lantbruk", "klimatanpassning"],
"sections": [
("lage", "Vattnet räcker inte alltid", """
<p>Jordbrukets vattenanvändning ökade från 75 till 102 miljoner kubikmeter mellan 2015 och 2020 enligt SCB, en ökning med 36 procent. Det är fortfarande bara runt fyra procent av all sötvattenanvändning i Sverige, men den är koncentrerad till några veckor på sommaren och till områden med lätta jordar, där vattnet ofta redan är knappt.</p>
<p>I juni 2026 bedömde Länsstyrelsen Skåne att flödena var så låga att uttag ur vattendrag bara fick göras av den som hade tillstånd. Den som bevattnade med stöd av en anmälan, eller utan något alls, fick sluta. SGU hade redan i april varnat för risk för grundvattenbrist.</p>"""),
("fore", "Före säsongen", """
<ul class="dots">
<li><b>Ta reda på vad du får ta ut.</b> Har du tillstånd, anmälan eller ingetdera? Vad säger villkoren om låga flöden? Läs mer i <a class="ul" href="../anlagga-bevattningsdamm/">Anlägga en bevattningsdamm</a>.</li>
<li><b>Räkna på vattnet.</b> Hur mycket finns i dammen eller får tas ur brunnen, och hur många givor räcker det till? Använd <a class="ul" href="../bevattningskalkylator/">bevattningskalkylatorn</a> eller räkneexemplen i <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a></li>
<li><b>Bestäm prioriteringen nu.</b> Vilka skiften och grödor får vatten först om det tar slut? Det är lättare att bestämma i lugn och ro i april än en het eftermiddag i juli.</li>
<li><b>Gå igenom utrustningen.</b> Slitna munstycken och läckande kopplingar slösar vatten när det är som dyrast.</li>
<li><b>Titta på grödvalet.</b> SMHI:s verktyg för bevattningsbehov visar hur behovet ser ut i ditt område för olika grödor och jordarter, idag och i framtiden.</li>
</ul>"""),
("under", "Under en torr period", """
<ul class="dots">
<li><b>Följ länsstyrelsens besked.</b> Många län har en sida om vattenläget som uppdateras under sommaren.</li>
<li><b>Bevattna på natten.</b> Jordbruksverket påpekar att det oftast blåser mindre då, och att en solig dag ger 5 till 10 procent större förluster med kanon.</li>
<li><b>Bevattna efter mätning.</b> En <a class="ul" href="../markfuktsensor/">markfuktsensor</a> visar vilka skiften som verkligen behöver vatten, så att du inte lägger det där det räcker ändå.</li>
<li><b>Håll koll på dammen.</b> När nivån sjunker blir vattnet varmare och risken för <a class="ul" href="../algblomning-bevattningsdamm/">algblomning</a> ökar.</li>
<li><b>Dokumentera.</b> Skriv upp hur mycket du tar ut och när. Det är ett krav enligt <a class="ul" href="../egenkontroll-vattenuttag/">egenkontrollen</a>, och ditt bästa underlag om någon ifrågasätter uttaget.</li>
</ul>"""),
("lager", "Bygg upp ett eget vattenlager", """
<p>Länsstyrelserna lyfter bevattningsdammar som en av de viktigaste åtgärderna på lång sikt. Dammen fylls när det finns gott om vatten, under höst, vinter och vår, och kan användas även när uttag ur vattendragen stoppas.</p>
<p>Det finns investeringsstöd, men få söker. I Skåne kom det in en ansökan 2023, tre 2024, fyra 2025 och tio fram till juni 2026, och bara omkring 8 av 53 miljoner kronor var sökta. Tillståndet för vattenuttaget kan ta sex månader till två år, och dammen ska vara klar före slutet av 2028. Den som funderar bör alltså börja nu.</p>"""
+ src(("Länsstyrelsen Skåne, Låga flöden i skånska vattendrag (juni 2026)", "https://www.lansstyrelsen.se/skane/om-oss/nyheter-och-press/nyheter---skane/2026-06-25-laga-floden-i-skanska-vattendrag-otillatet-att-ta-ut-vatten-utan-tillstand.html"),
      ("Länsstyrelsen Skåne, Få söker stöd för bevattningsdammar (juni 2026)", "https://www.lansstyrelsen.se/skane/om-oss/nyheter-och-press/nyheter---skane/2026-06-03-fa-soker-stod-for-bevattningsdammar-i-skane.html"),
      ("SCB, Vattenuttag och vattenanvändning i Sverige 2020", "https://www.scb.se/hitta-statistik/statistik-efter-amne/miljo/vattenanvandning/vattenuttag-och-vattenanvandning-i-sverige/pong/statistiknyhet/vattenuttag-och-vattenanvandning-i-sverige-2020/"),
      ("SMHI, Bevattningsbehov", "https://www.smhi.se/tema/hantera-vatten-och-klimat/hantera-torka/bevattningsbehov"), JV)),
("limna", "Det vi bygger", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> för bevattningsdammen och en app som ska visa hur mycket vatten som finns kvar, hur många givor det räcker till och vilka skiften som behöver det mest. Bojen är under utveckling, men <a class="ul" href="../app/">demo-appen</a> går att testa.</p>"""),
],
"faq": [
("Får man bevattna från ett vattendrag under torka?", "Har du tillstånd från mark- och miljödomstolen gäller dina villkor. Utan tillstånd kan länsstyrelsen bedöma att uttaget skadar miljön och då är det inte tillåtet, som i Skåne sommaren 2026. Kontrollera vad som gäller i ditt län."),
("Vad kan man göra för att klara en torr sommar?", "Planera vattnet före säsongen, prioritera skiften, bevattna på natten och efter markfukten, och bygg på sikt upp ett eget vattenlager i en bevattningsdamm."),
("Finns det stöd för bevattningsdammar?", "Ja, länsstyrelserna ger investeringsstöd för bevattningsdammar, oftast 40 procent av kostnaden med ett tak på 1,6 miljoner kronor. Dammen ska vara klar före slutet av 2028."),
],
"more": ["anlagga-bevattningsdamm", "egenkontroll-vattenuttag", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "egenkontroll-vattenuttag",
"title": "Egenkontroll vid vattenuttag för bevattning: vad ska du mäta? | Limna",
"desc": "Alla som tar ut vatten för bevattning ska ha egenkontroll, även utan tillstånd. Så mäter och sparar du uttagna volymer, nivåer, flöden och grundvatten.",
"og_title": "Egenkontroll vid vattenuttag för bevattning",
"og_desc": "Vad du ska mäta och spara när du tar vatten för bevattning.",
"h1": ("Egenkontroll", "av vattenuttaget."),
"h1_plain": "Egenkontroll vid vattenuttag för bevattning",
"crumb": "Egenkontroll av vattenuttag",
"lead": "Den som tar ut vatten för bevattning ska följa upp sitt uttag, oavsett om det finns tillstånd eller inte. Det kallas egenkontroll. Här är vad länsstyrelsen förväntar sig att du mäter, och hur du gör det utan att det tar hela sommaren.",
"img": "ax", "caption": "Siffrorna du skriver upp i år kan behövas om flera år.",
"published": PUB, "modified": PUB,
"about": ["egenkontroll", "vattenuttag", "bevattning", "vattenverksamhet", "miljöbalken"],
"sections": [
("vad", "Vad är egenkontroll?", """
<p>Uttag av vatten för bevattning är vattenverksamhet enligt miljöbalken. Den som bedriver verksamheten ska själv ha koll på vad den påverkar. För bevattning betyder det i praktiken att du ska veta var, när och hur mycket vatten du tar ut, och vad det gör med vattnet runt omkring.</p>
<p>Kravet gäller alla, enligt Länsstyrelsen Skåne: med tillstånd, med anmälan och även när du tar vatten utan någondera för att det uppenbart inte skadar någon. Det är dessutom du som ska kunna visa att uttaget inte skadar, inte länsstyrelsen som ska visa att det gör det.</p>"""),
("mata", "Det här ska du mäta", """
<p>Länsstyrelsen Skåne listar vad som minst bör följas upp:</p>
<ul class="dots">
<li><b>Uttagen volym</b>, per månad, och gärna per vecka eller dygn under bevattningssäsongen.</li>
<li><b>Nivån i magasinet eller sjön</b> du tar vatten ur, till exempel bevattningsdammen.</li>
<li><b>Flödet i vattendraget</b> uppströms och nedströms uttaget, om du tar ur ett vattendrag.</li>
<li><b>Avsänkningen i brunnen</b> och i brunnar i närheten, om du tar grundvatten.</li>
</ul>
<p>Har du tillstånd kan villkoren kräva mer, till exempel att uttaget ska stoppas under en viss nivå eller ett visst flöde. Läs dem.</p>"""),
("hur", "Så gör du det i praktiken", """
<ul class="dots">
<li><b>Vattenmätare på ledningen.</b> Det enklaste sättet att få uttagen volym. Skriv av den vid varje giva eller en gång i veckan.</li>
<li><b>Räkna från pumpens timmar</b> om du saknar mätare: kapacitet i kubikmeter per timme gånger antal timmar. Det är grövre men bättre än inget.</li>
<li><b>Pegel eller nivågivare i dammen.</b> En graderad stolpe räcker långt, om någon läser av den regelbundet. En nivåsensor gör det automatiskt.</li>
<li><b>Ett ställe för siffrorna.</b> Ett kalkylark, en anteckningsbok i traktorn eller en app. Huvudsaken är att det går att hitta om några år.</li>
</ul>
<div class="ex"><b>Exempel.</b> En pump som ger 60 m³ i timmen och går 8 timmar har tagit ut 480 m³. Om dammen har en yta på 6&nbsp;000 m² motsvarar det ungefär 8 cm lägre nivå, om inget rinner till.</div>"""),
("spara", "Spara allt", """
<p>Spara dina mätningar i flera år. Om en granne eller en myndighet senare menar att uttaget har skadat en brunn eller ett vattendrag, är det du som har bevisbördan. En serie mätningar som visar vad du tog ut och hur vattnet betedde sig är då ditt bästa underlag.</p>
<p>Mätningarna är också användbara för dig själv. De visar hur mycket vatten varje gröda faktiskt fick och hur fort dammen sjunker, vilket gör nästa säsong lättare att planera.</p>"""
+ src(LST_UTTAG, ("Länsstyrelsen, Vattenverksamhet", "https://www.lansstyrelsen.se/nationellt-innehall/miljo-och-vatten/atgarder-och-verksamheter-i-vatten/vattenverksamhet.html"))),
("limna", "Så kan Limna hjälpa till", """
<p>En stor del av egenkontrollen handlar om nivån i dammen. Limna, ett projekt på LTH, bygger en <a class="ul" href="../matboj/">mätboj</a> som ska logga nivån och vattenkvaliteten automatiskt, och en app där historiken sparas. Bojen är under utveckling. Vill du vara med och testa den på din gård, hör av dig.</p>"""),
],
"faq": [
("Behöver man egenkontroll utan tillstånd?", "Ja. Enligt Länsstyrelsen Skåne ska alla som tar ut vatten ha egenkontroll, oavsett om uttaget har tillstånd, är anmält eller görs utan någondera."),
("Vad ska man mäta vid vattenuttag för bevattning?", "Minst uttagen volym per månad, nivån i dammen eller sjön, flödet i vattendraget uppströms och nedströms, och avsänkningen i brunnar om du tar grundvatten."),
("Hur länge ska man spara mätningarna?", "I flera år. Om någon påstår att uttaget har orsakat skada är det den som tar ut vattnet som behöver visa att så inte är fallet."),
],
"more": ["anlagga-bevattningsdamm", "bevattningsdamm", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattningsmetoder",
"title": "Bevattningskanon, ramp eller droppbevattning? Jämförelse | Limna",
"desc": "Jämför bevattningsmetoderna: bevattningsmaskin med kanon, ramp, droppbevattning och underbevattning. Vattenförluster, vind, energi, giva och arbete.",
"og_title": "Bevattningskanon, ramp eller dropp?",
"og_desc": "Så skiljer sig metoderna åt i vattenförluster, vind, energi och arbete.",
"h1": ("Kanon, ramp", "eller dropp?"),
"h1_plain": "Bevattningsmetoder: kanon, ramp eller droppbevattning",
"crumb": "Bevattningsmetoder",
"lead": "Bevattningsmaskinen med kanon är fortfarande det vanligaste sättet att bevattna i Sverige. Men ramp och droppbevattning sparar vatten och energi i rätt läge. Här är hur metoderna skiljer sig åt.",
"img": "gard", "caption": "Metoden avgör hur mycket av vattnet i dammen som faktiskt når rötterna.",
"published": PUB, "modified": PUB,
"about": ["bevattningskanon", "bevattningsramp", "droppbevattning", "bevattningsmaskin", "bevattningsmetoder"],
"sections": [
("kanon", "Bevattningsmaskin med kanon", """
<p>Den vanligaste metoden i Sverige. En slangvinda drar en kanon över fältet medan den sprutar vatten i en stor båge.</p>
<ul class="dots">
<li><b>Fördelar:</b> flexibel, klarar ojämna fält och fälthinder, lite arbete per hektar.</li>
<li><b>Vind:</b> när det blåser mer än 3 m/s blir spridningen nästan alltid mycket ojämn, enligt Jordbruksverket. Bevattna hellre på natten.</li>
<li><b>Tryck och energi:</b> kanonen behöver högt tryck. För lågt tryck ger kortare kastlängd, ojämn spridning och stora droppar som kan slamma igen jorden.</li>
<li><b>Förluster:</b> grödan får 80 till 90 procent av vattnet. En solig, vindstilla dag går 5 till 10 procent mer förlorat. Lägg på ungefär 15 procent extra på givan.</li>
<li><b>Underhåll:</b> slitna munstycken ger ojämn spridning. Kontrollera dem före säsongen.</li>
</ul>"""),
("ramp", "Bevattningsramp", """
<p>En ramp med munstycken nära grödan, ofta dragen av samma slangvinda som kanonen.</p>
<ul class="dots">
<li><b>Fördelar:</b> lägre tryck och därmed lägre energibehov, jämnare spridning även när det blåser, och 85 till 90 procent av vattnet når grödan.</li>
<li><b>Givan:</b> på plana fält med bra infiltration upp till omkring 25 mm. På kuperade fält bör den sänkas till 10 till 15 mm för att undvika ytavrinning.</li>
<li><b>Nackdelar:</b> mer arbete vid flytt, och problem på oregelbundna fält och vid fälthinder.</li>
</ul>"""),
("dropp", "Droppbevattning", """
<p>Slangar längs raderna som ger vatten direkt vid rötterna med lågt tryck.</p>
<ul class="dots">
<li><b>Fördelar:</b> 85 till 95 procent av vattnet når grödan, torra blad, gödsling via vattnet och oberoende av vind.</li>
<li><b>Nackdelar:</b> högre materialkostnad, kräver rent vatten och filter, och slangarna ska läggas ut och tas upp.</li>
<li><b>Passar:</b> radodlade grönsaker, frukt och bär.</li>
</ul>
<p>Läs mer i guiden om <a class="ul" href="../droppbevattning/">droppbevattning</a>.</p>"""),
("under", "Underbevattning via dräneringen", """
<p>Grundvattenytan hålls uppe genom att utloppet i dräneringsbrunnarna regleras, så att vattnet når rötterna underifrån. Det kräver plana fält och genomsläpplig jord, och är ovanligt i Sverige.</p>"""),
("valja", "Hur väljer man?", """
<ul class="dots">
<li><b>Hur mycket vatten har du?</b> Är dammen den begränsande faktorn kan det löna sig att byta till ramp eller dropp, eftersom mer av varje kubikmeter når grödan.</li>
<li><b>Hur ser fälten ut?</b> Kanon för oregelbundna och kuperade fält, ramp för stora plana fält, dropp för rader.</li>
<li><b>Vad kostar energin?</b> Kanonens höga tryck kostar el eller diesel. En frekvensstyrd pump kan sänka förbrukningen.</li>
<li><b>Vad odlar du?</b> Grödor som äts råa kan behöva skyddas från vattnet. Se <a class="ul" href="../vattenkvalitet-bevattningsvatten/">bevattningsvattnets kvalitet</a>.</li>
</ul>
<p>Oavsett metod blir det bättre om bevattningen styrs efter <a class="ul" href="../markfuktsensor/">markfukten</a> och efter hur mycket som finns kvar i <a class="ul" href="../bevattningsdamm/">dammen</a>.</p>"""
+ src(JV, ("Hushållningssällskapet, Droppbevattning i frilandsgrönsaker (2020)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-gronsaksodling-slutrapport.pdf"))),
],
"faq": [
("Vad är skillnaden mellan bevattningskanon och ramp?", "Rampen har munstycken nära grödan och arbetar med lägre tryck. Det ger jämnare spridning när det blåser, lägre energibehov och något mindre förluster, men mer arbete vid flytt och sämre funktion på oregelbundna fält."),
("När ska man inte bevattna med kanon?", "Jordbruksverket avråder från bevattning med kanon när det blåser mer än 3 m/s, eftersom spridningen då blir mycket ojämn. Natten är ofta bäst, eftersom det brukar blåsa mindre och avdunsta mindre."),
("Vilken bevattningsmetod sparar mest vatten?", "Droppbevattning, där 85 till 95 procent av vattnet når grödan. Ramp ligger på 85 till 90 procent och kanon på 80 till 90 procent, enligt Jordbruksverket."),
],
"more": ["droppbevattning", "nar-ska-man-bevattna", "sensorstyrd-bevattning"],
},
]

# ---------------------------------------------------------------------------
# Omgång 4: kalkylator och grönsaker
KALK = """
<form class="calc" id="kalk" onsubmit="return false" aria-describedby="kalk-ut">
<label><span>Dammens yta</span><input type="number" inputmode="decimal" min="0" step="any" name="yta" value="5000"><em>m²</em></label>
<label><span>Användbart djup kvar</span><input type="number" inputmode="decimal" min="0" step="any" name="djup" value="150"><em>cm</em></label>
<label><span>Areal att bevattna</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="10"><em>ha</em></label>
<label><span>Giva</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="25"><em>mm</em></label>
<label><span>Metod</span><select name="metod"><option value="1.15">Kanon</option><option value="1">Ramp eller dropp</option></select><em></em></label>
</form>
<div class="calc-ut" id="kalk-ut" aria-live="polite">
<p><b id="k-vol">–</b><span>kubikmeter i dammen</span></p>
<p><b id="k-giva">–</b><span>kubikmeter per giva</span></p>
<p><b id="k-cm">–</b><span>centimeter sänkning per giva</span></p>
<p><b id="k-antal">–</b><span>hela givor kvar</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("kalk"), $ = id => document.getElementById(id);
  const fmt = n => isFinite(n) ? Math.round(n).toLocaleString("sv-SE") : "–";
  const calc = () => {
    const v = k => parseFloat(String(f.elements[k].value).replace(",", ".")) || 0;
    const vol = v("yta") * v("djup") / 100;
    const giva = v("ha") * v("mm") * 10 * parseFloat(f.elements.metod.value);
    $("k-vol").textContent = fmt(vol);
    $("k-giva").textContent = fmt(giva);
    $("k-cm").textContent = v("yta") ? (giva / v("yta") * 100).toLocaleString("sv-SE", {maximumFractionDigits: 1}) : "–";
    $("k-antal").textContent = giva ? Math.floor(vol / giva).toLocaleString("sv-SE") : "–";
  };
  f.addEventListener("input", calc); calc();
})();
</script>"""

SIDOR2 += [
{
"slug": "bevattningskalkylator",
"title": "Bevattningskalkylator: hur många givor räcker dammen till? | Limna",
"desc": "Räkna ut hur många bevattningar dammen räcker till. Fyll i yta, djup, areal och giva i mm, så får du kubikmeter per giva och hur mycket nivån sjunker.",
"og_title": "Hur många givor räcker dammen till?",
"og_desc": "En enkel kalkylator för bevattningsdammen: kubikmeter, millimeter och hektar.",
"h1": ("Hur länge räcker", "dammen?"),
"h1_plain": "Bevattningskalkylator för bevattningsdammen",
"crumb": "Bevattningskalkylator",
"lead": "Fyll i dammens yta och hur mycket djup du har kvar, hur många hektar du ska bevattna och hur stor givan är. Kalkylatorn visar hur många givor vattnet räcker till och hur mycket nivån sjunker för varje.",
"img": "dammbrygga", "caption": "Tio centimeter i dammen kan vara skillnaden mellan en giva till och ingen.",
"published": PUB, "modified": PUB,
"about": ["bevattningskalkylator", "bevattningsdamm", "bevattningsgiva", "vattenvolym"],
"sections": [
("kalkylator", "Kalkylatorn", KALK),
("sa-raknar", "Så räknar kalkylatorn", """
<ul class="dots">
<li><b>Vatten i dammen</b> = yta i m² × djup i meter. 5&nbsp;000 m² och 1,5 m ger 7&nbsp;500 m³.</li>
<li><b>Vatten per giva</b> = hektar × millimeter × 10. 1 mm på en hektar är 10 m³, så 25 mm på 10 hektar är 2&nbsp;500 m³.</li>
<li><b>Förluster med kanon.</b> Jordbruksverket rekommenderar att lägga på ungefär 15 procent för det som avdunstar och driver iväg. Med ramp och dropp är förlusterna mindre, och kalkylatorn räknar då utan påslag.</li>
<li><b>Sänkning per giva</b> = vatten per giva ÷ dammens yta.</li>
</ul>"""),
("felkallor", "Det kalkylatorn inte vet", """
<ul class="dots">
<li><b>Sluttande kanter.</b> De flesta dammar är smalare nedtill, så ytan minskar när nivån sjunker. Räkna med en yta mitt emellan den du har nu och den vid botten, eller räkna några decimeter i taget.</li>
<li><b>Bottnen går inte att använda.</b> Det sista vattnet är ofta slammigt och varmt, och pumpens intag måste ligga under ytan. Fyll därför i det användbara djupet, inte hela.</li>
<li><b>Avdunstning och läckage.</b> En varm, blåsig sommarvecka tar vatten från dammens yta även när du inte bevattnar.</li>
<li><b>Tillrinning och regn.</b> Fyller något på dammen under säsongen räcker vattnet längre.</li>
</ul>
<p>Ju oftare du läser av nivån, desto bättre stämmer räkningen. Läs mer om att <a class="ul" href="../bevattningsdamm/">mäta nivån i bevattningsdammen</a> och om hur stor givan bör vara i <a class="ul" href="../nar-ska-man-bevattna/">När ska man bevattna?</a></p>"""
+ src(JV)),
("limna", "Samma räkning, varje dag", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som ska mäta nivån i dammen löpande, och en app som gör den här räkningen åt dig med aktuell nivå. Bojen är under utveckling, men i <a class="ul" href="../app/">demo-appen</a> kan du redan se hur det är tänkt, med en påhittad gård där appen visar hur länge dammen räcker.</p>"""),
],
"faq": [
("Hur många kubikmeter är 1 mm bevattning på en hektar?", "10 kubikmeter. 25 mm på en hektar är alltså 250 kubikmeter."),
("Hur räknar man ut volymen i en damm?", "Ungefär yta gånger djup. Eftersom kanterna oftast sluttar blir det mer rättvisande att använda en medelyta, eller att räkna en bit av djupet i taget."),
("Hur mycket sjunker dammen vid en bevattning?", "Dela vattnet du tar ut med dammens yta. 2 500 kubikmeter ur en damm på 5 000 kvadratmeter sänker nivån ungefär 50 centimeter."),
],
"more": ["nar-ska-man-bevattna", "bevattningsdamm", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattning-gronsaker",
"title": "Bevattning av frilandsgrönsaker: lök, morot, kål och gurka | Limna",
"desc": "Bevattning av grönsaker på friland: givor i millimeter för lök, morot, kål, broccoli och gurka, när vattnet behövs mest och vad ojämn bevattning ger.",
"og_title": "Bevattning av frilandsgrönsaker",
"og_desc": "Givor och känsliga perioder för lök, morot, kål, broccoli och gurka.",
"h1": ("Bevattning av", "frilandsgrönsaker."),
"h1_plain": "Bevattning av frilandsgrönsaker",
"crumb": "Bevattning av grönsaker",
"lead": "Grönsaker på friland har grunda rötter, högt värde per hektar och ofta en kort period där vattnet avgör kvaliteten. Här är vad Jordbruksverkets odlingsbeskrivningar säger om bevattning av några vanliga grödor.",
"img": "gard", "caption": "Små givor ofta, och jämn fukt när skörden sätts.",
"published": PUB, "modified": PUB,
"about": ["bevattning grönsaker", "frilandsgrönsaker", "lök", "morot", "kål", "gurka"],
"sections": [
("allmant", "Det som gäller de flesta grönsaker", """
<ul class="dots">
<li><b>Små givor till sådd och plantering.</b> Rötterna är korta i början, så vattnet ska stanna i ytan.</li>
<li><b>Jämn fukt när skörden sätts.</b> Ojämn tillgång, torka följt av mycket vatten, ger sprickor och sämre kvalitet i flera grödor.</li>
<li><b>Inte för stora givor.</b> Mycket vatten på en gång kan slamma igen jorden, kyla ned den och spola ut näring.</li>
<li><b>Bevattna natt eller morgon.</b> Bladen hinner torka under dagen, vilket minskar risken för svampangrepp.</li>
</ul>"""),
("lok", "Lök", """
<p>Löken har grunda rötter. Ge högst 10 till 15 mm per gång tidigt på säsongen och 15 till 20 mm senare. Håll jämn fukt åtminstone fram till mitten av juli. Torka direkt efter sådd eller plantering ger ojämn utveckling. När blasten börjar falla hjälper torka i stället avmognaden.</p>"""),
("morot", "Morot", """
<p>För groningen behövs täta givor på 5 till 8 mm. När plantorna har etablerat sig gynnar en torrare period att rötterna växer på djupet. Behovet är störst när blasten täcker raderna. Sena växlingar mellan torka och regn kan ge sprickor. Bevattning från fyra till fem örblad kan minska risken för skorv.</p>"""),
("kal", "Blomkål, broccoli och kålrot", """
<p>Vattna med små givor flera gånger efter plantering tills plantorna har rotat sig, och se till att klumpen är blöt när den planteras. Blomkål som får torka bildar sämre bladtäckning över huvudet och skörden drar ut på tiden. Broccoli ska inte heller torka, men för mycket vatten ger utlakning och syrefattig jord. Kålrot klarar sig ofta utan bevattning, men ojämn tillgång ökar risken för sprickor.</p>"""),
("gurka", "Frilandsgurka", """
<p>Räkna med 15 till 20 mm per giva. Större givor kan kyla jorden. Droppslang, en per rad, är det bästa alternativet. Behovet är störst när frukterna sätts. Torka då ger blom- och fruktfall och kan göra gurkorna beska. Läs mer om <a class="ul" href="../droppbevattning/">droppbevattning</a>.</p>"""
+ src(("Jordbruksverket, Ekologisk grönsaksodling på friland – odlingsbeskrivningar", "https://www2.jordbruksverket.se/download/18.6158fe7914f8dfce46a8f47c/1441265400554/p10_12.pdf"), JV)),
("vatten", "Tänk på vattnets kvalitet", """
<p>Många grönsaker äts råa. Vatten från dammar och vattendrag kan bära bakterier, och de sista dagarna före skörd bör bara vatten av dricksvattenkvalitet användas. Läs mer i guiden om <a class="ul" href="../vattenkvalitet-bevattningsvatten/">bevattningsvattnets kvalitet</a>, och om vad du gör vid <a class="ul" href="../algblomning-bevattningsdamm/">algblomning i dammen</a>.</p>"""),
("limna", "Mät i stället för att gissa", """
<p>Med grunda rötter är marginalerna små. En <a class="ul" href="../markfuktsensor/">markfuktsensor</a> i raden visar när det är dags. Limna, ett projekt på LTH, bygger en <a class="ul" href="../matboj/">mätboj</a> för bevattningsdammen och en app där markfukt, väder och vattnet i dammen ska finnas på samma ställe.</p>"""),
],
"faq": [
("Hur mycket ska man vattna lök?", "Enligt Jordbruksverkets odlingsbeskrivning högst 10 till 15 mm per gång tidigt på säsongen och 15 till 20 mm senare, med jämn fukt fram till mitten av juli."),
("Varför spricker morötter?", "Sprickor kommer ofta av sena växlingar mellan torka och mycket vatten. Jämnare bevattning under tillväxten minskar risken."),
("Vilken bevattning är bäst för grönsaker?", "För radodlade grönsaker med högt värde ger droppbevattning jämn fukt, torra blad och möjlighet att gödsla med vattnet. Kanon och ramp är vanligare på större arealer."),
],
"more": ["droppbevattning", "vattenkvalitet-bevattningsvatten", "bevattning-potatis"],
},
]

SIDOR2 += [{
"slug": "iot-lantbruk",
"title": "IoT i lantbruket: uppkopplade sensorer på gården | Limna",
"desc": "IoT i lantbruket: väderstationer, markfuktsensorer, nivåmätning i dammar och tankar, och larm. Vad du ska tänka på kring täckning, batterier och data.",
"og_title": "IoT i lantbruket",
"og_desc": "Uppkopplade sensorer på gården: vad de gör och vad du ska tänka på.",
"h1": ("IoT i lantbruket,", "utan krångel."),
"h1_plain": "IoT i lantbruket: uppkopplade sensorer på gården",
"crumb": "IoT i lantbruket",
"lead": "IoT, sakernas internet, är egentligen bara mätare och maskiner som skickar sina värden till mobilen i stället för att någon ska gå dit och läsa av. Här är var det gör nytta på gården och vad du ska kolla innan du köper.",
"img": "ax", "caption": "Det mesta som mäts på en gård har mätts länge. Det nya är att du slipper gå dit.",
"published": PUB, "modified": PUB,
"about": ["IoT lantbruk", "sakernas internet", "uppkopplade sensorer", "digitalisering lantbruk", "precisionsodling"],
"sections": [
("vad", "Vad är IoT i lantbruket?", """
<p>IoT står för Internet of Things, på svenska sakernas internet. På en gård betyder det sensorer och maskiner som själva skickar data, till exempel en väderstation som rapporterar regn, en givare som mäter markfukten eller en larmenhet på en pump.</p>
<p>Det är inget nytt att mäta. Det nya är att värdena kommer till dig, ofta flera gånger i timmen, och kan samlas på ett ställe.</p>"""),
("exempel", "Där det gör mest nytta", """
<ul class="dots">
<li><b>Väder.</b> En egen väderstation visar hur mycket regn som faktiskt föll på dina fält, inte på närmaste mätstation.</li>
<li><b>Markfukt.</b> <a class="ul" href="../markfuktsensor/">Markfuktsensorer</a> visar när det är dags att bevattna. Det är grunden i <a class="ul" href="../sensorstyrd-bevattning/">sensorstyrd bevattning</a>.</li>
<li><b>Vatten.</b> Nivån i bevattningsdammen, vattentanken eller brunnen, och vattnets kvalitet. Se <a class="ul" href="../bevattningsdamm/">bevattningsdammen</a>.</li>
<li><b>Larm.</b> En pump som stannat, tryckfall i ledningen eller hög temperatur i ett lager.</li>
<li><b>Djur.</b> Halsband och transpondrar för brunst och hälsa, vanligast i mjölkproduktionen.</li>
</ul>
<p>Gemensamt för de flesta är att de ersätter en tur ut till fältet, eller besvarar en fråga som annars inte blir besvarad förrän det är för sent.</p>"""),
("tank", "Att tänka på innan du köper", """
<ul class="dots">
<li><b>Täckning.</b> Kontrollera att utrustningen fungerar där den ska sitta, inte bara på gårdsplanen. Mobiltäckningen har luckor i många jordbruksområden.</li>
<li><b>Gammal utrustning.</b> 2G- och 3G-näten stängs ned. Enligt Linköpings universitet saknar en hel del utrustning installerad före 2021 stöd för de nyare näten, till exempel larm, väderstationer och bevattningsstyrning. Gör en lista över det du har.</li>
<li><b>Batteri och underhåll.</b> Hur länge räcker batteriet, och vem byter det? En sensor ute på fältet ska inte bli ett nytt jobb.</li>
<li><b>Data i för många appar.</b> En vanlig klagan är att varje leverantör har sin egen app och att data inte går att flytta mellan dem. Fråga om export och om vem som äger datan.</li>
<li><b>Vad gör du med siffran?</b> Mycket data samlas in men används aldrig. Börja med frågan du vill ha svar på, inte med sensorn.</li>
</ul>"""
+ src(("Linköpings universitet, Nedsläckningen av 2G och 3G närmar sig (2025)", "https://liu.se/nyhet/nedslackningen-av-2g-och-3g-narmar-sig-lantbrukare-uppmanas-agera-nu"),
      ("Analysys Mason för Jordbruksverket, Förstudie: nationellt kunskapsnav för digitaliserat jordbruk (2022)", "https://jordbruksverket.se/download/18.2db0590a19c8d9a3e5c3372/1772094434648/Forstudie-forslag-till-nationellt-kunskapsnav-for-digitaliserat-jordbruk-tga.pdf"))),
("borja", "Börja smått", """
<p>Det brukar fungera bäst att börja med ett problem som redan kostar pengar eller tid, till exempel att åka ut och titta på dammen varje dag under bevattningssäsongen, och lösa det först. Sedan kommer nästa.</p>
<p>IoT behöver inte heller betyda AI. Läs mer i <a class="ul" href="../ai-lantbruk/">AI i lantbruket</a> om varför bra mätdata kommer först.</p>"""),
("limna", "Det vi bygger", """
<p>Limna är ett projekt på LTH. Vi bygger en <a class="ul" href="../matboj/">mätboj</a> som ska skicka nivå och vattenkvalitet från bevattningsdammen till en app, där även markfukt och väder ska finnas. Bojen är under utveckling. Du kan <a class="ul" href="../app/">testa demo-appen</a> med en påhittad gård.</p>"""),
],
"faq": [
("Vad är IoT i lantbruket?", "Sensorer och maskiner på gården som själva skickar sina mätvärden över nätet, till exempel väderstationer, markfuktsensorer, nivåmätare i dammar och larm på pumpar."),
("Påverkar nedstängningen av 2G och 3G lantbruket?", "Ja. Larm, väderstationer, bevattningsstyrning och annan uppkopplad utrustning som bara stödjer 2G eller 3G slutar fungera. Utrustning installerad före 2021 är särskilt utsatt."),
("Var ska man börja med uppkopplade sensorer?", "Med ett konkret problem som redan kostar tid eller pengar, till exempel bevattningen eller vattnet i dammen, och med utrustning vars data går att exportera."),
],
"more": ["sensorstyrd-bevattning", "ai-lantbruk", "markfuktsensor"],
}]
