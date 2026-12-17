# Julhjulet för webben

Se [spellogiken](../../logik.md) för en samlad förklaring av sannolikheter, uppdragsval, turordning, överhoppningsskydd, spionrundor, tröstpriser och statistik. Spelkod, HTML och resurser finns i [`public/`](public/).

Ni fyller själva i spelarnas namn i varje nytt rum. Hjulet har tolv fält med stjärnor, paket, dödskallar och julspionen. Stjärnorna, paketen och dödskallarna kommer från [Microsoft Fluent Emoji](https://github.com/microsoft/fluentui-emoji) under [MIT-licensen](public/wheel-icons/LICENSE).

- **Gult – neutralt ✨:** flytta paket, öppna dem eller byt plats.
- **Grönt – bra 🎁:** ta paket, få ett fördelaktigt platsbyte eller andra fördelar som passar spelets läge.
- **Rött – dåligt ☠️:** ge bort paket, lägg tillbaka dem i mitten eller stå över kommande turer.
- **Svart – hemligt uppdrag 🕵:** genomför ett hemligt uppdrag inom en runda för chans till en belöningssnurr.

Det finns **30 händelser per vanlig kategori**, **30 reservuppdrag** och **30 hemliga uppdrag**, totalt 150, i `events.js`. När hjulet stannat väljs vanliga händelser som går att utföra med aktuella paketantal och deltagare. Samma händelse kan återkomma. En namngiven annan spelare väljs bland de andra deltagare som uppdraget fungerar med.

## Starta och spela

Fallande snö visas på alla skärmar. Flingorna ritas på en gemensam yta och snön pausas när fliken är dold. Använd **Snö** i sidhuvudet för att slå av eller på effekten. Webbläsaren sparar ditt val. Innan du gjort ett val följer snön systemets inställning för minskad rörelse. Effekten är inspirerad av [Snowstorm](https://github.com/scottschiller/Snowstorm).

Ljudet är på som standard. Använd **Ljud** bredvid **Snö** i sidhuvudet för att stänga av musik, ljudeffekter och hjulets tick. Webbläsaren kommer ihåg valet. Julmusiken spelas på startskärmen och i spelguiden tills spelet startar. Om webbläsaren blockerar automatisk uppspelning kommer musiken igång efter första klicket. Bakgrundsmusiken pausas när fliken tappar fokus.

Välj **Skapa rum** på startskärmen för att gå direkt till spelguiden. Rumskoden visas i guidens sidhuvud. Under spelet hittar du den i **Inställningar**. Spara koden för att kunna fortsätta senare via **Gå in**. Koden består av sex tecken med stora och små bokstäver samt siffror. Stora och små bokstäver måste stämma. **Till startskärmen / byt rum** sparar och lämnar rummet. Adressen med `#room=KOD` öppnar samma rum vid omladdning.

Rummen är **lokala i samma webbläsarprofil och på samma webbplatsadress**, med varsin sparning, spelguide och statistik. En kod ansluter inte andra enheter och är inget inloggningsskydd. Spara koden; om webbplatsens lagring rensas försvinner rummen. Nytt spel/Återställ påverkar bara det aktuella rummet. Rumsflödet och kodgenereringen finns i `rooms.js`.

Efter välkomstskärmen väljer ni **Ja, anslut mitt hjul → Sök Julhjul i närheten**. Anslut till samma Wi-Fi som hjulet och tillåt lokal nätverksåtkomst om webbläsaren frågar. Sökningen testar `julhjulet.local/status` och den senaste hjuladress som svarat i den här webbläsaren. När hjulet svarar fylls adressen i. **Testa anslutning** visar vilket fält som står vid flärpen eller om givaren har problem med att läsa vinkeln.

Namnet `julhjulet.local` kräver att ESP32:n kör [sketchen med mDNS](public/diy/julhjulet_diy/julhjulet_diy.ino) och att nätverket stöder mDNS. Om sökningen misslyckas kan ni ange IP-adressen från seriell monitor i Arduino IDE (115200 baud). Tryck på Reset på kortet för att visa adressen igen. [Bygg ett fysiskt Julhjul och programmera ESP32:n](https://daniel-medin.github.io/julhjulet/diy/)

Om fältet som visas redan stämmer kan ni använda ESP32:ns befintliga kalibrering. Välj annars **Kalibrera hjulet** vid anslutningen eller under **Inställningar** mitt i ett spel. Bilden visar vilken klickpinne som ska stå mitt under flärpen, med början mellan svart fält 12 och gult fält 1. Läs av varje pinne när hjulet står stilla och välj **Spara kalibrering** efter den tolfte. Pinnarna blir fältgränser, så fälten kan vara olika breda. Värdena sparas per hjuladress på enheten. Du behöver kalibrera på varje enhet där du vill använda egna gränser.

När spelet visar **Snurra Julhjulet** räknas nästa snurr. Om hjulet redan rör sig vid turbytet väntar spelet tills det stannat. Statusen visar gult, grönt, rött eller hemligt uppdrag när ett spelsnurr landar. Belöningssnurr lottar mellan de spelare som kan ge ett paket när det fysiska hjulet stannar. Under **Inställningar** kan ni söka igen och välja **Spara hjulinställningar**. Varje rum sparar hjulinställningarna separat.

Med **Ljud** på tickar det snabbt i appen medan det fysiska hjulet snurrar. Om webbläsaren väntar på en interaktion kan du klicka på sidan för att aktivera tickljudet.

Har hjulet en röd Nästa-knapp kan ni välja den vid anslutningen eller i **Inställningar**. Spelet talar då om när ni ska trycka på den röda knappen för att gå vidare. Gör eventuella spelarval på skärmen först. Om hjulet behöver hitta läget igen visar spelet att ni kan vrida det lite och låta det stanna.

Under **Inställningar → Om hjulet eller knappen strular** finns tre val.

- **Avbryt snurret** väntar in ett nytt stillastående läge. Samma spelare får snurra igen. Välj det innan ett uppdrag har visats.
- **Stäng av röda knappen** visar **Nästa** på skärmen och behåller det uppdrag som redan visas. Slå på den fysiska knappen igen under hjulinställningarna.
- **Använd webbhjulet för den här turen** låter samma spelare snurra på skärmen även utan kontakt med hjulet. Det fysiska hjulet används från nästa tur.

Välj **Inställningar → Nytt spel** för att gå igenom välkomstskärmen, hjulvalet, spelarna i sittordning, antal paket i mitten, **Hur många rundor?** och en sammanfattning med **STARTA SPELET!**. I spelarsteget skriver ni ett namn, väljer en av 16 avatarer och trycker på **Lägg till spelare**. Ändra sittordningen med upp- och nedpilarna vid varje spelare. Sammanfattningen visar avatarerna medurs runt bordet, med paket och rundor i mitten. Avatarerna syns även vid den aktuella spelaren och i turordningen under spelet. [Critters av DiceBear, CC0 1.0](https://www.dicebear.com/styles/critters/)

Nya rum börjar med en tom spelarlista. Rundantalet är förifyllt med **100**, kan vara 1–10000 och blir spelets snurrgräns. Rekommendationen är 100 rundor för tio personer, ungefär tio snurr var. En runda i denna inställning betyder ett vanligt spelsnurr för en spelare; belöningssnurr räknas inte. Tillbaka låter er ändra tidigare steg. Det pågående spelet ersätts först när ni startar; Avbryt behåller det. Guidens utkast sparas vid omladdning. Äldre guider uppgraderas med bevarade namn.

I paketsteget visar reglaget en pakethög som växer när ni höjer antalet. I rundsteget vrids ett litet hjul när antalet ändras. Vänster och höger ändrar antalet på reglaget. Ett kort tryck på mellanslag eller OK går vidare. Håll knappen nere för att öka antalet stegvis. Fältet **Exakt antal** kan användas för upp till 999 paket eller 10 000 rundor.

Använd **piltangenterna** för att flytta fokus och **mellanslag** eller **OK** för att bekräfta. Slå på **Markör** i sidhuvudet om ni vill se fokusramen vid pilnavigering. Den är av som standard. Vid ett spelarval bläddrar upp och ned bland namnen och mellanslag bekräftar valet. I textfält skriver ni med tangentbordet eller TV:ns egen textinmatning. Upp och ned flyttar fokus från ett vanligt enradigt textfält.

Tomten flyger förbi efter 30 sekunder i spelar-, paket- och rundstegen. I paketsteget flyger han åt andra hållet. Animeringen är avstängd vid minskad rörelse, och tomtens skratt följer ljudreglaget.

1. Öppna **Spelare** och anpassa deltagarna. Sitt i listans ordning medurs så att höger och vänster blir rätt.
2. Öppna **Paket** bredvid Spelare. Ange hur många paket som ligger i mitten vid start (1–999). Alla spelare börjar med noll paket.
3. Klicka på **SNURRA**. Om paketantalet inte är angivet öppnas Paket automatiskt, och snurren startar när du sparar antalet. Efter den aktuella spelarens namn visas en 📦 per eget paket, till exempel **Spelare 1 📦📦📦**. Vid många paket går ikonraden att rulla i sidled. Under namnet visas nästa tur och antalet paket i mitten.
4. Medan hjulet snurrar växlar korta kommentarer vid sidan av hjulet. När det stannar visar tomten uppdragets rubrik och instruktioner i en pratbubbla. Texten kommer fram med en kort bokstavseffekt. Om uppdraget kräver ett val visas det direkt vid hjulet. Gör uppdraget runt bordet och tryck på **Nästa** i mitten av hjulet för att registrera ändringarna och gå vidare till nästa tur. **Detaljer om slaget** visar paketantal och sittordning efter uppdraget.
5. När nästa spelare får turen visar hjulet **Snurra** igen och en slumpad replik visas vid spelarens avatar. Knappen glittrar till med ett kort handklocksljud. Extrasnurr, överhoppade spelare och namngivna nästa spelare hanteras automatiskt.

**Hoppa över spelare** i sidhuvudet lämnar över den aktuella turen om någon till exempel är på toaletten. Knappen används före spelarens snurr; den är avstängd under snurr, uppdrag och belöningar. Paket ändras inte och ingen spelsnurr förbrukas. Personen skyddas mot ytterligare automatisk överhoppning tills den har snurrat. Den manuella knappen kan fortfarande användas av sällskapet om personen är fortsatt frånvarande. Hemliga uppdrags rundor hanteras även vid manuell överhoppning.

Längst ned visas alla deltagare i sittordning med aktuella paketantal. En guldkant glider till den aktiva spelaren vid turbyte, även vid överhoppningar, platsbyten och belöningssnurr. Vid många spelare går raden att rulla i sidled och aktuell spelare rullas fram automatiskt. Vid minskad rörelse flyttas markeringen direkt.

Under **Inställningar → Hur många spelsnurr vill ni köra?** väljer ni 1–10000 snurr, med **100** som standard. Räknaren **Spelsnurr: spelade / gräns** visas på spelytan. Varje vanlig start, även extrasnurr, räknas en gång. Belöningssnurr, manuella överhoppningar och återupptagna snurr efter refresh räknas inte som nya spelsnurr.

Efter sista snurrens uppdrag bedöms alla kvarvarande hemliga uppdrag, även om deras rundor inte hunnit gå klart. Eventuella belöningssnurr genomförs först. Därefter lottas alla paket kvar i mitten ut som **Tröstpris**. Inför varje paket räknas vilka som just då har minst: en av dem väljs slumpmässigt, får paketet och antalen uppdateras innan nästa lottning. Slutresultatet innehåller därför alltid alla startpaket hos spelarna och noll i mitten. Tröstpriserna redovisas på slutsidan och registreras i paketstatistiken. Refresh delar inte ut dem igen.

Slutsidan visar paketligan inklusive tröstpriser, gratulation till den eller dem som har flest paket och en tröstkram till den eller dem som har minst. Lika antal delar placering; om alla har lika många firas hela gänget. Slutsidan återkommer efter refresh. **Spela igen** öppnar guiden; höj gränsen i Inställningar för att fortsätta samma spel med redan utdelade paket. Den förra tröstprisnotisen rensas när spelet fortsätter. Gränsen kan ändras under spelet; en pågående snurr eller ett obekräftat uppdrag får alltid slutföras först.

Före slutsidan visas **Öppna alla paket!** med slutliga paketantal och eventuella tröstpriser. Dela ut dessa och öppna allt som fortfarande är inslaget. **Alla paket är öppnade – visa resultatet** måste bekräftas innan spelet avslutas. Refresh före bekräftelsen återöppnar samma steg utan att dela ut nya paket. Bekräftelsen sparas; höjd snurrgräns kräver ny slutöppning vid nästa avslut. Redan avslutade äldre sparningar förblir avslutade. Appen spårar fortfarande enbart antal, så fysisk uppackning kan inte verifieras av programmet.

**Paket** visar alltid antalet i mitten och hos varje deltagare. Appen räknar bara antal: den registrerar inga enskilda paket och skiljer inte på öppnade och inslagna. Öppningsuppdrag kräver att personen har minst ett paket, och beskrivningen säger att öppning gäller om paketet är inslaget. Att öppna ett paket ändrar inte antalet. Ni avgör runt bordet om det finns något inslaget att öppna. Storlek och val av fysiskt paket avgör ni själva.

Uppdrag att ge bort paket kräver eget innehav. Att ta från mitten kräver paket där; ”ta två” kräver minst två. Hela uppdraget måste gå att genomföra, även när det innehåller flera flyttar. Uppdrag som uttryckligen säger ”upp till” eller ”så länge du har några kvar” kan använda färre paket. Vid val av spelare visas bara alternativ som gör resten av uppdraget möjligt. Vid byte av ett paket var måste båda ha minst ett paket. När alla ska skicka ett paket behöver alla ha ett; givarnas innehav räknas före den samtidiga flytten. När alla samlar in och delar ut ett paket används bara de insamlade paketen; övriga paket i mitten ligger kvar.

Reglerna skiljer på **utdelning** (paket kvar i mitten) och **byte** (mitten tom). Under utdelning väljer grönt uppdrag där du tar paket från mitten, öppnar egna paket eller byter plats utan att få färre paket. När mitten är tom kan grönt också ge stöld från andra och paketbyten. En tomhänt spelare får gröna uppdrag som kan ge paket eller ett platsbyte, och röda uppdrag som ger turer att stå över. Grönt kan inte ge ett hel-/platsbyte med någon som har färre paket, och rött kan inte ge ett helbyte med någon som har fler. Neutrala byten kan gå åt båda hållen. Om paket återkommer till mitten gäller utdelningsreglerna igen.

På gult och grönt prioriteras uppdrag att ta paket från mitten. När både sådana och andra spelbara uppdrag finns är chansen för utdelning **65 % + 25 % × andelen av startpaketen kvar i mitten**, plus **5 procentenheter för tomhänta**. Vid start blir det alltså 95 % för en tomhänt spelare. Under de sista **10 % av spelsnurren** höjs chansen till **98 %** medan mitten har paket, så de sista paketen prioriteras.

Inom den valda gruppen prioriteras öppningsuppdrag om både sådana och andra uppdrag är möjliga: **60 %** medan mitten har paket, **45 %** när mitten är tom. Det kan vara att ta och öppna ett paket, öppna ett eget paket eller öppna hos någon annan beroende på kategori. Öppning gäller bara om ett paket är inslaget; appen registrerar fortfarande enbart antal. Är en grupp tom används den andra. Rött och spionfältet behåller sina regler. Hjulets fysik och antal fält ändras inte; viktningen gäller uppdragsvalet efter hjulstoppet.

Kategorin bestäms fortfarande av hjulets viloläge. Vid start består grönt av paket från mitten och platsbyten, medan rött ger turer att stå över. Gult innehåller också ”Ta ett paket från mitten”. Om en kategori saknar ett möjligt speluppdrag slumpas istället ett av 30 enkla **Juluppdrag**: exempelvis berätta en rolig historia, hitta på ett tomtenamn åt någon eller göra reklam för pepparkakor. De kan göras sittande, kräver inga paket eller andra saker och ändrar inga paketantal eller turstraff. Godisuppdraget har ett alternativ om ingen godisbit finns inom räckhåll. En namngiven deltagare är alltid någon annan än den som snurrar. Uppdraget bekräftas som vanligt, sedan fortsätter turordningen.

**Stå över nästa tur** registreras på personen när händelsen bekräftas. Straff kan inte staplas och ”stå över två turer” finns inte längre. Efter en automatisk överhoppning skyddas spelaren tills den faktiskt påbörjat ett vanligt spelsnurr. Även uttryckliga hoppuppdrag och namngivna turöverlämningar måste respektera skyddet; annars väljs ett annat spelbart uppdrag. Belöningssnurr och att bara bli näst på tur tar inte bort skyddet. Förhandsvisningar ändrar inga straff. Om ett hopp passerar någon med ett väntande straff räknas det som samma överhoppning, inte en extra senare. Straff och skydd följer personen vid ändrad sittordning och sparas vid refresh. Äldre sparningar uppgraderas och gamla flertursstraff begränsas till en tur. Väntande straff visas under Paket och Spelare.

Spelarkorten under hjulet får en svagt röd ton när en spelare står över och en mörkare bakgrund när spelaren har ett hemligt uppdrag. I **Detaljer om slaget** visas vilka som hoppas över och vem som får nästa snurr. Endast uttryckliga turordningsuppdrag får hoppa i ordningen. Paketuppdrag lämnar turen vidare som vanligt. Uppdraget att hoppa över två andra kräver minst tre spelare och att båda kan hoppas över. Passerade spelare räknas rätt i spionrundan även när hoppet går ett helt varv tillbaka till samma spelare.

Under hela spelet finns **Detaljer om slaget** i sidhuvudet före **Spelare**. Mellan turerna visas det senaste vanliga slaget. När ett uppdrag gäller två andra spelare och bara två kan väljas visas deras namn direkt. Finns fler alternativ väljer ni en spelare i taget. Uppdrag, val och de senaste detaljerna sparas vid omladdning. Paketantal och turordning ändras när du trycker på **Nästa**.

Ni bestämmer när spelet slutar. Spelet **sparas automatiskt i localStorage** och fortsätter efter omladdning i samma webbläsare på samma adress. Sparningen omfattar deltagare, sittordning, paket, turstraff, hemliga uppdrag och rundprogression, pågående uppdragsval och belöningar. Ett uppdrag som väntar på bekräftelse återställs med sina val; paketöverföringar registreras inte dubbelt.

Även snurrgräns, snurrräknare och avslutat spel sparas. Äldre sparningar från innan räknaren infördes behåller allt spelinnehåll men börjar räkna från 0 med gränsen 100. Återställning återgår till dessa standardvärden.

Under snurren sparas fart och vinkel var 250:e millisekund samt när sidan lämnas. En omladdning återupptar samma fysikläge, även på belöningshjulet, utan att slumpa en ny startfart eller välja resultat i förväg. Efter en omladdning under läsning av ett hemligt uppdrag behöver spelaren trycka på redo-knappen igen för att visa samma uppdrag.

Den tredje knappen **Inställningar** innehåller **Återställ spelet**. Bekräfta **Ja, återställ** för att rensa spelets sparning, avbryta eventuell snurr och öppna startguiden med tom spelarlista och utan registrerade paket. Avbryt behåller spelet. Andra webbplatsers localStorage rörs inte. Osparade utkast i spelarmodalen tillämpas först när ni trycker Spara spelare.

Sparningen gäller lokalt för enheten, webbläsaren och webbplatsens ursprung; den synkas inte mellan enheter. Blockerad eller full localStorage visas som ett meddelande i spelet. En skadad eller okänd sparning skrivs inte över automatiskt; Inställningar låter er återställa den uttryckligen.

## Hemliga uppdrag och belöningar

Det svarta spionfältet öppnar en uppdragsskärm med julspionen, spelarens namn och instruktionen att alla andra tittar bort. Spelaren trycker **Visa mitt uppdrag** för att visa texten. Efter läsningen stänger spelaren uppdraget med **Jag har läst, dölj uppdraget!** Texten tas då bort innan andra tittar igen.

Uppdragen kan exempelvis vara att få någon att sjunga, trumma på bordet eller säga ho ho ho, eller att själv kackla och få en reaktion. Appen mäter inte om beteendet lyckas; ni bedömer det tillsammans efter rundan.

En runda innebär att alla andra deltagare vid tilldelningen har spelat eller passerats i turordningen en gång. Extrasnurr förkortar inte tiden. Spelare som står över och personer som passeras av en turöverlämning räknas som passerade. Platsbyten ändrar inte vem som äger uppdraget. Nya deltagare får ingå i rundan; borttagna deltagare kan inte blockera den. Flera personer kan ha varsitt uppdrag. Landar samma person på spionfältet igen behålls det befintliga uppdraget.

Så fort rundans sista deltagare bekräftar sitt uppdrag visas **Klarade [namn] sitt hemliga uppdrag? JA / NEJ** direkt. Även läsning av ett nytt hemligt uppdrag eller en överhoppad sista deltagare avslutar rundan. NEJ avslutar uppdraget utan belöning och behåller rätt nästa tur. JA byter hjulet till ett namnfält per annan spelare som har minst ett paket. Uppdragsägaren kan inte bli sin egen givare. Den vanliga fysiken avgör namnet vid pilen; inget namn väljs i förväg. Givaren lämnar ett paket och appen uppdaterar antalen exakt en gång.

Efter belöningen återgår hjulet till sina vanliga tolv fält. **Nästa** i mitten av hjulet återupptar den tur som pausades. Belöningssnurren förbrukar ingen vanlig tur och förkortar inga andra hemliga uppdrag. Flera färdiga uppdrag bedöms i tur och ordning. Om ingen annan har paket visas det och spelet fortsätter utan belöningssnurr.

## Spelare och sittordning

I **Spelare** kan ni lägga till, ta bort och flytta deltagare **Upp/Ned**. Minst två spelare behövs. Namn ska vara unika och får ha högst 30 tecken. Spara använder ändringarna; Avbryt eller Escape kastar dem.

Vid manuella ändringar följer paketantalet personen. En ny spelare börjar med noll paket. Tas en spelare bort går dennes paket tillbaka till mitten. Den aktuella spelaren behåller sin tur om den finns kvar, annars väljs nästa kvarvarande spelare i den tidigare ordningen. Spelarlistan kan ändras mellan turerna, efter att ni tryckt på **Nästa**.

Det finns platsbyteshändelser i gult och grönt där den som snurrar byter med höger granne, vänster granne eller en namngiven annan spelare och **lämnar paketen på platserna**. När händelsen bekräftas byter appen både personernas platser i turordningen och deras paketantal. Den person som stod näst på tur före platsbytet behåller nästa tur, även när befintliga turstraff redan påverkat den förhandsvisade nästa spelaren. Därefter fortsätter spelet enligt den nya sittordningen.

## Uppdatera det fysiska hjulet via Wi-Fi

1. Använd ESP32-stödet 3.3.13 med **ESP32C3 Dev Module**, **USB CDC On Boot → Enabled** och standardlayouten med två programplatser för OTA. Gör första uppladdningen via USB. Fyll i `WIFI_NAME`, `WIFI_PASSWORD` och ett separat slumpmässigt `OTA_PASSWORD` på minst 16 tecken i en privat kopia av [sketchen](public/diy/julhjulet_diy/julhjulet_diy.ino). Håll kopian och dess byggfiler utanför repot.
2. Vid nästa uppdatering lämnar du alla tre värdena tomma i sketchen. Kortet återanvänder sparat Wi-Fi och lösenordets SHA-256-hash. Behåll din kalibrering i `FIELD_ONE_CENTER` och `REVERSE`. Välj nätverksporten **julhjulet** i Arduino IDE, ladda upp och ange OTA-lösenordet när IDE:n frågar. Använd ett betrott hemnätverk och låt kortet ha ström under hela uppdateringen.
3. Kontrollera efter omstart att **Sök Julhjul i närheten** hittar hjulet. Om nätverksporten saknas eller lösenordet behöver bytas kan du alltid ladda upp via USB igen med ett nytt lösenord. Ett tomt lösenordsfält behåller det sparade lösenordet. På ett kort utan sparat lösenord är OTA avstängt.

## Teknik och kontroller

`events.js` innehåller händelser och deras regler. `game-state.js` räknar paket och sittordning. `storage.js` läser, validerar och sparar sessionen i localStorage. `game.js` sköter spelgränssnittet och återställer sessionens läge. `wheel.js` ritar hjulet och beräknar fysiken. All ljudhantering finns i `audio.js`.

**`AudioManager` i `audio.js`** hanterar hela spelets ljud, inklusive bakgrundsmusik. Spelet har platsljud för knappar, dialoger, hjulet, belöningar och alla 150 uppdrag. Byt ett ljud genom att ändra dess relativa sökväg i `events`, till exempel `spinStart: 'sounds/spin.mp3'`. Ljudfiler som läggs i `sounds/` följer automatiskt med vid publicering.

- `volume`: 0 för tyst, 0.5 för halv volym, 1 för full volym. `AudioManager.setVolume(0.5)` ändrar även volymen på ljud som redan spelas.
- `newPlayer`, `nextPlayer`, `playerRemoved`, `playerOrderChanged` och `playersSaved`: spelarhantering och turbyten.
- `spinStart`, `stopNeutral`, `stopGood`, `stopBad` och `stopSecret`: vanlig snurr och respektive hjulstopp.
  - 👍 Tummen får ett neutralt ping.
  - 🎁 Paketet får ett kort gruppjubel.
  - ☠ Dödskallen får kusliga stråkar.
  - 🕵 Spionen får en mystisk orkesterjingel.
- `secretReveal`, `secretAccepted`, `secretAssessment`, `secretSuccess` och `secretFailure`: de hemliga uppdragens flöde.
- `secretRoundMusic`: loopas så länge minst ett hemligt uppdrag är aktivt. Den startar inte om när skärmen uppdateras och stoppas när det sista uppdraget avslutas eller dess ägare tas bort.
- `rewardStart`, `rewardSpin`, `rewardStop`, `rewardUnavailable` och `packageTransfer`: belöningshjulet.
- Övriga ljudplatser täcker knappar, modaler, felaktig inmatning, paketstart, paketförändringar, platsbyten, reservuppdrag, bekräftelse och återgång till spelet.
- `mission.neutral.1`–`mission.neutral.30`, motsvarande `good`/`bad`, samt `mission.fallback.1`–`30` och `mission.secret.1`–`30`: en separat ljudplats för vart och ett av alla 150 uppdrag. Varje plats har uppdragstexten som kommentar. Uppdragen delar ljud efter typ, till exempel paketöppning, byte och turbyte. Hemliga uppdrag delar samma signal när texten visas.
- `wheelTick`: egen ljudfil för flärpens tick. Tomt värde använder det tidigare skapade standardljudet. `tickDuration`, `tickFrequency` och `tickResonance` ändrar detta ljuds längd och klang.

Tomma ljudplatser, saknade filer och blockerad uppspelning stoppar inte spelet. Hjulet väntar aldrig på att ljud ska bli klart.

När ett hemligt uppdrag lyckas hörs ett hurrarop. Spelet avslutas med en fanfar.

Varje snurr får en slumpad startfart. Friktion och flärpens fjädermotstånd bestämmer snurrens längd och viloläge. Ingen kategori, snurrtid eller antal varv väljs i förväg. Hjulet kan gunga tillbaka om den sista spiken inte orkar förbi flärpen. Först när det står stilla läses kategorin av och en händelse slumpas ur den kategorin.

Spikar böjer flärpen och ger tickljud när de släpper dess spets. Ljudet skapas i webbläsaren efter klicket. Vid minskad rörelse beräknas samma fysik direkt utan animerad snurr, flärprörelse eller tickljud. Tab och Enter fungerar för knapparna. Modalerna har tangentbordsfokus och kan stängas med Escape.

Öppna [`public/index.html`](public/index.html) i en webbläsare eller starta den lokala servern enligt [repots README](../../README.md). Webbappen använder vanilla HTML, CSS och JavaScript utan ramverk, pakethanterare, byggsteg eller externa beroenden. Layouten är **responsiv för mobil, surfplatta, dator och tv**. Spelarkorten visas i tre kolumner på mellanstora skärmar. På små skärmar visas två kolumner, och spelknapparna samt Snö och Ljud finns i hamburgermenyn. Dialoger hålls inom skärmen och kan rullas vid behov. Guider, slutsida och Wrapped följer sidans naturliga höjd. Hjul, flärp och mittknapp skalas tillsammans. Fysiken använder en fast referensgeometri, så skärmstorlek och orienteringsbyte inte ändrar snurrens regler.

Kör testkommandona från `apps/web/`.

Kör `node tests/wheel.test.cjs`, `node tests/game.test.cjs`, `node tests/secret.test.cjs`, `node tests/secret-flow.test.cjs`, `node tests/audio.test.cjs`, `node tests/start.test.cjs` och `node tests/storage.test.cjs` för kontroller av fysik (även namnledet med en enda givare), händelser, paketantal, platsbyten, turordning, hemliga uppdrag, ljud, startflöde, återläsning och återställning. Node.js behövs inte för att spela eller publicera.

`node tests/turn-settings.test.cjs` kontrollerar även manuell överhoppning, snurrräkning, ändrad gräns, avslut med hemliga uppdrag/belöningar och uppgradering av äldre sparningar.

`node tests/skip-copy.test.cjs` kontrollerar tydliga hopptexter med riktning, namn och nästa spelare, även runt bordets slut, vid turöverlämning, tidigare turstraff och refresh.

`node tests/turn-fairness.test.cjs` kontrollerar högst en automatisk överhoppning mellan egna vanliga snurr, skydd mot turhopp, skydd vid refresh och belöningssnurr, bevarad nästa person vid alla platsbyten, vanlig tur efter paketgivning, spionrundor och äldre sparningar. Den automatiska testspelaren håller också en separat kontroll av att ingen hoppas över två gånger innan den får snurra.

`node tests/experience.test.cjs` kontrollerar den nya spelguiden, validering, Tillbaka/Avbryt, utkast vid refresh, start, slutplaceringar, delad seger och fortsatt spel från slutsidan. Gränssnittet för guiden och resultatet finns i `experience.js`.

`node tests/rooms.test.cjs` kontrollerar startskärm, koder, skiftlägeskänslighet, kollisioner, separata rum, refresh, återställning, import av det tidigare spelet samt blockerad/skadad lagring.

`node tests/event-weighting.test.cjs` kontrollerar den högre utdelningschansen i början, gradvis ändrad viktning, spelbarhet, tom mitt, en enda tillgänglig uppdragsgrupp och ikonernas kategorier.

`node tests/end-balance.test.cjs` kontrollerar öppningschanser, 98 % slutspurt, öppning hos andra, rättvis tröstprislottning efter spionbelöningar, refresh, fortsatt spel och äldre sparningar. `node tests/turn-strip.test.cjs` kontrollerar spelarraden, turmarkeringen, överhoppningar, platsbyten, belöningar och paketantal.

### Julhjulet Wrapped

Efter slutsidan öppnar **Julhjulet Wrapped →** fem stora kort följt av en kompakt textlista med de övriga 25 utmärkelserna: utmärkelse, namn och resultat. På stora skärmar visas korten på en rad och textlistan i två kolumner. På mindre skärmar får korten fler rader och textlistan en kolumn. Rulla sidan för att se resten. **Till paketligan** återgår till resultatet. Wrapped öppnas igen vid refresh, även från äldre sparningar med sexsidig Wrapped. `wrapped.js` innehåller presentationen och definitionerna; räknarna finns i speltillståndet.

Utmärkelserna täcker snurr per färg, givna/mottagna paket, mitten, paketbyten, platsbyten, faktiska turstraff, manuell överhoppning, klarade/missade spionuppdrag, belöningar, vanliga uppdrag, reservuppdrag, extrasnurrar, nettoökningar/minskningar, största innehav och uppdrag avslutade tomhänt eller i ledning. **Mest flax** och **Minst tur** jämför andelen gröna respektive röda av avslutade vanliga snurr; **Den skickliga spionen** jämför andelen klarade av bedömda hemliga uppdrag. Procent visas med högst en decimal, men delad placering beräknas före avrundning.

Paketgivning och mottagande räknas brutto: ett byte av ett paket var ger båda en givning och ett mottagande, även om innehavet är oförändrat. Platsbyten räknar även paketen som byter ägare. Omfördelning räknar vägen via mitten. Nettoökning/minskning och största innehav mäts efter bekräftade uppdrag, belöningar och tröstpriser. Tröstpris räknas som mottaget från mitten, men förbrukar ingen tur eller spelsnurr. Manuell ändring av spelare räknas inte som paketflytt eller platsbytesuppdrag. Borttagna deltagares registrerade statistik finns kvar. Ett uppdrag räknas först när det bekräftas; förhandsvisningar och omladdningar dubblerar inget.

Lika resultat delar utmärkelsen. Utmärkelser utan någon registrerad händelse visar **Ingen den här gången**. Nytt spel nollställer statistiken. Äldre sparningar behåller spelet och får statistik från införandet; Wrapped visar efter vilken spelsnurr mätningen började. Händelser före det kan inte återskapas.

`node tests/wrapped.test.cjs` kontrollerar alla 30 utmärkelser, paketflyttar även vid oförändrade antal, provberäkningar, bekräftelse/refresh, spionutfall, turstraff, procentsatser, sidbyte, äldre sparningar och nytt spel.

### Automatisk lokal testspelare

`node tests/responsive.cjs` kör riktiga Chromium-kontroller av 19 skärmar/tillstånd vid 320×740, 390×844, 768×1024, 844×390, 1024×768, 1280×720 och 1920×1080. Testet kontrollerar bland annat horisontellt sidöverflöde, dialogernas gränser, spelarraden med 20 personer och identisk hjulfysik mellan skärmstorlekar samt fortsatt snurr vid storleksbyte. Det använder Node.js 22+ och installerad Chrome/Edge utan npm-beroenden. Ange `CHROME_PATH` för annan Chromium-installation. Körningen använder en egen tillfällig webbläsarprofil och lokal testserver och påverkar inte er sparning.

`node tests/remote.cjs` skickar pil- och mellanslagstryck i Chromium och går igenom spelguiden, hjulknappen, spelarval, mobilmenyn, dialoger och Wrapped.

`node tests/physical-wheel.cjs` kör ett rum i Chromium mot en simulerad ESP32 och kontrollerar sökning via lokalt namn och sparad adress, manuell anslutning, sensorfel, avläst fält, snurrräknare, återanslutning och att ett separat rum kan välja webbhjulet.

`node tests/browser-matches.cjs` spelar tio matcher à 100 vanliga snurr i riktig lokal Chromium, med nio spelare och 36 paket. Minskad rörelse ger samma fysik utan realtidsanimationerna; spionernas lästid snabbas förbi och testspelaren bekräftar slutöppningen. Paketens totalsumma och giltiga tillstånd kontrolleras genom matcherna. Rådata sparas i `rapporter/testmatcher-2026-12-01.json`; den läsbara rapporten finns i [rapporter/testmatcher-2026-12-01.md](rapporter/testmatcher-2026-12-01.md). Testet kan inte kontrollera fysisk uppackning. `node tests/final-opening.test.cjs` kontrollerar slutsteget, bekräftelse, refresh, fortsättning och äldre sparningar. Rapporter och testverktyg följer inte med till GitHub Pages.

Kör `node tests/autoplay.cjs` för 100 vanliga snurr med nio spelare och 36 paket. Belöningssnurr tillkommer. Testspelaren använder sidans riktiga JavaScript, klickhanterare och fysik med ett simulerat gränssnitt och en snabbare klocka. Resultatet läses av från vilovinkeln; vinnare, snurrtid och antal varv väljs inte i förväg. Den hanterar uppdragsval, läsning av hemliga uppdrag, växlande JA/NEJ-bedömningar och belöningar. Den öppnar ingen webbläsare och rör inte er riktiga sparning.

Testet kontrollerar paketens totalsumma, negativa antal, rimliga gröna/röda uppdrag, turstraff, namngivna givare, hemliga uppdrags rundor och att spelet inte låser sig. En separat kontrollräkning av spionrundorna jämförs med spelets tillstånd efter varje steg. Återkommande omladdningar sker både under snurr och vid väntande uppdrag. Layout, verklig ljuduppspelning och Samsung-tv ingår inte i denna körning.

`node tests/autoplay.cjs 100 20261130` anger antal snurr och slumpfrö. Samma frö återskapar samma snurr och val. Sammanfattning och körlogg skrivs till `tests/autoplay-report.json`; vid fel innehåller rapporten även senaste sparningen så att felet kan undersökas. Testverktyget och rapporten publiceras inte till GitHub Pages.

## Dela resultatet

Välj **Dela resultatet** i paketligan eller **Dela Wrapped** för att skapa en länk. Kopiera länken eller välj WhatsApp, X eller enhetens delningsmeny när den finns. Den delade sidan fungerar utan rumskod och visar spelarnamnen tillsammans med resultatet eller utmärkelserna. Länken är en ögonblicksbild av den avslutade matchen.

## Publicering

GitHub Actions publicerar automatiskt till GitHub Pages vid push till `main`. Manuell publicering finns via **Actions → Deploy to GitHub Pages → Run workflow** (`workflow_dispatch`).

Varje körningsförsök får ett eget namn på publiceringspaketet. Flödet väntar tills GitHub kan läsa paketets metadata innan publiceringen startar, så att omkörningar inte krockar med tidigare uppladdningar.

1. Välj **Settings → Pages → Build and deployment → Source: GitHub Actions** (en gång).
2. Committa och pusha till `main`, eller merga en pull request dit.
3. Följ körningen under **Actions**. Länken visas i miljön **github-pages**.

Förväntad adress: [daniel-medin.github.io/julhjulet/](https://daniel-medin.github.io/julhjulet/).

[`deploy.yml`](../../.github/workflows/deploy.yml) kopierar innehållet i `apps/web/public/` till `_site` och publicerar den mappen. Relativa resurssökvägar fungerar under `/julhjulet/`. Arbetsflödet använder `GITHUB_TOKEN`.
