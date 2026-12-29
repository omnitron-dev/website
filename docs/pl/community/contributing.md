---
sidebar_position: 1
id: "pl/community/contributing"
slug: "/pl/docs/community/contributing"
title: "Współtworzenie"
description: "Skonfiguruj repozytorium kodu źródłowego lub dokumentacji i zweryfikuj ukierunkowaną zmianę."
locale: "pl"
canonicalId: "community/contributing"
canonicalSha256: "7caf111c4e182054"
---

# Współtworzenie {#contributing}

Omnitron utrzymuje dwa publiczne repozytoria:

| Repozytorium | Zawartość |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Środowisko uruchomieniowe, pakiety, supervisor, CLI oraz konsola webowa |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ta witryna z dokumentacją |

Każde repozytorium ma własny manifest pakietów i plik blokady. Wybierz ich lokalizacje
niezależnie. Weryfikacje źródeł dokumentacji przyjmują ścieżkę do osobno pobranej
kopii roboczej Omni jako jawny argument; witryna nie wykrywa jej automatycznie z
katalogu nadrzędnego. Zastąp poniższe przykładowe ścieżki bezwzględne własnymi ścieżkami.

## Praca nad środowiskiem uruchomieniowym {#work-on-the-runtime}

Korzystaj z [wymagań środowiska uruchomieniowego](../getting-started/installation.md#prerequisites) dla budowanych pakietów oraz wersji pnpm zadeklarowanej w pliku `package.json` przestrzeni roboczej.
Docker jest potrzebny do testów korzystających z usług zewnętrznych. [Sprawdź dostęp do pakietów](../getting-started/package-registry.md#access) przed instalacją. Projekt kieruje pakiety platformy oraz zależności zewnętrzne przez rejestr Omnitron. Zwykła instalacja nie wymaga konta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Uruchom odpowiednie kontrole pakietu przed szerszymi kontrolami przestrzeni roboczej:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Polecenie `pnpm -F @omnitron-dev/omnitron typecheck` w Omnitron sprawdza implementację Node.js
oraz każdy test serwerowy. `typecheck:tests` uruchamia osobno tę drugą kontrolę.
Serwerowe dane testowe zachowują rygorystyczne ustawienia backendu wraz z
rozwiązywaniem modułów używanym przez Vitest. `pnpm -F @omnitron/console typecheck` sprawdza
implementację przeglądarkową oraz wszystkie testy Console pod kątem tych samych kontraktów Prism i
przeglądarki. Polecenia te są uruchamiane w zadaniu CI typecheck przestrzeni roboczej.
Test, który wykonuje się pomyślnie, musi również spełniać swoje bieżące typy publiczne;
nie ukrywaj przestarzałych pól danych testowych ani brakujących dowodów za rzutowaniami typów.

Przekazuj ścieżki testów bezpośrednio do skryptów pnpm, na przykład:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Główne polecenie `pnpm test` uruchamia zestaw testów przestrzeni roboczej. `pnpm test:ci` uruchamia dedykowany
projekt Compose, wykonuje ten zestaw i usuwa zasoby testowe niezależnie od powodzenia lub
niepowodzenia. CI uruchamia pełny zestaw testów oprócz ukierunkowanych bramek wydaniowych i bezpieczeństwa;
zaliczenie ukierunkowanej bramki nie zastępuje pełnego przebiegu. Do wielokrotnych
testów lokalnych używaj zamiast tego `pnpm test:up` oraz `pnpm test:down`. Zestawy oparte na Redisie
korzystają z rzeczywistej infrastruktury testowej również w CI. `USE_MOCK_REDIS=true` to jawny
tryb wyłącznie dla testów jednostkowych; niedostępność Redisa nie włącza go po cichu. Przeczytaj
[Testowanie](../testing/index.md), aby poznać różnice między testami jednostkowymi,
integracyjnymi oraz międzyśrodowiskowymi.

## Wspólne aktualizowanie zależności {#update-dependencies-together}

Zaktualizuj manifesty i plik blokady w odizolowanej kopii roboczej, a następnie zbuduj i przetestuj projekt
przed wprowadzeniem zmian w działającym wdrożeniu. Używaj wersji menedżera pakietów przypiętej w
`package.json`; starszy pnpm nie potrafi odczytać każdego pliku blokady wygenerowanego przez pnpm 12.
Przestrzeń robocza przechowuje reguły rozwiązywania zależności, łatki oraz jawne uprawnienia skryptów
cyklu życia w pliku `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Zweryfikuj migracje między głównymi wersjami oraz zakresy zależności równorzędnych. Przechodnie nadpisanie bezpieczeństwa
obejmujące zmianę wersji głównej wymaga sprawdzenia zgodności z faktycznie używanym API;
sama zmiana rozwiązywania wersji nie potwierdza kompatybilności. Zachowaj kontrole łańcucha dostaw
menedżera pakietów i weryfikuj wyjątki przypisane do konkretnych wersji. Uruchom testy dla
powiązanych ścieżek środowiska uruchomieniowego, przeglądarki oraz CLI.

Przestrzeń robocza korzysta z płaskiej (hoisted) struktury pnpm zadeklarowanej w `pnpm-workspace.yaml`.
Umożliwia ona tworzenie standardowych archiwów `bundledDependencies` dla zestawu narzędzi ekstrakcji bazy wiedzy:
`ts-morph` wraz z drzewem zależności jest pakowany z przetestowanego pliku blokady. Pozwala to zachować
poprawioną implementację glob w publikowanym pakiecie. Odbiorcy wybierają własny układ
instalacji i nie potrzebują nadpisań z przestrzeni roboczej Omnitron. Przy zmianie układu przestrzeni roboczej
przeinstaluj zależności poleceniem `pnpm install --frozen-lockfile`; lokalna konfiguracja
menedżera pakietów nie może nadpisywać śledzonego układu.

Przestrzeń robocza instaluje natywny kompilator TypeScript 7 jako `@typescript/native`
oraz bieżące zgodne Compiler API jako `typescript` poprzez alias npm
`@typescript/typescript6`. `tsc` korzysta z natywnego kompilatora; ESLint oraz
narzędzia oparte na API używają pakietu zgodności. Oba są narzędziami deweloperskimi,
a nie wymaganiami uruchomieniowymi dla aplikacji.

`pnpm check:packages` pakuje każdy publiczny obszar roboczy i weryfikuje, czy wszystkie zadeklarowane
eksporty, typy oraz punkty wejścia poleceń istnieją w archiwum. CI uruchamia je po
zbudowaniu. Dodaj `--install-consumer /absolute/new/directory`, aby przetestować archiwa
w trzech niezależnych instalacjach. Środowisko uruchomieniowe CLI oraz Lumen korzystają ze zwykłego
`npm install`. Pełne SDK instaluje się ze świeżego pliku blokady za pomocą `npm ci`.
Każda instalacja weryfikuje archiwa i przeprowadza audyt swoich zależności produkcyjnych.
Przygotowanie wydania wymaga tego audytu oraz publicznych kontroli środowiska uruchomieniowego, w tym
ekstrakcji TypeScript oraz zapisu/odczytu dziennika SQLite. Niedostępny audyt lub
zgłoszona podatność przerywa przygotowanie wydania; czysty audyt samej przestrzeni roboczej nie zastępuje
tej weryfikacji po stronie odbiorcy.

Gdy biblioteka osadza zależność deweloperską, umieść jej dokładną nazwę w
`package.json#tsup.noExternal` i użyj tej listy podczas budowania tsup. Kontrola źródeł
akceptuje takie dane wejściowe budowania; kontrola archiwum odrzuca import JavaScript lub
deklarację typu, które nadal wymagałyby obecności tego pakietu na maszynie odbiorcy.

Netron React dostarcza deklaracje zarówno dla ESM, jak i CommonJS. Pakiet
testowy używa natywnej obsługi `require(esm)` w Node.js 22.12+ dla swoich warunków wejścia CommonJS. Waliduj
aplikacje odbiorców względem tych samych artefaktów pakietów i upewnij się, że Titan
rozwiązuje się do jednej instancji na aplikację. Zachowaj poprzedni plik blokady,
artefakty oraz migawkę stanu na potrzeby wycofania zmian. Niezmienny eksperyment przypinający
starsze środowisko uruchomieniowe wymaga osobnej rejestracji dla zaktualizowanego środowiska;
zastąpienie jego zapisanych skrótów zmienia eksperyment zamiast go odtwarzać.

Przestrzeń robocza Omnitron przypina Xec w swoim głównym manifeście. Manifesty pakietów oraz zatwierdzony plik blokady identyfikują każdą zależność i jej integralność. Konfiguracja przestrzeni roboczej deklaruje nadpisania oraz łatki. Podczas odtwarzania starszych kompilacji sprawdź otagowane wydanie, w tym wszelkie archiwa zapisane w katalogu `vendor/`. Uruchamiaj kontrole zależności i odbiorców pakietów
podczas aktualizowania tych danych wejściowych; nie dodawaj drugiego transportu SSH do Omnitron.

Od wersji Omnitron 0.4.13 odzyskiwanie kopii zapasowych wymaga kontraktu własności wykonania
Xec Core 0.13.2. Przygotowanie wydania sprawdza zarówno zadeklarowaną
zależność aplikacji, jak i zainstalowany pakiet przed zmianą wersji lub
rozpoczęciem budowania. Lokalne odizolowane kompilacje powtarzają tę kontrolę po zamrożonej instalacji.
Podczas aktualizacji tego kontraktu opublikuj wymagany pakiet Xec i zaktualizuj
plik blokady przed przygotowaniem wydania; brak kontraktu powoduje jawny błąd. Istniejące zapieczętowane archiwa mogą być nadal badane lub publikowane
bez ich ponownego budowania. Sterownikiem repozytorium pozostaje przypięte, opublikowane CLI;
lokalnie zbudowana binarka Xec nie zastępuje wymaganego opublikowanego kontraktu uruchomieniowego.

Odbiorca rozwijający oprogramowanie w oparciu o źródła Omnitron może używać względnych zależności `link:`
wskazujących na jedną kopię roboczą. Utrzymuj jego manifesty i nadpisania przestrzeni roboczej w
zgodności. Narzędzie budujące wydania odtwarza ten układ za pomocą czystych klonów Git i
sprawdza, czy każde powiązanie frameworka rozwiązuje się do wybranego klonu. Pliki blokady pnpm 12
zawierają osobne dokumenty YAML dla narzędzi oraz pakietów aplikacji;
narzędzia wydaniowe odczytują graf importerów aplikacji w obrębie tych dokumentów.

## Praca nad dokumentacją {#work-on-the-documentation}

Sklonuj witrynę do wybranego katalogu. Kopia robocza Omni nie jest wymagana
do zainstalowania, podglądu ani zbudowania witryny z użyciem jej opublikowanego renderera:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Serwer deweloperski wypisuje swój lokalny adres URL. Uruchom poniższe kontrole z
katalogu głównego repozytorium witryny przed zgłoszeniem zmiany:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Budowanie produkcyjne odrzuca uszkodzone odnośniki do stron oraz kotwice. Przetestuj wyszukiwanie
na kompilacji produkcyjnej za pomocą `pnpm serve`; lokalny indeks wyszukiwania jest
generowany podczas budowania.

Kontrole inwentarza źródeł wymagają dodatkowo rewizji źródeł Omni zapisanej w
`src/data/api-index.json`. W przypadku zmian dotyczących wyłącznie treści opisowych poniższe polecenia tworzą
osobną kopię roboczą źródeł w tej rewizji. Uruchom je z katalogu głównego witryny i
wybierz nieużywaną lokalizację docelową dla `OMNI_SOURCE_DIR`; nie musi ona współdzielić katalogu nadrzędnego
z witryną:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Te kontrole inwentarza nie wymagają instalowania ani budowania środowiska uruchomieniowego Omni.
Dla istniejącej kopii roboczej źródeł ustaw `OMNI_SOURCE_DIR` na jej ścieżkę bezwzględną i
zweryfikuj jej commit za pomocą `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` przed uruchomieniem
`pnpm check:source "$OMNI_SOURCE_DIR"` z katalogu głównego witryny.

Kontrole te porównują wykazy, polecenia CLI, podścieżki pakietów, wartości domyślne,
nazwy usług oraz pokrycie katalogu z kodem źródłowym. Weryfikują też wygenerowany
indeks API względem dokładnego commita tej kopii roboczej. Nie potwierdzają one, że każdy
przykład w dokumentacji działa; uruchamiaj przykłady, które zmieniasz.

Podczas dokumentowania nowszych publicznych API ustaw `OMNI_SOURCE_DIR` na czystą kopię roboczą
platformy z zatwierdzonymi zmianami. Z katalogu głównego witryny uruchom
`pnpm docs:api "$OMNI_SOURCE_DIR"` i przejrzyj wygenerowany indeks wraz ze zmianami
w przewodniku. Wypchnij dokładnie ten commit Omni przed wypchnięciem witryny: CI pobiera go
przed weryfikacją dokumentacji,
a odnośniki do deklaracji wskazują właśnie na niego. Nieopublikowana rewizja źródeł kończy się błędem
pobierania `upload-pack: not our ref`; wypchnij przejrzane źródła i uruchom ponownie
kontrolę bez zmiany przypięcia. Renderer witryny i przykłady na żywo nadal
korzystają z opublikowanych wersji Lumen i Prism z pliku blokady witryny.

## Tworzenie przydatnej strony {#write-a-useful-page}

Najpierw określ oczekiwany rezultat i wymagania wstępne. Używaj pełnych nazw plików dla
uruchamialnych przykładów i oznaczaj fragmenty kodu jako fragmenty. Wyjaśnij domyślne ustawienia
konfiguracji, błędy, zachowanie w cyklu życia oraz kolejny krok operacyjny wszędzie tam,
gdzie mają one wpływ na czytelnika.

- Stosuj wielkość liter jak w zdaniu, jawne języki bloków kodu oraz odnośniki względne.
- Ograniczaj odwołania do rozwiązań zewnętrznych do faktycznych zależności lub integracji.
- Używaj neutralnych nazw przykładowych oraz zarezerwowanych domen przykładowych.
- Odwołuj się do publicznych ścieżek źródłowych, które rozwiąże świeża kopia robocza.
- Oznaczaj propozycje jako **Design RFC** i odróżniaj je od udostępnionych już API.
- Dodaj stronę do `src/data/sidebars.json`, aby czytelnicy mogli ją odnaleźć.

## Wprowadzanie zmian w kodzie {#change-the-code}

Przestrzegaj istniejących konwencji pakietu oraz instrukcji repozytorium. Podczas
refaktoryzacji usuwaj zastąpione implementacje, aliasy oraz miejsca ich wywołań w ramach
tej samej zmiany. Aktualizuj jednocześnie publiczne eksporty, testy i dokumentację oraz
opisuj migrację, gdy zmienia się kontrakt publiczny. W przypadku poprawki błędu dodaj
test regresyjny sprawdzający wadliwe zachowanie.

Oznaczaj jawnie importy samych typów i używaj rozszerzeń `.js` dla względnych importów
ESM. Stosuj konfigurację lintera oraz formatowania dostępną w repozytorium.

## Zgłaszanie zmian {#submit-a-change}

Otwórz ukierunkowany pull request w zmienionym repozytorium. Opisz
problem, wynikowe zachowanie oraz kontrole, które faktycznie uruchomiłeś. Powiąż
odpowiedni PR z dokumentacją, gdy kod i podręcznik wymagają jednoczesnej zmiany.

Użyj opisowego tytułu w konwencji Conventional Commits, na przykład
`fix(titan-cache): invalidate tagged entries` lub
`docs(netron): explain HTTP startup`.

## Proces wydawania {#release-process}

Repozytorium wykorzystuje narzędzie Xec jako silnik skryptowy. Zapisane w repozytorium receptury uruchamiaj przez przypięte CLI zainstalowane poleceniem `pnpm install --frozen-lockfile`; `pnpm release` to ten sam punkt wejścia co `pnpm exec xec release`. Nie jest wymagany żaden tymczasowy publikator ani osobista konfiguracja powłoki.

Implementacje znajdują się w `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` oraz `update`. Rejestrują one swoje opcje, argumenty i podpolecenia aktualizacji bezpośrednio w Xec; nie ma drugiego parsera argumentów ani alternatywnego skryptu wydania. Użyj `pnpm exec xec release --help`, `pnpm exec xec update --help` lub flagi `--help` dla konkretnego podpolecenia. Nieznane opcje, nadmiarowe argumenty i sprzeczne operacje wydania kończą się błędem jeszcze przed wykonaniem akcji.

Z czystej gałęzi `main` wybierz nieużywaną stabilną wersję `VERSION` i zapisz zmiany w sekcji `## [Unreleased]` pliku `CHANGELOG.md`. Sprawdź wykaz pakietów oraz plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Próbne uruchomienie (dry run) sprawdza dostępność zdalnego tagu i pakietów bez rezerwowania wersji. Aby przeprowadzić pełne wydanie, wyznaczony publikujący uruchamia kolejne polecenie na hoście operatora. **Powoduje to wypchnięcie kodu źródłowego i tagu, publikację pakietów oraz utworzenie wydania na GitHubie.** Działające usługi pozostają nienaruszone.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

Flaga `--ship` zleca przygotowanie wersji dla systemu Linux na GitHubie i oczekuje na wymagane zadania CI kodu źródłowego dla dokładnego commita. Xec weryfikuje zapieczętowaną paczkę (batch) i tag, zanim lokalny publikujący będzie mógł wysłać artefakty. Końcowe potwierdzenie `complete: true` następuje po sprawdzeniu archiwów, wersji, rewizji Git oraz opisu wydania. Flaga `--published` porównuje metadane publicznego rejestru z tagiem i wykazem na GitHubie niezależnie od lokalnych archiwów.

### Przygotowanie lokalne {#prepare-a-release-locally}

Aby przeprowadzić osobne przygotowanie lokalne i późniejszą publikację, zacznij od dokładnego commita źródłowego.

```sh
pnpm exec xec release <version> --prepare
```

To polecenie zatwierdza zsynchronizowane wersje publiczne, buduje i weryfikuje archiwa pakietów w odizolowanym eksporcie źródeł oraz tworzy lokalny tag z adnotacją po akceptacji konsumenckiej. Publikacja korzysta z tych zaakceptowanych archiwów. Niezależne porównanie kompilacji, CI oraz natywne przejście/wycofanie (transition/rollback) należą do opisanej niżej osobnej kwalifikacji środowiska uruchomieniowego; publikacja w npm nie wymaga tej kwalifikacji ani nie aktywuje instalacji.

Producent buduje i zamraża swoje środowisko uruchomieniowe jeden raz. Xec pakuje każdy pakiet publiczny jednokrotnie, dodaje jego dokładne pochodzenie źródłowe, waliduje go i zachowuje wynikową niezmienną paczkę przed akceptacją konsumencką. Testy konsumenckie odczytują dokładnie te same bajty archiwum; nigdy nie pakują zamiennika. Ten kontrakt wymaga opublikowanego Xec Ops. Dla Omnitron 0.4.43 przestrzeń robocza i CLI przypinają kompatybilne pakiety Xec w zakresie `^0.13.10`. Zachowaj plik blokady (lockfile) zapisany w repozytorium.

Jeśli akceptacja się nie powiedzie, powtórz `--prepare` z tego samego czystego commita i danych wejściowych. Xec weryfikuje `producer.json` oraz każde archiwum, a następnie uruchamia akceptację w świeżej migawce zawierającej wyłącznie kod źródłowy. Instaluje narzędzia weryfikacyjne, ale nie przebudowuje producenta. Końcowy plik `release.json` jest zapisywany dopiero po pomyślnym zakończeniu akceptacji i sprzątania. Zmienione dane wejściowe lub uszkodzone archiwum powodują jawną odmowę, a nie chybienie pamięci podręcznej, które po cichu uruchamia kolejne budowanie.

Kwalifikacja środowiska uruchomieniowego weryfikuje pierwszą zaakceptowaną kompilację i wykonuje jeszcze jedną kompilację ze świeżego pobrania kodu oraz zamrożonej instalacji. Przygotowanie i kwalifikacja środowiska uruchomieniowego wykorzystują więc łącznie dwie niezależne czyste kompilacje. Obie korzystają z tego samego commita, wersji Node, platformy, architektury, przypiętej wersji pnpm oraz polityki budowania, z wyłączonym odczytem pamięci podręcznej budowania. Środowisko jest jawnie zastępowane, a nie nakładane: wybierane są wymagane ustawienia systemu/narzędzi/cache oraz publiczne zmienne wejściowe Vite; uprawnienia demona i otaczające poświadczenia Turbo są wykluczone. Potwierdzenia wiążą skróty środowiska i konfiguracji, zamrożony lockfile oraz domknięcie zainstalowanych sterowników Xec bez zapisywania wartości poświadczeń. Zmienna `NODE_OPTIONS` może ustawiać limity zasobów i diagnostyki, ale nie może wstrzykiwać zewnętrznych loaderów do producenta. Obaj producenci uruchamiają oczekujące kompilacje zależności zgodnie z polityką pnpm zapisaną w repozytorium, bez przywracania pamięci podręcznej natywnych efektów ubocznych. Zapieczętowane środowisko uruchomieniowe, Console oraz znormalizowane archiwa pakietów muszą być zgodne. Brakujące, zmienione lub niezgodne dowody przygotowania przerywają kwalifikację. Zadania CI i natywne nadal wykonują własne kompilacje dla docelowych platform. Samodzielna bramka `pnpm check:reproducibility` wykonuje dwie świeże kompilacje, gdy nie przekazano przygotowania.

W ramach każdego budowania przestrzeni roboczej `pnpm build` zleca `build` oraz `build:titan` w jednym grafie Turbo, dzięki czemu wspólne wymagania wstępne wykonują się raz przy zachowaniu zadeklarowanej kolejności. Pełne zadanie testowe przestrzeni roboczej kończy to budowanie przed uruchomieniem `pnpm test:ci --only` z `TURBO_FORCE=true`: każdy zwykły test pakietu wykonuje się bez przywracania buforowanych wyników, a jego wymagania wstępne są już zbudowane. Zwykłe polecenie deweloperskie `pnpm test:ci` nadal buduje wymagania wstępne. Zmiany te eliminują powielaną pracę; całkowity czas wydania zależy od ukończonych przebiegów lokalnych i zdalnych.

Zadanie odtwarzalności w CI instaluje tę samą zamrożoną przestrzeń roboczą przed uruchomieniem `pnpm check:reproducibility`, które wywołuje przypięty silnik Xec. Świeży runner nie zależy od globalnie zainstalowanego Xec ani od wyników budowania innego zadania.

Uruchom kwalifikację środowiska uruchomieniowego dla przejścia zarządzanej instalacji:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Flaga `--push-source` wypycha wyłącznie dokładną gałąź źródłową dla CI; pomiń ją, jeśli publikacja w Git jest obsługiwana osobno. Niezależne porównanie kompilacji, CI oraz natywne przejście/wycofanie wykonują się równolegle. Plik `.xec/release-policy.mjs` wybiera wykonawcę CI oraz dokładne wersje Node. To repozytorium korzysta z GitHub Actions; wdrożenie aplikacji nie wymaga GitHuba.

Kwalifikacja wiąże każdy wynik z kandydującym commitem, poprzednim backendem, polityką oraz wersją Node użytą do budowania. Wymaga przejścia wszystkich skonfigurowanych zadań CI oraz natywnego przejścia i wycofania na każdej skonfigurowanej wersji Node. Te kontrole dopuszczają aktualizacje środowiska uruchomieniowego; sama akceptacja npm ich nie spełnia. Utracona odpowiedź na zlecenie workflow jest uzgadniana na podstawie zapisanej intencji; powtórzenie polecenia nie uruchamia duplikatu. Nieudany przebieg natywny pozostaje oznaczony jako nieudany. Sprawdź go przed jawnym ponowieniem przebiegu na GitHubie; po wznowieniu kwalifikacji Xec odczyta nową próbę.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Dowody przygotowania są przechowywane w katalogu `.release-artifacts/qualification/<commit>/preparation/`: plik `BUILD.json` środowiska uruchomieniowego rejestruje produkcję, natomiast `PREPARATION.json`, `sdk/` i `sdk-inventory.json` są finalizowane dopiero po zapieczętowaniu zaakceptowanej paczki przez Xec. Sam plik `BUILD.json` nie stanowi akceptacji konsumenckiej ani podstawy do publikacji. Katalog kwalifikacji przechowuje plik `qualification.json` z dowodami każdego etapu, a także `QUALIFICATION.json` zaakceptowanej niezależnej kompilacji oraz archiwa środowiska uruchomieniowego i SDK. Po wznowieniu ukończone etapy są ponownie weryfikowane i wykorzystywane. Częściowy katalog kompilacji nie jest ukończonym potwierdzeniem. Powtórzenie `--qualify` wznawia tę kwalifikację środowiska uruchomieniowego; nie publikuje pakietów.

Polecenie `pnpm exec xec release <version> --status` sprawdza zaakceptowane archiwa npm oraz potwierdzenia publikacji bez uruchamiania kompilacji, zlecania workflow ani modyfikowania potwierdzeń. Raportuje gotowość do publikacji, a nie gotowość do aktywacji środowiska uruchomieniowego.

Natywne CI zachowuje rzeczywiste przetestowane środowiska uruchomieniowe Linux. Xec pobiera je, weryfikuje ich źródło, przebieg, próbę, sumę kontrolną archiwum oraz skrót środowiska uruchomieniowego, a następnie rozpakowuje je za pomocą walidatora archiwów Omnitron. Aby użyć zewnętrznego wolumenu budowania, umieść na nim kopię roboczą wydania, katalog tymczasowy oraz pamięć podręczną menedżera pakietów. W systemach Unix Xec wymaga, aby `.release-artifacts` oraz jego katalog wersji były rzeczywistymi katalogami należącymi do operatora wydania z uprawnieniami `0700`. Zakończ proces z tego katalogu roboczego, upewniając się, że `origin` wskazuje na repozytorium projektu.

Przygotowanie pakietów testuje razem CLI i Netron React, kompletne publiczne SDK oraz samodzielnie pakiet Lumen. Testy SSR, MCP oraz przeglądarkowe pakietu Lumen korzystają z zainstalowanego pakietu i jego opcjonalnych zależności. Sprawdź plik `release.json`, skróty SHA-512 oraz `NOTES.md` w katalogu `.release-artifacts/<version>/<commit>/`.

Opublikuj zapieczętowaną paczkę:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Publikacja weryfikuje zaakceptowany wykaz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik blokady zależności. Brak akceptacji, niekompletne sprzątanie lub zmienione dowody uniemożliwiają publikację. Proces ten nie powtarza budowania, testów konsumenckich ani obliczania skrótów drzewa środowiska uruchomieniowego; proces publikujący może używać innej wersji Node lub innego środowiska niż zapisany producent.

Wyłącznie zarządzany publikujący może wysłać zapieczętowane archiwa. Workflow na GitHubie pobiera zależności anonimowo i nie może publikować. Lokalny operator potrzebuje pomyślnego wypchnięcia kodu źródłowego do CI dla dokładnej rewizji na gałęzi `main`, nawet w przypadku osobno przygotowanej paczki.

### Dostęp do rejestru i odzyskiwanie {#browser-approval-for-a-package-batch}

Zachowaj oryginalny commit wersji, tag z adnotacją oraz katalog `.release-artifacts/`. Użyj polecenia `pnpm exec xec release "$VERSION" --status`, aby ustalić, co jeszcze pozostało do wykonania.

| Obserwacja | Następny krok |
| --- | --- |
| `waiting-for-preparation` | Powtórz oryginalne polecenie `--ship --managed-registry` na tym samym commicie, aby zlokalizować zarejestrowane żądanie GitHub. |
| `awaiting-acceptance` | Powtórz `--prepare` dla przygotowania lokalnego. Xec ponownie wykorzysta zapieczętowane archiwa. |
| `prepared` | Użyj `--finish --managed-registry`. Xec sprawdzi całą paczkę przed wypchnięciem tagu. |
| `partial-publication` | Sprawdź oryginalne potwierdzenia przesłania. Po wyjaśnieniu wszelkich wątpliwości użyj `--resume --managed-registry` z dokładnym zdalnym tagiem. |
| `registry-receipts-complete` | Zweryfikuj `--published`. Odzyskaj wydanie GitHub osobno, jeśli go brakuje. |

Niepewne przesłanie mogło już zakończyć się powodzeniem. Potwierdź zapisaną wersję u operatora rejestru przed kontynuowaniem. Zachowaj dziennik w stanie nienaruszonym.
Ponowne przesłanie w ramach testu jest niebezpieczne.

Aby odzyskać brakujące wydanie GitHub, ustaw zmienną `CHECKOUT` na katalog główny czystego checkoutu oryginalnego tagu wraz z jego oryginalnymi archiwami, notatkami i potwierdzeniami.
Bieżący sterownik weryfikuje tag oraz pobrane archiwa i może utworzyć wydanie GitHub. Nie może natomiast przesyłać pakietów ani zmieniać istniejącego wydania.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Poprawianie nieprzesłanej wersji roboczej {#correct-an-unsubmitted-draft}

Jeśli kwalifikacja wykryje defekt po lokalnym przygotowaniu, zachowaj przygotowany commit w czystym checkoucie tego samego repozytorium wraz z jego oryginalnymi archiwami.
Zatwierdź poprawkę na gałęzi `main`, a następnie uruchom
`pnpm exec xec release <version> --supersede <old-checkout>` z gałęzi `main`.
Xec weryfikuje stare zapieczętowane artefakty, odrzuca każdy dziennik publikacji lub zdalny tag oraz zachowuje obiekt z adnotacją w `refs/release-attempts/` przed usunięciem starego lokalnego tagu za pomocą operacji compare-and-swap. Nigdy nie zmienia wersji npm ani zdalnej referencji. Następnie powtórz przygotowanie na nowym commicie. Wydanie, które zostało już przesłane, musi zostać wznowione z dokładnie tymi samymi bajtami albo użyć nowej wersji.

### Zarządzane aktualizacje kontrolera {#managed-controller-updates}

Xec koordynuje aktualizację za pośrednictwem istniejącego API cyklu życia Omnitron. Demon odpowiada za sprawdzanie ról, niezmienne przypięcia środowiska uruchomieniowego, blokady operacji, postęp oraz wycofywanie zmian (rollback).
Xec nie zatrzymuje usług przez SSH ani nie implementuje własnego mechanizmu zarządzania procesami.

Ze skwalifikowanego checkoutu przygotuj wybrane zarejestrowane węzły zdalne:

```sh
pnpm exec xec update plan <candidate-commit> --node test-controller --node production-controller
```

Przepis importuje zachowane natywne środowiska uruchomieniowe, przygotowuje pasujące warianty w fazie stagingu i zwraca trwały plan Omnitron. Nie dokonuje ich aktywacji. Przejrzyj ten plan oraz jego wpływ przed zastosowaniem:

```sh
pnpm exec xec update apply <plan-id>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Zablokowana lub niepewna operacja zachowuje swoje potwierdzenie i zwraca niezerowy kod wyjścia wraz z uzasadnieniem kontrolera. Niezgodność migracji wymaga osobnego przejścia bazy danych; przepis nie omija tej odmowy.

Użyj `--request-id <uuid>`, aby ponownie wykorzystać znane żądanie planowania. Po utracie odpowiedzi aktywacji sprawdź lub uzgodnij ten identyfikator; nigdy nie powtarzaj aktywacji w ciemno. Skwalifikowane już środowisko uruchomieniowe z innego buildera można przekazać przez `--runtime <directory>`. Opcja `--cli <executable>` wybiera narzędzie CLI kontrolera floty.

Dla ukończonej lokalnej partii zmian deweloperskich użyj natywnego polecenia local-sync:

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
```

Przygotowanie zwraca przegląd nadzoru, Console oraz dokładnych wyborów stosu lokalnego. Zastosowanie skrótu (digest) może zrestartować te aplikacje; najpierw przejrzyj zakres i ograniczenia odzyskiwania. Po przerwaniu sprawdź status. Jeśli kandydat obsługuje już przejrzany stan, użyj `local-sync --review <sha256> --reconcile`; obserwuje ono pełną akceptację bez restartowania czegokolwiek. W razie potrzeby zażądaj przywrócenia za pomocą `local-sync --review <sha256> --rollback`. Wygasła obserwacja akceptacji pozostaje niepotwierdzona i sama w sobie nie autoryzuje kolejnego restartu. Ustaw zmienną `OMNITRON_DEV_CACHE` lub użyj `--cache-dir`, aby zachować zweryfikowane buildy pomiędzy partiami.
Sprawdzanie statusu, uzgadnianie i odzyskiwanie ponownie wykorzystują zachowane dowody i nie uruchamiają nowego buildu.

W przypadku przejścia wyłącznie po stronie backendu poniższe osobne polecenia zachowują właściciela wykonania. Xec uruchamia własne środowisko Node oraz CLI zapieczętowanego kandydata, dzięki czemu testy dopuszczenia rozumieją jego wymagania; opcja `--cli` nie może podstawić starszego CLI dla tych lokalnych operacji sprawdzania i stosowania:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Polecenia te zachowują właściciela wykonania. Wymagana zmiana właściciela, strażnika (guardian) lub schematu jest zgłaszana przez Omnitron i musi przebiegać zgodnie z własnym przejrzanym planem; nigdy nie jest po cichu włączana do aktualizacji backendu. Aktualizacja kontenera Console jest również osobną operacją serwisową, gdy wymaga tego jego konfiguracja wdrożeniowa.

Próba generalna CI wykonuje wydanie za pomocą rzeczywistego Xec CLI względem rejestru loopback. Obejmuje ona częściową publikację, opóźnioną widoczność, sprzeczne skróty oraz dokładne referencje Git. Testy kwalifikacji obejmują nieudane i pominięte zadania, utracone odpowiedzi wywołań, wznowione buildy oraz niekompletne dowody. Testy aktualizacji weryfikują, że planowanie nie może aktywować backendu oraz że niepewna aktywacja nie jest powtarzana.

## Zgłaszanie problemu {#report-a-problem}

Dołącz wersje pakietów, wersję Node.js, system operacyjny, oczekiwane zachowanie, zaobserwowane zachowanie oraz minimalną reprodukcję w [zgłoszeniu dotyczącym kodu źródłowego](https://github.com/omnitron-dev/omni/issues/new).
Problemy z dokumentacją zgłaszaj w [repozytorium witryny](https://github.com/omnitron-dev/website/issues/new).
W przypadku zgłoszeń dotyczących bezpieczeństwa postępuj zgodnie z [polityką bezpieczeństwa](./security.md).

Wkład w projekt podlega licencji MIT projektu.
