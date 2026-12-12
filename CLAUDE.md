# CLAUDE.md — Papo Potiguar

Osobista apka webowa (PWA) do nauki portugalskiego brazylijskiego (Natal / Nordeste) dla Radka. Komunikuj się z Radkiem **po polsku**, krótko i konkretnie.

## Najważniejsze dokumenty (czytaj przed pracą)
- `docs/SPEC.md` — co budujemy, ekrany, dane, Tryb Auto, kryteria gotowości.
- `docs/METODYKA.md` — jak apka uczy i układa plan dnia.
- `docs/SLOWNICTWO-BRIEF.md` — zasady tworzenia 1000 słówek, wymowy po polsku i lekcji.

## Zasady twarde
1. **Klucz ElevenLabs tylko w `.env`** (lokalnie). Nigdy w kodzie, w repo, w logach, w commitach ani w kodzie przeglądarki. `.env` jest w `.gitignore` — sprawdź przed pierwszym commitem.
2. **Nie wydawaj kredytów ElevenLabs bez zgody Radka**: zawsze najpierw `--dry-run` (liczba znaków/kredytów) i `--sample 10`, potem pytanie o zgodę na pełne generowanie.
3. **iOS jest platformą docelową.** Każda funkcja dźwięku/mikrofonu musi być przetestowana na iPhonie (Safari i tryb ekranu głównego). Gdy coś nie działa w trybie ekranu głównego — wdrożyć plan awaryjny z SPEC 4.6, nie udawać, że działa.
4. **Tryb Auto nie może wymagać dotykania ekranu** po „Start”.
5. **Bez grywalizacji** (punkty, serie, rankingi) — decyzja Radka.
6. Treść (słówka, zdania, lekcje) = dane w `public/data/*.json`, nie w kodzie.
7. Prostota: Vite + TypeScript, minimum zależności. Statyczny hosting na GitHub Pages.

## Budżet i anty-pętle (decyzja Radka — `BUDZET.md`)
8. **Maks. 30 USD na każdą usługę.** Nie dodawaj żadnej płatnej usługi, API ani planu bez zgody Radka.
9. **`scripts/generate-audio.mjs` ma bezpieczniki — nie usuwaj ich, nie osłabiaj, nie obchodź** (budżet znaków, rejestr `.budget/`, limit prób, stop po błędach, blokada, `--confirm`). Możesz dostosować ścieżki/pola do danych — tylko za zgodą Radka.
10. **Nie czytaj `.env` i nie ruszaj rejestru budżetu `budget/` ani `.budget/`** (zablokowane też w `.claude/settings.json`). Nie obchodź tych blokad innymi poleceniami. Rejestr `budget/elevenlabs-ledger.json` commituj zawsze razem z nowymi nagraniami.
11. **Ten sam problem — maks. 3 próby.** Po trzeciej nieudanej próbie naprawy tego samego błędu: stop, opisz Radkowi problem i zaproponuj 2 wyjścia.
12. **Żadnych nieskończonych pętli** w kodzie i w poleceniach: każda pętla z ponowieniami ma limit prób; serwer dev, watchery i testy w tle uruchamiaj z limitem czasu i zamykaj po użyciu; nie odpalaj w kółko buildów ani deployów.
13. Apka w przeglądarce **nie wywołuje żadnych płatnych API** — tylko statyczne pliki. Restart rozpoznawania mowy w Trybie Auto z limitem (np. maks. 3 restarty z rzędu bez wyniku → pauza i komunikat głosowy).
14. GitHub Actions: tylko `push` na `main` + ręczne uruchomienie, `timeout-minutes`, `concurrency`; bez `schedule`; workflow nie pushuje do repo.
15. **GitHub max 10 USD (cel: 0 USD).** Jedyny workflow to `deploy.yml` na standardowym `ubuntu-latest`. Nie dodawaj workflow z testami, macierzy, większych runnerów ani cache'y ponad potrzebę. Testy i buildy uruchamiaj u siebie w sesji, nie w Actions.
16. **Push na `main` tylko na koniec fazy albo na prośbę Radka** — nigdy w pętli „push → sprawdź deploy → popraw → push”. Jeśli deploy padnie: napraw lokalnie, zbuduj lokalnie (`npm run build`), dopiero potem jeden push. Maks. 3 nieudane deploye z rzędu → stop i pytanie do Radka.
17. **Strażnik pętli** `.claude/hooks/loop-guard.mjs` blokuje powtarzane polecenia i nadmiar pushy/nagrań. Gdy zablokuje — zatrzymaj się i zapytaj Radka. Nie obchodź go, nie zmieniaj, nie usuwaj.
18. **Klucza ElevenLabs jeszcze nie ma** (Radek doda go później). Rób wszystko inne bez niego: na razie lektor PT = głos systemowy iOS/macOS jako tymczasowy zastępnik. Fazę 5 (nagrania) zostaw, aż Radek napisze, że klucz jest dodany. Nie proś o klucz i nie próbuj wywoływać ElevenLabs bez niego.

## Praca w chmurze (claude.ai/code) — tryb domyślny
- Nie ma `.env`. Ustawienia ElevenLabs są w zmiennych środowiska (`ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID`, `ELEVENLABS_LANGUAGE_CODE`, `ELEVENLABS_BUDGET_CHARS`, `ELEVENLABS_KEY_VIA_PROXY=1`). **Klucza w sesji nie ma i być nie powinno** — dokleja go proxy (network secret dla `api.elevenlabs.io`). Nie proś Radka o wklejenie klucza do czatu.
- Repo już istnieje — nie twórz nowego. `gh pr` / `gh issue` nie działają w chmurze (GraphQL zablokowany); do API GitHuba używaj `gh api repos/...` (REST).
- **Po każdej zakończonej fazie** (build przechodzi, `npm run validate` OK): commit i **push na `main`** — to uruchamia deploy na GitHub Pages i Radek od razu testuje na iPhonie. W trakcie fazy możesz pracować na gałęzi.
- Nie uruchamiaj serwera dev w nieskończoność — w chmurze Radek i tak testuje na adresie GitHub Pages.
- Jeśli coś wymaga kliknięcia w ustawieniach GitHuba/ElevenLabs/claude.ai — napisz Radkowi dokładnie gdzie i co kliknąć, krok po kroku.

## Polecenia
- `npm run dev` — serwer lokalny (dostępny też z iPhone'a w tej samej sieci: `--host`)
- `npm run build` — build (tsc + vite; generuje też `dist/sw.js`)
- `npm run validate` — składa `public/data/words.json` z `data/words/batch-XX.txt` i waliduje słówka + lekcje (`validate:partial` dopuszcza < 1000)
- `npm test` — testy vitest (ocena 70%, FSRS, kolejka fiszek, planer Trybu Auto, kopia zapasowa) — tylko lokalnie
- `node scripts/smoke.mjs <trasy…> --out <katalog>` — lokalny test dymny w Playwright (zrzuty + błędy konsoli, limit 90 s)
- `node scripts/trim-silence.mjs public/audio/w [--dry-run]` — przycina ciszę w nagraniach (lokalnie, ffmpeg, 0 kredytów); uruchamiać po każdym nagrywaniu
- `node scripts/generate-audio.mjs --dry-run | --sample 10 | --all --confirm`

## Struktura
- Treść: `data/words/batch-XX.txt` (źródło słówek, format w `scripts/build-words.mjs`) → `public/data/words.json`; `public/data/lessons.json`; `public/data/challenges.json` (wyzwanie mówienia).
- Kod: `src/lib/*` (logika: SRS, ocena, mowa, magazyn, kopia), `src/views/*` (ekrany), `src/sw-template.js` (service worker).

## Sposób pracy
- Pracuj fazami z `PROMPT-START.md`. Po każdej fazie: krótkie podsumowanie po polsku + co Radek ma sprawdzić (najlepiej na iPhonie, z linkiem).
- Commituj małymi krokami z opisowymi komunikatami.
- Gdy decyzja nie wynika ze SPEC — wybierz rozsądnie, zapisz w `docs/DECYZJE.md` i powiedz Radkowi w jednym zdaniu.
