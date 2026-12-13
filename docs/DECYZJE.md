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

## Faza 1 — słownictwo
11. **Źródło słówek w plikach tekstowych** `data/words/batch-XX.txt` (16 pól rozdzielonych `|`), skrypt `scripts/build-words.mjs` składa z nich `public/data/words.json` (dokładnie wg schematu SPEC 3.1). `id`, `audio`, `ex_audio` są generowane z `rank`; formy z pól `pt/pl/en` trafiają automatycznie do `accept_*`.
12. **Kolejność 1000 haseł**: najpierw ustaliłem listę haseł (`data/words/master.txt`): ~700 ogólnych w kolejności frekwencji mowy potocznej + ~300 regionalnych (Nordeste/Natal) wplecionych przeplotem — w rangach 1–150 co 10. pozycja, potem ~co 3. (wg briefu). Czasowniki w formie używanej w rozmowie (quero, vou, tô…), bez bezokoliczników, które dublowałyby formy.
13. **Partie 2–10 pisali równolegle pomocnicy** (podagenci) wg briefu i wzorca partii 1 (którą napisałem sam); całość przeszła `npm run validate`.
14. **„s” przed „p/k”** zapisane jako „s” (np. *espera* → „es-PE-ra”, *desculpa* → „des-KUŁ-pa”), „sz/ż” tylko przed t/d — tak jak w briefie. Do weryfikacji ze znajomymi z Natal (w RN bywa też „sz” przed innymi spółgłoskami).
15. **„ô, mulher!”** zamiast „mulher!” (rank 227) — żeby nie dublowało hasła „mulher”.
16. Hasła z niepewnym lokalnym znaczeniem/wymową mają w `note` dopisek „(do weryfikacji ze znajomymi z Natal)” — lista w raporcie nocnym.
17. Kilka haseł oznaczonych jako `nordeste` jest raczej ogólnobrazylijskich (rolê, bater um papo, pegar um bronze) — zostawione, bo pasują do życia w Natal; łatwo zmienić w `data/words/master.txt` + partii.

## Faza 2 — fiszki i postępy
18. **Nowe słówko w fiszkach**: najpierw karta „✨ Nowe słówko” (poznaj: PT + wymowa + lektor + zdanie), wraca jako pytanie po ~30 s, a dalej wg kroków nauki FSRS (1 min, 10 min) w tej samej sesji.
19. **Dwie karty na słówko** (PL→PT i PT→PL), osobny stan FSRS (`ts-fsrs` 5.x). „Opanowane” = interwał ≥ 21 dni w obu kierunkach.
20. **Swipe w lewo przed obróceniem** = „nie wiedziałem”: karta się obraca i pokazuje odpowiedź, ocena „Again” już zapisana, dalej przyciskiem/swipe.
21. **Dane**: IndexedDB (`cards` + `kv`), `navigator.storage.persist()`. Historia dni służy tylko do planu (co 5. dzień powtórka), nigdzie nie jest pokazywana jako seria.
22. **Przypomnienie o kopii**: baner na Starcie, gdy od ostatniej kopii (albo od pierwszego użycia) minęło > 7 dni i są jakieś postępy. Eksport przez arkusz udostępniania iOS (→ Zachowaj w Plikach), na Macu zwykłe pobranie pliku.

## Faza 3 — Tryb Auto
23. **Realny test mikrofonu na starcie sesji** („Powiedz: bora”), gdy wynik dla danego trybu (Safari / ekran główny) nie jest jeszcze znany. Błąd usługi → automatycznie **tryb słuchania** + komunikat głosowy; w trybie ekranu głównego dodatkowo „następnym razem otwórz w Safari”.
24. **3 błędy rozpoznawania z rzędu** (nie licząc ciszy) → przejście w tryb słuchania z komunikatem głosowym (zamiast stania w miejscu) — jazda trwa bez dotykania.
25. **Pauza**: wznowienie głosem („dalej”, max 40 nasłuchów po 8 s ≈ 5 min), potem albo przy błędach — duży przycisk „Wznów” (tylko na postoju).
26. **Ocena przed komendą**: najpierw sprawdzam, czy to poprawna odpowiedź, dopiero potem komendy — bo „não sei” i „para” to też słówka z talii. Komenda musi być krótką wypowiedzią (≤ 3 słowa).
27. **Kierunek PT→PL/EN**: jeden nasłuch `pl-PL`, porównanie jednocześnie z `accept_pl` i `accept_en` (bez drugiego nasłuchu `en-US`, żeby nie wydłużać pętli).
28. **Zdanie przykładowe w aucie**: przy powtórkach, przy pierwszym pytaniu o nowe słówko i po błędzie (nie przy każdym powrocie — tempo).
29. **Sesja**: max ~50 min (potem komunikat i koniec), co 10 min „Mais dez minutos. Tá indo bem!”, porcje nowych po 10 — kolejna porcja dopiero, gdy poprzednia przejdzie pierwsze pytania (~30 s).
30. **Wake Lock**: API `navigator.wakeLock` + zapasowo wyciszone wideo w pętli (starsze iOS).

## Faza 4 — plan dnia i lekcje
31. **Lekcja odblokowana**, gdy `requires_rank` ≤ najwyższy rank poznanego słówka (lekcja 1 zawsze otwarta).
32. **Odgrywanie ról**: oceniam łagodniej (próg min(60%, Twój próg)), bo to całe zdania.
33. **Wyzwanie mówienia**: pytania w `public/data/challenges.json` (24 szt., odblokowywane rangą); zaliczone, gdy padło któreś słowo-klucz albo pełne zdanie (≥ 3 słowa).
34. **Zwroty dnia**: z kart ćwiczonych dziś (najpierw zwroty i regionalne).
35. **Dzień powtórki** (co 5. dzień nauki): rozgrzewka, powtórki, trudne słówka, powtórka 2 ostatnich dialogów (od razu etap „Role”), wyzwanie, zwroty.
36. **Plan dnia pamięta postęp** (zapis w IndexedDB pod kluczem dnia); etapy bez treści (np. brak powtórek) oznacza od razu jako zrobione.
37. Gdy dziś zrobiono nowe słówka w aucie, plan ręczny pomija etap „Nowe słówka” (METODYKA).

## Faza 6 — szlif
38. **Kontrast WCAG AA**: przyciski „zielone” używają ciemniejszej zieleni `#007A2E` (biały tekst 5,5:1) zamiast `#009C3B` (3,6:1); nagłówek Startu ciemniejszy turkus→zieleń.
39. **Aktualizacja apki**: nowy service worker przejmuje stronę i apka przeładowuje się raz — ale nigdy w trakcie jazdy w Trybie Auto.
40. **Mini-gry (#/gry)** — 6 gier: dopasuj pary, ze słuchu, uzupełnij lukę, ułóż zdanie, prawda/fałsz, dyktando. Bez punktów, serii i rankingów (zasada 5) — tylko dźwięk ok/błąd i podsumowanie „Przećwiczone słówka: N”. Gry **nie zmieniają FSRS** (to ćwiczenie dodatkowe; ocenę pamięci robią fiszki). Pula: ostatnio poznane słówka (do 60), uzupełniana pierwszymi wg rangi, gdy poznanych jest mało.
41. **Krok „Mini-gra” w Planie dnia** (~4 min) przed wyzwaniem mówienia; gra zmienia się co dzień nauki (rotacja 6 gier). Dyktando zalicza od 80% podobieństwa (literówki/akcenty nie blokują).

## Etap 2 — wygląd
42. **Warianty layoutu zamiast Canvy**: nie mam dostępu do Canvy, więc zrobiłem płótno z makietami (Claude Design, prywatne dla Radka): 3 warianty × 4 ekrany (Start, Fiszka, Tryb Auto, Gry) — A „Sol de Natal” (obecny styl, dopracowany), B „Mar à noite” (ciemny, dolny pasek nawigacji, duży kontrast — dobry do auta), C „Cordel” (papier, czerń i czerwień, jak nordestyńskie broszury). Apka zostaje na wariancie A, dopóki Radek nie wybierze. Makiety można wysłać do Canvy z menu płótna (Share › Export › Send to).
43. **Wygląd „Cordel” w całej apce (wybór Radka: wariant C)**: papier #F3ECDD, karty #FFFBF2, tusz #1A1410, czerwień #B3261E; Tryb Auto zawsze ciemny z pomarańczowym akcentem #F0A04B. Nagłówki Zilla Slab (wersaliki), tekst IBM Plex Sans — oba na licencji SIL OFL, **hostowane lokalnie** w `public/fonts` (działają offline, są w precache SW; zestawy znaków latin, latin-ext i vietnamese, bo wymowa używa ẽ/ĩ/õ). Kanciaste ramki 2,5 px i twarde cienie zamiast zaokrągleń; emoji zastąpione kreskowymi ikonami SVG (`src/lib/icons.ts`), menu startu numerowane I–V jak w broszurze. Nowa ikona apki (słońce z drzeworytu). Kontrast tekstu ≥ 5,5:1 w obu motywach.

## Faza 5 — nagrania (próbki)
44. **Próbki do porównania modeli** (v2 i v3, te same 10 tekstów) leżały w `public/audio/probki/<model>/`, nie w docelowych ścieżkach. Po wyborze modelu folder usunięty (jest w historii gita, commit 77a031d); 10 próbek v3 przeniesione na docelowe miejsca, bo mają ten sam model, głos i ustawienia co całość. Oba uruchomienia próbek są policzone w rejestrze `budget/elevenlabs-ledger.json` (2 × 113 znaków).
45. **W chmurze skrypt nagrań uruchamiać z `NODE_USE_ENV_PROXY=1`**: wbudowany `fetch` w Node nie czyta `HTTPS_PROXY`, więc bez tej zmiennej zapytania omijają proxy i ElevenLabs zwraca 401 (brak klucza). Przykład: `NODE_USE_ENV_PROXY=1 node scripts/generate-audio.mjs --dry-run`. Skrypt bez zmian.
46. **Model nagrań: `eleven_v3` + `language_code=pt`** (wybór Radka po odsłuchu próbek), głos Eduardo Monteiro (`83Nae6GFQiNslSbuzmE7`, pt-BR), ustawienia głosu bez zmian (stability 0.5 = „Natural” w v3). Zmienna `ELEVENLABS_MODEL_ID` w środowisku chmury wciąż ma `eleven_multilingual_v2` — przy kolejnych nagraniach podawać w poleceniu: `ELEVENLABS_MODEL_ID=eleven_v3 ELEVENLABS_LANGUAGE_CODE=pt NODE_USE_ENV_PROXY=1 node scripts/generate-audio.mjs …`.
47. **Słówka nagrane (1000 plików, `eleven_v3`)**; lekcje, dryle i zdania czekają na nową sesję, bo strażnik pętli doszedł do limitu 6 „uruchomień nagrań”. Strażnik liczy każde polecenie Bash, w którym pada nazwa skryptu nagrań bez `--dry-run` — także `cat`/`sed` samego skryptu. W nowej sesji: skrypt czytać narzędziem Read (nie przez Bash), a Bash ze skryptem uruchamiać tylko do nagrań.
48. **Cisza w nagraniach v3**: 259 z 1000 słówek ma ponad 1 s ciszy (np. „gorjeta” 3,97 s, mowa ~0,84 s). Mowa jest kompletna (krótkie frazy nie są ucięte, mają normalne tempo). Po ciszy bywa cichy oddech/szum (średnio −44 do −49 dB). **Przycinane lokalnie** (`scripts/trim-silence.mjs`, ffmpeg, 0 kredytów; zgoda Radka): cisza na początku i końcu + cicha końcówka po pauzie ≥ 0,6 s, ale tylko gdy wszystko za pauzą ma szczyt < −25 dB — pauzy w środku mowy zostają. Zostawiam 0,05 s przed i 0,15 s po mowie, krótkie wyciszenie 0,04 s. Słówka: przycięte 402 z 1000 plików, −471 s (łącznie 24,3 → 16,7 min). Pozostałe nagrania przycinać tak samo zaraz po nagraniu. 26 słówek ma w tekście „/” albo „…” — skrypt wysyła tekst bez obróbki, do sprawdzenia uchem.
49. **Dialogi w lekcjach: jeden głos (Eduardo) dla osób A i B** — decyzja Radka; bez drugiego głosu ElevenLabs. Zmiana wysokości głosu dla osoby B działa tylko przy tymczasowym głosie systemowym.
50. **Lekcje, dryle i zdania przykładowe nagrane** (`eleven_v3`, `pt`, Eduardo; jeden głos w dialogach wg pkt 49): 324 kwestie dialogów (11 177 znaków), 240 zdań dryli (5237), 996 zdań przykładowych (30 336; 4 były już z próbek). 0 nieudanych. Rejestr projektu: **55 248 / 65 000** znaków (zostaje 9752). Z konta ElevenLabs zeszło **20 586 kredytów** (127 211 → 106 625) — v3 liczy na tym planie mniej niż 1 kredyt za znak; budżet projektu dalej liczy znaki, więc pilnuje z zapasem. Cisza przycięta `scripts/trim-silence.mjs` jak w pkt 48: lekcje 3 pliki (−5,0 s), dryle 5 (−6,2 s), zdania 1 (−0,7 s) — dłuższe teksty v3 prawie nie mają zbędnej ciszy. Zostawione (pauza w środku mowy, do sprawdzenia uchem): `audio/l/l02-05` „Oxe! Tá com o Rafa!”, `audio/e/w0058` „Oi! Tudo bom? Quanto tempo!”, `audio/e/w0700` (dialog z myślnikami). Wszystkie 2564 nagrania gotowe (~69 min, 38 MB); apka pobiera je leniwie przy pierwszym odtworzeniu albo naraz przyciskiem w Ustawieniach.

## Faza 5b — reszta kredytów przed anulowaniem planu (wybór Radka)
51. **Dodatkowe nagrania z reszty kredytów** — Radek wybrał: zwroty apki, 40 nowych lekcji, wolne słówka i wolne zdania; budżet projektu podniesiony **z 65 000 do 120 000 znaków** (podawać w poleceniu `ELEVENLABS_BUDGET_CHARS=120000`). Do nagrania: 68 zwrotów (1396 znaków), lekcje l41–l80 (10 505 + dryle 5600), wolne słówka (8217), wolne zdania (30 425) — razem 56 143 znaków; rejestr dojdzie do ok. 111 450 / 120 000. Konto liczy ok. 0,44–0,47 kredytu za znak (v3 i v2), więc zejdzie ok. 26 tys. kredytów ze 106 598.
   - **Zwroty apki** (`public/data/phrases.json`, `audio/p/`): wyzwania mówienia (pytanie + przykład), zwroty Trybu Auto, powitania na Starcie, rozgrzewka planu. Listę buduje `scripts/build-phrases.mjs` (część `npm run validate`) z kodu i `challenges.json`; nazwa pliku wynika z tekstu, więc nowe zwroty nie przesuwają starych. `sayPt` znajduje nagranie po tekście (bez interpunkcji i wielkości liter); test `tests/phrases.test.ts` pilnuje, żeby każdy zwrot z kodu był na liście.
   - **Wolne wersje** słówek (`audio/ws/`) i zdań (`audio/es/`): `eleven_v3` nie obsługuje tempa, więc te nagrania idą modelem **`eleven_multilingual_v2` w tempie 0,8**, tym samym głosem Eduardo, bez `language_code` (v2 go nie przyjmuje). Próbkę 10 słówek Radek zaakceptował. Tekst jak w apce (`spoken()`: bez nawiasów, „a / b” → „a, b”). Przycisk „wolniej” (ślimak) jest przy słówku i zdaniu w fiszkach (klawisz W) oraz w grach „Ze słuchu” i „Dyktando”. W Trybie Auto nowe słówko leci normalnie, potem wolniej; po błędzie jeszcze raz wolniej. Bez nagrania mówi głos systemowy w tempie ×0,7.
   - **40 nowych lekcji przeplatanych** z dotychczasowymi: progi 37, 62, 87 … 987, 995 (każda między dwiema starymi), l40 „Pożegnanie” zostaje ostatnia. Plik jest ułożony wg `requires_rank` — walidator tego pilnuje, bo Tryb Auto bierze ostatnią odblokowaną lekcję. Kto przeszedł już stare lekcje, dostanie nowe, łatwiejsze, do nadrobienia. Treść pisały 2 podagenty wg briefu; przejrzałem ją i poprawiłem: „Radek” w wymowie to „HA-dek”, a l66 miała dryl jak l54, więc dostała nowy wzorzec „Vou levar ___”.
   - Skrypt nagrań (zgoda Radka): nowe rodzaje `phrases`, `slow`, `slowex`; wolne wersje idą na koniec kolejki. Bezpieczniki bez zmian.
   - **Nagranie całości zablokował strażnik pętli** (limit 6 uruchomień skryptu nagrań na sesję: lekcje, dryle, zdania ×2 przez restart kontenera, próbka, plus jedno polecenie z nazwą skryptu w tekście). Dokończenie w nowej sesji opisuje `docs/POSTEP.md` (Faza 5b).
   - **Nagrane w nowej sesji jednym uruchomieniem** (`--all --confirm`, budżet 120 000): **2622 pliki, 0 nieudanych, 56 143 znaków** — 324 kwestie lekcji l41–l80, 240 zdań dryli, 68 zwrotów, 990 wolnych słówek (10 było z próbki), 1000 wolnych zdań. Czas ok. 16 min. Rejestr projektu: **111 448 / 120 000** znaków (zostaje 8552). Z konta zeszło **24 773 kredytów** (106 598 → 81 825), ok. 0,44 kredytu za znak.
   - Cisza przycięta `scripts/trim-silence.mjs` (l, d, p, ws, es — 3196 plików): przycięte tylko 2 (wolne „certo” i „tchau”, −1,0 s); reszta nie ma zbędnej ciszy. Długość nowych nagrań: lekcje l41–l80 18,5 min, zwroty 1,7 min, wolne słówka 22,7 min, wolne zdania 44,3 min. Do sprawdzenia uchem (dłuższa pauza między zdaniami): `audio/l/l46-01` „Alô? Quem fala?”, `audio/l/l64-01` „Próximo! Pois não?”.
   - Start pokazywał „X z 40” lekcji na sztywno — teraz liczba lekcji z `lessons.json` („X z 80”).

## Poprawki po testach na iPhonie
52. **Mikrofon „czasem nic nie słyszy”** (zgłoszenie Radka). Przyczyny w `src/lib/stt.ts`: czas na odpowiedź liczył się od kliknięcia/bipu, a iOS włącza mikrofon 0,3–1,5 s, więc okno bywało krótsze; po czasie nasłuch był urywany `abort()`, który wyrzuca wynik jeszcze liczony przez iOS; po wykryciu mowy koniec następował 0,8 s po `stop()`, często przed wynikiem. Zmiany: okno liczy się od faktycznego startu mikrofonu (`onstart`/`onaudiostart`, najwyżej 2,5 s czekania); koniec zawsze łagodny — `stop()` i do 1,5 s czekania na zaległy wynik; limit długości odpowiedzi od początku mowy, nie od kliknięcia; sam dźwięk bez rozpoznanej mowy wydłuża okno raz o 1,5 s; gdy iOS sam zamknie nasłuch przed czasem bez wyniku — **jeden** restart. Przyciski pokazują „Chwila…”, a „Mów teraz” dopiero, gdy mikrofon naprawdę słucha; w Trybie Auto ikona mikrofonu zapala się dopiero wtedy. Dziennik 15 ostatnich nasłuchów (lokalnie, w urządzeniu) na stronie `#/test` → „Ostatnie nasłuchy” i w kopiowanym raporcie: po ilu ms ruszył mikrofon, co usłyszał, czemu skończył. Test `tests/stt.test.ts` (udawane rozpoznawanie z opóźnieniami jak na iPhonie). Do sprawdzenia na iPhonie (Safari i ekran główny).
