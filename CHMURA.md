# Papo Potiguar w chmurze — tutorial

Repo: **github.com/appoptify/papo-potiguar** (publiczne). Paczkę startową wgrywa Claude po Kroku 0.
Apka po wdrożeniu: **https://appoptify.github.io/papo-potiguar/**

Pracujesz z przeglądarki (claude.ai/code) albo z telefonu (aplikacja Claude → zakładka **Code**). Nic nie instalujesz na Macu.

---

## Krok 0 — Dostęp Claude do repo (1 min)
Otwórz **github.com/apps/claude/installations/select_target** → wybierz **appoptify** → **Configure** → **Repository access** → dodaj **papo-potiguar** (albo „All repositories”) → **Save**.
Bez tego ani ja, ani sesje w chmurze nie mogą wysyłać zmian do repo.

## Krok 1 — GitHub Pages (1 min)
github.com/appoptify/papo-potiguar → **Settings** → **Pages** → **Source: GitHub Actions**. Nic więcej tam nie ustawiasz.

## Krok 2 — Budżet GitHuba (2 min)
github.com → Twoje zdjęcie → **Organizations → appoptify → Settings → Billing and licensing → Budgets and alerts** → **New budget**:
- zakres: cała organizacja (lub produkt **Actions**), kwota **10 USD**,
- zaznacz **Stop usage when budget limit is reached** + alerty e-mail.

Publiczne repo na standardowym runnerze i tak nie powinno nic kosztować. Ten budżet to tylko pas bezpieczeństwa.

## Krok 3 — Środowisko w chmurze, na razie BEZ klucza (3 min)
claude.ai/code → na ekranie nowej sesji, pod polem wiadomości, pierwszy przełącznik (środowisko) → **New environment**:
- **Name**: `Papo Potiguar`
- **Network access**: **Limited**, zaznaczone **Allow package managers**. W **Allowed domains** wpisz:
  ```
  elevenlabs.io
  *.elevenlabs.io
  ```
- **Environment variables**:
  ```
  ELEVENLABS_KEY_VIA_PROXY=1
  ELEVENLABS_VOICE_ID=
  ELEVENLABS_MODEL_ID=
  ELEVENLABS_LANGUAGE_CODE=
  ELEVENLABS_BUDGET_CHARS=100000
  ```
- **Add environment**.

## Krok 4 — Start budowy
1. claude.ai/code → wybierz repo **appoptify/papo-potiguar** i środowisko **Papo Potiguar**.
2. Tryb uprawnień (lista przy polu wiadomości): taki, w którym Claude edytuje pliki bez pytania (np. **Accept edits**). O wydatki, pushe i polecenia sieciowe i tak zapyta.
3. Wklej prompt z pliku `PROMPT-START.md` (wszystko pod linią `---`).
4. Claude buduje fazami 0 → 1 → 2 → 3 → 4 → 6 (Fazę 5, czyli nagrania, pomija do czasu dodania klucza). Po każdej fazie robi push na `main`, GitHub sam wdraża apkę, a Ty testujesz na iPhonie.

Do sesji wracasz z dowolnego urządzenia. Długie fazy możesz zlecić i odejść od komputera.

**Do czasu dodania klucza** lektor portugalski to głos systemowy iPhone'a: tymczasowy i neutralny (z São Paulo). Zapis wymowy na kartach jest od początku natalski (np. *dia* → „DI-a”, *festa* → „FESZ-ta”).

---

## Później — dodanie klucza ElevenLabs i głosu z Nordeste (10 min)

1. **ElevenLabs** (elevenlabs.io):
   - plan za max 30 USD (głosy z Voice Library przez API wymagają płatnego planu), **usage-based billing wyłączone**,
   - **Voice Library** → język *Portuguese*, akcent *Brazilian* → szukaj: „Nordeste”, „nordestino”, „Natal”, „potiguar”, „Recife”, „Paraíba”, „Fortaleza”, „Alagoas” → odsłuchaj kilka, wybierz najbliższy Twoim znajomym z Natal → **Add to My Voices** → skopiuj **Voice ID**,
   - **Settings → API Keys → Create**: zakres tylko *Text to Speech* + *Voices* (odczyt) + *User* (odczyt), **limit kredytów (credit quota) 100 000** → skopiuj klucz.
2. **claude.ai/code** → środowisko **Papo Potiguar** → ikona ustawień:
   - **Environment variables** → wpisz `ELEVENLABS_VOICE_ID=…` → **Save changes**,
   - **Network secrets → Add secret**: **Allowed websites** `api.elevenlabs.io`; **Custom headers**: **Header name** `xi-api-key`, **Prefix** wyczyść, **Value** = klucz → **Add**.
     (Na planie Team/Enterprise krótszy formularz: **Host** `api.elevenlabs.io`, **Secret type** *Token*, **Header** `xi-api-key`, **Token** = klucz.)
3. Napisz w sesji (najlepiej nowej): **„Klucz ElevenLabs dodany, robimy Fazę 5.”** Claude:
   - sprawdzi w dokumentacji najlepszy model dla portugalskiego i powie, co wpisać w `ELEVENLABS_MODEL_ID`,
   - zrobi `--dry-run` (ile znaków, ile kredytów) i `--sample 10` do odsłuchu,
   - pełne nagrania dopiero po Twoim „OK”.

Klucz nigdy nie trafia do sesji, repo ani czatu: dokleja go proxy przy wysyłaniu zapytań do ElevenLabs.

---

## Bezpieczniki (szczegóły: `BUDZET.md`)
- **ElevenLabs**: limit kredytów na kluczu + budżet znaków w skrypcie (rejestr w repo, działa między sesjami) + stop po błędach + nagrania tylko za Twoją zgodą.
- **GitHub (max 10 USD)**: jeden workflow, darmowy runner, 10 min limitu, brak harmonogramu, dokumenty nie wywołują deployu, push na `main` tylko na koniec fazy, max 3 nieudane deploye z rzędu.
- **Pętle**: strażnik `.claude/hooks/loop-guard.mjs` blokuje to samo polecenie powtarzane 5× i nadmiar pushy/nagrań, a Claude ma wtedy zatrzymać się i zapytać Ciebie. Zasada: ten sam problem max 3 próby.
- **Claude**: sesje w chmurze liczą się do limitów Twojego planu, nie ma osobnych opłat za maszynę.
