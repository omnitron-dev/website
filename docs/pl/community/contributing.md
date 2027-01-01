---
sidebar_position: 1
id: "pl/community/contributing"
slug: "/pl/docs/community/contributing"
title: "Współtworzenie"
description: "Skonfiguruj repozytorium kodu źródłowego lub dokumentacji i zweryfikuj ukierunkowaną zmianę."
locale: "pl"
canonicalId: "community/contributing"
canonicalSha256: "6b0a5abdf94c539b"
---

# Współtworzenie {#contributing}

Omnitron utrzymuje dwa publiczne repozytoria:

| Repozytorium | Zawartość |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Środowisko uruchomieniowe, pakiety, supervisor, CLI i konsola webowa |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ta witryna z dokumentacją |

Każde repozytorium ma własny manifest pakietów i plik blokady (lockfile). Ich lokalizacje możesz wybrać niezależnie. Kontrole źródeł dokumentacji przyjmują ścieżkę do osobno pobranej kopii roboczej Omni jako jawny argument; witryna nie wykrywa jej z katalogu nadrzędnego. Zastąp poniższe przykładowe ścieżki bezwzględne własnymi ścieżkami.

## Praca nad środowiskiem uruchomieniowym {#work-on-the-runtime}

Użyj [wymagań środowiska uruchomieniowego](../getting-started/installation.md#prerequisites) odpowiednich dla budowanych pakietów oraz wersji pnpm zadeklarowanej w pliku `package.json` przestrzeni roboczej. Docker jest wymagany do testów korzystających z usług zewnętrznych. Przed instalacją [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Projekt kieruje pakiety platformy oraz zależności zewnętrzne przez rejestr Omnitron. Zwykłe instalacje nie wymagają konta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Przed uruchomieniem szerszych kontroli całej przestrzeni roboczej wykonaj weryfikacje dla odpowiednich pakietów:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Polecenie `pnpm -F @omnitron-dev/omnitron typecheck` w Omnitron sprawdza implementację Node.js oraz każdy test serwerowy. `typecheck:tests` uruchamia tę drugą kontrolę samodzielnie. Fikstury serwerowe zachowują rygorystyczne ustawienia backendu z rozwiązywaniem modułów używanym przez Vitest. `pnpm -F @omnitron/console typecheck` sprawdza implementację przeglądarkową oraz wszystkie testy Console względem tych samych kontraktów Prism i przeglądarki. Polecenia te działają w zadaniu sprawdzania typów w CI przestrzeni roboczej. Test, który wykonuje się pomyślnie, musi również spełniać swoje bieżące typy publiczne; nie ukrywaj przestarzałych pól fikstur ani brakujących dowodów za rzutowaniami typów.

Ścieżki do testów przekazuj bezpośrednio do skryptów pnpm, na przykład:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Główne polecenie `pnpm test` uruchamia zestaw testów przestrzeni roboczej. `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje ten zestaw i usuwa jego zasoby testowe zarówno po sukcesie, jak i po błędzie. CI uruchamia pełny zestaw testów oprócz ukierunkowanych bramek wydania i bezpieczeństwa; pomyślne przejście ukierunkowanej bramki nie zastępuje pełnego przebiegu. Do powtarzanych testów lokalnych użyj zamiast tego `pnpm test:up` oraz `pnpm test:down`. Zestawy oparte na Redisie korzystają z prawdziwej infrastruktury testowej także w CI. `USE_MOCK_REDIS=true` jest jawnym trybem wyłącznie dla testów jednostkowych; niedostępność Redisa nie powoduje jego cichego włączenia. Przeczytaj [Testowanie](../testing/index.md), aby poznać różnice między testami jednostkowymi, integracyjnymi i międzyśrodowiskowymi.

## Wspólna aktualizacja zależności {#update-dependencies-together}

Zaktualizuj manifesty i plik blokady w odizolowanej kopii roboczej, a następnie zbuduj i przetestuj projekt przed wprowadzeniem zmian w działającym wdrożeniu. Użyj wersji menedżera pakietów przypiętej w `package.json`; starsza wersja pnpm nie odczyta każdego pliku blokady wygenerowanego przez pnpm 12. Przestrzeń robocza przechowuje reguły rozwiązywania zależności, poprawki (patches) oraz jawne uprawnienia skryptów cyklu życia w `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Przejrzyj migracje głównych wersji oraz zakresy zależności równorzędnych (peer dependencies). Przechodnie nadpisanie bezpieczeństwa w poprzek wersji głównej wymaga sprawdzenia zgodności dla faktycznie wykorzystywanego API; sama zmiana rozwiązywania wersji nie potwierdza zgodności. Zachowaj kontrole łańcucha dostaw menedżera pakietów i przeglądaj wyjątki przypisane do konkretnych wersji. Uruchom weryfikacje dla objętych zmianą ścieżek środowiska uruchomieniowego, przeglądarki oraz CLI.

Przestrzeń robocza używa spłaszczonego (hoisted) układu pnpm zadeklarowanego w `pnpm-workspace.yaml` (przypinając pnpm `12.31.0` w `package.json`, z głównymi polami `workspaces` i `overrides` dla opcjonalnej zgodności z Bun). Włącza ona standardowe archiwa `bundledDependencies` dla łańcucha narzędzi ekstrakcji bazy wiedzy (KB): `ts-morph` i jego drzewo zależności są pakowane z przetestowanego pliku blokady. Dzięki temu poprawiona implementacja glob pozostaje w publikowanym pakiecie. Konsumenci wybierają własny układ instalacji i nie potrzebują nadpisań przestrzeni roboczej Omnitron. Przy zmianie układu przestrzeni roboczej wykonaj ponowną instalację poleceniem `pnpm install --frozen-lockfile`; lokalna konfiguracja menedżera pakietów nie może nadpisywać śledzonego układu.

Przestrzeń robocza instaluje natywny kompilator TypeScript 7 jako `@typescript/native` oraz bieżące zgodne Compiler API jako `typescript` przez alias npm `@typescript/typescript6`. `tsc` korzysta z natywnego kompilatora; ESLint oraz narzędzia oparte na API korzystają z pakietu zgodności. Oba są narzędziami deweloperskimi, a nie wymaganiami uruchomieniowymi dla aplikacji.

`pnpm check:packages` pakuje każdy publiczny pakiet przestrzeni roboczej i weryfikuje, czy wszystkie zadeklarowane eksporty, typy, samowystarczalne mapy źródeł oraz punkty wejścia poleceń znajdują się w archiwum (`pnpm exec xec check-packages --archives <inventory.json>` waliduje już spakowany inwentarz wydania bez ponownego pakowania). CI uruchamia je po budowaniu. Dodaj `--install-consumer /absolute/new/directory`, aby przetestować archiwa w trzech niezależnych instalacjach. Środowisko uruchomieniowe CLI oraz Lumen korzystają ze zwykłego `npm install`. Kompletny SDK instaluje się ze świeżego pliku blokady za pomocą `npm ci`. Każda instalacja weryfikuje archiwa i przeprowadza audyt swoich zależności produkcyjnych. Przygotowanie wydania wymaga tego audytu oraz publicznych kontroli środowiska uruchomieniowego, w tym ekstrakcji TypeScript oraz zapisu i odczytu dziennika SQLite. Niedostępność audytu lub zgłoszona podatność powoduje niepowodzenie przygotowania; czysty audyt samej przestrzeni roboczej nie zastępuje tej weryfikacji konsumenckiej.

Gdy biblioteka osadza zależność deweloperską, wymień jej dokładną nazwę w `package.json#tsup.noExternal` i użyj tej listy w budowaniu tsup. Kontrola źródeł akceptuje takie dane wejściowe budowania; kontrola archiwum odrzuca import JavaScript lub deklarację typów, które nadal wymagałyby tego pakietu na maszynie konsumenta.

Netron React dostarcza zarówno deklaracje ESM, jak i CommonJS. Pakiet testowy używa natywnej obsługi `require(esm)` z Node.js 22.12+ dla swoich warunków wejścia CommonJS. Waliduj aplikacje konsumenckie względem tych samych artefaktów pakietów i upewnij się, że Titan rozwiązuje się do jednej instancji na aplikację. Zachowaj poprzedni plik blokady, artefakty oraz migawkę stanu na potrzeby wycofania zmian (rollback). Niezmienny eksperyment przypinający starsze środowisko uruchomieniowe wymaga osobnej rejestracji dla zaktualizowanego środowiska; zastąpienie jego zapisanych skrótów zmienia eksperyment zamiast go odtwarzać.

Przestrzeń robocza Omnitron przypina Xec w swoim głównym manifeście. Manifesty pakietów oraz zatwierdzony plik blokady identyfikują każdą zależność i jej integralność. Konfiguracja przestrzeni roboczej deklaruje nadpisania i poprawki. Przy odtwarzaniu starszych kompilacji sprawdź otagowane wydanie, w tym wszelkie archiwa zapisane w `vendor/`. Podczas aktualizacji tych danych wejściowych uruchom kontrole zależności oraz kontrole pakietów konsumenckich; nie dodawaj drugiego transportu SSH do Omnitron.

Od wersji Omnitron 0.4.13 odtwarzanie kopii zapasowych wymaga kontraktu własności wykonania (execution-ownership) z Xec Core 0.13.2. Przygotowanie wydania sprawdza zarówno zadeklarowaną zależność aplikacji, jak i zainstalowany pakiet przed zmianą wersji lub rozpoczęciem budowania. Lokalne odizolowane kompilacje powtarzają tę kontrolę po zamrożonej instalacji. Przy aktualizacji tego kontraktu opublikuj wymagany pakiet Xec i zaktualizuj plik blokady przed przygotowaniem; brakujący kontrakt powoduje jawny błąd. Istniejące zapieczętowane archiwa nadal mogą być sprawdzane lub publikowane bez ponownego budowania. Sterownikiem repozytorium pozostaje przypięte opublikowane CLI; lokalnie zbudowany plik binarny Xec nie zastępuje wymaganego opublikowanego kontraktu środowiska uruchomieniowego.

Konsument rozwijający oprogramowanie względem źródeł Omnitron może używać względnych zależności `link:` wskazujących na jedną kopię roboczą. Utrzymuj jego manifesty i nadpisania przestrzeni roboczej w zgodności. Narzędzie budujące wydania odtwarza ten układ za pomocą czystych klonów Git i sprawdza, czy każde powiązanie frameworka rozwiązuje się do wybranego klonu. Pliki blokady pnpm 12 zawierają osobne dokumenty YAML dla pakietów narzędziowych i aplikacyjnych; narzędzia wydawnicze odczytują graf importerów aplikacji poprzez te dokumenty.

## Praca nad dokumentacją {#work-on-the-documentation}

Sklonuj witrynę do wybranego katalogu. Kopia robocza Omni nie jest wymagana do instalacji, podglądu ani zbudowania witryny z jej wydanym rendererem:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Serwer deweloperski wypisuje swój lokalny adres URL. Przed wysłaniem zmiany uruchom następujące kontrole z katalogu głównego repozytorium witryny:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Budowanie produkcyjne odrzuca uszkodzone linki do stron oraz kotwice. Przetestuj wyszukiwanie na kompilacji produkcyjnej za pomocą `pnpm serve`; lokalny indeks wyszukiwania jest generowany podczas budowania.

Kontrole inwentarza źródeł wymagają dodatkowo rewizji źródeł Omni zapisanej w `src/data/api-index.json`. W przypadku zmiany wyłącznie w treści opisowej poniższe polecenia tworzą osobną kopię roboczą źródeł w tej rewizji. Uruchom je z katalogu głównego witryny i wybierz nieużywaną ścieżkę docelową dla `OMNI_SOURCE_DIR`; nie musi ona współdzielić katalogu nadrzędnego z witryną:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Te kontrole inwentarza nie wymagają instalowania ani budowania środowiska uruchomieniowego Omni. Dla istniejącej kopii roboczej źródeł ustaw `OMNI_SOURCE_DIR` na jej ścieżkę bezwzględną i zweryfikuj jej commit za pomocą `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` przed uruchomieniem `pnpm check:source "$OMNI_SOURCE_DIR"` z katalogu głównego witryny.

Kontrole te porównują ze źródłem inwentarze, polecenia CLI, podścieżki pakietów, wartości domyślne, nazwy usług oraz pokrycie katalogu. Weryfikują również wygenerowany indeks API względem dokładnego commitu tej kopii roboczej. Nie potwierdzają jednak, że każdy przykład w dokumentacji uruchamia się poprawnie; wykonaj samodzielnie przykłady, które zmieniasz.

Dokumentując nowsze publiczne API, ustaw `OMNI_SOURCE_DIR` na czystą, zatwierdzoną kopię roboczą platformy zawierającą te zmiany. Z katalogu głównego witryny uruchom `pnpm docs:api "$OMNI_SOURCE_DIR"` i przejrzyj wygenerowany indeks wraz ze zmianami w przewodniku. Wypchnij dokładnie ten commit Omni przed wypchnięciem witryny: CI pobiera go przed weryfikacją dokumentacji, a linki do deklaracji wskazują właśnie na niego. Nieopublikowana rewizja źródeł powoduje błąd pobierania `upload-pack: not our ref`; wypchnij zrecenzowane źródła i uruchom kontrolę ponownie bez zmiany przypięcia. Renderer witryny oraz przykłady na żywo nadal korzystają z wydanych wersji Lumen i Prism zapisanych w pliku blokady witryny.

## Tworzenie przydatnej strony {#write-a-useful-page}

Najpierw określ rezultat oraz wymagania wstępne. Dla uruchamialnych przykładów podawaj pełne nazwy plików, a fragmenty oznaczaj jako fragmenty. Wyjaśniaj domyślne ustawienia konfiguracji, błędy, zachowanie w cyklu życia oraz kolejny krok operacyjny wszędzie tam, gdzie mają one znaczenie dla czytelnika.

- Stosuj pisownię jak w zdaniu (sentence case), jawne języki bloków kodu oraz linki względne.
- Utrzymuj odniesienia do rozwiązań zewnętrznych powiązane z faktycznymi zależnościami lub integracjami.
- Stosuj neutralne nazwy przykładowe oraz zastrzeżone domeny przykładowe.
- Linkuj do publicznych ścieżek źródeł, które świeża kopia robocza jest w stanie rozwiązać.
- Oznaczaj propozycje jako **Design RFC** i wyraźnie odróżniaj je od dostarczonych API.
- Dodaj stronę do pliku `src/data/sidebars.json`, aby czytelnicy mogli ją znaleźć.

## Wprowadzanie zmian w kodzie {#change-the-code}

Stosuj się do istniejących konwencji pakietu oraz instrukcji repozytorium. Podczas refaktoryzacji usuwaj zastąpione implementacje, aliasy oraz ich wywołania w ramach tej samej zmiany. Aktualizuj publiczne eksporty, testy i dokumentację jednocześnie, a przy zmianie kontraktu publicznego opisz migrację. W przypadku poprawki błędu dodaj test regresyjny sprawdzający błędne zachowanie.

Zapisuj importy samych typów w sposób jawny i używaj rozszerzeń `.js` dla względnych importów ESM. Korzystaj z konfiguracji lintera i formatowania obowiązującej w repozytorium.

## Przesyłanie zmiany {#submit-a-change}

Otwórz ukierunkowany pull request w repozytorium, które zmieniłeś. Opisz problem, wynikowe zachowanie oraz kontrole, które faktycznie uruchomiłeś. Podlinkuj powiązany PR w dokumentacji, gdy kod i podręcznik wymagają jednoczesnej zmiany.

Użyj opisowego tytułu w konwencji conventional commits, na przykład `fix(titan-cache): invalidate tagged entries` lub `docs(netron): explain HTTP startup`.

## Proces wydawniczy {#release-process}

Repozytorium wykorzystuje Xec jako silnik skryptowy. Uruchamiaj zapisane w repozytorium receptury przez przypięte CLI zainstalowane za pomocą `pnpm install --frozen-lockfile`; `pnpm release` stanowi ten sam punkt wejścia co `pnpm exec xec release`. Nie jest wymagana żadna tymczasowa konfiguracja wydawcy ani osobistej powłoki.

Implementacje znajdują się w `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` oraz `update`. Rejestrują one swoje opcje, argumenty i podpolecenia `update` bezpośrednio w Xec; nie istnieje żaden drugi parser argumentów ani alternatywny skrypt wydawniczy. Użyj `pnpm exec xec release --help`, `pnpm exec xec update --help` lub `--help` dla konkretnego podpolecenia. Nieznane opcje, nadmiarowe argumenty oraz sprzeczne operacje wydawnicze kończą się błędem przed rozpoczęciem działania.

Z poziomu czystej gałęzi `main` wybierz nieużywaną stabilną wartość `VERSION` i zapisz zmiany w sekcji `## [Unreleased]` pliku `CHANGELOG.md`. Sprawdź wykaz pakietów oraz plan wydania.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Próbne uruchomienie sprawdza dostępność zdalnego tagu i pakietów bez blokowania tej wersji. W przypadku pełnego wydania wyznaczony wydawca uruchamia kolejne polecenie na hoście operatora. **Powoduje ono wypchnięcie kodu źródłowego i tagu, publikację pakietów oraz utworzenie wydania GitHub.** Działające usługi pozostają nietknięte.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` zleca przygotowanie na systemie Linux w serwisie GitHub i oczekuje na zakończenie wymaganych zadań CI dla kodu źródłowego na tym konkretnym commicie. Xec weryfikuje zapieczętowaną partię oraz tag, zanim lokalny wydawca będzie mógł wysłać pakiety. Końcowe potwierdzenie `complete: true` jest wystawiane po sprawdzeniu archiwów, wersji, rewizji Git oraz notatek do wydania. `--published` porównuje metadane publicznego rejestru z tagiem GitHub i wykazem niezależnie od lokalnych archiwów.

### Przygotowanie lokalne {#prepare-a-release-locally}

W celu oddzielnego lokalnego przygotowania i późniejszej publikacji zacznij od dokładnego commita źródłowego.

```sh
pnpm exec xec release <version> --prepare
```

To polecenie zatwierdza zsynchronizowane wersje publiczne, buduje i weryfikuje archiwa pakietów w odizolowanym eksporcie kodu źródłowego oraz tworzy lokalny tag z adnotacją po przejściu akceptacji konsumenckiej. Publikacja wykorzystuje te zaakceptowane archiwa. Niezależne porównanie budowania, CI oraz natywne przejście/wycofanie należą do opisanej poniżej osobnej kwalifikacji środowiska uruchomieniowego; publikacja w npm nie wymaga tej kwalifikacji ani nie aktywuje instalacji.

Producent buduje i zamraża swoje środowisko uruchomieniowe raz. Xec pakuje każdy pakiet publiczny jednokrotnie, dodaje jego dokładne pochodzenie źródłowe, przeprowadza walidację (w tym samowystarczalnych map źródeł wewnątrz spakowanych archiwów) i zachowuje wynikową niezmienną partię przed akceptacją konsumencką. Testy konsumenckie odczytują dokładnie te same bajty archiwum; nigdy nie pakują zamiennika. Ten kontrakt wymaga opublikowanego Xec Ops. Dla wersji Omnitron 0.4.45 obszar roboczy i CLI przypinają kompatybilne pakiety Xec w zakresie `^0.13.11`. Zachowaj zatwierdzony w repozytorium plik lockfile.

Jeśli akceptacja zakończy się niepowodzeniem, powtórz `--prepare` z tego samego czystego commita i tych samych danych wejściowych. Xec weryfikuje `producer.json` oraz każde archiwum, a następnie uruchamia akceptację w świeżej migawce zawierającej wyłącznie kod źródłowy. Instaluje narzędzia weryfikacyjne, lecz nie buduje ponownie producenta. Końcowy plik `release.json` jest zapisywany dopiero po pomyślnym zakończeniu akceptacji i sprzątania. Zmienione dane wejściowe lub uszkodzone archiwum skutkują jawnym odrzuceniem, a nie pominięciem pamięci podręcznej, które po cichu uruchamia kolejne budowanie.

Kwalifikacja środowiska uruchomieniowego weryfikuje zaakceptowane pierwsze budowanie oraz przeprowadza jeszcze jedno budowanie ze świeżej kopii roboczej i zamrożonej instalacji. Przygotowanie oraz kwalifikacja środowiska uruchomieniowego wykorzystują więc łącznie dwa niezależne czyste budowania. Oba korzystają z tego samego commita, wersji Node, platformy, architektury, przypiętego pnpm oraz polityki budowania, przy wyłączonym odczycie z pamięci podręcznej budowania. Środowisko jest jawnie zastępowane, a nie nakładane: wybierane są wymagane ustawienia systemowe/narzędziowe/pamięci podręcznej oraz publiczne zmienne wejściowe Vite; uprawnienia demona i zastane poświadczenia Turbo są wykluczane. Potwierdzenia wiążą skróty środowiska i konfiguracji, zamrożony plik lockfile oraz domknięcie zainstalowanych sterowników Xec bez zapisywania wartości poświadczeń. `NODE_OPTIONS` może określać limity zasobów i diagnostyki, ale nie może wstrzykiwać zewnętrznych loaderów do producenta. Obaj producenci wykonują oczekujące budowania zależności zgodnie z zatwierdzoną w repozytorium polityką pnpm bez przywracania natywnych pamięci podręcznych skutków ubocznych. Zapieczętowane środowisko uruchomieniowe, Console oraz znormalizowane archiwa pakietów muszą być identyczne. Brakujący, zmieniony lub niekompatybilny dowód przygotowania zatrzymuje kwalifikację. Zadania CI i natywne nadal wykonują własne budowania specyficzne dla docelowej platformy. Samodzielna bramka `pnpm check:reproducibility` wykonuje dwa świeże budowania, gdy nie dostarczono wcześniejszego przygotowania.

W ramach każdego budowania obszaru roboczego polecenie `pnpm build` uruchamia `scripts/ci/workspace-build.mjs`, zlecając `build` oraz `build:titan` w jednym grafie Turbo i weryfikując zaplanowane zadania oraz skróty wejściowe względem `.turbo/runs/*.json`, dzięki czemu współdzielone wymagania wstępne wykonują się raz przy zachowaniu zadeklarowanej kolejności. `pnpm exec xec verify --ci --serial` uruchamia zestaw weryfikacyjny z flagami `--concurrency=1` i `--workspace-concurrency=1` w przypadku izolowania środowisk budujących o ograniczonych zasobach. Pełne zadanie testowe obszaru roboczego kończy to budowanie przed uruchomieniem `pnpm test:ci --only` ze zmienną `TURBO_FORCE=true`: każdy zwykły test pakietu wykonuje się bez przywracania zapisanych w pamięci podręcznej wyników, a jego wymagania wstępne są już gotowe. Zwykłe polecenie deweloperskie `pnpm test:ci` nadal buduje wymagania wstępne. Zmiany te eliminują powielaną pracę; całkowity czas trwania wydania zależy od zakończonych uruchomień lokalnych i zdalnych.

Zadanie odtwarzalności w CI instaluje ten sam zamrożony obszar roboczy przed uruchomieniem `pnpm check:reproducibility`, które wywołuje przypięty silnik Xec. Świeży runner nie jest zależny od globalnie zainstalowanego Xec ani od wyników budowania z innego zadania.

Uruchom kwalifikację środowiska uruchomieniowego dla przejścia zarządzanej instalacji:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` wypycha wyłącznie dokładną gałąź źródłową na potrzeby CI; pomiń tę flagę, gdy publikacja w Git odbywa się osobno. Niezależne porównanie budowania, CI oraz natywne przejście/wycofanie działają równolegle. `.xec/release-policy.mjs` wybiera środowisko wykonawcze CI oraz dokładne wersje Node. To repozytorium korzysta z GitHub Actions; wdrażanie aplikacji nie wymaga GitHuba.

Kwalifikacja wiąże każdy wynik z kandydującym commitem, poprzednim backendem, polityką oraz wersją Node użytą do budowania. Wymaga przejścia wszystkich skonfigurowanych zadań CI oraz natywnego przejścia i wycofania na każdej skonfigurowanej wersji Node. Te kontrole dopuszczają aktualizacje środowiska uruchomieniowego; sama akceptacja npm ich nie spełnia. Utracona odpowiedź na wyzwolenie przepływu pracy jest uzgadniana za pomocą zapisanej intencji; powtórzenie polecenia nie wyzwala duplikatu. Nieudane uruchomienie natywne pozostaje nieudane. Sprawdź je przed jawnym ponowieniem uruchomienia w GitHub; Xec zaobserwuje nową próbę po wznowieniu kwalifikacji.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Dowody przygotowania są przechowywane w katalogu `.release-artifacts/qualification/<commit>/preparation/`: plik `BUILD.json` środowiska uruchomieniowego rejestruje wytworzenie, natomiast `PREPARATION.json`, `sdk/` oraz `sdk-inventory.json` są finalizowane dopiero po zapieczętowaniu zaakceptowanej partii przez Xec. Sam plik `BUILD.json` nie stanowi akceptacji konsumenckiej ani uprawnienia do publikacji. Katalog kwalifikacji przechowuje `qualification.json` z dowodami dla każdego etapu, a także plik `QUALIFICATION.json`, środowisko uruchomieniowe oraz archiwa SDK z zaakceptowanego niezależnego budowania. Po wznowieniu ukończone etapy są ponownie weryfikowane i używane ponownie. Częściowy katalog budowania nie stanowi ukończonego potwierdzenia. Powtórzenie `--qualify` wznawia tę kwalifikację środowiska uruchomieniowego; nie publikuje pakietów.

`pnpm exec xec release <version> --status` sprawdza zaakceptowane archiwa npm i potwierdzenia publikacji bez budowania, wyzwalania przepływów pracy ani modyfikowania potwierdzeń. Raportuje gotowość do publikacji, a nie gotowość do aktywacji środowiska uruchomieniowego.

Natywne CI zachowuje faktycznie przetestowane środowiska uruchomieniowe dla systemu Linux. Xec pobiera je, weryfikuje ich źródło, uruchomienie, próbę, sumę kontrolną archiwum oraz skrót środowiska uruchomieniowego, a następnie rozpakowuje je za pomocą walidatora archiwów Omnitron. Aby użyć zewnętrznego wolumenu budowania, umieść kopię roboczą wydania, katalog tymczasowy oraz pamięci podręczne menedżera pakietów na tym wolumenie. W systemach Unix Xec wymaga, aby `.release-artifacts` oraz jego katalog wersji były rzeczywistymi katalogami należącymi do operatora wydania z uprawnieniami `0700`. Zakończ proces z poziomu tej kopii roboczej, gdzie `origin` wskazuje na repozytorium projektu.

Przygotowanie pakietów sprawdza razem CLI i Netron React, kompletne publiczne SDK oraz Lumen samodzielnie. Kontrole SSR, MCP i przeglądarkowe pakietu Lumen wykorzystują zainstalowany pakiet i jego opcjonalne zależności. Sprawdź `release.json`, skróty SHA-512 oraz `NOTES.md` w `.release-artifacts/<version>/<commit>/`.

Opublikuj zapieczętowaną partię:

```sh
pnpm exec xec release <version> --finish --managed-registry
# Or finish an earlier prepared ancestor commit after main has advanced:
pnpm exec xec release <version> --finish --managed-registry --workspace <abs-dir> --prepared-commit <sha>
```

Publikacja weryfikuje wykaz zaakceptowanych archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik lockfile zależności. Brak akceptacji, niekompletne sprzątanie lub zmienione dowody uniemożliwiają publikację. Publikacja nie powtarza budowania, kontroli konsumenckich ani obliczania skrótu drzewa środowiska uruchomieniowego; proces publikacji może używać innej wersji Node lub innego środowiska niż zarejestrowany producent.

Wyłącznie zarządzany wydawca może wysłać zapieczętowane archiwa. Przepływ pracy GitHub pobiera zależności anonimowo i nie może publikować. Lokalny operator potrzebuje pomyślnego wypchnięcia kodu źródłowego do CI dla tej dokładnej rewizji na `main`, nawet w przypadku osobno przygotowanej partii.

### Dostęp do rejestru i odzyskiwanie {#browser-approval-for-a-package-batch}

Zachowaj oryginalny commit wersji, tag z adnotacją oraz katalog `.release-artifacts/`.
Użyj `pnpm exec xec release "$VERSION" --status`, aby ustalić, co pozostało do wykonania.

| Obserwacja | Następny krok |
| --- | --- |
| `waiting-for-preparation` | Powtórz pierwotne polecenie `--ship --managed-registry` na tym samym commicie, aby odszukać zapisane żądanie GitHub. |
| `awaiting-acceptance` | Powtórz `--prepare` dla przygotowania lokalnego. Xec ponownie wykorzysta zapieczętowane archiwa. |
| `prepared` | Użyj `--finish --managed-registry`. Xec sprawdzi całą partię przed wypchnięciem tagu. |
| `partial-publication` | Sprawdź pierwotne potwierdzenia wysłania. Po wyjaśnieniu wszelkich wątpliwości użyj `--resume --managed-registry` z dokładnym zdalnym tagiem. |
| `registry-receipts-complete` | Zweryfikuj za pomocą `--published`. Odzyskaj wydanie GitHub osobno, jeśli go brakuje. |

Niepewne wysłanie mogło już zakończyć się powodzeniem. Przed kontynuacją potwierdź
zapisaną wersję u operatora rejestru. Zachowaj dziennik w nienaruszonym stanie.
Ponowne wysłanie nie jest bezpieczne jako test.

Aby odzyskać brakujące wydanie GitHub, ustaw `CHECKOUT` na katalog główny czystego
checkoutu oryginalnego tagu wraz z jego oryginalnymi archiwami, notatkami i potwierdzeniami.
Bieżący sterownik weryfikuje tag oraz pobrane archiwa i może utworzyć wydanie GitHub.
Nie może natomiast wysyłać pakietów ani modyfikować istniejącego wydania.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Poprawianie niewysłanej wersji roboczej {#correct-an-unsubmitted-draft}

Jeśli kwalifikacja wykryje defekt po lokalnym przygotowaniu, zachowaj przygotowany
commit w czystym checkoucie tego samego repozytorium wraz z oryginalnymi archiwami.
Zatwierdź poprawkę na gałęzi `main`, a następnie uruchom z `main` polecenie
`pnpm exec xec release <version> --supersede <old-checkout>`.
Xec weryfikuje stare zapieczętowane artefakty, odrzuca operację w razie istnienia
dziennika publikacji lub zdalnego tagu i zachowuje obiekt z adnotacją w
`refs/release-attempts/` przed usunięciem starego lokalnego tagu za pomocą operacji
compare-and-swap. Nigdy nie zmienia wersji npm ani zdalnej referencji. Następnie
powtórz przygotowanie na nowym commicie. Wydanie, które zostało już wysłane,
musi wznowić publikację dokładnie tych samych bajtów lub użyć nowej wersji.

### Zarządzane aktualizacje kontrolera {#managed-controller-updates}

Xec koordynuje aktualizację za pośrednictwem istniejącego interfejsu API cyklu życia
Omnitron. Demon odpowiada za sprawdzanie ról, niezmienne przypięcia środowiska
uruchomieniowego, blokady operacji, postęp oraz wycofywanie zmian. Xec nie
zatrzymuje usług przez SSH ani nie implementuje własnego mechanizmu zarządzania procesami.

Z poziomu zakwalifikowanego checkoutu przygotuj wybrane zarejestrowane węzły
zdalne do opublikowanej wersji wydania:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Receptura importuje zachowane natywne środowiska uruchomieniowe, przygotowuje
pasujące warianty w obszarze przejściowym i zwraca trwały plan Omnitron. Nie
aktywuje ich. Przejrzyj ten plan i jego wpływ przed zastosowaniem (podając
`--release <version>` zgodnie z przejrzanym planem oraz `--managed-registry`
podczas pobierania z zarządzanego rejestru):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Aby zakwalifikować opublikowaną wersję lub pobrać środowisko uruchomieniowe
commita przed planowaniem, użyj `pnpm exec xec update qualify <version>` albo
`pnpm exec xec update fetch <commit>`.

Zablokowana lub niepewna operacja zachowuje swoje potwierdzenie i zwraca niezerowy
kod wyjścia wraz z uzasadnieniem kontrolera. Niezgodność migracji wymaga osobnego
przejścia bazy danych; receptura nie omija tej odmowy.

Użyj `--request-id <uuid>`, aby ponownie wykorzystać znane żądanie planowania.
Po utracie odpowiedzi aktywacji sprawdź lub uzgodnij ten identyfikator; nigdy nie
powtarzaj aktywacji na ślepo. Zakwalifikowane już środowisko uruchomieniowe z
innego środowiska budowania można przekazać za pomocą `--runtime <directory>`.
Flaga `--cli <executable>` wskazuje CLI kontrolera floty.

Dla ukończonej lokalnej partii zmian deweloperskich użyj natywnego polecenia
local-sync (lub `local-auto`, gdy zakres lokalnego stosu nie uległ zmianie):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Przygotowanie zwraca przegląd nadzoru, Console oraz dokładnych wyborów lokalnego
stosu. Zastosowanie skrótu może zrestartować te aplikacje; najpierw przejrzyj
zakres i ograniczenia odzyskiwania. Po przerwaniu sprawdź status. Jeśli kandydat
serwuje już przejrzany stan, użyj `local-sync --review <sha256> --reconcile`;
obserwuje to pełną akceptację bez ponownego uruchamiania czegokolwiek. W razie
potrzeby zażądaj przywrócenia za pomocą `local-sync --review <sha256> --rollback`.
Wygasła obserwacja akceptacji pozostaje niepotwierdzona i sama w sobie nie
upoważnia do kolejnego restartu. Ustaw `OMNITRON_DEV_CACHE` lub użyj `--cache-dir`,
aby zachować zweryfikowane kompilacje między partiami. Status, uzgadnianie i
odzyskiwanie wykorzystują zachowane dowody i nie uruchamiają kompilacji.
Pomocnicze polecenia lokalne obejmują `local-stage` (przygotowanie artefaktów
kandydata w obszarze przejściowym bez zastosowania), `local-cleanup` (`--status`
do inspekcji pamięci podręcznych kompilacji lub `--installed --status` i
`--installed --review <sha256>` do wycofywania nieużywanych zainstalowanych
środowisk uruchomieniowych w `$OMNITRON_HOME/runtime/releases/`, przy jednoczesnej
ochronie 5 najnowszych wersji, niedawno modyfikowanych drzew oraz referencji
aktywnych/wycofania/Docker), `revalidate` (uruchomienie
`stack revalidate --checkout-restart` przez zapieczętowane CLI `--reader-commit`),
`reattest` (potwierdzenie uruchomienia z zachowaniem stanu dla jednego lokalnego
projektu) oraz `local-sync --reserve-console` / `--discard-console` do obsługi
przydziałów kontenera Console. Czyste lokalne commity ponownie wykorzystują
zweryfikowane zamrożone drzewo `node_modules` w ramach `.runtime-build.lock`,
a kontrole miejsca na kompilację próbkują wolną przestrzeń co 2 sekundy (w tym
z automatycznym wykrywaniem wolumenu bazowego obrazu dysku w systemie macOS;
dolny próg 1/64 pojemności, ograniczony do 1–8 GiB, można podnieść za pomocą
`OMNITRON_DEV_CACHE_RESERVE_MIB`).

W przypadku bezobsługowych wdrożeń na systemie Linux i bezpośrednich podmian
systemu hosta na zimno A→C użyj ujednoliconych poleceń wdrażania oraz generatora
programu uruchamiającego:

```sh
pnpm exec xec update deploy <policy> --dry-run
pnpm exec xec update deploy <policy> --review <sha256>
pnpm exec xec update host-auto <policy> --dry-run
pnpm exec xec host-client --account <name> --uid <number> --home <path> --output <file>
```

`xec update deploy` obsługuje `kind: 'platform'` (bezpośrednie przejścia A→C
w systemie Linux), `kind: 'owner'` (dostarczony przez projekt `ownerAdapter` z
obsługą ruchu przychodzącego hosta) oraz zarejestrowane polityki stosu (`stackAuto`).
`xec host-client` zapisuje program uruchamiający o uprawnieniach `0700`, który
porzuca uprawnienia root za pomocą `runuser`, aby uruchomić CLI zarejestrowanego
konta usługi.

W przypadku przejścia wyłącznie backendu poniższe oddzielne polecenia zachowują
właściciela wykonania. Xec uruchamia własny Node i CLI zapieczętowanego kandydata,
aby kontrole dopuszczenia rozumiały jego wymagania; flaga `--cli` nie może
podstawić starszego CLI dla tych lokalnych operacji sprawdzania i stosowania:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Polecenia te zachowują właściciela wykonania. Wymagane przejście właściciela,
strażnika (guardian) lub schematu jest zgłaszane przez Omnitron i musi przebiegać
zgodnie z własnym przejrzanym planem; nigdy nie jest po cichu włączane do
aktualizacji backendu. Aktualizacja kontenera Console również stanowi osobną
operację serwisową, gdy wymaga tego jego konfiguracja wdrożeniowa.

Próba generalna w CI wykonuje wydanie za pomocą rzeczywistego CLI Xec względem
rejestru loopback. Obejmuje ona częściową publikację, opóźnioną widoczność,
sprzeczne skróty oraz dokładne referencje Git. Testy kwalifikacji sprawdzają
nieudane i pominięte zadania, utracone odpowiedzi wysyłki, wznowione kompilacje
oraz niekompletne dowody. Testy aktualizacji weryfikują, że planowanie nie może
aktywować backendu oraz że niepewna aktywacja nie jest powtarzana.

## Zgłaszanie problemu {#report-a-problem}

Dołącz wersje pakietów, wersję Node.js, system operacyjny, oczekiwane zachowanie,
zaobserwowane zachowanie oraz minimalną reprodukcję w
[zgłoszeniu w repozytorium źródłowym](https://github.com/omnitron-dev/omni/issues/new).
Problemy z dokumentacją zgłaszaj w
[repozytorium witryny](https://github.com/omnitron-dev/website/issues/new).
W przypadku zgłoszeń dotyczących bezpieczeństwa postępuj zgodnie z
[polityką bezpieczeństwa](./security.md).

Wkład w projekt podlega jego licencji MIT.
