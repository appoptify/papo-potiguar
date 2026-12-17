# Brief: kurs polskiego dla Mariny (Natal → Wrocław)

Lustrzane odbicie kursu Radka. **Uczennica: Marina** — kobieta z Natal (RN, Brazylia), mówi po portugalsku (brazylijski z Nordeste), uczy się **polskiego tak, jak mówi się we Wrocławiu**. Interfejs, tłumaczenia i opisy dla niej są **po portugalsku brazylijskim** (naturalnie, z Nordeste, ale bez przesady ze slangiem). Angielski jako druga podpowiedź, jak u Radka.

Jej chłopak to Radek (Polak z Wrocławia). Typowe sytuacje: wizyta we Wrocławiu, rodzina Radka (mama, tata, babcia), znajomi Radka, miasto, jedzenie, zakupy, tramwaj, pogoda (zimno!), święta, praca, telefon.

## 1. Zasady ogólne
- **1000 pozycji**, `rank` 1–1000, **od najczęściej używanych w mówionym polskim** (napisy filmowe / korpusy mowy, nie teksty pisane).
- **~70% `geral`** (codzienny polski), **~20% `potoczny`** (potoczne słowa i zwroty, których używają młodzi Polacy: siema, spoko, nara, git, ogarnąć, mega, luz, no weź, serio?, dawaj), **~10% `wroclaw`** (Wrocław i Dolny Śląsk: miejsca, kultura, jedzenie, komunikacja). Pozycje `potoczny`/`wroclaw` wplatane w całą listę, gęściej po pierwszych ~150.
- Polszczyzna Wrocławia to w zasadzie **standardowy polski** (bez gwary śląskiej — Górny Śląsk to nie Wrocław). Lokalny koloryt = miejsca i realia, nie dialekt. Wrocławianie mówią „**na dwór**” (nie „na pole”), „**ziemniaki**”, „**bułka**”. Nie wymyślaj regionalizmów — gdy nie masz pewności, oznacz `note`: „(a verificar com o Radek)”.
- Ok. **25–35% to zwroty** (`kind: phrase`): „dzień dobry”, „jak się masz?”, „nie rozumiem”, „możesz powtórzyć?”, „ile to kosztuje?”, „poproszę”, „na zdrowie!”, „smacznego!”.
- **Marina jest kobietą** — wszystkie formy, które ona mówi o sobie, w rodzaju żeńskim: „jestem zmęczona”, „byłam”, „chciałabym”, „zrobiłam”. Na karcie czasownik w formie realnie używanej (chcę, mam, idę, lubię), bezokolicznik w `note`. Gdy forma męska/żeńska się różni — na karcie żeńska, męska w `note` („Radek diria: byłem”).
- Bez wulgaryzmów (żadne kurwa/k…/zajebisty itp.). Potoczne tak, wulgarne nie.
- Tłumaczenia PT krótkie i naturalne (brazylijskie: „você”, „a gente”, „tá”, „legal”), EN krótkie. `accept_pl` = rozsądne warianty polskie (synonimy, forma bez zaimka, męska forma), `accept_pt` / `accept_en` = synonimy.

## 2. Wymowa dla Brazylijki (`pron_pt`, `ex_pron_pt`)
Zapis tak, jak przeczyta go osoba z Natal. Sylaba akcentowana WIELKIMI literami (w polskim prawie zawsze **przedostatnia**), myślniki między sylabami w słowach dłuższych niż 1 sylaba. W zdaniach słowa jednosylabowe bez wielkich liter.

**Samogłoski (zawsze pełne, nigdy nie redukowane):**
- **e → „é”, o → „ó”** — ZAWSZE z akcentem graficznym, także na końcu słowa (inaczej Brazylijka przeczyta końcowe o jako „u”, e jako „i”): dobrze → „DÓ-bjé”, okno → „ÓK-nó”, jest → „iést”.
- **ó, u → „u”**, **a → „a”**, **i → „i”**, **y → „ê”** (być → „bêtch”, ty → „tê”, my → „mê”).
- **ą → „õ”** (na końcu słowa) / „om”, „on” przed spółgłoską (są → „sõ”, będą → „BẼN-dõ”, mąka → „MON-ka”).
- **ę → „ẽ”** w środku słowa (dziękuję → „djẽ-KU-ié”), **na końcu słowa „é”** (bez nosa, tak się mówi: się → „chié”, proszę → „PRÓ-ché”, idę → „Í-dé”).

**Spółgłoski:**
- **sz, ś, si → „ch”** (szkoła → „CHKÓ-ua”, środa → „CHRÓ-da”), **cz, ć, ci → „tch”** (czas → „tchas”, cześć → „tchéchtch”), **ż, rz, ź, zi → „j”** (żaba → „JA-ba”, rzeka → „JÉ-ka”), **dż, dź, dzi → „dj”** (dziś → „djich”, dżem → „djém”).
- **c → „ts”** (co → „tsó”), **dz → „dz”**, **w → „v”**, **ł → „u”** (ładny → „UAD-nê”, był → „bêu”), **j → „i”** (jak → „iak”, moja → „MÓ-ia”).
- **ch, h → „rr”** (chleb → „rrlép”, herbata → „rrér-BA-ta”) — jak „rr” w „carro”.
- **r → „r”** — zawsze krótkie drgnięcie języka jak w „caro”, także na początku słowa (rano → „RA-nó”). (W instrukcji dla Mariny jest to wyjaśnione).
- **ń, ni+samogłoska → „nh”** (nie → „nhé”, koń → „kónh”, niebo → „NHÉ-bó”).
- **g → „g”** zawsze twarde: ge → „gué”, gi → „gui” (drogi → „DRÓ-gui”, gdzie → „gdjé”).
- **k → „k”** (kino → „KI-nó”, kefir → „KÉ-fir”).
- **Ubezdźwięcznienie na końcu wyrazu**: chleb → „rrlép”, nóż → „nuch”, bóg → „buk”, sad → „sat”. **w po bezdźwięcznej → „f”**: twój → „tfui”, kwiat → „kfiat”, świeczka → „chfiétch-ka”.
- **s → „s”**, a między samogłoskami **„ss”** (Brazylijka przeczytałaby „s” jak „z”): kasa → „KA-ssa”, nosić → „NÓ-ssitch”. **z → „z”**.

**Przykłady kontrolne:** „Cześć, jak się masz?” → „tchéchtch, iak chié mach?” · „Dzień dobry!” → „djénh DÓ-brê!” · „Dziękuję bardzo” → „djẽ-KU-ié BAR-dzó” · „Smacznego!” → „smatch-NÉ-gó!” · „Na zdrowie!” → „na ZDRÓ-vié!” · „Poproszę piwo” → „pó-PRÓ-ché PI-vó” · „Wrocław” → „VRÓ-tsuaf” · „Nie rozumiem” → „nhé ró-ZU-miém”.

## 3. Pula `wroclaw` i `potoczny` — przykłady
- **Wrocław**: Wrocław, wrocławianin/wrocławianka, Rynek, Ratusz, krasnale (krasnal — symbol miasta, szuka się ich po mieście), Odra, wyspy, Ostrów Tumski (latarnik zapala lampy gazowe), Hala Stulecia, fontanna multimedialna, Panorama Racławicka, Zoo i Afrykarium, Sky Tower, Nadodrze, Plac Solny (kwiaty), Hala Targowa, Uniwersytet, tramwaj, MPK, przystanek, bilet (aplikacja), Urbancard, rower miejski, Jarmark Bożonarodzeniowy na Rynku, Śląsk Wrocław (klub), Pergola, Most Grunwaldzki, Most Tumski (kłódki), Dworzec Główny, lotnisko, Biskupin, Leśnica, Karkonosze / Śnieżka (góry blisko), Sobótka / Ślęża.
- **Jedzenie i życie**: pierogi, żurek, bigos, schabowy, ziemniaki, pączek, kiełbasa, zapiekanka, obwarzanek, sernik, makowiec, barszcz, kawa, herbata, piwo, wódka (z umiarem), Wigilia, opłatek, karp, śledź, Wielkanoc, święconka, imieniny, „Sto lat!”.
- **Potoczne**: siema, cześć, hej, nara, spoko, luz, git, ogarnąć, ogarnięty, mega, masakra, serio?, no weź!, dawaj!, jasne, no jasne, w sumie, kumpel, ziomek (z uśmiechem), impreza, ogarniemy, „ale super!”, „no to lecimy!”, „na luzie”, „ile się należy?”.

## 4. Zdania przykładowe (`ex_pl`)
- 4–9 słów, naturalna mowa, **głównie słowa o niższym `rank`** + bieżące słowo.
- Sytuacje: Wrocław, rodzina Radka, znajomi, jedzenie, sklep, tramwaj, pogoda, praca, telefon, święta, randka z Radkiem, „ja jestem z Brazylii”.
- Często osadzone we Wrocławiu („Idziemy na Rynek szukać krasnali?”). Marina mówi o sobie w rodzaju żeńskim.

## 5. Format pliku `data/pl/words/batch-XX.txt`
Jedna pozycja w linii, pola rozdzielone `|` (16 pól; puste pole = nic między kreskami), listy w `accept_*` rozdzielone `;`, warianty w polach `pl`/`pt`/`en` rozdzielone ` / ` (spacja-ukośnik-spacja):

```
# rank|pl|pt|en|pron_pt|kind|region|topic|accept_pl|accept_pt|accept_en|ex_pl|ex_pt|ex_en|ex_pron_pt|note
1|cześć|oi / tchau|hi / bye|tchéchtch|word|geral|cumprimentos|hej;siema|olá;e aí|hello;hey|Cześć, jak się masz?|Oi, como você está?|Hi, how are you?|tchéchtch, iak chié mach?|Serve para chegar e para ir embora, entre amigos.
```
- `kind`: `word` | `phrase`; `region`: `geral` | `potoczny` | `wroclaw`; `topic`: krótko po portugalsku (cumprimentos, comida, cidade, família, transporte, tempo, compras, trabalho, básico, sentimentos, casa, festa, números…).
- `note` (opcjonalnie) **po portugalsku**, 1 zdanie: wskazówka gramatyczna lub kulturowa („Infinitivo: chcieć.”, „Forma masculina: byłem.”, „Em Wrocław todo mundo procura os krasnale.”).
- Bez znaku `|` w treści. Bez cudzysłowów typu `"` (używaj „ ” albo nic).

## 6. Lekcje (`public/data/pl/lessons.json`, 80 szt.)
- `requires_rank` jak w kursie Radka: 25, 37, 50, 62 … co 12–13 … 987, 995, 1000.
- Dialog 6–10 kwestii, 2 osoby (A = Polak/Polka, B = Marina — „Você”), sytuacja z Wrocławia lub z Radkiem i jego rodziną; >90% słów z zakresu ≤ `requires_rank`.
- Wzorzec do dryla (`pattern` z `___`) + 6 podstawień (`drill`).
- Format JSON (pola po angielsku/neutralne):
```json
{ "id": "l01", "title": "Cześć! Primeiro encontro", "situation": "No Rynek, em Wrocław", "requires_rank": 25,
  "speakers": { "A": "Kasia (amiga do Radek)", "B": "Você" },
  "lines": [ { "speaker": "A", "t": "Cześć! Jak się masz?", "n": "Oi! Como você está?", "en": "Hi! How are you?", "pron": "tchéchtch! iak chié mach?", "audio": "audio/pl/l/l01-01.mp3" } ],
  "pattern": "Cześć, ___! Jak się masz?", "pattern_n": "Oi, ___! Como você está?",
  "drill": [ { "n": "Oi, Tomek! Como você está?", "en": "Hi, Tomek! How are you?", "t": "Cześć, Tomek! Jak się masz?", "accept_t": ["Tomek, jak się masz?"], "audio": "audio/pl/d/l01-1.mp3" } ] }
```
`title` = polski zwrot + krótki opis po portugalsku; `situation` po portugalsku.
