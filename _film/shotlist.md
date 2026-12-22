# Limna, cirka 43 sekunder: bildlista

**Tanken:** filmen ställer en fråga och svarar på den. Vattnet räcker inte till allt, så var gör det mest nytta? Appen är svaret. Mitten av filmen visar hur den kan veta: bojen, sensorn, vädret, jordarten, grödan och en prognos för dagarna som kommer. Sedan är vi tillbaka vid mobilen, och bonden bestämmer.

**Regel för texten:** bilden visar vad som händer, texten säger det bilden inte kan visa. Inga siffror och inga löften utöver det som står på limna.se eller finns i demo-appen. Bonden får aldrig skulden.

| Tid | Bild | Text | Vad texten tillför | Fil |
|---|---|---|---|---|
| 0–3,4 s | **Torkan.** Bonden på knä häller det sista ur koppen på en blåklint. | Vattnet räcker inte till allt. | Problemet: man måste välja. | `torkan` |
| 3,4–6,6 s | Samma bild, droppen faller. | Var gör det mest nytta? | Frågan som resten av filmen svarar på. | `torkan-2` |
| 6,6–11 s | **Appen.** Hand och mobil framför ett torrt fält, kanonen står still. | Limna visar var, hur mycket och när. | Svaret i tre delar som också syns på skärmen: fält, droppar, tid. | `appen` |
| 11–15,4 s | **Bojen.** Dammen i kvällsljus, rödhaken på antennen. | Bojen vet hur mycket vatten du har. | Vad den gröna saken i dammen är och gör. | `pond` |
| 15,4–19,8 s | **Sensorn.** Snitt genom jorden, hunden nosar. | Sensorn känner när jorden törstar. | Vad sensorn känner av. | `sensorn` |
| 19,8–25 s | **Väder, jord, gröda.** En planta mellan sol, regnfront och tre sorters jord. Vattnet går in genom rötterna och ut genom bladen. | Limna väger in väder, jordart och gröda. | Att det är mer än en sensor. | `groda` |
| 25–30,6 s | **Dagarna som kommer.** Vattnet i jorden sjunker dag för dag, guldlinjen är Limnas uträkning. Ringen sitter där man ska vattna, innan bladen hänger. | Och ser törsten innan den syns. | Prognosen: man hinner före. | `veckan` |
| 30,6–36 s | **Beslutet.** Tillbaka vid mobilen. Tummen trycker, vattnet kommer, fältet blir grönt. | Du bestämmer. | Beslutet är bondens, Limna är hjälpen. | `appen-2` |
| 36–43 s | **Slutet.** Kväll över hela gården, fältet i mitten är grönt. | Logga, Vatten där det gör nytta., limna.se, Under utveckling vid LTH | Svaret på frågan från början. | `slutet` |

**Underlag i demo-appen:** väder från SMHI, sex jordarter, sex grödor med utvecklingsstadier och en vattenbalans som räknas dag för dag framåt (`app/js/weather.js`, `soil.js`, `crops.js`, `calc.js`).

Varje rad står kvar fullt läsbar i minst 2,5 sekunder. Tiderna prövas i den lågupplösta filmen med ljud.

Mobilens skärm visar bara bilder: fältet som ska få vatten först, tre droppar av fem, och kväll i stället för mitt på dagen.

Bygg en stillbild: `python _film/still.py torkan` (eller `appen`, `sensorn`, `groda`, `veckan`, `slutet`) och `python _film/pond.py`.
