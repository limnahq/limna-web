# English texts, one to one with innehall3.py. Same rules as en_innehall.py.
# Prices and grant amounts keep their source and date, and stay in Swedish kronor.
from en_innehall2 import JV, src

PUB = "2026-12-23"

SJV_DAMM = ("Swedish Board of Agriculture, Investment grant for irrigation ponds (in Swedish)",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/vatmarker-vattenvard-kalkfilterdiken-och-bevattningsdammar/bevattningsdammar")
SJV_KONK = ("Swedish Board of Agriculture, Investment grant for increased competitiveness (in Swedish)",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/investeringsstod-for-jordbruk-tradgard-och-rennaring/okad-konkurrenskraft")
SJV_PREC = ("Swedish Board of Agriculture, Payment for precision agriculture: planning (in Swedish)",
            "https://jordbruksverket.se/stod/jordbruk-tradgard-och-rennaring/jordbruksmark/precisionsjordbruk---planering")
CROPSAT = ("Greppa Näringen, CropSAT (in Swedish)", "https://greppa.nu/rakna-och-gor-sjalv/rakna-sjalv/cropsat")
VERA = ("Greppa Näringen, Vera (in Swedish)", "https://greppa.nu/rakna-och-gor-sjalv/rakna-sjalv/vera")
DATAVAXT = ("Dataväxt, Compare packages (in Swedish)", "https://datavaxt.com/sv/paket/jamfor/")
LIU = "https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/"
AGDA = ("Linköping University, A digital adviser for Swedish farmers (in Swedish)", LIU + "en-digitala-radgivare-for-svenska-lantbrukare")
CHARLIE = ("Linköping University, Satellite measurement of soil moisture (in Swedish)", LIU + "satellitmatning-av-markfukt")
TOOLBOX = ("Linköping University, A digital toolbox for smarter farming (in Swedish)", LIU + "digital-verktygslada-for-smartare-lantbruk")
DRONARE = ("Linköping University, Use of drones in agriculture (in Swedish)", LIU + "anvandning-av-dronare-i-jordbruket")
LIU_TEKNIK = ("Linköping University, We have to start using the technology we already have (2025, in Swedish)",
              "https://liu.se/nyhet/vi-maste-borja-anvanda-den-teknik-vi-redan-har")
SMHI_MARK = ("SMHI, Soil moisture (in Swedish)", "https://www.smhi.se/vader/mark-och-vatten/markfuktighet")
SGU_GV = ("Geological Survey of Sweden, Current groundwater levels (in Swedish)", "https://www.sgu.se/grundvatten/grundvattennivaer/aktuella-grundvattennivaer/")
SGU_KART = ("Geological Survey of Sweden, Map viewer (in Swedish)", "https://www.sgu.se/produkter-och-tjanster/kartor/kartvisaren/")
DSMS = ("SLU and SGU, Digital arable soil map: DSMS 2025 (in Swedish)",
        "https://www.sgu.se/globalassets/samhallsplanering/planering-och-markanvandning/markanvandning/digitala-akermarkskartan---beskrivning.pdf")
LUOKO = ("LUOKO, Irrigation in arable farming (2023, Swedish edition)",
         "https://adm.greppa.nu/download/18.46ae4116195bf598eeecea2/1742896579830/Bevattning_i_akerbruket_SVE_Lopullinen_verkkoversio.cleaned.pdf")

KAPACITET = """
<form class="calc" id="kap" onsubmit="return false" aria-describedby="kap-ut">
<label><span>Area to irrigate</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="20"><em>ha</em></label>
<label><span>Crop need per day</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="4"><em>mm</em></label>
<label><span>Running time per day</span><input type="number" inputmode="decimal" min="0" max="24" step="any" name="tim" value="16"><em>h</em></label>
<label><span>Each application</span><input type="number" inputmode="decimal" min="0" step="any" name="giva" value="25"><em>mm</em></label>
</form>
<div class="calc-ut" id="kap-ut" aria-live="polite">
<p><b id="p-flode">–</b><span>cubic metres per hour needed</span></p>
<p><b id="p-dygn">–</b><span>cubic metres per day</span></p>
<p><b id="p-ha">–</b><span>hectares you cover per day</span></p>
<p><b id="p-varv">–</b><span>days for one round</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("kap"), $ = id => document.getElementById(id);
  const fmt = (n, d = 0) => isFinite(n) && n > 0 ? n.toLocaleString("en-GB", {maximumFractionDigits: d}) : "–";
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
<label><span>Rain or application</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="25"><em>mm</em></label>
<label><span>Area</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="1"><em>ha</em></label>
</form>
<div class="calc-ut" id="omv-ut" aria-live="polite">
<p><b id="o-m3">–</b><span>cubic metres of water</span></p>
<p><b id="o-l">–</b><span>litres of water</span></p>
<p><b id="o-lm">–</b><span>litres per square metre</span></p>
<p><b id="o-m2">–</b><span>square metres of area</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("omv"), $ = id => document.getElementById(id);
  const fmt = n => isFinite(n) ? n.toLocaleString("en-GB", {maximumFractionDigits: 1}) : "–";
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
"title": "Apps for farmers in Sweden: free and paid | Limna",
"desc": "Which app suits your farm? Apps and programs for crop planning, satellite images, weather, irrigation and AI used on Swedish farms, with prices and what is free.",
"og_title": "Apps for farmers",
"og_desc": "Crop planning, satellite images, weather, irrigation and AI. What is free and what costs.",
"h1": ("Apps for", "farmers."),
"h1_plain": "Apps for farmers: crop planning, weather, irrigation and AI",
"crumb": "Apps for farmers",
"lead": "There are more farming apps than anyone has time to try. Here is a selection that works for Swedish farms, sorted by what it solves, with prices and what is free. Most of them are in Swedish.",
"img": "gard", "caption": "The best app is the one that still gets used in July.",
"published": PUB, "modified": PUB,
"about": ["farming app", "agriculture app", "crop planning software", "irrigation app", "digital tools for farmers"],
"sections": [
("oversikt", "Overview: app, task and price", """
<div class="tabell"><table>
<thead><tr><th>Tool</th><th>Solves</th><th>Price</th></tr></thead>
<tbody>
<tr><td>Vera</td><td>Fertiliser plan, plant nutrients, climate</td><td>Free</td></tr>
<tr><td>CropSAT</td><td>Satellite images and prescription files</td><td>Free</td></tr>
<tr><td>Dataväxt</td><td>Crop plan, spray records, field documentation</td><td>From 2,595 SEK/year plus 8 SEK/ha</td></tr>
<tr><td>Agda</td><td>AI assistant for questions and the farm's figures</td><td>Free to start</td></tr>
<tr><td>Charlie.ag</td><td>Soil moisture from satellite</td><td>60 SEK/ha for test pilots in 2026</td></tr>
<tr><td>SMHI and SGU</td><td>Soil moisture and groundwater on a map</td><td>Free</td></tr>
</tbody></table></div>
<p>The information comes from the suppliers' own pages, Greppa Näringen and Linköping University in December 2026. We have not tested everything ourselves, and prices change, so check before you decide. Nobody has paid to be included.</p>"""),
("vaxtodling", "Crop plan and documentation", """
<dl>
<dt>Vera (free)</dt><dd>Greppa Näringen's calculation program for the computer. You can make a fertiliser plan and pull fields, areas and crops from an already submitted SAM application (the Swedish single application for farm payments), so you don't have to enter them again. The program is free, but you order a product key first.</dd>
<dt>Dataväxt</dt><dd>The crop planning program CropPLAN with an app for documenting work in the field. The Standard package costs 2,595 SEK per year plus 8 SEK per hectare, and Plus 4,995 SEK plus 12 SEK per hectare.</dd>
</dl>
<p>Do you need a crop plan for the payment for precision agriculture? Read about the conditions in the guide on <a class="ul" href="../precisionsodling/">precision agriculture</a>.</p>"""),
("satellit", "Satellite images of the fields", """
<p><b>CropSAT</b> shows the variation in biomass on your fields. In clear weather new images come about two days in five. You can make a nitrogen requirement map and download a prescription file for the fertiliser spreader.</p>
<p>For soil moisture there is the Swedish <b>Charlie.ag</b>, which uses satellite data to show how wet or dry it is in different parts of the field, without sensors in the ground.</p>"""),
("vader", "Weather, soil moisture and groundwater", """
<p>Most weather apps build on the same forecasts. More interesting for cropping is how things stand compared with normal:</p>
<ul class="dots">
<li><b>SMHI's soil moisture map</b> shows whether there is more or less water for the plants than is usual for the day.</li>
<li><b>The Geological Survey of Sweden's groundwater level maps</b> are updated every Tuesday.</li>
</ul>
<p>We have gathered them in the guide on <a class="ul" href="../kartor-lantbruk/">maps for farmers</a>.</p>"""),
("ai", "AI apps for farming", """
<dl>
<dt>Agda</dt><dd>A Swedish AI assistant where you ask questions in plain Swedish about crops, finances and machinery. It can be connected to the farm's own documents, for example settlement statements. Free to start using.</dd>
<dt>FarmToolbox.ai</dt><dd>A collection of small web tools, built by a Swedish farmer. Among other things seed rate calculation, weather and budgets. Several are free and some parts use AI.</dd>
</dl>
<p>AI can be wrong and sound sure at the same time. Check doses, rules and grants against the original source. More about what the technology can do in <a class="ul" href="../ai-lantbruk/">AI in agriculture</a>.</p>"""),
("bevattning", "An app for field irrigation", """
<p>Search for an irrigation app and you mostly get garden controllers. Field crops need something else: how much water the soil has left, what the weather is doing and how much is in the pond.</p>
<p>That is the app we are building at Limna, a project at LTH, Lund University. It is not a finished product, but you can <a class="ul" href="../app/">try the demo right in the browser</a> (in Swedish) without installing anything. There you see fields, soil moisture, weather and the pond in one place, with suggestions for what to irrigate first.</p>"""),
("valja", "How to choose", """
<ul class="dots">
<li><b>Start with the problem.</b> Which task takes time or goes wrong today? Choose an app for that, not five.</li>
<li><b>Try it during the season.</b> An app that feels good in January can be too fiddly with gloves on in July.</li>
<li><b>Can you get your data out?</b> Ask about export before you enter ten years of history.</li>
<li><b>Does it work without coverage?</b> Test it at the far end of the farm, not at the kitchen table.</li>
<li><b>What does it cost on your area?</b> Count the fee per hectare, not just the base price.</li>
</ul>"""
+ src(VERA, CROPSAT, DATAVAXT, AGDA, CHARLIE, TOOLBOX, SMHI_MARK)),
],
"faq": [
("Which farming apps are free?", "Among the Swedish tools, Vera from Greppa Näringen and CropSAT are free. SMHI's soil moisture map and the Geological Survey of Sweden's groundwater level maps are also free. The AI assistant Agda is free to start using."),
("Is there a free crop planning program?", "Vera from Greppa Näringen is free and includes a fertiliser plan that can pull fields and crops from your SAM application."),
("Is there an app for field irrigation?", "There are services for soil moisture, for example from satellite or sensors. Limna is building an app that weighs together soil moisture, weather and the water in the pond. It exists as a demo, but is not a finished product."),
],
"more": ["smart-lantbruk", "ai-lantbruk", "precisionsodling", "kartor-lantbruk", "smart-bevattning", "bevattningskalkylator"],
},
# ---------------------------------------------------------------------------
{
"slug": "smart-lantbruk",
"title": "Smart farming: technology that pays off on the farm | Limna",
"desc": "What is smart farming? Sensors, satellite images, drones, auto-steering and AI in agriculture, what works today and where to start.",
"og_title": "Smart farming",
"og_desc": "Sensors, satellites, drones and AI. What does good and where to start.",
"h1": ("Smart farming,", "for real."),
"h1_plain": "Smart farming: technology that pays off on the farm",
"crumb": "Smart farming",
"lead": "Smart farming means that decisions on the farm rest on measurements and data. Much of the technology is already in the machines. Here is what does good, and where it makes sense to start.",
"img": "vete", "caption": "What is smart is not the technology, but the decision it leads to.",
"published": PUB, "modified": PUB,
"about": ["smart farming", "smart agriculture", "digital agriculture", "agtech", "agricultural technology"],
"sections": [
("vad-ar", "What is smart farming?", """
<p>Smart farming is an umbrella term for technology that measures, gathers and uses data in agriculture: sensors, satellite images, GPS, connected machines, apps and AI. Other words for roughly the same thing are smart agriculture, digital agriculture and agriculture 4.0. The companies developing the technology are often called <b>agtech</b>.</p>
<p>The words overlap, but there is a difference from <a class="ul" href="../precisionsodling/">precision agriculture</a>. Precision agriculture is about adapting inputs within the field. Smart farming is broader and also covers animals, water, buildings and finances.</p>"""),
("exempel", "Six examples from the farm", """
<dl>
<dt>Auto-steering</dt><dd>GPS guidance reduces overlap and makes long days easier. Often the first step, because the benefit is felt straight away in the cab.</dd>
<dt>Satellite images</dt><dd>Show how the crop varies within the field and can provide a basis for variable-rate fertilising. <a class="ul" href="../app-lantbruk/">CropSAT is free</a>.</dd>
<dt>Drones</dt><dd>Used among other things to find roe deer fawns before mowing, map game damage and spot poorly drained patches.</dd>
<dt>Sensors in soil and water</dt><dd><a class="ul" href="../markfuktsensor/">Soil moisture sensors</a>, weather stations and level meters that send values to your phone. More in <a class="ul" href="../iot-lantbruk/">IoT in agriculture</a>.</dd>
<dt>Smart irrigation</dt><dd>Soil moisture, forecast and available water decide which field is irrigated and when. See <a class="ul" href="../smart-bevattning/">smart irrigation</a>.</dd>
<dt>AI</dt><dd>Interprets images, makes forecasts and answers questions. See <a class="ul" href="../ai-lantbruk/">AI in agriculture</a>.</dd>
</dl>"""),
("hinder", "The technology is there, but not used", """
<p>The biggest problem is rarely that the technology is missing. Daniel Carlsson, a precision agriculture specialist at the Swedish dealer Åhmans Traktorcentrum, estimates that Swedish farmers only use 20 to 30 percent of the capacity in the high-tech machines they already have. What is often missing is time to learn, and advice on how to use the technology in the work.</p>
<p>Other common obstacles are that data gets stuck in different suppliers' systems, that coverage is poor in the fields and that nobody has worked out what the investment should pay back.</p>"""),
("borja", "Where to start?", """
<ul class="dots">
<li><b>Use what you have.</b> Check what the tractor, sprayer and combine can already log before you buy something new.</li>
<li><b>Take the free tools first.</b> Satellite images, <a class="ul" href="../kartor-lantbruk/">soil maps and soil moisture maps</a> cost nothing.</li>
<li><b>Pick one decision to improve.</b> For example when to irrigate, or where in the field the nitrogen is needed.</li>
<li><b>Work out the benefit.</b> What does the decision cost when it goes wrong today?</li>
<li><b>Evaluate after a season.</b> Keep what changed what you did. Drop the rest.</li>
</ul>"""),
("vatten", "Water is often the weak spot", """
<p>Seed and fertiliser are often planned carefully. Water is more often steered by feel: how much is in the pond, which field is next and whether the rain in the forecast will really come.</p>
<p>That is where Limna starts. We are a project at LTH, Lund University, building decision support for irrigation, with a <a class="ul" href="../matboj/">monitoring buoy</a> in the pond and an app that weighs together water, soil moisture and weather. The buoy is under development, but you can <a class="ul" href="../app/">try the app as a demo</a> (in Swedish).</p>"""
+ src(LIU_TEKNIK, DRONARE, CROPSAT)),
],
"faq": [
("What does smart farming mean?", "That decisions on the farm rest on measurements and data from, for example, sensors, satellites and machines, instead of only on experience and fixed schedules."),
("What is the difference between smart farming and precision agriculture?", "Precision agriculture means adapting fertiliser, crop protection and irrigation to variation within the field. Smart farming is a broader term that also covers animals, water, buildings and finances."),
("What is agtech?", "Agtech is short for agricultural technology and is used for technology and companies developing solutions for agriculture, for example sensors, robots, software and AI."),
("Is smart farming only for large farms?", "No. Satellite images, maps and several programs are free and work whatever the area. Expensive equipment, on the other hand, often needs more area or a higher value per hectare to pay for itself."),
],
"more": ["ai-lantbruk", "app-lantbruk", "precisionsodling", "iot-lantbruk", "smart-bevattning", "kartor-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "precisionsodling",
"title": "Precision agriculture: how it works and the Swedish payment | Limna",
"desc": "Precision agriculture in practice: soil mapping, prescription files, satellite images and precision irrigation. Plus conditions and amounts for the Swedish payment for precision agriculture.",
"og_title": "Precision agriculture",
"og_desc": "The technology, the payment and where to start. With amounts and conditions for 2026.",
"h1": ("Precision agriculture,", "from map to field."),
"h1_plain": "Precision agriculture: the technology, the payment and where to start",
"crumb": "Precision agriculture",
"lead": "Precision agriculture means that every part of the field gets what it needs. Here is how it is done, what it takes and which payment you can apply for in Sweden.",
"img": "ax", "caption": "Same field, different soil. That is why one and the same application is rarely enough.",
"published": PUB, "modified": PUB,
"about": ["precision agriculture", "precision farming", "precision irrigation", "prescription map", "soil mapping"],
"sections": [
("vad-ar", "What is precision agriculture?", """
<p>A field is rarely the same everywhere. Clay content, organic matter, slope and drainage vary, and so does what the crop needs. In precision agriculture you measure the variation and adapt lime, fertiliser, seed, crop protection or water to it, instead of applying the same amount over the whole field.</p>"""),
("steg", "How it is done, step by step", """
<ul class="dots">
<li><b>Map the soil.</b> Soil mapping shows pH, phosphorus and potassium. Digital maps show clay content and soil type, see <a class="ul" href="../kartor-lantbruk/">maps for farmers</a>.</li>
<li><b>Follow the crop.</b> Satellite images, drones or a sensor on the tractor show where the crop is dense or thin.</li>
<li><b>Make a prescription file.</b> The map is turned into a file that tells the spreader how much to apply where. In CropSAT you can make one for free.</li>
<li><b>Apply at a variable rate.</b> It needs GPS and a machine that can take the file.</li>
<li><b>Follow up.</b> Compare with the yield map and adjust next year.</li>
</ul>"""),
("stod", "The Swedish payment for precision agriculture", """
<p>Farmers in Sweden with arable land can apply for the <b>payment for precision agriculture: planning</b>. For 2026 it is <b>31.28 euros per hectare</b>, which at the year's exchange rate is about 354 Swedish kronor. The amount is set every autumn and must lie between 20 and 41 euros.</p>
<p>So the payment is for the planning, not for buying machines. For 2026 the requirements included:</p>
<ul class="dots">
<li>a crop plan with a fertiliser plan for all fields with arable land</li>
<li>a nutrient balance from one of the last three years</li>
<li>a soil map no more than ten years old, as a rule with at least one soil sample per hectare</li>
<li>analysis of slurry, if you spread it</li>
<li>a vegetated zone around drainage wells with surface water inlets</li>
<li>at least 4 hectares of farmland in the application</li>
</ul>
<p>You apply in SAM Internet. For 2026 the last day was 9 April. Check the dates and conditions for the year you are applying.</p>"""
+ src(SJV_PREC)),
("bevattning", "Precision irrigation", """
<p>Water can also be varied within the field, but it is less common. A rain gun gives roughly the same application over the whole run. With a boom or <a class="ul" href="../droppbevattning/">drip irrigation</a> it can be steered more precisely.</p>
<p>For most farmers the big gain lies one step earlier: the right field, the right day and the right amount. That requires knowing how much water the soil holds and how much is used up. Read more in <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a> and <a class="ul" href="../sensorstyrd-bevattning/">sensor-based irrigation</a>.</p>"""),
("lonar", "Does it pay?", """
<p>It depends on how much the field varies. On an even field a prescription file makes little difference. On a field with both clay and sand it can make a big one.</p>
<p>The basics have to be in place first. Poor drainage, low pH or a lack of phosphorus and potassium can't be solved with a satellite image. Start with soil mapping, look at free satellite images for a season and then invest.</p>"""
+ src(CROPSAT, DSMS)),
("limna", "Where Limna fits in", """
<p>Limna is a project at LTH, Lund University. We work on the water part: decision support that weighs together soil moisture, weather and the water in the pond and suggests which field to irrigate first. It is under development. <a class="ul" href="../app/">Try the demo</a> (in Swedish) with a made-up farm.</p>"""),
],
"faq": [
("How much is the Swedish payment for precision agriculture?", "The payment for precision agriculture: planning is 31.28 euros per hectare of arable land for 2026, about 354 Swedish kronor. The amount is set every autumn and depends on how many apply."),
("What is a prescription file?", "A file with a map that tells, for example, the fertiliser spreader how large the application should be at each spot in the field. It is also called a prescription map or application file."),
("Are precision agriculture and precision farming the same thing?", "In practice yes. Swedish authorities tend to say precision agriculture (precisionsjordbruk), for example in the name of the Swedish Board of Agriculture's payment."),
],
"more": ["smart-lantbruk", "kartor-lantbruk", "app-lantbruk", "sensorstyrd-bevattning", "ai-lantbruk", "stod-bevattning"],
},
# ---------------------------------------------------------------------------
{
"slug": "stod-bevattning",
"title": "Grants for irrigation and irrigation ponds in Sweden | Limna",
"desc": "Which grants are there for irrigation in Swedish agriculture? An investment grant for irrigation ponds of 40 percent, what doesn't qualify and how to apply.",
"og_title": "Grants for irrigation in Sweden",
"og_desc": "What you can get a grant for, how much and in what order to do it.",
"h1": ("Grants for", "irrigation."),
"h1_plain": "Grants for irrigation and irrigation ponds in Sweden",
"crumb": "Grants for irrigation",
"lead": "In Sweden you can get a grant for an irrigation pond, but rarely for the irrigation machine. Here is what applies according to the Swedish Board of Agriculture, and the order that keeps you from ending up without the money.",
"img": "dammrund", "caption": "The pond can qualify. The pipes and the rain gun normally don't.",
"published": PUB, "modified": PUB,
"about": ["agricultural investment grant", "irrigation pond grant", "irrigation grant", "investment grant for irrigation ponds"],
"sections": [
("kort", "The grants in brief", """
<div class="tabell"><table>
<thead><tr><th>Grant</th><th>Share</th><th>Minimum spend</th><th>Cap</th></tr></thead>
<tbody>
<tr><td>Irrigation ponds</td><td>40 %</td><td>200,000 SEK</td><td>1.6 million SEK per pond</td></tr>
<tr><td>Increased competitiveness, greenhouses and polytunnels</td><td>30 %, or 40 % if you are 40 or younger</td><td>200,000 SEK</td><td>2.4 million SEK over three years in southern Sweden</td></tr>
</tbody></table></div>
<p>In Norrbotten, Västerbotten, Jämtland and Västernorrland the share in the competitiveness grant is ten percentage points higher, and the cap is higher. The figures were checked with the Swedish Board of Agriculture in December 2026.</p>"""),
("damm", "Investment grant for irrigation ponds", """
<p>The grant covers ponds that store water during the winter half of the year so that you can irrigate in the growing season.</p>
<p><b>This can qualify:</b></p>
<ul class="dots">
<li>building the pond, with materials and contractors</li>
<li>design work</li>
<li>fixed structures that bring water in, lead surplus away and regulate the level in the pond</li>
</ul>
<p><b>This doesn't qualify:</b></p>
<ul class="dots">
<li>pipelines and other things mostly used to take water out for irrigation</li>
<li>fees to authorities and courts</li>
<li>your own labour, your own staff and your own materials</li>
</ul>"""),
("villkor", "Three conditions many miss", """
<ul class="dots">
<li><b>Wait before paying.</b> Only spending with an invoice and payment from the day the application came in counts.</li>
<li><b>The water abstraction first.</b> The abstraction that fills the pond must be notified or approved by a court before the grant can be decided. See <a class="ul" href="../anlagga-bevattningsdamm/">Building an irrigation pond</a>.</li>
<li><b>The abstraction must be metered.</b> The installation must have a fixed water meter that totals how much is used. Read about <a class="ul" href="../egenkontroll-vattenuttag/">self-monitoring of water abstraction</a>.</li>
</ul>
<p>The investment must also remain for at least five years after the final payment.</p>"""),
("maskin", "Can you get a grant for an irrigation machine?", """
<p>Normally not. The competitiveness grant covers land and buildings, and conventional field machinery is excluded. Irrigation is only mentioned as part of greenhouses and polytunnels.</p>
<p>There is an opening for <b>new technology</b> that enables innovative and sustainable production systems, with a 40 percent grant. The technology must then not have been on the Swedish market for more than five years. Whether sensors or irrigation control count is up to the county administrative board, so ask before you buy.</p>"""),
("sa-soker", "How to apply, in the right order", """
<ul class="dots">
<li><b>1. Work out the need.</b> How many cubic metres do you need? Use the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>.</li>
<li><b>2. Talk to the county administrative board.</b> They handle the grant and know how much money is left in the county.</li>
<li><b>3. Sort out the water abstraction.</b> A notification or permit takes time.</li>
<li><b>4. Get quotes and apply</b> in the Swedish Board of Agriculture's e-service.</li>
<li><b>5. Wait for the decision.</b> Processing takes about five months for the pond grant, and incomplete applications take longer.</li>
</ul>
<p>If you are planning for next season, winter is the right time to start.</p>"""
+ src(SJV_DAMM, SJV_KONK)),
("limna", "Measure what you build", """
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that shows how much water is left in the pond, and an app that turns it into applications. We are looking for farms that want to test it in 2027.</p>"""),
],
"faq": [
("How large a grant can you get for an irrigation pond in Sweden?", "40 percent of the eligible spending, at most 1,600,000 SEK per pond. The spending must be at least 200,000 SEK."),
("Are there grants for irrigation equipment?", "Normally not for rain guns, pumps and pipes in open fields. Irrigation can be included when you build greenhouses or polytunnels. Ask the county administrative board whether the new technology grant might fit."),
("How long does it take to get a decision?", "About five months for the irrigation pond grant according to the Swedish Board of Agriculture, counted from when the application was sent in. Incomplete applications take longer."),
],
"more": ["anlagga-bevattningsdamm", "egenkontroll-vattenuttag", "bevattningskalkylator", "bevattningsmaskin", "precisionsodling", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattningsmaskin",
"title": "Irrigation machines for farms: work out the right size | Limna",
"desc": "Which irrigation machine do you need? Work out capacity in cubic metres per hour, pump, hose and energy, and what to check on a used machine.",
"og_title": "Irrigation machines for farms",
"og_desc": "Work out the capacity you need before you call the dealer.",
"h1": ("The irrigation machine,", "in the right size."),
"h1_plain": "Irrigation machines for farms: capacity, pump and energy",
"crumb": "Irrigation machine",
"lead": "The most common mistake is not the wrong brand, but the wrong capacity. Work out how much water you need per hour before you compare irrigation machines.",
"img": "spridare", "caption": "The machine has to get round before the first field is dry again.",
"published": PUB, "modified": PUB,
"about": ["irrigation machine", "farm irrigation system", "irrigation pump", "rain gun"],
"sections": [
("rakna", "Work out the capacity", """
<p>Enter your area and how many hours a day you can realistically run.</p>""" + KAPACITET),
("behov", "How much should you count on?", """
<ul class="dots">
<li><b>High-value crops on light soil:</b> at least 5 mm per day, that is 50 cubic metres per hectare and day, according to the Swedish Board of Agriculture.</li>
<li><b>Less sensitive crops and soils that hold more water:</b> 3 to 4 mm per day can be enough.</li>
<li><b>Running time:</b> subtract moves, wind and hiccups. Moving a machine with a rain gun takes around 30 minutes, with a boom around 45.</li>
</ul>
<div class="ex"><b>Example.</b> 20 hectares at 4 mm per day is 800 cubic metres. If you run 16 hours a day you need 50 cubic metres an hour. If you only manage 10 hours you need 80, and then both pump and pipes have to be larger.</div>"""
+ src(JV, LUOKO)),
("storlek", "Common sizes", """
<p>Irrigation machines range from about 0.5 hectares per day up to around 8. The water need is then between 5 and 80 cubic metres an hour. A rain gun often irrigates a strip 40 to 80 metres wide.</p>
<p>The hose length should suit your fields, and its diameter should suit the flow. A hose that is too narrow eats pressure, and you pay for that in energy every hour.</p>"""),
("pump", "Pump: electric or diesel?", """
<p>The pump has to manage both the flow and the pressure. The pressure goes on three things: the rain gun's nozzle, friction in pipes and hose, and the height difference between the water and the field. Ten metres of height costs about 1 bar.</p>
<ul class="dots">
<li><b>Electric</b> is cheaper to run and needs less supervision, but you need a sufficient grid connection at the water.</li>
<li><b>Diesel or tractor</b> is flexible and cheaper to buy if the tractor is already there, but more expensive per hour.</li>
<li><b>A variable-speed drive</b> on an electric pump can cut consumption when you run fewer machines or switch from rain gun to boom.</li>
</ul>
<div class="ex"><b>Worked example for electricity.</b> At 10 bar at the pump and 60 percent efficiency, about 0.46 kWh is used per cubic metre. An application of 25 mm over a hectare is 250 cubic metres, so around 115 kWh. Our own calculation, your figures depend on pressure and pump.</div>"""),
("begagnad", "Buying a used irrigation machine", """
<ul class="dots">
<li><b>The hose.</b> The most expensive part to replace. Look for kinks, joints and cracks, and ask to see it fully pulled out.</li>
<li><b>The rewind.</b> Check that the speed is even and that the automatic stop works.</li>
<li><b>Turbine and gearbox.</b> Listen for odd noises and look for leaks.</li>
<li><b>Nozzles.</b> Worn nozzles give uneven spread, but are cheap to replace.</li>
<li><b>Test it with water.</b> Ideally at the pressure you will have yourself.</li>
<li><b>Buy in winter.</b> Demand rises quickly when it is dry.</li>
</ul>"""),
("vatten", "Is there enough water?", """
<p>The biggest machine doesn't help if the pond is empty in July. Work out how many applications you have in the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>, and check what you may take in the guide on <a class="ul" href="../egenkontroll-vattenuttag/">water abstraction</a>. If water is limited, a boom or drip may be better, see the <a class="ul" href="../bevattningsmetoder/">comparison of methods</a>.</p>
<p>Limna is a project at LTH, Lund University, building decision support for those who have more fields than water. In the <a class="ul" href="../app/">demo app</a> (in Swedish) you can see how it prioritises. We don't sell irrigation machines.</p>"""),
],
"faq": [
("How large an irrigation machine do I need?", "Multiply the area in hectares by the need in millimetres per day and by 10, and divide by the running hours. 20 hectares, 4 mm and 16 hours gives 50 cubic metres an hour."),
("How many hectares can an irrigation machine cover per day?", "From about 0.5 up to around 8 hectares per day depending on size, according to the Swedish Board of Agriculture."),
("Can you get a grant for an irrigation machine in Sweden?", "Normally not. The irrigation pond grant covers the pond itself, and conventional field machinery is excluded from the competitiveness grant."),
],
"more": ["bevattningsmetoder", "bevattningskalkylator", "nar-ska-man-bevattna", "stod-bevattning", "droppbevattning", "mm-till-kubikmeter"],
},
# ---------------------------------------------------------------------------
{
"slug": "kartor-lantbruk",
"title": "Maps for farmers in Sweden: soil type, clay, soil moisture | Limna",
"desc": "Free maps for Swedish agriculture: soil type map, clay content map, soil moisture, groundwater levels and satellite images. Where to find them and what they are good for.",
"og_title": "Free maps for farmers",
"og_desc": "Soil type, clay content, soil moisture, groundwater and satellite images in one place.",
"h1": ("Free maps", "for farmers."),
"h1_plain": "Maps for farmers: soil type, clay content, soil moisture and groundwater",
"crumb": "Maps for farmers",
"lead": "Swedish authorities and universities have maps of your soil, your water and your crop. They are free, but scattered. Here they are in one place, with what they show and what they are not good for. The maps are in Swedish.",
"img": "gard", "caption": "The map gives a first guess. The spade gives the answer.",
"published": PUB, "modified": PUB,
"about": ["soil type map", "clay content map", "soil moisture map", "groundwater level map", "Digital arable soil map"],
"sections": [
("oversikt", "Which map answers what?", """
<div class="tabell"><table>
<thead><tr><th>Question</th><th>Map</th><th>From</th></tr></thead>
<tbody>
<tr><td>How much clay and sand does the field have?</td><td><a class="ul" href="#lerhalt">Digital arable soil map</a></td><td>SLU and SGU</td></tr>
<tr><td>Which soil type lies underneath?</td><td><a class="ul" href="#jordart">Soil type map</a></td><td>SGU</td></tr>
<tr><td>Is it drier than normal?</td><td><a class="ul" href="#markfukt">Soil moisture</a></td><td>SMHI</td></tr>
<tr><td>How is the groundwater?</td><td><a class="ul" href="#grundvatten">Groundwater levels</a></td><td>SGU</td></tr>
<tr><td>Where does the crop grow worse?</td><td><a class="ul" href="#satellit">CropSAT</a></td><td>Greppa Näringen, Dataväxt</td></tr>
</tbody></table></div>"""),
("lerhalt", "Clay content map: the Digital arable soil map", """
<p>Shows the estimated content of clay, sand and organic matter in the topsoil, 0 to 20 cm, for farmland from Skåne to Gävleborg. The 2025 version has 20 × 20 metre squares and replaces the 2019 one, which had 50 × 50 metres.</p>
<p><b>Good for:</b> seeing how a field varies, choosing where to take soil samples or place a <a class="ul" href="../markfuktsensor/">soil moisture sensor</a>, and estimating how much water the soil holds.</p>
<p><b>Watch out:</b> the values are modelled and can differ clearly from a real soil sample. The organic matter content is especially uncertain. SLU recommends comparing with your own analyses.</p>"""),
("jordart", "Soil type map from SGU", """
<p>The Geological Survey of Sweden's map viewer shows where the soil types lie in Sweden, for example till, clay, glaciofluvial sediment and peat. It describes the soil geologically, not the topsoil you farm.</p>
<p><b>Good for:</b> judging whether a pond can hold water, or where a well might give water. <b>Not enough for:</b> deciding. Dig test pits before you <a class="ul" href="../anlagga-bevattningsdamm/">build a pond</a>.</p>"""),
("markfukt", "Soil moisture map from SMHI", """
<p>Shows whether there is more or less water for the plants than is normal for that particular day, compared with 1981 to 2010. "Below normal" means drier than three quarters of the years.</p>
<p><b>Good for:</b> seeing whether drought is on its way in your part of the country. <b>Not enough for:</b> deciding whether a particular field should be irrigated today. The map is a model and doesn't know about your applications. That needs a sensor or a <a class="ul" href="../nar-ska-man-bevattna/">water balance</a>.</p>
<p>Don't confuse it with the soil moisture maps for forestry. They show where the ground tends to be wet because of the terrain, not how it is right now.</p>"""),
("grundvatten", "Groundwater levels on a map", """
<p>SGU updates its maps every Tuesday at 12 noon. You can choose small or large groundwater reservoirs and see the deviation from normal for the season. Small reservoirs react quickly to rain, large ones slowly.</p>
<p><b>Good for:</b> understanding in spring whether there is a risk of water shortage and abstraction restrictions. Read more in <a class="ul" href="../torka-lantbruk/">Drought and water shortage</a>. For your own well you need to <a class="ul" href="../mata-vattenniva/">measure the level yourself</a>.</p>"""),
("satellit", "Satellite images: CropSAT", """
<p>Shows the variation in biomass. In clear weather new images come about two days in five. You can make a nitrogen requirement map and download a prescription file. More about that in <a class="ul" href="../precisionsodling/">precision agriculture</a>.</p>"""),
("ihop", "Lay the maps on top of each other", """
<p>One map shows a difference. Two maps can explain it. If the crop is always thin where the clay content is low, it is probably the water that runs out first. Then it can pay to irrigate that part earlier.</p>
<p>In the app we are building at Limna, a project at LTH, the soil type is fetched from SGU and the forecast from SMHI when you add your farm. <a class="ul" href="../app/">Try the demo</a> (in Swedish).</p>"""
+ src(DSMS, SGU_KART, SMHI_MARK, SGU_GV, CROPSAT)),
],
"faq": [
("Where can I find a clay content map for Sweden?", "The Digital arable soil map from SLU and SGU shows the estimated clay content in the topsoil for farmland from Skåne to Gävleborg county. The 2025 version has a resolution of 20 by 20 metres."),
("How often is the groundwater level map updated?", "The Geological Survey of Sweden updates its maps of current groundwater levels every Tuesday at 12 noon."),
("Does SMHI's soil moisture map show whether I should irrigate?", "No. It shows whether the area is drier or wetter than normal. For a single field you need a soil moisture sensor or your own water balance, because the map doesn't know how you have irrigated."),
],
"more": ["precisionsodling", "markfuktsensor", "torka-lantbruk", "app-lantbruk", "mata-vattenniva", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "mm-till-kubikmeter",
"title": "Convert mm to litres and cubic metres per hectare | Limna",
"desc": "How much is 1 mm of rain? Convert millimetres to litres and cubic metres per hectare right on the page. With a table for common applications and areas.",
"og_title": "Millimetres to cubic metres per hectare",
"og_desc": "1 mm is 1 litre per square metre and 10 cubic metres per hectare. Work it out directly.",
"h1": ("Millimetres to", "cubic metres."),
"h1_plain": "Convert millimetres to litres and cubic metres per hectare",
"crumb": "Millimetres to cubic metres",
"lead": "1 mm of rain is 1 litre per square metre, or 10 cubic metres per hectare. Convert your own figure here.",
"img": "droppar", "caption": "A millimetre sounds like little. Over ten hectares it is a hundred cubic metres.",
"published": PUB, "modified": PUB,
"about": ["rainfall mm", "mm to litres", "cubic metres per hectare", "irrigation application"],
"sections": [
("rakna", "Convert", OMVANDLA),
("tabell", "Table: mm to cubic metres", """
<div class="tabell"><table>
<thead><tr><th>Amount</th><th>1 ha</th><th>5 ha</th><th>10 ha</th><th>20 ha</th></tr></thead>
<tbody>
<tr><td>1 mm</td><td>10 m³</td><td>50 m³</td><td>100 m³</td><td>200 m³</td></tr>
<tr><td>5 mm</td><td>50 m³</td><td>250 m³</td><td>500 m³</td><td>1,000 m³</td></tr>
<tr><td>10 mm</td><td>100 m³</td><td>500 m³</td><td>1,000 m³</td><td>2,000 m³</td></tr>
<tr><td>20 mm</td><td>200 m³</td><td>1,000 m³</td><td>2,000 m³</td><td>4,000 m³</td></tr>
<tr><td>25 mm</td><td>250 m³</td><td>1,250 m³</td><td>2,500 m³</td><td>5,000 m³</td></tr>
<tr><td>30 mm</td><td>300 m³</td><td>1,500 m³</td><td>3,000 m³</td><td>6,000 m³</td></tr>
</tbody></table></div>"""),
("varfor", "Why does it add up?", """
<p>One millimetre of water over a square metre is 0.001 m × 1 m² = 0.001 m³, that is one litre. A hectare is 10,000 square metres, so it comes to 10,000 litres or 10 cubic metres.</p>
<ul class="dots">
<li><b>mm to m³ per hectare:</b> multiply by 10.</li>
<li><b>m³ per hectare to mm:</b> divide by 10.</li>
<li><b>1 cubic metre</b> = 1,000 litres.</li>
<li><b>1 hectare</b> = 10,000 m² = about 2.5 acres.</li>
</ul>"""),
("giva", "How many mm did the machine give?", """
<p>If you know the flow you can work backwards: divide the cubic metres by the area in hectares and then by 10.</p>
<div class="ex"><b>Example.</b> The machine gave 40 cubic metres an hour for 10 hours, so 400 cubic metres. The field is 1.6 hectares. 400 ÷ 1.6 ÷ 10 = 25 mm. A little is lost on the way, so what the crop gets is less.</div>
<p>The surest way is to put out a few rain gauges in the run and compare.</p>"""),
("vidare", "Keep calculating", """
<ul class="dots">
<li><a class="ul" href="../bevattningskalkylator/">How many applications will the pond give?</a></li>
<li><a class="ul" href="../bevattningsmaskin/">How large an irrigation machine do you need?</a></li>
<li><a class="ul" href="../nar-ska-man-bevattna/">How large should the application be?</a></li>
</ul>
<p>This page is made by Limna, a project at LTH, Lund University, building decision support for irrigation. In the <a class="ul" href="../app/">demo app</a> (in Swedish) the conversion is done for you.</p>"""),
],
"faq": [
("How many litres is 1 mm of rain?", "1 mm of rain is 1 litre per square metre. On a hectare that is 10,000 litres, or 10 cubic metres."),
("How many cubic metres is 20 mm on a hectare?", "200 cubic metres. Multiply millimetres by 10 to get cubic metres per hectare."),
("How many square metres is a hectare?", "A hectare is 10,000 square metres, for example an area of 100 by 100 metres."),
],
"more": ["bevattningskalkylator", "bevattningsmaskin", "nar-ska-man-bevattna", "mata-vattenniva", "bevattningsdamm", "app-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "mata-vattenniva",
"title": "Measuring water level in a pond, well or tank: methods | Limna",
"desc": "How to measure the water level in a pond, dug well, borehole or tank. Plumb line, gauge post, pressure sensor, ultrasound and radar, and how to convert to litres.",
"og_title": "Measuring water level in a pond, well and tank",
"og_desc": "From a string with a weight to a pressure sensor, and how to turn the level into litres.",
"h1": ("Measuring water level", "in ponds and wells."),
"h1_plain": "Measuring water level in a pond, well and tank",
"crumb": "Measuring water level",
"lead": "You can measure a water level with a piece of string or with a sensor that sends the value to your phone. Here are the methods, what they suit and how to convert the level into litres.",
"img": "dammbrygga", "caption": "The level is easy to measure. The hard part is doing it every day.",
"published": PUB, "modified": PUB,
"about": ["measuring water level", "water level meter", "well level meter", "measuring water depth"],
"sections": [
("metoder", "The methods compared", """
<div class="tabell"><table>
<thead><tr><th>Method</th><th>Suits</th><th>Keep in mind</th></tr></thead>
<tbody>
<tr><td>Weight on a string or tape measure</td><td>Well, water depth from a boat</td><td>Cheap, but you have to be there</td></tr>
<tr><td>Gauge post (graduated post)</td><td>Pond, lake</td><td>Read from a distance, can be shifted by ice</td></tr>
<tr><td>Pressure sensor</td><td>Well, pond, tank</td><td>Precise, but air pressure must be subtracted</td></tr>
<tr><td>Ultrasound or radar</td><td>Tank, pond with a fixed point above</td><td>Doesn't touch the water, disturbed by foam and plants</td></tr>
<tr><td>Monitoring buoy</td><td>Pond</td><td>Can measure water quality at the same time</td></tr>
</tbody></table></div>"""),
("damm", "Measuring the water level in a pond", """
<p>Start with a gauge post. Drive in a post with centimetre markings at a spot you can see from the edge, and write down the value when the pond is full. Read it at the same time each time, preferably when it isn't windy.</p>
<p>To know how much water the level corresponds to, you need the pond's surface area. 1 centimetre on 5,000 square metres is 50 cubic metres. Since the sides slope, the area shrinks as the level drops. Keep calculating in the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>.</p>"""),
("djup", "Measuring water depth and working out the volume", """
<p>Don't know how deep the pond is? Row out with a sounding line, a string with a weight and a mark every half metre, or use a fishing echo sounder. Measure in a grid, for example every ten metres, and write down the depths.</p>
<p>The average depth times the area gives an approximate volume. Include the zeros at the edge in the average, otherwise you overestimate.</p>"""),
("gravd", "Dug well", """
<p>Lower a tape measure with a weight until it reaches the water and read the distance to the top of the well. Measure from the same point every time. Subtract from the depth of the well, and you have the water column.</p>
<div class="ex"><b>Litres in a dug well.</b> In a round well with an inner diameter of 1 metre, every decimetre of water is about 79 litres. Two metres of water is therefore around 1,570 litres.</div>
<p>Never climb down into a well to measure. The air can lack oxygen.</p>"""),
("borrad", "Borehole", """
<p>Here it is cramped between the pump pipe and the wall, and a tape measure easily gets stuck. Most common is a dip meter with a light or sound signal, a cable that signals when the tip reaches the water, or a pressure sensor that stays in the well. Get help from a well driller if you are unsure.</p>
<p>Measure both when the pump has rested and when it is running. The difference shows how much the well is drawn down by the abstraction. How the groundwater stands in your area you can see on <a class="ul" href="../kartor-lantbruk/">SGU's maps</a>.</p>"""),
("tank", "Tank and cistern", """
<p>A clear hose on the outside, connected at the bottom, shows the level without electronics. If you want the value on your phone, an ultrasonic sensor in the lid or a pressure sensor at the bottom is most common. Ten centimetres of water gives about 1 kPa.</p>"""),
("automatiskt", "When does automatic measurement pay?", """
<p>When the level changes quickly, when it is far to get there or when you need to be able to show the numbers afterwards, for example for <a class="ul" href="../egenkontroll-vattenuttag/">self-monitoring of water abstraction</a>. A level logged every quarter of an hour also reveals leaks, which are hard to see with one reading a week.</p>
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to measure level, temperature and water quality in irrigation ponds and show it in an app. It is under development. <a class="ul" href="../app/">See the demo</a> (in Swedish).</p>"""),
],
"faq": [
("How do you measure the water level in a dug well?", "Lower a tape measure with a weight until it reaches the water surface and read the distance to the top of the well. Measure from the same point every time, so that the values can be compared."),
("How do you measure water depth in a pond?", "With a sounding line, that is a string with a weight and markings, or with an echo sounder. Measure at several spots in a grid and work out the average depth."),
("How many litres of water are in the well?", "For a round well: the radius in metres times itself, times 3.14, times the water depth in metres, times 1,000. A well 1 metre across with 2 metres of water holds about 1,570 litres."),
],
"more": ["bevattningsdamm", "matboj", "bevattningskalkylator", "kartor-lantbruk", "egenkontroll-vattenuttag", "mm-till-kubikmeter"],
},
]
