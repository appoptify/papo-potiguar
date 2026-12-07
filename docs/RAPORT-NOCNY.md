# Raport nocny — Papo Potiguar

**Apka:** https://appoptify.github.io/papo-potiguar/ · diagnostyka: https://appoptify.github.io/papo-potiguar/#/test
**Deploy:** GitHub Actions → Pages przechodzi (pierwsze 2 próby padły na starych wersjach akcji Pages — zaktualizowałem je; od tego czasu zielono). Sam nie mogę otworzyć strony z sesji (proxy blokuje ten adres), więc wygląd na żywo sprawdzasz Ty.

## Co zrobione
| Faza | Stan |
|---|---|
| 0 — fundamenty | ✅ Vite + TS, PWA (manifest, ikony 180/192/512 + maskable, service worker), strona `#/test` z testami dźwięku, głosów PL/EN/PT, nasłuchu pt-BR/pl-PL/en-US, mikrofonu, Wake Lock, pełnej pętli Trybu Auto (z mikrofonem i w trybie słuchania) i raportem do skopiowania. |
| 1 — słownictwo | ✅ 1000 słówek, `npm run validate` OK: 30,3% Nordeste/Natal, 33,7% zwrotów, wymowa po polsku wg Natal. |
| 2 — fiszki i postępy | ✅ Start, Fiszki (tap = obrót, swipe, przyciski, klawiatura, 🎤), oba kierunki + mieszany, przełącznik zdań, FSRS, IndexedDB, eksport/import kopii, przypomnienie co 7 dni, Ustawienia. Lektor PT = głos systemowy (oznaczony „tymczasowy”). |
| 3 — Tryb Auto | ✅ Pętla Pimsleura (nowe wracają po ~30 s / 2 min / 10 min), oba kierunki, ocena 70%, komendy „pauza / dalej / powtórz / nie wiem / koniec”, Wake Lock (+ zapas), test mikrofonu na starcie, plan awaryjny (Safari / tryb słuchania), ciemny ekran. |
| 4 — plan dnia, lekcje | ✅ 40 lekcji-dialogów z Natal (dialog → shadowing → role → dryl), Plan dnia wg METODYKI (co 5. dzień powtórka), wyzwanie mówienia, zwroty dnia. |
| 5 — nagrania ElevenLabs | ⏸ Pominięta (brak klucza). |
| 6 — szlif | ✅ Wygląd brazylijski (paleta, ilustracje SVG), ikony, offline (sprawdzone: wszystkie ekrany działają bez sieci), ciemny motyw w aucie i nocą, kontrast WCAG AA. |

Testy logiki (vitest, lokalnie): **27/27 OK** — ocena 70%, FSRS, kolejka fiszek, planer Trybu Auto, komendy głosowe, eksport→import kopii.
Testy w przeglądarce (Playwright, lokalnie, z atrapami mowy): fiszki (obrót, swipe, zapis), Tryb Auto (pauza → dalej → „nie wiem” → zapis oceny; brak rozpoznawania → sam przechodzi w tryb słuchania), lekcja (4 etapy + oznaczenie ukończenia), offline.

## Czego nie zrobiłem / ograniczenia
- **Nie testowałem na prawdziwym iPhonie** — rozpoznawanie mowy, głosy i Wake Lock na iOS potwierdzi dopiero Twoja checklista niżej.
- **Faza 5 (nagrania)** — czeka na klucz. Do tego czasu PT czyta głos systemowy (São Paulo, nie Nordeste). Zapis wymowy na kartach jest natalski od początku.
- **Pokrycie słownictwa w kilku wczesnych lekcjach** (l03, l04, l06, l12, l14, l26) to ~81–86% słów z poznanego zakresu zamiast >90% — przy 75–150 słówkach nie da się opisać barraki bez „água/coco/camarão”, które są nieco dalej w talii.
- Strażnik pętli ani budżet nic nie zablokowały.

## Kryteria gotowości (SPEC 7)
- [~] `/#/test` działa — **wynik na iPhonie: do sprawdzenia przez Ciebie** (checklista A).
- [x] 1000 słówek, zwalidowane (`npm run validate`).
- [x] 40 lekcji w `lessons.json`.
- [ ] Wszystkie nagrania — Faza 5 (brak klucza).
- [x] Fiszki: tap, swipe, przyciski, klawiatura na Macu, oba kierunki, przełącznik zdań.
- [~] Tryb Auto: zbudowany w całości i przetestowany z atrapą mowy; **15 min bez dotykania na iPhonie — do sprawdzenia**.
- [x] Plan dnia przez wszystkie etapy; co 5. dzień powtórka.
- [x] Eksport → import (test automatyczny: identyczne postępy); przypomnienie po 7 dniach. Na drugim urządzeniu — do sprawdzenia.
- [x] Offline po pierwszym pobraniu (sprawdzone w Chromium).
- [~] Wdrożone na GitHub Pages ✅; dodanie do ekranu głównego z ikoną — do sprawdzenia.

## CHECKLISTA dla Ciebie

### A. iPhone — Safari (ok. 10 min)
1. Ustawienia iPhone'a → Ogólne → Klawiatura → **Włącz dyktowanie** = wł.; Ustawienia → **Siri** = wł. (bez tego rozpoznawanie mowy nie działa).
2. Otwórz w Safari: **https://appoptify.github.io/papo-potiguar/#/test**
3. Po kolei: **▶︎ MP3**, **bip / ✓ / ✗**, **🔊 PL**, **🔊 EN**, **🔊 PT** — wszystko słychać? (głośność, przełącznik wyciszenia z boku iPhone'a wyłączony)
4. **🎙 test** mikrofonu → zgoda → mów, pasek rośnie?
5. **🎤 PT** → powiedz „obrigado” · **🎤 PL** → „dziękuję” · **🎤 EN** → „thank you”. Zgoda na mikrofon i rozpoznawanie mowy → zezwól. Co pokazało?
6. **▶︎ z mikrofonem** (pętla Auto): usłyszysz „dziękuję / thank you”, bip, powiedz „obrigado”, ocena, „obrigado”. **▶︎ słuchanie** — to samo bez mikrofonu.
7. **Wake Lock → włącz** i odczekaj dłużej niż Twoja Autoblokada — ekran nie gaśnie?
8. **📋 kopiuj** raport i wklej mi go w czacie.

### B. iPhone — z ekranu głównego
1. W Safari: **Udostępnij (kwadrat ze strzałką) → „Do ekranu początkowego” → Dodaj**. Ikona „Papo Potiguar” (dymek „Oi!”, słońce, fale) na ekranie?
2. Otwórz z ikony → Ustawienia → **🔧 Test dźwięku i mikrofonu** → powtórz punkty A3–A8. Najważniejsze: **czy 🎤 PT działa** tutaj. Jeśli nie — w Trybie Auto pojawi się „Otwórz w Safari” (sprawdź, czy przycisk otwiera Safari) i tryb słuchania.

### C. Fiszki (iPhone i Mac)
1. Start → **🃏 Fiszki**: pierwsza karta „✨ Nowe słówko” — słychać „oi” + zdanie? **Dalej →**.
2. Po ~30 s słówko wraca jako pytanie: **stuknij** = obrót (słychać PT), **przesuń w prawo** = „Sabia!” (zielone), **w lewo** = „Não sabia” (koral). Płynnie?
3. **🎤 Powiedz** na karcie pytającej: powiedz po portugalsku → ocena i „Usłyszałem…”.
4. Przełącz kierunek (u góry: PL/EN → PT, PT → PL/EN, Mieszany) i „Zdania: wł./wył.”.
5. Mac (Safari/Chrome): **spacja** = obróć, **→ / ←**, **R** = odtwórz ponownie.

### D. Tryb Auto — NA POSTOJU (5–15 min)
1. Telefon w uchwycie, Bluetooth z autem połączony. Start → **🚗 Tryb Auto → Start** (jedno stuknięcie).
2. „Bora! Começamos.” → test mikrofonu „Powiedz: bora”.
3. Odpowiadaj głosem po bipie. Wypróbuj: **„powtórz”**, **„nie wiem”**, **„pauza”** → potem **„dalej”**, na koniec **„koniec”** (podsumowanie głosem).
4. Sprawdź: ekran nie gaśnie, dźwięk idzie przez głośniki auta, rozpoznawanie słyszy Cię przez mikrofon auta/telefonu, 4 s na odpowiedź wystarcza (zmienisz w Ustawieniach: 3–8 s).
5. Jeśli rozpoznawanie nie działa: zaznacz **Tryb słuchania** na ekranie startowym Auto i sprawdź, czy da się tak jechać.

### E. Plan dnia i lekcje
1. Start → **☀️ Plan na dziś** → przejdź etapy (Nowe słówka w 3 porcjach, Dryl, Lekcja, Wyzwanie mówienia, Zwroty dnia).
2. **💬 Lekcje** → lekcja 1 → zakładki **Dialog / Shadowing / Role / Dryl**.

### F. Kopia zapasowa (iPhone → Mac)
1. iPhone: Ustawienia → **⬆︎ Eksportuj postępy** → „Zachowaj w Plikach” → iCloud Drive.
2. Mac: otwórz apkę w przeglądarce → Ustawienia → **⬇︎ Wczytaj postępy** → wybierz plik z iCloud Drive → potwierdź. Licznik „Opanowane/Poznane” na Starcie taki sam?

### G. Offline
1. Otwórz apkę raz z internetem, potem **tryb samolotowy** → zamknij i otwórz z ikony: Start, Fiszki, Lekcje działają? (Rozpoznawanie mowy na iOS wymaga internetu — to normalne.)

## Pushe czekające na zgodę
**Brak** — wszystkie fazy zostały wypchnięte na `main` (push nie wymagał zgody w tej sesji).

## 20 przykładowych słówek do oceny stylu
| # | PT | wymowa | PL | region | zdanie (wymowa) |
|---|---|---|---|---|---|
| 4 | **tudo bem?** | TU-du bẽj? | wszystko dobrze? / jak się masz? | geral | Oi, Rafa! Tudo bem? — „oj, HA-fa! TU-du bẽj?” — Cześć, Rafa! Jak się masz? |
| 10 | **oxe** | O-szi | ej! / co ty! (zdziwienie) | nordeste | Oxe, tu tá aqui também? — „O-szi, tu ta a-KI tã-BẼJ?” — Ej, ty też tu jesteś? |
| 30 | **massa** | MA-sa | super / świetny | nordeste | O show foi massa demais! — „u szoł foj MA-sa di-MAJS!” — Koncert był mega super! |
| 51 | **bom dia** | bõ DI-a | dzień dobry | geral | Bom dia! Dormiu bem? — „bõ DI-a! doh-MIW bẽj?” — Dzień dobry! Dobrze spałeś? |
| 85 | **bora** | BO-ra | chodźmy! / dawaj! | geral | Bora pra praia, galera! — „BO-ra pra PRA-ja, ga-LE-ra!” — Chodźmy na plażę, ekipa! |
| 90 | **potiguar** | po-ti-GUA(h) | potiguar (mieszkaniec Rio Grande do Norte) | natal | Ela é potiguar, de Natal. — „E-la e po-ti-GUA(h), di na-TAŁ.” — Ona jest z Rio Grande do Norte, z Natal. |
| 156 | **mainha** | mã-Ĩ-nia | mamusia | nordeste | Mainha faz o melhor cuscuz do mundo. — „mã-Ĩ-nia fajs u me-LIO(h) kus-KUS du MŨ-du.” — Mama robi najlepszy cuscuz na świecie. |
| 200 | **dinheiro** | di-NIEJ-ru | pieniądze | geral | Aceita cartão ou só dinheiro? — „a-SEJ-ta kah-TÃU ow so di-NIEJ-ru?” — Przyjmujecie kartę czy tylko gotówkę? |
| 227 | **ô, mulher!** | o, mu-LIE(h)! | dziewczyno! / kobieto! (wykrzyknik) | nordeste | Mulher, tu não sabe o que aconteceu! — „mu-LIE(h), tu nãu SA-bi u ki a-kõ-te-SEW!” — Dziewczyno, nie uwierzysz, co się stało! |
| 262 | **primeiro** | pri-MEJ-ru | pierwszy | geral | Primeiro a gente come, depois praia. — „pri-MEJ-ru a ŻẼ-ti KO-mi, de-POJS PRA-ja.” — Najpierw jemy, potem plaża. |
| 330 | **moro em** | MO-ru ẽj | mieszkam w | geral | Moro em Varsóvia, mas amo Natal. — „MO-ru ẽj vah-SO-via, majs Ã-mu na-TAŁ.” — Mieszkam w Warszawie, ale kocham Natal. |
| 395 | **rapadura** | ha-pa-DU-ra | rapadura (blok cukru trzcinowego) | nordeste | Rapadura é doce, mas não é mole, não. — „ha-pa-DU-ra e DO-si, majs nãu e MO-li, nãu.” — Rapadura jest słodka, ale nie miękka. |
| 437 | **sorvete de tapioca** | soh-VE-ti di ta-pi-O-ka | lody tapiokowe | natal | Já provou sorvete de tapioca? — „ża pro-VO soh-VE-ti di ta-pi-O-ka?” — Próbowałeś już lodów tapiokowych? |
| 470 | **sorvete** | soh-VE-ti | lody | geral | Meu sorvete favorito é de coco. — „mew soh-VE-ti fa-vo-RI-tu e di KO-ku.” — Moje ulubione lody są kokosowe. |
| 530 | **reto** | HE-tu | prosto (przed siebie) | geral | Segue reto até a praia. — „SE-gi HE-tu a-TE a PRA-ja.” — Jedź prosto aż do plaży. |
| 610 | **alto** | AŁ-tu | wysoki / głośny | geral | Teu irmão é alto, hein! — „tew ih-MÃU e AŁ-tu, ẽj!” — Twój brat jest wysoki, no no! |
| 693 | **tô brincando** | to brĩ-KÃ-du | żartuję | geral | Calma, tô brincando, não fica com raiva! — „KAŁ-ma, to brĩ-KÃ-du, nãu FI-ka kõ HAJ-va!” — Spokojnie, żartuję, nie złość się! |
| 712 | **qualquer coisa** | kuał-KE(h) KO-za | cokolwiek / w razie czego | geral | Qualquer coisa, me manda mensagem. — „kuał-KE(h) KO-za, mi MÃ-da mẽ-SA-żẽj.” — Gdyby coś, napisz do mnie. |
| 806 | **noiva do sol** | NOJ-va du soł | narzeczona słońca (Natal) | natal | Natal também é a noiva do sol. — „na-TAŁ tã-BẼJ e a NOJ-va du soł.” — Natal to też narzeczona słońca. |
| 853 | **caranguejada** | ka-rã-ge-ŻA-da | caranguejada (uczta z krabów) | nordeste | Quinta-feira tem caranguejada no bar. — „KĨ-ta-FEJ-ra tẽj ka-rã-ge-ŻA-da nu ba(h).” — W czwartek w barze jest caranguejada. |

Pełna talia: `public/data/words.json` (źródło do poprawek: `data/words/batch-XX.txt`).

### Do weryfikacji ze znajomymi z Natal (mają dopisek w `note`)
- **Znaczenie/częstość w RN:** brocado, pantim, pirangueiro, botar boneco, apois, da gota, porreta, munganga, leseira, estribado, topique (busik?), avexado (też „zawstydzony”?), painho/mainha (czy tak częste jak w Bahii), nera?, deixe de onda, tá com a gota, boyzinho, toda vida (= prosto), tô mangando (= żartuję).
- **Fakty lokalne:** noiva do sol, caranguejada w czwartki, Centro de Turismo (dawne więzienie, forró), feira do Alecrim w soboty, alternativo / cobrador w autobusach, sorvete de tapioca, beiju, boi de reis, renda de bilro w Ponta Negra, sezon wiatru na kitesurfing, chiclete de banana (opisane dosłownie + piosenka Jacksona do Pandeiro).
- **Wymowa:** „s” przed p/k zapisane jako „s” (*espera* „es-PE-ra”, *desculpa* „des-KUŁ-pa”) — w RN bywa „sz”; *doido* „DOJ-du” (bywa „DOJ-dżu”); nazwy własne (Pitangui, Newton Navarro, ABC, RN).
- **Słowa wrażliwe** (opisane w note): bichinha, porreta, abestado, lesado, cachorra.
- Kilka haseł oznaczonych „nordeste” jest raczej ogólnobrazylijskich (rolê, bater um papo, pegar um bronze).

## Decyzje (pełna lista: `docs/DECYZJE.md`, 39 punktów) — najważniejsze
1. Vite + TS bez frameworka; routing `#/…`; własny service worker (bez dodatkowych zależności); jedyna zależność runtime: `ts-fsrs`.
2. Słówka pisane w `data/words/batch-XX.txt`, skrypt składa `words.json`; lista 1000 haseł ustalona najpierw (`master.txt`), regionalne wplecione co ~3. pozycję po pierwszych 150.
3. Nowe słówko: karta „poznaj” → pytanie po ~30 s → kroki FSRS w tej samej sesji. Dwie karty FSRS na słówko (oba kierunki); „opanowane” = ≥ 21 dni w obu.
4. Tryb Auto: realny test mikrofonu na starcie; 3 błędy rozpoznawania z rzędu → tryb słuchania z komunikatem głosowym; pauza wznawiana głosem („dalej”), awaryjnie przyciskiem „Wznów” (tylko na postoju); poprawna odpowiedź ma pierwszeństwo przed komendą („não sei” i „para” to też słówka).
5. Kierunek PT→PL/EN w aucie: jeden nasłuch po polsku, akceptuje też odpowiedź po angielsku.
6. Lekcje odblokowuje najwyższy poznany rank; role oceniane łagodniej (60%).
7. Wyzwanie mówienia: 24 pytania w `public/data/challenges.json`.
8. Kontrast AA: ciemniejsza zieleń `#007A2E` na przyciskach.
9. Nagrania wykrywane po pliku `audio/w/w0001.mp3` — po Fazie 5 apka sama przełączy się z głosu systemowego na MP3 (brakujący plik → głos systemowy).
10. Workflow: zaktualizowane tylko wersje akcji GitHub Pages; bezpieczniki bez zmian.

## Co dalej — Faza 5 (po dodaniu klucza)
1. Dodaj klucz jako **network secret** wg `CHMURA.md` („Później — dodanie klucza ElevenLabs”), ustaw `ELEVENLABS_VOICE_ID` (głos z Nordeste z Voice Library).
2. Model — wstępnie wg dokumentacji ElevenLabs (stan na grudzień 2026, sprawdzę jeszcze raz przy Fazie 5):
   - `ELEVENLABS_MODEL_ID=eleven_multilingual_v2` — stabilny, spójny przy krótkich słówkach; **`ELEVENLABS_LANGUAGE_CODE` zostaw pusty** (ten model nie obsługuje `language_code`), albo
   - `eleven_v3` (+ `ELEVENLABS_LANGUAGE_CODE=pt`) — bardziej ekspresyjny, warto porównać na `--sample 10`.
3. Napisz: „Klucz ElevenLabs dodany, robimy Fazę 5.” → `--dry-run` (liczba znaków; talia ≈ słówka + zdania + lekcje) → `--sample 10` do odsłuchu → pełne `--all --confirm` tylko po Twoim OK.
4. Nie trzeba zmieniać ścieżek w skrypcie — dane mają pola `audio` / `ex_audio` / `lines[].audio` / `drill[].audio`, których skrypt oczekuje.

Źródła (modele): [ElevenLabs — Models](https://elevenlabs.io/docs/overview/models), [ElevenLabs — Create speech (API)](https://elevenlabs.io/docs/api-reference/text-to-speech/convert)


## Etap 2 (druga część nocy)
- **Treść**: sprawdzone wszystkie 1000 słówek i zdań — każde ma tłumaczenie PL/EN, wymowę, przykład PT/PL/EN i wymowę przykładu; 0 form z Portugalii (szukałem m.in. autocarro, comboio, telemóvel, pequeno-almoço, casa de banho, fixe, rapariga, „estás a fazer”); 2 zdublowane zdania przykładowe zastąpione nowymi.
- **Mini-gry** (`#/gry`, przycisk „🎲 Gry” na starcie): dopasuj pary, ze słuchu, uzupełnij lukę, ułóż zdanie, prawda czy fałsz, dyktando. Bez punktów — tylko dźwięk ok/błąd i „Przećwiczone słówka: N”. Gry nie ruszają FSRS. Codziennie inna gra jako krok „Mini-gra” w Planie dnia (~4 min). 9 nowych testów (razem 36), test w przeglądarce: wszystkie 6 gier przechodzą do końca bez błędów.
- **Warianty wyglądu do wyboru**: https://claude.ai/artifact/NHaSeSgj69QZbcpVNF14k1 — 3 style × 4 ekrany. Napisz „A”, „B” albo „C” (albo mieszankę), a przerobię apkę.

## Etap 3 — wygląd „Cordel” (wybrany wariant C)
Cała apka w stylu Cordel: Start jak okładka broszury (słońce z drzeworytu, „Folheto nº N · Natal”, czerwony „Plan do dia”, menu I–V, tabelka postępu), fiszki z twardym cieniem, Tryb Auto w czerni z pomarańczowym akcentem, gry w siatce I–VI, lekcje i plan jako listy z liniami. Fonty Zilla Slab + IBM Plex Sans są w apce (działają offline). Ikony kreskowe zamiast emoji, nowa ikona na ekran główny. Tryb ciemny iPhone'a też jest w tym stylu.
**Do sprawdzenia na iPhonie:** po aktualizacji usuń starą ikonę z ekranu głównego i dodaj apkę ponownie (iOS nie odświeża ikony sam).
