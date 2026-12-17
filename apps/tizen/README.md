# Julhjulet för Samsung TV

Tizen-appen paketerar [webbversionen](../web/README.md) och kör spelet lokalt på TV:n. Spelrum och sparningar finns på TV:n. Delningslänkar går till webbversionen.

Använd fjärrkontrollens pilar och OK. Fokusmarkeringen är på som standard i TV-appen. **Tillbaka** stänger en vanlig dialog, går till föregående steg i spelguiden och går från Wrapped till resultatet. Utanför dialoger och guiden sparar **Tillbaka** och stänger appen.

Välj **Ja, anslut mitt hjul → Sök Julhjul i närheten** på samma nätverk som hjulet. Om TV:n inte hittar `julhjulet.local` kan du ange hjulets lokala IP-adress och välja **Testa anslutning**. TV:n minns adressen separat från webbläsaren på datorn.

Kalibrera klickpinnarna med bilden vid anslutningen eller under **Inställningar**. Där kan du också avbryta ett pågående hjulsnurr, stänga av den röda Nästa-knappen eller använda webbhjulet för en tur.

## Bygg och installera i utvecklarläge

Kör från repots rot. Bygget använder Pythons standardbibliotek och skriver ett osignerat paket i `apps/tizen/dist/`.

```powershell
python apps/tizen/build.py
```

Använd den lokala Apps2Samsung-installationen och TV-certifikatet från [Medins Mediacenter](https://github.com/daniel-medin/Neo-qled/blob/main/CONNECTIONS.md). Med utvecklarläge aktiverat och datorn på samma nätverk kan du signera, installera och starta paketet med följande kommandon. Ange datorns lokala sökväg till verktyget och TV:ns IP-adress.

```powershell
$cli = 'C:\sökväg\till\apps2samsung-cli.exe'
$tvIp = 'TV:ns IP-adress'
$wgt = (Resolve-Path 'apps/tizen/dist/Julhjulet-0.1.8.wgt').Path
& $cli install $wgt --tv $tvIp --launch
```

Versionsnumret finns i `config.xml`. Behåll app-ID `JulHjulet1.TV` och paket-ID `JulHjulet1` vid uppdateringar. Appens manifest kräver Tizen 9.0. Första installationen testades på en Samsung TQ75QN70FAUXXC med Tizen 10.0. [Samsungs guide för test på TV](https://developer.samsung.com/smarttv/develop/faq/application-testing.html)

På Tizen får hjulet, flärpen och mittknappen egna kompositionslager. Hjulets skugga sitter på den stillastående ramen. Snölagrets rityta är högst 960 pixlar bred för att minska mängden pixlar som ritas om.
