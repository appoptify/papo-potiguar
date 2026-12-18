# Postęp nocnej budowy (dla Claude — czytaj po resecie/kompakcie)

Ostatnia aktualizacja: FAZA 5b GOTOWA — 2622 nowe nagrania (zwroty, lekcje l41–l80, wolne słówka i zdania), rejestr 111 448 / 120 000, DECYZJE 51. Wcześniej: FAZA 5 (nagrania ElevenLabs) GOTOWA — 2564 nagrania (słówka, zdania, lekcje, dryle), przycięta cisza, DECYZJE 44–50. Wcześniej: ETAP 3 (Cordel w całej apce) GOTOWY. Wcześniej: ETAP 2 GOTOWY (gry + warianty layoutu); czekam na wybór wariantu A/B/C. Wcześniej: WSZYSTKO GOTOWE — raport docs/RAPORT-NOCNY.md zacommitowany i wypchnięty. Następny krok: czekać na wyniki testów Radka z iPhone’a / Fazę 5 po kluczu.

## Zrobione (wszystko zacommitowane i wypchnięte na main, deploy działa)
- Faza 0: Vite+TS, PWA, SW (`src/sw-template.js` + wtyczka w vite.config.ts), ikony, `#/test`. Workflow: zaktualizowane wersje akcji Pages (deploy OK od 0fe91b9).
- Faza 1: 1000 słówek (`data/words/batch-01..10.txt` → `npm run validate` OK, 30,3% regionalnych, 33,7% zwrotów).
- Faza 2: Start, Fiszki, FSRS, IndexedDB, kopia, Ustawienia. Faza 3: Tryb Auto (src/views/auto.ts, src/lib/auto-plan.ts).
- Faza 4 (kod): Plan dnia (src/views/plan.ts), lekcje (src/views/lessons.ts, drill.ts), challenges.json.
- Faza 6 częściowo: offline (test OK), kontrast AA, wake lock fallback, DECYZJE.md (pkt 1–39), README.
- Testy: 27 vitest OK.

## W toku
- Podagent pisze `public/data/lessons.json` (40 lekcji, najpierw `lessons.draft.json`). Po skończeniu: `npm run validate`, test lekcji w Playwright (scratch skrypty w /tmp/claude-0/s/493148397105/scratchpad: fc-test.mjs, auto-test.mjs, offline-test.mjs — wzór), commit, push.

## Do zrobienia na koniec
1. Lekcje: walidacja + test ekranów #/lekcje, #/lekcja?id=l01 (4 etapy), Plan dnia z drylem/lekcją.
2. Przejść SPEC 7 (kryteria gotowości) → docs/RAPORT-NOCNY.md.
3. RAPORT-NOCNY.md: co zrobione/nie, link https://appoptify.github.io/papo-potiguar/, checklista iPhone/Mac, 20 słówek (rangi 4,10,30,51,85,90,156,200,227,262,330,395,437,470,530,610,693,712,806,853 — wypisać z public/data/words.json), decyzje (skrót z DECYZJE.md), co dalej (Faza 5: model ElevenLabs — sprawdzić docs).
4. Wątpliwości słownictwa od podagentów (do raportu): brocado, pantim, pirangueiro, botar boneco, apois, da gota, porreta, munganga, leseira, estribado, topique, avexado, painho/mainha w RN, nera?, deixe de onda, tá com a gota, boyzinho, noiva do sol, sereia, chiclete de banana, caranguejada w czwartki, Centro de Turismo, feira do Alecrim, alternativo, cobrador, sorvete de tapioca, beiju, barraqueiro, toda vida, boi de reis, renda de bilro; „s” przed p/k zapisane jako „s”.
5. Ostatni commit + push, końcowa wiadomość wg punktu 9 prośby Radka.

## Zasady
- Push tylko po fazie; strażnik pętli; nie czytać .env. Faza 5 zrobiona (klucz przez proxy w chmurze, DECYZJE 45–50).
- `curl` do appoptify.github.io jest zablokowany przez proxy — deploy sprawdzać przez `gh api repos/appoptify/papo-potiguar/actions/runs`.

## ETAP 2 (prośba Radka po raporcie) — plan
1. [x] Kontrola treści (OK: 0 form EP, 0 braków, 2 zdublowane zdania poprawione): każde słowo/zdanie kompletne; tylko PT-BR (szukać form z Portugalii: autocarro, comboio, telemóvel, pequeno-almoço, casa de banho, fixe, miúdo, rapariga, estás a fazer…). Poprawić w data/words/batch-XX.txt + lessons.json.
2. [x] Mini-gry (commit 23e01de, wypchnięte) (#/gry): dopasuj pary, quiz ze słuchu, ułóż zdanie, uzupełnij lukę, dyktando, prawda/fałsz. BEZ punktów/serii/rankingów. Gry nie zmieniają FSRS. Krok „Mini-gra” w Planie dnia. Testy vitest dla logiki gier.
3. [x] Warianty layoutów — płótno https://claude.ai/artifact/NHaSeSgj69QZbcpVNF14k1 (12 ekranów: A Sol de Natal, B Mar à noite, C Cordel). CZEKA na wybór Radka → (Canvy brak — robię własne makiety jako artifact/strona do porównania): Start, Fiszka, Tryb Auto, Gry — 3 warianty. Radek wybiera, potem wdrożenie.
4. [x] DECYZJE.md, RAPORT-NOCNY.md (dopisać Etap 2), commit+push po każdym punkcie.

## ETAP 3 — Radek wybrał wariant C „Cordel” dla CAŁEJ apki (GOTOWE, wypchnięte)
Wzór: płótno https://claude.ai/artifact/NHaSeSgj69QZbcpVNF14k1 (C-Start, C-Fiszka, C-Auto, C-Gry; pliki w /tmp/claude-0/s/493148397105/scratchpad/canvas/project/C-*.dc.html).
Paleta: papier #F3ECDD, karta #FFFBF2, tusz #1A1410, czerwień #B3261E, druga #4A3F35, Auto: tło #1A1410, akcent #F0A04B. Fonty Zilla Slab 600/700 (nagłówki, wersaliki) + IBM Plex Sans 400–700, self-host w public/fonts. Ramki 2.5px, twardy cień 5px 5px 0, brak zaokrągleń.
Kroki: [x] fonty [x] main.css [x] home.ts [x] ikony SVG zamiast emoji [x] ciemny motyw [x] ikona apki + manifest [x] zrzuty, kontrast, testy (36 vitest, gry, auto) [x] DECYZJE pkt 43

## FAZA 5 — nagrania ElevenLabs (GOTOWE)
Model `eleven_v3`, `language_code=pt`, głos Eduardo (jeden głos także dla osoby B w dialogach). Polecenie: `ELEVENLABS_MODEL_ID=eleven_v3 ELEVENLABS_LANGUAGE_CODE=pt NODE_USE_ENV_PROXY=1 node scripts/generate-audio.mjs …`.
[x] słówka 1000 (audio/w) [x] zdania 1000 (audio/e) [x] lekcje 324 (audio/l) [x] dryle 240 (audio/d) [x] przycięta cisza we wszystkich 4 katalogach. Rejestr: 55 248 / 65 000 znaków. Do zrobienia: odsłuch Radka na iPhonie.

## FAZA 5b — reszta kredytów (GOTOWE, wypchnięte na main)
Wybór Radka: zwroty apki + 40 lekcji (l41–l80) + wolne słówka + wolne zdania; budżet 120 000 znaków (DECYZJE 51). Wszystko zacommitowane na gałęzi `claude/epic-johnson-1oayzl` (main ma tylko Fazę 5).
[x] kod: phrases.json + build-phrases, sayPt po tekście, sayPtSlow, przycisk „wolniej”, Tryb Auto, offline, test zwrotów
[x] skrypt nagrań: phrases/slow/slowex (v2, tempo 0,8); próbka 10 wolnych słówek OK
[x] 40 lekcji w lessons.json, walidacja OK, 40 testów OK
[x] NAGRANIE: 2622 pliki, 0 nieudanych, 56 143 znaków; rejestr 111 448 / 120 000; konto 106 598 → 81 825 kredytów (DECYZJE 51). Przebieg: scalona gałąź `claude/epic-johnson-1oayzl`, dry-run, potem jedno uruchomienie:
    `ELEVENLABS_BUDGET_CHARS=120000 ELEVENLABS_MODEL_ID=eleven_v3 ELEVENLABS_LANGUAGE_CODE=pt NODE_USE_ENV_PROXY=1 node scripts/generate-audio.mjs --all --confirm`
    (56 143 znaków, 2622 pliki, ok. 16 min; skrypt czytać narzędziem Read; nazwy skryptu nie wpisywać w innych poleceniach Bash — strażnik liczy każde)
[x] `node scripts/trim-silence.mjs public/audio/l public/audio/d public/audio/p public/audio/ws public/audio/es` (przycięte 2 pliki)
[x] validate, test, build, wyniki w DECYZJE 51, commit z budget/elevenlabs-ledger.json, jeden push na main, checklista iPhone

Do zrobienia przez Radka: odsłuch na iPhonie (checklista w podsumowaniu Fazy 5b).

## KURS MARINY — polski z Wrocławia (gałąź claude/eloquent-bardeen-ru7nu0, DECYZJE 53)
- GOTOWE: przełącznik kursu w Ustawieniach, interfejs PT-BR, 1000 słówek, 80 lekcji, 24 wyzwania, 68 zwrotów, walidacja, test dymny wszystkich ekranów (`node scripts/smoke.mjs … --course pl`).
- CZEKA na zgodę Radka: głos ElevenLabs PL, podniesienie budżetu (rejestr 111 448 + 127 434 ≈ 239 000 znaków), potem `--sample 10` i `--all --confirm` z `--course pl` i `ELEVENLABS_VOICE_ID_PL=<id>`; po nagraniu `trim-silence` na `public/audio/pl/*`.
