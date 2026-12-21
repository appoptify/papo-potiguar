# Papo Potiguar — specyfikacja aplikacji

> **Papo Potiguar** („PA-pu po-ti-GŁA(h)”) — „pogadanka po natalsku”.
> Osobista apka do nauki portugalskiego brazylijskiego z akcentem na Natal / Nordeste.
> Użytkownik: Radek. Cel: **komunikatywność** — swobodna rozmowa ze znajomymi z Natal.

---

## 1. Założenia w skrócie (decyzje z rozmowy)

| # | Decyzja |
|---|---|
| 1 | **1000 słówek i zwrotów** na start. |
| 2 | Proporcja: **~70% codzienny brazylijski**, **~30% Natal / Nordeste** (slang, jedzenie, plaże, życie w Natal). |
| 3 | Kolejność: **od najczęściej używanych** (jedna talia według frekwencji, nie ścieżka tematyczna). |
| 4 | **30 nowych słówek dziennie** + powtórki. Ok. 1 h nauki dziennie, w tym 45 min w aucie. |
| 5 | **Tryb Auto** — całkowicie bez rąk, w obie strony (PL/EN → PT i PT → PL/EN), apka sama ocenia odpowiedź z mowy. |
| 6 | Lektor PT: **nagrania z ElevenLabs**, **głos z Nordeste** (nie neutralny z São Paulo), wygenerowane raz i dołączone do apki jako pliki MP3. **Klucz ElevenLabs Radek doda później** — do tego czasu apka działa na głosie systemowym iOS jako tymczasowym zastępniku (oznaczonym w ustawieniach „lektor tymczasowy”). |
| 7 | **Przykładowe zdanie** przy każdym słówku, z lektorem — **przełącznik** wł./wył. |
| 8 | **Wymowa zapisana po polsku** na kartach, **w wersji z Natal / Nordeste** (np. *dia* → „DI-a”, *festa* → „FESZ-ta”), nie z São Paulo. |
| 9 | Własne słówka: **na razie nie** (pracujemy na bazie 1000). Architektura ma to umożliwić później. |
| 10 | **Bez grywalizacji** — bez punktów, serii, rankingów. Tylko spokojny licznik opanowanych słówek. |
| 11 | Hosting: **GitHub Pages** (konto Radka). Klucz ElevenLabs **nigdy** w repo. |
| 12 | Przed jazdą jedno stuknięcie **„Start”**, dalej wszystko głosem. |
| 13 | Czas na odpowiedź w aucie: **~4 s** (ustawialne). Brak odpowiedzi → apka podaje odpowiedź, słówko wraca później. |
| 14 | **Apka prowadzi** — codzienny plan układa sama (powtórki → nowe → dryle → dialog). Tryb Auto to wersja „ograniczona” tego planu. |
| 15 | Sytuacje: **wszystko po trochu** (znajomi, bar, plaża, jedzenie, zakupy, rodzina, randki, transport, praca). |
| 16 | Ocena wymowy: **łagodna, próg ~70%** podobieństwa. |
| 17 | Kopia zapasowa: **przypomnienie raz w tygodniu** + przycisk eksportu/importu pliku (iCloud Drive / Pliki). Bez automatycznej synchronizacji. |
| 18 | Urządzenia: **iPhone** (ekran główny) i **Mac** (przeglądarka). |
| 19 | Wygląd: **mocno brazylijski, kolorowy, prosty**. |
| 20 | Język interfejsu: **polski**. |

---

## 2. Ekrany

### 2.1 Start („Hoje” — Dzisiaj)
- Powitanie po portugalsku (zmienne: „Oi, Radek! Bora estudar?” + wymowa).
- Duży przycisk **„Plan na dziś”** (prowadzi przez cały plan dnia, patrz METODYKA.md).
- Duży przycisk **„Tryb Auto 🚗”**.
- Mniejsze: Fiszki, Lekcje, Ustawienia.
- Licznik: „Opanowane: 214 / 1000” + pasek. Nic więcej (bez serii, punktów).
- Baner przypomnienia o kopii (jeśli ostatnia > 7 dni temu).

### 2.2 Fiszki (styl „Tinder”)
- Karta na środku. **Przód** (domyślnie): polski + angielski obok siebie, np. „dziękuję · thank you”.
- **Stuknięcie** = obrót karty → portugalski (duży), wymowa po polsku, 🔊 auto-odtworzenie nagrania, przykładowe zdanie (jeśli włączone) z 🔊 i tłumaczeniem.
- **Przesunięcie w prawo** = „Wiedziałem” (zielone, „Sabia!”). **W lewo** = „Nie wiedziałem” (koralowe, „Não sabia”).
- Alternatywnie przyciski ✓ / ✗ pod kartą (dla Maca i klawiatury: ← / →, spacja = obróć, R = odtwórz ponownie).
- Opcjonalny przycisk 🎤 „Powiedz” — mówisz słowo po PT, apka ocenia wymowę (próg 70%), pokazuje co usłyszała.
- **Kierunek** (ustawienie): PL+EN → PT (domyślnie) | PT → PL+EN | mieszany.
- Swipe ma działać płynnie na dotyku i na myszce; animacja odchylenia i koloru przy przeciąganiu.

### 2.3 Tryb Auto 🚗 (najważniejszy)
Szczegóły w sekcji 4.

### 2.4 Lekcje
- Lista lekcji-dialogów (sytuacje z Natal), odblokowywane wraz z postępem słownictwa (lekcja używa głównie już poznanych słów — zasada i+1).
- Lekcja = dialog (audio linijka po linijce) → shadowing → odgrywanie ról (apka mówi kwestie A, ty odpowiadasz jako B) → dryl wzorca z lekcji.

### 2.5 Ustawienia
- Kierunek fiszek; przykładowe zdania wł./wył.; wymowa po polsku wł./wył.
- Tryb Auto: czas na odpowiedź (3–8 s, domyślnie 4), kierunek (PL/EN→PT, PT→PL/EN, mieszany), czy czytać angielski, tempo lektora PL/EN.
- Liczba nowych słówek dziennie (domyślnie 30).
- Limit powtórek dziennie (domyślnie 120; najwyższa pozycja = bez limitu). Gdy czeka dużo powtórek, nowych jest mniej.
- Próg oceny wymowy (domyślnie 70%).
- **Kopia zapasowa**: „Eksportuj postępy” (plik `.json`, przez arkusz udostępniania → Zapisz w Plikach / iCloud Drive), „Wczytaj postępy” (wybór pliku), data ostatniej kopii.
- „Test dźwięku i mikrofonu” (strona diagnostyczna, patrz 6.2).

---

## 3. Dane

### 3.1 Słownictwo — `public/data/words.json`
Tablica 1000 obiektów, posortowana po `rank`. Schemat:

```json
{
  "id": "w0001",
  "rank": 1,
  "pt": "oi",
  "pl": "cześć",
  "en": "hi",
  "pron_pl": "oj",
  "kind": "word | phrase",
  "region": "geral | nordeste | natal",
  "topic": "powitania",
  "accept_pt": ["oi"],
  "accept_pl": ["cześć", "hej", "siema"],
  "accept_en": ["hi", "hello", "hey"],
  "ex_pt": "Oi, tudo bem?",
  "ex_pl": "Cześć, wszystko dobrze?",
  "ex_en": "Hi, how are you?",
  "ex_pron_pl": "oj, TU-du bẽj?",
  "note": "W Natal często: „Oxe, tudo bom?”",
  "audio": "audio/w/w0001.mp3",
  "ex_audio": "audio/e/w0001.mp3"
}
```

Zasady treści: patrz `docs/SLOWNICTWO-BRIEF.md`.

### 3.2 Lekcje — `public/data/lessons.json`
~40 lekcji. Każda: `id`, `title_pl`, `situation` (np. „Na plaży w Ponta Negra”), `requires_rank` (od którego słówka się odblokowuje), `lines[]` (`speaker`, `pt`, `pl`, `pron_pl`, `audio`), `pattern` (wzorzec do dryla, np. `Eu quero ___`), `drill[]` (5–8 podstawień: podpowiedź PL → oczekiwane PT + audio).

### 3.3 Postępy — lokalnie w przeglądarce
- IndexedDB (lub localStorage przez prostą warstwę), wywołać `navigator.storage.persist()`.
- Na słówko: stan SRS (FSRS: stability, difficulty, due, reps, lapses, last_review), osobno dla kierunków `pl→pt` i `pt→pl`.
- Status „opanowane” = interwał ≥ 21 dni w obu kierunkach (do licznika).
- Historia dni (data, minuty, ile nowych, ile powtórek) — tylko do planowania i powtórki co 5. dzień, **nie** pokazywać jako seria.
- `lastBackupAt`, ustawienia.
- **Eksport/import**: jeden plik JSON z wersją schematu (`schemaVersion`), import z walidacją i potwierdzeniem („zastąpi obecne postępy”). Nazwa pliku: `papo-potiguar-kopia-RRRR-MM-DD.json`.

---

## 4. Tryb Auto 🚗 — szczegóły

**Zasada: po stuknięciu „Start” żadnego dotykania telefonu.**

### 4.1 Start
1. Ekran z jednym gigantycznym przyciskiem **„Start”** (to stuknięcie odblokowuje dźwięk na iOS i prosi o mikrofon).
2. Włącz **Screen Wake Lock** (`navigator.wakeLock.request('screen')`), żeby ekran się nie wygaszał. Jeśli niedostępny — komunikat: „Ustaw Autoblokadę na Nigdy na czas jazdy”.
3. Lektor: „Bora! Começamos.” i krótki opis sesji.

### 4.2 Pętla jednego słówka (styl Pimsleura)
Kierunek **PL/EN → PT**:
1. Lektor PL (głos iOS `pl-PL`) czyta: „dziękuję”, potem EN (głos `en-US`): „thank you” (EN można wyłączyć).
2. Krótki sygnał „bip” = twoja kolej.
3. Nasłuch `pt-BR` przez **4 s** (po wykryciu mowy okno wydłuża się do ~6 s, żeby nie ucinać).
4. Ocena: normalizacja (małe litery, bez akcentów i interpunkcji) → podobieństwo (Levenshtein / najlepsze z `accept_pt`) **≥ 70%** = dobrze.
5. Informacja zwrotna: krótki dźwięk ✓ lub ✗, potem **zawsze** nagranie PT z ElevenLabs („obrigado”).
6. Shadowing: chwila ciszy (~2 s) na powtórzenie za lektorem (bez oceniania).
7. Jeśli włączone zdania: zdanie przykładowe PT (nagranie) + PL.
8. Zapis do SRS automatycznie (dobrze → „Good”, źle/cisza → „Again”).

Kierunek **PT → PL/EN**: lektor PT (nagranie) → bip → nasłuch `pl-PL` (akceptuje też odpowiedź po angielsku: drugi nasłuch `en-US` albo porównanie z `accept_en`, jeśli rozpoznawanie PL zwróci tekst EN) → ocena → lektor podaje poprawne PL/EN.

Kierunek **mieszany**: na zmianę.

### 4.3 Komendy głosowe (rozpoznawane w każdym momencie nasłuchu)
- „pauza” / „stop” — wstrzymaj (wznowienie: „dalej” — jeśli rozpoznawanie ciągłe nie jest możliwe, wznowienie stuknięciem w gigantyczny przycisk, ale **tylko na postoju**).
- „powtórz” — powtórz ostatnie nagranie.
- „nie wiem” / „não sei” — od razu podaj odpowiedź.
- „koniec” — podsumuj sesję głosem i zakończ.

### 4.4 Ułożenie sesji w aucie (~45 min)
Apka sama układa: powtórki należne → 30 nowych w porcjach po 10 (najpierw usłysz PT + znaczenie, potem od razu odpytanie w stylu Pimsleura, z odstępami rosnącymi w obrębie sesji: po ~30 s, ~2 min, ~10 min) → krótki dryl wzorców (głosem) → na koniec powtórka trudnych z dziś. Lektor co ~10 min mówi: „Mais dez minutos. Tá indo bem!”.

### 4.5 Ekran podczas jazdy
- Ciemny motyw, wielkie litery, minimum informacji (aktualne słowo, pasek, ikona mikrofonu pulsująca podczas nasłuchu).
- Nic nie wymaga patrzenia — wszystko jest powiedziane głosem.

### 4.6 Plan awaryjny (WAŻNE — iOS)
Rozpoznawanie mowy (`webkitSpeechRecognition`) w apce dodanej do ekranu głównego iPhone'a historycznie **nie działało**, a w zwykłym Safari działa. Wymagania:
- Wykrywanie funkcji i realny test przy starcie (nie tylko `'webkitSpeechRecognition' in window`).
- Jeśli rozpoznawanie nie działa w trybie ekranu głównego → komunikat: „Na iPhonie otwórz tryb Auto w Safari” + przycisk otwierający ten sam adres w Safari.
- **Tryb słuchania** (zawsze dostępny): jak wyżej, ale bez oceniania — pauza na odpowiedź, potem poprawna odpowiedź. Postęp zapisuje się wtedy tylko jako „przesłuchane”, nie zmienia ocen SRS.
- Rozpoznawanie wymaga włączonego **Siri i dyktowania** w ustawieniach iPhone'a — pokazać to w teście dźwięku.

---

## 5. Wygląd

- **Paleta „Brasil + Natal”**: zieleń flagi `#009C3B`, żółć `#FFDF00`, granat `#002776`, turkus oceanu Ponta Negra `#00A6A6`, piasek wydm `#F4E4C1`, koral (błąd) `#FF6B5B`, biel.
- Jasny motyw na co dzień (piasek + turkus + zieleń), ciemny (granat) w Trybie Auto i nocą (`prefers-color-scheme`).
- Fonty systemowe (SF Pro na Apple), duże, zaokrąglone przyciski, dużo powietrza. Prostota > ozdobniki.
- Akcenty z Natal: drobne ilustracje SVG (słońce, fala, wydma, Morro do Careca) — lekkie, własne, bez cudzych logo.
- Mobile-first, ale wygodnie na Macu (karta wycentrowana, skróty klawiszowe).
- Dostępność: kontrast WCAG AA, obsługa VoiceOver dla przycisków.

---

## 6. Technika

### 6.1 Stos
- **Vite + TypeScript**, bez ciężkiego frameworka (lub Preact, jeśli wygodniej). Statyczna strona.
- **PWA**: `manifest.webmanifest` (nazwa „Papo Potiguar”, ikony 180/192/512, `display: standalone`, kolor motywu), **service worker** (cache aplikacji i danych; nagrania MP3 cache'owane leniwie przy pierwszym odtworzeniu + przycisk „Pobierz wszystkie nagrania offline”).
- **SRS**: biblioteka `ts-fsrs` (algorytm FSRS).
- **Mowa → tekst**: Web Speech API (`webkitSpeechRecognition`), języki `pt-BR`, `pl-PL`, `en-US`.
- **Tekst → mowa PL/EN**: `speechSynthesis` z głosami iOS (preferuj głosy „Enhanced/Premium” jeśli zainstalowane).
- **Tekst → mowa PT**: pliki MP3 z ElevenLabs w `public/audio/`.
- Deploy: **GitHub Pages** przez GitHub Actions (build Vite → Pages). Ścieżka bazowa `/<nazwa-repo>/`.

### 6.2 Strona diagnostyczna `/#/test`
Przyciski: odtwórz MP3, przeczytaj PL głosem iOS, przeczytaj EN, nasłuchaj `pt-BR` (pokaż wynik), nasłuchaj `pl-PL`, Wake Lock, informacja czy apka działa jako „standalone” (ekran główny) czy w Safari. **Budowana i wdrażana jako pierwsza** — Radek testuje ją na iPhonie (w Safari i z ekranu głównego, także przez Bluetooth w aucie) zanim powstanie reszta.

### 6.3 Generowanie nagrań — `scripts/generate-audio.mjs` (GOTOWY, z bezpiecznikami — patrz `BUDZET.md`)
- Czyta `.env`: `ELEVENLABS_API_KEY`, `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID` (sprawdzić w aktualnej dokumentacji ElevenLabs najlepszy model dla `pt`; ustawić `language_code: "pt"` jeśli model to obsługuje).
- `--dry-run`: liczy znaki do wygenerowania i pokazuje koszt w kredytach **przed** wydaniem czegokolwiek.
- `--sample 10`: generuje 10 próbek (słowa + zdania, w tym slang z Natal) do odsłuchu i akceptacji głosu.
- Tryb pełny: wznawialny (pomija istniejące pliki), z limitem równoległości i ponawianiem przy błędach 429/5xx, zapisuje MP3 (np. 64–96 kbps mono) do `public/audio/w/`, `public/audio/e/`, `public/audio/l/` (lekcje), `public/audio/d/` (dryle).
- Stałe ustawienia głosu (stability/similarity) zapisane w skrypcie, żeby całość brzmiała spójnie.
- **Klucz tylko w `.env` lokalnie** (`.env` w `.gitignore`). Klucz nie trafia do kodu przeglądarki ani do repo.

### 6.4 Bezpieczeństwo i prywatność
- Repo publiczne (GitHub Pages na darmowym koncie) — w repo są tylko słownictwo, kod i nagrania. Postępy zostają na urządzeniu.
- Żadnych zewnętrznych skryptów analitycznych.
- **Budżet: maks. 30 USD na usługę, zero płatnych wywołań z przeglądarki, bezpieczniki anty-pętli** — szczegóły w `BUDZET.md` i `CLAUDE.md` (punkty 8–14).

---

## 7. Kryteria gotowości (Definition of Done)

- [ ] Strona `/#/test` działa na iPhonie; znany wynik: w którym trybie (Safari / ekran główny) działa rozpoznawanie mowy.
- [ ] 1000 słówek w `words.json`, zwalidowane skryptem (`npm run validate`: unikalne id, komplet pól, rank 1–1000, ~30% `nordeste|natal`).
- [ ] ~40 lekcji w `lessons.json`.
- [ ] Wszystkie nagrania wygenerowane i odtwarzają się.
- [ ] Fiszki: tap = obrót, swipe prawo/lewo, przyciski, klawiatura na Macu, oba kierunki, przełącznik zdań.
- [ ] Tryb Auto: przejście 15 min bez dotykania ekranu, oba kierunki, ocena 70%, komendy głosowe, Wake Lock, plan awaryjny.
- [ ] Plan dnia prowadzi przez wszystkie etapy; co 5. dzień powtórka zamiast nowych.
- [ ] Eksport → import na drugim urządzeniu odtwarza identyczne postępy. Przypomnienie po 7 dniach.
- [ ] Działa offline po pierwszym pobraniu.
- [ ] Wdrożone na GitHub Pages, dodane do ekranu głównego iPhone'a z ikoną „Papo Potiguar”.
