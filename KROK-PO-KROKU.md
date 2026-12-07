# Papo Potiguar — krok po kroku dla Radka

## A. Przygotuj przed komputerem (ok. 10 min)

### 1. ElevenLabs
- [ ] Zaloguj się na elevenlabs.io. Głosy z **Voice Library** działają przez API tylko na **płatnym planie** — weź najtańszy (max 30 USD) na 1 miesiąc, po nagraniu zrezygnuj.
- [ ] **Wybierz głos z Nordeste**: Voice Library → język *Portuguese*, akcent *Brazilian* → szukaj: „Nordeste”, „nordestino”, „Natal”, „Recife”, „Fortaleza”, „Paraíba”, „Alagoas” (np. „Eduardo Monteiro — Brazilian from the Northeast of Alagoas”). Odsłuchaj 3–4, wybierz najbliższy Twoim znajomym.
- [ ] Dodaj głos do **My Voices** i skopiuj **Voice ID**.
- [ ] Utwórz **nowy klucz API** tylko dla tego projektu i od razu ustaw mu: **limit kredytów 100 000** + zakres tylko *Text to Speech*, *Voices* (odczyt), *User* (odczyt). Skopiuj klucz (widać go tylko raz).
- [ ] Sprawdź, że **usage-based billing jest wyłączone** (szczegóły: `BUDZET.md`).

### 2. iPhone
- [ ] **Siri i dyktowanie włączone** (Ustawienia → Siri; Ustawienia → Ogólne → Klawiatura → Dyktowanie) — bez tego przeglądarka nie rozpozna mowy.
- [ ] **Głosy lektora PL i EN**: Ustawienia → Dostępność → Treść mówiona → Głosy → Polski (np. Zosia, wersja *Rozszerzona/Premium*) i Angielski — pobierz.
- [ ] Uchwyt w aucie + ładowarka (ekran musi być włączony podczas jazdy).

## B. Na Macu — jeden skrypt robi resztę (ok. 10–15 min)

1. Rozpakuj `papo-potiguar-start.zip` (np. dwuklik w Pobranych).
2. Otwórz **Terminal** i wpisz (przeciągnij folder do Terminala zamiast wpisywać ścieżkę):
   ```
   cd ~/Downloads/papo-potiguar-start
   bash setup.sh
   ```
3. Odpowiadaj na pytania. Skrypt sam:
   - zainstaluje to, czego brakuje: narzędzia Apple, Homebrew, Node.js, GitHub CLI, Claude Code (może poprosić o hasło do Maca),
   - założy projekt w `~/Projekty/papo-potiguar`,
   - zapyta o klucz i Voice ID, **sprawdzi, czy klucz działa, ile masz kredytów i czy głos jest na koncie**, zapisze `.env` z budżetem,
   - przypomni o limitach na kontach i otworzy właściwe strony,
   - zaloguje Cię do GitHuba (przez przeglądarkę), założy repo `papo-potiguar`, sprawdzi, że klucz nie trafi do repo,
   - **odpali Claude Code z gotowym promptem startowym** (przy pierwszym razie zaloguj się kontem Claude).
4. Skrypt można odpalić ponownie — pomija to, co już zrobione.

Powrót do pracy później: `cd ~/Projekty/papo-potiguar && claude --continue`

## C. Fazy budowy

| Faza | Co robi Claude Code | Co robisz Ty |
|---|---|---|
| 0 | GitHub Pages + strona testowa | **Testujesz na iPhonie** (Safari i z ekranu głównego, też przez Bluetooth w aucie) i odsyłasz wyniki |
| 1 | 1000 słówek | Akceptujesz próbkę 20 pozycji |
| 2 | Fiszki, postępy, kopia | Klikasz i sprawdzasz swipe'y |
| 3 | Tryb Auto | Test na postoju, potem w trasie |
| 4 | Plan dnia, lekcje, dryle | Przechodzisz jeden dzień |
| 5 | Nagrania ElevenLabs | Wpisujesz model do `.env`, odsłuchujesz 10 próbek i **dajesz zgodę** na całość |
| 6 | Wygląd, offline, wdrożenie | Dodajesz apkę do ekranu głównego |

Każda faza kończy się działającym stanem — nie trzeba wszystkiego jednego dnia.

## D. Dodanie do ekranu głównego iPhone'a
Safari → adres apki (Claude Code poda, np. `https://<twoj-login>.github.io/papo-potiguar/`) → Udostępnij → **Do ekranu początkowego**.
Jeśli test z Fazy 0 pokaże, że mikrofon nie działa z ekranu głównego — Tryb Auto odpalasz w Safari (apka sama podpowie), resztę z ikony.

## E. Po zbudowaniu
- [ ] Wrzuć `public/data/words.json` do projektu „Portugalski” w Claude — wtedy w rozmowach głosowych w aucie przepytuję Cię z tej samej talii (`TRYB-AUTO-Z-CLAUDE.md`).
- [ ] Raz w tygodniu apka przypomni o kopii → Eksportuj → Zapisz w Plikach → iCloud Drive.
- [ ] Po wygenerowaniu nagrań zrezygnuj z płatnego planu ElevenLabs.

## Budżet
Max 30 USD na każdą usługę, bezpieczniki w kodzie i w Claude Code — wszystko w `BUDZET.md`.

## Bezpieczeństwo w aucie
Wszystko ustawiasz przed ruszeniem. W trakcie jazdy tylko głos. Pauza/wznowienie stuknięciem — tylko na postoju.
