# Budżet i bezpieczniki — max 30 USD na każdą usługę

Zasada: **żadna usługa nie może kosztować więcej niż 30 USD**, a nic w projekcie nie może się zapętlić i wydawać w kółko.
Najpewniejsze są limity ustawione **na samych kontach**, bo działają niezależnie od kodu. Kod i Claude Code to druga linia obrony.

## 1. ElevenLabs (jedyna usługa, która realnie kosztuje)

**Na koncie (ustaw ręcznie, 3 min):**
- [ ] **Limit kredytów na kluczu API**: elevenlabs.io → Settings → API Keys → przy kluczu dla Papo Potiguar ustaw **limit kredytów (credit quota) = 100 000**. Po jego wyczerpaniu ElevenLabs odrzuca kolejne zapytania z tego klucza.
- [ ] **Zakres klucza**: tylko *Text to Speech* + odczyt *Voices* + odczyt *User* (do sprawdzania kredytów). Reszta: brak dostępu.
- [ ] **Plan za max 30 USD/mies.** (najtańszy, który daje dostęp do głosów z Voice Library przez API; po nagraniu wszystkiego zrezygnuj z subskrypcji).
- [ ] **Usage-based billing WYŁĄCZONE** i **bez doładowań Pay As You Go** powyżej 30 USD. Wtedy po wyczerpaniu kredytów z planu nic się nie dolicza.

**W kodzie (już zrobione, `scripts/generate-audio.mjs`):**
- budżet projektu `ELEVENLABS_BUDGET_CHARS` (domyślnie 100 000 znaków) zapisywany w `budget/elevenlabs-ledger.json` (w repo, więc działa też między sesjami w chmurze); po osiągnięciu — stop,
- w chmurze klucz jest **network secretem** — dokleja go proxy, w sesji Claude go nie ma (`CHMURA.md`),
- przed startem sprawdza kredyty na koncie,
- nigdy nie generuje drugi raz pliku, który już istnieje,
- maks. 3 próby na nagranie; zły klucz / brak kredytów / zły głos = natychmiastowy stop,
- 5 nieudanych nagrań z rzędu = stop; limit liczby zapytań i 60 min na uruchomienie,
- tylko jedno uruchomienie naraz,
- pełne generowanie wymaga `--all --confirm` (czyli Twojej zgody).

**Apka w telefonie nie łączy się z ElevenLabs wcale** — odtwarza gotowe pliki MP3. Zero kosztów w trakcie nauki, zero ryzyka pętli.

## 2. GitHub (cel 0 USD, twardy limit 10 USD)
Publiczne repo + GitHub Pages + Actions na standardowych maszynach = darmowe.
- [ ] github.com → Settings → **Billing and licensing → Budgets and alerts** → nowy budżet na konto/organizację **appoptify**: **10 USD** (albo 0 USD) z zaznaczonym **„Stop usage when budget limit is reached”** + alerty e-mail. Repo jest w organizacji appoptify — budżet ustaw tam, gdzie jest rozliczana.
- [ ] Najprościej: **brak karty płatniczej na koncie GitHub** — wtedy po darmowym limicie wszystko się po prostu zatrzymuje.

**W kodzie (już zrobione, `.github/workflows/deploy.yml`):** jedyny workflow; standardowy darmowy runner; limit 10 min na deploy; brak równoległych uruchomień; brak harmonogramu (cron); zmiany w samych dokumentach nie uruchamiają deployu; workflow nic nie pushuje, więc nie może wywołać sam siebie. Testy nie idą przez Actions — Claude Code robi je u siebie.

## 3. Claude / Claude Code
- Jeśli logujesz się do Claude Code **kontem Claude (Pro/Max)** — płacisz stały abonament, Claude Code nie dolicza nic sam z siebie. Sprawdź w ustawieniach konta Claude (rozliczenia / użycie), czy **dodatkowe płatne użycie** jest wyłączone albo ma limit **30 USD**.
- Jeśli używasz **klucza API z Claude Console** — ustaw w Console **limit wydatków workspace na 30 USD/mies.**

**W projekcie (już zrobione, `.claude/settings.json` + `CLAUDE.md`):**
- Claude Code **nie może czytać ani zmieniać `.env`** (klucze) ani rejestru budżetu `budget/`,
- **pyta o zgodę** przed: uruchomieniem skryptu nagrań, zmianą skryptu nagrań i workflow, `git push`, poleceniami `gh`, `curl`/`wget`,
- ma zakaz: force-push, usuwania repo, publikowania paczek npm, `sudo`, `rm -rf`,
- zasada w CLAUDE.md: **ten sam problem max 3 próby, potem stop i pytanie do Ciebie**; żadnych nieskończonych pętli, procesy w tle zawsze z limitem czasu,
- **strażnik pętli** (`.claude/hooks/loop-guard.mjs`, uruchamiany automatycznie przed każdym poleceniem) twardo blokuje: to samo polecenie 5× w krótkim czasie, ponad 20 pushy na sesję, ponad 3 ręczne uruchomienia workflow, ponad 6 uruchomień nagrań, ponad 400 poleceń na sesję,
- push na `main` tylko na koniec fazy; maks. 3 nieudane deploye z rzędu → stop.

## 4. Inne
- Node.js, Homebrew, GitHub CLI, Vite — darmowe.
- Żadnych innych płatnych usług w projekcie. Dodanie jakiejkolwiek wymaga Twojej zgody (zasada w CLAUDE.md).
