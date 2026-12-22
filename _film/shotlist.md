# Limna, cirka 79 sekunder: bildlista

**Tanken:** filmen ställer en fråga och svarar på den. Vattnet räcker inte till allt, så var gör det mest nytta? Appen är svaret. Mitten av filmen visar hur den kan veta: bojen, sensorn, vädret, jordarten, grödan och en prognos för dagarna som kommer. Sedan är vi tillbaka vid mobilen, och bonden bestämmer.

**Regel för texten:** bilden visar vad som händer, texten säger det bilden inte kan visa. Inga siffror och inga löften utöver det som står på limna.se eller finns i demo-appen. Bonden får aldrig skulden.

| Tid | Bild | Text | Vad texten tillför | Fil |
|---|---|---|---|---|
| 0–5 s | **Torkan.** Bonden på knä häller det sista ur koppen på en blåklint. | Vattnet räcker inte till allt. | Problemet: man måste välja. | `torkan` |
| 5–9,6 s | Samma bild, sista droppen har fallit. Han lyfter blicken ut över fältet. | Var gör det mest nytta? | Frågan som resten av filmen svarar på. | `torkan-2` |
| 9,6–16,8 s | **Appen.** Hand och mobil framför ett torrt fält, kanonen står still. | Limna visar var, hur mycket och när. | Svaret i tre delar som också syns på skärmen: fält, droppar, tid. | `appen` |
| 16,8–24 s | **Bojen.** Dammen i kvällsljus, rödhaken på antennen. | Bojen vet hur mycket vatten du har. | Vad den gröna saken i dammen är och gör. | `pond` |
| 24–31,2 s | **Sensorn.** Snitt genom jorden, hunden nosar. | Sensorn känner när jorden törstar. | Vad sensorn känner av. | `sensorn` |
| 31,2–38,4 s | **Väder, jord, gröda.** En planta mellan sol, regnfront och tre sorters jord. Vattnet går in genom rötterna och ut genom bladen. | Limna väger in väder, jordart och gröda. | Att det är mer än en sensor. | `groda` |
| 38,4–48 s | **Dagarna som kommer.** Vattnet i jorden sjunker dag för dag, guldlinjen är Limnas uträkning. Ringen sitter där man ska vattna, innan bladen hänger. | Och ser törsten innan den syns. | Prognosen: man hinner före. | `veckan` |
| 48–57,6 s | **Beslutet.** Tillbaka vid mobilen. Tummen trycker, vattnet kommer, fältet blir grönt. | Du bestämmer. | Beslutet är bondens, Limna är hjälpen. | `appen-2` |
| 57,6–67,3 s | **Slutet.** Kväll över hela gården, fältet i mitten är grönt. Loggan målas för hand på himlen, drag för drag. | Vatten där det gör nytta., limna.se, Under utveckling vid LTH | Svaret på frågan från början. | `slutet` |
| 67,3–75,6 s | **Loggan.** Kameran går in på den målade loggan. Resten av sidan målas över med rent papper, och penseldragen stramas upp till den riktiga loggan. | Loggan | Vem det var. | `mark.py` |

**Underlag i demo-appen:** väder från SMHI, sex jordarter, sex grödor med utvecklingsstadier och en vattenbalans som räknas dag för dag framåt (`app/js/weather.js`, `soil.js`, `crops.js`, `calc.js`).

Varje rad står kvar färdigskriven i minst 2,5 sekunder.

**Boken** (`book.py`, målad i `bookart.py`): filmen berättas i en bok som ligger på ett köksbord. Under 3,2 sekunder före första takten ligger den stängd med den målade loggan på omslaget och öppnas, så tiderna i tabellen räknas från att första bilden börjar. Det är en bild på varje sida, så boken har inga tomma blad. Först ligger torkan ensam till höger om pärmens insida, sedan kommer uppslagen appen + bojen, sensorn + grödan och dagarna + beslutet. Slutet ligger till vänster om det blå försättsbladet, bokens sista sida.

**Fyra vändningar, ingen lik en annan** (`TURNS` i `book.py`), 2,8 till 3,9 sekunder var. Nästa bild sitter på bladets baksida och lever redan medan bladet är på väg:

1. Torkan till appen: nedre hörnet lyfts, som man brukar göra.
2. Bojen till sensorn: bladet lyfts för att kika på nästa bild, sjunker tillbaka och går sedan över.
3. Grödan till dagarna: vinden tar bladet. Det reser sig, står och darrar och faller.
4. Beslutet till slutet: sista bladet, långsamt och tungt, landar på en luftkudde.

**Tre glidningar** inom uppslagen, från vänster sida till höger (`OVER` i `film.py`), cirka 3 sekunder var: en vanlig, en nära och rakt genom jorden från sensorn till rödbetan, och en där kameran drar sig ut så att man ser båda sidorna.

Farten räknas längs vägen som hörnen går, så att handen rör sig jämnt. Inget händer i nästa bild förrän bladet har lagt sig eller kameran är framme (`TIME` i `film.py`).

**Loggan** (`mark.py`): formen kommer från `img/limna-logga.svg`. Den målade versionen är samma form med darr på handen, torra borst och färg som samlas i kanten. På slutet går kanten från den målade till den riktiga, och sista bilden är originalet utan ändringar.

**Kameran** (`way()` i `film.py`) går in mot boken när den öppnas, smyger närmare under varje bild följer med bladet över till vänstersidan vid varje vändning och glider sedan över till högersidan. Sist går den in på loggan.

**Musiken** går i tretakt, 75 slag i minuten, och varje bild börjar på en takt. Tummen trycker vid 51,2 s, vattnet når marken vid 52,8 s (plus 3,2 s i den färdiga filen) och där öppnar pianot upp. Sista ackordet kommer när den riktiga loggan står stilla. Källor och licenser för ljudet: `audio/CREDITS.md`.

Mobilens skärm visar bara bilder: fältet som ska få vatten först, tre droppar av fem, och kväll i stället för mitt på dagen.

**Bygg filmen:** `python _film/sound.py` och sedan `python _film/film.py` (960x540) eller `python _film/film.py --k 1` (1920x1080). Enstaka rutor: `python _film/film.py --at 14.2`. Första gången målas alla lager och 3D-figurerna ljussätts i Blender, därefter ligger de kvar i `cache/`.

Bygg en stillbild: `python _film/still.py torkan` (eller `appen`, `sensorn`, `groda`, `veckan`, `slutet`) och `python _film/pond.py`.
