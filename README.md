# Julhjulet

Ett julspel för familjen Medin / Eriksson.

Julhjulet är ett lottohjul med 12 numrerade fält. Klicka på **SNURRA** i mitten för att snurra hjulet. Det bromsar in och visar numret vid pilen. Du kan också använda Tab och Enter för att aktivera knappen.

Spikar mellan fälten böjer en smal flärp vid hjulets överkant. Varje passage ger ett kort tickljud som glesnar när hjulet bromsar in. Ljudet skapas i webbläsaren efter klicket, utan ljudfiler. Vid inställningen för minskad rörelse stannar hjulet snabbt utan flärprörelse eller tickljud.

Kontakten beräknas mot spikarnas synliga radie och flärpens avsmalnande kant och spets. Tickljudet kommer när spiken släpper spetsen.

Varje snurr får en slumpad startfart. Friktion och flärpens fjädermotstånd bestämmer hur länge hjulet snurrar och var det stannar. Det finns inget förvalt slutnummer, bestämt antal varv eller fast snurrtid. Om den sista spiken inte orkar förbi flärpen kan hjulet gunga tillbaka. Numret läses av först när hjulet står stilla.

Projektet använder vanilla HTML, CSS och JavaScript, utan ramverk, pakethanterare eller byggsteg.

Layouten är fast i HD-formatet **1280 × 720** och avsedd för en Samsung-tv i liggande läge. Vi ska inte ha responsiv layout, mobilanpassning eller text som skalar med webbläsarfönstret. Spelytan centreras i webbläsaren utan att skalas, med svart bakgrund utanför.

## Kom igång

Öppna `index.html` i en webbläsare. Projektet är en statisk webbplats utan byggsteg eller externa beroenden.

Fysikens kontroller kan köras med `node tests/wheel.test.cjs` om Node.js finns installerat. Node.js behövs inte för att använda eller publicera sidan.

## Publicering

GitHub Actions publicerar webbplatsen till GitHub Pages när en ändring pushas till `main`. Arbetsflödet kan också startas manuellt under fliken **Actions**.

Aktivera GitHub Pages för repot med **Settings → Pages → Build and deployment → Source: GitHub Actions**.

1. Välj **GitHub Actions** som källa enligt ovan (behövs bara en gång).
2. Committa filerna och pusha till `main`, eller merga en pull request till `main`.
3. Följ körningen **Deploy to GitHub Pages** under **Actions**. När den är klar finns länken i miljön **github-pages**.

Webbplatsens förväntade adress är [daniel-medin.github.io/julhjulet/](https://daniel-medin.github.io/julhjulet/).

Arbetsflödet finns i `.github/workflows/deploy.yml` och publicerar endast `index.html`, `styles.css` och `wheel.js` via mappen `_site`. Om fler webbplatsfiler tillkommer behöver kopieringssteget uppdateras. Inga egna secrets behövs; publiceringen använder GitHubs automatiska `GITHUB_TOKEN`.

## Nästa steg

Fler spelfunktioner och eventuella Samsung Tizen-anpassningar kommer senare.
