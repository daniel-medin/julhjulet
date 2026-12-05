# Julhjulets spellogik

Det här dokumentet beskriver den implementerade logiken och varför ett visst uppdrag, turbyte eller resultat uppstår. Kontrollerat mot koden 2026-12-01, utifrån version `94a85db`. Ändras reglerna ska även dokumentet uppdateras.

## 1. Ett snurr innehåller två olika beslut

1. **Hjulets fysik avgör kategorin.** Spelet väljer ingen vinnande kategori i förväg.
2. **När hjulet har stannat väljs ett spelbart uppdrag inom kategorin.** Här finns medveten viktning utifrån paket, återstående snurr och vilka spelare som kan beröras.

Att utdelningsuppdrag får högre sannolikhet innebär alltså att uppdraget efter ett gult eller grönt stopp påverkas. Det ändrar inte hjulets fart eller stopposition.

## 2. Hjulet och kategorierna

Det vanliga hjulet har tolv lika stora fält:

| Kategori | Ikon | Antal fält | Andel av hjulets yta |
|---|---|---:|---:|
| Gult: neutralt | 👍 | 4 | 33,33 % |
| Grönt: bra | 🎁 | 4 | 33,33 % |
| Rött: dåligt | ☠ | 3 | 25 % |
| Svart: hemligt uppdrag | Vit spion | 1 | 8,33 % |

**Ytandelarna är inte en garanti för exakt dessa utfallsfrekvenser.** Slutvinkeln kommer från en fysiksimulering, inte från ett separat, jämnt kategorilotteri. Det finns ingen utjämning som ser till att alla fått lika många gröna, röda eller svarta stopp efter ett visst antal snurr.

Vid ett nytt snurr slumpas startfarten till `360 + Math.random() × 240` grader per sekund, alltså från 360 till strax under 600. Hjulet utgår från sin befintliga vinkel. Fysiken beräknas i steg om 1/240 sekund med friktion, dämpning och kontakt mellan spikarna och flärpen. Den sista kontakten kan få hjulet att gunga tillbaka. Kategorin läses av från vilovinkeln när hjulet stannat; snurrtid och antal varv bestäms inte i förväg.

Vid minskad rörelse beräknas samma fysik utan den vanliga animationen. Fysiken använder en fast referensgeometri motsvarande det tidigare 500-pixelshjulet, även när hjulet visas mindre eller skärmen ändrar storlek under ett snurr. Vid refresh under ett snurr återupptas sparad vinkel och fart; ingen ny startfart väljs.

## 3. Vilka uppdrag får vara med i urvalet?

Det finns 30 uppdrag i vardera vanlig kategori, 30 reservuppdrag och 30 hemliga uppdrag. Alla 30 i en kategori är inte möjliga i varje läge.

Innan ett vanligt uppdrag får väljas provar spelet det på en kopia av spelstaten. Hela uppdraget måste kunna slutföras, inklusive eventuella följdval. Provberäkningen ändrar inte riktiga paketantal, turstraff eller statistik.

Exempel på villkor:

- Ge bort ett paket: givaren måste ha ett paket.
- Ta två från mitten: det måste finnas minst två där.
- Byt ett paket var: båda måste ha minst ett.
- Öppna ett eget paket: spelaren måste ha minst ett paket.
- Öppna hos någon annan: den berörda spelaren måste ha ett paket.
- Alla skickar ett paket samtidigt: alla måste kunna ge ett paket, om uppdraget inte uttryckligen har ett annat minimikrav.
- Välj två andra spelare: det måste finnas två olika andra deltagare.
- Hoppa över två andra: minst tre deltagare behövs och ingen av de två får vara skyddad mot överhoppning.

Om ett uppdrag kräver ett spelarval visas bara alternativ som gör resten av uppdraget möjligt. Finns bara ett giltigt alternativ väljs det automatiskt. Vid flera möjliga alternativ får sällskapet välja.

Ett namngivet `{other}` väljs slumpmässigt bland de andra spelare som uppdraget fungerar med. Först väljs uppdraget, sedan en giltig annan spelare. Ett uppdrag med många möjliga mottagare får därför inte automatiskt större chans än ett uppdrag med få mottagare.

Det finns inget minne som förbjuder att samma uppdrag återkommer. Slumpen kan alltså ge upprepningar.

## 4. Grönt och rött anpassas till paketläget

Spelet skiljer på två lägen:

- **Utdelning:** minst ett paket finns i mitten.
- **Byte:** mitten är tom.

Om någon lägger tillbaka paket i mitten återgår spelet till utdelningsläget.

### Grönt

Under utdelning tillåts uppdrag som tar paket från mitten, öppnar paket eller byter plats. Ren stöld från andra spelare och rena paketbyten väntar normalt tills mitten är tom.

En tomhänt spelare får gröna uppdrag som kan ge paket eller ett platsbyte. Ett grönt platsbyte eller byte av alla paket får inte ge spelaren färre paket. Öppning ändrar inte innehavet och kan därför också vara ett grönt uppdrag för någon som har paket.

### Rött

En tomhänt spelare får inte paketförlustuppdrag som är omöjliga att utföra. Då återstår normalt spelbara turstraff. Är även dessa blockerade av överhoppningsskyddet används ett reservuppdrag.

Ett rött byte av alla paket får inte öka den aktiva spelarens innehav. Rött får inget förstärkt urval av uppdrag att ta från mitten.

### Gult

Gult innehåller bland annat paketflyttar, öppning, byten, platsbyten och uttryckliga ändringar av turordningen. Neutrala byten kan ge fler eller färre paket. Alla måste fortfarande gå att utföra.

## 5. Sannolikheten att ta från mitten

Detta steg gäller på **gult och grönt medan mitten har paket**. De spelbara uppdragen delas upp i:

- **Ta från mitten:** innehåller en direkt flytt från mitten till den aktiva spelaren.
- **Övriga uppdrag.**

Om båda grupperna finns beräknas utdelningschansen så här:

```text
utdelningschans = 65 % + 25 % × (paket i mitten / startantal paket)
                 + 5 procentenheter om spelaren är tomhänt
```

| Situation | Chans att välja gruppen ”ta från mitten” |
|---|---:|
| Alla startpaket ligger i mitten, spelaren har inget | 95 % |
| Hälften ligger i mitten, spelaren har inget | 82,5 % |
| Hälften ligger i mitten, spelaren har paket | 77,5 % |
| Mycket få ligger kvar, spelaren har inget | Närmar sig 70 % |
| Mycket få ligger kvar, spelaren har paket | Närmar sig 65 % |
| Sista 10 % av snurren, paket kvar i mitten | 98 % |

**Slutspurten ersätter den vanliga formeln.** Kodvillkoret är `spinsPlayed > spinLimit × 0.9`. Eftersom räknaren ökas när ett vanligt snurr börjar gäller det vid gränsen 100 för snurr 91–100. Vid andra gränser avgör samma villkor vilka hela snurr som omfattas.

Om bara en av grupperna är spelbar används den till 100 %. Det innebär exempelvis att utdelning kan få 100 % chans på grönt om inga andra gröna uppdrag fungerar.

Om mitten är tom görs inget utdelningsval. På rött görs inte heller detta val.

**95 % och 98 % gäller inte alla snurr.** Hjulet måste först stanna på gult eller grönt och båda uppdragsgrupperna måste finnas. Röda stopp och spionstopp omvandlas inte till utdelning.

## 6. Sannolikheten för öppningsuppdrag

Efter ett eventuellt utdelningsval delas den kvarvarande uppdragsgruppen upp en gång till: uppdrag med öppning respektive uppdrag utan öppning.

Om båda finns väljs öppningsgruppen med:

- **60 %** medan mitten har paket.
- **45 %** när mitten är tom.

Finns bara en grupp används den. Öppningssteget gäller vanliga uppdrag i alla tre kategorier, alltså även spelbara röda uppdrag som exempelvis kombinerar öppning och paketförlust.

Det här är ett andra urval, inte en separat kategori. ”Ta ett paket och öppna det” kan ingå i både utdelningsgruppen och öppningsgruppen.

Exempel: om utdelningsgruppen får 77,5 % chans och den innehåller både öppningsuppdrag och andra uppdrag, får kombinationen **utdelning + öppning** 77,5 % × 60 % = **46,5 % av uppdragsvalen inom den aktuella kategorin**. Andra öppningsuppdrag kan dessutom finnas i gruppen utan utdelning.

Till sist väljs ett uppdrag jämnt slumpmässigt inom den slutliga gruppen. Därefter väljs en giltig namngiven annan spelare. Det finns alltså ingen enda fast procentsats för varje enskilt uppdrag genom hela spelet.

## 7. Reservuppdrag när inget vanligt fungerar

Om kategorin saknar spelbara vanliga uppdrag väljs ett av de 30 enkla juluppdragen jämnt slumpmässigt. En eventuell namngiven mottagare väljs bland de andra deltagarna.

Reservuppdragen kräver inga paket och ändrar inga paketantal eller turstraff. De bekräftas ändå som ett vanligt uppdrag. Hjulets ursprungliga kategori behålls; ett rött stopp kan alltså ge ett socialt reservuppdrag när alla röda speluppdrag är blockerade.

## 8. Paketregler och bekräftelse

Appen känner endast till **antal paket per spelare och i mitten**. Den känner inte till paketens identitet, storlek, värde eller om de är öppnade.

”Öppna” betyder därför: öppna om det finns något inslaget. Sällskapet avgör det praktiskt. Appen kräver paket hos berörd spelare men kan inte garantera att något av dem fortfarande är inslaget. Öppning ändrar aldrig antalet.

Övriga viktiga regler:

- Paket kan inte flyttas till samma person som ger det.
- Antal får inte bli negativa.
- ”Hälften” avrundas uppåt.
- ”Alla” omfattar givarens hela aktuella innehav.
- ”Upp till” tillåter ett mindre antal; ett vanligt ”ta två” gör det inte.
- Samtidiga skickningar räknas från givarnas innehav före flytten, så ett nyss mottaget paket inte skickas vidare i samma moment.
- Vid insamling och återutdelning används de insamlade paketen. Paket som redan låg i mitten blandas inte in.
- Ett byte av ett paket var påverkar statistiken för givning/mottagande men lämnar antalen oförändrade.

Paketförändringar, turstraff och platsbyten räknas först ut i en förhandsvisning. **Detaljer om slaget** visar ändringarna, och obligatoriska val visas vid hjulet. **Nästa** i mitten av hjulet för över förhandsvisningen till spelet och går vidare till nästa tur när eventuella spionuppdrag eller slutöppningen har hanterats. Val och förhandsvisningar kan återläsas efter omladdning utan att överföringen registreras dubbelt.

Summan av alla spelares paket och mitten ska alltid vara lika med startantalet, som är 1–999 paket.

## 9. Turordning och platsbyten

Spelarlistan är sittordningen medurs. I appens regler är nästa plats i listan platsen till höger; listan går runt från sista till första.

Vanliga uppdrag bevarar den person som stod näst på tur när uppdraget skapades, med hänsyn till redan kända turstraff. Att ge ett paket till någon lämnar inte över snurren till mottagaren.

Vid ett platsbytesuppdrag byter två personer plats i listan och lämnar paketen på sina gamla platser. Därför byts även deras paketantal. **Den som stod näst på tur före platsbytet får fortfarande nästa tur.** Därefter följer spelet den nya sittordningen. Platsbytet räknas inte som att mellanliggande spelare spelat eller hoppats över i ett spionuppdrag.

Uttryckliga turordningsuppdrag är undantag:

| Uppdrag | Effekt |
|---|---|
| Snurra igen | Samma spelare tar nästa vanliga snurr. |
| Hoppa över två till höger | De två passeras och turen går till nästa därefter; med tre deltagare kan samma spelare få snurra igen. |
| Namngiven person tar nästa snurr | Turen går till personen och därefter vidare i sittordningen. Passerade spelare räknas som överhoppade. |

Ett hopp får bara väljas om det respekterar överhoppningsskyddet. Texten visar riktning, namn på dem som passeras och nästa spelare.

## 10. Högst en automatisk överhoppning i följd

Varje spelare har dels ett möjligt väntande turstraff, dels ett skydd efter att ha blivit överhoppad.

1. Ett uppdrag kan lägga **en** tur att stå över på spelaren.
2. Finns redan ett väntande straff får inget nytt staplas på.
3. När spelaren faktiskt passeras av ett turstraff eller uttryckligt hopp aktiveras skyddet.
4. Skyddet hindrar både nya turstraff och hoppuppdrag som skulle passera personen igen.
5. Skyddet försvinner först när personen **påbörjar ett eget vanligt spelsnurr**.

Att bara bli aktuell spelare, få ett paket eller ta ett belöningssnurr tar inte bort skyddet. Om ett uttryckligt hopp passerar någon med ett väntande turstraff förbrukas straffet vid samma överhoppning. Det blir inte ytterligare en överhoppning senare.

Gamla flertursstraff begränsas till en tur när äldre sparningar läses in. Förhandsvisning av nästa tur förbrukar inget straff.

**Manuellt undantag:** knappen Hoppa över spelare är ett aktivt beslut av sällskapet, exempelvis när någon är på toaletten. Den kan användas igen om personen fortfarande är frånvarande. Den förbrukar inget snurr och aktiverar skydd mot ytterligare automatisk överhoppning.

## 11. Spionuppdrag och vad ”en runda” betyder

Svart stopp ger ett slumpat uppdrag bland de 30 hemliga uppdragen. Alla andra tittar bort. Ägaren trycker på redo-knappen för att visa texten och döljer den igen efter läsningen.

Ett spionuppdrag håller en egen lista över vilka andra spelare som ännu ska hinna spela eller passeras. Det är denna lista som avgör en runda, inte ett fast antal snurr eller sekunder.

- En annans bekräftade tur eller genomförda överhoppning kan ta bort personen från väntelistan.
- Extrasnurr från samma person förkortar inte rundan ytterligare.
- Ett uttryckligt hopp räknar de faktiskt passerade personerna, även när hoppet går tillbaka till samma aktiva spelare.
- Ett platsbyte skapar ingen sådan passage och byter inte spionuppdragets ägare.
- Nya deltagare läggs till i pågående väntelistor. Borttagna deltagare tas bort.
- Flera spelare kan samtidigt ha var sitt hemligt uppdrag.
- Ett nytt svart stopp för en spelare som redan har ett aktivt uppdrag ersätter inte det gamla och ger inte extra tid.

När listan är tom frågar appen om uppdraget klarades. Vid en vanlig bekräftad sista tur kommer frågan direkt; vid passager kommer den när turbytet verkställs. Sällskapet bedömer JA eller NEJ, inte appen.

Vid NEJ försvinner uppdraget utan belöning. Vid JA får alla **andra spelare med minst ett paket** var sitt lika stort namnfält på ett belöningshjul. Ägaren kan inte ge till sig själv. Hjulets vanliga fysik avgör givaren, som lämnar ett paket. Ett större paketinnehav ger inte fler namnfält.

Finns ingen giltig givare blir det ingen belöningssnurr. Efter belöningen fortsätter den pausade turordningen. Belöningssnurr förbrukar ingen vanlig tur och kortar inte andra spelares spionrundor. Lika stora namnfält är inte heller här ett löfte om exakt lika utfallsfrekvenser i fysiksimuleringen.

## 12. Snurrräknare och spelets slut

Inställningen är 1–10000 vanliga spelsnurr, med 100 som standard. Räknaren ökas när ett vanligt snurr börjar, inte när uppdraget bekräftas.

| Händelse | Räknas mot gränsen? |
|---|---|
| Vanligt snurr | Ja |
| Extrasnurr från ett uppdrag | Ja |
| Belöningssnurr | Nej |
| Manuell överhoppning | Nej |
| Automatisk överhoppning | Nej |
| Fortsättning på samma snurr efter refresh | Nej, snurret har redan räknats |

När gränsen nås avslutas inte ett pågående uppdrag mitt i. Avslutet sker i denna ordning:

1. Sista uppdraget slutförs och bekräftas.
2. Alla kvarvarande hemliga uppdrag bedöms, även om deras rundor inte hunnit bli klara.
3. Eventuella belöningssnurr spelas färdigt.
4. Paket som fortfarande ligger i mitten delas ut som tröstpriser.
5. **Öppna alla paket!** visar tröstpriser och slutliga paketantal. Sällskapet delar ut priserna och öppnar alla återstående inslagna paket.
6. Först efter **Alla paket är öppnade – visa resultatet** visas det slutliga paketresultatet. Wrapped kan öppnas därefter.

Slutöppningen kräver en gemensam bekräftelse och kan inte stängas med Escape. Utan bekräftelse räknas spelet inte som avslutat. Refresh återöppnar steget utan att dela ut tröstpriser igen. Bekräftelsen sparas och gäller tills spelet eventuellt fortsätter genom en höjd snurrgräns. Redan avslutade äldre sparningar återöppnas inte av uppgraderingen. Detta är en bekräftelse av fysisk öppning, inte spårning av varje pakets inslagning: appen kan inte se om spelarna faktiskt har tagit bort omslagspapperet.

Om snurrgränsen sänks under pågående spel får den aktuella snurren och obekräftade uppdrag slutföras först. Höjs gränsen efter avslut kan samma spel fortsätta med redan utdelade paket; den tidigare tröstprisnotisen rensas, men paketen tas inte tillbaka.

## 13. Tröstpriser: varför mitten alltid blir tom

Slutspurten ökar chansen för utdelning, men kan inte garantera att alla paket hinner ut genom vanliga uppdrag. Därför finns en separat slutregel:

```text
Så länge ett paket finns i mitten:
    hitta det lägsta paketantalet bland spelarna
    samla alla spelare som just nu har detta antal
    välj en av dem jämnt slumpmässigt
    flytta ett paket från mitten till den personen
    uppdatera antalen innan nästa lottning
```

Med exempelvis Anna = 5, Bo = 0, Cia = 0 får Anna inget tröstpris så länge någon annan har färre än fem. När Bo eller Cia får ett paket räknas nästa kandidatgrupp om. Ett tröstpris betyder inte automatiskt att samma person får alla paket som återstår.

Regeln jämnar ut innehaven och kan skapa delad seger. Den tar aldrig paket från någon annan spelare. Utdelningen är en direkt lottning, utan en extra hjulsnurr per paket. Mottagarna redovisas på slutsidan och registreras i paketstatistiken. Vid normalt slutfört spel är mitten noll och alla startpaket finns hos spelarna. Refresh delar inte ut dem på nytt.

## 14. Resultat och Wrapped

Paketligan sorteras efter slutligt paketantal, inklusive tröstpriser. Lika antal delar placering. Flest paket vinner; minst paket ger en tröstkram. Har alla lika många firas alla tillsammans.

Wrapped visar fem stora kort och ytterligare 25 utmärkelser som mindre textrader. Det räknar spelade vanliga snurr, kategoristopp, paketflyttar, byten, uppdrag och spionutfall. Historiken påverkar inte hjulets fysik eller framtida turchanser.

| Statistik/utmärkelse | Vad som mäts |
|---|---|
| Hjulets stammis | Vanliga snurr, inklusive extrasnurr. |
| Gröna fingrar / Dödskallarnas favorit / Den neutrala kraften / Spionmagneten | Antal stopp på respektive kategori. |
| Årets paketgivare / Paketmagneten | Bruttoantal lämnade respektive mottagna paket, även vid byten och platsbyten. |
| Mittenplockaren / Tillbaka till tomten | Paket från respektive till mitten, även omfördelning; tröstpriser räknas som mottagna från mitten. |
| Byteshandlaren / Hela havet stormar | Paketbyten respektive platsbytesuppdrag personen deltagit i. |
| Ofrivillig fikapaus / På en liten utflykt | Verkställda turstraff respektive manuella överhoppningar. |
| Superspionen / Avslöjad agent | Klarade respektive missade hemliga uppdrag. |
| Agentens lön / Agentens sponsor | Paket mottagna respektive givna genom belöningshjulet. |
| Uppdragsmaskinen / Julens underhållare | Bekräftade vanliga uppdrag inklusive reservuppdrag, respektive bara reservuppdrag. |
| En gång till! | Bekräftade uppdrag som gav extrasnurr, inte en garanti för att extrasnurret hann användas före spelgränsen. |
| Största paketlyftet / Det svider lite | Summerade positiva respektive negativa nettoförändringar efter hela uppdrag; positiva ökningar omfattar även belöningar och tröstpriser. |
| Paketberget | Största innehav efter ett helt uppdrag, en belöning eller ett tröstpris. |
| Tomma famnen / På pakettronen | Egna vanliga uppdrag avslutade med noll paket respektive i positiv paketledning, även delad ledning. |
| Mest flax | Gröna stopp / alla egna avslutade vanliga snurr. |
| Minst tur | Röda stopp / alla egna avslutade vanliga snurr. |
| Den skickliga spionen | Klarade / bedömda egna hemliga uppdrag. |
| Paketresan | Samlade nettoökningar minus samlade nettominskningar. |
| Hemlig post | Antal nya hemliga uppdrag tilldelade personen. |

Ett byte av ett paket var ger båda ett givet och ett mottaget paket, men ingen nettoökning. Statistik mäter hela bekräftade uppdrag; tillfälliga mellansteg under en förhandsvisning räknas inte som toppinnehav.

Lika resultat delar utmärkelsen. Finns inget positivt registrerat resultat visas ”Ingen den här gången”. Procent avrundas först vid visning, inte inför jämförelsen. En spelare med få snurr kan därför vinna en procentutmärkelse över någon med fler snurr; inget minimiantal utöver en relevant observation krävs.

Manuella ändringar av spelare är inte paketflytt- eller platsbytesuppdrag i statistiken. Borttagna spelares registrerade statistik finns kvar. För äldre sparningar utan statistik räknas endast händelser efter uppgraderingen; Wrapped anger var mätningen började.

## 15. Spelare, rum och sparning

Spelare kan läggas till, tas bort och flyttas i listan mellan turerna. Minst två unika namn behövs, med högst 30 tecken per namn. Manuellt ändrad sittordning låter paket, straff och skydd följa personen. Tas någon bort går dennes paket till mitten. Nya spelare börjar utan paket. Om den aktuella spelaren tas bort väljs nästa kvarvarande i den tidigare ordningen.

Rummen har separata sparningar i samma webbläsarprofil och på samma webbplats. Koden består av sex tecken med stora bokstäver, små bokstäver och siffror, och är skiftlägeskänslig. Den skapas med webbläsarens kryptografiska slumptal och kontrolleras mot befintliga lokala rum. Koden ansluter inte andra enheter och är inget inloggningsskydd. Spellotterierna använder däremot JavaScripts `Math.random()`; rumsnummergeneratorn används inte för spelutfallen.

Nytt spel-guiden har fem steg: välkomstskärm, spelare, paketantal, antal rundor och sammanfattning. Nya rum har tom namnlista. Rundantalet börjar på 100 och kan ändras till 1–10000. Rekommendationen är 100 rundor för tio personer, ungefär tio snurr var. ”Runda” i detta val betyder ett vanligt spelsnurr för en person, till skillnad från spionuppdragets runda runt bordet. Valet blir spelets snurrgräns. Det gamla spelet ersätts först vid STARTA SPELET. Guidens utkast sparas också. Avbryt behåller det gamla spelet. Äldre sparade guider flyttas till motsvarande steg utan att paket, namn eller vald gräns försvinner.

Spelet sparar deltagare, paket, turordning, väntande straff, överhoppningsskydd, spionlistor, statistik, tröstpriser och pågående uppdragsval. Under snurr sparas fysikläget ungefär var 250:e millisekund samt när sidan lämnas. Det finns därför ingen garanti att varje enskilt fysiksteg finns sparat vid en plötslig krasch.

Vid omladdning under hemlig läsning behålls samma uppdrag. Ägaren trycker på redo-knappen igen för att visa texten. Återställning och nytt spel påverkar aktuellt rum. Blockerad/full lagring visas som ett felmeddelande; skadade sparningar skrivs inte avsiktligt över automatiskt. Rensas webbplatsens lagring försvinner rummen och spelen.

## 16. Ljud och presentation påverkar inte reglerna

Ljud ligger i `audio.js` och hanteras av AudioManager med huvudvolym och ljudhändelser. Tomma ljudplatser spelar inget ljud; tickljudet har ett genererat standardljud. Konfigurerad spionmusik kan loopa medan hemliga uppdrag pågår. Saknade eller blockerade ljud får inte stoppa ett snurr eller ändra resultatet.

Layouten är responsiv för mobil, surfplatta, dator och tv. På mindre skärmar följer spelarinformation, hjul och uppdrag efter varandra; dialoger kan rullas och Wrapped-korten fördelas på fler rader. Spelarradens glidande markering visar den aktiva spelaren, eller uppdragsägaren under belöningssnurr. Den följer breddändringar och kan rulla fram spelaren i sidled utan att flytta hela sidan. Den väljer inte nästa spelare; den visar det som turreglerna redan bestämt. Visuell skalning ändrar inte hjulets referensgeometri eller fysik.

## 17. Vanliga frågor om oväntade resultat

| Det som händer | Förklaring |
|---|---|
| ”Jag fick grönt men inget nytt paket.” | Grönt kan även ge öppning, ett lämpligt platsbyte eller reservuppdrag. Utdelningsvikten är inte en garanti. |
| ”Det kom flera likadana uppdrag.” | Uppdrag tas inte ur en förbrukningshög. Samma spelbara uppdrag kan väljas igen. |
| ”Det är sent i spelet men mitten är inte tom.” | 98 % gäller bara uppdragsval på gult/grönt, inte alla hjulstopp. Tröstprisregeln tömmer mitten vid avslut. |
| ”Rött gav ett socialt juluppdrag.” | Inget rött speluppdrag gick att genomföra, exempelvis för en skyddad tomhänt spelare. |
| ”Jag får inte stå över igen.” | En överhoppad spelare måste först påbörja ett vanligt snurr innan nya automatiska överhoppningar tillåts. |
| ”Öppningsuppdrag kom fast allt mitt är öppnat.” | Appen sparar bara antal. Öppningsinstruktioner gäller om något fortfarande är inslaget. |
| ”Nästa spelare blev densamma efter ett platsbyte.” | Den tidigare planerade nästa personen ska behålla sin tur. |
| ”Spionfrågan kom efter ett hopp.” | Att passera personer räknas i spionrundan; de behöver inte ha hunnit snurra själva. |
| ”Vi slutade med lika många paket.” | Tröstpris till aktuella minimiinnehav kan jämna ut slutresultatet. |

## 18. Var reglerna finns i koden

| Fil | Ansvar |
|---|---|
| `events.js` | De 90 vanliga uppdragen, 30 reservuppdragen och 30 hemliga uppdragen. |
| `wheel.js` | Fält, fysik, slumpad startfart, vilovinkel och registrering av påbörjat vanligt snurr. |
| `game.js` | Uppdragsviktning, dialoger, bekräftelser, övergång mellan turer och avslutsflöde. |
| `game-state.js` | Spelbarhet, paketflyttar, nästa tur, skydd, spionprogression, statistik och tröstprislottning. |
| `storage.js` | Sparning, validering och uppgradering av äldre spel. |
| `rooms.js` | Lokala rum och rumskoder. |
| `experience.js` | Spelguide och slutsida. |
| `wrapped.js` | Definitioner och presentation av de 30 utmärkelserna. |
| `audio.js` | Alla ljud och ljudinställningar. |

Tester för reglerna finns i `tests/`, bland annat `event-weighting.test.cjs`, `turn-fairness.test.cjs`, `end-balance.test.cjs`, `skip-copy.test.cjs`, `secret-flow.test.cjs` och `storage.test.cjs`. `autoplay.cjs` testspelar med simulerat gränssnitt och snabbare klocka; det är inte ett verkligt spelpass i webbläsaren.

Dokumentationen ligger i repositoryt. GitHub Pages publicerar bara de uttryckligen valda sajtresurserna, så denna fil följer inte med i webbplatsens `_site`-paket.
