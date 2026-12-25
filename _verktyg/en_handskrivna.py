# The three guides that are hand-written in Swedish (smart-bevattning, bevattningsdamm, matboj),
# in English. In English they are built from the template like the others.
PUB = "2026-12-24"

SIDOR_HAND = [
# ---------------------------------------------------------------------------
{
"slug": "smart-bevattning",
"title": "Smart irrigation with soil moisture sensors | Limna",
"desc": "Smart irrigation on the farm: soil moisture sensors, weather forecasts and the water in the pond. Irrigate just enough, save water and electricity, and plan the season by data.",
"og_title": "Smart irrigation with soil moisture sensors",
"og_desc": "Irrigate by readings instead of gut feeling. Soil moisture, weather and the pond.",
"h1": ("Smart irrigation,", "without the guesswork."),
"h1_plain": "Smart irrigation on the farm",
"crumb": "Smart irrigation",
"lead": "With soil moisture sensors in the field, a weather forecast and an eye on the water in the pond, you can irrigate when the crop needs it, and save water, electricity and working time.",
"img": "majs", "caption": "Too little water costs yield. Too much costs electricity, time and nutrients.",
"published": PUB, "modified": PUB,
"about": ["smart irrigation", "soil moisture sensor", "irrigation scheduling"],
"sections": [
("vad-ar", "What is smart irrigation?", """
<p>Smart irrigation, or <a class="ul" href="../sensorstyrd-bevattning/">sensor-based irrigation</a>, means irrigating by readings instead of by feel or a fixed schedule. The aim is to give the crop just the right amount of water when it needs it, and no more.</p>
<p>Too much water costs electricity, diesel and working time, and can wash out nutrients. Too little costs yield. With good information it is possible to land closer to the right level more often.</p>"""),
("markfukt", "Soil moisture sensors: how dry is the soil?", """
<p>A <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> is buried in the field and measures how much water there is in the soil. That says more about the crop's needs than how much it has rained, because soil type, temperature and wind affect how fast the ground dries.</p>
<h3>Things to keep in mind</h3>
<ul class="dots">
<li><b>Depth.</b> Put the probe where most of the roots are, ideally at two depths.</li>
<li><b>Placement.</b> A field is rarely even. Choose a spot that is typical of the field, not the driest or the wettest.</li>
<li><b>Threshold.</b> Decide in advance at what soil moisture you will start irrigating. That threshold differs between soil types and crops.</li>
</ul>"""),
("vader", "Weather and evaporation", """
<p>Today's soil moisture tells you how things are now. To plan you also need to know what happens in the next few days: is rain expected, and how much water will sun and wind take?</p>
<p>In the middle of the day a large share of the water evaporates before it reaches the roots. Irrigating early in the morning or late in the evening puts more water in the soil for the same amount out of the pond.</p>"""),
("dammen", "Don't forget the pond", """
<p>Most of what is written about smart irrigation is about the field. But the water has to come from somewhere. If you know how much is left in the <a class="ul" href="../bevattningsdamm/">irrigation pond</a>, you can prioritise the right fields when it starts to run out, and plan the whole season instead of a week at a time.</p>"""),
("ai", "Do you need AI for this?", """
<p>There is a lot of talk about AI and digital agriculture. But much of the benefit of smart irrigation comes from simple things: measuring what matters, seeing it in one place and getting a reminder at the right time.</p>
<p>Once there are several seasons of data you can do more, for example better forecasts of how fast a particular field dries. But first you need the measurements. That is where we start. Read more in the guide on <a class="ul" href="../ai-lantbruk/">AI in agriculture</a>.</p>"""),
("limna", "How we think about it at Limna", """
<p>Limna is a project at LTH, the engineering faculty of Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> for the irrigation pond and an app that brings together the pond's level and water quality, soil moisture from the fields and the weather forecast. Based on that, the app suggests when and where it is time to irrigate.</p>
<p>The app is under development, but you can already <a class="ul" href="../app/">try the demo app</a> (in Swedish) with a made-up farm.</p>"""),
],
"more": [],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattningsdamm",
"title": "Irrigation pond: measure water level and water quality | Limna",
"desc": "How to keep track of the level and water quality in the irrigation pond: oxygen, temperature, turbidity, algae and how much water is left.",
"og_title": "Irrigation pond: measure water level and quality",
"og_desc": "How much water is left, and is it any good? A guide to the irrigation pond.",
"h1": ("The irrigation pond,", "how much is left?"),
"h1_plain": "The irrigation pond: water level and water quality",
"crumb": "The irrigation pond",
"lead": "A guide for anyone who irrigates from their own pond: how to work out how much water there is, what to keep an eye on in the water and what you can do when something happens.",
"img": "dammluft", "caption": "Calm water can change quickly in a warm summer.",
"published": PUB, "modified": PUB,
"about": ["irrigation pond", "water level", "water quality"],
"sections": [
("varfor", "Why measure in the irrigation pond?", """
<p>An irrigation pond is often the farm's only water reserve in a dry summer. It fills during winter and spring and is emptied over a few intense weeks when the crop needs water most. Yet most ponds are not measured at all. You look at the edge, guess and hope it will be enough.</p>
<p>The problem is that it is hard to see with the naked eye how much water is actually left, how fast it is going and whether the water is getting worse. By the time it shows, it is often already late.</p>"""),
("vattenniva", "The water level: how much is left?", """
<p>The level is the most important number. If you know the pond's surface area, you can turn a few centimetres into cubic metres, and cubic metres into how many irrigations you have left.</p>
<div class="ex"><p><b>A worked example.</b> A pond of 5,000 m² that drops 10 cm has lost about 500 m³. Irrigating one hectare with 25 mm takes 250 m³. So ten centimetres in the pond is roughly two hectares irrigated once. Work it out for your own pond with the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>.</p></div>
<p>The sides of a pond often slope, so the area shrinks as the level drops. So rather count a few levels at a time than the whole depth at once.</p>
<h3>How to measure the level</h3>
<ul class="dots">
<li><b>Dipstick or gauge post.</b> A graduated post in the water. Cheap and reliable, but someone has to go there and read it.</li>
<li><b>Pressure sensor on the bottom.</b> Measures the water pressure, which corresponds to the depth. Precise, but needs a cable or transmitter.</li>
<li><b>Distance sensor above the water.</b> Measures down to the surface with ultrasound or radar from a fixed point.</li>
<li><b>Monitoring buoy.</b> Floats in the pond and measures both level and water quality. Read more about <a class="ul" href="../matboj/">how a monitoring buoy works</a>.</li>
</ul>"""),
("vattenkvalitet", "Water quality: what you don't see", """
<p>A pond is a living system. In warm, still periods the water can change quickly, and that affects both the irrigation equipment and the crop.</p>
<dl>
<dt>Dissolved oxygen</dt><dd>Little oxygen in the water is a sign that something is happening, for example that algae are dying and breaking down. Oxygen-poor water can also smell and cause problems in pipes.</dd>
<dt>Temperature</dt><dd>Warm water holds less oxygen and favours algal growth. The difference between surface and bottom shows whether the water mixes or stands in layers.</dd>
<dt>Turbidity</dt><dd>Particles in the water can clog filters, nozzles and drip lines. Turbidity often rises after heavy rain or when the level gets low.</dd>
<dt>Conductivity</dt><dd>Conductivity says something about how much salt and nutrients are dissolved in the water. A sudden change can mean that something new is running in.</dd>
<dt>Algae</dt><dd>Algal blooms are most common in warm summers with plenty of nutrients in the water. They often only show once they are already large. Read more about <a class="ul" href="../algblomning-bevattningsdamm/">algal blooms in the irrigation pond</a>.</dd>
</dl>"""),
("vad-gora", "What can you do when the values run off?", """
<p>Measurements are only worth something if they lead to a decision. Some examples of what the values can tell you:</p>
<ul class="dots">
<li><b>The level drops faster than usual</b> without you having irrigated: check for leaks, evaporation or whether someone else is taking water.</li>
<li><b>The oxygen drops</b> during a warm spell: consider aeration or circulation, and preferably irrigate from a depth where the water is better.</li>
<li><b>The turbidity rises:</b> be ready to clean filters more often and avoid pumping just after a cloudburst.</li>
<li><b>The level won't last the season:</b> prioritise crops and fields, and irrigate when evaporation is low, early in the morning or late in the evening.</li>
</ul>"""),
("regler", "Rules and permits", """
<p>In Sweden, building a pond and taking water for irrigation can count as a water operation, and may then require a notification or a permit. What applies depends on where you are and how much water is involved. Contact the county administrative board if you are unsure. More about that in the guide <a class="ul" href="../anlagga-bevattningsdamm/">Building an irrigation pond</a>.</p>
<p>Whatever the rules, it is good to be able to show how much water you have actually taken. That is easy if the level is already logged automatically.</p>"""),
("limna", "How Limna helps", """
<p>Limna is a project at LTH, Lund University, where we are building a solar-powered monitoring buoy for irrigation ponds. The buoy is meant to measure water level, temperature, dissolved oxygen, turbidity and conductivity around the clock and show it in an app, so you don't have to drive out and look. What the buoy will finally look like is not decided yet.</p>
<p>You can already <a class="ul" href="../app/">click around the demo app</a> (in Swedish) with a made-up pond, or read about <a class="ul" href="../smart-bevattning/">smart irrigation with soil moisture sensors</a>.</p>"""),
],
"more": [],
},
# ---------------------------------------------------------------------------
{
"slug": "matboj",
"title": "Monitoring buoy for water level and water quality | Limna",
"desc": "What is a monitoring buoy and what does it measure? Sensors for water level, oxygen, temperature, turbidity and conductivity, and why a buoy suits an irrigation pond.",
"og_title": "Monitoring buoy for water level and quality",
"og_desc": "A floating measuring station for the pond. What it measures and how it works.",
"h1": ("A monitoring buoy", "for the pond."),
"h1_plain": "Monitoring buoys for water level and water quality",
"crumb": "The monitoring buoy",
"lead": "A monitoring buoy is a small floating measuring station that keeps an eye on the water around the clock. Here we explain what it measures, how it gets power and why a buoy suits an irrigation pond so well.",
"img": "damm", "caption": "The buoy measures the water where it is, in the pond.",
"published": PUB, "modified": PUB,
"about": ["monitoring buoy", "water quality monitoring", "water level"],
"sections": [
("vad-ar", "What is a monitoring buoy?", """
<p>A monitoring buoy is a floating measuring station. It is anchored in a lake, the sea or a pond and has sensors below the surface that measure the water all the time. The readings are sent wirelessly, so they can be followed without being there.</p>
<p>Large monitoring buoys are used in seas and lakes for research and environmental monitoring. They are often expensive and built to stay out in rough weather. An irrigation pond is much smaller and calmer, and there a much simpler and cheaper buoy is enough.</p>"""),
("vad-mater", "What does a monitoring buoy measure?", """
<p>Which sensors a buoy has depends on what it will be used for. Common water quality readings are:</p>
<ul class="dots">
<li><b>Water level</b>, to know how much water there is.</li>
<li><b>Temperature</b>, ideally both at the surface and near the bottom.</li>
<li><b>Dissolved oxygen</b>, in milligrams per litre or percent saturation.</li>
<li><b>Turbidity</b>, that is how many particles are suspended in the water.</li>
<li><b>Conductivity</b>, which says something about dissolved salts and nutrients.</li>
<li><b>pH</b>, how acidic or alkaline the water is.</li>
</ul>
<p>Read more about what the values mean in a pond in our guide to <a class="ul" href="../bevattningsdamm/">the irrigation pond</a>.</p>"""),
("jamfort", "Buoy or fixed sensor?", """
<p>You can also measure with sensors fixed to a post or on the bottom. That has advantages, but in an irrigation pond a buoy is often handier:</p>
<ul class="dots">
<li><b>It follows the surface.</b> When the level drops the buoy follows, so the sensors always sit at the same depth below the surface.</li>
<li><b>No cables to land.</b> With a solar panel and battery you need neither mains power nor digging.</li>
<li><b>It is easy to move and lift out.</b> The buoy can be taken up in winter and put out again in spring.</li>
</ul>
<p>The drawback is that a buoy has to be properly anchored and withstand weather, birds and ice. That is one of the things we are testing right now.</p>"""),
("strom", "Power and connectivity", """
<p>A buoy that is to stay out for a whole season needs its own power. Most common is a small solar panel and a battery, and electronics that sleep between measurements to save energy. The readings are then passed on to an app or a web page.</p>"""),
("limna", "Limna's monitoring buoy", """
<p>We at Limna, a project at LTH, Lund University, are building a solar-powered monitoring buoy for farm irrigation ponds. It is meant to measure water level, temperature, dissolved oxygen, turbidity and conductivity, and raise an alarm if the level drops fast or the oxygen runs out. The probes sit on a common holder and can be swapped, so the buoy can grow with the needs.</p>
<p>The buoy is under development and what it will finally look like is not decided yet. Follow the work in the <a class="ul" href="../dagbok/">diary</a> (in Swedish), or try the <a class="ul" href="../app/">demo app</a> with a made-up pond.</p>"""),
],
"more": [],
},
]
