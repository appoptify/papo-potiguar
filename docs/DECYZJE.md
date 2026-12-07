# Decyzje podjęte w trakcie budowy

Decyzje, które nie wynikały wprost ze SPEC. Każdą można zmienić — napisz.

## Faza 0 — fundamenty
1. **Vite 8 + TypeScript, bez frameworka.** Widoki to zwykłe funkcje budujące DOM (`src/lib/dom.ts`, helper `h()`). Zero zależności runtime poza `ts-fsrs`.
2. **Routing przez hash** (`#/test`, `#/fiszki`, …) — działa na GitHub Pages bez sztuczek z 404.
3. **Własny service worker** generowany przy buildzie (`src/sw-template.js` + mała wtyczka w `vite.config.ts`) zamiast `vite-plugin-pwa` — mniej zależności. Aplikacja i dane: precache; nagrania MP3: cache leniwy.
4. **Dźwięki interfejsu** (bip / dobrze / źle / start) wygenerowane lokalnie przez ffmpeg jako krótkie MP3 w `public/sounds/` — bez cudzych plików.
5. **Jeden współdzielony element `<audio>`** odblokowywany stuknięciem — na iOS pozwala potem grać kolejne pliki bez dotykania ekranu.
6. **Lektor tymczasowy PT** = głos systemowy `pt-BR` (na iOS zwykle „Luciana”). Apka przełączy się na MP3 automatycznie, gdy po Fazie 5 pojawi się nagranie `public/audio/w/w0001.mp3` (brakujące pojedyncze pliki → głos systemowy).
7. **Wynik realnego testu rozpoznawania mowy** zapisywany osobno dla trybu „Safari” i „ekran główny” (localStorage). Tryb Auto korzysta z niego przy wyborze planu awaryjnego (SPEC 4.6).
8. **„Otwórz w Safari”** z trybu ekranu głównego: link `x-safari-https://…` (iOS 17+) + adres do skopiowania jako zapas.
9. **Ikona**: własna grafika SVG (dymek „Oi!”, słońce, wydma, fale) wyrenderowana do PNG 180/192/512 + wersja maskable.

## Wdrożenie
10. **Deploy padał** (`deploy-pages@v4` nie widział artefaktu z `upload-pages-artifact@v3`). Zaktualizowałem tylko wersje akcji Pages (`configure-pages@v6`, `upload-pages-artifact@v5`, `deploy-pages@v5`) — bezpieczniki workflow bez zmian.
