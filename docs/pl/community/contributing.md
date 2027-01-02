---
sidebar_position: 1
id: "pl/community/contributing"
slug: "/pl/docs/community/contributing"
title: "Współtworzenie"
description: "Skonfiguruj repozytorium kodu źródłowego lub dokumentacji i zweryfikuj konkretną zmianę."
locale: "pl"
canonicalId: "community/contributing"
canonicalSha256: "c4cce922706936e8"
---

# Współtworzenie {#contributing}

Omnitron utrzymuje dwa publiczne repozytoria:

| Repozytorium | Zawartość |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Środowisko uruchomieniowe, pakiety, supervisor, CLI oraz konsola webowa |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ta witryna dokumentacji |

Każde repozytorium ma własny manifest pakietów i plik blokady (lockfile). Ich lokalizacje
wybiera się niezależnie. Kontrole źródeł w dokumentacji przyjmują ścieżkę do pobranej
osobno kopii roboczej Omni jako jawny argument; witryna nie wykrywa jej automatycznie
z katalogu nadrzędnego. Zastąp poniższe przykładowe ścieżki bezwzględne własnymi ścieżkami.

## Praca nad środowiskiem uruchomieniowym {#work-on-the-runtime}

Korzystaj z [wymagań środowiska uruchomieniowego](../getting-started/installation.md#prerequisites) dla budowanych pakietów oraz wersji pnpm zadeklarowanej w pliku `package.json` przestrzeni roboczej.
Docker jest wymagany w testach korzystających z usług zewnętrznych. Przed instalacją [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Projekt kieruje pakiety platformy oraz zależności zewnętrzne przez rejestr Omnitron. Zwykłe instalacje nie wymagają konta.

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

Polecenie `pnpm -F @omnitron-dev/omnitron typecheck` w Omnitronie sprawdza implementację
Node.js oraz każdy test serwerowy. `typecheck:tests` uruchamia osobno tę drugą kontrolę.
Fikstury serwerowe zachowują rygorystyczne ustawienia backendu wraz z rozwiązywaniem
modułów używanym przez Vitest. Polecenie `pnpm -F @omnitron/console typecheck` sprawdza
implementację przeglądarkową oraz wszystkie testy konsoli względem tych samych
kontraktów Prism i przeglądarki. Polecenia te działają w zadaniu sprawdzania typów CI
przestrzeni roboczej. Test, który kończy się powodzeniem, musi również być zgodny ze
swoimi aktualnymi typami publicznymi; nie ukrywaj przestarzałych pól fikstur ani
brakujących dowodów za rzutowaniami typów.

Przekazuj ścieżki testów bezpośrednio do skryptów pnpm, na przykład:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Główne polecenie `pnpm test` uruchamia zestaw testów przestrzeni roboczej. `pnpm test:ci`
uruchamia dedykowany projekt Compose, wykonuje ten zestaw i usuwa swoje zasoby testowe
niezależnie od powodzenia czy porażki. CI uruchamia pełny zestaw testów oprócz
ukierunkowanych bramek wydania i bezpieczeństwa; przejście ukierunkowanej bramki nie
zastępuje pełnego przebiegu. Do powtarzanych testów lokalnych używaj zamiast tego
`pnpm test:up` oraz `pnpm test:down`. Zestawy oparte na Redisie korzystają z prawdziwej
infrastruktury testowej również w CI. `USE_MOCK_REDIS=true` to jawny tryb wyłącznie
dla testów jednostkowych; niedostępność Redisa nie włącza go po cichu. Przeczytaj
[Testowanie](../testing/index.md), aby poznać różnice między testami jednostkowymi,
integracyjnymi i międzyśrodowiskowymi.

## Wspólna aktualizacja zależności {#update-dependencies-together}

Aktualizuj manifesty i plik blokady w odizolowanej kopii roboczej, a następnie zbuduj
i przetestuj kod przed zmianą działającego wdrożenia. Używaj wersji menedżera pakietów
przypiętej w `package.json`; starsze wersje pnpm nie odczytają każdego pliku blokady
utworzonego przez pnpm 12. Przestrzeń robocza przechowuje reguły rozwiązywania zależności,
łatki oraz jawne uprawnienia skryptów cyklu życia w `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Przeglądaj migracje wersji głównych (major) oraz zakresy zależności równorzędnych (peer).
Przechodnie nadpisanie bezpieczeństwa (override) wykraczające poza wersję główną wymaga
sprawdzenia kompatybilności z faktycznym API wywołującym; sama zmiana rozwiązywania
zależności nie potwierdza zgodności. Zachowuj kontrole łańcucha dostaw menedżera pakietów
i weryfikuj wyjątki dla konkretnych wersji. Uruchamiaj kontrole dla ścieżek środowiska
uruchomieniowego, przeglądarki i CLI, których dotyczą zmiany.

Przestrzeń robocza używa spłaszczonego (hoisted) układu pnpm zadeklarowanego w
`pnpm-workspace.yaml` (przypinając pnpm `12.31.0` w `package.json`, z głównymi polami
`workspaces` i `overrides` dla opcjonalnej zgodności z Bun).
Włącza standardowe archiwa `bundledDependencies` dla łańcucha narzędzi ekstrakcji bazy
wiedzy (KB): `ts-morph` wraz z drzewem zależności są pakowane z przetestowanego pliku
blokady. Pozwala to zachować poprawioną implementację glob w publikowanym pakiecie.
Odbiorcy wybierają własny układ instalacji i nie potrzebują nadpisań przestrzeni roboczej
Omnitron. Przeprowadź ponowną instalację za pomocą `pnpm install --frozen-lockfile` przy
zmianie układu przestrzeni roboczej; lokalna konfiguracja menedżera pakietów nie może
nadpisywać śledzonego układu.

Przestrzeń robocza instaluje natywny kompilator TypeScript 7 jako `@typescript/native`
oraz bieżące zgodne Compiler API jako `typescript` poprzez alias npm
`@typescript/typescript6`. `tsc` korzysta z natywnego kompilatora; ESLint i narzędzia
oparte na API korzystają z pakietu zgodności. Oba są narzędziami deweloperskimi, a nie
wymaganiami środowiska uruchomieniowego dla aplikacji.

`pnpm check:packages` pakuje każdy publiczny pakiet przestrzeni roboczej i weryfikuje,
czy wszystkie zadeklarowane eksporty, typy, samodzielne mapy źródeł (source maps) oraz
punkty wejścia poleceń znajdują się w archiwum (`pnpm exec xec check-packages --archives <inventory.json>`
waliduje już spakowany inwentarz wydania bez ponownego pakowania). CI uruchamia je po
zbudowaniu. Dodaj `--install-consumer /absolute/new/directory`, aby przetestować archiwa
w trzech niezależnych instalacjach. Środowisko uruchomieniowe CLI oraz Lumen korzystają
ze zwykłego `npm install`. Pełne SDK instaluje się ze świeżego pliku blokady za pomocą
`npm ci`. Każda instalacja weryfikuje archiwa i przeprowadza audyt swoich zależności
produkcyjnych. Przygotowanie wydania wymaga tego audytu oraz publicznych kontroli
środowiska uruchomieniowego, w tym ekstrakcji TypeScript i zapisu/odczytu dziennika
SQLite. Niedostępny audyt lub zgłoszona podatność powoduje niepowodzenie przygotowania;
czysty audyt przestrzeni roboczej nie zastępuje tej kontroli po stronie odbiorcy.

Gdy biblioteka osadza zależność deweloperską, wymień jej dokładną nazwę w
`package.json#tsup.noExternal` i użyj tej listy podczas budowania tsup. Kontrola źródeł
akceptuje takie dane wejściowe budowania; kontrola archiwum odrzuca import JavaScript
lub deklarację typów, które nadal wymagałyby obecności tego pakietu na maszynie odbiorcy.

Netron React dostarcza zarówno deklaracje ESM, jak i CommonJS. Pakiet testowy
wykorzystuje natywną obsługę `require(esm)` w Node.js 22.12+ dla swoich warunków
wejścia CommonJS. Waliduj aplikacje odbiorców względem tych samych artefaktów pakietów
i upewnij się, że Titan rozwiązuje się do jednej instancji na aplikację. Zachowaj
poprzedni plik blokady, artefakty i migawkę stanu na potrzeby wycofania zmian (rollback).
Niezmienny eksperyment przypinający starsze środowisko uruchomieniowe wymaga osobnej
rejestracji dla zaktualizowanego środowiska; zastąpienie zapisanych sum kontrolnych
zmienia eksperyment zamiast go odtwarzać.

Przestrzeń robocza Omnitron przypina Xec w swoim głównym manifeście. Manifesty pakietów oraz zatwierdzony plik blokady identyfikują każdą zależność i jej integralność. Konfiguracja przestrzeni roboczej deklaruje nadpisania i łatki. Podczas odtwarzania starszych kompilacji sprawdzaj otagowane wydanie, w tym wszelkie archiwa zapisane w katalogu `vendor/`. Uruchamiaj kontrole zależności oraz kontrole odbiorcy pakietów podczas aktualizacji tych danych wejściowych; nie dodawaj drugiego transportu SSH do Omnitronu.

Od wersji Omnitron 0.4.13 odtwarzanie kopii zapasowych wymaga kontraktu własności
wykonania z Xec Core 0.13.2. Przygotowanie wydania sprawdza zarówno zadeklarowaną
zależność aplikacji, jak i zainstalowany pakiet przed zmianą wersji lub rozpoczęciem
budowania. Lokalne odizolowane kompilacje powtarzają to sprawdzenie po zamrożonej
instalacji. Przy aktualizacji tego kontraktu opublikuj wymagany pakiet Xec i zaktualizuj
plik blokady przed przygotowaniem; brakujący kontrakt kończy się jawnym błędem. Istniejące
zapieczętowane archiwa nadal można sprawdzać lub publikować bez ich ponownego budowania.
Sterownikiem repozytorium pozostaje przypięte, udostępnione publicznie CLI; lokalnie
zbudowany plik binarny Xec nie zastępuje wymaganego, opublikowanego kontraktu
środowiska uruchomieniowego.

Odbiorca rozwijający kod w oparciu o źródła Omnitronu może używać względnych zależności
`link:` wskazujących na jedną kopię roboczą. Utrzymuj zgodność jego manifestów i nadpisań
przestrzeni roboczej. Narzędzie budujące wydania odtwarza ten układ przy użyciu czystych
klonów Git i sprawdza, czy każde powiązanie frameworka rozwiązuje się do wybranego klonu.
Pliki blokady pnpm 12 zawierają osobne dokumenty YAML dla narzędzi oraz pakietów
aplikacji; narzędzia wydawnicze odczytują graf importerów aplikacji z obu tych dokumentów.

## Praca nad dokumentacją {#work-on-the-documentation}

Sklonuj witrynę do wybranego katalogu. Kopia robocza Omni nie jest wymagana do
instalacji, podglądu ani zbudowania witryny z jej wydanym silnikiem renderującym:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Serwer deweloperski wypisuje swój lokalny adres URL. Przed przesłaniem zmiany uruchom
poniższe kontrole z katalogu głównego repozytorium witryny:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Kompilacja produkcyjna odrzuca uszkodzone odnośniki do stron i kotwice. Przetestuj
wyszukiwanie na kompilacji produkcyjnej za pomocą `pnpm serve`; lokalny indeks
wyszukiwania jest generowany podczas budowania.

Kontrole inwentarza źródeł wymagają dodatkowo rewizji źródeł Omni zapisanej w pliku
`src/data/api-index.json`. W przypadku zmiany wyłącznie w tekście poniższe polecenia
tworzą osobną kopię roboczą źródeł w tej rewizji. Uruchom je z katalogu głównego
witryny i wybierz nieużywaną lokalizację docelową dla `OMNI_SOURCE_DIR`; nie musi ona
współdzielić katalogu nadrzędnego z witryną:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Te kontrole inwentarza nie wymagają instalowania ani budowania środowiska uruchomieniowego
Omni. W przypadku istniejącej kopii roboczej źródeł ustaw `OMNI_SOURCE_DIR` na jej
ścieżkę bezwzględną i zweryfikuj jej commit za pomocą `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`
przed uruchomieniem `pnpm check:source "$OMNI_SOURCE_DIR"` z katalogu głównego witryny.

Kontrole te porównują inwentarze, polecenia CLI, podścieżki pakietów, wartości domyślne,
nazwy usług oraz pokrycie katalogu z kodem źródłowym. Weryfikują również wygenerowany
indeks API względem dokładnego commita tej kopii roboczej. Nie potwierdzają one, że każdy
przykład z dokumentacji się uruchamia; wykonaj samodzielnie przykłady, które zmieniasz.

Dokumentując nowsze publiczne interfejsy API, ustaw `OMNI_SOURCE_DIR` na czystą,
zatwierdzoną kopię roboczą platformy zawierającą te zmiany. Z katalogu głównego witryny
uruchom `pnpm docs:api "$OMNI_SOURCE_DIR"` i przejrzyj wygenerowany indeks wraz ze
zmianami w przewodnikach. Wypchnij ten dokładny commit Omni przed wypchnięciem witryny:
CI pobiera go przed weryfikacją dokumentacji i wskazują na niego odnośniki do deklaracji.
Nieopublikowana rewizja źródeł kończy się błędem podczas pobierania:
`upload-pack: not our ref`; wypchnij przejrzane źródła i uruchom kontrolę ponownie bez
zmiany przypięcia. Silnik renderujący witrynę i przykłady na żywo nadal używają
wydanych wersji Lumen oraz Prism z pliku blokady witryny.

## Tworzenie użytecznej strony {#write-a-useful-page}

Na początku określ rezultat i wymagania wstępne. Dla uruchamialnych przykładów podawaj
pełne nazwy plików, a fragmenty oznaczaj jako fragmenty. Wyjaśnij wartości domyślne
konfiguracji, błędy, zachowanie cyklu życia oraz kolejny krok operacyjny wszędzie tam,
gdzie mają one znaczenie dla czytelnika.

- Stosuj wielkość liter jak w zdaniu (sentence case), jawne języki bloków kodu oraz odnośniki względne.
- Ograniczaj odniesienia do podmiotów trzecich wyłącznie do faktycznych zależności lub integracji.
- Stosuj neutralne nazwy przykładowe i zarezerwowane domeny przykładowe.
- Odnoś się do publicznych ścieżek źródłowych, które rozwiąże świeża kopia robocza.
- Oznaczaj propozycje jako **Design RFC** i odróżniaj je od dostarczonych API.
- Dodaj stronę do `src/data/sidebars.json`, aby czytelnicy mogli ją odnaleźć.

## Wprowadzanie zmian w kodzie {#change-the-code}

Przestrzegaj obowiązujących w pakiecie konwencji oraz instrukcji repozytorium. Podczas
refaktoryzacji usuwaj zastąpione implementacje, aliasy i miejsca ich wywołań w tej samej
zmianie. Aktualizuj publiczne eksporty, testy i dokumentację jednocześnie, a w przypadku
zmiany publicznego kontraktu opisz migrację. Dla poprawki błędu dodaj test regresyjny,
który sprawdza błędne zachowanie.

Oznaczaj jawnie importy samych typów i używaj rozszerzeń `.js` dla względnych importów
ESM. Stosuj konfigurację lintowania i formatowania repozytorium.

## Przesyłanie zmiany {#submit-a-change}

Otwórz ukierunkowany pull request w zmienionym repozytorium. Opisz problem, wynikowe
zachowanie oraz kontrole, które faktycznie uruchomiłeś. Dołącz odnośnik do powiązanego PR
z dokumentacją, gdy kod i podręcznik muszą zmienić się razem.

Użyj opisowego tytułu w konwencji Conventional Commits, takiego jak
`fix(titan-cache): invalidate tagged entries` lub
`docs(netron): explain HTTP startup`.

## Proces wydawania wersji {#release-process}

Repozytorium wykorzystuje Xec jako silnik skryptowy. Zapisane w repozytorium receptury uruchamiaj przez przypięte CLI instalowane poleceniem `pnpm install --frozen-lockfile`; `pnpm release` wskazuje na ten sam punkt wejścia co `pnpm exec xec release`. Nie jest wymagany żaden tymczasowy publikator ani osobista konfiguracja powłoki.

Implementacje znajdują się w `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` oraz `update`. Rejestrują one swoje opcje, argumenty i podpolecenia aktualizacji bezpośrednio w Xec; nie istnieje żaden drugi parser argumentów ani alternatywny skrypt wydania. Użyj `pnpm exec xec release --help`, `pnpm exec xec update --help` lub `--help` dla konkretnego podpolecenia. Nieznane opcje, nadmiarowe argumenty oraz sprzeczne operacje wydania kończą się błędem jeszcze przed wykonaniem akcji.

Zaczynając od czystej gałęzi `main`, wybierz nieużywaną stabilną wersję `VERSION` i zapisz zmiany w sekcji `## [Unreleased]` pliku `CHANGELOG.md`. Przejrzyj wykaz pakietów oraz plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Próbne uruchomienie (dry run) sprawdza dostępność zdalnego tagu i pakietów bez rezerwowania wersji. Aby wykonać pełne wydanie, wyznaczony wydawca uruchamia na hoście operatora następne polecenie. **Wypycha ono kod źródłowy oraz tag, publikuje pakiety i tworzy wydanie w serwisie GitHub.** Działające usługi pozostają nienaruszone.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

Flaga `--ship` zleca przygotowanie środowiska Linux na GitHubie i oczekuje na wymagane zadania CI dla kodu źródłowego na tym konkretnym commicie. Xec weryfikuje zapieczętowaną partię oraz tag, zanim lokalny wydawca będzie mógł wysłać artefakty. Końcowe potwierdzenie `complete: true` pojawia się po przejściu kontroli archiwum, wersji, rewizji Git oraz opisu wydania (release notes). Flaga `--published` porównuje metadane publicznego rejestru z tagiem GitHub i wykazem niezależnie od lokalnych archiwów.

### Lokalne przygotowanie wydania {#prepare-a-release-locally}

Aby przeprowadzić oddzielne przygotowanie lokalne i późniejszą publikację, zacznij od dokładnego commita źródłowego.

```sh
pnpm exec xec release <version> --prepare
```

To polecenie zatwierdza zsynchronizowane wersje publiczne, buduje i sprawdza archiwa pakietów w odizolowanym eksporcie źródeł, a po akceptacji po stronie konsumenta tworzy lokalny tag z adnotacją. Publikacja wykorzystuje właśnie te zaakceptowane archiwa. Niezależne porównanie budowania, CI oraz natywne przejście/wycofanie (transition/rollback) należą do opisanej poniżej osobnej kwalifikacji środowiska uruchomieniowego; publikacja w npm nie wymaga tej kwalifikacji ani aktywacji instalacji.

Producent buduje i zamraża swoje środowisko uruchomieniowe raz. Xec pakuje każdy publiczny pakiet jednokrotnie, dodaje jego dokładne pochodzenie źródłowe (provenance), waliduje go (w tym samowystarczalne mapy źródeł wewnątrz spakowanych archiwów) i zachowuje wynikową niezmienną partię przed akceptacją konsumenta. Testy konsumenta odczytują dokładnie te same bajty archiwum; nigdy nie pakują zamiennika. Kontrakt ten wymaga opublikowanego Xec Ops. Dla wersji Omnitron 0.4.47 przestrzeń robocza i CLI przypinają kompatybilne pakiety Xec w zakresie `^0.13.11`. Zachowaj plik blokady zależności (lockfile) obecny w repozytorium.

Jeśli akceptacja się nie powiedzie, powtórz `--prepare` z tego samego czystego commita i tych samych danych wejściowych. Xec weryfikuje `producer.json` oraz każde archiwum, a następnie uruchamia akceptację w świeżej migawce zawierającej wyłącznie kod źródłowy. Instaluje narzędzia weryfikacyjne, ale nie przebudowuje producenta. Końcowy plik `release.json` jest zapisywany dopiero po pomyślnej akceptacji i posprzątaniu. Zmienione dane wejściowe lub uszkodzone archiwum skutkują jawną odmową, a nie nietrafieniem pamięci podręcznej (cache miss), które po cichu uruchamia kolejne budowanie.

Kwalifikacja środowiska uruchomieniowego weryfikuje zaakceptowane pierwsze budowanie i wykonuje jedno kolejne budowanie ze świeżego klonu oraz zamrożonej instalacji. Przygotowanie i kwalifikacja środowiska uruchomieniowego wykorzystują więc łącznie dwa niezależne, czyste budowania. Oba używają tego samego commita, wersji Node, platformy, architektury, przypiętego pnpm oraz polityki budowania, z wyłączonym odczytem pamięci podręcznej budowania. Środowisko jest jawnie zastępowane, a nie nakładane: wybierane są wymagane ustawienia systemu, narzędzi i pamięci podręcznej oraz publiczne dane wejściowe Vite; uprawnienia demona i zastane poświadczenia Turbo są wykluczane. Potwierdzenia wiążą skróty (digesty) środowiska i konfiguracji, zamrożony plik blokady oraz zainstalowane domknięcie sterowników Xec bez zapisywania wartości poświadczeń. Zmienna `NODE_OPTIONS` może ustawiać limity zasobów i diagnostyki, ale nie może wstrzykiwać zewnętrznych loaderów do procesu producenta. Obaj producenci uruchamiają oczekujące budowania zależności zgodnie z obowiązującą polityką pnpm w repozytorium, bez przywracania pamięci podręcznych natywnych efektów ubocznych. Zapieczętowane środowisko uruchomieniowe, Console oraz znormalizowane archiwa pakietów muszą być identyczne. Brakujące, zmienione lub niekompatybilne dowody przygotowania zatrzymują kwalifikację.
Zadania CI oraz zadania natywne nadal wykonują własne budowania specyficzne dla celu. Samodzielna bramka `pnpm check:reproducibility` wykonuje dwa świeże budowania, gdy nie dostarczono etapu przygotowania.

W ramach każdego budowania przestrzeni roboczej `pnpm build` uruchamia `scripts/ci/workspace-build.mjs`, zlecając zadania `build` i `build:titan` w jednym grafie Turbo oraz weryfikując zaplanowane zadania i hasze wejść względem `.turbo/runs/*.json`, dzięki czemu współdzielone wymagania wstępne wykonują się raz, przy zachowaniu zadeklarowanej kolejności. Polecenie `pnpm exec xec verify --ci --serial` uruchamia zestaw weryfikacji z flagami `--concurrency=1` oraz `--workspace-concurrency=1`, gdy izolujemy zasoby na ograniczonych środowiskach budujących. Pełne zadanie testów przestrzeni roboczej kończy to budowanie przed uruchomieniem `pnpm test:ci --only` z `TURBO_FORCE=true`: każdy zwykły test pakietu wykonuje się bez przywracania zapisanych wyników z pamięci podręcznej, a jego wymagania wstępne z budowania są już obecne. Zwykłe polecenie deweloperskie `pnpm test:ci` nadal buduje wymagania wstępne. Zmiany te eliminują powielaną pracę; łączny czas wydania zależy od zakończonych uruchomień lokalnych i zdalnych.

Zadanie reprodukowalności w CI instaluje tę samą zamrożoną przestrzeń roboczą przed uruchomieniem `pnpm check:reproducibility`, które wywołuje przypięty silnik Xec. Świeży runner nie zależy od globalnie zainstalowanego Xec ani od wyników budowania innego zadania.

Uruchom kwalifikację środowiska uruchomieniowego dla przejścia zarządzanej instalacji:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Flaga `--push-source` wypycha wyłącznie dokładną gałąź źródłową na potrzeby CI; pomiń ją, gdy publikacja w Git jest obsługiwana osobno. Niezależne porównanie budowania, CI oraz natywne przejście/wycofanie działają współbieżnie. Plik `.xec/release-policy.mjs` wybiera wykonawcę CI oraz dokładne wersje Node. To repozytorium korzysta z GitHub Actions; wdrożenie aplikacji nie wymaga GitHuba.

Kwalifikacja wiąże każdy wynik z kandydującym commitem, poprzednim backendem, polityką oraz wersją Node użytą do budowania. Wymaga przejścia wszystkich skonfigurowanych zadań CI oraz natywnego przejścia i wycofania na każdej skonfigurowanej wersji Node. Te kontrole dopuszczają aktualizacje środowiska uruchomieniowego; sama akceptacja npm ich nie spełnia. Utracona odpowiedź wywołania workflow (dispatch) jest uzgadniana za pomocą zapisanej intencji; powtórzenie polecenia nie wysyła duplikatu. Nieudane uruchomienie natywne pozostaje nieudane. Sprawdź je przed jawnym ponowieniem uruchomienia w serwisie GitHub; Xec zaobserwuje jego nową próbę po wznowieniu kwalifikacji.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Dowody przygotowania są zachowywane w katalogu `.release-artifacts/qualification/<commit>/preparation/`: plik `BUILD.json` środowiska uruchomieniowego rejestruje produkcję, natomiast `PREPARATION.json`, `sdk/` oraz `sdk-inventory.json` są finalizowane dopiero po zapieczętowaniu zaakceptowanej partii przez Xec. Sam plik `BUILD.json` nie stanowi akceptacji konsumenta ani uprawnienia do publikacji. Katalog kwalifikacji przechowuje `qualification.json` z dowodami każdego etapu, a także `QUALIFICATION.json` zaakceptowanego niezależnego budowania oraz archiwa środowiska uruchomieniowego i SDK. Przy wznowieniu ukończone etapy są ponownie weryfikowane i używane ponownie. Częściowy katalog budowania nie jest ukończonym potwierdzeniem. Powtórzenie `--qualify` wznawia tę kwalifikację środowiska uruchomieniowego; nie publikuje ono pakietów.

Polecenie `pnpm exec xec release <version> --status` sprawdza zaakceptowane archiwa npm oraz potwierdzenia publikacji bez budowania, wywoływania zadań workflow ani zmiany potwierdzeń. Raportuje gotowość do publikacji, a nie gotowość do aktywacji środowiska uruchomieniowego.

Natywne CI zachowuje faktycznie przetestowane środowiska uruchomieniowe Linux. Xec pobiera je, weryfikuje ich źródło, uruchomienie, próbę, sumę kontrolną archiwum oraz skrót środowiska uruchomieniowego, a następnie rozpakowuje je za pomocą walidatora archiwów Omnitron. Aby użyć zewnętrznego wolumenu budowania, umieść na tym wolumenie katalog roboczy wydania, katalog tymczasowy oraz pamięci podręczne menedżera pakietów. W systemach Unix Xec wymaga, aby `.release-artifacts` oraz jego katalog wersji były rzeczywistymi katalogami należącymi do operatora wydania z uprawnieniami `0700`. Zakończ proces z tego katalogu roboczego ze zdalnym repozytorium `origin` wskazującym na repozytorium projektu.

Przygotowanie pakietów sprawdza wspólnie CLI oraz Netron React, kompletne publiczne SDK oraz osobno pakiet Lumen. Kontrole SSR, MCP oraz przeglądarkowe pakietu Lumen korzystają z zainstalowanego pakietu i jego opcjonalnych zależności. Sprawdź `release.json`, skróty SHA-512 oraz `NOTES.md` w `.release-artifacts/<version>/<commit>/`.

Opublikuj zapieczętowaną partię:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Publikacja weryfikuje zaakceptowany wykaz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik blokady zależności. Brak akceptacji, niepełne posprzątanie lub zmienione dowody uniemożliwiają publikację. Nie powtarza ona budowań, kontroli konsumenta ani haszowania drzewa środowiska uruchomieniowego; proces publikacji może używać innej wersji Node lub innego środowiska niż zarejestrowany producent.

Przesyłać zapieczętowane archiwa może wyłącznie zarządzany wydawca. Workflow GitHub pobiera zależności anonimowo i nie może publikować. Lokalny operator wymaga pomyślnego wypchnięcia kodu źródłowego objętego CI dla dokładnej rewizji na gałęzi `main`, nawet dla osobno przygotowanej partii.

### Dostęp do rejestru i odzyskiwanie {#browser-approval-for-a-package-batch}

Zachowaj oryginalny commit wersji, tag z adnotacją oraz katalog `.release-artifacts/`. Użyj polecenia `pnpm exec xec release "$VERSION" --status`, aby ustalić, co pozostało do wykonania.

| Obserwacja | Następny krok |
| --- | --- |
| `waiting-for-preparation` | Powtórz pierwotne polecenie `--ship --managed-registry` na tym samym commicie, aby odnaleźć zapisane żądanie w GitHubie. |
| `awaiting-acceptance` | Powtórz `--prepare` w celu lokalnego przygotowania. Xec ponownie wykorzysta zapieczętowane archiwa. |
| `prepared` | Użyj `--finish --managed-registry`. Xec sprawdzi całą partię przed wypchnięciem tagu. |
| `partial-publication` | Sprawdź oryginalne potwierdzenia wysyłki. Po wyjaśnieniu wszelkich wątpliwości użyj `--resume --managed-registry` z dokładnym tagiem zdalnym. |
| `registry-receipts-complete` | Zweryfikuj stan za pomocą `--published`. Odzyskaj wydanie na GitHubie osobno, jeśli go brakuje. |

Niepewna wysyłka mogła już zakończyć się powodzeniem. Przed kontynuacją potwierdź zapisaną wersję u operatora rejestru. Zachowaj dziennik w nienaruszonym stanie. Ponowna wysyłka jest niebezpieczna jako test.

Aby odzyskać brakujące wydanie na GitHubie, ustaw `CHECKOUT` na katalog główny czystego checkoutu oryginalnego tagu wraz z jego oryginalnymi archiwami, notatkami i potwierdzeniami. Bieżący sterownik weryfikuje tag oraz pobrane archiwa i może utworzyć wydanie na GitHubie. Nie może natomiast wysyłać pakietów ani modyfikować istniejącego wydania.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Poprawianie nieprzesłanej wersji roboczej {#correct-an-unsubmitted-draft}

Jeśli kwalifikacja wykryje defekt po lokalnym przygotowaniu, zachowaj przygotowany commit w czystym checkoucie tego samego repozytorium wraz z oryginalnymi archiwami. Zatwierdź poprawkę na gałęzi `main`, a następnie uruchom `pnpm exec xec release <version> --supersede <old-checkout>` z poziomu `main`. Xec weryfikuje stare zapieczętowane artefakty, odrzuca jakikolwiek dziennik publikacji lub zdalny tag i zachowuje obiekt z adnotacją pod `refs/release-attempts/` przed usunięciem starego lokalnego tagu za pomocą operacji compare-and-swap. Nigdy nie zmienia wersji npm ani zdalnej referencji. Następnie powtórz przygotowanie na nowym commicie. Wydanie, które zostało już przesłane, musi zostać wznowione z użyciem dokładnie tych samych bajtów lub otrzymać nową wersję.

### Zarządzane aktualizacje kontrolera {#managed-controller-updates}

Xec koordynuje aktualizację za pośrednictwem istniejącego interfejsu API cyklu życia Omnitron. Demon odpowiada za sprawdzanie ról, niezmienne przypięcia środowiska uruchomieniowego, blokady operacji, postęp oraz wycofywanie zmian. Xec nie zatrzymuje usług przez SSH ani nie implementuje innego właściciela procesów.

Z kwalifikowanego checkoutu przygotuj wybrane zarejestrowane węzły zdalne dla opublikowanej wersji wydania:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Przepis importuje zachowane natywne środowiska uruchomieniowe, przygotowuje pasujące warianty w obszarze przejściowym i zwraca trwały plan Omnitron. Nie aktywuje ich jednak automatycznie. Przed zastosowaniem sprawdź ten plan oraz jego wpływ (podając `--release <version>` odpowiadające przeglądanemu planowi, a także `--managed-registry` podczas pobierania z zarządzanego rejestru):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Aby zakwalifikować opublikowaną wersję lub pobrać środowisko uruchomieniowe dla commita przed planowaniem, użyj `pnpm exec xec update qualify <version>` lub `pnpm exec xec update fetch <commit>`.

Zablokowana lub niepewna operacja zachowuje swoje potwierdzenie i zwraca niezerowy kod wyjścia wraz z uzasadnieniem kontrolera. Niekompatybilność migracji wymaga osobnego przejścia bazy danych; przepis nie omija tej odmowy.

Użyj `--request-id <uuid>`, aby ponownie wykorzystać znane żądanie planowania. Po utraconej odpowiedzi aktywacji sprawdź lub uzgodnij ten identyfikator; nigdy nie powtarzaj aktywacji w ciemno. Już zakwalifikowane środowisko uruchomieniowe z innego buildera można podać za pomocą `--runtime <directory>`. `--cli <executable>` wybiera CLI kontrolera floty.

Dla ukończonej partii lokalnego rozwoju użyj natywnego polecenia local-sync (lub `local-auto`, gdy zakres lokalnego stosu nie uległ zmianie):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Przygotowanie zwraca przegląd nadzoru, Console oraz dokładnych wyborów lokalnego stosu. Zastosowanie skrótu może zrestartować te aplikacje; najpierw zapoznaj się z zakresem i ograniczeniami odzyskiwania. Po przerwaniu sprawdź stan. Jeśli kandydat obsługuje już przejrzany stan, użyj `local-sync --review <sha256> --reconcile`; rejestruje ono pełną akceptację bez restartowania czegokolwiek. W razie potrzeby zażądaj przywrócenia za pomocą `local-sync --review <sha256> --rollback`. Wygasła obserwacja akceptacji pozostaje niepotwierdzona i sama w sobie nie autoryzuje kolejnego restartu. Ustaw `OMNITRON_DEV_CACHE` lub użyj `--cache-dir`, aby zachować zweryfikowane kompilacje między partiami. Sprawdzanie stanu, uzgadnianie i odzyskiwanie wykorzystują zachowane dowody i nie uruchamiają kompilacji. Pomocnicze polecenia lokalne obejmują `local-stage` (przygotowanie artefaktów kandydata bez ich stosowania), `local-cleanup` (`--status` do inspekcji pamięci podręcznej kompilacji lub `--installed --status` i `--installed --review <sha256>` do wycofywania nieużywanych zainstalowanych środowisk uruchomieniowych w `$OMNITRON_HOME/runtime/releases/` przy jednoczesnej ochronie 5 najnowszych wersji, ostatnio modyfikowanych drzew oraz aktywnych referencji, referencji rollback i referencji Dockera), `revalidate` (uruchomienie `stack revalidate --checkout-restart` przez zapieczętowane CLI `--reader-commit`), `reattest` (potwierdzenie uruchomienia lokalnego projektu w trybie zachowania stanu; zarówno `reattest`, jak i `local-auto` akceptują pełne commity konsumenckie SHA-1 lub SHA-256 pasujące do formatu obiektów repozytorium, podczas gdy `--reader-commit` i commity frameworka pozostają 40-znakowymi skrótami SHA-1) oraz `local-sync --reserve-console` / `--discard-console` pozwalające tworzyć i usuwać rezerwacje kontenerów Console. Czyste commity lokalne ponownie wykorzystują zweryfikowane zamrożone drzewo `node_modules` chronione przez `.runtime-build.lock`, natomiast weryfikacja przestrzeni na kompilację próbkuje wolne miejsce co 2 sekundy (w tym automatyczne wykrywanie wolumenu bazowego obrazu dysku w systemie macOS; dolny próg pojemności wynoszący 1/64, ograniczony do przedziału 1–8 GiB, można podnieść za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).

Do nienadzorowanych wdrożeń w systemie Linux oraz bezpośrednich zimnych wymian systemu hosta A→C użyj ujednoliconych poleceń wdrożeniowych i generatora launcherów:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` obsługuje `kind: 'platform'` (bezpośrednie przejścia Linux A→C), `kind: 'owner'` (dostarczony przez projekt `ownerAdapter` z obsługą konserwacji ruchu przychodzącego na hoście) oraz zarejestrowane polityki stosu (`stackAuto`). `xec host-client` zapisuje launcher o uprawnieniach `0700`, który zrzuca uprawnienia roota za pomocą `runuser`, aby uruchomić CLI zarejestrowanego konta usługi.

W przypadku przejścia obejmującego wyłącznie backend poniższe osobne polecenia zachowują właściciela wykonania. Xec uruchamia własnego Node'a i CLI zapieczętowanego kandydata, dzięki czemu mechanizmy dopuszczania rozumieją jego wymagania; `--cli` nie może zastąpić nowszego CLI starszą wersją podczas tych lokalnych operacji sprawdzania i stosowania:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Te polecenia zachowują właściciela wykonania. Wymagane przejście właściciela, guardiana lub schematu jest zgłaszane przez Omnitron i musi przebiegać zgodnie z własnym przejrzanym planem; nigdy nie jest po cichu łączone z aktualizacją backendu. Aktualizacja kontenera Console jest również osobną operacją usługową, gdy wymaga tego jego konfiguracja wdrożeniowa.

Próba generalna CI uruchamia wydanie przez rzeczywiste CLI Xec względem lokalnego rejestru loopback. Obejmuje ona częściową publikację, opóźnioną widoczność, sprzeczne skróty oraz dokładne referencje Git. Testy kwalifikacji pokrywają nieudane i pominięte zadania, utracone odpowiedzi wysyłki zadań, wznowione kompilacje i niekompletne dowody. Testy aktualizacji weryfikują, że planowanie nie może aktywować backendu oraz że niepewna aktywacja nie jest powtarzana.

## Zgłaszanie problemu {#report-a-problem}

W [zgłoszeniu dotyczącym kodu źródłowego](https://github.com/omnitron-dev/omni/issues/new) podaj wersje pakietów, wersję Node.js, system operacyjny, oczekiwane zachowanie, obserwowane zachowanie oraz minimalny przykład reprodukujący błąd. Problemy z dokumentacją zgłaszaj w [repozytorium witryny](https://github.com/omnitron-dev/website/issues/new). W przypadku zgłoszeń dotyczących bezpieczeństwa postępuj zgodnie z [polityką bezpieczeństwa](./security.md).

Wkład w projekt podlega licencji MIT projektu.
