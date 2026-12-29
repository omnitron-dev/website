---
sidebar_position: 1
id: "pl/community/contributing"
slug: "/pl/docs/community/contributing"
title: "Współtworzenie projektu"
description: "Skonfiguruj repozytorium kodu źródłowego lub dokumentacji i zweryfikuj wprowadzoną zmianę."
locale: "pl"
canonicalId: "community/contributing"
canonicalSha256: "4caf7885fb7e61fe"
---

# Współtworzenie projektu {#contributing}

Omnitron utrzymuje dwa publiczne repozytoria:

| Repozytorium | Zawartość |
| --- | --- |
| [omnitron-dev/omni](https://github.com/omnitron-dev/omni) | Środowisko uruchomieniowe, pakiety, nadzorca, CLI oraz konsola WWW |
| [omnitron-dev/website](https://github.com/omnitron-dev/website) | Ta witryna z dokumentacją |

Każde repozytorium ma własny manifest pakietu oraz plik blokady (lockfile). Ich lokalizacje można wybrać niezależnie. Kontrole źródeł dokumentacji przyjmują ścieżkę do osobno pobranej kopii roboczej Omni jako jawny argument; witryna nie wykrywa jej z katalogu nadrzędnego. Zastąp poniższe przykładowe ścieżki bezwzględne własnymi ścieżkami.

## Praca nad środowiskiem uruchomieniowym {#work-on-the-runtime}

Korzystaj z [wymagań środowiska uruchomieniowego](../getting-started/installation.md#prerequisites) odpowiednich dla budowanych pakietów oraz wersji pnpm zadeklarowanej w pliku `package.json` przestrzeni roboczej. Docker jest potrzebny do testów korzystających z usług zewnętrznych. Przed instalacją [sprawdź dostęp do pakietów](../getting-started/package-registry.md#access). Projekt kieruje pakiety platformy oraz zależności zewnętrzne przez rejestr Omnitron. Zwykłe instalacje nie wymagają konta.

```bash
OMNI_SOURCE_DIR="/absolute/path/to/omni-source"
git clone https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
cd "$OMNI_SOURCE_DIR"
pnpm install --frozen-lockfile
pnpm build
```

Przed uruchomieniem szerokich kontroli całej przestrzeni roboczej uruchom odpowiednie kontrole dla danego pakietu:

```bash
pnpm -F @omnitron-dev/titan-cache test
pnpm -F @omnitron-dev/titan-cache typecheck
pnpm lint
pnpm fm:check
```

Polecenie `pnpm -F @omnitron-dev/omnitron typecheck` w Omnitron sprawdza implementację Node.js oraz każdy test serwerowy. `typecheck:tests` uruchamia tę drugą kontrolę samodzielnie. Fikstury serwerowe zachowują rygorystyczne ustawienia backendu wraz z rozwiązywaniem modułów używanym przez Vitest. `pnpm -F @omnitron/console typecheck` weryfikuje implementację przeglądarkową oraz wszystkie testy Console względem tych samych kontraktów Prism i przeglądarki. Polecenia te są wykonywane w zadaniu sprawdzania typów CI przestrzeni roboczej. Test, który wykonuje się pomyślnie, musi również spełniać swoje bieżące typy publiczne; nie ukrywaj przestarzałych pól fikstur ani brakujących dowodów za rzutowaniami typów.

Przekazuj ścieżki testów bezpośrednio do skryptów pnpm, na przykład:

```bash
pnpm -F @omnitron-dev/omnitron test test/unit/release-owner-admission.test.ts
```

Główne polecenie `pnpm test` uruchamia zestaw testów całej przestrzeni roboczej. `pnpm test:ci` uruchamia dedykowany projekt Compose, wykonuje ten zestaw testów i usuwa jego zasoby testowe zarówno po sukcesie, jak i po niepowodzeniu. CI uruchamia pełny zestaw testów oprócz ukierunkowanych bramek wydania i bezpieczeństwa; przejście ukierunkowanej bramki nie zastępuje pełnego przebiegu. Do powtarzanych testów lokalnych używaj zamiast tego `pnpm test:up` oraz `pnpm test:down`. Zestawy oparte na Redis korzystają z rzeczywistej infrastruktury testowej również w CI. `USE_MOCK_REDIS=true` to jawny tryb wyłącznie dla testów jednostkowych; niedostępność Redis nie powoduje cichego przełączenia na ten tryb. Przeczytaj sekcję [Testowanie](../testing/index.md), aby poznać różnice między testami jednostkowymi, integracyjnymi i międzyśrodowiskowymi.

## Wspólna aktualizacja zależności {#update-dependencies-together}

Aktualizuj manifesty oraz plik blokady w odizolowanej kopii roboczej, a następnie zbuduj i przetestuj projekt przed wprowadzeniem zmian w działającym wdrożeniu. Używaj wersji menedżera pakietów przypiętej w `package.json`; starsza wersja pnpm nie jest w stanie odczytać każdego pliku blokady wygenerowanego przez pnpm 12. Przestrzeń robocza przechowuje reguły rozwiązywania zależności, łatki oraz jawne uprawnienia skryptów cyklu życia w pliku `pnpm-workspace.yaml`.

```bash
pnpm -r update --latest --lockfile-only
pnpm install --frozen-lockfile
pnpm peers check
pnpm build
pnpm check:packages
```

Przejrzyj migracje wersji głównych oraz zakresy zależności równorzędnych (peer ranges). Przejściowe nadpisanie ze względów bezpieczeństwa obejmujące zmianę wersji głównej wymaga weryfikacji kompatybilności z faktycznie używanym API; sama zmiana rozwiązywania wersji nie potwierdza kompatybilności. Zachowuj kontrole łańcucha dostaw menedżera pakietów i weryfikuj wyjątki dla konkretnych wersji. Uruchamiaj kontrole dla odpowiednich ścieżek środowiska uruchomieniowego, przeglądarki oraz CLI.

Przestrzeń robocza korzysta z płaskiego (hoisted) układu pnpm zadeklarowanego w `pnpm-workspace.yaml`. Włącza on standardowe archiwa `bundledDependencies` dla zestawu narzędzi ekstrakcji bazy wiedzy (KB): `ts-morph` i jego drzewo zależności są pakowane z przetestowanego pliku blokady. Pozwala to zachować poprawioną implementację glob w publikowanym pakiecie. Odbiorcy wybierają własny układ instalacji i nie potrzebują nadpisań przestrzeni roboczej Omnitron. Przy zmianie układu przestrzeni roboczej wykonaj ponowną instalację za pomocą `pnpm install --frozen-lockfile`; lokalna konfiguracja menedżera pakietów nie może nadpisywać śledzonego układu.

Przestrzeń robocza instaluje natywny kompilator TypeScript 7 jako `@typescript/native` oraz bieżące kompatybilne Compiler API jako `typescript` poprzez alias npm `@typescript/typescript6`. `tsc` używa kompilatora natywnego; ESLint i narzędzia oparte na API korzystają z pakietu kompatybilności. Oba stanowią narzędzia deweloperskie, a nie wymagania uruchomieniowe dla aplikacji.

Polecenie `pnpm check:packages` pakuje każdy publiczny pakiet przestrzeni roboczej i weryfikuje, czy wszystkie zadeklarowane eksporty, typy oraz punkty wejścia poleceń znajdują się w archiwum. CI uruchamia je po zbudowaniu projektu. Dodaj `--install-consumer /absolute/new/directory`, aby przetestować archiwa w trzech niezależnych instalacjach. Środowisko uruchomieniowe CLI oraz Lumen korzystają ze zwykłego `npm install`. Kompletny SDK instaluje się ze świeżego pliku blokady za pomocą `npm ci`. Każda instalacja weryfikuje archiwa i wykonuje audyt swoich zależności produkcyjnych. Przygotowanie wydania wymaga tego audytu oraz publicznych kontroli środowiska uruchomieniowego, w tym ekstrakcji TypeScript oraz zapisu/odczytu dziennika SQLite. Niedostępny audyt lub zgłoszona podatność powodują niepowodzenie przygotowania wydania; czysty audyt samej przestrzeni roboczej nie może zastąpić tej kontroli po stronie odbiorcy.

Gdy biblioteka osadza zależność deweloperską, umieść jej dokładną nazwę w `package.json#tsup.noExternal` i użyj tej listy w budowaniu tsup. Kontrola źródeł akceptuje takie dane wejściowe budowania; kontrola archiwum odrzuca import JavaScript lub deklarację typu, która nadal wymagałaby obecności tego pakietu na maszynie odbiorcy.

Netron React dostarcza deklaracje zarówno dla ESM, jak i CommonJS. Pakiet testowy wykorzystuje natywną obsługę `require(esm)` w Node.js 22.12+ dla swoich warunków wejścia CommonJS. Waliduj aplikacje klienckie względem tych samych artefaktów pakietów i upewnij się, że Titan rozwiązuje się do jednej instancji na aplikację. Zachowaj poprzedni plik blokady, artefakty oraz migawkę stanu na potrzeby wycofania zmian. Niezmienny eksperyment przypinający starsze środowisko uruchomieniowe wymaga osobnej rejestracji dla zaktualizowanego środowiska; zastąpienie jego zapisanych skrótów zmienia eksperyment zamiast go odtwarzać.

Przestrzeń robocza Omnitron przypina Xec w swoim głównym manifeście. Manifesty pakietów oraz zatwierdzony plik blokady identyfikują każdą zależność i jej integralność. Konfiguracja przestrzeni roboczej deklaruje nadpisania i łatki. Podczas odtwarzania starszych kompilacji sprawdzaj otagowane wydanie, w tym wszelkie archiwa zapisane w katalogu `vendor/`. Przy aktualizacji tych danych wejściowych uruchamiaj kontrole zależności oraz kontrole pakietów po stronie odbiorcy; nie dodawaj drugiego transportu SSH do Omnitron.

Od wersji Omnitron 0.4.13 odzyskiwanie kopii zapasowych wymaga kontraktu własności wykonania (execution-ownership) z Xec Core 0.13.2. Przygotowanie wydania sprawdza zarówno zadeklarowaną zależność aplikacji, jak i zainstalowany pakiet przed zmianą wersji lub rozpoczęciem budowania. Lokalne odizolowane kompilacje powtarzają tę kontrolę po zamrożonej instalacji. Podczas aktualizacji tego kontraktu opublikuj wymagany pakiet Xec i zaktualizuj plik blokady przed przygotowaniem wydania; brak kontraktu powoduje jawny błąd. Istniejące zapieczętowane archiwa nadal można sprawdzać lub publikować bez ich ponownego budowania. Sterownikiem repozytorium pozostaje przypięte opublikowane CLI; lokalnie zbudowany plik binarny Xec nie zastępuje wymaganego opublikowanego kontraktu uruchomieniowego.

Odbiorca rozwijający projekt w oparciu o kod źródłowy Omnitron może używać względnych zależności `link:` wskazujących na jedną kopię roboczą. Utrzymuj jego manifesty oraz nadpisania przestrzeni roboczej w spójności. Kreator wydań odtwarza ten układ za pomocą czystych klonów Git i sprawdza, czy każde dowiązanie frameworka rozwiązuje się do wybranego klonu. Pliki blokady pnpm 12 zawierają osobne dokumenty YAML dla narzędzi oraz pakietów aplikacji; narzędzia wydawnicze odczytują graf importerów aplikacji w obrębie tych dokumentów.

## Praca nad dokumentacją {#work-on-the-documentation}

Sklonuj repozytorium witryny do wybranego katalogu. Kopia robocza Omni nie jest wymagana do instalacji, podglądu ani zbudowania witryny za pomocą opublikowanego renderera:

```bash
WEBSITE_DIR="/absolute/path/to/omnitron-website"
git clone https://github.com/omnitron-dev/website.git "$WEBSITE_DIR"
cd "$WEBSITE_DIR"
pnpm install --frozen-lockfile
pnpm start
```

Serwer deweloperski wypisuje swój lokalny adres URL. Przed przesłaniem zmiany uruchom następujące kontrole z katalogu głównego repozytorium witryny:

```bash
pnpm check:content
pnpm typecheck
pnpm build
```

Kompilacja produkcyjna odrzuca uszkodzone odnośniki do stron oraz kotwice. Przetestuj wyszukiwanie na kompilacji produkcyjnej za pomocą `pnpm serve`; lokalny indeks wyszukiwania jest generowany podczas budowania.

Kontrole spójności ze źródłami wymagają dodatkowo rewizji źródeł Omni zapisanej w pliku `src/data/api-index.json`. W przypadku zmiany dotyczącej wyłącznie tekstu dokumentacji poniższe polecenia tworzą osobną kopię roboczą źródeł w tej rewizji. Uruchom je z katalogu głównego witryny i wybierz nieużywaną lokalizację docelową dla `OMNI_SOURCE_DIR`; nie musi ona dzielić katalogu nadrzędnego z witryną:

```bash
OMNI_SOURCE_DIR="/absolute/path/to/new/omni-source"
OMNI_REVISION="$(node --input-type=module -e 'import { readFileSync } from "node:fs"; console.log(JSON.parse(readFileSync("src/data/api-index.json", "utf8")).revision)')"
git clone --no-checkout https://github.com/omnitron-dev/omni.git "$OMNI_SOURCE_DIR"
git -C "$OMNI_SOURCE_DIR" checkout --detach "$OMNI_REVISION"
pnpm check:source "$OMNI_SOURCE_DIR"
```

Te kontrole spójności nie wymagają instalowania ani budowania środowiska uruchomieniowego Omni. W przypadku istniejącej kopii roboczej źródeł ustaw `OMNI_SOURCE_DIR` na jej ścieżkę bezwzględną i zweryfikuj jej commit za pomocą `git -C "$OMNI_SOURCE_DIR" rev-parse HEAD` przed uruchomieniem `pnpm check:source "$OMNI_SOURCE_DIR"` z katalogu głównego witryny.

Kontrole te porównują wykazy, polecenia CLI, podścieżki pakietów, wartości domyślne, nazwy usług oraz pokrycie katalogu z kodem źródłowym. Weryfikują także wygenerowany indeks API względem dokładnego commita tej kopii roboczej. Nie potwierdzają one jednak, że każdy przykład w dokumentacji działa; uruchom przykłady, które zmieniasz.

Podczas dokumentowania nowszych publicznych API ustaw `OMNI_SOURCE_DIR` na czystą, zatwierdzoną kopię roboczą platformy zawierającą te zmiany. Z katalogu głównego witryny uruchom `pnpm docs:api "$OMNI_SOURCE_DIR"` i przejrzyj wygenerowany indeks wraz ze zmianami w przewodnikach. Wypchnij ten dokładny commit Omni przed wypchnięciem zmian witryny: CI pobiera go przed weryfikacją dokumentacji i kierują do niego odnośniki do deklaracji. Nieopublikowana rewizja źródeł kończy się błędem podczas pobierania z komunikatem `upload-pack: not our ref`; wypchnij przejrzany kod źródłowy i uruchom kontrolę ponownie bez zmiany przypiętej rewizji. Renderer witryny oraz interaktywne przykłady nadal korzystają z opublikowanych wersji Lumen i Prism określonych w pliku blokady witryny.

## Pisanie użytecznej strony {#write-a-useful-page}

Na początku określ rezultat i wymagania wstępne. Dla przykładów uruchamialnych podawaj pełne nazwy plików, a fragmenty oznaczaj jako fragmenty. Wyjaśniaj domyślne ustawienia konfiguracji, błędy, zachowanie cyklu życia oraz kolejny krok operacyjny wszędzie tam, gdzie mają znaczenie dla czytelnika.

- Stosuj wielkość liter jak w zdaniu (sentence case), jawne języki bloków kodu oraz odnośniki względne.
- Odwołania do rozwiązań zewnętrznych ograniczaj do rzeczywistych zależności lub integracji.
- Używaj neutralnych nazw przykładów oraz zarezerwowanych domen przykładowych.
- Odwołuj się do publicznych ścieżek źródeł, które da się rozwiązać w świeżej kopii roboczej.
- Propozycje oznaczaj jako **Design RFC** i wyraźnie odróżniaj je od dostarczonych API.
- Dodaj stronę do pliku `src/data/sidebars.json`, aby czytelnicy mogli ją odnaleźć.

## Wprowadzanie zmian w kodzie {#change-the-code}

Stosuj się do istniejących konwencji pakietu oraz instrukcji repozytorium. Podczas refaktoryzacji usuwaj zastąpione implementacje, aliasy oraz miejsca ich wywołań w tej samej zmianie. Aktualizuj publiczne eksporty, testy i dokumentację jednocześnie, a w przypadku zmiany kontraktu publicznego opisz ścieżkę migracji. W ramach poprawki błędu dodaj test regresyjny sprawdzający wadliwe zachowanie.

Zapisuj importy wyłącznie typów w sposób jawny i używaj rozszerzeń `.js` dla względnych importów ESM. Korzystaj z konfiguracji lintera i formatowania obowiązującej w repozytorium.

## Przesyłanie zmiany {#submit-a-change}

Otwórz ukierunkowany pull request w repozytorium, w którym wprowadzono zmiany. Opisz problem, wynikowe zachowanie oraz kontrole, które faktycznie uruchomiłeś. Powiąż powiązany PR dokumentacji, gdy kod i podręcznik muszą zmienić się razem.

Używaj opisowego tytułu w konwencji conventional commits, takiego jak `fix(titan-cache): invalidate tagged entries` lub `docs(netron): explain HTTP startup`.

## Proces wydawniczy {#release-process}

Repozytorium wykorzystuje Xec jako silnik skryptowy. Zapisane w repozytorium receptury uruchamia się przez przypięte CLI zainstalowane za pomocą `pnpm install --frozen-lockfile`; `pnpm release` jest tym samym punktem wejścia co `pnpm exec xec release`. Nie jest wymagany żaden tymczasowy wydawca ani osobista konfiguracja powłoki.

Implementacje znajdują się w `.xec/commands/`: `release`, `release-build`, `check-packages`, `reproduce` oraz `update`. Rejestrują one swoje opcje, argumenty i podpolecenia aktualizacji bezpośrednio w Xec — nie istnieje żaden drugi parser argumentów ani alternatywny skrypt wydawniczy. Użyj `pnpm exec xec release --help`, `pnpm exec xec update --help` lub `--help` dla konkretnego podpolecenia. Nieznane opcje, nadmiarowe argumenty oraz sprzeczne operacje wydawnicze kończą się błędem przed wykonaniem akcji.

Na czystej gałęzi `main` wybierz nieużywaną, stabilną wersję `VERSION` i zapisz zmiany w sekcji `## [Unreleased]` pliku `CHANGELOG.md`. Przejrzyj listę pakietów oraz plan wydania.

```sh
pnpm exec xec release --list
pnpm exec xec release "$VERSION" --dry-run --managed-registry
```

Próbny przebieg (`dry run`) sprawdza zdalny tag oraz dostępność pakietów bez rezerwowania wersji. Aby wykonać pełne wydanie, wyznaczony wydawca uruchamia następne polecenie na hoście operatora. **Wypycha ono kod źródłowy wraz z tagiem, publikuje pakiety i tworzy wydanie w serwisie GitHub.** Działające usługi pozostają nienaruszone.

```sh
pnpm exec xec release "$VERSION" --ship --managed-registry
pnpm exec xec release "$VERSION" --published
```

`--ship` zleca przygotowanie wersji dla systemu Linux w serwisie GitHub i oczekuje na zakończenie wymaganych zadań CI dla kodu źródłowego na tym dokładnym commicie. Xec weryfikuje zapieczętowaną paczkę oraz tag, zanim lokalny wydawca będzie mógł wysłać archiwa. Końcowe potwierdzenie `complete: true` pojawia się po sprawdzeniu archiwów, wersji, rewizji Git oraz notatek do wydania. `--published` porównuje metadane z publicznego rejestru z tagiem GitHub i listą pakietów niezależnie od lokalnych archiwów.

### Przygotowanie lokalne {#prepare-a-release-locally}

W przypadku osobnego przygotowania lokalnego i późniejszej publikacji zacznij od docelowego commita źródłowego.

```sh
pnpm exec xec release <version> --prepare
```

To polecenie zatwierdza zsynchronizowane wersje publiczne, buduje i sprawdza archiwa pakietów w odizolowanym eksporcie kodu źródłowego, a po pozytywnej weryfikacji konsumenckiej tworzy lokalny tag opisany (annotated tag). Publikacja korzysta właśnie z tych zaakceptowanych archiwów. Niezależne porównanie budowań, CI oraz natywne przejście/wycofanie należą do osobnej kwalifikacji środowiska uruchomieniowego opisanej poniżej; publikacja w npm nie wymaga tej kwalifikacji ani nie aktywuje instalacji.

Producent buduje i zamraża swoje środowisko uruchomieniowe jednokrotnie. Xec pakuje każdy publiczny pakiet raz, dodaje dokładne informacje o pochodzeniu kodu źródłowego (provenance), waliduje go i zachowuje wynikową niezmienną paczkę przed akceptacją konsumencką. Testy konsumenckie odczytują dokładnie te same bajty archiwum — nigdy nie tworzą paczki zastępczej. Ten kontrakt wymaga opublikowanego Xec Ops. Dla wersji Omnitron 0.4.43 przestrzeń robocza oraz CLI przypinają kompatybilne pakiety Xec w zakresie `^0.13.10`. Zachowaj plik blokady (lockfile) zapisany w repozytorium.

Jeśli akceptacja się nie powiedzie, powtórz `--prepare` z tego samego czystego commita i danych wejściowych. Xec weryfikuje `producer.json` oraz każde archiwum, a następnie uruchamia akceptację w świeżej migawce zawierającej wyłącznie kod źródłowy. Instaluje narzędzia weryfikacyjne, lecz nie przebudowuje producenta. Końcowy plik `release.json` jest zapisywany dopiero po pomyślnej akceptacji i sprzątaniu. Zmienione dane wejściowe lub uszkodzone archiwum skutkują jawną odmową wykonania, a nie chybieniem pamięci podręcznej po cichu uruchamiającym kolejne budowanie.

Kwalifikacja środowiska uruchomieniowego weryfikuje zaakceptowane pierwsze budowanie oraz wykonuje jeszcze jedno budowanie ze świeżego pobrania kodu (checkout) i zamrożonej instalacji. Przygotowanie i kwalifikacja środowiska uruchomieniowego wykorzystują więc dwa niezależne, czyste budowania. Oba używają tego samego commita, wersji Node, platformy, architektury, przypiętego pnpm oraz polityki budowania, z wyłączonym odczytem z pamięci podręcznej budowania. Środowisko jest jawnie zastępowane, a nie nakładane: wybierane są wymagane ustawienia systemu, narzędzi i pamięci podręcznej oraz publiczne dane wejściowe Vite; uprawnienia demona i zastane poświadczenia Turbo są wykluczone. Potwierdzenia wiążą skróty środowiska i konfiguracji, zamrożony lockfile oraz domknięcie zainstalowanych sterowników Xec bez zapisywania wartości poświadczeń. Zmienna `NODE_OPTIONS` może ustawiać limity zasobów i diagnostyki, ale nie może wstrzykiwać zewnętrznych loaderów do producenta. Obaj producenci wykonują oczekujące budowania zależności zgodnie z polityką pnpm zapisaną w repozytorium, bez przywracania pamięci podręcznej natywnych efektów ubocznych. Zapieczętowane środowisko uruchomieniowe, Console oraz znormalizowane archiwa pakietów muszą być identyczne. Brakujące, zmienione lub niezgodne dowody przygotowania zatrzymują kwalifikację. Zadania CI oraz natywne nadal wykonują własne budowania dla docelowych platform. Samodzielna bramka `pnpm check:reproducibility` wykonuje dwa świeże budowania, jeśli nie dostarczono etapu przygotowania.

W ramach każdego budowania przestrzeni roboczej `pnpm build` zleca zadania `build` i `build:titan` w jednym grafie Turbo, dzięki czemu wspólne wymagania wstępne wykonują się raz przy zachowaniu zadeklarowanej kolejności. Pełne zadanie testów przestrzeni roboczej kończy to budowanie przed uruchomieniem `pnpm test:ci --only` z `TURBO_FORCE=true`: każdy standardowy test pakietu wykonuje się bez przywracania wyników z pamięci podręcznej, a jego wymagania wstępne są już gotowe. Zwykłe polecenie programistyczne `pnpm test:ci` nadal buduje wymagania wstępne. Zmiany te eliminują powieloną pracę; całkowity czas wydania zależy od ukończonych przebiegów lokalnych i zdalnych.

Zadanie reprodukowalności w CI instaluje tę samą zamrożoną przestrzeń roboczą przed uruchomieniem `pnpm check:reproducibility`, które wywołuje przypięty silnik Xec. Świeży runner nie zależy od globalnie zainstalowanego Xec ani od wyników budowania innego zadania.

Uruchom kwalifikację środowiska uruchomieniowego dla przejścia zarządzanej instalacji:

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit> --push-source
```

`--push-source` wypycha wyłącznie dokładną gałąź źródłową na potrzeby CI; pomiń tę flagę, jeśli publikacja w Git odbywa się osobno. Niezależne porównanie budowań, CI oraz natywne przejście/wycofanie działają współbieżnie. Plik `.xec/release-policy.mjs` wybiera wykonawcę CI oraz dokładne wersje Node. To repozytorium korzysta z GitHub Actions; wdrażanie aplikacji nie wymaga serwisu GitHub.

Kwalifikacja wiąże każdy wynik z kandydującym commitem, poprzednim backendem, polityką oraz wersją Node używaną do budowania. Wymaga przejścia wszystkich skonfigurowanych zadań CI oraz natywnego przejścia i wycofania na każdej skonfigurowanej wersji Node. Te kontrole dopuszczają aktualizacje środowiska uruchomieniowego — sama akceptacja npm nie jest wystarczająca. Utracona odpowiedź wywołania przepływu pracy (workflow dispatch) jest uzgadniana na podstawie zapisanej intencji; powtórzenie polecenia nie wysyła duplikatu. Nieudany przebieg natywny pozostaje oznaczony jako nieudany. Sprawdź go przed jawnym ponowieniem przebiegu w GitHub — Xec wykryje nową próbę po wznowieniu kwalifikacji.

```sh
pnpm exec xec release <version> --qualify --previous <full-previous-commit>
```

Dowody przygotowania są przechowywane w `.release-artifacts/qualification/<commit>/preparation/`: plik `BUILD.json` środowiska uruchomieniowego rejestruje produkcję, natomiast `PREPARATION.json`, `sdk/` i `sdk-inventory.json` są finalizowane dopiero po zapieczętowaniu zaakceptowanej paczki przez Xec. Sam plik `BUILD.json` nie stanowi akceptacji konsumenckiej ani uprawnienia do publikacji. Katalog kwalifikacji przechowuje `qualification.json` z dowodami każdego etapu, a także `QUALIFICATION.json` zaakceptowanego niezależnego budowania oraz archiwa środowiska uruchomieniowego i SDK. Po wznowieniu ukończone etapy są ponownie weryfikowane i wykorzystywane powtórnie. Częściowy katalog budowania nie stanowi ukończonego potwierdzenia. Powtórzenie `--qualify` wznawia tę kwalifikację środowiska uruchomieniowego; nie publikuje ono pakietów.

`pnpm exec xec release <version> --status` sprawdza zaakceptowane archiwa npm oraz potwierdzenia publikacji bez wykonywania budowań, wywołań przepływów pracy ani zmian w potwierdzeniach. Raportuje gotowość do publikacji, a nie gotowość do aktywacji środowiska uruchomieniowego.

Natywne CI zachowuje faktycznie przetestowane linuksowe środowiska uruchomieniowe. Xec pobiera je, weryfikuje ich źródło, przebieg, próbę, sumę kontrolną archiwum oraz skrót środowiska uruchomieniowego, a następnie rozpakowuje je za pomocą walidatora archiwów Omnitron. Aby użyć zewnętrznego woluminu budowania, umieść na nim kopię roboczą wydania, katalog tymczasowy oraz pamięć podręczną menedżera pakietów. W systemach Unix Xec wymaga, aby `.release-artifacts` oraz jego katalog wersji były rzeczywistymi katalogami należącymi do operatora wydania z uprawnieniami `0700`. Zakończ proces z tej kopii roboczej, w której zdalne repozytorium `origin` wskazuje na repozytorium projektu.

Przygotowanie pakietów sprawdza razem CLI i Netron React, kompletne publiczne SDK oraz Lumen osobno. Kontrole SSR, MCP i przeglądarkowe Lumen korzystają z zainstalowanego pakietu i jego opcjonalnych zależności. Sprawdź `release.json`, skróty SHA-512 oraz `NOTES.md` w `.release-artifacts/<version>/<commit>/`.

Opublikuj zapieczętowaną paczkę:

```sh
pnpm exec xec release <version> --finish --managed-registry
```

Publikacja weryfikuje zaakceptowaną listę archiwów, kanoniczne potwierdzenia producenta i akceptacji, commit źródłowy, recepturę, politykę oraz plik blokady zależności. Brak akceptacji, niekompletne sprzątanie lub zmienione dowody uniemożliwiają publikację. Nie powtarza ona budowań, testów konsumenckich ani obliczania skrótów drzewa środowiska uruchomieniowego; proces publikacji może używać innej wersji Node lub innego środowiska niż zapisany producent.

Przesłać zapieczętowane archiwa może wyłącznie zarządzany wydawca. Przepływ pracy GitHub pobiera zależności anonimowo i nie ma uprawnień do publikacji. Lokalny operator potrzebuje zakończonego sukcesem wypchnięcia źródeł do CI dla tej dokładnej rewizji na gałęzi `main`, nawet w przypadku osobno przygotowanej paczki.

### Dostęp do rejestru i odzyskiwanie {#browser-approval-for-a-package-batch}

Zachowaj oryginalny commit wersji, tag z adnotacją oraz katalog `.release-artifacts/`.
Użyj polecenia `pnpm exec xec release "$VERSION" --status`, aby ustalić, co
pozostało do wykonania.

| Obserwacja | Następny krok |
| --- | --- |
| `waiting-for-preparation` | Powtórz oryginalne polecenie `--ship --managed-registry` na tym samym commicie, aby odszukać zapisane żądanie GitHub. |
| `awaiting-acceptance` | Powtórz `--prepare`, aby wykonać przygotowanie lokalne. Xec ponownie wykorzysta zapieczętowane archiwa. |
| `prepared` | Użyj `--finish --managed-registry`. Xec sprawdzi całą partię przed wypchnięciem tagu. |
| `partial-publication` | Sprawdź oryginalne potwierdzenia przesłania. Po wyjaśnieniu wszelkich wątpliwości użyj `--resume --managed-registry` z dokładnym zdalnym tagiem. |
| `registry-receipts-complete` | Zweryfikuj za pomocą `--published`. Jeśli brakuje wydania GitHub, odzyskaj je osobno. |

Niepewne przesłanie mogło się już powieść. Przed kontynuowaniem potwierdź zapisaną wersję
u operatora rejestru. Pozostaw dziennik w nienaruszonym stanie.
Ponowne przesłanie w ramach testu jest niebezpieczne.

Aby odzyskać brakujące wydanie GitHub, ustaw `CHECKOUT` na katalog główny czystego
pobrania (checkout) oryginalnego tagu wraz z jego oryginalnymi archiwami, notatkami i potwierdzeniami.
Bieżący sterownik weryfikuje tag oraz pobrane archiwa i może utworzyć
wydanie GitHub. Nie może natomiast przesyłać pakietów ani modyfikować istniejącego wydania.

```sh
pnpm exec xec release "$VERSION" --github-only --workspace "$CHECKOUT"
pnpm exec xec release "$VERSION" --published
```

### Poprawianie nieprzesłanego szkicu {#correct-an-unsubmitted-draft}

Jeśli kwalifikacja wykryje defekt po lokalnym przygotowaniu, zachowaj przygotowany
commit w czystym pobraniu (checkout) tego samego repozytorium wraz z jego oryginalnymi archiwami.
Zatwierdź poprawkę na gałęzi `main`, a następnie uruchom
`pnpm exec xec release <version> --supersede <old-checkout>` z gałęzi `main`.
Xec weryfikuje stare zapieczętowane artefakty, odrzuca jakikolwiek dziennik publikacji lub zdalny
tag i zachowuje obiekt z adnotacją pod `refs/release-attempts/` przed
usunięciem starego lokalnego tagu za pomocą operacji compare-and-swap. Nigdy nie zmienia wersji npm
ani zdalnej referencji. Następnie powtórz przygotowanie na nowym commicie. Wydanie, które
zostało już przesłane, musi wznowić dokładnie te same bajty albo użyć nowej wersji.

### Nadzorowane aktualizacje kontrolera {#managed-controller-updates}

Xec koordynuje aktualizację przez istniejące API cyklu życia Omnitron. Demon
odpowiada za sprawdzanie ról, niezmienne przypięcia środowisk uruchomieniowych, blokady operacji, postęp oraz wycofywanie zmian.
Xec nie zatrzymuje usług przez SSH ani nie implementuje innego właściciela procesów.

Z zakwalifikowanego pobrania (checkout) przygotuj wybrane zarejestrowane węzły zdalne dla
opublikowanej wersji wydania:

```sh
pnpm exec xec update plan <version> --node test-controller --node production-controller
```

Przepis importuje zachowane natywne środowiska uruchomieniowe, przygotowuje pasujące warianty
i zwraca trwały plan Omnitron. Nie aktywuje ich. Przejrzyj ten plan oraz
jego wpływ przed zastosowaniem (podając `--release <version>` zgodnie z
przejrzanym planem oraz `--managed-registry` podczas pobierania z nadzorowanego rejestru):

```sh
pnpm exec xec update apply <plan-id> --release <version>
pnpm exec xec update status <plan-id>
pnpm exec xec update reconcile <plan-id>
```

Aby zakwalifikować opublikowaną wersję lub pobrać środowisko uruchomieniowe commita przed planowaniem, użyj
`pnpm exec xec update qualify <version>` albo `pnpm exec xec update fetch <commit>`.

Zablokowana lub niepewna operacja zachowuje swoje potwierdzenie i zwraca niezerowy kod wyjścia
wraz z powodem podanym przez kontroler. Niezgodność migracji wymaga osobnego
przejścia bazy danych; przepis nie omija tej odmowy.

Użyj `--request-id <uuid>`, aby ponownie wykorzystać znane żądanie planowania. Po utracie
odpowiedzi aktywacji sprawdź lub uzgodnij ten identyfikator; nigdy nie powtarzaj aktywacji
w ciemno. Już zakwalifikowane środowisko uruchomieniowe z innego buildera można podać za pomocą
`--runtime <directory>`. Flaga `--cli <executable>` wybiera CLI kontrolera floty.

Dla ukończonej lokalnej partii zmian użyj natywnego polecenia local-sync (lub
`local-auto`, gdy zakres lokalnego stosu pozostaje bez zmian):

```sh
pnpm exec xec update local-sync
pnpm exec xec update local-sync --review <sha256>
pnpm exec xec update local-sync --status
pnpm exec xec update local-auto --commit <sha> --dry-run
pnpm exec xec update local-auto --commit <sha>
```

Przygotowanie zwraca przegląd nadzoru, Console oraz dokładny wybór lokalnych
stosów. Zastosowanie skrótu może zrestartować te aplikacje; najpierw przejrzyj zakres
oraz ograniczenia odzyskiwania. Po przerwaniu sprawdź status. Jeśli
kandydat obsługuje już przejrzany stan, użyj
`local-sync --review <sha256> --reconcile`; rejestruje to pełną akceptację bez
restartowania czegokolwiek. W razie potrzeby zażądaj przywrócenia za pomocą
`local-sync --review <sha256> --rollback`. Wygasła obserwacja akceptacji
pozostaje niepotwierdzona i sama w sobie nie uprawnia do kolejnego restartu. Ustaw
`OMNITRON_DEV_CACHE` lub użyj `--cache-dir`, aby zachować zweryfikowane kompilacje między partiami.
Sprawdzanie statusu, uzgadnianie i odzyskiwanie ponownie wykorzystują zachowane dowody i nie uruchamiają kompilacji.
Pomocnicze polecenia lokalne obejmują `local-stage` (etapowanie artefaktów kandydata bez
ich stosowania), `local-cleanup` (`--status` do sprawdzenia zachowanych artefaktów lokalnych) oraz
`local-sync --reserve-console` / `--discard-console` do obsługi rezerwacji kontenera
Console.

W przypadku przejścia samego backendu poniższe osobne polecenia zachowują właściciela
wykonania. Xec uruchamia własne środowisko Node i CLI zapieczętowanego kandydata, aby kontrole dopuszczenia
rozumiały jego wymagania; flaga `--cli` nie może zastąpić go starszym CLI w tych
lokalnych operacjach sprawdzania i stosowania:

```sh
pnpm exec xec update local-check <qualified-runtime>/packages/0/dist
pnpm exec xec update local-apply <qualified-runtime>/packages/0/dist
```

Te polecenia zachowują właściciela wykonania. Wymagane przejście właściciela, strażnika lub schematu
jest zgłaszane przez Omnitron i musi przebiegać według własnego, przejrzanego planu; nigdy nie jest
po cichu włączane do aktualizacji backendu. Aktualizacja kontenera Console jest
również osobną operacją usługową, gdy wymaga tego jego konfiguracja wdrożeniowa.

Próba CI wykonuje wydanie za pomocą rzeczywistego CLI Xec względem
rejestru loopback. Obejmuje częściową publikację, opóźnioną widoczność, sprzeczne
skróty oraz dokładne referencje Git. Testy kwalifikacji obejmują nieudane i pominięte zadania,
utracone odpowiedzi wysyłki, wznowione kompilacje oraz niepełne dowody. Testy aktualizacji
weryfikują, że planowanie nie może aktywować backendu oraz że niepewna aktywacja nie jest
powtarzana.

## Zgłaszanie problemu {#report-a-problem}

Podaj wersje pakietów, wersję Node.js, system operacyjny, oczekiwane
zachowanie, zaobserwowane zachowanie oraz minimalną reprodukcję w
[zgłoszeniu w repozytorium źródeł](https://github.com/omnitron-dev/omni/issues/new).
Problemy z dokumentacją zgłaszaj w
[repozytorium witryny](https://github.com/omnitron-dev/website/issues/new).
W przypadku zgłoszeń dotyczących bezpieczeństwa postępuj zgodnie z [polityką bezpieczeństwa](./security.md).

Wkład w projekt podlega licencji MIT projektu.
