# Brief: talia 1000 słówek i zwrotów + lekcje

## 1. Zasady ogólne
- **1000 pozycji**, `rank` 1–1000, kolejność **od najczęściej używanych w mówionym brazylijskim**. Bazuj na listach frekwencji mówionego PT-BR (napisy filmowe / korpusy mowy), nie na tekstach pisanych.
- **~70% `geral`** (codzienny brazylijski), **~30% `nordeste` / `natal`**. Pozycje regionalne wplatane w całą listę (nie wszystkie na końcu) — co ~3–4 pozycja może być regionalna, z gęstością rosnącą po pierwszych ~150 (najpierw absolutne podstawy).
- Ok. **25–35% to zwroty** (`kind: "phrase"`), reszta pojedyncze słowa. Zwroty to gotowe kawałki do rozmowy: „tudo bem?”, „beleza”, „bora?”, „com certeza”, „não sei”, „quanto custa?”, „pode repetir?”, „fala devagar, por favor”.
- Czasowniki: na karcie forma, której realnie się używa w rozmowie (np. „quero — chcę”, „vamos / bora — chodźmy”), bezokolicznik w `note`. Bez tabel odmiany.
- **Rejestr potoczny, ale bez wulgaryzmów** w głównej talii. Słowa wulgarne/obraźliwe pomijamy; jeśli słowo regionalne bywa dwuznaczne — wyjaśnij w `note` albo pomiń.
- Tłumaczenia PL i EN krótkie i naturalne. `accept_pl` / `accept_en` / `accept_pt` zawierają rozsądne warianty (synonimy, formy bez/ze zaimkiem).

## 2. Wymowa po polsku (`pron_pl`, `ex_pron_pl`) — BAZA: NATAL / NORDESTE
Uczymy się mówić jak w Natal, nie jak w São Paulo czy Rio. Zapis jest taki, jak przeczytałby go Polak: sylaba akcentowana WIELKIMI literami, myślniki między sylabami w słowach dłuższych niż 1 sylaba.

**Cechy z Natal / Nordeste (stosuj zawsze):**
- *ti, di, te/de na końcu* **bez zmiękczenia**: dia → „DI-a” (nie „dżia”), noite → „NOJ-ti”, cidade → „si-DA-di”, tudo → „TU-du”. W Nordeste zmiękczenie „cz/dż” to cecha typowa dla akcentu z południowego wschodu Brazylii, w RN występuje tylko zmiennie (np. przy dyftongach: doido bywa „DOJ-dżu”). Takie warianty dopisuj w `note`.
- *s* przed *t, d* (i często *n, l*) → **„sz/ż”**: gosto → „GOSZ-tu”, festa → „FESZ-ta”, desde → „DEŻ-di”, mesmo nie (przed *m* zwykłe „z”: „MEZ-mu”). W pozostałych pozycjach końcowe *s* → „s” (mais → „majs”).
- Samogłoski **przed akcentem nie są ściszane**, wymawiaj je pełno i otwarcie: Recife → „he-SI-fi”, melhor → „me-LIOH”, morar → „mo-RAH”. Polskie „e” i „o” są otwarte, więc pisz je zwyczajnie. **Nigdy nie używaj „ó”**, bo Polak przeczyta je jako „u”.
- *r* na początku słowa i *rr* → „h” (rua → „HU-a”, carro → „KA-hu”). *r* na końcu sylaby → „h”, a na końcu słowa często zanika: falar → „fa-LA”, w `pron_pl` zapisuj „fa-LA(h)”.

**Reszta (jak w całej Brazylii):**
- końcowe nieakcentowane *o* → „u”, *e* → „i” (obrigado → „o-bri-GA-du”, leite → „LEJ-ti”)
- nosówki: *ão* → „ãu” (não → „nãu”, pão → „pãu”), *em/ém* na końcu → „ẽj” (bem → „bẽj”, também → „tã-BẼJ”), *im* → „ĩ”, *om/on* → „õ”, *um* → „ũ”. Tylda = przez nos. Trzymaj się tego zapisu konsekwentnie.
- *lh* → „li” (trabalho → „tra-BA-liu”), *nh* → „ni” (amanhã → „a-ma-NIÃ”)
- *ch, x* → „sz”, *j, g(e/i)* → „ż”, *ç / ss* → „s”, *s* między samogłoskami → „z”, *qu(e/i)* → „k”
- *l* na końcu sylaby → „ł” (Brasil → „bra-ZIŁ”, mal → „MAŁ”)

Przykłady kontrolne: „Oxe, tudo bom?” → „O-szi, TU-du bõ?” · „Bora pra festa?” → „BO-ra pra FESZ-ta?” · „Bom dia!” → „bõ DI-a!” · „Tá massa, visse?” → „ta MA-sa, VI-si?”
Gdy nie masz pewności co do lokalnej wymowy, dopisz w `note`: „(do weryfikacji ze znajomymi z Natal)”. Nie wymyślaj pewników.

## 3. Pula regionalna (Natal / RN / Nordeste) — przykłady na start
Użyj tych (i podobnych, sprawdzonych) jako zasiewu 30%:
- **Tożsamość**: potiguar (mieszkaniec RN; potocznie „zjadacz krewetek”), nordestino, natalense, Rio Grande do Norte
- **Wykrzyknienia/slang**: oxe / oxente, vixe / vixe Maria, eita, arretado, massa / tá massa, visse?, abestado, aperreado, mangar (de alguém), pirangueiro, botar boneco, cabra (da peste), painho / mainha, brocado (głodny), pantim, avexado (w pośpiechu)
- **Jedzenie**: camarão, ginga com tapioca, tapioca, macaxeira, jerimum, carne de sol, manteiga da terra, cuscuz, queijo coalho, caju / cajuína, água de coco, peixe frito, paçoca (wersja z Nordeste), feijão verde
- **Plaża i miejsca**: praia, Ponta Negra, Morro do Careca, dunas, Genipabu, buggy (com ou sem emoção?), jangada, piscinas naturais, maré (alta/baixa), barraca de praia, protetor solar, sol forte
- **Życie i zabawa**: forró, São João, vaquejada, festa, rolê, bora pro rolê?, barzinho, gelada (zimne piwo)
- **Transport**: ônibus, Uber, moto, buggy, ponte Newton Navarro

## 4. Zdania przykładowe (`ex_pt`)
- 4–9 słów, naturalna mowa, **głównie słowa o niższym `rank`** (już poznane) + bieżące słowo (i+1).
- Sytuacje „wszystko po trochu”: znajomi, bar, plaża, jedzenie, zakupy, rodzina, randki, transport, praca, telefon/WhatsApp.
- Często osadzone w Natal („Bora pra Ponta Negra amanhã?”).

## 5. Lekcje (`lessons.json`, ~40 szt.)
- Każda lekcja odblokowuje się po `requires_rank` (np. lekcja 1 po 25 słowach, potem co ~25).
- Dialog 6–10 kwestii, 2 osoby, sytuacja z Natal; >90% słów z zakresu ≤ `requires_rank`.
- Wzorzec do dryla + 5–8 podstawień.
- Przykładowe tematy: poznanie znajomych na plaży, zamawianie w barraca, tapioca na śniadanie, umawianie się na forró, Uber na lotnisko, zakupy na targu, rozmowa przez WhatsApp, buggy po wydmach, rodzina znajomego (mainha/painho), restauracja z camarão, pogoda i słońce, praca i czym się zajmujesz, São João, pożegnanie i „até mais”.

## 6. Proces tworzenia (dla Claude Code)
1. Generuj partiami po 100, zapisuj po każdej partii.
2. Po każdej partii: `npm run validate` (komplet pól, unikalność `pt`, brak duplikatów znaczeń, proporcja regionalna, długość zdań).
3. Po partiach 1 i 2: **pokaż Radkowi próbkę 20 pozycji** do szybkiej akceptacji stylu (wymowa, tłumaczenia, slang) zanim pójdzie reszta.
4. Lekcje twórz po słownictwie.
5. Nagrania dopiero po zatwierdzeniu treści (każda zmiana tekstu = nowe nagranie = kredyty).
