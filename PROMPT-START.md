# Prompt startowy dla Claude Code

Skopiuj wszystko poniżej linii i wklej jako pierwszą wiadomość w Claude Code (w folderze projektu).

---

Cześć! Budujemy moją apkę do nauki portugalskiego brazylijskiego: **Papo Potiguar**. Mów do mnie po polsku.

Przeczytaj najpierw `CLAUDE.md`, `BUDZET.md`, `docs/SPEC.md`, `docs/METODYKA.md` i `docs/SLOWNICTWO-BRIEF.md`. Tam są wszystkie decyzje — trzymaj się ich. Klucz ElevenLabs: w chmurze dokleja go proxy (w sesji go nie ma), lokalnie jest w `.env` — nie czytaj go, nie commituj, nie wypisuj. Pilnuj zasad budżetu i anty-pętli z `CLAUDE.md`.

Pracuj fazami. Po każdej fazie zatrzymaj się, powiedz mi krótko co zrobiłeś i co mam sprawdzić.

**Faza 0 — fundamenty**
- Sprawdź, czy `.env` jest w `.gitignore`. Zainicjuj git, projekt Vite + TypeScript, strukturę folderów.
- Repo `papo-potiguar` już istnieje (pracujesz w nim) — nie twórz nowego. Sprawdź przez `gh api repos/{owner}/papo-potiguar/pages`, czy GitHub Pages jest włączone ze źródłem „GitHub Actions”; jeśli nie — napisz mi krok po kroku, co kliknąć. Workflow `.github/workflows/deploy.yml` już jest (z bezpiecznikami) — tylko go dopasuj, nie usuwaj bezpieczników.
- Zbuduj i wdroż **tylko stronę diagnostyczną `/#/test`** (SPEC 6.2) z manifestem PWA. Daj mi link i listę testów do zrobienia na iPhonie: w Safari i po dodaniu do ekranu głównego. Poczekaj na moje wyniki.

**Faza 1 — słownictwo**
- Wg `docs/SLOWNICTWO-BRIEF.md` wygeneruj `public/data/words.json` partiami po 100 + skrypt `npm run validate`.
- Po 2 pierwszych partiach pokaż mi 20 pozycji do akceptacji stylu, potem dokończ do 1000.

**Faza 2 — fiszki i postępy**
- Ekran Start, Fiszki (tap = obrót, swipe prawo/lewo, przyciski, klawiatura), oba kierunki, przełącznik zdań, FSRS (`ts-fsrs`), zapis w IndexedDB, eksport/import kopii, przypomnienie co 7 dni, Ustawienia.
- Na razie odtwarzanie PT przez głos systemowy jako tymczasowy zastępnik nagrań.

**Faza 3 — Tryb Auto**
- Wg SPEC 4 (pętla Pimsleura, oba kierunki, ocena 70%, komendy głosowe, Wake Lock, plan awaryjny wg wyników z Fazy 0, tryb słuchania).

**Faza 4 — plan dnia, lekcje, dryle**
- `public/data/lessons.json` (~40 lekcji) wg briefu, ekran Lekcji (dialog → shadowing → role → dryl), Plan dnia wg METODYKA.md (w tym co 5. dzień powtórka).

**Faza 5 — nagrania ElevenLabs** (⚠️ klucza jeszcze nie ma — pomiń tę fazę i przejdź do Fazy 6; wrócimy do niej, gdy napiszę, że klucz jest dodany)
- Skrypt `scripts/generate-audio.mjs` **już jest gotowy, z bezpiecznikami budżetu** (SPEC 6.3, BUDZET.md). Nie przepisuj go; jeśli dane wymagają zmiany ścieżek/pól — pokaż mi zmianę przed zapisem.
- Sprawdź w aktualnej dokumentacji ElevenLabs najlepszy model dla portugalskiego i powiedz mi, jaki `ELEVENLABS_MODEL_ID` (i ewentualnie `ELEVENLABS_LANGUAGE_CODE`) mam wpisać do zmiennych środowiska chmury (lokalnie: do `.env`) — sam do `.env` nie zaglądaj.
- Najpierw `--dry-run` (liczba znaków i budżet), potem `--sample 10` do odsłuchu. Pełne `--all --confirm` **dopiero po mojej zgodzie**.

**Faza 6 — szlif i wdrożenie**
- Wygląd wg SPEC 5 (mocno brazylijski, prosty), ikony, tryb offline, ciemny motyw w aucie.
- Przejdź listę „Kryteria gotowości” z SPEC 7 i zgłoś, co działa, a co nie.
- Wdroż i daj mi instrukcję dodania do ekranu głównego.

Po każdej fazie: commit + push na `main` (deploy na GitHub Pages), żebym mógł od razu testować na iPhonie.

Ważne: akcent i zapis wymowy mają być z **Natal / Nordeste**, nie z São Paulo (patrz `docs/SLOWNICTWO-BRIEF.md`).

Zaczynaj od Fazy 0.
