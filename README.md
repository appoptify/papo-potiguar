# Papo Potiguar

Apka do nauki portugalskiego brazylijskiego z Natal: fiszki „jak Tinder”, Tryb Auto bez rąk, lekcje-dialogi, lektor z Nordeste (ElevenLabs).

**Apka:** https://appoptify.github.io/papo-potiguar/ (na iPhonie: Safari → Udostępnij → „Do ekranu początkowego”). Diagnostyka dźwięku i mikrofonu: `#/test`.

**Start w chmurze (polecane):** `CHMURA.md` — praca z przeglądarki/telefonu na claude.ai/code.
**Start lokalnie na Macu:** `bash setup.sh` (szczegóły: `KROK-PO-KROKU.md`).

| Plik | Po co |
|---|---|
| `CHMURA.md` | Praca w chmurze: repo, środowisko, sekret ElevenLabs. |
| `KROK-PO-KROKU.md` | **Zacznij tutaj.** Co przygotować i jak odpalić. |
| `setup.sh` | Automatyczna instalacja na Macu + start Claude Code. |
| `BUDZET.md` | Limity max 30 USD na usługę i bezpieczniki anty-pętli. |
| `PROMPT-START.md` | Prompt startowy (setup.sh wkleja go sam). |
| `CLAUDE.md` | Stałe zasady projektu dla Claude Code. |
| `.claude/settings.json` | Blokady dla Claude Code: klucze, budżet, zgoda przed wydatkami. |
| `scripts/generate-audio.mjs` | Gotowy skrypt nagrań ElevenLabs z bezpiecznikami kosztów. |
| `.github/workflows/deploy.yml` | Deploy na GitHub Pages z limitem czasu. |
| `docs/SPEC.md` | Pełna specyfikacja apki. |
| `docs/METODYKA.md` | Jak apka uczy (Pimsleur, FSI/DLI, FSRS, shadowing). |
| `docs/SLOWNICTWO-BRIEF.md` | Jak powstaje 1000 słówek i lekcje. |
| `TRYB-AUTO-Z-CLAUDE.md` | Przepytywanie głosowe w aucie w projekcie „Portugalski”. |
| `.env.example` | Szablon kluczy (setup.sh tworzy `.env` sam). |
| `docs/DECYZJE.md` | Decyzje podjęte w trakcie budowy. |
| `docs/RAPORT-NOCNY.md` | Raport z nocnej budowy + checklista testów na iPhonie. |
| `data/words/` | Źródło 1000 słówek (partie po 100) → `public/data/words.json`. |
| `src/` | Kod apki (Vite + TypeScript). |
