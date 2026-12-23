// All the words in Sista droppen. Pure data, no DOM.
//
// Tokens to fill in:  {falt} a field name with no article ("Kaninbacken"),
// {givor} whole number, {procent} 0-100, {kvar} whole number of givor,
// {droppar} e.g. "●●○", {datum} e.g. "14 juli".
// `effekt` is a suggestion for the simulation and is never shown to the player.
// `vem` points at a key in PERSONER; 'berattare' is a caption with no portrait.
//
// House rules: short sentences, dry humour, no em dashes, no emojis, no
// exclamation marks. All people and places are invented.

export const PERSONER = {
  garda: {
    namn: 'Farmor Gärda', roll: 'Lämnade över gården',
    rost: 'Säger det viktiga i en bisats och går sedan och sätter på kaffe. Berömmer nästan aldrig, så "se där" ska kännas i en vecka.',
  },
  bengtake: {
    namn: 'Bengt-Åke', roll: 'Granne på Norregård',
    rost: 'Går på känsla sedan 1974. Stolt, snäll och nyfiken i smyg, så han frågar åt en kusin. Hans knä har rätt om regn oftare än prognosen.',
  },
  monika: {
    namn: 'Monika', roll: 'Handläggare på Länsstyrelsen',
    rost: 'Vänlig, exakt och lite ledsen när hon måste ringa. Bryr sig om både potatisen och öringen. Aldrig en skurk.',
  },
  yvonne: {
    namn: 'Yvonne', roll: 'Kör mjölkbilen',
    rost: 'Törstarp har inga kor. Hon stannar ändå, med motorn på. "Jag ska inte störa" betyder tio minuter.',
  },
  studenter: {
    namn: 'Fyra studenter från Lund', roll: 'Har byggt en boj',
    rost: 'En ror, en kopplar sladdar, en frågar och en äter upp fikat. Ärliga med vad som inte funkar än. Slutar ofta med "tror vi".',
  },
  valdemar: { namn: 'Krögaren Valdemar', roll: 'Gästgivaregården', rost: 'Stressad och artig. Ringer alltid mitt i något.' },
  epa: { namn: 'Epa-föraren', roll: 'Kör i trettio', rost: 'Fåordig. Tar det mesta med ro, även vatten.' },
  berattare: { namn: '', roll: '', rost: 'Torr och vänlig. Vet hur det går men säger det inte.' },
};

export const GARD = {
  namn: 'Törstarp',
  skylt: 'Törstarp. Uppkallat efter en man som hette Torsten. Torkan kom senare.',
};

// Keyed by the field ids in data/map.js. `jord` is a suggestion, balance.js decides.
export const FALTNAMN = {
  hem:   { namn: 'Hemlyckan',     jord: 'lättlera', rad: 'Närmast huset. Du ser den från köket, och den ser dig.' },
  stor:  { namn: 'Storevång',     jord: 'lättlera', rad: 'Störst och snällast. Håller vatten länge och klagar sent.' },
  backe: { namn: 'Kaninbacken',   jord: 'sand',     rad: 'Torkar först av alla. Kaninerna har inget emot det.' },
  pil:   { namn: 'Pilaskiftet',   jord: 'mo',       rad: 'Längs pilevallen. Lä på ena sidan, landsväg på den andra.' },
  norr:  { namn: 'Prästajorden',  jord: 'lättlera', rad: 'Kyrkan ägde den förr. Den är fortfarande bäst i socknen.' },
  soder: { namn: 'Tvisten',       jord: 'mo',       rad: 'Din farfar och Bengt-Åkes var osams om den 1962. Ingen minns varför, men båda har rätt.' },
  mosse: { namn: 'Kärralyckan',   jord: 'mull',     rad: 'Svart jord som håller vatten längst. Håller stövlar också.' },
  sand:  { namn: 'Mölleskiftet',  jord: 'sand',     rad: 'Granne med väderkvarnen. Den byggdes där av en anledning.' },
};

export const BREV = {
  text: [
    'Kära glytt,',
    'Gården är din nu. Jag flyttar in till byn, där vattnet kommer ur en kran.',
    'Det viktigaste står i skrivboken i köket. Sand dricker ofta, lera dricker mycket. Vattna på natten. Dammen räcker nästan alltid.',
    'Det är ordet nästan du ska passa dig för.',
    'Kaffet står i skåpet. Jag kommer till skördefesten.',
  ],
  signatur: 'Farmor Gärda',
  knapp: 'Gå ut på gården',
};

// start and slut frame the year. Each week: a title and the lines said, in order.
// `nar` on a line: 'plan' (while planning, default), 'spel' (as the week plays), 'efter' (when it is over).
export const AR = {
  1: {
    namn: 'Gissningen',
    start: 'Dammen är full och himlen är blå. Det ser lätt ut. Det gör det alltid i maj.',
    veckor: [
      {
        titel: 'Två skiften och en maskin',
        prat: [
          { vem: 'garda', text: 'Skriv upp nätterna först. Vädret får ändra på dem sedan.' },
          { vem: 'garda', text: 'Tjugo millimeter på ett skifte är en giva. Så räknade vi, och så räknar dammen.' },
          { vem: 'garda', text: 'En natt utan pump är ingen slösad natt. Då fyller ån på.' },
          { vem: 'bengtake', nar: 'spel', text: 'Blåser det? Det är bara luften som har bråttom.' },
          { vem: 'berattare', nar: 'spel', text: 'En epa-traktor åker förbi med rutan nere.' },
          { vem: 'epa', nar: 'spel', text: 'Det där stod inte i prognosen.' },
        ],
      },
      {
        titel: 'Potatis och midsommar',
        prat: [
          { vem: 'garda', text: 'Nu har du tre skiften och en maskin. Där har du hela lantbruket.' },
          { vem: 'garda', text: 'Potatis är inte svår. Den vill bara ha det jämnt. Det vill jag också.' },
        ],
      },
      {
        titel: 'Tre koppar kaffe',
        prat: [
          { vem: 'garda', text: 'Ska maskinen flyttas mitt i natten går det åt en kopp. Du har tre i veckan. Jag har räknat.' },
          { vem: 'berattare', text: 'Mätstickan i dammen säger sju till tretton givor. Den har aldrig varit bra på att bestämma sig.' },
          { vem: 'berattare', nar: 'efter', text: 'Det var åtta. Ute i vattnet sticker det upp ett cykelstyre.' },
          { vem: 'bengtake', nar: 'efter', text: 'Den cykeln har jag aldrig sett.' },
        ],
      },
      {
        titel: 'Allt räcker inte',
        prat: [
          { vem: 'berattare', text: 'Fyra skiften vill ha vatten. Dammen räcker inte till alla, och det är du som får säga det till dem.' },
          { vem: 'garda', text: 'Ge det till dem som är känsligast just nu. De andra får vara sura.' },
          { vem: 'garda', nar: 'efter', text: 'Jag visste aldrig heller hur mycket det fanns. Jag gick ner, tittade på kanten och såg säker ut.' },
          { vem: 'berattare', nar: 'efter', text: 'Det knackar. På trappan står fyra studenter från Lund. De har byggt en boj och saknar en damm.' },
          { vem: 'studenter', nar: 'efter', text: 'Den flyter. Det är vi ganska säkra på.' },
        ],
      },
    ],
    slut: 'Hur mycket vatten blev det kvar? Du gick ner och tittade på kanten. En del, blev svaret.',
  },
  2: {
    namn: 'Fyra i en eka',
    start: 'Studenterna ror ut på dammen för att mäta hur djup den är. En av dem ror. De andra tre talar om hur.',
    veckor: [
      {
        titel: 'En siffra',
        prat: [
          { vem: 'studenter', text: 'Vi har testat den i en kanna kaffe. Det här är första gången den får bada på riktigt.' },
          { vem: 'berattare', text: 'I fjol stod det sju till tretton givor. I år står det {givor}. Det är inte mer vatten, men det är lättare att räkna på.' },
        ],
      },
      {
        titel: 'Natten ingen vattnade',
        prat: [
          { vem: 'berattare', nar: 'efter', text: 'Pumpen stod still i natt. Dammen sjönk ändå.' },
          { vem: 'studenter', nar: 'efter', text: 'Antingen har vi räknat fel eller så har du ett hål. Vi hoppas på hålet.' },
        ],
      },
      {
        titel: 'Knäet mot bojen',
        prat: [
          { vem: 'bengtake', text: 'Så du går efter en burk som flyter. Jag har ett knä.' },
          { vem: 'yvonne', text: 'Jag ska inte störa. Men är det sant att dammen har fått en egen telefon?' },
        ],
      },
      {
        titel: 'Farmor tittar på siffran',
        prat: [
          { vem: 'garda', text: 'Så det var så mycket den rymde. Fyrtio år gick jag och tittade på kanten.' },
          { vem: 'bengtake', nar: 'efter', text: 'Vad visar den där burken i dag? Jag frågar åt en kusin.' },
        ],
      },
    ],
    slut: 'I år visste du vad som fanns i dammen. Det blev inte mer vatten av det. Men det hamnade på bättre ställen.',
  },
  3: {
    namn: 'Stoppet',
    start: 'Det regnade knappt i april. Ån går att kliva över utan att blöta strumporna. Någon på Länsstyrelsen har börjat ringa runt.',
    veckor: [
      {
        titel: 'Ett samtal i förväg',
        prat: [
          { vem: 'monika', text: 'Hej, det är Monika på Länsstyrelsen. Det är inget än. Jag ville bara säga det innan det är något.' },
          { vem: 'garda', text: 'Fyll dammen medan du får. Vila maskinen, inte ån.' },
        ],
      },
      {
        titel: 'Stopp från midnatt',
        prat: [
          { vem: 'monika', text: 'Nu är det något. Flödet är för lågt. Den som bara har en anmälan får sluta pumpa ur ån.' },
          { vem: 'berattare', text: 'Vilonätter fyller inte dammen längre. Det som finns är det som finns.' },
          { vem: 'bengtake', nar: 'spel', text: 'Skulle man anmäla det? Jag trodde det också gick på känsla.' },
        ],
      },
      {
        titel: 'Den långa juli',
        prat: [
          { vem: 'garda', text: 'Det hjälper inte att titta på ån. Titta på planen.' },
          { vem: 'studenter', text: 'Bojen kan inte göra mer vatten. Vi har kollat.' },
        ],
      },
      {
        titel: 'Det som är kvar',
        prat: [
          { vem: 'monika', text: 'Du behöver inte svara. Jag ville bara höra hur det går med potatisen.' },
          { vem: 'yvonne', nar: 'efter', text: 'Jag har kört förbi alla gårdar i dag. Din är inte gulast.' },
        ],
      },
    ],
    slut: 'Allt fick inte vatten i år. Du valde vad som fick det. Det är en annan sak än att det bara tar slut.',
  },
  4: {
    namn: 'Den gröna sommaren',
    start: 'Värmen kom tidigt och blåsten uteblev. Dammen är full till kanten. Den har börjat bli lite grön.',
    veckor: [
      {
        titel: 'Varmt i ytan',
        prat: [
          { vem: 'garda', text: 'Full damm i maj. Då brukar det vara något annat.' },
          { vem: 'studenter', text: 'Varmt i ytan och lite syre vid botten. Det kan bli alger. Det kan också bli ingenting.' },
        ],
      },
      {
        titel: 'Det blev inte ingenting',
        prat: [
          { vem: 'berattare', text: 'Dammen är grön som en soffa från 1974. Vattnet finns. Frågan är vad man vågar ha det till.' },
          { vem: 'garda', text: 'Håll det borta från salladen. Den äts rå. Kornet är inte lika kinkigt.' },
        ],
      },
      {
        titel: 'Pumpen hostar',
        prat: [
          { vem: 'berattare', text: 'Alger i filtret. Pumpen låter som Bengt-Åke när han reser sig.' },
          { vem: 'bengtake', text: 'Jag hörde det. Pumpen, alltså.' },
        ],
      },
      {
        titel: 'Salladen som blev kvar',
        prat: [
          { vem: 'valdemar', text: 'Säg att salladen är fin. Säg det långsamt, jag har gäster.' },
          { vem: 'garda', nar: 'efter', text: 'Näringen rinner in från åkern när det ösregnar. Låt gräset växa vid kanten till nästa år.' },
        ],
      },
    ],
    slut: 'Det räcker inte att ha vatten. Det måste må bra också. Det står numera i skrivboken, med din handstil.',
  },
  5: {
    namn: 'Den stora torkan',
    start: 'Prognosen säger torrt. Farmor säger torrt. Bengt-Åke säger också torrt, och han brukar aldrig hålla med om något.',
    veckor: [
      {
        titel: 'Den svåra listan',
        prat: [
          { vem: 'garda', text: 'Skriv upp vad du tänker strunta i. Det är den svåra listan.' },
          { vem: 'bengtake', text: 'Knäet säger ingenting. Det har det aldrig gjort förut.' },
        ],
      },
      {
        titel: 'Gult på båda sidor',
        prat: [
          { vem: 'monika', text: 'Du vet varför jag ringer. Hur mår farmor?' },
          { vem: 'yvonne', text: 'Jag kör med vattendunk nu. Den är till mig, men fråga om du behöver.' },
        ],
      },
      {
        titel: 'Mössan i handen',
        prat: [
          { vem: 'berattare', text: 'Mitt i dammen har en sten kommit upp. Det står årtal på den.' },
          { vem: 'berattare', nar: 'spel', text: 'Bengt-Åkes maskin har stått still i tre nätter. Han kommer gående över Tvisten.' },
        ],
      },
      {
        titel: 'Före skördefesten',
        prat: [
          { vem: 'garda', text: 'Borden är utställda. Nu är det bara maten.' },
          { vem: 'studenter', text: 'Vi tar med något. Vi vet inte vad än. Det blir nog en paj.' },
        ],
      },
    ],
    slut: 'Sista lasset är inne. Nu får det regna. Det vet himlen om, så den väntar tills det är dukat.',
  },
};

export const TIDNING = {
  namn: 'Byahornet',
  motto: 'Nyheter från byn och en liten bit bortom',
  rubriker: [
    // weather
    { id: 'torrt',      nar: 'torr prognos',              rubrik: 'Inget regn i sikte', rad: 'Meteorologen beklagar, för tredje veckan i rad.' },
    { id: 'regn',       nar: 'lite regn förra veckan',    rubrik: 'Det kom regn', rad: 'Fyra millimeter. Samtliga blev räknade.' },
    { id: 'skyfall',    nar: 'skyfall förra veckan',      rubrik: 'Fyrtio millimeter på en timme', rad: 'Jorden hann ta emot hälften. Diket tog resten.' },
    { id: 'blast',      nar: 'blåsig prognos',            rubrik: 'Blåsigt hela veckan', rad: 'Den som vattnar på dagen vattnar grannen.' },
    { id: 'frost',      nar: 'frost i maj',               rubrik: 'Frost i natt, sommar i morgon', rad: 'Maj har inte bestämt sig. Det har den aldrig gjort.' },
    // pond and stream
    { id: 'dammFull',   nar: 'dammen över 85 %',          rubrik: 'Dammen full på Törstarp', rad: '"Den brukar räcka", säger alla som inte har räknat.' },
    { id: 'dammHalv',   nar: 'dammen kring 50 % i juli',  rubrik: 'Halva dammen kvar, halva sommaren också', rad: 'Redaktionen vet inte om det är en bra eller dålig nyhet.' },
    { id: 'dammLag',    nar: 'cykeln syns',               rubrik: 'Cykel hittad i dammen', rad: 'Saknad sedan 1987. Ägaren har hunnit köpa en ny.' },
    { id: 'lacka',      nar: 'läckan inte lagad',         rubrik: 'Blött i diket trots torkan', rad: 'Någonstans finns en damm som vet mer.' },
    { id: 'alger',      nar: 'algblomning',               rubrik: 'Dammen har bytt färg', rad: 'Ingen ska bada där. Det gäller även hunden.' },
    { id: 'boj',        nar: 'år 2, vecka 1',             rubrik: 'Något flyter i dammen på Törstarp', rad: 'Det är en mätboj, inte en ny sorts and. Änderna är inte övertygade.' },
    { id: 'stopp',      nar: 'uttagsstopp',               rubrik: 'Stopp för uttag ur ån', rad: 'Den som saknar tillstånd får vänta på regn. Den som har tillstånd får läsa villkoren.' },
    { id: 'stoppHavt',  nar: 'stoppet hävt',              rubrik: 'Ån får pumpas igen', rad: 'Länsstyrelsen tackar för tålamodet. Det gör öringen också.' },
    { id: 'sten',       nar: 'stenen syns',               rubrik: 'Gammal sten kikar fram', rad: 'Den har årtal på sig. Hembygdsföreningen är glad. Den är ensam om det.' },
    // the neighbour
    { id: 'epa',        nar: 'år 1, efter vecka 1',       rubrik: 'Epa-traktor tvättad mot sin vilja', rad: 'Rutan var nere. Bengt-Åke säger att asfalten såg torr ut.' },
    { id: 'baLeder',    nar: 'Bengt-Åke leder',           rubrik: 'Bengt-Åke har bäst skörd i byn', rad: 'Han säger att det sitter i knäet. Tidningen har bett att få se knäet.' },
    { id: 'duLeder',    nar: 'du går om Bengt-Åke',       rubrik: 'Törstarp går om Bengt-Åke', rad: 'Han gratulerade. Det tog honom två dagar.' },
    { id: 'baNatt',     nar: 'Bengt-Åke lär sig, år 3+',  rubrik: 'Bengt-Åke vattnade på natten', rad: 'Han vill inte att det skrivs om det.' },
    { id: 'alg',        nar: 'efter älgen',               rubrik: 'Älg sedd på slätten', rad: 'Den frågade inte om vägen. Det borde den ha gjort.' },
    // harvest
    { id: 'jamn',       nar: 'potatis utan stress',       rubrik: 'Potatisen på Törstarp blev jämn', rad: 'Jämn fukt ger jämna knölar. Vår fotograf hade hoppats på något roligare.' },
    { id: 'knolar',     nar: 'potatis torr och sedan blöt', rubrik: 'Potatis liknar känd person', rad: 'Först torrt, sedan blött, då växer det knölar på knölarna. Läsaren får avgöra vem.' },
    { id: 'kort',       nar: 'dålig skörd',               rubrik: 'Kort korn i år', rad: 'Axen blev små. Svaren blev också korta när vi ringde.' },
    { id: 'betor',      nar: 'betor på vinterskärmen',    rubrik: 'Betorna rullar mot bruket', rad: 'Vägen är lerig och kön är lång. Alltså är det höst.' },
    { id: 'fest',       nar: 'år 5, vecka 4',             rubrik: 'Skördefest på lördag', rad: 'Ta med stol. Ta med paraply också, det kan locka fram något.' },
  ],
};

// Every event has two options. `utfall` is a string, or an object keyed by how the dice fell.
export const HANDELSER = [
  {
    id: 'lacka', nar: 'år 2, vecka 2. Sedan slumpvis, bara med boj',
    titel: 'Dammen sjunker av sig själv',
    text: 'Pumpen stod still i natt. Ändå är dammen lägre än i går. Antingen är någon väldigt törstig, eller så läcker det.',
    val: [
      { knapp: 'Leta längs vallen', utfall: 'En sork har grävt sin egen avtappning. Du lagar. Sorken flyttar, missnöjd.', effekt: 'läckan stoppas, en natt utan flytt' },
      { knapp: 'Vänta till helgen', utfall: 'Det var inte avdunstning. Två givor har gått ut i diket, där gräset aldrig har mått bättre.', effekt: '-2 givor, läckan stoppas' },
    ],
  },
  {
    id: 'alg', nar: 'korn på ett skifte, juni eller juli',
    titel: 'Älg i kornet',
    text: 'En älg står mitt på {falt}. Det är ovanligt här på slätten, och älgen verkar också förvånad.',
    val: [
      { knapp: 'Klappa i händerna', utfall: 'Den går. I sin egen takt, rakt igenom det som var finast.', effekt: '-6 % på skiftet' },
      { knapp: 'Låt den stå', utfall: 'Den åt en fyrkant, sov en stund och gick mot Småland. Byahornet fick sin bild.', effekt: '-10 % på skiftet, +1 trivsel' },
    ],
  },
  {
    id: 'midsommar', nar: 'juni varje år',
    titel: 'Midsommarafton',
    text: 'Klockan är tre och alla är på ängen. Maskinen är inte flyttad, och farmor har sett åt vilket håll du tittar.',
    val: [
      { knapp: 'Flytta maskinen', utfall: 'Skiftet får sitt vatten. Du kommer lagom till disken.', effekt: 'kvällens giva ligger kvar' },
      { knapp: 'Dansa', utfall: 'Vattnet får vänta till i morgon. Du dansar små grodorna bredvid någon från Länsstyrelsen.', effekt: 'kvällens giva stryks, +1 kaffe' },
    ],
  },
  {
    id: 'husvagnar', nar: 'juli, när maskinen ska över landsvägen',
    titel: 'Elva husvagnar',
    text: 'Du kör maskinen längs landsvägen. Bakom dig ligger elva husvagnar. Den första har börjat blinka med helljuset.',
    val: [
      { knapp: 'Släpp förbi dem', utfall: 'De vinkar, en i taget. Den sista köper morötter på hemvägen.', effekt: 'nattens giva blir 10 mm mindre, liten inkomst' },
      { knapp: 'Kör på', utfall: 'Du hinner före natten. På ett forum för husvagnsägare är du nu känd.', effekt: 'inget händer med planen' },
    ],
  },
  {
    id: 'skyfall', nar: 'prognos 60 % skyfall, visas vid planeringen',
    titel: 'Sextio procent',
    text: 'Prognosen säger sextio procents chans till skyfall. Bengt-Åkes knä säger hundra.',
    val: [
      { knapp: 'Stryk nattens giva', utfall: { regn: 'Trettio millimeter, gratis. Du sover till sex.', torrt: 'Det gick norr om er. Kornet tittar på dig.' }, effekt: 'giva sparad, risk för torka' },
      { knapp: 'Låt planen stå', utfall: { regn: 'Först du, sedan himlen. Det mesta rinner av.', torrt: 'Molnet drog till Blekinge. Bra att du inte väntade.' }, effekt: 'giva används, bortkastad om det regnar' },
    ],
  },
  {
    id: 'varmebolja', nar: 'juli, tre heta dygn i rad',
    titel: 'Värmebölja',
    text: 'Över trettio grader till på söndag. Allt är törstigt samtidigt, och du har en maskin.',
    val: [
      { knapp: 'Ge till det känsligaste', utfall: 'Det som hade mest att förlora klarar sig. Resten blir kort, men det har varit kort förr.', effekt: 'känslig gröda skyddas, övriga tappar lite' },
      { knapp: 'Lite till alla', utfall: 'Det var rättvist. Det mesta blötte bara ytan och var borta till lunch.', effekt: 'alla får 5 mm som avdunstar' },
    ],
  },
  {
    id: 'granneVatten', nar: 'år 5, vecka 3',
    titel: 'Bengt-Åke i hallen',
    text: 'Bengt-Åke står i hallen med mössan i handen. Hans damm är slut. Det säger han inte. Han frågar hur din mår.',
    val: [
      { knapp: 'Dela med dig', utfall: 'Han nickar. Dagen efter står en säck potatis på trappan, och din traktor är tankad.', effekt: '-2 givor, han flyttar maskinen en natt utan kaffe, extrarad i slutet' },
      { knapp: 'Det räcker inte till båda', utfall: 'Han säger att han förstår. Det gör han. Det är det värsta.', effekt: 'inga givor förlorade, hans skifte gulnar' },
    ],
  },
  {
    id: 'slangbrott', nar: 'slumpvis natt med giva',
    titel: 'Slangbrott',
    text: 'Klockan är 01.40. Slangen har spruckit vid kopplingen och vattnar nu samma kvadratmeter, mycket noga.',
    val: [
      { knapp: 'Upp och laga', utfall: 'Lagad med två slangklämmor och ett ord som farmor inte får höra.', effekt: '-1 kaffe, givan ligger kvar' },
      { knapp: 'Stäng pumpen, sov vidare', utfall: 'Vattnet är räddat. Skiftet får vänta en natt.', effekt: 'nattens giva stryks, vattnet är kvar' },
    ],
  },
  {
    id: 'vattenprov', nar: 'år 4, sallad och varm damm',
    titel: 'Det luktar jord',
    text: 'Dammen har fått en doft. Salladen är törstig, och sallad äts rå.',
    val: [
      { knapp: 'Skicka ett prov', utfall: { rent: 'Provet var rent den här gången. Nu vet du det, och det gör butiken också.', daligt: 'Provet hittade sådant man inte vill ha på sallad. Bra att du väntade.' }, effekt: 'sallad utan vatten i tre nätter, sedan besked' },
      { knapp: 'Vattna ändå', utfall: 'Butiken tog ett eget prov. De använder ordet retur tre gånger.', effekt: 'salladen säljs till halva priset' },
    ],
  },
  {
    id: 'skolklass', nar: 'maj eller första veckan i juni',
    titel: 'Klass 3B på besök',
    text: 'Tjugotvå barn vill se hur man vattnar. Läraren ser ut att behöva sitta ner.',
    val: [
      { knapp: 'Visa kanonen', utfall: 'Alla blev blöta. Nu vet tjugotvå barn varför man inte vattnar mitt på dagen.', effekt: '-1 giva, +trivsel' },
      { knapp: 'Visa dammen', utfall: 'De räknade till elva grodor. Ingen har kontrollräknat.', effekt: '+lite trivsel' },
    ],
  },
  {
    id: 'krogaren', nar: 'sallad en vecka före skörd',
    titel: 'Krögaren har bråttom',
    text: 'Valdemar har ett stort sällskap på lördag och vill ha salladen nu, en vecka för tidigt. Han betalar bra och svettas i luren.',
    val: [
      { knapp: 'Skörda nu', utfall: 'Huvudena är små. Han skriver "späda" på menyn och tar dubbelt betalt.', effekt: '70 % av skörden till fullt pris, skiftet blir ledigt' },
      { knapp: 'Låt den växa klart', utfall: 'Sällskapet fick gurka. Veckan efter hämtade han salladen själv, och då var den fin.', effekt: 'full skörd om den får vatten' },
    ],
  },
  {
    id: 'majfrost', nar: 'maj, klar och stilla natt',
    titel: 'Två plusgrader',
    text: 'Himlen är klar, det är vindstilla och termometern sjunker. Till natten fryser det på {falt}.',
    val: [
      { knapp: 'Vattna hela natten', utfall: 'Isen lägger sig runt bladen och håller dem kring noll. Det ser galet ut och fungerar.', effekt: '-1 giva, -1 kaffe, ingen skada' },
      { knapp: 'Lägg ut fiberduk', utfall: 'Duken räckte nästan. Hörnet mot vägen frös, och det är det alla ser.', effekt: '-8 % på skiftet' },
    ],
  },

  // Spares, beyond the twelve in the plan.
  {
    id: 'stopp', extra: true, nar: 'år 3, vecka 2',
    titel: 'Monika ringer',
    text: 'Flödet i ån är för lågt. Den som bara har en anmälan ska sluta pumpa från midnatt. Hon låter ledsen, på riktigt.',
    val: [
      { knapp: 'Pumpa till midnatt', utfall: 'Klockan 23.59 stänger du av. Dammen fick en giva till. Under bron blev det trångt.', effekt: '+1 giva' },
      { knapp: 'Stäng av nu', utfall: 'Under bron står tre öringar i den sista djupa hålan. De säger inget, men ändå.', effekt: '+trivsel' },
    ],
  },
  {
    id: 'filter', extra: true, nar: 'år 4, algblomning',
    titel: 'Filtret är fullt',
    text: 'Pumpen går, men det kommer inte mycket. I filtret sitter hela dammens grönska.',
    val: [
      { knapp: 'Rensa, med handskar', utfall: 'Grönt upp till armbågarna, men pumpen spinner. Sådant vatten ska man inte ha på huden.', effekt: 'nattens första giva stryks, full pump sedan' },
      { knapp: 'Kör på halv kraft', utfall: 'Givan tar dubbelt så lång tid. Natten är inte dubbelt så lång.', effekt: 'högst 10 mm per natt tills det rensas' },
    ],
  },
  {
    id: 'egenkontroll', extra: true, nar: 'augusti, år 3 eller senare',
    titel: 'Lagom är ingen siffra',
    text: 'Länsstyrelsen vill se hur mycket du har pumpat i sommar, månad för månad. Du har en skrivbok i traktorn och gott samvete.',
    val: [
      { knapp: 'Räkna ihop det', utfall: 'Pumpens timmar gånger kapaciteten. Monika svarar "tack, tydligt". Finare beröm ger hon inte.', effekt: '-1 kaffe' },
      { knapp: 'Skriv "lagom"', utfall: 'Monika ringer. Hon undrar hur många kubikmeter det går på ett lagom.', effekt: '-1 kaffe och en gång till nästa vecka' },
    ],
  },
  {
    id: 'bild', extra: true, nar: 'när du går om Bengt-Åke',
    titel: 'Byahornet vill ha en bild',
    text: 'De vill ha dig framför kanonen när den går. Klockan tolv, för ljusets skull.',
    val: [
      { knapp: 'Kör mitt på dagen', utfall: 'Bilden blev fin. En del av givan syns på den, på väg bort.', effekt: '-1 giva, halva nyttan' },
      { knapp: 'Kom halv fem på morgonen', utfall: 'Fotografen kom i pyjamasjacka. Dimman gjorde resten. Bilden hänger nu på biblioteket.', effekt: '+trivsel' },
    ],
  },
  {
    id: 'and', extra: true, nar: 'år 2 eller senare, med boj',
    titel: 'Konstiga siffror',
    text: 'Bojen säger att dammen steg två decimeter i natt. Det har inte regnat.',
    val: [
      { knapp: 'Ring studenterna', utfall: 'En and har flyttat in på bojen. De skriver upp det under "erfarenheter".', effekt: 'rätt siffra direkt' },
      { knapp: 'Läs av mätstickan', utfall: 'Mätstickan visar samma som i går. På bojen sitter en and. I dag litar du mest på stickan.', effekt: 'spann i stället för siffra den veckan' },
    ],
  },
];

// Pick 1 of 3 at the start of the season and again in week 3. Amounts belong in the interface.
// groda: korn | morot | potatis | sallad | beta
export const BESTALLNINGAR = [
  {
    id: 'skolkoket', avsandare: 'Anita i skolköket', groda: 'potatis',
    begaran: 'I augusti kommer hundratolv barn tillbaka och vill ha mos. Tre av dem vill inte, men de får också.',
    tack: 'Moset tog slut. Det har bara hänt en gång förut, och då var det pannkaka.',
    besviken: 'Det blev makaroner. Barnen klagade inte, men det gjorde jag.',
  },
  {
    id: 'korvkiosken', avsandare: 'Rolle i korvkiosken', groda: 'potatis',
    begaran: 'Husvagnarna är på väg och alla vill ha mos. Även de som bara skulle fråga om vägen.',
    tack: 'Moset räckte till sista husvagnen. Den var norsk och tog två.',
    besviken: 'Det blev korv i bröd hela sommaren. Folk var artiga.',
  },
  {
    id: 'aldreboendet', avsandare: 'Köket på Aftonro', groda: 'potatis',
    begaran: 'Vi vill ha potatis till sommarfesten. Här bor fyrtio personer som vet exakt hur den ska smaka.',
    tack: 'Det var tyst runt bordet i tjugo minuter. Högre betyg finns inte här.',
    besviken: 'Vi köpte i butiken. Greta säger att hon har ätit sämre, men att det var 1943.',
  },
  {
    id: 'krogaren', avsandare: 'Krögaren Valdemar', groda: 'sallad',
    begaran: 'Jag behöver sallad som knakar när man biter i den. Inte när man bär den.',
    tack: 'Gästerna åt upp garneringen. Det har jag aldrig sett förut.',
    besviken: 'Jag la en gurkskiva där salladen skulle vara. Ingen sa något. Alla såg.',
  },
  {
    id: 'brollopet', avsandare: 'Siri och Malte, som ska gifta sig', groda: 'sallad',
    begaran: 'Vi har bjudit åttio personer på bröllop. Vi har ritat upp buffén, och den är väldigt brun.',
    tack: 'Buffén blev grön och talen blev långa. Det sista kan inte du rå för.',
    besviken: 'Buffén förblev brun. Vi är gifta ändå.',
  },
  {
    id: 'prasten', avsandare: 'Prästen Ingegerd', groda: 'morot',
    begaran: 'Kyrkkaffet behöver morotskaka. Jag har bett om den på annat håll också, men det är du som har jorden.',
    tack: 'Elva stannade efter gudstjänsten. Nio kom för kakan, men vi räknar alla.',
    besviken: 'Det blev kex. Vi tackade för dem också.',
  },
  {
    id: 'torget', avsandare: 'Gullan på torget', groda: 'morot',
    begaran: 'Morötter, helst raka. Krokiga går också, men då måste jag prata mer.',
    tack: 'Slutsålt klockan tio. Jag fick gå hem och prata med katten.',
    besviken: 'Jag stod med tomt bord i fyra timmar. Till slut köpte någon bordet.',
  },
  {
    id: 'ridskolan', avsandare: 'Tuva på ridskolan', groda: 'morot',
    begaran: 'Fjorton ponnyer har hört att du odlar morötter. Jag vet inte vem som berättade.',
    tack: 'Alla fick en var. Smulan fick två, men säg inget till Pärlan.',
    besviken: 'Det blev hö. De stirrade på mig hela kvällen.',
  },
  {
    id: 'bryggeriet', avsandare: 'Bryggeriet Krok och Tunna', groda: 'korn',
    begaran: 'Vi behöver korn till sommarölet. Det ska heta Torkan, oavsett hur det går.',
    tack: 'Ölet är klart. Din åker är på etiketten. Vi har gjort den lite grönare.',
    besviken: 'Det blev läsk i år. Den heter också Torkan.',
  },
  {
    id: 'bagaren', avsandare: 'Bagare Holger', groda: 'korn',
    begaran: 'Jag vill baka på korn från trakten. Det jäser dåligt men smakar som förr.',
    tack: 'Brödet blev platt och gott. Precis som landskapet.',
    besviken: 'Jag bakade på köpemjöl. Det jäste bra. Det var det enda.',
  },
  {
    id: 'sockerbruket', avsandare: 'Vågen på sockerbruket', groda: 'beta',
    begaran: 'Vi tar emot betor i höst. Jorden får du gärna behålla, men den brukar följa med.',
    tack: 'Tungt lass och hög sockerhalt. Vågen var nöjd, och det är den sällan.',
    besviken: 'Vi vägde lasset två gånger. Det blev inte tyngre.',
  },
  {
    id: 'korna', avsandare: 'Sixten med korna', groda: 'beta',
    begaran: 'Korna har ätit samma sak sedan i höstas. De har börjat titta efter efterrätt.',
    tack: 'De hörde vagnen på två kilometers håll. Jag har aldrig sett dem springa förut.',
    besviken: 'Jag sa till dem att det inte blev några betor. De tog det bättre än jag.',
  },
];

// Lines when something is tapped. Pick one at random. People speak, things are described.
export const PRATBUBBLOR = {
  garda: [
    'Jag saknar gården. Men inte klockan två på natten.',
    'Det ordnar sig. Det gjorde det inte 1976, men annars.',
    'Du ser trött ut. Det klär en bonde.',
  ],
  bengtake: [
    'Jag går på känsla. Den har jag haft sedan 1974.',
    'Lera håller längre än man tror. Det gör grannar också.',
    'Fin plan. Jag har också en. Den är i huvudet, så den blåser inte bort.',
  ],
  monika: ['Jag tycker om potatis. Men öringen har ingen annanstans att bo.'],
  yvonne: ['Ni har inga kor, det vet jag. Jag ville bara höra hur det går.'],
  studenter: ['Den ska blinka så. Tror vi.', 'Är det där fikat till någon särskild?'],
  hund: ['Vallar allt den hittar. I dag blev det en skottkärra.'],
  katt: ['Har ingen åsikt om vatten. Bara om skålen.'],
  hona: ['Värpte i morse. Har pratat om det sedan dess.'],
  traktor: ['Startar på tredje försöket. Den vill bli ombedd.'],
  kanon: ['Tick, tick, tick, klonk. Så låter en kubikmeter i minuten.'],
  epa: ['Går i trettio. Musiken går i hundratjugo.'],
  husvagn: ['De letar efter havet. Det ska ligga här någonstans.'],
  skylt: [GARD.skylt],
  matsticka: ['Siffrorna har bleknat. Det står tre, eller åtta.'],
  boj: ['Ligger still och räknar. Är den enda här som gör det.'],
  oring: ['Står i skuggan under bron. Väntar på samma regn som du.'],
  raps: ['Bengt-Åkes raps. Han säger att den blommar av sig själv, och för en gångs skull stämmer det.'],
  kvarn: ['Har stått still sedan 1931. Vet ändå mest om vinden av alla här.'],
  kyrka: ['Klockan går fyra minuter fel. Hela byn har rättat sig efter den.'],
  busskur: ['Skolbussen kommer i augusti. Det är inte kö än.'],
  silo: ['Ekar när den är tom. Ekar inte i oktober, om det går som det ska.'],
};

export const TIPS = [
  'En millimeter på en hektar är tio kubikmeter. Det låter lite tills man ska pumpa det.',
  'På natten blåser det oftast mindre och mindre vatten avdunstar. Dessutom ringer ingen.',
  'Blåser det mer än 3 meter i sekunden sprider kanonen ojämnt. Halva skiftet får en dusch, halva en hälsning.',
  'Sand håller lite vatten och vill ha små givor ofta. Lera håller mer och kan få större givor mer sällan.',
  'Potatis är känsligast när knölarna bildas och växer. Blir det torrt just när de bildas ökar risken för skorv.',
  'När bladen slokar mitt på dagen är du redan sen. Vattna innan ungefär hälften av det vatten växten kommer åt är slut.',
  'En för liten giva blöter bara ytan. En för stor rinner förbi rötterna och tar med sig näring.',
  'Dropp ger vattnet vid rötterna, och 85 till 95 procent når grödan. Slangarna lägger tyvärr inte ut sig själva.',
  'Alger vill ha värme, ljus, näring och stilla vatten. En damm i juli har ofta allt på en gång.',
  'En bevattningsdamm fylls när ån har vatten över, mest från höst till vår. I juli är det för sent att komma på det.',
  'Tillstånd för vattenuttag söks hos mark- och miljödomstolen och kan ta upp till två år. Mindre uttag kan räcka att anmäla till Länsstyrelsen.',
  'Den som tar vatten för bevattning ska hålla koll på hur mycket. Pumpens timmar gånger kapaciteten räcker långt. Det kallas egenkontroll.',
];

// Things that come out of the mud as the pond sinks. `niva` = suggested pond level when it shows.
export const FYND = {
  cykel: { niva: 0.45, namn: 'En cykel', rad: 'Bengt-Åke säger att han aldrig har sett den. Han säger det innan du har hunnit fråga.' },
  mjolkkanna: { niva: 0.3, namn: 'En mjölkkanna', rad: 'Från tiden när Törstarp hade kor. Locket sitter kvar, och alla är överens om att det ska göra det.' },
  sten: { niva: 0.15, namn: 'En sten med årtal', rad: '1868. 1959. 1976. 2018. Under är stenen slät. Någon har lämnat plats.' },
};

export const SLUT = {
  dalig: {
    titel: 'En liten fest',
    text: 'Potatisen räckte till ett fat, och alla tog lite för lite och sa att de var mätta. Farmor hade haft värre år. Hon räknade upp dem. Sedan kom regnet, fem veckor för sent, och ingen gick in. I vinter fylls dammen igen.',
  },
  okej: {
    titel: 'Långbordet blev fullt',
    text: 'Faten stod lite glest, men de räckte. Bengt-Åke tog om av potatisen och sa att den var hyfsad, och det säger han inte om sin egen. Farmor gick en sväng på Storevång och kände på jorden. Hon sa inget när hon kom tillbaka, men hon tog en bulle till. Regnet kom lagom till kaffet.',
  },
  lysande: {
    titel: 'Stolarna tog slut före maten',
    text: 'Folk satt på mjölkbackar och halmbalar, och Yvonne hade ställt mjölkbilen så att den tog vinden. Monika dansade med Bengt-Åke. I dammen fanns det vatten kvar. Farmor höll tal. Hela talet var: "Se där." Sedan kom regnet, och ingen gick in.',
  },
  // Added to any ending if the player shared water in year 5.
  delade: 'Bengt-Åke kom med fyra kassar potatis. "Du hade vatten när jag inte hade", sa han. Det var årets längsta mening.',
  // Above the links to the demo app and Var med.
  lankrad: 'Dammen i spelet är påhittad. Din är det kanske inte.',
};

export const OM = {
  titel: 'Om spelet',
  text: 'Spelet är gjort av Limna, fyra studenter på LTH i Lund. Bojen i spelet går inte att köpa. Den är under utveckling, och vi söker gårdar som vill testa den säsongen 2027. Siffrorna i spelet är förenklade, men riktningarna stämmer. Törstarp är påhittat. Har du en damm som finns på riktigt? Hör av dig.',
};

export const DAGENS = {
  titel: 'Dagens torka',
  intro: 'En damm, sju nätter, två minuter. Alla får samma torka i dag, och ingen får mer vatten än någon annan.',
  resultat: {
    dalig: 'Det mesta blev gult. I morgon kommer en ny torka, den är pålitlig på det viset.',
    bra: 'Det mesta klarade sig. Ett skifte vill inte prata om det.',
    lysande: 'Allt klarade sig och det finns vatten kvar. Bengt-Åke vill se din plan. Han frågar åt en kusin.',
  },
  tecken: { full: '●', tom: '○' },
  dela: 'Dagens torka, {datum}\n{droppar} {procent} % av skörden räddad\n{kvar} givor kvar i dammen\nlimna.se/spel',
  delaKnapp: 'Dela resultatet',
  kopierat: 'Kopierat. Skicka det till någon som tror att det är lätt.',
};
