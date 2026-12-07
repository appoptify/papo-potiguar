#!/bin/bash
# ============================================================
#  Papo Potiguar — automatyczna instalacja na Macu
#  Uruchom w Terminalu:   bash setup.sh
#  Skrypt można odpalać wiele razy — pomija to, co już jest.
# ============================================================

set -u

# ---------- wygląd komunikatów ----------
G="\033[1;32m"; Y="\033[1;33m"; R="\033[1;31m"; B="\033[1;34m"; N="\033[0m"
ok()    { printf "${G}✓${N} %s\n" "$1"; }
info()  { printf "${B}→${N} %s\n" "$1"; }
warn()  { printf "${Y}!${N} %s\n" "$1"; }
fail()  { printf "${R}✗ %s${N}\n" "$1"; exit 1; }
krok()  { printf "\n${B}━━ %s ━━${N}\n" "$1"; }
pytaj() { # pytaj "Pytanie" domyślna -> zmienna ODP
  local q="$1" d="${2:-}"
  if [ -n "$d" ]; then printf "%s [%s]: " "$q" "$d"; else printf "%s: " "$q"; fi
  read -r ODP; [ -z "$ODP" ] && ODP="$d"
}
tak() { # tak "Pytanie?" -> 0 gdy t/T/tak
  printf "%s (t/n): " "$1"; read -r a
  case "$a" in t|T|tak|Tak|TAK|y|Y) return 0;; *) return 1;; esac
}

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"

printf "\n${G}🇧🇷  Papo Potiguar — instalacja${N}\n"
echo "Skrypt przygotuje wszystko na Macu i odpali Claude Code."
echo "Potrzebne: hasło do Maca (instalacja narzędzi), klucz API i Voice ID z ElevenLabs, login do GitHuba."

[ "$(uname)" = "Darwin" ] || fail "Ten skrypt jest dla macOS."

# ============================================================
krok "1/7  Narzędzia deweloperskie Apple (git)"
# ============================================================
if xcode-select -p >/dev/null 2>&1; then
  ok "Narzędzia Apple są zainstalowane"
else
  info "Instaluję Command Line Tools (pojawi się okienko — kliknij Zainstaluj)…"
  xcode-select --install >/dev/null 2>&1 || true
  printf "Gdy instalacja w okienku się skończy, naciśnij Enter… "; read -r _
  xcode-select -p >/dev/null 2>&1 || fail "Command Line Tools nadal nie są zainstalowane. Odpal skrypt ponownie po instalacji."
  ok "Command Line Tools gotowe"
fi

# ============================================================
krok "2/7  Homebrew, Node.js, GitHub CLI"
# ============================================================
if ! command -v brew >/dev/null 2>&1; then
  for p in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    [ -x "$p" ] && eval "$("$p" shellenv)"
  done
fi
if ! command -v brew >/dev/null 2>&1; then
  info "Instaluję Homebrew (poprosi o hasło do Maca)…"
  /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" || fail "Nie udało się zainstalować Homebrew."
  for p in /opt/homebrew/bin/brew /usr/local/bin/brew; do
    [ -x "$p" ] && eval "$("$p" shellenv)"
  done
  # żeby brew działał też w nowych oknach Terminala
  if ! grep -q "brew shellenv" "$HOME/.zprofile" 2>/dev/null; then
    echo "eval \"\$($(command -v brew) shellenv)\"" >> "$HOME/.zprofile"
  fi
fi
command -v brew >/dev/null 2>&1 || fail "Homebrew niedostępny."
ok "Homebrew $(brew --version | head -1 | awk '{print $2}')"

NODE_OK=0
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/v//' | cut -d. -f1)"
  [ "$NODE_MAJOR" -ge 20 ] 2>/dev/null && NODE_OK=1
fi
if [ "$NODE_OK" -eq 0 ]; then
  info "Instaluję Node.js…"
  brew install node || fail "Nie udało się zainstalować Node.js."
fi
ok "Node.js $(node -v)"

if ! command -v gh >/dev/null 2>&1; then
  info "Instaluję GitHub CLI…"
  brew install gh || fail "Nie udało się zainstalować GitHub CLI."
fi
ok "GitHub CLI $(gh --version | head -1 | awk '{print $3}')"

# ============================================================
krok "3/7  Claude Code"
# ============================================================
export PATH="$HOME/.local/bin:$PATH"
if ! command -v claude >/dev/null 2>&1; then
  info "Instaluję Claude Code (oficjalny instalator)…"
  curl -fsSL https://claude.ai/install.sh | bash || fail "Nie udało się zainstalować Claude Code."
  export PATH="$HOME/.local/bin:$PATH"
  if ! grep -q '.local/bin' "$HOME/.zshrc" 2>/dev/null; then
    echo 'export PATH="$HOME/.local/bin:$PATH"' >> "$HOME/.zshrc"
  fi
fi
command -v claude >/dev/null 2>&1 || fail "Claude Code niedostępny po instalacji. Otwórz nowe okno Terminala i odpal skrypt ponownie."
ok "Claude Code $(claude --version 2>/dev/null | head -1)"

# ============================================================
krok "4/7  Folder projektu"
# ============================================================
pytaj "Gdzie założyć projekt" "$HOME/Projekty/papo-potiguar"
TARGET="${ODP/#\~/$HOME}"
mkdir -p "$TARGET" || fail "Nie mogę utworzyć $TARGET"
TARGET="$(cd "$TARGET" && pwd)"
if [ "$TARGET" != "$SCRIPT_DIR" ]; then
  info "Kopiuję pliki paczki do $TARGET…"
  # nie nadpisuj istniejących plików (np. gdy Claude Code już coś zmienił)
  (cd "$SCRIPT_DIR" && find . -type f ! -name '.DS_Store' | while read -r f; do
     [ -e "$TARGET/$f" ] || { mkdir -p "$TARGET/$(dirname "$f")"; cp "$f" "$TARGET/$f"; }
   done)
fi
cd "$TARGET" || fail "Nie mogę wejść do $TARGET"
ok "Projekt w: $TARGET"

# ============================================================
krok "5/7  ElevenLabs (klucz i głos)"
# ============================================================
el_get() { # el_get ŚCIEŻKA -> JSON na stdout, kod HTTP w EL_CODE
  local tmp; tmp="$(mktemp)"
  EL_CODE="$(printf 'xi-api-key: %s\n' "$EL_KEY" | curl -s -o "$tmp" -w '%{http_code}' -H @- "https://api.elevenlabs.io$1")"
  cat "$tmp"; rm -f "$tmp"
}
json() { node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const o=JSON.parse(s);const v=process.argv[1].split(".").reduce((a,k)=>a==null?a:a[k],o);console.log(v==null?"":v)}catch(e){console.log("")}})' "$1"; }

EL_KEY=""; EL_VOICE=""; EL_MODEL=""; EL_LANG=""; EL_BUDGET=""
if [ -f .env ]; then
  EL_KEY="$(grep -E '^ELEVENLABS_API_KEY=' .env | cut -d= -f2-)"
  EL_VOICE="$(grep -E '^ELEVENLABS_VOICE_ID=' .env | cut -d= -f2-)"
  EL_MODEL="$(grep -E '^ELEVENLABS_MODEL_ID=' .env | cut -d= -f2-)"
  EL_LANG="$(grep -E '^ELEVENLABS_LANGUAGE_CODE=' .env | cut -d= -f2-)"
  EL_BUDGET="$(grep -E '^ELEVENLABS_BUDGET_CHARS=' .env | cut -d= -f2-)"
  case "$EL_KEY" in ""|wklej_*) EL_KEY="";; esac
  case "$EL_VOICE" in ""|wklej_*) EL_VOICE="";; esac
fi

if [ -n "$EL_KEY" ] && ! tak "Klucz ElevenLabs już jest w .env. Zostawić go?"; then EL_KEY=""; fi
while [ -z "$EL_KEY" ]; do
  printf "Wklej klucz API ElevenLabs (nie będzie widoczny) i Enter: "
  read -rs EL_KEY; echo
done

SUB="$(el_get /v1/user/subscription)"
if [ "$EL_CODE" = "200" ]; then
  TIER="$(echo "$SUB" | json tier)"
  USED="$(echo "$SUB" | json character_count)"
  LIMIT="$(echo "$SUB" | json character_limit)"
  LEFT=$(( ${LIMIT:-0} - ${USED:-0} ))
  ok "Klucz działa. Plan: $TIER, zostało ok. $LEFT znaków (kredytów) w tym okresie."
  [ "$TIER" = "free" ] && warn "Plan darmowy: głosy z Voice Library nie działają przez API. Na czas generowania weź najtańszy płatny plan."
  [ "$LEFT" -lt 90000 ] 2>/dev/null && warn "Apka potrzebuje szacunkowo 70–90 tys. znaków. Dokładnie policzy to skrypt nagrań przed generowaniem."
elif [ "$EL_CODE" = "401" ]; then
  warn "Klucz odrzucony albo bez uprawnienia do odczytu konta (User read). Jeśli klucz ma ograniczone uprawnienia, potrzebne jest przynajmniej: Text to Speech + Voices read."
  tak "Kontynuować mimo to?" || fail "Popraw klucz w ElevenLabs i odpal skrypt ponownie."
else
  warn "Nie udało się sprawdzić konta (HTTP $EL_CODE). Idę dalej."
fi

if [ -n "$EL_VOICE" ] && ! tak "Voice ID już jest w .env ($EL_VOICE). Zostawić?"; then EL_VOICE=""; fi
while [ -z "$EL_VOICE" ]; do
  pytaj "Wklej Voice ID wybranego głosu z Nordeste" ""
  EL_VOICE="$ODP"
done
VOICE="$(el_get "/v1/voices/$EL_VOICE")"
if [ "$EL_CODE" = "200" ]; then
  ok "Głos znaleziony: $(echo "$VOICE" | json name)"
else
  warn "Nie widzę tego głosu na Twoim koncie (HTTP $EL_CODE). Upewnij się, że dodałeś go do My Voices. Claude Code sprawdzi to jeszcze przy próbkach."
fi

echo
echo "Budżet bezpieczeństwa: skrypt nagrań nigdy nie zużyje więcej znaków niż ten limit"
echo "(apka potrzebuje ok. 70–90 tys.; 100 tys. zostawia zapas na poprawki)."
pytaj "Twardy budżet znaków ElevenLabs dla projektu" "${EL_BUDGET:-100000}"
case "$ODP" in ''|*[!0-9]*) EL_BUDGET=100000;; *) EL_BUDGET="$ODP";; esac

umask 077
cat > .env <<EOF
ELEVENLABS_API_KEY=$EL_KEY
ELEVENLABS_VOICE_ID=$EL_VOICE
ELEVENLABS_MODEL_ID=$EL_MODEL
ELEVENLABS_LANGUAGE_CODE=$EL_LANG
ELEVENLABS_BUDGET_CHARS=$EL_BUDGET
EOF
chmod 600 .env
ok ".env zapisany (tylko na tym Macu), budżet: $EL_BUDGET znaków"
umask 022

echo
warn "Ustaw jeszcze limity NA KONTACH (działają nawet gdyby kod zawiódł) — szczegóły w BUDZET.md:"
echo "   1) ElevenLabs → API Keys → przy tym kluczu: limit kredytów = $EL_BUDGET, zakres tylko Text to Speech + Voices + User (odczyt)"
echo "   2) ElevenLabs → wyłącz usage-based billing / bez doładowań ponad 30 USD"
echo "   3) GitHub → Billing → Budgets and alerts: 0 USD (max 30) + 'Stop usage when budget limit is reached'"
echo "   4) Claude: dodatkowe płatne użycie wyłączone albo limit 30 USD"
if tak "Otworzyć teraz te strony w przeglądarce?"; then
  open "https://elevenlabs.io/app/settings/api-keys" 2>/dev/null
  open "https://github.com/settings/billing" 2>/dev/null
fi
printf "Gdy ustawisz limity (albo zrobisz to później), naciśnij Enter… "; read -r _

# ============================================================
krok "6/7  Git i GitHub"
# ============================================================
[ -d .git ] || git init -q -b main
grep -qxF ".env" .gitignore 2>/dev/null || echo ".env" >> .gitignore
grep -qxF ".budget/" .gitignore 2>/dev/null || echo ".budget/" >> .gitignore
git check-ignore -q .env || fail ".env NIE jest ignorowany przez git — przerywam dla bezpieczeństwa."
chmod +x scripts/generate-audio.mjs 2>/dev/null || true
ok ".env jest chroniony przed wysłaniem do repo"

if [ -z "$(git config user.name 2>/dev/null)" ]; then
  pytaj "Twoje imię i nazwisko do commitów" "Radek"; git config --global user.name "$ODP"
fi
if [ -z "$(git config user.email 2>/dev/null)" ]; then
  pytaj "Twój e-mail z GitHuba (do commitów)" ""; [ -n "$ODP" ] && git config --global user.email "$ODP"
fi

if ! git rev-parse HEAD >/dev/null 2>&1; then
  git add -A && git commit -q -m "Paczka startowa Papo Potiguar (specyfikacja i briefy)" && ok "Pierwszy commit"
fi

if gh auth status >/dev/null 2>&1; then
  ok "Zalogowany do GitHuba jako $(gh api user -q .login 2>/dev/null)"
  # uprawnienie 'workflow' jest potrzebne, żeby wysłać plik deploy.yml
  if ! gh auth status 2>&1 | grep -q "workflow"; then
    info "Dodaję uprawnienie 'workflow' (potwierdź w przeglądarce)…"
    gh auth refresh --hostname github.com --scopes workflow || warn "Nie dodano uprawnienia 'workflow' — push pliku deploy.yml może się nie udać."
  fi
else
  info "Logowanie do GitHuba (otworzy się przeglądarka)…"
  gh auth login --hostname github.com --git-protocol https --web --scopes workflow || fail "Logowanie do GitHuba nie powiodło się."
fi
gh auth setup-git >/dev/null 2>&1 || true
GH_USER="$(gh api user -q .login 2>/dev/null)"

if git remote get-url origin >/dev/null 2>&1; then
  ok "Repo już podpięte: $(git remote get-url origin)"
elif gh repo view "$GH_USER/papo-potiguar" >/dev/null 2>&1; then
  git remote add origin "https://github.com/$GH_USER/papo-potiguar.git"
  ok "Podpiąłem istniejące repo $GH_USER/papo-potiguar"
else
  info "Tworzę publiczne repo $GH_USER/papo-potiguar (wymagane dla darmowego GitHub Pages)…"
  gh repo create papo-potiguar --public --source=. --remote=origin --push \
    --description "Papo Potiguar — moja apka do nauki portugalskiego z Natal" >/dev/null \
    && ok "Repo utworzone: https://github.com/$GH_USER/papo-potiguar" \
    || warn "Nie udało się utworzyć repo — Claude Code zrobi to w Fazie 0."
fi
git ls-files --error-unmatch .env >/dev/null 2>&1 && fail "UWAGA: .env jest w repo! Przerywam."

# ============================================================
krok "7/7  Start Claude Code"
# ============================================================
PROMPT="$(awk 'f{print} /^---$/{f=1}' PROMPT-START.md)"
[ -n "$PROMPT" ] || fail "Nie znalazłem promptu w PROMPT-START.md"
PROMPT="$PROMPT

(Info od skryptu setup.sh: narzędzia są zainstalowane, .env uzupełniony, repo GitHub: ${GH_USER:-?}/papo-potiguar — jeśli już istnieje, użyj go zamiast tworzyć nowe.)"

echo
echo "Claude Code może pytać o zgodę przy każdej zmianie pliku albo edytować pliki sam"
echo "(polecenia w Terminalu i tak będą wymagały Twojej zgody)."
MODE_ARGS=""
tak "Pozwolić mu edytować pliki bez pytania? (szybciej)" && MODE_ARGS="--permission-mode acceptEdits"

printf "\n${G}Wszystko gotowe! Odpalam Claude Code z promptem startowym…${N}\n"
echo "Przy pierwszym uruchomieniu Claude Code poprosi o zalogowanie do konta Claude."
echo "Później wracasz tak:  cd \"$TARGET\" && claude --continue"
sleep 2
# shellcheck disable=SC2086
exec claude $MODE_ARGS "$PROMPT"
