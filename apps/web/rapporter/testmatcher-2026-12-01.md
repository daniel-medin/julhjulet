# Test av tio matcher – 2026-12-01

## Upplägg

Tio matcher med **100 vanliga spelsnurr per match**, nio anonymiserade testspelare och **36 paket i mitten**. Varje match har ett eget slumpfrö, 20261201–20261210. Beslutsval är också reproducerbara. Spionuppdragen bedöms växelvis JA/NEJ av testspelaren.

Testet kördes i **riktig lokal, headless Chromium**, genom sidans DOM, knappar och spelhanterare. Hjulet använder samma fysik i läget för minskad rörelse, så animationerna väntas inte ut i realtid. Spionernas lästid snabbas också förbi. Det är inte tio manuellt spelade familjematcher.

## Resultat: paket per person

Antalen inkluderar eventuella tröstpriser. Fetstil visar matchens vinnare.

| Match | Spelare 1 | Spelare 2 | Spelare 3 | Spelare 4 | Spelare 5 | Spelare 6 | Spelare 7 | Spelare 8 | Spelare 9 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | **10** | 4 | 0 | 2 | 1 | 3 | 5 | 4 | 7 |
| 2 | 7 | 1 | 4 | 6 | **8** | 0 | 4 | 3 | 3 |
| 3 | 1 | 2 | 4 | 2 | 2 | 2 | 2 | 8 | **13** |
| 4 | 1 | **7** | 5 | 6 | 3 | 2 | 1 | 6 | 5 |
| 5 | 6 | 3 | 3 | 2 | 2 | 2 | 4 | 6 | **8** |
| 6 | 4 | 7 | 4 | 2 | 1 | 0 | 7 | 3 | **8** |
| 7 | 0 | 8 | 0 | 3 | 4 | **11** | 1 | 3 | 6 |
| 8 | 4 | 3 | 4 | 3 | 6 | 3 | **9** | 2 | 2 |
| 9 | 7 | 2 | 2 | 2 | **8** | 2 | 5 | 2 | 6 |
| 10 | **10** | 6 | 8 | 4 | 0 | 1 | 4 | 3 | 0 |

Varje rad summerar till **36**. I samtliga tio matcher var mitten **0**, alla spionuppdrag färdigbedömda och sista öppningssteget bekräftat av testspelaren.

## Uppdrag och avslut

| Match | Vanliga snurr | Belöningssnurr | Öppningsuppdrag under spelet | Bedömda spionuppdrag | Paket utdelade som tröstpris | Mitten vid avslut | Slutöppning bekräftad |
|---|---:|---:|---:|---:|---:|---:|---|
| 1 | 100 | 3 | 45 | 6 | 0 | 0 | Ja |
| 2 | 100 | 5 | 44 | 9 | 0 | 0 | Ja |
| 3 | 100 | 7 | 36 | 13 | 1 | 0 | Ja |
| 4 | 100 | 3 | 45 | 5 | 1 | 0 | Ja |
| 5 | 100 | 4 | 41 | 7 | 2 | 0 | Ja |
| 6 | 100 | 3 | 42 | 6 | 0 | 0 | Ja |
| 7 | 100 | 4 | 29 | 8 | 0 | 0 | Ja |
| 8 | 100 | 4 | 37 | 7 | 1 | 0 | Ja |
| 9 | 100 | 5 | 36 | 9 | 0 | 0 | Ja |
| 10 | 100 | 4 | 34 | 8 | 0 | 0 | Ja |
| **Totalt** | **1000** | **42** | **389** | **78** | **5** | **0** | **10 av 10** |

”Öppningsuppdrag” är antal bekräftade uppdrag med en öppningsinstruktion, inte antal unika fysiska paket som öppnats. Ett uppdrag kan beröra flera paket och paket kan redan vara öppnade. Slutöppningen är ett separat steg.

## Hittad lucka och rättning

Det tidigare avslutet delade ut alla kvarvarande paket men krävde inte en sista gemensam öppning. Vanliga öppningsuppdrag garanterar inte att varje enskilt paket är öppnat, särskilt inte paket som delas ut som tröstpris sist.

Avslutsflödet har därför ändrats till:

1. Slutför sista uppdraget.
2. Bedöm kvarvarande spionuppdrag och genomför belöningar.
3. Lotta ut eventuella kvarvarande paket som tröstpriser.
4. Visa **Öppna alla paket!**, med tröstpriser och slutliga paketantal per spelare.
5. Vänta på **Alla paket är öppnade – visa resultatet** innan slutsidan visas.

Bekräftelsen sparas. Refresh före bekräftelse visar öppningssteget igen utan att dela ut tröstpriser en gång till. Efter bekräftelse återkommer resultatet. Fortsatt spel genom höjd snurrgräns kräver en ny slutbekräftelse vid nästa avslut.

## Vad som faktiskt kontrollerats

Det gjordes 4113 tillståndskontroller under matcherna. Vid varje kontroll validerades spelstaten, paketens totalsumma och snurrräknaren. Vid avslut kontrollerades 100 vanliga snurr, tom mitt, färdiga spionuppdrag och sparad öppningsbekräftelse. Ingen match fastnade, tappade paket eller delade ut fler än startantalet.

Appen känner fortfarande bara till **antal paket**, enligt den tidigare beslutade modellen. Den kan inte se eller bevisa att papperet faktiskt har tagits bort från varje paket. Testet trycker på slutbekräftelsen som om spelarna utfört instruktionen. Den fysiska öppningen måste sällskapet bekräfta ärligt. Testet verifierar avslutsflödet, inte fysisk uppackning.

Tio matcher räcker för dessa funktionskontroller, men är inte bevis för en viss långsiktig kategorifördelning eller att alla möjliga spelstater är felfria. Fysiska mobiler och Samsung-tv ingick inte.

## Kör om testet

Kör `node tests/browser-matches.cjs` från `apps/web/` med Node.js 22+ och installerad Chrome/Edge. `CHROME_PATH` kan ange en annan Chromium-installation. Körningen använder egen tillfällig profil och egen lokal server; den rör inte riktiga spelrum.

Rådata och slumpfrön finns i [testmatcher-2026-12-01.json](testmatcher-2026-12-01.json).
