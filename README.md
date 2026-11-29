# Julhjulet

Ett julspel för familjen Medin / Eriksson.

Första versionen är en enkel landningssida med rubriken **Julhjulet**. Projektet ska använda vanilla HTML, CSS och JavaScript, utan ramverk, pakethanterare eller byggsteg. JavaScript behövs inte för landningssidan ännu.

Layouten är fast i HD-formatet **1280 × 720** och avsedd för en Samsung-tv i liggande läge. Vi ska inte ha responsiv layout, mobilanpassning eller text som skalar med webbläsarfönstret. På större skärmar centreras sidan utan att skalas.

## Kom igång

Öppna `index.html` i en webbläsare. Projektet är en statisk webbplats byggd med vanlig HTML och CSS, utan byggsteg eller externa beroenden.

## Publicering

GitHub Actions publicerar webbplatsen till GitHub Pages när en ändring pushas till `main`. Arbetsflödet kan också startas manuellt under fliken **Actions**.

Aktivera GitHub Pages för repot med **Settings → Pages → Build and deployment → Source: GitHub Actions**.

1. Välj **GitHub Actions** som källa enligt ovan (behövs bara en gång).
2. Committa filerna och pusha till `main`, eller merga en pull request till `main`.
3. Följ körningen **Deploy to GitHub Pages** under **Actions**. När den är klar finns länken i miljön **github-pages**.

Webbplatsens förväntade adress är [daniel-medin.github.io/julhjulet/](https://daniel-medin.github.io/julhjulet/).

Arbetsflödet finns i `.github/workflows/deploy.yml` och publicerar endast `index.html` och `styles.css` via mappen `_site`. Om fler webbplatsfiler tillkommer behöver kopieringssteget uppdateras. Inga egna secrets behövs; publiceringen använder GitHubs automatiska `GITHUB_TOKEN`.

## Nästa steg

Det här är bara en första landningssida. Själva spelet och eventuella Samsung Tizen-anpassningar kommer senare.
