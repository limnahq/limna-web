# English texts for the guide pages, one to one with innehall.py.
# Links keep the Swedish slugs (../markfuktsensor/); guider.py points them at the English pages.
# Keep the claims honest: the buoy is not finished, no design is fixed, and Limna does not sell AI.
# The guides describe Swedish conditions (Skåne, the county boards, Swedish grants): say so, don't generalise.
PUB = "2026-12-09"

SIDOR = [
# ---------------------------------------------------------------------------
{
"slug": "sensorstyrd-bevattning",
"title": "Sensor-based irrigation: how to steer irrigation with sensors | Limna",
"desc": "Sensor-based irrigation on the farm: soil moisture sensors, weather data and the level in the pond. How it works, what it costs and how to get started.",
"og_title": "Sensor-based irrigation on the farm",
"og_desc": "Irrigate by readings from the field and the pond, not by schedule or gut feeling.",
"h1": ("Sensor-based irrigation,", "step by step."),
"h1_plain": "Sensor-based irrigation on the farm",
"crumb": "Sensor-based irrigation",
"lead": "Sensor-based irrigation means that readings from the field and the water source decide when, where and how much you irrigate. Here we go through which sensors you need, how decisions are made and where most farmers start.",
"img": "droppar", "caption": "The right amount of water at the right time, and knowing how much is left.",
"published": PUB, "modified": PUB,
"about": ["sensor-based irrigation", "irrigation scheduling", "soil moisture sensor"],
"sections": [
("vad-ar", "What is sensor-based irrigation?", """
<p>Sensor-based irrigation, sometimes called demand-driven irrigation, is when the decision to irrigate rests on measurements rather than a fixed schedule. Sensors in the field measure how much water there is in the soil, and that tells you when the next application is needed.</p>
<p>It sounds obvious, but in practice many farmers still irrigate by the calendar, by the neighbour's rain gun or by how the soil looks on the surface. That often works, but it is easy to irrigate too early, too late or on the wrong field.</p>"""),
("delar", "Three things to measure", """
<p>Sensor-based irrigation that works usually rests on three kinds of data:</p>
<ul class="dots">
<li><b>Soil moisture in the field.</b> How much water the roots can reach right now. It is measured with <a class="ul" href="../markfuktsensor/">soil moisture sensors</a> at one or more depths.</li>
<li><b>The weather for the next few days.</b> Expected rain, temperature and wind. They decide how fast the soil dries and whether it pays to wait.</li>
<li><b>The water you have to draw on.</b> The level in the <a class="ul" href="../bevattningsdamm/">irrigation pond</a>, or how much you may take from the stream. Without that number you cannot plan more than a few days ahead.</li>
</ul>
<p>The third point is often forgotten. Most systems for sensor-based irrigation are only about the field, but anyone who irrigates from a pond knows that the water runs out first.</p>"""),
("beslut", "From reading to decision", """
<p>Sensors give numbers. To turn them into decisions you need a threshold: at what soil moisture should you start irrigating this particular field? The threshold depends on soil type and crop, and is usually set so that the crop never gets drought stress.</p>
<p>When the soil moisture approaches the threshold, you look at the forecast. If plenty of rain is expected, you can wait. Otherwise you plan an application, and work out whether the pond is enough for the fields that are next in line.</p>
<div class="ex"><b>Example.</b> Two fields approach the threshold in the same week, but the pond only has enough for one full application. With the soil moisture in front of you, you can pick the field where the crop has most to lose, instead of the one that happens to be closest.</div>"""),
("automatisk", "Does irrigation have to be automatic?", """
<p>No. Sensor-based does not mean that the sensors start the pump themselves. Fully automatic control is most common in greenhouses and in drip irrigation of fruit and vegetables. In open fields, where irrigation is often done with a rain gun or a boom, it is more common for the sensors to provide the basis and for the farmer to make the decision.</p>
<p>Starting with decision support is also easier. You learn how your fields behave before you hand anything over to automation.</p>"""),
("komma-igang", "How to get started", """
<ul class="dots">
<li><b>Start with one or two fields.</b> Choose the ones where irrigation costs the most or where the water most often runs out.</li>
<li><b>Place the sensors in typical spots.</b> Not in the driest hollow and not next to the pond. Read more about <a class="ul" href="../markfuktsensor/">placing soil moisture sensors</a>.</li>
<li><b>Compare with what you already do.</b> Follow the readings for a season alongside your usual irrigation and see where they differ.</li>
<li><b>Add the water source.</b> Measure the level in the pond so you know how many applications are left.</li>
</ul>"""),
("limna", "How we think about it at Limna", """
<p>Limna is a project at LTH, the engineering faculty of Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> for the irrigation pond and an app that brings the pond's level and water quality, soil moisture from the fields and the weather forecast together in one place. The idea is that the app will suggest when and where it is time to irrigate, and show how many applications the pond has left.</p>
<p>The buoy is under development. You can already <a class="ul" href="../app/">try the demo app</a> with a made-up farm (in Swedish).</p>"""),
],
"faq": [
("What is the difference between sensor-based and smart irrigation?", "The words are often used for the same thing. Sensor-based irrigation stresses that the decisions rest on sensors in the field. Smart irrigation is a broader term that can also include weather forecasts, apps and automation."),
("How many soil moisture sensors do I need?", "It depends on how different your fields are. A common setup is at least one measuring point per field with the same soil type and crop, ideally with probes at two depths."),
("Does sensor-based irrigation pay off?", "It depends on how much irrigation costs you in electricity, diesel and working time, and how often the water runs out. It usually does most good where water is limited and the crop is sensitive to drought."),
],
"more": ["markfuktsensor", "nar-ska-man-bevattna", "bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "markfuktsensor",
"title": "Soil moisture sensors: types, placement and thresholds | Limna",
"desc": "Soil moisture sensors for irrigation: capacitive probes, tensiometers and TDR. Where and how deep they should go, and how to set the threshold for irrigating.",
"og_title": "Soil moisture sensors for irrigation",
"og_desc": "Which types there are, where they should go and how to read the values.",
"h1": ("The soil moisture sensor,", "and what it tells you."),
"h1_plain": "Soil moisture sensors for irrigation",
"crumb": "Soil moisture sensors",
"lead": "A soil moisture sensor measures how much water there is in the soil where the roots are. It is the basis of sensor-based irrigation. Here are the most common types, how to place them and how to read the values.",
"img": "majs", "caption": "The surface can be dry while there is plenty of water further down, and the other way round.",
"published": PUB, "modified": PUB,
"about": ["soil moisture sensor", "soil moisture", "tensiometer"],
"sections": [
("vad-mater", "What does a soil moisture sensor measure?", """
<p>Soil moisture sensors measure either <b>how much water</b> there is in the soil or <b>how tightly the soil holds on to the water</b>. The first is given as volumetric water content in percent. The second is called water potential or soil tension and is given in kilopascals (kPa) or centibars.</p>
<p>Both say something about how easily the roots can reach the water. Volume percent is easier to understand. Soil tension says more directly how stressed the crop is, because the same volume percent means different things in clay and in sand.</p>"""),
("typer", "Common types of soil moisture sensors", """
<dl>
<dt>Capacitive probes</dt><dd>Measure the dielectric properties of the soil, which change with the water content. They are cheap, sturdy and the most common in wireless systems. They need calibrating to the soil type to show exact values, but show changes well even without it.</dd>
<dt>TDR and FDR</dt><dd>Built on the same principle but with more precise electronics. They cost more and are often used in research and in crops where precision matters.</dd>
<dt>Tensiometers</dt><dd>A tube of water with a porous ceramic tip that measures soil tension directly. They give a clear measure of how hard the crop has to work to take up water, but need looking after and work best in moister soils.</dd>
<dt>Gypsum blocks and granular matrix sensors</dt><dd>Cheap sensors that measure resistance. Simple and robust, but slower and less precise.</dd>
</dl>"""),
("placering", "Where should the sensor go?", """
<ul class="dots">
<li><b>In the root zone.</b> The probe should sit where most of the roots are. For many field crops that means 20 to 40 cm deep.</li>
<li><b>At two depths.</b> One shallow and one deeper probe show whether the water from an application reaches the roots, and whether you irrigate more than the soil can hold.</li>
<li><b>In a typical spot.</b> Avoid hollows, headlands, wheel tracks and edges. Choose a place that represents most of the field.</li>
<li><b>One per soil type.</b> If the field has clearly different soils, for example sand and clay, each needs its own measuring point.</li>
<li><b>Good contact with the soil.</b> Air pockets around the probe give wrong values. Pack the soil carefully when you install it.</li>
</ul>"""),
("gransvarde", "When should you start irrigating?", """
<p>Soil can only hold a certain amount of plant-available water, from field capacity (full) down to the wilting point (where the crop can no longer take up water). A common rule is to irrigate before about half of the plant-available water is used up, and earlier for sensitive crops such as potatoes and vegetables.</p>
<p>Where that threshold lands in the sensor's numbers depends on the soil type. The simplest way to find it is to follow the sensor for a season and note where the value was when the crop started to show signs of drought. Advisers and sensor suppliers often have guideline values for different soils.</p>
<p>Read more about how large the application should be in the guide <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a></p>"""),
("data", "From sensor to phone", """
<p>Modern soil moisture sensors are often wireless and send readings several times an hour. The values end up in an app where you see the curve over time. It is the curve that is interesting: how fast the soil dries after an application, and how much a shower actually gave.</p>
<p>In Limna's <a class="ul" href="../app/">demo app</a> the soil moisture is shown next to the level in the <a class="ul" href="../bevattningsdamm/">irrigation pond</a> and the weather forecast, so you see both the need and how much water there is.</p>"""),
],
"faq": [
("How deep should a soil moisture sensor go?", "Where most of the roots are, for many crops 20 to 40 cm. With two probes, for example at 20 and 40 cm, you also see whether the water gets down."),
("What does a soil moisture sensor cost?", "From a few hundred Swedish kronor for simple capacitive probes to several thousand for wireless probes with several depths and a subscription. Professional TDR probes cost more."),
("Does the sensor need calibrating?", "For exact volume percent, yes, against the soil type. To see when the soil dries and when an application has got down, uncalibrated values are often enough, because it is the change that matters."),
],
"more": ["sensorstyrd-bevattning", "iot-lantbruk", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "nar-ska-man-bevattna",
"title": "When should you irrigate? Water needs and applications in mm | Limna",
"desc": "How to work out irrigation needs: millimetres, cubic metres and hectares, how large an application should be and how many applications the pond is good for. With worked examples.",
"og_title": "When should you irrigate?",
"og_desc": "Irrigation needs, applications in millimetres and what they cost in the pond. With worked examples.",
"h1": ("When should", "you irrigate?"),
"h1_plain": "When should you irrigate? Irrigation needs and applications",
"crumb": "When to irrigate",
"lead": "Irrigation needs are set by the crop, the soil and the weather. Here are the basics, and how to turn millimetres on the field into cubic metres out of the pond.",
"img": "ax", "caption": "Drought often comes when the crop needs the water most.",
"published": PUB, "modified": PUB,
"about": ["irrigation needs", "irrigation", "irrigation plan", "water balance"],
"sections": [
("behov", "What drives irrigation needs?", """
<p>A crop needs water to grow and to cool itself. How much it uses depends mainly on three things:</p>
<ul class="dots">
<li><b>The crop and its growth stage.</b> The need is greatest when the crop has a lot of leaf and is setting yield, for example at flowering and tuber set.</li>
<li><b>The weather.</b> Sun, heat and wind increase evaporation. A warm, windy summer day can take several millimetres of water from the field.</li>
<li><b>The soil.</b> Clay and organic soils hold more water than sandy soils. On sand the water runs out faster and applications need to be smaller but more frequent.</li>
</ul>"""),
("rakna", "Millimetres, cubic metres and hectares", """
<p>Irrigation is measured in millimetres, just like rain. The conversion is simple:</p>
<ul class="dots">
<li><b>1 mm</b> = 1 litre per square metre</li>
<li><b>1 mm on 1 hectare</b> = 10 cubic metres</li>
<li><b>25 mm on 1 hectare</b> = 250 cubic metres</li>
</ul>
<div class="ex"><b>Worked example.</b> You want to apply 25 mm to 12 hectares of <a class="ul" href="../bevattning-potatis/">potatoes</a>. That is 12 × 250 = 3,000 cubic metres. If the pond holds 20,000 cubic metres of usable water, it is enough for about six such applications, as long as no rain or inflow comes in between. Work it out for your own pond with the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>.</div>
<p>That is why the level in the <a class="ul" href="../bevattningsdamm/">irrigation pond</a> matters as much as the soil moisture. It tells you how many applications you have left to share out.</p>"""),
("giva", "How large should an application be?", """
<p>An application should top up the root zone without the water running past the roots. In open fields applications are often around 20 to 30 mm. On sandy soil they are smaller, on clay they can be larger.</p>
<p>Too large applications cause surface runoff and nutrient leaching. Too small ones only wet the surface and evaporate quickly. With a <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> at two depths you can see whether the water gets where it should.</p>"""),
("tid", "What time of day?", """
<p>In the middle of the day a large share of the water evaporates before it reaches the ground, and the wind makes the spread uneven. Irrigating early in the morning, in the evening or at night puts more water in the soil for the same amount out of the pond.</p>"""),
("tecken", "Signs that it is too late", """
<p>Leaves wilting in the middle of the day, leaves rolling up or a grey tone in the crop mean that it already has drought stress. By then it has often lost growth. The aim of <a class="ul" href="../sensorstyrd-bevattning/">sensor-based irrigation</a> is to irrigate before it shows.</p>"""),
("plan", "Make an irrigation plan", """
<p>A simple irrigation plan before the season takes you a long way:</p>
<ul class="dots">
<li>Which fields and crops will be irrigated, and in what order if the water runs out?</li>
<li>How much water is in the pond at the start of the season, and how much may you take out?</li>
<li>How many applications is that, and when in the season do they matter most?</li>
<li>Who runs the irrigation, and how long does one application take per field?</li>
</ul>
<p>That planning is exactly what Limna's app is meant to help with. You can <a class="ul" href="../app/">try the demo app</a> already (in Swedish).</p>"""),
],
"faq": [
("How much water is 1 mm of irrigation?", "1 mm is 1 litre per square metre, or 10 cubic metres per hectare."),
("Is it best to irrigate in the morning or the evening?", "Both work better than the middle of the day, because less water evaporates and the wind is often weaker. The morning has the advantage that the leaves dry during the day, which can reduce the risk of fungal disease."),
("How do I know when it is time to irrigate?", "The safest way is to measure soil moisture in the root zone and irrigate before about half of the plant-available water is used up. The weather forecast decides whether it pays to wait."),
],
"more": ["bevattningskalkylator", "bevattning-potatis", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "anlagga-bevattningsdamm",
"title": "Building an irrigation pond in Sweden: permits, grants, cost | Limna",
"desc": "Building an irrigation pond in Sweden? About water abstraction and notifying the county administrative board, investment grants, size, cost and placement.",
"og_title": "Building an irrigation pond",
"og_desc": "Water abstraction, notification, grants and placement. What you need to know before you dig.",
"h1": ("Building an", "irrigation pond."),
"h1_plain": "Building an irrigation pond",
"crumb": "Building an irrigation pond",
"lead": "An irrigation pond stores the water of winter and spring for the summer, when streams are low and the crop needs it most. Here is what matters most before you dig. The rules described are Swedish.",
"img": "dammrund", "caption": "A pond is filled when there is plenty of water, and emptied when it is needed.",
"published": PUB, "modified": PUB,
"about": ["irrigation pond", "water operations", "water abstraction for irrigation"],
"sections": [
("varfor", "Why an irrigation pond?", """
<p>Dry summers have become more common, and that is often exactly when abstraction from streams and groundwater is restricted. An irrigation pond, or irrigation reservoir, is filled in autumn, winter and spring when there is surplus water, and used during the growing season.</p>
<p>The Swedish county administrative boards point to ponds as a good measure precisely because they move abstraction to periods of high flow. Several farmers describe the biggest gain as being able to plan their cropping differently, for example with more water-demanding crops.</p>"""),
("tillstand", "Permits and notification for water abstraction", """
<p>It is usually <b>the abstraction of water</b>, not the digging itself, that requires a notification or a permit. In Sweden, taking surface water and groundwater for irrigation counts as a water operation under the Environmental Code.</p>
<ul class="dots">
<li><b>A permit</b> is applied for at the Land and Environment Court and gives the most secure right to the water.</li>
<li><b>A notification</b> to the county administrative board can be enough for smaller surface water abstractions. According to the County Administrative Board of Skåne, that applies up to 600 m³ per day and 100,000 m³ per year from streams, and up to 1,000 m³ per day and 200,000 m³ per year from other water bodies.</li>
<li><b>Household needs</b> are exempt, but irrigating crops does not count as household needs.</li>
</ul>
<p>Talk to the county administrative board early. The rules and how they are read can differ between counties, and they change. Anyone who abstracts water must also keep track of their abstraction, so-called <a class="ul" href="../egenkontroll-vattenuttag/">self-monitoring</a>, even without a permit.</p>
<p class="src">Sources (in Swedish): <a class="ul" href="https://www.lansstyrelsen.se/skane/natur-och-landsbygd/mark-och-odling/vattenuttag-for-bevattning.html" rel="noopener">County Administrative Board of Skåne, Water abstraction for irrigation</a> and <a class="ul" href="https://www.lansstyrelsen.se/nationellt-innehall/miljo-och-vatten/atgarder-och-verksamheter-i-vatten/vattenverksamhet.html" rel="noopener">County Administrative Boards, Water operations</a>. Always check what applies in your county.</p>"""),
("stod", "Investment grants", """
<p>There are investment grants for irrigation ponds through the county administrative board. Read more in the guide on <a class="ul" href="../stod-bevattning/">grants for irrigation</a>. According to the County Administrative Board of Gotland (December 2025), the grant is usually 40 percent of the eligible costs, capped at 1.6 million kronor, and the pond needs to be finished and paid for before the end of 2028. The pond itself and the design work can qualify, but not pipes, irrigation equipment, fees or your own labour.</p>
<p>The water abstraction needs to be approved before a grant can be awarded, so start with the permit question.</p>
<p class="src">Source (in Swedish): <a class="ul" href="https://www.lansstyrelsen.se/gotland/natur-och-landsbygd/landsbygdsaktuellt/landsbygdsnyheter/2025-12-16-anlagga-bevattningsdamm.html" rel="noopener">County Administrative Board of Gotland, Building an irrigation pond</a>. The conditions change, check the current rules.</p>"""),
("storlek", "Size and cost", """
<p>Work backwards from the need: how many hectares will be irrigated, with how many millimetres in a dry season? Each millimetre on a hectare is 10 cubic metres. Read more in <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a></p>
<p>The cost varies a lot with the soil and the terrain. The County Administrative Board of Gotland mentions about 2 million kronor for a 100,000 m³ pond in good conditions, and that a liner can double the cost.</p>"""),
("placering", "Placement and design", """
<ul class="dots">
<li><b>Close to the fields and the inflow.</b> Short pipelines save money, and the pond needs to be able to fill.</li>
<li><b>Tight ground.</b> Clay holds the water. On permeable ground a liner may be needed.</li>
<li><b>Shade against algae.</b> Sunlight and warmth favour algal growth. Shade, for example from trees or floating solar panels, can help.</li>
<li><b>Look at other people's ponds.</b> Visit farms that already have one, and compare several sites on your land before you decide.</li>
</ul>"""),
("drift", "Once the pond is there", """
<p>A pond is an investment meant to last for decades. Keep track of the level so you know how many applications are left, and of the water quality, so you catch algal blooms and oxygen depletion in time. You can read more in the guide on <a class="ul" href="../bevattningsdamm/">the irrigation pond</a>.</p>
<p>This is where Limna comes in. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to measure level and water quality in the pond around the clock.</p>"""),
],
"faq": [
("Do you need a permit to build an irrigation pond in Sweden?", "Usually it is the water abstraction that requires a notification to the county administrative board or a permit from the Land and Environment Court. The pond itself can also touch on, for example, shoreline protection or land drainage. Contact the county administrative board early."),
("Are there grants for irrigation ponds?", "Yes, there are investment grants through the county administrative board, usually 40 percent of the eligible costs according to the County Administrative Board of Gotland. The conditions change, so check the current rules."),
("How large should an irrigation pond be?", "Work out how many hectares will be irrigated and how many millimetres they need in a dry season. 25 mm on 10 hectares is 2,500 cubic metres per application."),
],
"more": ["bevattningsdamm", "egenkontroll-vattenuttag", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "ai-lantbruk",
"title": "AI in agriculture: tools, examples and risks | Limna",
"desc": "How is AI used in agriculture? Examples from farming, Swedish AI tools such as Agda, what AI can do for irrigation and what you need first.",
"og_title": "AI in agriculture: tools, examples and risks",
"og_desc": "What AI can actually do on the farm, and why sensor data comes first.",
"h1": ("AI in agriculture,", "tools and examples."),
"h1_plain": "AI in agriculture: tools, examples and risks",
"crumb": "AI in agriculture",
"lead": "AI and digital agriculture come up in almost every look at the future. But what can it actually do on a farm today, and what is needed before it works? Here is a down-to-earth overview.",
"img": "vete", "caption": "AI is no better than the data it has learned from.",
"published": PUB, "modified": "2026-12-23",
"about": ["AI in agriculture", "AI in farming", "AI tools for farmers", "precision agriculture"],
"sections": [
("vad-ar", "What do we mean by AI in agriculture?", """
<p>In farming, AI, artificial intelligence, usually means machine learning: computer programs that find patterns in large amounts of data and use them to make forecasts or recognise things. It might be estimating the yield, finding weeds in an image or predicting when a field will get too dry.</p>
<p>AI is part of what is called <a class="ul" href="../smart-lantbruk/">smart farming</a> or digital agriculture. That also includes GPS guidance, sensors, satellite images and <a class="ul" href="../app-lantbruk/">apps</a> for planning.</p>"""),
("idag", "Where AI is used on farms today", """
<ul class="dots">
<li><b><a class="ul" href="../precisionsodling/">Precision agriculture</a>.</b> Satellite and drone images are analysed to produce prescription maps for fertilising and spraying, so that each part of the field gets what it needs.</li>
<li><b>Image recognition.</b> Cameras on implements or robots that recognise weeds and spray or hoe only where needed.</li>
<li><b>Livestock.</b> Milking robots and sensors that detect heat, illness or changed behaviour in the animals.</li>
<li><b>Forecasts.</b> Models that predict yield, disease pressure or how fast the soil dries, based on weather and earlier seasons.</li>
</ul>"""),
("verktyg", "Swedish AI tools for farmers", """
<dl>
<dt>Agda</dt><dd>A Swedish AI assistant from GreenAdvisor. You ask questions in plain Swedish about crops, finances and machinery, and can connect your own documents such as settlement statements. Free to start using.</dd>
<dt>FarmToolbox.ai</dt><dd>A collection of small web tools built by a Swedish farmer, some of which use AI, for example to analyse how efficiently a field can be driven.</dd>
<dt>General assistants such as ChatGPT, Claude and Gemini</dt><dd>Good at explaining, writing, calculating and summarising documents. They don't know your farm unless you tell them, and can be wrong about Swedish rules.</dd>
</dl>
<p class="src">Sources (in Swedish): <a class="ul" href="https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/en-digitala-radgivare-for-svenska-lantbrukare" rel="noopener">Linköping University on Agda</a> · <a class="ul" href="https://liu.se/forskning/kunskapsnav-for-jordbrukets-digitalisering/omvarld-och-kunskap/digital-verktygslada-for-smartare-lantbruk" rel="noopener">Linköping University on FarmToolbox.ai</a>.</p>"""),
("prova", "Five things to try today", """
<ul class="dots">
<li><b>Summarise conditions.</b> Paste in the text about a grant and ask for a checklist. Check it against the original.</li>
<li><b>Understand a manual.</b> Ask what an error code means and which page it is on.</li>
<li><b>Convert.</b> Applications, doses per hectare and seed rates. Ask for the working, not just the answer.</li>
<li><b>Compare quotes.</b> Ask for a table of what is included and what is missing.</li>
<li><b>Plan the week.</b> Describe fields, weather and machinery and ask for a draft to start from.</li>
</ul>
<p>Never trust AI for product doses, pre-harvest intervals or grant rules without reading the label or the authority's page.</p>"""),
("bevattning", "AI and irrigation", """
<p>Irrigation is an area where forecasts can do a lot of good. If a model knows how fast your particular field tends to dry at a given temperature and wind, it can suggest when the next application is needed several days ahead. Combined with how much water is left in the <a class="ul" href="../bevattningsdamm/">irrigation pond</a>, you can plan the whole season.</p>
<p>But such a model needs data to learn from: soil moisture, weather and irrigation from the same field over several seasons. Without the measurements there is nothing to calculate with.</p>"""),
("data-forst", "Data comes before AI", """
<p>It is easy to start at the wrong end. Much of the benefit of digital agriculture comes from simple things: measuring what matters, seeing it in one place and getting a reminder at the right time. That needs no AI at all.</p>
<ul class="dots">
<li><b>Measure first.</b> <a class="ul" href="../markfuktsensor/">Soil moisture sensors</a> in the fields and the level in the pond.</li>
<li><b>Gather it in one place.</b> Data spread over five different apps rarely gets used.</li>
<li><b>Use simple rules.</b> A threshold for when it is time to irrigate makes a big difference. It is the basis of <a class="ul" href="../sensorstyrd-bevattning/">sensor-based irrigation</a>.</li>
<li><b>Let AI come later.</b> Once there are a few seasons of data, forecasts can make the decisions even better.</li>
</ul>"""),
("kopa", "Questions to ask before you buy", """
<ul class="dots">
<li>Who owns the data collected on the farm, and can you take it with you if you change system?</li>
<li>What are the recommendations based on, and can you understand why the system suggests something?</li>
<li>Does it work without good mobile coverage?</li>
<li>What does it cost per year, not just to buy?</li>
</ul>"""),
("limna", "How we think about it at Limna", """
<p>Limna is a project at LTH, Lund University. We start with the measurements: a <a class="ul" href="../matboj/">monitoring buoy</a> for the irrigation pond and an app that brings the pond, the soil moisture and the weather together. Smarter forecasts can come when there is data to build them on. Follow the work in the <a class="ul" href="../dagbok/">diary</a> (in Swedish).</p>"""),
],
"faq": [
("What is AI in agriculture?", "Usually machine learning: programs that find patterns in data from sensors, images and weather to make forecasts or recognise weeds, diseases and animal behaviour."),
("What is the difference between precision agriculture and AI?", "Precision agriculture means adapting inputs to variation within the field. AI is one of the tools that can be used for it, for example to interpret satellite images."),
("Which AI tools are there for Swedish farmers?", "For example the AI assistant Agda and the toolbox FarmToolbox.ai. General assistants such as ChatGPT, Claude and Gemini also work, but can be wrong about Swedish rules."),
("Can AI help with irrigation?", "Yes, mainly with forecasts of when the soil will get too dry. But it needs measurements from the field over several seasons. Start with soil moisture sensors and keeping track of the water source."),
],
"more": ["smart-lantbruk", "app-lantbruk", "precisionsodling"],
},
]
