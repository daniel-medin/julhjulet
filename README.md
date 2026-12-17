# Julhjulet

Julhjulet är ett julklappsspel. Varje plattform får en egen appmapp, med egna resurser, tester och instruktioner för hur den körs och publiceras.

| Plattform | App | Status |
| --- | --- | --- |
| Webb | [`apps/web/`](apps/web/README.md) | Spelbar på [GitHub Pages](https://daniel-medin.github.io/julhjulet/) |
| Samsung TV | [`apps/tizen/`](apps/tizen/README.md) | Testversion för utvecklarläge |
| iOS | `apps/ios/` | Planerad |

[Spellogiken](logik.md) beskriver reglerna som plattformarna ska kunna följa. Webbappens kod och resurser ligger i [`apps/web/public/`](apps/web/public/), med tester och rapporter bredvid.

Anslut ett fysiskt Julhjul via Wi-Fi. Under anslutningen och i **Inställningar** kan du kalibrera hjulet genom att följa en bild och läsa av en klickpinne i taget.

## Kör webbversionen lokalt

Kör från repots rot och öppna [Julhjulet lokalt](http://127.0.0.1:8765/).

```sh
python -m http.server 8765 --bind 127.0.0.1 --directory apps/web/public
```

GitHub Actions publicerar webbappen från `apps/web/public/` till `/julhjulet/` vid push till `main`. Manuell publicering finns under **Actions → Deploy to GitHub Pages → Run workflow**. [Spelguide, tester och publicering för webbappen](apps/web/README.md)
