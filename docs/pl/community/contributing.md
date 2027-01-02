---
sidebar_position: 1
id: "pl/community/contributing"
slug: "/pl/docs/community/contributing"
title: "Wkład w projekt"
description: "Skonfiguruj repozytorium kodu źródłowego lub dokumentacji i zweryfikuj konkretną zmianę."
locale: "pl"
canonicalId: "community/contributing"
canonicalSha256: "6a72f5993480029a"
---

# Wkład w projekt {#contributing}

Omnitron utrzymuje dwa publiczne repozytoria:

| Repozytorium | Zawartość |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Środowisko uruchomieniowe, pakiety, nadzorca, CLI oraz konsola webowa |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Niniejsza witryna dokumentacji |

Każde repozytorium ma własny manifest pakietu oraz plik lockfile. Ich lokalizacje wybieraj niezależnie. Testy weryfikujące dokumentację względem źródeł przyjmują ścieżkę do osobno pobranego repozytorium Omni jako jawny argument; witryna nie wykrywa go z katalogu nadrzędnego. Zastąp poniższe przykładowe ścieżki bezwzględne własnymi ścieżkami.

## Praca nad środowiskiem uruchomieniowym {#work-on-the-runtime}

Korzystaj z [wymagań środowiska uruchomieniowego](../getting-started/installation.md#prerequisites) odpowiednich dla budowanych pakietów oraz z wersji pnpm zadeklarowanej w pliku `package.json` obszaru roboczego.
Do testów korzystających z usług zewnętrznych wymagany jest Docker. Przed instalacją [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Projekt kieruje pakiety platformy oraz zależności firm trzecich przez rejestr Omnitron. Zwykła instalacja nie wymaga konta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Przed uruchomieniem pełnych testów obszaru roboczego wykonaj testy właściwego pakietu:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Polecenie `pnpm -F @omnitron-dev/omnitron typecheck` w projekcie Omnitron sprawdza implementację Node.js oraz każdy test serwerowy. `typecheck:tests` uruchamia wyłącznie to drugie sprawdzenie. Fixtury serwerowe zachowują rygorystyczne ustawienia backendu wraz z rozwiązywaniem modułów używanym przez Vitest. `pnpm -F @omnitron/console typecheck` weryfikuje implementację przeglądarkową oraz wszystkie testy Console względem tych samych kontraktów Prism i przeglądarkowych. Polecenia te są uruchamiane w zadaniu `typecheck` potoku CI obszaru roboczego.
Test przechodzący wykonanie musi również spełniać swoje aktualne typy publiczne; nie ukrywaj przestarzałych pól fixtur ani brakujących dowodów za rzutowaniami typów.

Przekazuj ścieżki testów bezpośrednio do skryptów pnpm, na przykład:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Główne polecenie `pnpm test` uruchamia zestaw testów obszaru roboczego. `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje ten zestaw i usuwa zasoby testowe niezależnie od powodzenia lub błędu. CI uruchamia pełny zestaw testów oprócz ukierunkowanych bramek wydania i bezpieczeństwa; przejście ukierunkowanej bramki nie zastępuje pełnego przebiegu. Do powtarzanych testów lokalnych używaj zamiast tego `pnpm test:up` oraz `pnpm test:down`. Zestawy oparte na Redis korzystają z prawdziwej infrastruktury testowej również w CI. `USE_MOCK_REDIS=true` jest jawnym trybem wyłącznie dla testów jednostkowych; niedostępność Redis nie powoduje automatycznego przełączenia na ten tryb. Przeczytaj [Testowanie](../testing/index.md), aby poznać różnice między testami jednostkowymi, integracyjnymi i międzyśrodowiskowymi.

## Wspólna aktualizacja zależności {#update-dependencies-together}

Aktualizuj manifesty oraz plik lockfile w odizolowanej kopii roboczej, a następnie zbuduj i przetestuj zmiany przed modyfikacją działającego wdrożenia. Używaj wersji menedżera pakietów przypiętej w `package.json`; starsza wersja pnpm nie odczyta każdego pliku lockfile wygenerowanego przez pnpm 12. Obszar roboczy przechowuje reguły rozwiązywania zależności, łatki oraz jawne uprawnienia skryptów cyklu życia w `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Przejrzyj migracje wersji głównych (major) oraz zakresy zależności `peer`. Przechodnie nadpisanie bezpieczeństwa (override) przekraczające wersję główną wymaga weryfikacji zgodności dla faktycznie używanego API; sama zmiana rozwiązywania wersji nie potwierdza kompatybilności. Zachowaj kontrole łańcucha dostaw menedżera pakietów i weryfikuj wyjątki dla konkretnych wersji. Uruchamiaj testy dla objętych zmianą ścieżek środowiska uruchomieniowego, przeglądarki oraz CLI.

Obszar roboczy korzysta z płaskiej (hoisted) struktury pnpm zadeklarowanej w `pnpm-workspace.yaml` (przypinającej pnpm `12.31.0` w `package.json`, wraz z głównymi polami `workspaces` i `overrides` dla opcjonalnej zgodności z Bun).
Włącza standardowe archiwa `bundledDependencies` dla łańcucha narzędzi ekstrakcji KB: `ts-morph` oraz jego drzewo zależności są pakowane z przetestowanego pliku lockfile. Pozwala to zachować poprawioną implementację glob w publikowanym pakiecie. Odbiorcy wybierają własny układ instalacji i nie potrzebują nadpisań obszaru roboczego Omnitron. Po zmianie układu obszaru roboczego przeinstaluj zależności poleceniem `pnpm install --frozen-lockfile`; lokalna konfiguracja menedżera pakietów nie może nadpisywać śledzonego układu.

Obszar roboczy instaluje natywny kompilator TypeScript 7 jako `@typescript/native` oraz bieżące zgodne Compiler API jako `typescript` za pośrednictwem aliasu npm `@typescript/typescript6`. `tsc` używa kompilatora natywnego; ESLint oraz narzędzia oparte na API używają pakietu zgodności. Oba są narzędziami programistycznymi, a nie wymaganiami uruchomieniowymi dla aplikacji.

`pnpm check:packages` pakuje każdy publiczny obszar roboczy i weryfikuje, czy wszystkie zadeklarowane eksporty, typy, samowystarczalne mapy źródeł (source maps) oraz punkty wejścia poleceń znajdują się w archiwum (`pnpm exec xec check-packages --archives <inventory.json>` waliduje już spakowany inwentarz wydania bez ponownego pakowania). CI uruchamia to polecenie po budowaniu. Dodaj `--install-consumer /absolute/new/directory`, aby przetestować archiwa w trzech niezależnych instalacjach. Środowisko uruchomieniowe CLI oraz Lumen korzystają ze zwykłego `npm install`. Pełne SDK instaluje się ze świeżego pliku lockfile za pomocą `npm ci`. Każda instalacja weryfikuje archiwa i przeprowadza audyt zależności produkcyjnych. Przygotowanie wydania wymaga tego audytu oraz publicznych testów środowiska uruchomieniowego, w tym ekstrakcji TypeScript i zapisu/odczytu dziennika SQLite. Niedostępny audyt lub zgłoszona podatność przerywa przygotowanie; czysty audyt obszaru roboczego nie może zastąpić tej weryfikacji po stronie odbiorcy.

Gdy biblioteka osadza zależność deweloperską, wymień jej dokładną nazwę w `package.json#tsup.noExternal` i użyj tej listy podczas budowania przez tsup. Kontrola źródeł akceptuje ten parametr budowania; kontrola archiwum odrzuca import JavaScript lub deklarację typu, która nadal wymagałaby obecności pakietu na maszynie odbiorcy.

Netron React dostarcza deklaracje zarówno ESM, jak i CommonJS. Pakiet testowy wykorzystuje natywną obsługę `require(esm)` w Node.js 22.12+ dla swoich warunków wejścia CommonJS. Waliduj aplikacje odbiorców na tych samych artefaktach pakietów i upewnij się, że Titan rozwiązuje się do jednej instancji na aplikację. Zachowaj poprzedni lockfile, artefakty oraz migawkę stanu na potrzeby wycofania (rollback). Niemodyfikowalny eksperyment przypinający starsze środowisko uruchomieniowe wymaga osobnej rejestracji dla zaktualizowanego środowiska; zastąpienie jego zapisanych skrótów zmienia eksperyment zamiast go odtwarzać.

Obszar roboczy Omnitron przypina Xec w swoim głównym manifeście. Manifesty pakietów oraz zatwierdzony lockfile identyfikują każdą zależność i jej integralność. Konfiguracja obszaru roboczego deklaruje nadpisania i łatki. Przy odtwarzaniu starszych kompilacji sprawdzaj otagowane wydanie, w tym wszelkie archiwa zapisane w `vendor/`. Podczas aktualizacji tych wejść uruchamiaj testy zależności oraz testy pakietów po stronie odbiorcy; nie dodawaj drugiego transportu SSH do Omnitron.

Od wersji Omnitron 0.4.13 odzyskiwanie kopii zapasowych wymaga kontraktu własności wykonania Xec Core 0.13.2. Przygotowanie wydania sprawdza zarówno zadeklarowaną zależność aplikacji, jak i zainstalowany pakiet przed zmianą wersji lub rozpoczęciem budowania. Lokalne odizolowane kompilacje powtarzają to sprawdzenie po zamrożonej instalacji. Przy aktualizacji tego kontraktu opublikuj wymagany pakiet Xec i zaktualizuj lockfile przed przygotowaniem wydania; brak kontraktu powoduje jawny błąd. Istniejące zapieczętowane archiwa nadal można sprawdzać lub publikować bez ich ponownego budowania. Sterownikiem repozytorium pozostaje przypięte opublikowane CLI; lokalnie zbudowana binarka Xec nie zastępuje wymaganego opublikowanego kontraktu uruchomieniowego.

Odbiorca rozwijający kod bezpośrednio na źródłach Omnitron może używać względnych zależności `link:` wskazujących na jedną kopię roboczą. Utrzymuj spójność jego manifestów oraz nadpisań obszaru roboczego. Kreator wydań odtwarza ten układ na czystych klonach Git i sprawdza, czy każde dowiązanie frameworka wskazuje na wybrany klon. Pliki lockfile pnpm 12 zawierają oddzielne dokumenty YAML dla pakietów narzędziowych i aplikacyjnych; narzędzia wydawnicze odczytują graf importerów aplikacji w obrębie tych dokumentów.

## Praca nad dokumentacją {#work-on-the-documentation}

Sklonuj witrynę do wybranego katalogu. Kopia robocza Omni nie jest wymagana do instalacji, podglądu ani zbudowania witryny z użyciem jej opublikowanego silnika renderującego:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Serwer deweloperski wypisuje swój lokalny adres URL. Przed wysłaniem zmiany uruchom z katalogu głównego repozytorium witryny następujące sprawdzenia:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Budowanie produkcyjne odrzuca uszkodzone linki do stron oraz kotwice. Przetestuj wyszukiwanie na kompilacji produkcyjnej za pomocą `pnpm serve`; lokalny indeks wyszukiwania jest generowany podczas budowania.

Testy inwentarza źródeł wymagają dodatkowo rewizji kodu Omni zapisanej w `src/data/api-index.json`. W przypadku zmiany wyłącznie w treści opisowej poniższe polecenia tworzą osobną kopię roboczą źródeł w tej rewizji. Uruchom je z katalogu głównego witryny i wybierz nieużywaną ścieżkę docelową dla `OMNI_SOURCE_DIR`; nie musi ona dzielić katalogu nadrzędnego z witryną:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Te testy inwentarza nie wymagają instalacji ani budowania środowiska uruchomieniowego Omni. W przypadku istniejącej kopii roboczej źródeł ustaw `OMNI_SOURCE_DIR` na jej ścieżkę bezwzględną i przed uruchomieniem `pnpm check:source "$OMNI_SOURCE_DIR"` z katalogu głównego witryny zweryfikuj jej commit poleceniem `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD`.

Testy te porównują inwentarze, polecenia CLI, podścieżki pakietów, wartości domyślne, nazwy usług oraz pokrycie katalogu z kodem źródłowym. Weryfikują również wygenerowany indeks API względem dokładnego commita tej kopii roboczej. Nie dowodzą one, że każdy przykład w dokumentacji działa; wykonuj przykłady, które modyfikujesz.

Dokumentując nowsze publiczne API, ustaw `OMNI_SOURCE_DIR` na czystą, zatwierdzoną kopię roboczą platformy zawierającą te zmiany. Z katalogu głównego witryny uruchom `pnpm docs:api "$OMNI_SOURCE_DIR"` i przejrzyj wygenerowany indeks wraz ze zmianami w przewodnikach. Wypchnij ten dokładny commit Omni przed wypchnięciem witryny: CI pobiera go przed weryfikacją dokumentacji, a linki do deklaracji wskazują właśnie na niego. Nieopublikowana rewizja źródeł kończy się błędem podczas pobierania z komunikatem `upload-pack: not our ref`; wypchnij przejrzany kod źródłowy i uruchom sprawdzenie ponownie bez zmiany przypiętej wersji. Silnik renderujący witryny oraz działające przykłady nadal korzystają z opublikowanych wersji Lumen i Prism zapisanych w pliku lockfile witryny.

## Pisanie użytecznej strony {#write-a-useful-page}

Najpierw określ rezultat oraz wymagania wstępne. Dla przykładów uruchamialnych podawaj pełne nazwy plików, a fragmenty kodu oznaczaj jako fragmenty. Wyjaśniaj domyślne ustawienia konfiguracji, błędy, zachowanie cyklu życia oraz kolejny krok operacyjny tam, gdzie mają one wpływ na czytelnika.

- Stosuj pisownię jak w zwykłym zdaniu (sentence case), jawnie określone języki bloków kodu oraz linki względne.
- Odnośniki do rozwiązań firm trzecich utrzymuj powiązane z rzeczywistymi zależnościami lub integracjami.
- Używaj neutralnych nazw w przykładach oraz zastrzeżonych domen przykładowych.
- Linkuj do publicznych ścieżek źródłowych, które świeża kopia robocza jest w stanie rozwiązać.
- Propozycje oznaczaj jako **Design RFC** i wyraźnie odróżniaj je od dostarczonych API.
- Dodaj stronę do `src/data/sidebars.json`, aby czytelnicy mogli ją znaleźć.

## Modyfikacja kodu {#change-the-code}

Stosuj się do istniejących konwencji pakietu oraz instrukcji repozytorium. Podczas refaktoryzacji usuwaj wyparte implementacje, aliasy oraz ich wywołania w ramach tej samej zmiany. Aktualizuj publiczne eksporty, testy i dokumentację jednocześnie oraz dokumentuj migrację przy zmianie kontraktu publicznego. W przypadku poprawki błędu dodaj test regresyjny sprawdzający wadliwe zachowanie.

Utrzymuj jawne importy wyłącznie typowe (`type-only`) i używaj rozszerzeń `.js` dla względnych importów ESM. Korzystaj z konfiguracji lintowania i formatowania repozytorium.

## Zgłaszanie zmiany {#submit-a-change}

Otwórz skoncentrowany pull request w repozytorium, w którym wprowadzono zmianę. Opisz problem, wynikowe zachowanie oraz sprawdzenia, które faktycznie uruchomiłeś. Podlinkuj powiązany PR z dokumentacją, gdy kod i podręcznik wymagają jednoczesnej zmiany.

Użyj opisowego tytułu w konwencji Conventional Commits, na przykład
`fix(titan-cache): invalidate tagged entries` lub
`docs(netron): explain HTTP startup`.

## Proces wydania {#release-process}

Repozytorium wykorzystuje Xec jako silnik skryptowy. Zapisane w repozytorium receptury uruchamia się przez przypięte CLI zainstalowane poleceniem `pnpm install --frozen-lockfile`; `pnpm release` to ten sam punkt wejścia co `pnpm exec xec release`. Nie jest wymagany żaden tymczasowy wydawca ani indywidualna konfiguracja powłoki.

Implementacje znajdują się w `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` oraz `update`. Rejestrują one swoje opcje, argumenty i podpolecenia aktualizacji bezpośrednio w Xec; nie ma drugiego parsera argumentów ani alternatywnego skryptu wydania. Użyj `pnpm exec xec release --help`, `pnpm exec xec update --help` albo `--help` konkretnego podpolecenia. Nieznane opcje, nadmiarowe argumenty oraz sprzeczne operacje wydania kończą się błędem przed rozpoczęciem akcji.

Na czystej gałęzi `main` wybierz nieużywaną, stabilną wersję `VERSION` i zapisz zmiany pod nagłówkiem `## [Unreleased]` w pliku `CHANGELOG.md`. Sprawdź inwentarz pakietów oraz plan.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Próbne uruchomienie (dry run) sprawdza dostępność zdalnego tagu i pakietów bez rezerwowania wersji. Aby przeprowadzić pełne wydanie, wyznaczony wydawca uruchamia kolejne polecenie na hoście operatora. **Wypycha ono kod źródłowy oraz tag, publikuje pakiety i tworzy wydanie na GitHubie.** Działające usługi pozostają nienaruszone.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

Flaga `--ship` zleca przygotowanie środowiska Linux na GitHubie i czeka na wymagane zadania CI dla kodu źródłowego na tym konkretnym commicie. Xec weryfikuje zapieczętowaną partię oraz tag, zanim lokalny wydawca będzie mógł wysłać pakiety. Końcowe potwierdzenie `complete: true` pojawia się po sprawdzeniu archiwów, wersji, rewizji Git oraz notatek do wydania. Flaga `--published` porównuje metadane publicznego rejestru z tagiem i inwentarzem na GitHubie niezależnie od lokalnych archiwów.

### Przygotowanie lokalne {#prepare-a-release-locally}

Aby oddzielić lokalne przygotowanie od późniejszej publikacji, zacznij od konkretnego commita źródłowego.

```sh
pnpm exec xec release <version> --prepare
```

To polecenie commituje zsynchronizowane wersje publiczne, buduje i weryfikuje archiwa pakietów w odizolowanym eksporcie źródeł oraz tworzy lokalny tag z adnotacją po przejściu testów akceptacyjnych konsumenta. Publikacja korzysta właśnie z tych zaakceptowanych archiwów. Niezależne porównanie budowania, CI oraz natywne przejście i wycofanie należą do osobnej kwalifikacji środowiska uruchomieniowego opisanej poniżej; publikacja w npm nie wymaga tej kwalifikacji ani nie aktywuje instalacji.

Producent buduje i zamraża swoje środowisko uruchomieniowe jednokrotnie. Xec pakuje każdy pakiet publiczny raz, dodaje dokładne informacje o pochodzeniu źródeł (source provenance), waliduje go (w tym samodzielne mapy źródeł wewnątrz spakowanych archiwów) i zachowuje wynikową niezmienną partię przed akceptacją konsumenta. Testy konsumenta odczytują te same bajty archiwum i nigdy nie tworzą zastępczej paczki. Ten kontrakt wymaga opublikowanych pakietów Xec Ops. Dla Omnitron 0.4.51 obszar roboczy i CLI przypinają kompatybilne pakiety Xec w zakresie `^0.13.11`. Zachowaj plik lockfile znajdujący się w repozytorium.

Jeśli akceptacja się nie powiedzie, powtórz `--prepare` na tym samym czystym commicie i z tymi samymi danymi wejściowymi. Xec weryfikuje `producer.json` oraz każde archiwum, a następnie uruchamia akceptację w świeżym migawkowym eksporcie samych źródeł. Instaluje narzędzia weryfikacyjne, ale nie przebudowuje producenta. Końcowy plik `release.json` jest zapisywany dopiero po pomyślnej akceptacji i posprzątaniu. Zmienione dane wejściowe lub uszkodzone archiwum skutkują jawną odmową wykonania, a nie chybieniem pamięci podręcznej, które po cichu uruchamia kolejne budowanie.

Kwalifikacja środowiska uruchomieniowego weryfikuje pierwsze zaakceptowane budowanie i wykonuje jeszcze jedno budowanie ze świeżego pobrania kodu oraz zamrożonej instalacji. Przygotowanie i kwalifikacja środowiska uruchomieniowego wykorzystują więc łącznie dwa niezależne, czyste budowania. Oba używają tego samego commita, wersji Node, platformy, architektury, przypiętej wersji pnpm oraz polityki budowania, z wyłączonym odczytem z pamięci podręcznej budowania. Środowisko jest jawnie zastępowane, a nie nakładane: wybierane są wymagane ustawienia systemu, narzędzi i pamięci podręcznej oraz publiczne dane wejściowe Vite; uprawnienia demona i zastane poświadczenia Turbo z otoczenia są wykluczane. Potwierdzenia wiążą skróty środowiska i konfiguracji, zamrożony lockfile oraz domknięcie zainstalowanych sterowników Xec bez zapisywania wartości poświadczeń. Zmienna `NODE_OPTIONS` może ustawiać limity zasobów i diagnostyki, ale nie może wstrzykiwać zewnętrznych loaderów do producenta. Obaj producenci uruchamiają oczekujące budowania zależności zgodnie z polityką pnpm zapisaną w repozytorium, bez przywracania natywnych pamięci podręcznych efektów ubocznych. Zapieczętowane środowisko uruchomieniowe, Console oraz znormalizowane archiwa pakietów muszą być identyczne. Brakujący, zmieniony lub niekompatybilny dowód przygotowania zatrzymuje kwalifikację. Zadania CI oraz zadania natywne nadal wykonują własne budowania dla docelowych platform. Samodzielna bramka `pnpm check:reproducibility` wykonuje dwa świeże budowania, jeśli nie dostarczono wcześniejszego przygotowania.

W ramach każdego budowania obszaru roboczego `pnpm build` uruchamia `scripts/ci/workspace-build.mjs`, zlecając zadania `build` oraz `build:titan` w jednym grafie Turbo i weryfikując zaplanowane zadania oraz skróty wejść względem `.turbo/runs/*.json`, dzięki czemu wspólne wymagania wstępne wykonują się raz przy zachowaniu zadeklarowanej kolejności. Polecenie `pnpm exec xec verify --ci --serial` uruchamia zestaw weryfikacyjny z flagami `--concurrency=1` oraz `--workspace-concurrency=1` w celu izolacji na maszynach budujących o ograniczonych zasobach. Pełne zadanie testowe obszaru roboczego kończy to budowanie przed uruchomieniem `pnpm test:ci --only` z `TURBO_FORCE=true`: każdy zwykły test pakietu wykonuje się bez przywracania wyników z pamięci podręcznej, a jego zbudowane wymagania wstępne są już gotowe. Zwykłe polecenie deweloperskie `pnpm test:ci` nadal buduje wymagania wstępne. Zmiany te eliminują powielaną pracę; łączny czas trwania wydania zależy od ukończonych uruchomień lokalnych i zdalnych.

Zadanie powtarzalności (reproducibility) w CI instaluje ten sam zamrożony obszar roboczy przed uruchomieniem `pnpm check:reproducibility`, które wywołuje przypięty silnik Xec. Świeży runner nie jest zależny od globalnie zainstalowanego Xec ani od wyników budowania z innego zadania.

Uruchom kwalifikację środowiska uruchomieniowego dla przejścia zarządzanej instalacji:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

Flaga `--push-source` wypycha wyłącznie dokładną gałąź źródłową na potrzeby CI; pomiń ją, gdy publikacja w Git jest obsługiwana osobno. Niezależne porównanie budowania, CI oraz natywne przejście i wycofanie działają równolegle. Plik `.xec/release-policy.mjs` wybiera wykonawcę CI oraz dokładne wersje Node. To repozytorium korzysta z GitHub Actions; wdrożenie aplikacji nie wymaga GitHuba.

Kwalifikacja wiąże każdy wynik z kandydującym commitem, poprzednim backendem, polityką oraz wersją Node używaną do budowania. Wymaga przejścia wszystkich skonfigurowanych zadań CI oraz natywnego przejścia i wycofania na każdej skonfigurowanej wersji Node. Kontrole te dopuszczają aktualizacje środowiska uruchomieniowego; sama akceptacja npm ich nie spełnia. Utracona odpowiedź wywołania przepływu pracy (workflow dispatch) jest uzgadniana na podstawie zapisanej intencji; powtórzenie polecenia nie wysyła duplikatu. Nieudane uruchomienie natywne pozostaje oznaczone jako nieudane. Sprawdź je przed jawnym ponowieniem uruchomienia na GitHubie; po wznowieniu kwalifikacji Xec wykryje nową próbę.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Dowody przygotowania są przechowywane w `.release-artifacts/qualification/<commit>/preparation/`: plik `BUILD.json` środowiska uruchomieniowego rejestruje produkcję, natomiast `PREPARATION.json`, `sdk/` oraz `sdk-inventory.json` są finalizowane dopiero po zapieczętowaniu zaakceptowanej partii przez Xec. Sam plik `BUILD.json` nie stanowi akceptacji konsumenta ani upoważnienia do publikacji. Katalog kwalifikacji przechowuje `qualification.json` z dowodami każdego etapu, a także plik `QUALIFICATION.json` zaakceptowanego niezależnego budowania oraz archiwa środowiska uruchomieniowego i SDK. Przy wznowieniu ukończone etapy są ponownie weryfikowane i wykorzystywane ponownie. Częściowo zbudowany katalog nie jest ukończonym potwierdzeniem. Powtórzenie `--qualify` wznawia tę kwalifikację środowiska uruchomieniowego; nie publikuje ono pakietów.

Polecenie `pnpm exec xec release <version> --status` sprawdza zaakceptowane archiwa npm i potwierdzenia publikacji bez wykonywania budowań, wywoływania przepływów pracy ani modyfikowania potwierdzeń. Raportuje gotowość do publikacji, a nie gotowość do aktywacji środowiska uruchomieniowego.

Natywne CI zachowuje faktycznie przetestowane linuksowe środowiska uruchomieniowe. Xec pobiera je, weryfikuje ich źródło, uruchomienie, próbę, sumę kontrolną archiwum oraz skrót środowiska uruchomieniowego, a następnie rozpakowuje je za pomocą walidatora archiwów Omnitron. Aby użyć zewnętrznego wolumenu budowania, umieść na nim kopię roboczą wydania, katalog tymczasowy oraz pamięci podręczne menedżera pakietów. W systemach Unix Xec wymaga, aby katalog `.release-artifacts` oraz katalog jego wersji były rzeczywistymi katalogami należącymi do operatora wydania z uprawnieniami `0700`. Zakończ operację z tej kopii roboczej z `origin` wskazującym na repozytorium projektu.

Przygotowanie pakietów testuje wspólnie CLI i Netron React, kompletne publiczne SDK oraz osobno Lumen. Kontrole SSR, MCP oraz przeglądarkowe pakietu Lumen wykorzystują zainstalowany pakiet i jego opcjonalne zależności. Sprawdź plik `release.json`, skróty SHA-512 oraz `NOTES.md` w `.release-artifacts/<version>/<commit>/`.

Opublikuj zapieczętowaną partię:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Publikacja weryfikuje zaakceptowany inwentarz archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik lockfile zależności. Brak akceptacji, niekompletne posprzątanie lub zmienione dowody uniemożliwiają publikację. Nie powtarza ona budowań, testów konsumenta ani wyliczania skrótów drzewa środowiska uruchomieniowego; proces publikujący może używać innej wersji Node lub innego środowiska niż zarejestrowany producent.

Wyłącznie zarządzany wydawca może przesłać zapieczętowane archiwa. Przepływ pracy na GitHubie pobiera zależności anonimowo i nie może publikować. Lokalny operator potrzebuje udanego wypchnięcia kodu do CI źródłowego dla tej konkretnej rewizji na gałęzi `main`, nawet w przypadku partii przygotowanej osobno.

### Dostęp do rejestru i odzyskiwanie {#browser-approval-for-a-package-batch}

Zachowaj oryginalny commit wersji, tag z adnotacją oraz katalog `.release-artifacts/`.
Użyj `pnpm exec xec release "$VERSION" --status`, aby ustalić, co jeszcze pozostało do wykonania.

| Obserwacja | Następny krok |
| --- | --- |
| `waiting-for-preparation` | Powtórz pierwotne polecenie `--ship --managed-registry` na tym samym commicie, aby odnaleźć zapisane żądanie GitHub. |
| `awaiting-acceptance` | Powtórz `--prepare` dla przygotowania lokalnego. Xec ponownie wykorzysta zapieczętowane archiwa. |
| `prepared` | Użyj `--finish --managed-registry`. Xec zweryfikuje całą partię przed wypchnięciem tagu. |
| `partial-publication` | Sprawdź oryginalne potwierdzenia wysyłki. Po wyjaśnieniu wszelkich niepewności użyj `--resume --managed-registry` z dokładnym zdalnym tagiem. |
| `registry-receipts-complete` | Zweryfikuj `--published`. Jeśli brakuje wydania GitHub, odzyskaj je osobno. |

Niepewna wysyłka mogła już zakończyć się powodzeniem. Przed kontynuowaniem
potwierdź zapisaną wersję u operatora rejestru. Zachowaj dziennik w nienaruszonym stanie.
Powtórna wysyłka jako test jest niebezpieczna.

Aby odzyskać brakujące wydanie GitHub, ustaw `CHECKOUT` na katalog główny czystej
kopii roboczej oryginalnego tagu wraz z jej oryginalnymi archiwami, notatkami i potwierdzeniami.
Bieżący sterownik weryfikuje tag oraz pobrane archiwa i może utworzyć
wydanie GitHub. Nie może natomiast wysyłać pakietów ani modyfikować istniejącego wydania.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Poprawa nieprzesłanej wersji roboczej {#correct-an-unsubmitted-draft}

Jeśli kwalifikacja wykryje defekt po lokalnym przygotowaniu, zachowaj przygotowany
commit w czystej kopii roboczej tego samego repozytorium wraz z jego oryginalnymi archiwami.
Zatwierdź poprawkę na gałęzi `main`, a następnie uruchom
`pnpm exec xec release <version> --supersede <old-checkout>` z poziomu `main`.
Xec weryfikuje stare zapieczętowane artefakty, odrzuca każdy dziennik publikacji lub zdalny
tag i zachowuje obiekt z adnotacją pod `refs/release-attempts/` przed
usunięciem starego tagu lokalnego za pomocą operacji compare-and-swap. Nigdy nie zmienia wersji npm
ani zdalnej referencji. Następnie powtórz przygotowanie na nowym commicie. Wydanie, które
zostało już przesłane, musi wznowić dokładnie te same bajty lub użyć nowej wersji.

### Zarządzane aktualizacje kontrolera {#managed-controller-updates}

Xec koordynuje aktualizację za pośrednictwem istniejącego API cyklu życia systemu Omnitron. Demon
odpowiada za sprawdzanie ról, niezmienne przypięcia środowiska uruchomieniowego, blokady operacji, postęp oraz wycofywanie zmian (rollback).
Xec nie zatrzymuje usług przez SSH ani nie implementuje własnego nadzorcy procesów.

Z poziomu zakwalifikowanej kopii roboczej przygotuj wybrane zarejestrowane węzły zdalne dla
opublikowanej wersji wydania:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Przepis importuje zachowane natywne środowiska uruchomieniowe, przygotowuje pasujące warianty i
zwraca trwały plan Omnitron. Nie aktywuje ich jednak. Przejrzyj ten plan oraz
jego wpływ przed zastosowaniem (podając `--release <version>` zgodnie z
przejrzanym planem, a także `--managed-registry` przy pobieraniu z rejestru zarządzanego):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Aby zakwalifikować opublikowaną wersję lub pobrać środowisko uruchomieniowe commita przed planowaniem, użyj
`pnpm exec xec update qualify <version>` lub `pnpm exec xec update fetch <commit>`.

Zablokowana lub niepewna operacja zachowuje swoje potwierdzenie i zwraca niezerowy kod
wyjścia wraz z powodem podanym przez kontroler. Niekompatybilność migracji wymaga osobnego
przejścia bazy danych; przepis nie omija tej odmowy.

Użyj `--request-id <uuid>`, aby ponownie wykorzystać znane żądanie planowania. Po utracie
odpowiedzi aktywacyjnej sprawdź lub uzgodnij to ID; nigdy nie ponawiaj aktywacji
na ślepo. Już zakwalifikowane środowisko uruchomieniowe z innego buildera można podać za pomocą
`--runtime <directory>`. `--cli <executable>` wybiera CLI kontrolera floty.

W przypadku ukończonej partii zmian w lokalnym środowisku deweloperskim użyj natywnego polecenia local-sync (lub
`local-auto`, gdy zakres lokalnego stosu nie uległ zmianie):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Przygotowanie zwraca przegląd nadzoru, Console oraz dokładnych wyborów lokalnego
stosu. Zastosowanie skrótu może zrestartować te aplikacje; najpierw zapoznaj się z zakresem
oraz ograniczeniami przywracania. Po przerwaniu sprawdź status. Jeśli
kandydat już obsługuje przejrzany stan, użyj
`local-sync --review <sha256> --reconcile`; obserwuje ono pełną akceptację bez
restartowania czegokolwiek. W razie potrzeby zleć przywrócenie za pomocą
`local-sync --review <sha256> --rollback`. Wygasła obserwacja akceptacji
pozostaje niepotwierdzona i sama w sobie nie upoważnia do kolejnego restartu. Ustaw
`OMNITRON_DEV_CACHE` lub użyj `--cache-dir`, aby zachować zweryfikowane kompilacje między partiami.
Sprawdzanie statusu, uzgadnianie i odzyskiwanie korzystają z zachowanych dowodów i nie uruchamiają kompilacji.
Pomocnicze polecenia lokalne obejmują `local-stage` (przygotowanie artefaktów kandydata bez
stosowania), `local-cleanup` (`--status` do inspekcji pamięci podręcznych kompilacji lub `--installed --status`
i `--installed --review <sha256>` do wycofywania nieużywanych zainstalowanych środowisk uruchomieniowych w
`$OMNITRON_HOME/runtime/releases/`, przy jednoczesnej ochronie 5 najnowszych wersji, ostatnio
modyfikowanych drzew oraz odniesień aktywnych, rollback i Dockera), `revalidate` (uruchomienie
`stack revalidate --checkout-restart` przez zapieczętowane CLI `--reader-commit`), `reattest`
(potwierdzenie uruchomienia z zachowaniem stanu dla jednego lokalnego projektu; zarówno `reattest`, jak i `local-auto`
akceptują pełne commity konsumenta SHA-1 lub SHA-256 zgodne z formatem obiektów repozytorium,
podczas gdy `--reader-commit` i commity frameworka pozostają 40-znakowymi skrótami SHA-1, a
`local-auto` weryfikuje każde osobno zaakceptowane przekazanie `scopedReview` z `stack-reattest`
przez `omnitron --json sdk status --project-dir <root> --stack <stack>`
przed przygotowaniem i przed aktywacją) oraz
`local-sync --reserve-console` / `--discard-console`, aby zarezerwować lub zwolnić kontener Console.
Czyste lokalne commity ponownie wykorzystują zweryfikowane zamrożone drzewo `node_modules` pod
`.runtime-build.lock`, natomiast kontrola miejsca na kompilację próbkuje wolne miejsce co 2 sekundy
(w tym automatyczne wykrywanie woluminu bazowego obrazów dysków macOS; próg minimalny 1/64
pojemności, ograniczony do 1–8 GiB, można podnieść za pomocą `OMNITRON_DEV_CACHE_RESERVE_MIB`).

W przypadku bezobsługowych wdrożeń na Linuksie oraz bezpośrednich zimnych wymian systemu hosta A→C
użyj ujednoliconych poleceń wdrożeniowych i generatora skryptu startowego:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
pnpm exec xec publish-initial-runtime <commit> --previous <prev> --work <0700-dir> --reader-artifact <sha256> --linux-fs <tgz>
pnpm exec xec publish-initial-runtime <commit> --source <sealed-dir> --artifact <sha256> --reader-artifact <sha256> --linux-fs <tgz>
```

`xec update deploy` obsługuje `kind: 'platform'` (bezpośrednie przejścia A→C na Linuksie),
`kind: 'owner'` (dostarczony przez projekt `ownerAdapter` z obsługą trybu konserwacji ingressu hosta)
oraz zarejestrowane polityki stosu (`stackAuto`). `xec host-client` zapisuje program startowy z uprawnieniami `0700`,
który zrzuca uprawnienia roota przez `runuser`, aby uruchomić CLI zarejestrowanego konta usługi.
`xec publish-initial-runtime` kwalifikuje/wznawia lub importuje zweryfikowaną dystrybucję
pierwszej instalacji dla Linux x64 `v24.10.0` z przypiętym `@xec-sh/linux-fs` `0.13.10`
do katalogu `$OMNITRON_HOME/initial-node-catalog/<artifact>` na potrzeby akcji **Install Omnitron** w Console.

W przypadku przejścia obejmującego wyłącznie backend poniższe osobne polecenia zachowują właściciela
wykonania. Xec uruchamia własnego Node'a i CLI zapieczętowanego kandydata, aby mechanizmy kontroli dopuszczenia
rozumiały jego wymagania; `--cli` nie może zastąpić starszego CLI przy tych
lokalnych operacjach sprawdzania/stosowania:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Polecenia te zachowują właściciela wykonania. Wymagane przejście właściciela, strażnika lub schematu
jest zgłaszane przez Omnitron i musi przebiegać według własnego przejrzanego planu;
nigdy nie jest po cichu łączone z aktualizacją backendu. Aktualizacja kontenera Console
również stanowi osobną operację serwisową, jeśli wymaga tego jego konfiguracja wdrożeniowa.

Próba generalna w CI wykonuje wydanie za pośrednictwem rzeczywistego CLI Xec wobec
rejestru loopback. Obejmuje ona częściową publikację, opóźnioną widoczność, sprzeczne
skróty oraz dokładne referencje Git. Testy kwalifikacji pokrywają nieudane i pominięte zadania,
utracone odpowiedzi dyspozycji, wznowione kompilacje oraz niekompletne dowody. Testy aktualizacji
weryfikują, że planowanie nie może aktywować backendu, a niepewna aktywacja nie jest
powtarzana.

## Zgłaszanie problemu {#report-a-problem}

Dołącz wersje pakietów, wersję Node.js, system operacyjny, oczekiwane
zachowanie, zaobserwowane zachowanie oraz minimalną reprodukcję w
[zgłoszeniu dotyczącym kodu źródłowego](https://github.com/omnitron-dev/omni/issues/new).
Problemy z dokumentacją zgłaszaj w
[repozytorium witryny](https://github.com/omnitron-dev/website/issues/new).
W przypadku zgłoszeń dotyczących bezpieczeństwa postępuj zgodnie z [polityką bezpieczeństwa](./security.md).

Wkład w projekt podlega jego licencji MIT.
