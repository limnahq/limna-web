# English texts, one to one with innehall2.py. Same rules as en_innehall.py.
PUB = "2026-12-09"


def src(*par):
    """Source line. par = (name, url). Most sources are in Swedish: the name says so where it matters."""
    lankar = " · ".join(f'<a class="ul" href="{u}" rel="noopener">{n}</a>' for n, u in par)
    return f'<p class="src">Sources: {lankar}.</p>'


LV = ("Swedish Food Agency et al. (2019), Irrigation water: knowledge base (in Swedish)",
      "https://www.livsmedelsverket.se/globalassets/publikationsdatabas/rapporter/2019/s-2019-nr-02---bevattningsvatten.pdf")
JV = ("Swedish Board of Agriculture/Greppa Näringen, Irrigation and nutrient use (in Swedish)",
      "https://www2.jordbruksverket.se/webdav/files/SJV/trycksaker/Pdf_jo/jo07_5.pdf")
LST_UTTAG = ("County Administrative Board of Skåne, Water abstraction for irrigation (in Swedish)",
             "https://www.lansstyrelsen.se/skane/natur-och-landsbygd/mark-och-odling/vattenuttag-for-bevattning.html")

SIDOR2 = [
# ---------------------------------------------------------------------------
{
"slug": "algblomning-bevattningsdamm",
"title": "Algal blooms in the irrigation pond: signs, risks and measures | Limna",
"desc": "Algae and cyanobacteria in the irrigation pond: how to recognise an algal bloom, what it means for the crop and how to reduce the risk next summer.",
"og_title": "Algal blooms in the irrigation pond",
"og_desc": "Signs, risks for crops and equipment, and what you can do about it.",
"h1": ("Algal blooms", "in the irrigation pond."),
"h1_plain": "Algal blooms in the irrigation pond",
"crumb": "Algal blooms",
"lead": "A warm week in July, little wind and plenty of nutrients in the water, and the pond can turn in a few days. Here is how to recognise an algal bloom, what it means for irrigation and what reduces the risk.",
"img": "damm", "caption": "Still, warm and nutrient-rich water is where algae thrive.",
"published": PUB, "modified": PUB,
"about": ["algal bloom", "cyanobacteria", "blue-green algae", "irrigation pond", "water quality"],
"sections": [
("varfor", "Why does the pond bloom?", """
<p>Algae are found in all fresh water. A bloom happens when they get everything they need at once: warmth, light, nutrients and still water. An irrigation pond often has all four in July and August. The water is shallow at the edges, nutrients run in from the surrounding fields, and as the level drops, what is left gets both warmer and more concentrated.</p>
<p>Phosphorus is the main driver. It comes with soil particles washed in by heavy rain, with manure, and from the bottom sediment, which can release phosphorus when the bottom runs out of oxygen.</p>
<p>The blooms to worry about most are cyanobacteria, often called blue-green algae. Some of them can produce toxins.</p>"""),
("tecken", "How to recognise a bloom", """
<ul class="dots">
<li><b>The colour.</b> The water turns green, blue-green, yellow-green or reddish brown, and cloudy.</li>
<li><b>The surface.</b> A scum or film along the edge and in bays where the wind gathers it. Sometimes small green grains or threads that look like pine needles.</li>
<li><b>The smell.</b> An earthy or rotten smell, especially when the bloom starts to die.</li>
<li><b>The visibility.</b> If you can no longer see the bottom at half a metre to a metre where you usually can, something has happened.</li>
</ul>
<p>You cannot tell by looking whether a bloom is toxic. The Swedish county administrative boards therefore advise treating every bloom as if it were.</p>"""),
("risker", "What does it mean for irrigation?", """
<p><b>The equipment.</b> Algae and dead organic matter clog filters, nozzles and drip lines. That is often the first thing you notice.</p>
<p><b>The crop.</b> The toxins can stay on leaves and fruit for a while. The risk is greatest for crops eaten raw where the water hits the part you eat, such as lettuce, cabbage, strawberries and other berries. The risk is lower when the water only reaches the soil, for example with drip irrigation.</p>
<p><b>Animals and people.</b> Animals that drink from a pond with a bloom can become seriously ill. Keep grazing animals away from the pond and from freshly irrigated pasture for a while. Also avoid getting the water on your own skin when you clean filters.</p>
<p>Much of the advice here comes from the agriculture department of the state of Victoria in Australia, where blooms in farm dams are common and well described.</p>"""),
("gora", "What do you do once it has happened?", """
<ul class="dots">
<li><b>Switch water source if you can</b>, at least for crops eaten raw.</li>
<li><b>Don't irrigate from above</b> onto the edible part. Drip irrigation or irrigating between the rows is better than a rain gun.</li>
<li><b>Take the water from the right depth.</b> The bloom often sits at the surface. An intake some way below the surface, but not in the bottom sediment, can give better water.</li>
<li><b>Send a sample to a laboratory</b> if you are unsure. They can tell which species it is.</li>
<li><b>Be careful with chemicals.</b> Treating algae in a pond is a last resort and may require contacting the municipality or the county administrative board. When the cells die, the toxins are released into the water.</li>
</ul>"""),
("forebygga", "How to reduce the risk next year", """
<ul class="dots">
<li><b>Reduce the nutrients running in.</b> Grassed margins and buffer strips catch soil and phosphorus. Don't fertilise right up to the edge.</li>
<li><b>Keep animals away</b> from the pond and its banks.</li>
<li><b>Build deep rather than wide.</b> A deep pond stays cooler and has fewer shallow, warm edges. Worth thinking about if you are going to <a class="ul" href="../anlagga-bevattningsdamm/">build an irrigation pond</a>.</li>
<li><b>Shade and wind.</b> Trees on the south and west sides give shade, but let the wind reach the surface and mix the water.</li>
<li><b>Clear out sediment now and then.</b> The bottom sediment is a store of phosphorus.</li>
<li><b>Measure before it shows.</b> Rising temperature, falling oxygen at the bottom and increasing turbidity often come before the visible bloom.</li>
</ul>"""
+ src(("Agriculture Victoria, Minimising algal growth in farm dams", "https://agriculture.vic.gov.au/farm-management/water/managing-dams/minimising-algal-growth-in-farm-dams"),
      ("Agriculture Victoria, Blue-green algae and irrigation water", "https://agriculture.vic.gov.au/farm-management/water/blue-green-algae-in-water/bluegreen-algae-and-irrigation-water"),
      ("County Administrative Board of Gävleborg, Algal blooms (in Swedish)", "https://www.lansstyrelsen.se/gavleborg/miljo-och-vatten/algblomning.html"))),
("limna", "Why we measure in the pond", """
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to float in the irrigation pond and follow temperature, oxygen and turbidity among other things around the clock, so you see when the water starts to change, not only once it has turned green. The buoy is under development. Read more about what can be measured in the <a class="ul" href="../bevattningsdamm/">guide to the irrigation pond</a>.</p>"""),
],
"faq": [
("Can you irrigate with water that has an algal bloom?", "Preferably not on crops eaten raw, and not from above onto the edible part. Use another water source if possible, otherwise drip irrigation or irrigating towards the soil. Expect filters and nozzles to clog faster."),
("How can you tell if the algae are toxic?", "You can't see it with the eye. Only a laboratory analysis can show which species are present and whether they produce toxins. So treat every bloom as if it were toxic."),
("Does aerating the pond help?", "Aeration and circulation can reduce layering and oxygen depletion at the bottom, so less phosphorus is released from the sediment. It is no guarantee, and the most important thing is still to reduce the nutrients running in."),
],
"more": ["bevattningsdamm", "vattenkvalitet-bevattningsvatten", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "vattenkvalitet-bevattningsvatten",
"title": "Irrigation water: quality, E. coli and sampling | Limna",
"desc": "What applies to irrigation water quality in Sweden? Guideline values for E. coli, how often to sample, the risks with pond water and the last days before harvest.",
"og_title": "Irrigation water quality",
"og_desc": "Guideline values for E. coli, sampling and the risks with water from ponds and streams.",
"h1": ("Irrigation water,", "and how clean it is."),
"h1_plain": "Irrigation water quality: E. coli, sampling and guideline values",
"crumb": "Irrigation water quality",
"lead": "Water that looks clean can still carry bacteria that end up on the vegetables. For anyone growing crops that are eaten raw, irrigation water is part of food safety. Here is what applies in Sweden, which guideline values are used and how to take samples.",
"img": "droppar", "caption": "What lands on the leaf often follows it all the way to the plate.",
"published": PUB, "modified": PUB,
"about": ["irrigation water", "water quality", "E. coli", "food safety", "sampling"],
"sections": [
("regler", "Are there rules for irrigation water?", """
<p>Sweden has no specific law with limit values for irrigation water. But as a grower you are responsible for what you sell being safe to eat, and several certifications and quality schemes require the water to be checked. The European Commission's 2017 guidance on microbiological risks in fresh fruit and vegetables is often used as the reference.</p>
<p>In 2019 the Swedish Food Agency published a knowledge base on irrigation water together with the Swedish University of Agricultural Sciences (SLU), the National Veterinary Institute and the Public Health Agency, among others. Much of this guide builds on it.</p>"""),
("riktvarden", "Guideline values for E. coli", """
<p>E. coli is used as a sign that the water contains faeces from animals or people. The values are given as the number of bacteria (cfu) per 100 ml of water. Some guideline values mentioned in the Swedish Food Agency's report:</p>
<ul class="dots">
<li><b>EU guidance, crops eaten raw where the water hits the edible part:</b> at most 100 cfu per 100 ml.</li>
<li><b>EU guidance, crops eaten raw where the water does not hit the edible part:</b> at most 1,000 cfu per 100 ml.</li>
<li><b>Finland:</b> at most 300 per 100 ml when the water comes into contact with the edible part.</li>
<li><b>Germany:</b> at most 200 per 100 ml for crops to be eaten fresh.</li>
</ul>
<p>Crops that will be cooked, and crops that are not food, have much lower requirements. Ask your certifier what applies to you.</p>"""),
("risker", "Where does contamination come from?", """
<p>In the Swedish Food Agency's studies, pathogenic bacteria such as Campylobacter, Salmonella and EHEC were only found in surface water. Well water was free of them. A few things stood out:</p>
<ul class="dots">
<li><b>Ponds can make the water worse.</b> Water stored in open ponds got worse in several cases, partly because birds and wildlife visit them. Most of the contaminated well water had passed through a pond on the way.</li>
<li><b>The pipes matter.</b> The level of coliform bacteria rose on average from about 37 to 210 per 100 ml after the water had gone through the irrigation system.</li>
<li><b>Soil splash.</b> Heavy rain or irrigation that splashes soil onto the crop was the most important cause of high contamination in the models.</li>
<li><b>Manure and animals</b> close to the water source or the field.</li>
</ul>"""),
("prov", "How to take samples", """
<ul class="dots">
<li><b>How often.</b> The EU guidance suggests about once a month for high-risk water sources, twice a year for medium risk and once a year for low risk. Surface water and ponds usually count as higher risk than deep wells.</li>
<li><b>Where.</b> Take the sample where the water comes out on the field, not only at the intake, so that the pipes are included.</li>
<li><b>When.</b> Take extra samples after cloudbursts, at low pond levels and during heatwaves, when the quality changes most easily.</li>
<li><b>How.</b> Order sterile bottles from an accredited laboratory and send the sample chilled the same day. Keep all results, they are part of your self-monitoring.</li>
</ul>
<p>A single sample doesn't say much. It is the series over time that shows whether the water is stable.</p>"""),
("skord", "The last days before harvest", """
<p>The evidence points to the time between the last irrigation and harvest as what makes the most difference:</p>
<ul class="dots">
<li>Two weeks between the last irrigation and harvest would, in the risk model, prevent practically all cases. That of course requires the crop to cope, or that you have another water source.</li>
<li>If you have to use surface water in the last two weeks, you should have a sampling programme showing low levels and no Salmonella.</li>
<li>In the last two days, only water of drinking water quality should be used. The Swedish IP Sigill scheme has a similar 48-hour rule.</li>
</ul>"""),
("atgarder", "What can you do?", """
<ul class="dots">
<li><b>Flush the system</b> for a few minutes before you start irrigating, and avoid pipe sections where water stands still.</li>
<li><b>Keep animals and manure away</b> from the pond and the intake.</li>
<li><b>Irrigate towards the soil</b> rather than over the crop when you can, especially late in the season.</li>
<li><b>Treat the water.</b> In the field trials, UV treatment reduced E. coli levels about a hundredfold.</li>
<li><b>Keep an eye on the pond.</b> Turbidity, temperature and algal blooms are linked to bacteria levels. Read more about <a class="ul" href="../algblomning-bevattningsdamm/">algal blooms in the irrigation pond</a>.</li>
</ul>"""
+ src(LV)),
("limna", "Where Limna comes in", """
<p>A buoy in the pond cannot measure bacteria, that still takes a lab sample. But it can show when conditions change, such as heavy turbidity after a cloudburst or when the water gets warm and low in oxygen. That is the idea behind <a class="ul" href="../matboj/">Limna's monitoring buoy</a>, which is under development at LTH: that you know when it is time to take an extra sample.</p>"""),
],
"faq": [
("Are there limit values for irrigation water in Sweden?", "No, there is no specific Swedish legislation. The European Commission's 2017 guidance is often used, which gives at most 100 E. coli per 100 ml when the water hits the edible part of a crop eaten raw, and at most 1,000 per 100 ml when it doesn't."),
("How often should irrigation water be sampled?", "The EU guidance suggests about monthly for high-risk sources such as ponds and streams, twice a year for medium risk and once a year for low risk. It is a good idea to take extra samples after cloudbursts and at low levels."),
("Is pond water worse than well water?", "Often, yes. In the Swedish Food Agency's report, pathogenic bacteria were only found in surface water, and water stored in open ponds got worse in several cases."),
],
"more": ["algblomning-bevattningsdamm", "bevattning-gronsaker", "droppbevattning"],
},
# ---------------------------------------------------------------------------
{
"slug": "droppbevattning",
"title": "Drip irrigation in open fields: cost, benefits and pitfalls | Limna",
"desc": "Drip irrigation on the farm and in open fields: how it works, how much water it saves, what it costs per hectare and what Swedish trials have shown.",
"og_title": "Drip irrigation in open fields",
"og_desc": "How much water it saves, what it costs and what usually goes wrong.",
"h1": ("Drip irrigation,", "drop by drop."),
"h1_plain": "Drip irrigation in open fields",
"crumb": "Drip irrigation",
"lead": "With drip irrigation the water goes straight to the row, in small amounts and often. It saves water and keeps the leaves dry, but costs more in materials and needs clean water. Here is what it involves in open fields in Sweden.",
"img": "gard", "caption": "Drip irrigation suits row crops, fruit and berries best.",
"published": PUB, "modified": PUB,
"about": ["drip irrigation", "drip tape", "fertigation", "field irrigation", "water saving"],
"sections": [
("hur", "How does drip irrigation work?", """
<p>A line with small holes or emitters lies along the row, on the ground or buried a few centimetres. The water is pushed out at low pressure, often around half a bar, and spreads in the soil around the roots. An application takes longer than with a rain gun, but almost no water is lost to the air.</p>
<p>The system usually consists of a pump, filters, a main line, a feeder line and the drip lines themselves, and ideally a dosing pump for fertiliser.</p>"""),
("fordelar", "Benefits", """
<ul class="dots">
<li><b>Less water.</b> According to the Swedish Board of Agriculture and Greppa Näringen, the crop takes up 85 to 95 percent of the water with drip irrigation, against 80 to 90 percent with a rain gun. On sandy soil and in windy weather the difference is greater.</li>
<li><b>Dry leaves.</b> Less risk of fungal disease, and water of poorer quality doesn't end up on what you will harvest.</li>
<li><b>Fertilising with the water.</b> Liquid fertiliser can be dosed straight into the line, so-called fertigation, in small portions when the crop needs it.</li>
<li><b>Independent of wind.</b> You can irrigate in the middle of the day and when it is windy.</li>
<li><b>No moving of equipment</b> during the season.</li>
</ul>"""),
("nackdelar", "Drawbacks and pitfalls", """
<p>Hushållningssällskapet's trials in Skåne in 2020, with carrots and onions, show what can go wrong in practice:</p>
<ul class="dots">
<li><b>Leaks and joints.</b> Joints that came apart and uneven beds meant some parts got too little water. In one onion sowing it took around 40 hours to repair leaks.</li>
<li><b>Animals.</b> Hares and birds gnawed holes in lines that lay shallow. The advice is to bury the line at least 5 cm, preferably before sowing.</li>
<li><b>Clogging.</b> The holes should face upwards, and the water must be free of particles. Filters are a must, especially with water from a pond.</li>
<li><b>Fertiliser that doesn't dissolve.</b> Some products did not dissolve fully in the tank and caused dosing problems.</li>
<li><b>The tape is single-use.</b> It has to be lifted and disposed of after harvest, which takes time.</li>
</ul>"""),
("kostnad", "What does it cost?", """
<p>In the Skåne trial the material cost came to about 12,000 Swedish kronor per hectare and year. That includes filters, dosing equipment, measuring equipment and feeder line spread over three to five years, and single-use tape for about 8,500 kronor per 11,000 metres. The system was sized for two hectares but used on one, so the cost per hectare can be almost half in a larger operation. Labour and running costs are not included.</p>
<p>Whether the yield increase covers the cost, the trial could not answer. It depends a lot on crop, soil and how expensive water is for you.</p>"""
+ src(("Hushållningssällskapet, Drip irrigation in field vegetables (2020, in Swedish)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-gronsaksodling-slutrapport.pdf"), JV)),
("bygga", "What to think about when building the system", """
<p>Hushållningssällskapet's 2018 guide to drip irrigation in berry growing covers most of what tends to go wrong when the system is planned:</p>
<ul class="dots">
<li><b>Analyse the water first.</b> Iron above 0.5 mg per litre counts as unusable without treatment, and problems can start at 0.15 to 0.2 mg. Include pH, conductivity and alkalinity too.</li>
<li><b>Filter.</b> 100 to 150 micrometres is common. Sand filters take iron and algae, with a screen filter after. Measure the pressure before and after the filter so you can see when it needs cleaning.</li>
<li><b>Don't take the water from the bottom</b> of the pond or tank, where sediment and iron collect.</li>
<li><b>Pressure-compensating line on slopes.</b> If the field slopes more than about 2 percent, or the rows are long, ordinary line gives uneven irrigation. One metre of height difference is about 0.1 bar.</li>
<li><b>Size generously.</b> Main lines that are too narrow give large pressure losses. Let the pump and the key parts run below 70 percent of their capacity.</li>
<li><b>Flush and store for winter.</b> Flush the lines in spring and autumn, and empty them before the frost.</li>
</ul>"""
+ src(("Hushållningssällskapet, Drip irrigation in berry growing (2018, in Swedish)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-i-barodling-nov-2018-1.pdf"))),
("styra", "Steer by soil moisture", """
<p>Drip irrigation gives small applications often, so it is easy to irrigate too much or too little without noticing. A <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> in the row shows whether the water reaches the roots. In the Skåne trial the target was 10 to 25 kPa at 20 cm depth, but it was not always reached because the irrigation was not switched on and off in time. That is an argument for linking the sensors to alarms or automation.</p>"""),
("passar", "When does drip irrigation fit?", """
<ul class="dots">
<li>Row-grown vegetables, fruit and berries with a high value per hectare. See <a class="ul" href="../bevattning-gronsaker/">irrigating field vegetables</a>.</li>
<li>Where water is limited, for example when an <a class="ul" href="../bevattningsdamm/">irrigation pond</a> has to cover many hectares.</li>
<li>Where the water quality means you don't want the water on the crop. See the guide on <a class="ul" href="../vattenkvalitet-bevattningsvatten/">irrigation water quality</a>.</li>
</ul>
<p>For cereals and large areas it rarely pays. There a <a class="ul" href="../bevattningsmetoder/">rain gun or boom</a> is still the norm.</p>"""),
],
"faq": [
("How much water does drip irrigation save?", "Compared with a rain gun, the crop takes up a larger share of the water, 85 to 95 percent against 80 to 90 percent according to the Swedish Board of Agriculture. The real saving depends on soil, weather and how well the irrigation is steered."),
("What does drip irrigation cost per hectare?", "In Hushållningssällskapet's trial in Skåne in 2020 the material cost was about 12,000 Swedish kronor per hectare and year, without labour and running costs. In a larger operation the cost per hectare is lower."),
("Do you need filters for drip irrigation?", "Yes. The holes in drip tape are small and easily clogged by particles, algae and iron, especially with water from ponds and streams."),
],
"more": ["bevattningsmetoder", "markfuktsensor", "vattenkvalitet-bevattningsvatten"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattning-potatis",
"title": "Irrigating potatoes: when, how much and why evenly | Limna",
"desc": "How to irrigate potatoes: water needs in different parts of Sweden, when irrigation does most good, the size of the application and the link to scab and cracking.",
"og_title": "Irrigating potatoes",
"og_desc": "How much, when in the season and why even soil moisture matters more than large applications.",
"h1": ("Irrigating", "potatoes."),
"h1_plain": "Irrigating potatoes",
"crumb": "Irrigating potatoes",
"lead": "Potatoes are one of the crops most often irrigated in Sweden, and one of the most sensitive to drought. Here is how much water they need, when in the season irrigation does most good and why even moisture matters more than large applications.",
"img": "potatisrader", "caption": "Even moisture in the soil gives more even tubers.",
"published": PUB, "modified": PUB,
"about": ["irrigating potatoes", "potato growing", "common scab", "irrigation needs"],
"sections": [
("behov", "How much water do potatoes need?", """
<p>According to the Swedish Board of Agriculture and Greppa Näringen, the average irrigation need for potatoes is about:</p>
<ul class="dots">
<li>65 mm in Haparanda (far north)</li>
<li>85 mm in Kristianstad (Skåne)</li>
<li>95 mm in Uppsala</li>
<li>130 mm in Visby (Gotland)</li>
</ul>
<p>In a wet year the need can be 0.7 to 0.8 times as large, and in a dry year 1.3 to 1.5 times. In Kristianstad that means around 110 to 130 mm in a dry summer, or 1,100 to 1,300 cubic metres per hectare.</p>
<p>For your own region and soil you can look at SMHI's tool for irrigation needs, which shows the need per catchment and crop, also in a future climate.</p>"""),
("nar", "When in the season does irrigation do most good?", """
<ul class="dots">
<li><b>Before tuber initiation.</b> Potatoes tolerate drought fairly well early on. The Swedish Board of Agriculture advises starting irrigation 7 to 14 days after emergence.</li>
<li><b>Tuber initiation.</b> Plenty of water now gives more tubers. Drought now increases the risk of common scab.</li>
<li><b>Tuber growth.</b> This is where irrigation gives the largest yield increase. Drought in the middle of growth is what costs most yield.</li>
<li><b>Towards the end.</b> As the haulm matures, less water is needed. Soil that is too wet late increases the risk of rot in store.</li>
</ul>"""),
("jamnt", "Even soil moisture, not large applications", """
<p>Potatoes want even moisture. If the soil dries out and then gets wet again, the tubers can get secondary growth, knobbly tubers and growth cracks. That lowers quality even if the yield in kilos is decent.</p>
<p>A common rule of thumb among advisers is to irrigate before about half of the plant-available water in the root zone is used up, and to keep a bigger margin during tuber initiation and growth. With a <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> at two depths in the ridge you see when it is time.</p>"""),
("giva", "How large should an application be?", """
<p>The size of the application depends on the soil. The Swedish Board of Agriculture's guideline values are roughly:</p>
<ul class="dots">
<li>15 mm on sand low in organic matter</li>
<li>20 mm on loamy sand</li>
<li>25 mm on light clay</li>
<li>30 mm on medium and heavy clay</li>
</ul>
<p>With a rain gun you should add about 15 percent to cover losses to the air. On sandy soils, where a lot of potatoes are grown, that means small applications often. Read more about converting between millimetres and cubic metres in <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a></p>"""
+ src(JV, ("SMHI, Irrigation needs (in Swedish)", "https://www.smhi.se/tema/hantera-vatten-och-klimat/hantera-torka/bevattningsbehov"),
      ("University of Maine Extension, Irrigating Potatoes in Maine", "https://extension.umaine.edu/publications/2439e/"))),
("damm", "Will the water last all season?", """
<p>Potatoes are usually irrigated from a pond, well or stream with a rain gun. Do the sums before the season. Ten hectares of potatoes with 100 mm in a dry summer is 10,000 cubic metres of water. Work it out for your own pond with the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a>. If the pond isn't enough, it is better to know in June and prioritise the fields in tuber growth than to run out in July.</p>
<p>Limna, a project at LTH, is building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to show the level in the pond and an app that turns it into a number of applications. You can <a class="ul" href="../app/">try the demo app</a> already (in Swedish).</p>"""),
],
"faq": [
("How much should you water potatoes?", "The average need in Sweden is between about 65 and 130 mm per season depending on region, and more in a dry year. Applications are often 15 to 30 mm depending on soil type."),
("When should you start watering potatoes?", "The Swedish Board of Agriculture advises starting about 7 to 14 days after emergence. Most important is avoiding drought during tuber initiation and tuber growth."),
("Does irrigation help against scab?", "Even soil moisture during tuber initiation reduces the risk of common scab. Drought during exactly that period increases it."),
],
"more": ["nar-ska-man-bevattna", "bevattning-gronsaker", "bevattningskalkylator"],
},
# ---------------------------------------------------------------------------
{
"slug": "torka-lantbruk",
"title": "Drought and water shortage on the farm: preparing irrigation | Limna",
"desc": "Dry summers and abstraction bans are getting more common. How to prepare the farm: plan the water, prioritise fields, follow the county board and build a water store.",
"og_title": "Drought and water shortage on the farm",
"og_desc": "How to prepare your irrigation for a dry summer.",
"h1": ("Drought and", "water shortage on the farm."),
"h1_plain": "Drought and water shortage on the farm",
"crumb": "Drought and water shortage",
"lead": "In the summer of 2026 the County Administrative Board of Skåne stopped all abstraction from streams without a permit, in the middle of the irrigation season. It was not the first time. Here is what you can do before and during a dry summer to have water when the crop needs it.",
"img": "vete", "caption": "Drought shows first in the crop, but the problem often starts with the water.",
"published": PUB, "modified": PUB,
"about": ["drought", "water shortage", "irrigation", "agriculture", "climate adaptation"],
"sections": [
("lage", "There is not always enough water", """
<p>Agriculture's water use in Sweden rose from 75 to 102 million cubic metres between 2015 and 2020 according to Statistics Sweden, an increase of 36 percent. That is still only around four percent of all freshwater use in Sweden, but it is concentrated in a few weeks of summer and in areas with light soils, where water is often already scarce.</p>
<p>In June 2026 the County Administrative Board of Skåne judged the flows to be so low that abstraction from streams was only allowed for those with a permit. Those irrigating on the basis of a notification, or with nothing at all, had to stop. The Geological Survey of Sweden had already warned in April of a risk of groundwater shortage.</p>"""),
("fore", "Before the season", """
<ul class="dots">
<li><b>Find out what you may take.</b> Do you have a permit, a notification or neither? What do the conditions say about low flows? Read more in <a class="ul" href="../anlagga-bevattningsdamm/">Building an irrigation pond</a>.</li>
<li><b>Do the sums on the water.</b> How much is in the pond or may be taken from the well, and how many applications is that? Use the <a class="ul" href="../bevattningskalkylator/">irrigation calculator</a> or the worked examples in <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a></li>
<li><b>Decide the priorities now.</b> Which fields and crops get water first if it runs out? It is easier to decide calmly in April than on a hot afternoon in July.</li>
<li><b>Go over the equipment.</b> Worn nozzles and leaking couplings waste water when it is most expensive.</li>
<li><b>Look at the crop choice.</b> SMHI's tool for irrigation needs shows what the need looks like in your area for different crops and soils, today and in the future.</li>
</ul>"""),
("under", "During a dry spell", """
<ul class="dots">
<li><b>Follow the county board's announcements.</b> Many counties have a page on the water situation that is updated during the summer.</li>
<li><b>Irrigate at night.</b> The Swedish Board of Agriculture points out that it is usually less windy then, and that a sunny day gives 5 to 10 percent larger losses with a rain gun.</li>
<li><b>Irrigate by measurement.</b> A <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> shows which fields really need water, so you don't put it where there is enough anyway.</li>
<li><b>Keep an eye on the pond.</b> As the level drops, the water gets warmer and the risk of <a class="ul" href="../algblomning-bevattningsdamm/">algal blooms</a> increases.</li>
<li><b>Keep records.</b> Write down how much you take and when. It is required under <a class="ul" href="../egenkontroll-vattenuttag/">self-monitoring</a>, and your best evidence if anyone questions the abstraction.</li>
</ul>"""),
("lager", "Build up your own water store", """
<p>The county administrative boards point to irrigation ponds as one of the most important long-term measures. The pond is filled when there is plenty of water, in autumn, winter and spring, and can be used even when abstraction from streams is stopped.</p>
<p>There are investment grants, but few apply. In Skåne one application came in in 2023, three in 2024, four in 2025 and ten up to June 2026, and only about 8 of 53 million kronor had been applied for. The permit for the abstraction can take six months to two years, and the pond must be finished before the end of 2028. Anyone considering it should start now.</p>"""
+ src(("County Administrative Board of Skåne, Low flows in Skåne's streams (June 2026, in Swedish)", "https://www.lansstyrelsen.se/skane/om-oss/nyheter-och-press/nyheter---skane/2026-06-25-laga-floden-i-skanska-vattendrag-otillatet-att-ta-ut-vatten-utan-tillstand.html"),
      ("County Administrative Board of Skåne, Few apply for grants for irrigation ponds (June 2026, in Swedish)", "https://www.lansstyrelsen.se/skane/om-oss/nyheter-och-press/nyheter---skane/2026-06-03-fa-soker-stod-for-bevattningsdammar-i-skane.html"),
      ("Statistics Sweden, Water abstraction and use in Sweden 2020 (in Swedish)", "https://www.scb.se/hitta-statistik/statistik-efter-amne/miljo/vattenanvandning/vattenuttag-och-vattenanvandning-i-sverige/pong/statistiknyhet/vattenuttag-och-vattenanvandning-i-sverige-2020/"),
      ("SMHI, Irrigation needs (in Swedish)", "https://www.smhi.se/tema/hantera-vatten-och-klimat/hantera-torka/bevattningsbehov"), JV)),
("limna", "What we are building", """
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> for the irrigation pond and an app that is meant to show how much water is left, how many applications it is good for and which fields need it most. The buoy is under development, but the <a class="ul" href="../app/">demo app</a> (in Swedish) can be tried.</p>"""),
],
"faq": [
("Can you irrigate from a stream during a drought in Sweden?", "If you have a permit from the Land and Environment Court, your conditions apply. Without a permit the county administrative board can judge that the abstraction harms the environment, and then it is not allowed, as in Skåne in the summer of 2026. Check what applies in your county."),
("What can you do to get through a dry summer?", "Plan the water before the season, prioritise fields, irrigate at night and by soil moisture, and in the longer term build up your own water store in an irrigation pond."),
("Are there grants for irrigation ponds?", "Yes, the Swedish county administrative boards give investment grants for irrigation ponds, usually 40 percent of the cost capped at 1.6 million kronor. The pond must be finished before the end of 2028."),
],
"more": ["anlagga-bevattningsdamm", "egenkontroll-vattenuttag", "nar-ska-man-bevattna"],
},
# ---------------------------------------------------------------------------
{
"slug": "egenkontroll-vattenuttag",
"title": "Self-monitoring of water abstraction for irrigation | Limna",
"desc": "In Sweden everyone who takes water for irrigation must self-monitor, even without a permit. How to measure and keep records of volumes, levels, flows and groundwater.",
"og_title": "Self-monitoring of water abstraction for irrigation",
"og_desc": "What to measure and keep when you take water for irrigation.",
"h1": ("Self-monitoring", "of water abstraction."),
"h1_plain": "Self-monitoring of water abstraction for irrigation",
"crumb": "Self-monitoring of abstraction",
"lead": "Anyone in Sweden who takes water for irrigation must keep track of their abstraction, whether there is a permit or not. It is called self-monitoring (egenkontroll). Here is what the county administrative board expects you to measure, and how to do it without it taking all summer.",
"img": "ax", "caption": "The numbers you write down this year may be needed years from now.",
"published": PUB, "modified": PUB,
"about": ["self-monitoring", "water abstraction", "irrigation", "water operations", "Swedish Environmental Code"],
"sections": [
("vad", "What is self-monitoring?", """
<p>Taking water for irrigation is a water operation under the Swedish Environmental Code. Whoever runs the operation must keep track of what it affects. For irrigation that in practice means knowing where, when and how much water you take, and what it does to the water around it.</p>
<p>The requirement applies to everyone, according to the County Administrative Board of Skåne: with a permit, with a notification and even when you take water without either because it obviously harms no one. And it is you who must be able to show that the abstraction does no harm, not the county board that must show that it does.</p>"""),
("mata", "What to measure", """
<p>The County Administrative Board of Skåne lists what should at least be followed up:</p>
<ul class="dots">
<li><b>The volume taken</b>, per month, and ideally per week or day during the irrigation season.</li>
<li><b>The level in the reservoir or lake</b> you take water from, for example the irrigation pond.</li>
<li><b>The flow in the stream</b> upstream and downstream of the abstraction, if you take from a stream.</li>
<li><b>The drawdown in the well</b> and in nearby wells, if you take groundwater.</li>
</ul>
<p>If you have a permit, the conditions may require more, for example that abstraction stops below a certain level or flow. Read them.</p>"""),
("hur", "How to do it in practice", """
<ul class="dots">
<li><b>A water meter on the pipe.</b> The simplest way to get the volume taken. Read it at every application or once a week.</li>
<li><b>Work it out from pump hours</b> if you don't have a meter: capacity in cubic metres per hour times the number of hours. It is rougher but better than nothing.</li>
<li><b>A gauge post or level sensor in the pond.</b> A graduated post goes a long way, if someone reads it regularly. A level sensor does it automatically.</li>
<li><b>One place for the numbers.</b> A spreadsheet, a notebook in the tractor or an app. The main thing is that it can be found in a few years.</li>
</ul>
<div class="ex"><b>Example.</b> A pump that delivers 60 m³ an hour and runs for 8 hours has taken 480 m³. If the pond has a surface area of 6,000 m², that is about 8 cm lower level, if nothing flows in.</div>"""),
("spara", "Keep everything", """
<p>Keep your measurements for several years. If a neighbour or an authority later claims that the abstraction damaged a well or a stream, the burden of proof is on you. A series of measurements showing what you took and how the water behaved is then your best evidence.</p>
<p>The measurements are useful for you too. They show how much water each crop actually got and how fast the pond drops, which makes the next season easier to plan.</p>"""
+ src(LST_UTTAG, ("County Administrative Boards, Water operations (in Swedish)", "https://www.lansstyrelsen.se/nationellt-innehall/miljo-och-vatten/atgarder-och-verksamheter-i-vatten/vattenverksamhet.html"))),
("limna", "How Limna can help", """
<p>A large part of self-monitoring is about the level in the pond. Limna, a project at LTH, is building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to log the level and water quality automatically, and an app where the history is kept. The buoy is under development. If you would like to help test it on your farm, get in touch.</p>"""),
],
"faq": [
("Do you need self-monitoring without a permit?", "Yes. According to the County Administrative Board of Skåne, everyone who takes water must self-monitor, whether the abstraction has a permit, has been notified or is done without either."),
("What should you measure when taking water for irrigation?", "At least the volume taken per month, the level in the pond or lake, the flow in the stream upstream and downstream, and the drawdown in wells if you take groundwater."),
("How long should you keep the measurements?", "For several years. If someone claims that the abstraction caused damage, it is whoever takes the water who needs to show that it didn't."),
],
"more": ["anlagga-bevattningsdamm", "bevattningsdamm", "torka-lantbruk"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattningsmetoder",
"title": "Rain gun, boom or drip irrigation? A comparison | Limna",
"desc": "Compare irrigation methods: hose reel with rain gun, boom, drip irrigation and subirrigation. Water losses, wind, energy, application size and labour.",
"og_title": "Rain gun, boom or drip?",
"og_desc": "How the methods differ in water losses, wind, energy and labour.",
"h1": ("Rain gun, boom", "or drip?"),
"h1_plain": "Irrigation methods: rain gun, boom or drip irrigation",
"crumb": "Irrigation methods",
"lead": "The hose reel with a rain gun is still the most common way to irrigate in Sweden. But booms and drip irrigation save water and energy in the right situation. Here is how the methods differ.",
"img": "gard", "caption": "The method decides how much of the water in the pond actually reaches the roots.",
"published": PUB, "modified": PUB,
"about": ["rain gun", "irrigation boom", "drip irrigation", "hose reel irrigator", "irrigation methods"],
"sections": [
("kanon", "Hose reel with rain gun", """
<p>The most common method in Sweden. A hose reel pulls a rain gun across the field while it sprays water in a large arc.</p>
<ul class="dots">
<li><b>Benefits:</b> flexible, copes with irregular fields and obstacles, little labour per hectare.</li>
<li><b>Wind:</b> when it blows more than 3 m/s the spread is almost always very uneven, according to the Swedish Board of Agriculture. Irrigate at night instead.</li>
<li><b>Pressure and energy:</b> the gun needs high pressure. Too low a pressure gives a shorter throw, uneven spread and large drops that can cap the soil.</li>
<li><b>Losses:</b> the crop gets 80 to 90 percent of the water. On a sunny, still day another 5 to 10 percent is lost. Add about 15 percent to the application.</li>
<li><b>Maintenance:</b> worn nozzles give uneven spread. Check them before the season.</li>
</ul>"""),
("ramp", "Irrigation boom", """
<p>A boom with nozzles close to the crop, often pulled by the same hose reel as the gun.</p>
<ul class="dots">
<li><b>Benefits:</b> lower pressure and so lower energy use, more even spread even when it is windy, and 85 to 90 percent of the water reaches the crop.</li>
<li><b>The application:</b> on flat fields with good infiltration up to around 25 mm. On rolling fields it should be cut to 10 to 15 mm to avoid surface runoff.</li>
<li><b>Drawbacks:</b> more work when moving, and problems on irregular fields and around obstacles.</li>
</ul>"""),
("dropp", "Drip irrigation", """
<p>Lines along the rows that deliver water directly at the roots at low pressure.</p>
<ul class="dots">
<li><b>Benefits:</b> 85 to 95 percent of the water reaches the crop, dry leaves, fertilising through the water and independence from wind.</li>
<li><b>Drawbacks:</b> higher material cost, needs clean water and filters, and the lines have to be laid out and lifted.</li>
<li><b>Suits:</b> row-grown vegetables, fruit and berries.</li>
</ul>
<p>Read more in the guide to <a class="ul" href="../droppbevattning/">drip irrigation</a>.</p>"""),
("under", "Subirrigation through the drainage", """
<p>The water table is held up by regulating the outlet in the drainage wells, so that the water reaches the roots from below. It needs flat fields and permeable soil, and is uncommon in Sweden.</p>"""),
("valja", "How to choose?", """
<ul class="dots">
<li><b>How much water do you have?</b> If the pond is the limiting factor, switching to a boom or drip can pay, because more of every cubic metre reaches the crop.</li>
<li><b>What do the fields look like?</b> A rain gun for irregular and rolling fields, a boom for large flat fields, drip for rows.</li>
<li><b>What does energy cost?</b> The gun's high pressure costs electricity or diesel. A variable-speed pump can cut consumption.</li>
<li><b>What do you grow?</b> Crops eaten raw may need protecting from the water. See <a class="ul" href="../vattenkvalitet-bevattningsvatten/">irrigation water quality</a>.</li>
</ul>
<p>Whatever the method, it works better when irrigation is steered by <a class="ul" href="../markfuktsensor/">soil moisture</a> and by how much is left in the <a class="ul" href="../bevattningsdamm/">pond</a>.</p>"""
+ src(JV, ("Hushållningssällskapet, Drip irrigation in field vegetables (2020, in Swedish)", "https://hushallningssallskapet.se/wp-content/uploads/2023/12/droppbevattning-gronsaksodling-slutrapport.pdf"))),
],
"faq": [
("What is the difference between a rain gun and a boom?", "The boom has nozzles close to the crop and works at lower pressure. That gives a more even spread in wind, lower energy use and somewhat smaller losses, but more work when moving and poorer function on irregular fields."),
("When should you not irrigate with a rain gun?", "The Swedish Board of Agriculture advises against rain gun irrigation when it blows more than 3 m/s, because the spread then becomes very uneven. Night is often best, as it is usually less windy and less water evaporates."),
("Which irrigation method saves the most water?", "Drip irrigation, where 85 to 95 percent of the water reaches the crop. A boom manages 85 to 90 percent and a rain gun 80 to 90 percent, according to the Swedish Board of Agriculture."),
],
"more": ["droppbevattning", "nar-ska-man-bevattna", "sensorstyrd-bevattning"],
},
]

# ---------------------------------------------------------------------------
KALK = """
<form class="calc" id="kalk" onsubmit="return false" aria-describedby="kalk-ut">
<label><span>Pond surface area</span><input type="number" inputmode="decimal" min="0" step="any" name="yta" value="5000"><em>m²</em></label>
<label><span>Usable depth left</span><input type="number" inputmode="decimal" min="0" step="any" name="djup" value="150"><em>cm</em></label>
<label><span>Area to irrigate</span><input type="number" inputmode="decimal" min="0" step="any" name="ha" value="10"><em>ha</em></label>
<label><span>Application</span><input type="number" inputmode="decimal" min="0" step="any" name="mm" value="25"><em>mm</em></label>
<label><span>Method</span><select name="metod"><option value="1.15">Rain gun</option><option value="1">Boom or drip</option></select><em></em></label>
</form>
<div class="calc-ut" id="kalk-ut" aria-live="polite">
<p><b id="k-vol">–</b><span>cubic metres in the pond</span></p>
<p><b id="k-giva">–</b><span>cubic metres per application</span></p>
<p><b id="k-cm">–</b><span>centimetres drop per application</span></p>
<p><b id="k-antal">–</b><span>full applications left</span></p>
</div>
<script>
(() => {
  const f = document.getElementById("kalk"), $ = id => document.getElementById(id);
  const fmt = n => isFinite(n) ? Math.round(n).toLocaleString("en-GB") : "–";
  const calc = () => {
    const v = k => parseFloat(String(f.elements[k].value).replace(",", ".")) || 0;
    const vol = v("yta") * v("djup") / 100;
    const giva = v("ha") * v("mm") * 10 * parseFloat(f.elements.metod.value);
    $("k-vol").textContent = fmt(vol);
    $("k-giva").textContent = fmt(giva);
    $("k-cm").textContent = v("yta") ? (giva / v("yta") * 100).toLocaleString("en-GB", {maximumFractionDigits: 1}) : "–";
    $("k-antal").textContent = giva ? Math.floor(vol / giva).toLocaleString("en-GB") : "–";
  };
  f.addEventListener("input", calc); calc();
})();
</script>"""

SIDOR2 += [
{
"slug": "bevattningskalkylator",
"title": "Irrigation calculator: how many applications will the pond give? | Limna",
"desc": "Work out how many irrigations your pond is good for. Enter area, depth, hectares and application in mm, and get cubic metres per application and how much the level drops.",
"og_title": "How many applications will the pond give?",
"og_desc": "A simple calculator for the irrigation pond: cubic metres, millimetres and hectares.",
"h1": ("How long will", "the pond last?"),
"h1_plain": "Irrigation calculator for the irrigation pond",
"crumb": "Irrigation calculator",
"lead": "Enter the pond's surface area and how much depth you have left, how many hectares you will irrigate and how large the application is. The calculator shows how many applications the water is good for and how much the level drops for each.",
"img": "dammbrygga", "caption": "Ten centimetres in the pond can be the difference between one more application and none.",
"published": PUB, "modified": PUB,
"about": ["irrigation calculator", "irrigation pond", "irrigation application", "water volume"],
"sections": [
("kalkylator", "The calculator", KALK),
("sa-raknar", "How the calculator works", """
<ul class="dots">
<li><b>Water in the pond</b> = area in m² × depth in metres. 5,000 m² and 1.5 m gives 7,500 m³.</li>
<li><b>Water per application</b> = hectares × millimetres × 10. 1 mm on a hectare is 10 m³, so 25 mm on 10 hectares is 2,500 m³.</li>
<li><b>Losses with a rain gun.</b> The Swedish Board of Agriculture recommends adding about 15 percent for what evaporates and drifts away. With a boom or drip the losses are smaller, and the calculator then counts without the extra.</li>
<li><b>Drop per application</b> = water per application ÷ the pond's surface area.</li>
</ul>"""),
("felkallor", "What the calculator doesn't know", """
<ul class="dots">
<li><b>Sloping sides.</b> Most ponds are narrower at the bottom, so the area shrinks as the level drops. Use an area halfway between the one you have now and the one at the bottom, or count a few decimetres at a time.</li>
<li><b>The bottom can't be used.</b> The last water is often muddy and warm, and the pump's intake must be below the surface. So enter the usable depth, not all of it.</li>
<li><b>Evaporation and leakage.</b> A warm, windy summer week takes water from the pond's surface even when you are not irrigating.</li>
<li><b>Inflow and rain.</b> If something tops up the pond during the season, the water lasts longer.</li>
</ul>
<p>The more often you read the level, the better the sums add up. Read more about <a class="ul" href="../bevattningsdamm/">measuring the level in the irrigation pond</a> and about how large the application should be in <a class="ul" href="../nar-ska-man-bevattna/">When should you irrigate?</a></p>"""
+ src(JV)),
("limna", "The same sums, every day", """
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to measure the level in the pond continuously, and an app that does these sums for you with the current level. The buoy is under development, but in the <a class="ul" href="../app/">demo app</a> (in Swedish) you can already see how it is meant to work, with a made-up farm where the app shows how long the pond will last.</p>"""),
],
"faq": [
("How many cubic metres is 1 mm of irrigation on a hectare?", "10 cubic metres. So 25 mm on a hectare is 250 cubic metres."),
("How do you work out the volume of a pond?", "Roughly area times depth. Since the sides usually slope, it is more accurate to use an average area, or to count part of the depth at a time."),
("How much does the pond drop in one irrigation?", "Divide the water you take by the pond's surface area. 2,500 cubic metres from a pond of 5,000 square metres lowers the level by about 50 centimetres."),
],
"more": ["nar-ska-man-bevattna", "bevattningsdamm", "anlagga-bevattningsdamm"],
},
# ---------------------------------------------------------------------------
{
"slug": "bevattning-gronsaker",
"title": "Irrigating field vegetables: onion, carrot, cabbage and cucumber | Limna",
"desc": "Irrigating vegetables in open fields: applications in millimetres for onion, carrot, cabbage, broccoli and cucumber, when the water is needed most and what uneven irrigation does.",
"og_title": "Irrigating field vegetables",
"og_desc": "Applications and sensitive periods for onion, carrot, cabbage, broccoli and cucumber.",
"h1": ("Irrigating", "field vegetables."),
"h1_plain": "Irrigating field vegetables",
"crumb": "Irrigating vegetables",
"lead": "Field vegetables have shallow roots, a high value per hectare and often a short period where water decides the quality. Here is what the Swedish Board of Agriculture's crop guides say about irrigating some common crops.",
"img": "gard", "caption": "Small applications often, and even moisture when the crop sets.",
"published": PUB, "modified": PUB,
"about": ["irrigating vegetables", "field vegetables", "onion", "carrot", "cabbage", "cucumber"],
"sections": [
("allmant", "What applies to most vegetables", """
<ul class="dots">
<li><b>Small applications at sowing and planting.</b> The roots are short at first, so the water should stay near the surface.</li>
<li><b>Even moisture when the crop sets.</b> Uneven supply, drought followed by a lot of water, gives cracking and poorer quality in several crops.</li>
<li><b>Not too large applications.</b> A lot of water at once can cap the soil, cool it and wash out nutrients.</li>
<li><b>Irrigate at night or in the morning.</b> The leaves have time to dry during the day, which reduces the risk of fungal disease.</li>
</ul>"""),
("lok", "Onion", """
<p>Onions have shallow roots. Give at most 10 to 15 mm at a time early in the season and 15 to 20 mm later. Keep the moisture even at least until mid-July. Drought straight after sowing or planting gives uneven development. Once the tops start to fall, drought helps the crop to mature instead.</p>"""),
("morot", "Carrot", """
<p>Germination needs frequent applications of 5 to 8 mm. Once the plants are established, a drier period encourages the roots to grow deep. The need is greatest when the foliage covers the rows. Late swings between drought and rain can cause cracking. Irrigating from the four-to-five true leaf stage can reduce the risk of scab.</p>"""),
("kal", "Cauliflower, broccoli and swede", """
<p>Water with small applications several times after planting until the plants have rooted, and make sure the root ball is wet when planted. Cauliflower that dries out forms poorer leaf cover over the head, and the harvest drags on. Broccoli shouldn't dry out either, but too much water gives leaching and oxygen-poor soil. Swede often manages without irrigation, but uneven supply increases the risk of cracking.</p>"""),
("gurka", "Field cucumber", """
<p>Count on 15 to 20 mm per application. Larger applications can cool the soil. Drip line, one per row, is the best option. The need is greatest when the fruits set. Drought then causes flower and fruit drop and can make the cucumbers bitter. Read more about <a class="ul" href="../droppbevattning/">drip irrigation</a>.</p>"""
+ src(("Swedish Board of Agriculture, Organic field vegetable growing: crop guides (in Swedish)", "https://www2.jordbruksverket.se/download/18.6158fe7914f8dfce46a8f47c/1441265400554/p10_12.pdf"), JV)),
("vatten", "Think about the water quality", """
<p>Many vegetables are eaten raw. Water from ponds and streams can carry bacteria, and in the last days before harvest only water of drinking water quality should be used. Read more in the guide on <a class="ul" href="../vattenkvalitet-bevattningsvatten/">irrigation water quality</a>, and on what to do about <a class="ul" href="../algblomning-bevattningsdamm/">algal blooms in the pond</a>.</p>"""),
("limna", "Measure instead of guessing", """
<p>With shallow roots the margins are small. A <a class="ul" href="../markfuktsensor/">soil moisture sensor</a> in the row shows when it is time. Limna, a project at LTH, is building a <a class="ul" href="../matboj/">monitoring buoy</a> for the irrigation pond and an app where soil moisture, weather and the water in the pond are meant to be in the same place.</p>"""),
],
"faq": [
("How much should you water onions?", "According to the Swedish Board of Agriculture's crop guide, at most 10 to 15 mm at a time early in the season and 15 to 20 mm later, with even moisture until mid-July."),
("Why do carrots crack?", "Cracking often comes from late swings between drought and a lot of water. More even irrigation during growth reduces the risk."),
("Which irrigation is best for vegetables?", "For high-value row vegetables, drip irrigation gives even moisture, dry leaves and the option of fertilising with the water. Rain guns and booms are more common on larger areas."),
],
"more": ["droppbevattning", "vattenkvalitet-bevattningsvatten", "bevattning-potatis"],
},
]

SIDOR2 += [{
"slug": "iot-lantbruk",
"title": "IoT in agriculture: connected sensors on the farm | Limna",
"desc": "IoT in agriculture: weather stations, soil moisture sensors, level measurement in ponds and tanks, and alarms. What to think about regarding coverage, batteries and data.",
"og_title": "IoT in agriculture",
"og_desc": "Connected sensors on the farm: what they do and what to think about.",
"h1": ("IoT in agriculture,", "without the hassle."),
"h1_plain": "IoT in agriculture: connected sensors on the farm",
"crumb": "IoT in agriculture",
"lead": "IoT, the Internet of Things, is really just meters and machines that send their values to your phone instead of someone having to go and read them. Here is where it does good on the farm and what to check before you buy.",
"img": "ax", "caption": "Most of what is measured on a farm has been measured for a long time. What is new is that you don't have to go there.",
"published": PUB, "modified": PUB,
"about": ["IoT in agriculture", "Internet of Things", "connected sensors", "digital agriculture", "precision agriculture"],
"sections": [
("vad", "What is IoT in agriculture?", """
<p>IoT stands for the Internet of Things. On a farm it means sensors and machines that send data by themselves, for example a weather station reporting rain, a probe measuring soil moisture or an alarm unit on a pump.</p>
<p>Measuring is nothing new. What is new is that the values come to you, often several times an hour, and can be gathered in one place.</p>"""),
("exempel", "Where it does the most good", """
<ul class="dots">
<li><b>Weather.</b> Your own weather station shows how much rain actually fell on your fields, not at the nearest official station.</li>
<li><b>Soil moisture.</b> <a class="ul" href="../markfuktsensor/">Soil moisture sensors</a> show when it is time to irrigate. They are the basis of <a class="ul" href="../sensorstyrd-bevattning/">sensor-based irrigation</a>.</li>
<li><b>Water.</b> The level in the irrigation pond, the water tank or the well, and the water quality. See <a class="ul" href="../bevattningsdamm/">the irrigation pond</a>.</li>
<li><b>Alarms.</b> A pump that has stopped, a pressure drop in the pipe or a high temperature in a store.</li>
<li><b>Animals.</b> Collars and transponders for heat detection and health, most common in dairy farming.</li>
</ul>
<p>What most of them have in common is that they replace a trip out to the field, or answer a question that otherwise doesn't get answered until it is too late.</p>"""),
("tank", "Things to check before you buy", """
<ul class="dots">
<li><b>Coverage.</b> Check that the equipment works where it will sit, not just in the farmyard. Mobile coverage has gaps in many farming areas.</li>
<li><b>Old equipment.</b> The 2G and 3G networks are being shut down. According to Linköping University, a good deal of equipment installed before 2021 lacks support for the newer networks, for example alarms, weather stations and irrigation controllers. Make a list of what you have.</li>
<li><b>Battery and maintenance.</b> How long does the battery last, and who changes it? A sensor out in the field shouldn't become a new job.</li>
<li><b>Data in too many apps.</b> A common complaint is that every supplier has its own app and that data can't be moved between them. Ask about export and about who owns the data.</li>
<li><b>What will you do with the number?</b> A lot of data is collected but never used. Start with the question you want answered, not with the sensor.</li>
</ul>"""
+ src(("Linköping University, The 2G and 3G shutdown is approaching (2025, in Swedish)", "https://liu.se/nyhet/nedslackningen-av-2g-och-3g-narmar-sig-lantbrukare-uppmanas-agera-nu"),
      ("Analysys Mason for the Swedish Board of Agriculture, Pre-study: national knowledge hub for digital agriculture (2022, in Swedish)", "https://jordbruksverket.se/download/18.2db0590a19c8d9a3e5c3372/1772094434648/Forstudie-forslag-till-nationellt-kunskapsnav-for-digitaliserat-jordbruk-tga.pdf"))),
("borja", "Start small", """
<p>It usually works best to start with a problem that already costs money or time, for example driving out to look at the pond every day during the irrigation season, and solve that first. Then comes the next one.</p>
<p>IoT doesn't have to mean AI either. Read more in <a class="ul" href="../ai-lantbruk/">AI in agriculture</a> about why good measurements come first.</p>"""),
("limna", "What we are building", """
<p>Limna is a project at LTH, Lund University. We are building a <a class="ul" href="../matboj/">monitoring buoy</a> that is meant to send level and water quality from the irrigation pond to an app, where soil moisture and weather will also be. The buoy is under development. You can <a class="ul" href="../app/">try the demo app</a> (in Swedish) with a made-up farm.</p>"""),
],
"faq": [
("What is IoT in agriculture?", "Sensors and machines on the farm that send their readings over the network by themselves, for example weather stations, soil moisture sensors, level meters in ponds and alarms on pumps."),
("Does the 2G and 3G shutdown affect agriculture?", "Yes. Alarms, weather stations, irrigation controllers and other connected equipment that only supports 2G or 3G stops working. Equipment installed before 2021 is especially exposed."),
("Where should you start with connected sensors?", "With a concrete problem that already costs time or money, for example irrigation or the water in the pond, and with equipment whose data can be exported."),
],
"more": ["sensorstyrd-bevattning", "ai-lantbruk", "markfuktsensor"],
}]
