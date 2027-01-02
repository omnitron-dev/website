---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, potwierdzaj na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "4c7f32cea79de756"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Budowanie odbywa się w czystych klonach i zapisuje wyniki bramek
weryfikacyjnych, artefakty oraz manifest.

## Lokalne programowanie SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel runnerowi budowania osobny dostęp do odczytu. Sprawdź dostępność przypiętych wersji przed utworzeniem wydania.

Zacommituj dokładne wersje platformy w katalogu pnpm oraz wynikowy plik lockfile
rejestru. Mając lokalny checkout frameworka, polecenie `omnitron sdk init`
przygotowuje niewielki hook pnpm dla repozytorium konsumenckiego. Zacommituj ten
hook oraz zaktualizowany plik lockfile. Zatrzymaj aplikacje działające z drzewa
roboczego przed przełączeniem ich zainstalowanych zależności. W przestrzeni
roboczej repozytorium konsumenckiego uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach przestrzeni roboczej. Prywatny profil w katalogu
`.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz blokadę pnpm dla zwykłych
instalacji, poleceń testowych i środowisk IDE. Pozostaw to polecenie
uruchomione podczas edycji platformy. Monitoruje ono zmiany w kodzie źródłowym,
czeka na pomyślne zakończenie budowania, a następnie odświeża dotknięte
aplikacje działające online, których polityka obserwowania zmian jest włączona
we wskazanym lokalnym stosie. Frontend oparty na Vite może serwować zbudowane
moduły wybranych pakietów przez swoją standardową ścieżkę HMR. Pomiń `--stack`,
aby samodzielnie zarządzać przeładowywaniem aplikacji. Użyj `--no-watch`, aby
zainstalować profil osobno. Wznów pracę poleceniem `omnitron sdk dev --stack dev`.
Zapisany wybór zostaje zachowany, lecz watcher jest procesem pierwszoplanowym:
kończy działanie wraz z zakończeniem tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w katalogu `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna
od kopii zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover`
przywrócić dokładnie poprzednie bajty SDK bez ponownego budowania ani kolejnego
rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim
z wystarczającą ilością miejsca na zgłoszony rozmiar zachowywanych danych.
Jawne jednorazowe przebudowanie lub uruchomienie po przeglądzie również
zachowuje kopię odzyskiwania, gdy dany wybór jest już aktywny. Trafienie
w pamięci podręcznej Turbo nadal może zastąpić pliki w katalogu wyjściowym.

Dla drzew `node_modules` o rozmiarze `8 MiB` lub większym migawki odzyskiwania
dla trybu deweloperskiego i rejestru używają **formatu 1 obrazu odzyskiwania SDK**
— dwóch prywatnych plików (`data` jako strumień sekwencyjny oraz `index`
zapisujący skróty SHA-256 dla poszczególnych stron, skróty plików, tryby
uprawnień, znaczniki czasu, katalogi i dowiązania symboliczne). Przywracanie
migawek w formacie 1 wymaga CLI obsługującego format obrazu 1 (wcześniejsze
migawki katalogowe pozostają możliwe do odczytania). Polecenie
`omnitron sdk dev --prepared` odczytuje działającą instalację oraz obraz
odzyskiwania współbieżnie, funkcja `preflightRuntimeRegistrySdks` z góry
sprawdza stan Gita, weryfikuje współbieżnie do trzech niezależnych katalogów
głównych SDK (`REGISTRY_PROJECT_CONCURRENCY = 3`) wraz z ponownym sprawdzeniem
wzajemnych dowiązań rejestracyjnych między projektami partnerskimi przy każdym
zakończeniu oraz przed zajęciem kolejnego slotu, współdzieli deterministyczne
przeanalizowane dowody archiwów (`archiveScope`) między czytelnikami i pozwala
długim przejściom po katalogach dynamicznie pożyczać bezczynne wątki robocze
na granicach przebiegów (gdy pozostaje `>= 128` wpisów) w miarę kończenia
krótszych kontroli.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy
oraz czas trwania zakończonej fazy obok łącznego czasu od startu. Inwentaryzacja
mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza wykonane kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Zgłaszana liczba MiB obejmuje zależności oraz wygenerowane wyniki budowania.

Odczyty plików, sprawdzanie danych wejściowych, obliczanie skrótów potwierdzeń,
weryfikacja archiwów oraz niezależne kopie działają z ograniczoną
współbieżnością (równoległe kopiowanie sąsiednich drzew we wspólnych kanałach,
przerywalne haszowanie w wątkach roboczych dla większych drzew oraz wspólny
budżet deskryptorów plików podczas weryfikacji zainstalowanych archiwów
frameworka). Wiersze postępu raportują ukończone zwykłe pliki, dowiązania
symboliczne i logiczne MiB nie częściej niż co 2 sekundy podczas fazy `retain`
oraz raz w fazie `verify` (obejmując logiczne bajty, w tym odrzucone kandydaty
z pamięci podręcznej oraz sklonowane pliki, a nie fizyczne zajęcie dysku).
Dowód zapisuje zawartość, tryby uprawnień oraz dowiązania symboliczne
w deterministycznej kolejności. Jeśli kopiowanie nie powiedzie się, wszystkie
aktywne procesy zapisu kończą pracę przed usunięciem prywatnego katalogu
roboczego. Odzyskiwanie odrzuca obce modyfikacje oraz przerwany zapis, którego
właściciela nie można ustalić. Przed odzyskiwaniem zatrzymaj konsumentów
źródeł; przekroczenie limitu czasu nie jest dowodem, że poprzedni proces
zapisu zakończył działanie.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót do watchera SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher buduje SDK i zleca jedno uruchomienie dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź zgłoszony stan przed ponowną próbą. Aplikacje, które
samodzielnie zarządzają HMR (`watch: false`), są raportowane osobno. Dodaj
`--no-watch`, aby wykonać pojedyncze uruchomienie po przeglądzie.

Polecenie `omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--explain`, aby uzyskać diagnostykę offline
porównującą lokalne metadane rejestru, rewizję/drzewo checkoutu, plik lockfile
i dane wejściowe, rozwiązane wersje SDK oraz `previous.identity` (oznaczając
starsze potwierdzenia macOS jako `device-changed-without-uuid` — nowe
potwierdzenia macOS wiążą UUID woluminu APFS oraz numer i-węzła, dzięki czemu
ponowne montowania pozostają weryfikowalne, a `verifyPreparedRegistryInputs`
obsługuje migrację ze starszych potwierdzeń opartych na numerze urządzenia) bez
kontaktowania się z właścicielem wykonania (`admission: "not-checked"`). Dodaj
`--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących
generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska
uruchomieniowego `local-sync` weryfikowanych za pomocą punktu odniesienia
`registrySdk` tylko do odczytu zapisanego podczas przygotowania lokalnego
środowiska uruchomieniowego podlegającego przeglądowi (który rozwiązuje
granicę dowiązanej ścieżki `registeredPath` do jej fizycznego katalogu `root`
i nigdy nie modyfikuje potwierdzeń instalacji ani nie autoryzuje wyboru lub
odzyskiwania SDK). Aby potwierdzić jedno świeże uruchomienie `preserve` (lub
zmianę ograniczoną do zadeklarowanych plików `staticCheckoutFiles`) na
niezmienionym, zaakceptowanym SDK z rejestru bez naruszania pozostałych stosów,
uruchom
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(albo `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Rewizje repozytorium konsumenckiego w `sdk reattest` oraz przejściach SDK
akceptują pełne identyfikatory obiektów Git pisane małymi literami w formacie
**SHA-1 (40 znaków szesnastkowych)** lub **SHA-256 (64 znaki szesnastkowe)**
zgodnym z `--show-object-format=storage` — skrócone hashe i tagi są odrzucane,
oba checkouty podczas przejścia lub przeglądu statycznego muszą używać tego
samego formatu obiektów repozytorium konsumenckiego, natomiast rewizje
frameworka/środowiska uruchomieniowego (`--omni-commit`, `--reader-commit`,
`framework`) pozostają 40-znakowymi skrótami SHA-1. Podczas inspekcji
lokalnych projektów partnerskich, które przypinają inną wersję pnpm w trakcie
`sdk registry --prepare/--check/--review`, ustaw `OMNITRON_SDK_INSPECTION_PNPM`
na bezwzględną ścieżkę do pliku wykonywalnego pnpm. Podczas **pierwszego**
przejścia na rejestr o ograniczonym zakresie
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` z
`--prepare` lub `--prepared --start-stopped` oraz bez wcześniejszego
potwierdzenia uruchomienia SDK) planer może zachować do wycofania zmian jedną
dokładną, zacommitowaną łatkę `@omnitron-dev/prism@<semver>` w ścieżce
`patches/<name>.patch` (zwykły blob Git `<= 1 MiB`, wskazywany w
`pnpm-workspace.yaml` i przypięty skrótem SHA-256 w pliku lockfile) po ścisłej
weryfikacji w pamięci dokładnych zamian tekstu z końcami linii LF w maksymalnie
16 plikach `dist/**/*.js` / `dist/**/*.d.ts` (łącznie `<= 8 MiB`); zweryfikowana
łatka pojawia się w polu `plan.before.rollbackPatch` (objętym skrótem przeglądu),
natomiast wydanie kandydujące musi przejść na inną wersję `@omnitron-dev/prism`
oraz inny commit frameworka **bez** żadnych łatek `@omnitron-dev/*`. Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie
odpowiadające dystrybucji zapisanej w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i skróty SHA-512 zgadzają się z zamrożonym plikiem lockfile rejestru. |
| Zacommitowane archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty z pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na
`"registry"` lub `"vendored"`, aby wymagać tego źródła danych wejściowych
podczas budowania wydań. W przypadku wydania typu vendored przekaż pełną
rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe
niezbędne do odtworzenia kompilacji. Mechanizm budujący sprawdza archiwa przed
instalacją projektu. Użyj `omnitron sdk recover`, jeśli przełączanie
dystrybucji zostało przerwane.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje plik
`omnitron.stacks.json` z katalogu wpisanego do rejestru w czystym checkoucie,
a następnie stosuje deklaracje z pliku ekosystemu, które mają pierwszeństwo
w przypadku kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz
statyczne zasoby bramki korzystają z tej rozwiązanej mapy. Nieprawidłowy plik
stosów zatrzymuje budowanie.

Dodaj do rejestru katalog zawierający konfigurację ekosystemu. Mechanizm
budujący klonuje całe repozytorium na wybranym commicie i odczytuje tę
konfigurację z jej ścieżki wpisanej do rejestru. Poczynając od tego miejsca,
szuka najbliższego zacommitowanego pliku `pnpm-lock.yaml` w górę aż do katalogu
głównego repozytorium. Katalog tego pliku lockfile odpowiada za instalację
zależności, budowanie przestrzeni roboczej oraz bramki weryfikacyjne.
Zagnieżdżona konfiguracja może współdzielić plik lockfile monorepo. Manifest
zapisuje jej ścieżkę względną w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej
aplikacji startowej. Podczas pakowania mechanizm budujący rozwiązuje jej
publiczny punkt wejścia wewnątrz zainstalowanego grafu aplikacji. Zależność
Titan dostarczana wyłącznie przez nadrzędną przestrzeń roboczą powoduje
niepowodzenie tego sprawdzenia jeszcze przed zapisaniem archiwum.

Buduj z czystych commitów projektu oraz frameworka z użyciem zapisanych
w repozytorium plików lockfile i przypiętego w nich menedżera pakietów. Commity
projektu używane podczas budowania, rozwiązywania przestrzeni roboczej,
podglądów testów (`previewTests`), inspekcji artefaktów, kwalifikacji
odzyskiwania (`probeCommit`), zdalnego rozmieszczania oraz okien dialogowych
konsoli Console akceptują pełne identyfikatory Git OID pisane małymi literami
w formacie **SHA-1 (40 znaków szesnastkowych)** lub **SHA-256 (64 znaki
szesnastkowe)** (funkcja `isGitOid` eksportowana z
`@omnitron-dev/omnitron/release-reading`), co jest wymuszane za pomocą
`--no-replace-objects`, ścisłej równości commitów (aby 40-znakowy skrót SHA-1
nie mógł dopasować się jako prefiks do 64-znakowego commita SHA-256) oraz
zgodnych formatów obiektów między `projectCommit` i `testBase`; commity
frameworka pozostają 40-znakowymi skrótami SHA-1. Znacznik czasu budowania
w czystym pakiecie frameworka jest czasem commita; rekord wydania zapisuje
rzeczywisty czas wykonania kompilacji. Eksport źródeł bez metadanych Git może
przekazać `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych jako znacznik czasu
budowania. System CI porównuje skróty SHA-256 dwóch niezależnie skompilowanych
i spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub
uprawnienia do wykonywania zmienia ten skrót.

Jednakowe skróty archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują jednak działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla systemu macOS uruchomią się na Linuksie. Podczas sprawdzania stosu
korzystaj z potwierdzenia uruchomienia oraz docelowego środowiska
uruchomieniowego.

### Wybór miejsca przechowywania buildów {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów i czyszczenie korzystają z
tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania trafiają do
`$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną
w środowisku kontrolera oraz CLI, aby umieścić kopie źródeł, zainstalowane
zależności budowania, logi i artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna, a sam katalog musi już istnieć.
Niedostępny dysk powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej
ścieżki montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki
budowania korzystają z unikalnego, prywatnego katalogu w głównym katalogu
tymczasowym systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w
Windows). Każdy proces potomny otrzymuje ten prywatny katalog; prawidłowe
zakończenie, niepowodzenie oraz anulowanie powodują jego usunięcie. Nagłe
przerwanie procesu budowania może pozostawić dane robocze. Jeśli testy tworzą
gniazda uniksowe, zadbaj o krótką ścieżkę katalogu tymczasowego. Flaga
`--keep-source` zachowuje kopie źródeł, ale nie pliki tymczasowe.

Wybór miejsca przechowywania należy do hosta. Nadpisania zmiennych
środowiskowych dla pojedynczego buildu nie mogą zmienić tych ścieżek. Zmiana
katalogu nie powoduje migracji istniejącego katalogu wydań: zachowaj jego
artefakty i wpisy w rejestrze, a ewentualne przenosiny skoordynuj z aktywnymi
buildami oraz wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie
w ramach standardowej, poddanej przeglądowi aktywacji.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Instaluj zależności w każdej kopii roboczej przy użyciu docelowej wersji Node
oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innej kopii roboczej ponownie wykorzystuje również stan jej
przestrzeni roboczej i dowiązania; same zgodne pliki lockfile nie sprawiają, że
staje się ono instalacją bieżącej kopii. Zamiast tego współdziel
[magazyn adresowalny treścią](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżej kopii roboczej uruchom zadeklarowane sprawdzenia
projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie
wymagane pakiety. Brakujący pakiet oznacza niespełniony warunek wstępny.
Pozostaw plik lockfile, sprawdzenia integralności archiwów oraz dozwolone
skrypty budowania bez zmian. Bezpośrednie uruchomienie właściwego pliku
wykonywalnego testów może pomóc w zdiagnozowaniu błędu, ale nie dowodzi, że
standardowy punkt wejścia menedżera pakietów przeszedł pomyślnie. Zależności
natywne muszą odpowiadać wybranej wersji Node, systemowi operacyjnemu oraz
architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas danego uruchomienia. Na
potrzeby wydania zatwierdź docelowy kod źródłowy i skorzystaj z istniejącego
buildera. Tworzy on świeże klony, instaluje zależności z zamrożonego pliku
lockfile oraz zapisuje zadeklarowane bramki i artefakty. W przypadku archiwów
frameworka umieszczonych w repozytorium (vendored) podaj ich pełną rewizję
źródłową oraz lokalne repozytorium, które ją zawiera; builder odtwarza je i
weryfikuje ich zawartość bajt po bajcie. Odtwarzanie wykonuje zadeklarowane
polecenie `pnpm run build` frameworka, łącznie ze wszystkimi pomocniczymi
krokami generowania i tworzenia deklaracji, przy wyłączonym odczycie z pamięci
podręcznej Turbo. Nie podstawia w jego miejsce częściowej listy zadań. Wynik
musi odpowiadać sumie SHA-512 każdego zatwierdzonego archiwum, zanim rozpocznie
się instalacja aplikacji lub uruchomienie bramek. Lokalne repozytorium Git jest
obsługiwanym źródłem i nie wymaga operacji push.

Obecne buildy pakietów SDK rozwiązują kompilator na podstawie pliku lockfile
przestrzeni roboczej. W przypadku historycznej wersji SDK utrzymuj narzędzia
budowania wymagane przez tę rewizję w zmiennej `PATH` odizolowanego buildera.
Jeśli jej skrypty budowania wywołują `npx`, dołącz CLI npm dostarczane z
przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom
zadeklarowany build pakietu w tym samym obrazie, z tą samą wartością `PATH` i tą
samą polityką sieciową. Potwierdzenie pełnego buildu identyfikuje powstałe
artefakty.

Odizolowany katalog kontrolera oddziela wpisy kwalifikacyjne i wyniki od
rejestru działającego kontrolera. Utwórz świeży katalog dla danej próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Dodaj do rejestru katalog zawierający plik `omnitron.config.ts`, który może być
zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w
pliku `package.json` przestrzeni roboczej albo w jej istniejącym pliku
`scripts/gates.mjs` (który musi być zwykłym obiektem blob Git w przypiętym
commicie) — nigdy jednocześnie w obu miejscach. Opcjonalne pole
`omnitron.release.gateTimeoutMinutes` mapuje nazwy bramek zadeklarowane w
`omnitron.release.gates` na limity czasu wyrażone w pełnych minutach (`1..1440`,
domyślnie `120` minut, zapisywane w każdym polu `GateOutcome.timeoutMs`). Po
instalacji i przed uruchomieniem **każdego** skryptu bramki builder weryfikuje
nazwy bramek w `package.json`, limity czasu, wejścia Git
`omnitronEsbuildRecovery` oraz treści skryptów — a także obecność i typ pliku
`scripts/gates.mjs` — względem przypiętego commita Git, aby hooki cyklu życia
nie mogły zmodyfikować polityki bramek po pobraniu źródeł. W przypadku braku obu
tych opcji manifest zapisuje wartość `not-run`; sam artefakt nie jest dowodem,
że testy przeszły. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, ale nie
testowe bazy danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je
osobno na potrzeby sprawdzeń projektu.

### Zachowaj semantykę rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Zweryfikowane wydanie zachowuje graf zależności produkcyjnych zainstalowany na
podstawie zamrożonego pliku blokady (lockfile). Mechanizm ponownego użycia builda
haszuje efektywne reguły nadpisywania (overrides) w pnpm, ich kolejność oraz
zawartość lokalnych archiwów z nadpisaniami. Pliki kwalifikowane wersją, aliasy,
selektory zależne od rodzica i usunięcia zależności uczestniczą więc w tej samej
tożsamości builda bez przeliczania ich na reguły innego menedżera pakietów.
Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczna
kopia robocza pod inną ścieżką tymczasową tego nie robi. Lokalne archiwa z
nadpisaniami muszą pozostawać wewnątrz wybranej przestrzeni roboczej i zachowywać
swoje zweryfikowane bajty.

Pakiet źródłowy możliwy do zainstalowania przez npm jest innym produktem
wyjściowym. Zakres obsługiwanych przez niego form nadpisywania jest węższy.
W szczególności zapis `parent>child` w pnpm wskazuje bezpośrednie dziecko,
natomiast zagnieżdżone nadpisanie w npm wpływa także na głębszych potomków.
Omnitron odrzuca nieobsługiwaną konwersję, zamiast rozszerzać jej działanie.
Lokalne archiwa kwalifikowane wersją również wymagają ścieżki zweryfikowanego
wydania:

```bash
omnitron release build <project>
```

Ta ścieżka pakuje zweryfikowany, zainstalowany graf dla wybranego celu. Nie
łagodzi to kontroli dopuszczenia dotyczących kodu źródłowego, pliku lockfile,
archiwów ani środowiska uruchomieniowego. Zobacz natywną dokumentację:
[semantyka nadpisywania w pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantyka nadpisywania w pakietach npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddziel tożsamość repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publiczną informacją o pochodzeniu builda w CLI,
Console oraz eksportowanych manifestach. Do uwierzytelniania używaj pomocnika
poświadczeń Git (credential helper) lub agenta SSH. Buildy wydań odrzucają
zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania
lub fragmenty jeszcze przed sklonowaniem albo zapisaniem tych adresów. Zwykłe
nazwy użytkowników SSH i lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub niepoprawnie sformułowany manifest jest zgłaszany
jako **nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest
przedstawiany jako niedokończony build. Katalog nie udostępnia jego surowych
metadanych, w tym osadzonych manifestów producenta. Kontrola dopuszczenia
sprawdza te same tożsamości bez zmieniania ich przypiętych bajtów. Przywróć
zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem
pozbawionym poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić build na kontrolerze z poziomu CLI albo widoku **Wydania → Budowanie** w Console. Oba sposoby wysyłają zgłoszenie do tej samej usługi Netron. Zwrócony identyfikator zadania pozwala śledzić pracę między różnymi klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty budowania oraz obsługę publikacji. Okno budowania w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym środowiskiem budującym. Różne projekty mogą być budowane równolegle. Zduplikowane zgłoszenie zostaje odrzucone ze wskazaniem istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler domyślnie uruchamia do dwóch buildów jednocześnie albo jeden na maszynie budującej z pojedynczym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować współbieżność do zasobów CPU, pamięci, dysku oraz usług testowych. Kolejne projekty oczekują w kolejności zgłoszeń. Anulowanie zadania z kolejki usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce i uruchomione są widoczne w widoku **Wydania** danego projektu. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Przeglądający mogą sprawdzać jego postęp. Nadpisywanie zmiennych środowiskowych wymaga uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, lecz pomija ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie jest oznaczane jako przerwane i pozostaje dostępne do wglądu. Aby ponowić próbę, utwórz nowe zgłoszenie.

#### Wdróż zakwalifikowane wydanie {#deploy-a-qualified-release}

Buduj na maszynie odpowiadającej docelowemu środowisku wykonawczemu, z uwzględnieniem pliku wykonywalnego Node, ABI oraz libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dostarczeniu wszystkich bajtów. Obecne mechanizmy zapisu adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Równoległe procesy publikujące z różnymi buildami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tego samego builda są scalane względem bieżącego indeksu. Mechanizmy odczytu weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające z niego dane przed włączeniem zapisu w formacie 2. Obecne mechanizmy odczytu akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości albo wywołanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

```bash
# On a controller running on the build target
omnitron --json release build example --for test --publish --detach
omnitron release job <job-id> --follow

# On the deployment controller
omnitron --json stack check-release example test <release-id>
omnitron --json stack prepare-release example test <release-id>
omnitron stack start example test --release <release-id>
omnitron stack progress example test
omnitron --json release status example
```

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowany build we współdzielonym magazynie**, gdy kontroler informuje o skonfigurowanym miejscu docelowym. Oba klienty wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek kontrolnych i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończony build. Odizolowana maszyna budująca nadal może uruchomić build pierwszoplanowy i opublikować swój zweryfikowany katalog za pomocą `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdrażanie** oraz okno wyboru wydania stosu przyjmują pozycję z katalogu albo dokładny identyfikator wydania. Wstępna kontrola odbywa się w trybie tylko do odczytu. Akcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i ponawia kontrolę dopuszczenia dla celu. Przygotowanie wstępnie umieszcza również zainstalowane archiwa dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do analizy. Jawne polecenie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje dotyczące węzłów oraz aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe pozwala otworzyć widok stosu, gdy operacja nadal trwa. Zakończony transfer albo niedostępny strumień postępu nie przesądzają o wyniku uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie zmian korzysta z poprzedniego zweryfikowanego wydania za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt odzyskiwania właściwy dla stosu, jeśli migracja modyfikuje utrwalone dane.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zakończenie pracy zidentyfikowanego procesu zapisującego na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrożenia w Console wskazują zajęty węzeł i stos, który go blokuje. Pozostałe przejęte węzły są na czas oczekiwania zwalniane. Po ustąpieniu konfliktu pierwszą modyfikację poprzedza ponowna kontrola dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Wszystkie węzły docelowe muszą być osiągalne, aby uzyskać ich dzierżawy na potrzeby niezmiennego wdrożenia.

Dokumentacja architektury płaszczyzny sterowania opisuje granice własności i scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdź pochodzenie migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git będący jego właścicielem w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` wskazuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają słowa `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt blob Git oraz skrót
SHA-256, a także skompilowaną ścieżkę i skrót SHA-256 z faktycznie spakowanego
domknięcia. Mechanizm budujący korzysta z tych samych reguł własności bazy
danych i nadpisań stosu co wdrożenie. Z flagą `--for <stack>` utrwala deklaracje
wskazanego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty
źródłowe bez ewaluacji kodu aplikacji ani migracji.

Pochodzenie programów nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr
może się zmieniać po dodaniu migracji; jego odcisk cyfrowy jest niezależny od
niezmiennej mapy plików migracji. Współdzielony runner Kysera nadal odpowiada
za porównywanie treści zastosowanych migracji z historią bazy danych.
Zaimportowane aplikacje zachowują wpisy producenta. Brakujące wpisy w starszym
artefakcie oznaczają status **nieznany**, a pusta mapa plików migracji nie
dowodzi braku programów migracyjnych.

### Sprawdź archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzać skompilowane moduły, natywne binaria lub zasoby
statyczne w trybie offline:

```ts
import { inspectReleaseArtifact } from '@omnitron-dev/omnitron/release-archive';

const inspected = await inspectReleaseArtifact(releaseId, 'api', {
  files: [
    { path: 'dist/native/service' },
    { path: 'dist/native/asset.json', includeContents: true },
  ],
});
if (inspected.manifestSha256 !== trustedManifestSha256) {
  throw new Error('Release differs from the trusted selection');
}
```

Uzyskaj wartość `trustedManifestSha256` z przejrzanego wyboru wydania,
niezależnie od sprawdzanego magazynu. Wynik obejmuje artefakt konsumenta, jego
pierwotnego producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót
SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za pomocą
`releasesRoot`.

Inspekcja wykorzystuje istniejące mechanizmy ładowania wydań, ograniczonego
rozpakowywania oraz pełnej weryfikacji domknięcia. Akceptuje cel inny niż
maszyna wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie
uruchamia właściciela ani nie zapisuje instalacji. Żądane pliki muszą być
fizycznymi, zwykłymi elementami archiwum. Wyliczanie skrótów odbywa się
strumieniowo; opcja `includeContents` włącza zwracanie treści do maksymalnie
4 MiB na plik oraz 16 MiB na żądanie. Oprócz punktu wejścia uruchamiania można
zażądać maksymalnie 64 plików. Prywatne kopie tymczasowe są usuwane zarówno po
powodzeniu, jak i po błędzie. Nadal obowiązują dotychczasowe limity zasobów
weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do
wdrożenia, przejścia bramek wydaniowych, poprawnego działania aplikacji ani
bezpieczeństwa migracji. Starsze archiwum bez zapisanego skompilowanego punktu
uruchomieniowego, domknięcia lub celu jest odrzucane. Współdzielony loader
weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony
siostrzany artefakt również powoduje odrzucenie inspekcji.

### Dopasuj docelowe środowisko wykonawcze {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer). Zbuduj
je pod kątem docelowego systemu operacyjnego, architektury, pliku binarnego Node oraz
biblioteki libc. Polecenie `omnitron release show <release>` oraz widok **Wydania →
Zbudowano przy użyciu** prezentują środowisko docelowe. Starsze manifesty wyświetlają
komunikat *Nie zapisano środowiska docelowego*. Dane wyjściowe JSON zawierają także
skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem kompletnego pakietu SDK oraz adaptera rozruchowego.
Instalacja lokalna i zdalna zachowują ten sam zapisany w archiwum graf zależności:
bajty pakietów, zależności równorzędne (peer), zależności opcjonalne oraz tożsamości
modułów pozostają dokładnie takie, jakie dopuściła kompilacja. Niezależnie
aktualizowany właściciel zapewnia nadzór nad procesami oraz dokładnie ten sam plik
wykonywalny Node; nie zastępuje on pakietów Titan ani Omnitron aplikacji. Commit
pakietu SDK aplikacji i commit właściciela stanowią odrębne tożsamości i mogą się
różnić.

Obie ścieżki wykorzystują to samo ograniczone rozpakowywanie archiwum oraz weryfikację
domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum, skompilowany punkt
wejścia uruchamiania, prywatny graf pakietów, kompletność ładunku, środowisko docelowe
oraz dozwolone opcje Node. Zweryfikowane dostarczanie odbywa się w trybie offline, bez
instalowania zależności i bez ponownego wiązania grafu. Niezgodność powoduje
odrzucenie operacji wraz z podaniem przyczyny; zamiast modyfikować zainstalowane
archiwum, przebuduj je pod kątem wymaganego środowiska docelowego lub napraw
zadeklarowane dane wejściowe.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej
uwierzytelnionej, natywnej sondy właściciela. Weryfikuje ona widniejącego w rejestrze
nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz prywatny
protokół rezydującego wykonania Netron 1. Sonda mierzy środowisko docelowe przy użyciu
faktycznego pliku wykonywalnego Node należącego do właściciela, niezależnie od
kontrolera i powłoki logowania SSH. Dopuszczenie porównuje platformę, architekturę,
wersję Node, natywne ABI, skrót SHA-256 pliku wykonywalnego oraz bibliotekę libc
względem środowiska producenta każdego artefaktu. Zgodny commit frameworka nie
zastępuje tego dowodu; różne commity frameworka są poprawne.

Backend odbierający dostarcza mechanizm rozpakowywania ze swojego poświadczonego
środowiska uruchomieniowego; właściciel dostarcza powiązanie wykonawcze. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem, rejestracją
i uruchomieniem. Nieznany protokół, sprzężony demon lub zmienione uprawnienie powodują
odrzucenie operacji. Kontrole te zachowują istniejące wymagania dotyczące ról i
izolacji odbiorców; nie stanowią transakcji obejmującej wiele węzłów. Starszy
właściciel może uruchamiać własny, zgodny pakiet SDK swojej aplikacji bez deklarowania
nowszych możliwości potwierdzenia uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi odpowiadać
wartości zapisanej w archiwum. Dodatkowe ścieżki modułów, moduły ładujące oraz
wstępne ładowania (preload) nie podlegają poświadczeniu. Weryfikacja rozruchu wydania
sprawdza drzewa Git w ograniczonych partiach, weryfikacja zamrożonej aplikacji oblicza
`treeSha256` w jednym przebiegu (a klasyczne uruchomienia pomijają zbędną weryfikację
przed introspekcją), natomiast po uruchomieniu właściciel weryfikuje punkt wejścia
aplikacji, środowisko uruchomieniowe i zainstalowane drzewo plików. Potwierdzenie
uruchomienia pozwala interfejsowi CLI oraz Console odróżnić historię dostarczania od
wydania faktycznie wykonywanego przez proces.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji oraz kondycję aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać zawężoną diagnostykę odbiorcy. Rozróżnia ona oczekujący wynik, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę działających aplikacji. Surowe dane wyjściowe CLI pozostają na węźle odbierającym.

Przygotowanie środowiska może oczekiwać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze testy gotowości kontenerów Docker. Przed instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz kompletny wynik przygotowania środowiska.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od kopii roboczej programisty.
Wybrane dla niego wydanie identyfikuje archiwum i manifest używane podczas kolejnych
uruchomień. Konfiguracja projektu ujętego w rejestrze nadal dostarcza katalogi robocze,
środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla którego nigdy nie
wybrano wydania, nadal uruchamia się ze swojego drzewa roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub współdzielonych plików w
dowolnym miejscu tego samego repozytorium; pliki te oraz dostarczane katalogi
konfiguracyjne biorą udział w sprawdzaniu. W kontroli uczestniczą jednocześnie użyte
dowiązanie symboliczne oraz jego docelowa ścieżka po rozwinięciu: zmiana samego
dowiązania nie może po cichu wybrać innej konfiguracji o identycznych bieżących
bajtach. Każde użyte dowiązanie musi być śledzone, łącznie z dowiązaniami w ścieżkach
katalogów; jego cel po rozwinięciu musi pozostawać wewnątrz tego samego repozytorium
i nie może stanowić ignorowanych źródłowych danych wejściowych. Te same zasady
obejmują dowiązania używane przez dostarczane pliki konfiguracyjne. Dowiązania
nieśledzone lub kierujące na zewnątrz repozytorium, ignorowane cele, kod importowany
z zewnątrz repozytorium oraz źródła wewnątrz podmodułu Git bez własnego
zweryfikowanego powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zawęża on po
cichu zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak
lokalne sekrety maszyny jawnie odczytywane przez konfigurację, pozostają wejściowymi
danymi uruchomieniowymi, których bajty nie są weryfikowane względem commita wydania.
Wyjątek ten nie czyni dopuszczalnym ignorowanego kodu importowanego ani ignorowanego
celu użytego dowiązania symbolicznego. Potwierdzenie źródła nie poświadcza każdego
zewnętrznego pliku ani usługi, które może odczytać zaufany kod konfiguracyjny.

1. Zbuduj wydanie projektu pod kątem lokalnego docelowego środowiska wykonawczego.
   Każda aplikacja wymaga spakowanego punktu wejścia oraz kompletnego grafu
   zależności produkcyjnych. Aplikacje rozruchowe muszą rozwiązywać własny zgodny
   adapter Titan i Omnitron. Domyślnym spakowanym plikiem rozruchowym jest
   `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom polecenie `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je wstępnie w prywatnym katalogu.
   Może ono przebiegać, gdy stos obsługuje ruch. Pomyślne przygotowanie może zwrócić
   wartości `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe,
   ale aktywne aplikacje nadal korzystają z poprzedniego kodu. W przypadku lokalnego
   stosu o niezależnym właścicielu wartość `declarations: "refresh-required"` oznacza,
   że kontroler potrzebuje deklaracji z tego konkretnego kandydata, zanim będzie mógł
   zweryfikować zachowanie zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Sprawdź wszelkie błędy przechwytywania dla
   poszczególnych aplikacji. Sprawdź ponownie dopuszczenie i uruchom `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`, aby
   przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal zgłasza ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe dla aplikacji. Aby utrzymać działanie baz danych oraz
   pozostałych kontenerów stosu, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   wykonaj ten sam tryb z opcją `--review <digest>`. Spowoduje to zatrzymanie
   aplikacji, wyłączenie automatycznego wznawiania oraz zachowanie własności
   infrastruktury i wybranego wydania. Przed przejściem dalej zweryfikuj każde
   potwierdzenie zatrzymania. Pomiń opcję `--keep-infrastructure` wyłącznie wtedy, gdy
   przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie lub
   drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu specyficzne dla źródła. Zwykłe kolejne
   uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam manifest. Ponowne
   załadowanie projektu zachowuje fizyczny punkt wejścia wydania.

Kontroler zapisuje wybrany identyfikator i skrót SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje aplikacje w stanie izolacji podczas zmiany ich definicji. Jeśli
właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu przed
wydaniem jawnego polecenia uruchomienia kończącego operację. Zmieniona lub brakująca
zawartość wydania blokuje uruchomienie.

Przed testowaniem odzyskiwania kontrolera po awarii sprawdź, czy pole
`execution.recovery.status` ma dla nowej generacji wartość `ready`. Zatrzymanie lub
uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu pozostawia rezydującego właściciela obsługującego aplikacje oraz
nadzorcę oczekującego na uzgodnienie stanu. Zobacz [Odzyskiwanie po awarii
backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmiany, potwierdź zatrzymanie dotkniętych aplikacji i uruchom to samo
polecenie startowe z identyfikatorem poprzedniego wydania. Jeśli pierwotnym źródłem
było drzewo robocze, użyj polecenia
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
późniejsze restarty. Migracje baz danych, operacje zapisu na zewnątrz oraz zdarzenia
napływające podczas przestoju wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego niezależnego właściciela wykonania w systemie
macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas budowania.
Alokacja należąca do innego kontrolera pobiera swoje wydanie z tego kontrolera.
Lokalna brama udostępniająca modyfikowalny katalog statyczny z drzewa roboczego nie
może korzystać z tego wyboru wydania. Aplikacja polegająca na skrypcie lub dowiązaniu
symbolicznym z zewnątrz archiwum musi spakować taką zależność, zanim będzie mogła
zostać przypięta.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Stosuj to samo przygotowanie wydania, przejrzane zatrzymanie oraz jawne uruchomienie,
gdy lokalny stos dodaje lub usuwa aplikacje. Nieprzypięty stos deweloperski korzysta z
tego samego kontraktu właściciela wraz z konfiguracją ujętą w rejestrze. Właściciel
musi ogłaszać możliwość `stoppedStackReconciliation@1`. Polecenie
`stack prepare-release` w CLI oraz widok dopuszczenia wydania w Console pokazują,
które zachowane rejestracje zostaną wycofane. Starszy właściciel zgłasza wymaganie
aktualizacji właściciela, zanim wybrane wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych. Przygotuj
   nową konfigurację i wydanie, w tym kompletne archiwa producenta dla wszystkich
   importowanych aplikacji. Sam skrót skryptu współdzielonego workera nie przypina
   importowanego przez niego pakietu SDK.
2. Przejrzyj i zakończ zatrzymanie **całego starego stosu**. Jego zachowana ewidencja
   obejmuje aplikacje już usunięte z docelowej konfiguracji. Użyj opcji
   `--keep-infrastructure`, gdy jego bazy danych i inne kontenery muszą pozostać
   uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane generacje,
   zwalnia nieaktualne obserwatory źródeł, aktualizuje zachowane definicje oraz
   wycofuje rejestracje nienależące do docelowego grafu. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi, artefakty i
   infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz kondycję każdej aplikacji. Po przerwaniu pracy
   kontrolera sprawdź faktyczny stan właściciela i jawnie ponów wybrane uruchomienie.
   Zimne odzyskiwanie odczytuje ten sam wybór z bazy SQLite. Rozruch oraz automatyczne
   wznawianie nigdy samodzielnie nie usuwają zachowanych aplikacji.

Aby wycofać zmiany, zatrzymaj bieżący stos, przywróć poprzednią konfigurację i jawnie
wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są tworzone z tamtych
oryginalnych zapieczętowanych artefaktów. Nieaktualny plan, niepotwierdzone
zakończenie procesu, nieukończona operacja lub nieudany trwały zapis blokują
przejście; sytuacja taka nie jest traktowana jako udane usunięcie.

W przypadku odwracalnych rozszerzeń o pojedynczą aplikację u odbiorcy ogłaszającego
`stoppedStackReconciliation` polecenia `omnitron stack check-release` oraz
`omnitron stack start` akceptują flagi
`--infrastructure preserve --add-application <name>` (dla jednej niezależnej aplikacji
bez zależności startowych i migracji) oraz `--return-expansion <digest>` (wraz z
`--deployment-review`) w celu czystego powrotu.

Oddzielny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Podział istniejącego
stosu mieszanego nadal wymaga jednego przejrzanego zatrzymania wszystkich aplikacji
należących do tego starego stosu. Rozwiązanie to nie zapewnia trwałej, publicznej
funkcji zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie czyni
przełączenia całego stosu bezpiecznym bez przeglądu usług współdzielonych, na które
ono wpływa.

### Tryb deweloperski i wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać albo swoje zapisane drzewo robocze, albo wybrane wydanie.
Lokalny host, kopia robocza projektu używana jako `cwd` oraz `watch: true` nie oznaczają,
że działający kod pochodzi z tej kopii roboczej. Sprawdź zaobserwowaną tożsamość wydania
i punkt wejścia każdej aplikacji. Spakowany statyczny serwer WWW nie uruchamia Vite ani
nie udostępnia HMR; edycja kopii roboczej nie może zaktualizować tego serwera.

Obecny trwały wybór dotyczy **całego stosu**.
Polecenie `stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zatrzymania tego stosu po uprzednim przeglądzie. `project reread`
zachowuje wybrane wydanie. Obecnie nie istnieje trwały przełącznik na poziomie
pojedynczej aplikacji między kodem z drzewa roboczego a kodem wydania. Nie podmieniaj
zainstalowanego ładunku ani nie redefiniuj prywatnie wpisu właściciela, aby zasymulować
taki przełącznik: omija to mechanizm wyboru i może zostać utracone podczas odtwarzania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego utrwalonego
wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, wraz z przejściem
właściciela ograniczonym do wybranych aplikacji. Musi ono zachowywać tożsamości
pozostałych procesów, przetrwać przerwanie pracy kontrolera i zachowywać poprzednie
źródło na potrzeby wycofania zmian. Dopóki ten kontrakt nie zostanie zaimplementowany
i zakwalifikowany, stosu zawierającego współdzielone usługi naukowe lub produkcyjne
nie wolno przełączać w tryb deweloperski jako poprawki frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania producenta.
Wydanie producenta musi już istnieć w magazynie wydań kontrolera. Pobierz jego
identyfikator oraz dokładną wartość `manifestSha256` za pomocą polecenia
`omnitron --json release show <release-id>`; Console wyświetla ten sam skrót
w sekcji **Wydania → Zbudowano z użyciem → Manifest SHA-256**. Zapisz obie wartości
w konfiguracji konsumenta:

```ts
{
  name: 'collector',
  releaseFrom: {
    release: producerReleaseId,
    manifestSha256: producerManifestSha256,
    app: 'feed',
  },
  env: { CAPTURE_MODE: 'continuous' },
}
```

Zbuduj konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza ono bramki
producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło pakietu oraz
docelowe środowisko wykonania. Starego archiwum bez tych zapisów nie można
zaimportować. Alias konsumenta zmienia nazwę aplikacji w jego stosie; nie przebudowuje
archiwum ani nie zastępuje SDK producenta. Konsument zawiera dokładnie te same bajty
manifestu producenta oraz jego archiwum, dzięki czemu pozostaje samowystarczalny,
jeśli samodzielne wydanie producenta zostanie później usunięte z magazynu.
Zagnieżdżone importy zachowują każde odniesienie do producenta oraz niezależne wyniki
jego bramek.

W sekcji **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć repozytorium
i commit producenta, commit SDK, docelowe środowisko wykonania oraz łańcuch manifestów.
Wyjście tekstowe i JSON w CLI pokazują to samo pochodzenie dla każdej aplikacji. Pola
źródłowe najwyższego poziomu konsumenta nadal opisują jego własną kompilację. Są to
zapisane dane wejściowe kompilacji; bieżące obserwacje z uruchomień pozostają w sekcji
**Stan wdrożenia**.

Zaimportowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej** instalacji
wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym opisem. Plik
wykonywalny Node, ABI i platforma producenta muszą odpowiadać lokalnemu właścicielowi
wykonania, a jego własny adapter oraz zależności muszą pozostać wewnątrz archiwum.
Domyślnym katalogiem roboczym jest zainstalowany pakiet. Jawnie podane `cwd` może
wskazywać zewnętrzne modyfikowalne dane, ale nie może ponownie wprowadzać kodu
uruchomieniowego ani zależności z deweloperskiej kopii roboczej. Wpis `releaseFrom`
nie może jednocześnie nadpisywać `bootstrap`, `script`, `releaseEntry`, `releaseRoot`
ani włączać obserwatora zmian.

Przygotowanie weryfikuje kod bez wykonywania bootstrapu producenta. Szczegóły wymagań
wstępnych i topologii pozostają nieznane, dopóki jej deklaracja nie stanie się dostępna
w ramach standardowego cyklu życia aplikacji; nierozwiązany import jest zgłaszany
jawnie. Podczas zastępowania wybranego wydania sprawdzenia migracji porównują faktyczny
pakiet producenta i jego istniejące pliki migracji. Brak wcześniejszego pochodzenia lub
zmodyfikowane zastosowane migracje blokują aktualizację.

Zdalne wdrożenie zaimportowanej aplikacji jest odrzucane przed wprowadzeniem zmian
w aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożeniowych utrwalonych przez
producenta oraz zgodnego zdalnego właściciela; lokalny import nie nadaje tych
możliwości. Starsze lokalne instancje właściciela mogą uruchamiać zweryfikowany
pakiet, nie raportując potwierdzenia uruchomienia. Wybrane wydanie i sprawdzone pliki
pozostają użytecznym materiałem dowodowym, ale żaden z tych elementów nie jest
przedstawiany jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak bramka potrzebuje plików
dostarczanych w artefakcie aplikacji. Na przykład bramka może udostępniać katalog
`dist/public` przypiętej aplikacji o nazwie `web`:

```ts
infrastructure: {
  services: {
    gateway: { ports: {}, env: {}, docker: { image: gatewayImage } },
  },
  artifactVolumes: {
    website: { service: 'gateway', app: 'web', directory: 'dist/public', target: '/srv/site' },
  },
}
```

Zadeklaruj `web` w `apps`. Ustaw `enabled: false`, gdy bramka udostępnia jej pliki,
a stos nie powinien uruchamiać żadnego procesu webowego. Narzędzie budujące wydania
dołącza wskazany artefakt, sprawdza deklarację montowania i zapisuje wszystkie
zadeklarowane programy migracji. Zbudowanie pierwszego wydania konsumenta nie wymaga
działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron weryfikuje
zainstalowany ładunek i montuje jego katalog tylko do odczytu w `target`. Diagnostyka
stosu w CLI i Console wskazuje aplikację, usługę oraz cel wciąż oczekujące na wybór.
Topologia może pokazywać zadeklarowaną usługę jeszcze przed zainstalowaniem jej
artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia `@omnitron-dev/omnitron/runtime`,
aby powiązać swoje trwałe dane wyjściowe z bajtami dopuszczonymi do jej uruchomienia.
Standardowy bootstrap Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie
zależności Titan przed inicjalizacją dostawców uruchamianych od razu. Nie dodaje to
zależności od Omnitron do samego Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie z SDK, plik wykonywalny Node i dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie mają zgodnego kontraktu pochodzenia. | Zgłaszaj nieznane pochodzenie albo odrzucaj operację, która go wymaga. |

Niepoprawnie sformatowane metadane, zmodyfikowany ładunek lub niezgodne środowisko
uruchomieniowe zgłaszają błąd `RuntimeOriginVerificationError`. Takie błędy nigdy nie
są zamieniane na niedostępny kontekst. Zweryfikowane procesy potomne bootstrapu muszą
ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca deweloperska na
drzewie roboczym zachowuje standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane artefakty
zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK pierwotnego
producenta. Konsument zapisuje wybrane wydanie i alias aplikacji oddzielnie.
Przygotowanie lokalne i generowanie zdalnych potwierdzeń używają tego samego mapowania
pochodzenia. Gdy zgodny właściciel zweryfikuje powiązanie konsumenta, CLI i Console
grupują jego aplikacje pod tym wybranym wydaniem i zachowują każdego pierwotnego
producenta w rozwiniętym materiale dowodowym. Różni producenci w obrębie jednego
wydania konsumenta nie są zatem myleni z kolidującymi wdrożeniami. Brakujące lub
niepoprawnie sformatowane dowody konsumenta nigdy nie stają się potwierdzonym wyborem;
starsze potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie.
Zdalne importy pozostają objęte opisanymi powyżej ograniczeniami wdrożeniowymi.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas
uruchamiania nie jest potwierdzeniem uruchomienia od właściciela procesu ani ciągłą
weryfikacją działającej pamięci. Starszy właściciel może uruchamiać aplikację, podczas
gdy jej tożsamość uruchomieniowa pozostaje niezgłoszona. SDK aplikacji nie może
dodawać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD kopii
roboczej źródeł ani wersja pakietu nie mogą tego zastąpić. Obiekty DTO w przeglądarce
mogą używać `ArtifactIdentity`, `assertArtifactIdentity` i `parseArtifactIdentity`
z modułu `@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików
ani procesów. Parsowanie sprawdza poprawność sześciu pól tożsamości; nie dopuszcza
artefaktu ani nie dowodzi, że wywołujący podał prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych z tym kontekstem przed
otwarciem zewnętrznego strumienia i zachowuj tożsamość tej sesji na kolejnych etapach
przetwarzania. Nie przypisuj ponownie wierszom historycznym ani komunikatom innego
producenta środowiska uruchomieniowego bieżącego agregatora. Pozostawiaj brak
historycznego materiału dowodowego jawny.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij nowy katalog
przejściowy zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem
własnego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Mechanizm zapisu archiwum
obsługuje także wewnętrzne dowiązania względne na potrzeby grafów zależności, sortuje
wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu plików. Tworzenie
na wyłączność chroni istniejące wydanie, gdy dwa procesy budujące zakończą pracę
jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Dodaj projekt do rejestru i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit
projektu określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru roboczego.
  Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza oryginalne
  archiwa względem skrótów SHA-512 z pliku lockfile, weryfikuje ich wspólny commit
  źródłowy oraz sprawdza pliki zainstalowanych pakietów. Sąsiednia kopia robocza
  Omnitron nie jest konieczna. Archiwa muszą zawierać pełny identyfikator
  `gitHead`; starsze pakiety bez tego potwierdzenia nie pozwalają ustalić commita
  frameworka. Poświadczenia rejestru należą do konfiguracji menedżera pakietów,
  a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać lokalne
  archiwa tar frameworka w Git. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Builder wydań niezależnie buduje ten commit z wybranego
  źródła, porównuje zawartość pakietów z archiwami, sprawdza ich skróty SHA-512
  w pliku lockfile i weryfikuje pliki zainstalowanych pakietów. Żaden dostawca
  hostingu ani nazwa gałęzi nie są wymagane. Manifest zapisany przez projekt
  korzystający z pakietów nie wystarcza samodzielnie do potwierdzenia pochodzenia
  pakietu.
- **Powiązana kopia robocza.** Podczas pracy nad samym frameworkiem skieruj
  dowiązania obszaru roboczego na jedną kopię roboczą Omnitron. Kontroler buduje
  powiązane pakiety z jej czystego klonu. Mieszanie powiązanych pakietów
  frameworka z pakietami z rejestru powoduje niepowodzenie budowania.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie dobiegło końca; nie oznacza to, że wydanie
przeszło wszystkie sprawdzenia. CLI i Console interpretują te same zapisane
wyniki bramek i artefaktów. Polecenie `release build` kończy się kodem **0** tylko
wtedy, gdy każde zapisane sprawdzenie zakończyło się sukcesem i żaden artefakt nie
zakończył się błędem, kodem **1** w przypadku błędu sprawdzenia lub artefaktu oraz
kodem **2**, gdy sprawdzeń brakuje lub są nieukończone (w tym przy użyciu
`--skip-gates`, po przekroczeniu limitu czasu lub po wymuszonym zakończeniu
sprawdzenia). Błąd ma pierwszeństwo przed nieukończonymi sprawdzeniami. Sygnały
systemowe oraz wcześniejsze wyjątki podczas budowania zachowują swoje standardowe
niezerowe kody wyjścia.

Console oznacza niepomyślne budowanie jako nieudane, wyświetla konkretną przyczynę
dotyczącą bramki lub artefaktu oraz zachowuje identyfikator wydania, manifest, logi
i poszczególne wyniki na potrzeby diagnostyki. Pomyślne sprawdzenia budowania nie
uprawniają jeszcze do wdrożenia: podczas wyboru wydania nadal przeprowadzana jest
weryfikacja dopuszczenia miejsca docelowego, źródła, środowiska uruchomieniowego,
roli oraz cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Do badania
historii kodu źródłowego Omnitron używa narzędzia Git, a nie API dostawcy hostingu.
GitHub, GitLab, prywatne serwery, serwery lustrzane oraz lokalne repozytoria
korzystają z tego samego kontraktu. Repozytorium oficjalnego pakietu jest wartością
domyślną dostarczaną przez jego metadane, a nie wymaganiem platformy.

Domyślne ustawienia projektu przechowuj obok istniejących bramek wydania w pliku
`package.json` obszaru roboczego:

```json
{
  "omnitron": {
    "framework": {
      "repository": "ssh://git@forge.example/platform/omni.git",
      "ref": "refs/heads/stable"
    },
    "release": {
      "gates": ["typecheck", "test"]
    }
  }
}
```

Pole `repository` wskazuje właściwe źródło SDK. Pole `ref` jest opcjonalne: pełna
referencja `refs/heads/...` wymaga, aby dany commit należał do tej gałęzi, a pełna
referencja `refs/tags/...` wymaga, aby odpowiadał on temu tagowi. Pominięcie tego
pola nie oznacza domyślnie gałęzi `main`. Konfiguracja jest odczytywana z wybranego
commita projektu. Wybór odbywa się w jednej kolejności: nadpisanie dla bieżącego
budowania, zatwierdzone pole `omnitron.framework`, a następnie metadane repozytorium
przypiętego pakietu frameworka. Starsze pakiety bez metadanych repozytorium korzystają
z repozytorium zadeklarowanego w pakiecie buildera. Praca na powiązanym źródle używa
powiązanej kopii roboczej, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast po cichu wybierać inne źródło.

Świadome nadpisanie dla konkretnego budowania zastępuje ten wybór:

W Console lub przez RPC wybór innego repozytorium SDK albo przekazanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji administratora
oraz trwałego wpisu audytowego z zamiarem operacji przed rozpoczęciem budowania.
Skrypty źródłowe i ustawienia środowiskowe dla Gita, menedżerów pakietów lub
interpreterów mogą wykonywać kod z uprawnieniami użytkownika systemu operacyjnego
kontrolera. Audyt zapisuje wyłącznie nazwy zmiennych środowiskowych — nigdy ich
wartości. Pusty obiekt zmiennych środowiskowych nie stanowi nadpisania.
Operatorzy nadal mogą budować projekty ujęte w rejestrze, korzystając z
zatwierdzonych ustawień źródeł i bieżącego środowiska kontrolera. Lokalne CLI
działa z dotychczasowymi uprawnieniami wywołującego je użytkownika systemu
operacyjnego; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą
czystej funkcji `parseFrameworkSource` z modułu
`@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource`
i odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie pobiera
kodu ani nie przyznaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło SDK**.
Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console wyświetlają w informacjach
o postępie budowania wybrane repozytorium, referencję oraz dokładny commit. Nadpisania
są zapisywane razem z żądaniem budowania, a wynikowy manifest zachowuje rozwiązane
repozytorium, dokładny commit oraz każdą wymaganą referencję. Console wyłącza
możliwość nadpisywania bez aktualnych uprawnień administratora albo gdy starszy
kontroler nie zgłasza jej obsługi; takie kontrolery zachowują wcześniejszy sposób
wyboru źródła.
Poświadczenia muszą pozostawać w agencie SSH lub pomocniku poświadczeń Gita; adresy
URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed zapisaniem żądania
w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP
narzędzia pnpm. Czysty, wybrany obszar roboczy dostarcza pliki `pnpm-workspace.yaml`
oraz `.npmrc`; konfiguracja użytkownika dostarcza poświadczenia, w tym przeznaczone
wyłącznie dla użytkownika polecenia `tokenHelper`. Rejestry dla zakresów (scope),
opcje TLS oraz proxy podlegają takiej samej kolejności pierwszeństwa jak instalacja
w trybie frozen. Weryfikacja pobierania nigdy nie wykonuje skryptów cyklu życia
pakietu ani hooków `.pnpmfile`. Oryginalne skompresowane bajty muszą zgadzać się
z zatwierdzonym skrótem SHA-512, zanim ich zawartość posłuży do ustalenia tożsamości
pakietu.

Uruchamiaj kontroler w standardowym środowisku bez przekierowań repozytorium ani
obiektów Gita, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł
odrzuca te nadpisania, ponieważ mogą zmieniać to, które repozytorium jest sprawdzane.
Wykonawca wydań dziedziczy zmienne z otaczającego środowiska. Wewnętrzne żądanie
do rejestru wymagające usunięcia klucza środowiskowego jest odrzucane przed
uruchomieniem workera; częściowe środowisko nie jest traktowane jako izolowane
środowisko procesu. Pomocniki poświadczeń Gita oraz konfiguracja SSH pozostają
dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git projektu ujętego w rejestrze dostarcza wybrany commit;
dostępność usługi hostującej projekt nie jest wymagana do sklonowania tych lokalnych
danych wejściowych. Jawnie wskaż lokalne repozytorium SDK, gdy jego commit jest
dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Builder nadal tworzy czyste klony, wykonuje instalację w trybie frozen oraz
zadeklarowane bramki, a także weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności lub dostępny rejestr; wybór lokalnego repozytorium Git nie sprawia, że
brakujące pakiety staną się dostępne. W przypadku budowania całkowicie w trybie
offline najpierw przygotuj te zależności oraz wszystkie dane testowe (fixtures)
wymagane przez bramki.

Publikacja źródła jest odrębną obserwacją dokonywaną w czasie budowania. Lokalne
repozytorium może być poprawnym wejściem budowania bez zdalnej publikacji. Awaria
sieci lub niedostępność informacji o przodkach commita daje stan **niezweryfikowany**,
co nie stanowi dowodu, że commit nie został opublikowany. Same zapisane w pamięci
podręcznej gałęzie śledzące (remote-tracking) nie potwierdzają publikacji. O tym, czy
do wdrożenia wymagane jest potwierdzenie zdalnej publikacji, decyduje polityka stosu
`release.requireOnRemote`. Gdy jest pominięta lub ustawiona na `false`, publikacja
nie jest warunkiem wstępnym; wydanie nadal musi spełniać każde inne wymaganie.
Jawne ustawienie `true` pozostaje egzekwowane, również dla zaimportowanych
producentów. Nadpisania źródeł nie pomijają bramek, weryfikacji sum kontrolnych ani
tej polityki. Stany te nigdy nie wskazują, gdzie działa aplikacja. Praca w trybie
offline wymaga ponadto, aby wybrane źródła, zależności i zadeklarowane bramki były
dostępne w danym środowisku.

W Console sekcja **Wydania → Zbudowano z** oraz polecenie CLI `omnitron release show`
wskazują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w CLI, aby
sprawdzić zapisane wersje npm oraz skróty integralności. Na zdalnym stosie wydanie
z rejestru wymaga zweryfikowanego właściciela wykonania (execution owner) oraz
zgodnego docelowego środowiska Node. SDK aplikacji pozostaje dokładnie tym spakowanym
grafem zależności, który wskazał producent; nie musi dzielić commita SDK z właścicielem
wykonania. Sama aktualizacja backendu może pozostawić starszego właściciela
odpowiedzialnego za obsługę aplikacji.

Proces dopuszczenia wydania pobiera natywne dowody weryfikacyjne za pośrednictwem
tych samych poświadczeń SSH zapisanych w rejestrze, tej samej weryfikacji hosta i tego
samego prywatnego punktu końcowego Netron co instalacja. Nie wnioskuje on o zgodności
na podstawie publicznej wersji demona ani nie wymaga, aby aplikacja korzystała z SDK
kontrolera. Bieżąca zdalna sonda zarządzanego właściciela obsługuje instalacje Linux
systemd; instalacja lokalna weryfikuje rezydującego właściciela oraz natywny plik
wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnień przyznanych
kontrolerowi unieważnia ten dowód. Niedostępny właściciel, niekompletne środowisko
docelowe lub sprzężony demon skutkują odmową przed jakąkolwiek migracją lub restartem
aplikacji. Usuń wskazany problem i powtórz sprawdzenie wydania; zmiana znacznika
budowania nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla powiązanych źródeł
flaga `--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza ona dokładny
commit przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza statyczny pakiet (bundle) dla środowiska bramy
(gateway) tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez
działające i zatrzymane bramy, w tym starsze bramy montujące katalog budowania
bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego
budowania: pierwotne montowanie pozostaje chronione przed czyszczeniem w ramach
retencji. Otwarte karty przeglądarki zachowują dostęp do swoich zasobów z hashem
zawartości w nazwie po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony źródłowe budowania po pomyślnym zakończeniu.
Flaga `--skip-gates` oznacza bramki jako nieuruchomione; nie tworzy ona
zweryfikowanego wydania odpowiedniego dla stosu, który wymaga przejścia tych bramek.

Aby uruchamiać istniejące sprawdzenia obszaru roboczego jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` obszaru roboczego. Przykładowo
ustaw `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy istnieją oba skrypty. Każdy z nich jest uruchamiany po kolei za pomocą `pnpm run`
z indywidualnym limitem czasu na bramkę (`1..1440` pełnych minut; niewymienione
bramki mają domyślnie limit `120` minut, a każdy obiekt `GateOutcome` zapisuje
pole `timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu powodują
błąd zarówno w podglądzie, jak i podczas budowania, a builder ponownie weryfikuje
przypiętą w Git politykę bramek oraz treść skryptów przed uruchomieniem każdej bramki.
Skrypt, który zakończył się błędem lub został przerwany, pozostawia każdą kolejną
bramkę oznaczoną jako `not-run`. Stosuj jedną definicję bramek na obszar roboczy.
Projekt, który definiuje jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz plik
`scripts/gates.mjs`, nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest opisuje,
co zostało zbudowane; ślad audytowy demona opisuje, które wydanie przyjął dany stos.

## Jak odróżnić to, co zbudowano, od tego, co działa {#understand-what-is-built-and-what-is-running}

Projekt obejmuje wiele stosów. Wydanie to zapisana kompilacja, którą można
wdrożyć na kilku stosach; jej zbudowanie ani pobranie nie uruchamia żadnej
aplikacji. Traktuj te obserwacje rozdzielnie:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki budowania i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie odnotowane wdrożenie | Najnowszy wpis audytu `stack.start` dla danego stosu |
| Atestacja | Co zmierzyły sondy, na jakim stosie i o jakiej porze |
| Migawka publikacji Git | Odnotowany wynik publikacji źródeł w czasie budowania; nowe kompilacje odpytują zadeklarowane źródło origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** zawiera
listę jego stosów, ich rozmieszczenie, liczbę uruchomionych/skonfigurowanych
aplikacji oraz ostatnie odnotowane wdrożenie. Ten sam widok pojawia się w
szczegółach wydania oraz stosu. Linki do stosów i wydań łączą te widoki. Lista
artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra
projektu. Nie jest to liczba aktywnych wdrożeń. Etykieta **Wysokie obciążenie
hosta** odnotowuje, że pięciominutowe średnie obciążenie hosta budowania
przekroczyło liczbę jego rdzeni CPU w momencie zakończenia kontroli; wyniki bramek
pozostają osobne.

Na przykład zapisy `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6`
opisują dwa skonfigurowane stosy, z których działa tylko zdalny. Historyczne
wydanie wyświetlane obok `test` nie dowodzi, że te procesy nadal korzystają z
tamtej kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele
procesów zgłaszają zweryfikowane poświadczenia uruchomienia: identyfikator
wydania, oryginalny skrót SHA-256 manifestu, skrót SHA-256 artefaktu,
identyfikator uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą
obserwacją procesu. Console wyświetla **Zweryfikowano wydanie uruchomieniowe**
tylko wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne
dowody uruchomienia. Brakujące instancje równorzędne, starsi właściciele
procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie oznaczone.
Poświadczenie identyfikuje artefakt dopuszczony podczas uruchomienia; nie bada
ono w sposób ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj o
tożsamości uruchomienia na podstawie ostatniego wpisu audytu, nazwy katalogu ani
znacznika pamięci podręcznej budowania. Nieosiągalny węzeł lub nieudane żądanie
inwentaryzacji pozostają oznaczone jako nieznane, a nie zatrzymane ani puste.
Poświadczenia uruchomienia ufają węzłowi, jego właścicielowi procesu i lokalnemu
systemowi plików; nie stanowią podpisanych atestacji zdalnych chroniących przed
przejętym hostem ani innym procesem z uprawnieniami tego samego użytkownika OS.

Właściciel zgłasza również bieżącą wartość `generation` aplikacji, niezależnie
od wartości `launchId` w jej poświadczeniu. Współdzielony czytnik wymaga ich
zgodności, gdy właściciel dostarcza generację. Dotyczy to workerów wątkowych,
pul procesów oraz aplikacji złożonych wyłącznie z workerów, które nie mają
pojedynczego głównego PID; `pid: null` nie oznacza, że taka aplikacja się
zatrzymała. Podmiana procesu potomnego unieważnia bieżące poświadczenie. W
przypadku zainstalowanych aplikacji automatyczna podmiana powtarza pierwotną
weryfikację pliku wykonywalnego i środowiska loadera przed utworzeniem nowego
procesu. Po ustabilizowaniu się składu właściciel ponownie sprawdza
zainstalowane wydanie i potwierdza wyłącznie dokładne, działające procesy
potomne nadzorcy oraz workery puli zaobserwowane w trakcie całego tego
sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący worker lub
równoczesne zatrzymanie pozostawiają przyczynę jawnie oznaczoną jako
**niezgłoszone**. Zwykła rotacja workerów może zatem odzyskać zweryfikowane
poświadczenie bez restartu całej aplikacji. Częściowo zakończona zmiana rozmiaru
może potwierdzić rzeczywistych członków; gotowość i żądana liczba workerów
pozostają osobnymi obserwacjami.

Nieaktualnej ani nieprawidłowo sformułowanej generacji nie da się uratować
dodatnim PID. Starsi właściciele bez generacji zachowują odczyt oparty na PID;
aplikacje bez głównego PID pozostają ze statusem **niezgłoszone**, dopóki
zaktualizowany właściciel nie będzie mógł zaobserwować ich uruchomienia. Sama
aktualizacja backendu nie potrafi wygenerować tych brakujących dowodów. W stosach
rozproszonych każda replika fizyczna ma własną generację i poświadczenie;
zagregowany wiersz nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje jednoznacznie rozstrzygają raport;
`2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo
niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Wynik JSON
rozdziela `inventory`, `history` oraz przypisane do każdego stosu
`runningRelease`. Starsze wyjścia JSON poleceń `list` i `show` zachowują pole
`deployedOn` dla zgodności i określają jego znaczenie za pomocą
`deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji
**Sprawdź zainstalowane pliki** w wierszu Stan wdrożenia stosu albo flagi
`--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna
dla przeglądających; nigdy nie uruchamia się podczas odpytywania statusu i nigdy
nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami
procesu, czasu uruchomienia i punktu wejścia pochodzącymi od właściciela, a
następnie wylicza skróty zachowanych archiwów i bieżącego pliku bootstrap.
Kontroler dopasowuje skrót SHA-256 archiwum **oraz liczbę bajtów** do każdego
pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji. Zmieniony
bootstrap lub inna zgłoszona kompilacja frameworka są oznaczane jako
**zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań:
wszystkie kandydujące wydania pozostają widoczne jako niejednoznaczne. Na
zamrożonych instalacjach obiekt `InstalledArtifactObservation` może także
zawierać do dwóch wpisów `retentionPins` (`{ releaseId, manifestSha256 }` z
prywatnego poświadczenia v2, czyszczonych przy `changed-during-inspection`)
wyłącznie jako pozytywne wskazówki dotyczące retencji — nigdy jako dowód
załadowanego kodu ani pozwolenie na usuwanie nieprzypiętych wydań. Pasujący
bootstrap stanowi jedynie częściowe sprawdzenie instalacji; pozostałe pliki i
załadowana pamięć nie zostały potwierdzone. Obserwacje dyskowe nigdy nie tworzą
poświadczeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów,
niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany w trakcie inspekcji
pozostają jawnie wykazane, zamiast dawać fałszywe dopasowanie. Wyjście JSON
dodaje osobną kolekcję `installed` bez modyfikowania `runningRelease`;
modyfikacje, niejednoznaczność lub niepełna inspekcja również kończą się kodem
wyjścia `2`.

Inspekcja podlega limitom: jedno skanowanie na węzeł, maksymalnie 32 uchwyty
aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych
wejściowych archiwów na węzeł. Podprocesy archiwów mają dziesięciosekundowe limity
czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund. Stos
sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i zgłasza
wszelkie węzły wykluczone z powodu budżetu czasowego. Większe instalacje lub
brakujące źródła wymagają osobnego badania integralności. Od przeglądającego
nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartości
archiwów.

Neutralna etykieta **Historia: test** oznacza odnotowane wdrożenie. Etykieta
**Git: odnotowano publikację** oznacza, że manifest zapisał pozytywny wynik
publikacji źródeł. Etykieta **Git: źródło nieopublikowane** oznacza zapisany
wynik negatywny, w tym źródło jawnie lokalne. Etykieta **Git:
niezweryfikowane** oznacza, że mechanizm budowania nie był w stanie potwierdzić
publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie uruchamianie na
localhost, stan przesyłania do magazynu artefaktów ani bieżącą dostępność
serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego źródła origin.
Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do
potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację
śledzenia zdalnego wykonaną przez swój mechanizm budowania; aktualizacja Console
nie wzmacnia ani nie przepisuje tych poświadczeń. Przebuduj wydanie, aby uzyskać
nową obserwację. Istniejąca polityka stosu `requireOnRemote` nadal ocenia
odnotowany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych
wydań ani możliwości wycofania.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy wpis. Sprzeczne wpisy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa
rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia
`@omnitron-dev/omnitron/release-reading` eksportuje funkcje `isGitOid`,
`readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy istniejące interfejsy API
stosów i audytu bez aprowizacji, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek; funkcje `preparationFromRun` oraz `deploymentConfirmed` odrzucają
przebiegi wydawcy lub wdrożenia, których kroki zgłaszają
`remoteOutcome === 'unconfirmed'`.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego programowania SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` oraz `link:` są rozwiązywane względem obszaru roboczego konsumenta w profilu deweloperskim, w tym także dla zależności przechodnich. Użyj `omnitron sdk registry` dla opublikowanych pakietów albo `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalna paczka przenosi pakiety obszaru roboczego oraz lokalne nadpisania
archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza nazwę pakietu
w każdym archiwum oraz zapisuje jego wersję i skrót SHA-256 w pliku `BUNDLE.json`.
Miejsce docelowe instaluje dokładnie te same bajty. Brakujące archiwum lub
archiwum znajdujące się poza macierzystym obszarem roboczym przerywa budowanie
z błędem, zamiast po cichu wybierać opublikowany pakiet. Kopia jest weryfikowana
ponownie przed ukończeniem paczki; zmiana archiwum w trakcie pakowania kończy
budowanie błędem. Zawartość archiwum, konfiguracja rozwiązywania zależności oraz
pliki blokady (lockfile) również uczestniczą w pamięci podręcznej budowania
aplikacji, włącznie z podmianami w ramach tej samej wersji.

Zależności bezpośrednie oraz zależności opcjonalne korzystają z tego samego
nadpisania co konsumenci przechodni. Nadpisania wersji z rejestru również są
zachowywane. Pliki binarne specyficzne dla platformy są instalowane w miejscu
docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na
system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik
blokady (lockfile), usuń lokalne nadpisanie archiwum i zweryfikuj czystą
instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowane przesłanie, tag
dystrybucji i archiwum tarball do pobrania mogą stać się widoczne w różnym
czasie. Pobieraj według nazwy pakietu i dokładnej wersji z czystej pamięci
podręcznej, aby przejść przez ten sam indeks co podczas instalacji. Jeśli ten
odczyt zwróci błąd `ETARGET` po tym, jak npm zaakceptował przesłanie, zachowaj
pierwotne poświadczenie i ponów odczyt w miarę aktualizacji indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z integralnością w rejestrze,
jak i z poświadczeniem przygotowania (Omnitron 0.4.49 przypina Xec `0.13.11`
oraz Kysera `0.10.8`). Gdy cała partia się zgadza, zaktualizuj manifesty oraz
plik blokady (lockfile) razem. Ogranicz wszelkie wyjątki dotyczące minimalnego
wieku wydania do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie
kompilacje z oddzielnych, czystych kopii repozytorium przy użyciu tego samego
pliku wykonywalnego Node, wersji pnpm oraz celu. Porównaj środowisko
uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie przetestuj
dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego.
Aktywne rejestracje wydań nadal wskazują na swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w obszarze roboczym projektu lub uruchom polecenie
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na
wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten
identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host
i nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego
stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy
kontroler może dostarczać raporty bez tożsamości obszaru roboczego. Console
ukrywa je za jawną kontrolką. Użyj sekcji **Audyt** dla odnotowanych uruchomień
oraz **Wydania** jako dowodu na to, który artefakt załadował dany proces.

## Walidacja połączonych kopii źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron.
Konstruktor wydań odtwarza ten względny układ za pomocą czystych klonów
przypiętych commitów. Narzędzia aplikacyjne mogą używać tej samej walidacji
przez dostępny wyłącznie w Node punkt wejścia
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planista odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza
obszaru roboczego oraz układy wykraczające poza odizolowany katalog budowania.
Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty
pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią
kopią roboczą. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie
modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

Podczas weryfikacji poprzedniego pliku blokady z nałożoną łatką w trakcie
pierwszego przejścia na rejestr zakresowy `@omnitron-dev/omnitron/source-layout`
eksportuje również funkcję `previousPrismLayout(lockfile, selector, digest)`
(wymaga dokładnego selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego
szesnastkowego skrótu SHA-256 zgodnego z `patchedDependencies` w pliku blokady
oraz z `patch_hash` każdej migawki Prism). Funkcje `readReleaseGraph` i
`readFrameworkLayout` nadal odrzucają wszystkie lokalne łatki `@omnitron-dev/*`
w wydaniach kandydujących.

```typescript
import { previousPrismLayout } from '@omnitron-dev/omnitron/source-layout';

export function verifyPatchedPredecessor(
  lockfileText: string,
  selector: string,
  patchSha256: string,
) {
  return previousPrismLayout(lockfileText, selector, patchSha256);
}
```

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na
wskazanym stosie. Samo powodzenie budowania nie dowodzi, że wdrożona aplikacja
działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Opcja `--on-node` umieszcza własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację
sond. Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza świeżość
atestacji względem historii wdrożeń. Odnotowana awaria sondy pozostaje awarią —
zapisanie wyniku nie zamienia jej w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego poświadczenia
w sejfie. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pobranie sprawdza otrzymane wydanie przed udostępnieniem go lokalnie.
Opcja `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair`
nadpisuje obiekty w przypadku wykrycia uszkodzenia magazynu — jest to jawna
operacja naprawcza.

### Prywatny magazyn S3 na węźle budującym {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budujące na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy węzły budujące mogą łączyć się z nim bezpośrednio. Dla usługi MinIO powiązanej z interfejsem loopback skonfiguruj węzeł budujący na hoście magazynu z jej lokalnym punktem końcowym. Na pozostałych węzłach budujących dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania i Console korzystają z tej samej konfiguracji.

```json
{
  "releaseStore": {
    "endpoint": "http://127.0.0.1:9000",
    "bucket": "platform-releases",
    "accessKey": { "secret": "release.reader.id" },
    "secretKey": { "secret": "release.reader.secret" },
    "ssh": {
      "host": "storage.example.net",
      "port": 22,
      "username": "release-forward",
      "hostFingerprint": "<verified SHA256 host fingerprint>",
      "privateKey": { "secret": "release.forward.private-key" }
    }
  }
}
```

Konto usługowe SSH wymaga wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu loopback i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów jego projektu, a czytelnikom nadaj tylko dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` albo otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta inspekcja odczytuje konfigurację. Potwierdź rzeczywiste dostarczanie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe loopback na różnych maszynach wskazują osobne usługi, chyba że skonfigurowano trasę. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego zasobnika.

Dla współdzielonego magazynu wydaj niezależne poświadczenia z prawem zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Nadaj kontom zapisującym uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Zachowaj tożsamość administracyjną na hoście magazynu. Zweryfikuj dostęp za pomocą syntetycznego wydania przed przypisaniem profilu roboczego. Czytelnik nie może mieć możliwości zapisu, węzeł budujący nie może zapisać danych w prefiksie innego projektu, a anonimowe żądanie GET znanego indeksu musi się nie powieść. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście i po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Uniksa i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i udostępnij temu kontu odczyt autoryzowanych kluczy publicznych. Potwierdź efektywną politykę `sshd -T -C` i przetestuj dozwolone oraz odrzucane miejsce docelowe. Przechowuj poświadczenia SSH i S3 w odpowiednich sejfach węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Archiwalny obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisanym trailerem w warunkach opisanych w biuletynie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów odtworzeniowych {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez opcji `--yes` operacja czyszczenia informuje, co zostałoby usunięte. Przez RPC
(`OmnitronRelease.prune`) oraz w Console w sekcji **Wydania → Czyszczenie**
usuwanie wymaga 64-znakowego szesnastkowego skrótu `review` zwróconego przez
podgląd (starsza opcja `apply: true` jest odrzucana) i obsługuje ograniczanie
zakresu do pojedynczego projektu. Czyszczenie w trybie usuwania chroni wydania
wskazane w najnowszych wpisach wdrożeń oraz aktywnych wyborach stosów
(`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` oraz dowody po stronie workerów
lub konsumentów). Jeśli ta historia jest niedostępna albo zapisane wydanie nie
ma tożsamości, zwykłe czyszczenie w trybie usuwania odmawia działania. Ta ochrona
nie atestuje bieżącej tożsamości procesu; przed usunięciem jawnie zachowaj
artefakty odtworzeniowe i zbadaj wdrożenia wykonane poza standardowym obiegiem.

Zachowanie artefaktu to tylko jedna część odtwarzania. Poprzednia wersja
aplikacji musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

### Wycofywanie archiwów po potwierdzeniu {#post-confirmation-archive-retirement}

W domyślnym, prywatnym dla demona magazynie wydań kontrolera (pomijanym zawsze,
gdy ustawiono `OMNITRON_RELEASES_DIR`, trwają lub czekają w kolejce budowania,
audyt jest niedostępny albo dowolny stos ma nieukończone operacje, niepełne
dowody rozmieszczenia lub niepotwierdzone wydania aplikacji) nowe potwierdzone
wdrożenie albo przekazanie automatycznie wycofuje przestarzałe archiwa aplikacji,
do których nie ma już odwołań:

- **Chronione zbiory:** zachowuje 5 najnowszych kompletnych kompilacji dla
  każdego fizycznego projektu (tożsamość `project` + `omni`), aktywne wybory
  stosów, potwierdzenia uruchomienia, aktywne cele wdrożeń oraz wydania do
  wycofania, wydania workerów/konsumentów, zaimportowane łańcuchy producentów,
  kopie robocze z `src/` oraz aktywne transfery `files:job:*`.
- **Zwalnianie wykorzystanego grantu:** zwalnia wykorzystany grant publikacji
  Files dopiero po przejściu nieprzerwanego, potwierdzonego łańcucha wdrożeń
  wstecz o co najmniej dwie potwierdzone podmiany (`depth >= 2`, zachowując
  możliwość wycofania) oraz po zweryfikowaniu pojedynczego ukończonego zadania
  transferu względem i-węzła fizycznego katalogu wydania.
- **Atomowe odłączenie i odzyskiwanie miejsca u odbiorców:** pod blokadą zapisu
  SQLite ponownie sprawdza własność, atomowo zmienia nazwę `<release>/artifacts`
  na `<release>/.retired-artifacts` i usuwa wyłącznie zweryfikowane archiwa
  `.tar.gz` (izolując uszkodzone lub niekompletne archiwa zamiast kasować
  niezweryfikowane bajty). Katalog wydania, ścieżki bramy `statics/`,
  `manifest.json` oraz logi przygotowania pozostają nienaruszone, zainstalowane
  drzewa workerów pozostają nienaruszone, wycofane wydania znikają z list wydań
  gotowych do wdrożenia (`loadRelease` odrzuca je z błędem `'The release archives have been retired'`),
  a wynik jest zapisywany w audycie jako `release.retention.archived` lub
  `release.retention.deferred`. Gdy potwierdzona promocja na kontrolerze wycofa
  przestarzałe archiwum lokalnie, kontroler powiadamia również bezczynne
  odbierające węzły podrzędne przez `OmnitronFileNode.confirmArchiveRetirement`
  (gdy zmienna `OMNITRON_RELEASES_DIR` nie jest ustawiona), aby bezpiecznie
  odłączyły i usunęły zweryfikowane przestarzałe archiwa wydań oraz drzewa
  instalacji, których zatrzymanie zostało potwierdzone, używając przejść
  deskryptorowych z `O_NOFOLLOW` (odnotowując w audycie
  `release.retention.recipient-archived` albo
  `release.retention.recipient-deferred`), ponownie sprawdzając do 4
  najstarszych odroczonych porządków po stronie odbiorców przy kolejnych
  potwierdzonych uruchomieniach.

## Integracja z narzędziami projektu {#project-tool-integration}

Specyficzne dla aplikacji sondy oraz narzędzia do obsługi kont należą do
repozytorium aplikacji. Omnitron zapewnia transport do węzłów, koordynację
wdrożeń oraz adresy kontenerów.

Środowisko kontenera używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z nazwy projektu wpisanej w rejestrze, zamienionej na wielkie litery z
zastąpieniem znaków interpunkcyjnych podkreśleniami. Wartości korzystają z
rzeczywistego prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje
więc `SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają własnego
prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów
integracyjnych bez włączania jej tożsamości do frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera i CLI: nie dołączaj go do pakietów
przeglądarkowych i pozwól demonowi przechowywać poświadczenia transportowe w
swoim sejfie. Standardowe CLI oraz potoki Console pozostają interfejsem do
uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Pipeline może zakończyć się powodzeniem już po przygotowaniu kompilacji. Aby
ustalić, czy aktywował również docelową aplikację, sprawdź osobno zapisany cel
oraz potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję i skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla dwóch pierwszych wyników wykrywania w ramach
zakresu. Odrzuca niepowiązane wiersze ze starszych kontrolerów, które ignorują
zakres. Zapisana trasa nie nadaje żadnych uprawnień. Aby poznać bieżący stan
procesu, przejdź do sekcji
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl artefakty kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Obserwuj rozmieszczenie na stosie, stan procesu i oddzielną historię wdrożeń |
| `omnitron release show <id>` | Sprawdź commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Wyślij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj zasady retencji |

Użyj `--help` przy poleceniu, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji używa osobnego katalogu identyfikowanego przez wersję
pakietu oraz skrót artefaktu. Ponowna instalacja wersji pakietu nie czyści
obecnie uruchomionego katalogu. Ponowne otwarcie już przygotowanej zdalnej
publikacji ponownie wykorzystuje jej zapisane ścieżki aplikacji (podstawowe
`directory`/`treeSha256`, pochodzące z nadzorowanego przekazania
`requestDirectory`/`requestTreeSha256` oraz `installationDigest`), a także
waliduje pełną mapę katalogów, kont i par **przed** rozpakowaniem lub
naruszeniem jakiejkolwiek aplikacji — odrzucając każdą zmienioną parę albo
niezgodność katalogu zamiast tworzyć dodatkowe katalogi kolizyjne z UUID.
Nieudany transfer, walidacja archiwum lub sprawdzenie celu pozostawiają
istniejące pliki aplikacji na miejscu. Zweryfikowane wydania nigdy nie instalują
pakietów po dostarczeniu. Jawna starsza ścieżka paczki deweloperskiej ma osobne
kontrole instalacji i silnika; nie stanowi mechanizmu awaryjnego dla
odrzuconego zweryfikowanego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK aplikacji i jej ładunek,
tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie z
fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela jest
odrzucane, nawet gdy bajty jego SDK się zgadzają. Przygotowanie nie ewaluuje
modułu aplikacji. Zainstalowany wpis musi przejść sprawdzenie swojego
potwierdzenia przed introspekcją startową lub uruchomieniem skryptu; brakujące
albo zmodyfikowane potwierdzenie nie może po cichu zamienić go w aplikację
deweloperską.

Dla każdego węzła wszystkie wybrane artefakty muszą się zainstalować i przejść migracje przed opublikowaniem nowych definicji rozruchowych. Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to wspólna transakcja obejmująca bazy danych aplikacji. Stosuj zmiany schematu zgodne wstecz oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji nieobjętych wybranym wdrożeniem, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta przy jednoczesnym zachowaniu jego hooków oraz zapisuje prywatne pliki rozruchowe przez atomową podmianę plików. Prywatna migawka rejestracji na węźle pozwala przywrócić poprzednią konfigurację po błędzie publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; wstępna kontrola aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane; sprawdź kondycję aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającego checkoutu {#published-source}

Załóżmy, że czysty checkout wpisany do rejestru musi pozostać na rewizji A,
podczas gdy jego opublikowana gałąź jest gotowa na rewizję B. Dla jednej
operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji
`builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagane potwierdzenie |
| --- | --- |
| `localCommit` | Pełne SHA rewizji A. Aktywna gałąź w checkoucie, jej lokalna referencja gałęzi oraz HEAD muszą się zgadzać. |
| `commit` | Pełne SHA rewizji B — innego commita będącego potomkiem A. Lokalna referencja śledząca zdalną gałąź oraz gałąź rozgłaszana przez repozytorium zdalne muszą wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania (fetch) i jeden identyczny adres URL wysyłania (push). |

Wydawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej,
pozostawiając checkout wpisany do rejestru oraz jego zależności bez zmian.
Zmiana którejkolwiek rewizji lub repozytorium zdalnego przed wysłaniem blokuje
aktualizację. Zachowaj tę samą politykę podczas przeglądu, przygotowania,
aktywacji i uzgadniania po utraconej odpowiedzi. Późniejsza zmiana gałęzi nie
pozwala stwierdzić, czy wysłana operacja została wykonana. Sprawdź jej
potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza flagę `--watch`. Pomiń pole `publishedSource`, aby śledzić
lokalną gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[potwierdzenia historycznych montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, kompilacje u wydawcy i paczki offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie selektywnych testów:** sprawdź przed uruchomieniem,
  które bramki testowe uruchomiłaby kompilacja dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego `--test-scope <digest>` wiąże kompilację z tym
  dokładnym wyborem; pamiętaj, że płytkie klony bez historii `--test-base` nie
  pozwalają udowodnić zbioru objętego zmianami). Projekty implementujące
  selektywne bramki udostępniają `scripts/gates.mjs --only=...`. Stosy
  importujące artefakty producenta mogą też wymuszać
  `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Kompilacje u wydawcy i paczki offline rejestru:** deleguj budowanie wydania
  na dołączony węzeł wydawcy poleceniem
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (z walidacją `--run-id` przed wyznaczeniem punktów odniesienia testów,
  opróżnieniem całego strumienia stdout przed walidacją potwierdzeń kompilacji
  u wydawcy oraz wstrzymaniem `releaseBuild`, ilekroć zdalny krok zakończy się
  wynikiem `remoteOutcome === 'unconfirmed'`; plan kompilacji możesz też
  obejrzeć poleceniem
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Dla kompilacji u wydawcy na Linux x64 bez dostępu na żywo do rejestru
  przekaż zweryfikowany mirror offline za pomocą
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline oraz natywnego `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych kompilacji webowych oraz
  `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja SDK w trybie vendored i przygotowanie wycofania:** zapisz lokalną
  kopię (vendor) czystej rewizji Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zaadoptuj ją za pomocą
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenta na nowe wydanie SDK z rejestru przygotuj
  jego migawkę do wycofania poleceniem
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  a następnie sprawdź wynikowy przygotowany token za pomocą
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (opcje `--prepare` i `--check` wzajemnie się wykluczają, a `--previous` wymaga
  `--registry-artifacts`).

### Niezmienne pule statycznych zasobów {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy trzymają otwarte karty
podczas wdrożeń frontendu, zachowuj wcześniejsze haszowane zasoby w niezmiennej
puli zasobów na hoście pod ścieżką
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest
SHA-256 całego katalogu. Publikacja odrzuca kolizje adresów URL o różnych
bajtach, zapisuje trwały oczekujący manifest na potrzeby odtwarzania po awarii
i dla brakujących zasobów zwraca rzeczywiste odpowiedzi `404` z nagłówkiem
`Cache-Control: no-store` (nigdy zastępczy plik HTML aplikacji SPA). Skrypty
wdrożeniowe po stronie serwera mogą używać `RemoteDeployer.carryPreviousBuildForward`
(w zakresie właściciela), `immutableAssetsRoot(owner)`, `publishLocalAssets`
oraz `verifyLocalAssets` (`LocalAssetProof`) z modułu
`@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy, gdy stara witryna nadal obsługuje ruch {#prepare-gateway}

Dla bezpośredniej bramy zażądaj przygotowania (stagingu) podczas **pierwszego**
dostarczenia plików (Files). Ze zbudowanego checkoutu kontrolera z przejrzaną
polityką aplikacji zatrzymaj się na etapie przygotowania, aby sprawdzić wynik
przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy pierwotna witryna nadal
działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe.
Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz
przejrzane drzewa źródłowe i docelowe. Powrót sprawdza także wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą
obsługiwać flagę `--stage-gateway-lua`. Dołącz ją razem z
`--stage-direct-gateway` przy pierwszym przygotowaniu. W zamontowanym drzewie
może się zmienić tylko jeden zwykły plik `lua/<name>.lua` z uprawnieniami
`0644`. Katalog musi pozostać zamontowany tylko do odczytu w tym samym
kontenerze bramy.

Podczas zachowanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i pozwala na jedno przeładowanie po walidacji. Musi zaobserwować
stabilne procesy robocze po podmianie pod tym samym procesem nadrzędnym
(master). Blokada serwisowa bramy (fencing) używa atomowej operacji Lua
compare-and-set w Redis na kluczach wdrożenia i powiadomienia, a aktualizacje
hosta oraz wdrożenia aplikacji sprawdzają `/` i `/api/main/health` (wymagając
odpowiedzi JSON `status: "online"` i odrzucając zastępczy plik HTML aplikacji
SPA) dla jednej generacji bramy i jednego tokenu sondy. Zlecanie wdrożenia
aplikacji korzysta z `OmnitronProject.dispatchReviewedRelease` (wiążąc
jednorazowe liczniki prób kontrolera, aby przerwane zlecenie mogło zostać
bezpiecznie wznowione raz, wymagając 3 świeżych poprawnych obserwacji w
odstępach co najmniej 5 sekund oraz weryfikując `builder.sdk` i uchwyty puli
procesów roboczych); nienadzorowane wdrożenia na systemie Linux można też
uruchamiać przez `pnpm exec xec update deploy <policy>`. Jeśli brakuje
odpowiedzi lub nastąpi dryf procesów roboczych, zachowaj obie kompilacje, zapis
zatrzymania oraz dziennik odbiorcy. Uzgodnij operację przed kolejnym
działaniem. Nie powtarzaj przeładowania.

Jeśli przesłanie dla bezpośredniej bramy zostanie odrzucone przed publikacją,
odbierające CLI kończy pracę kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik
odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji.
Kontroler oraz odbierające CLI mogą przejrzeć pojedynczą ponowną próbę
dotyczącą wyłącznie plików statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń flagi `--stage-direct-gateway` oraz `--stage-gateway-lua` podczas
przeglądu i ponownej próby; Xec odzyskuje pierwotne dane wejściowe stagingu
z dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie, oba
zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowód
odrzucenia (protokół 1 sprawdza pojedyncze nienaruszone odrzucone przesłanie
pasujące do rozmiaru i skrótu SHA-256 archiwum; protokół 2 weryfikuje
typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo
statyczne bez ponownej instalacji aplikacji, przełączania selektora ani
przeładowywania bramy.

Dla lokalnego stosu z drzewem roboczym i zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git oraz
aktywnie zamontowanych plików. Po zimnym starcie na wyłączonym lokalnym stosie
bez aktywnego monitora infrastruktury najpierw sprawdź zachowane kontenery
poleceniem
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (które
ustawia `coldGateway: true` i wymaga jawnego `--review <digest>`, aby zapisać
`retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy pozostawia aplikacje zatrzymane (`savedStart: null`,
`launch: "separate-review-required"`) i nie upoważnia do uruchomienia,
aktualizacji SDK, wykonania kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne publiczne
zasoby. Wybierz jeden identyfikator węzła albo `--local` i przekaż `--request`
z właścicielem oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie podaje
liczbę plików dodanych i użytych ponownie. Dzięki temu stare haszowane fragmenty
(chunki) mogą pozostać dostępne dla przeglądarek po przełączeniu.

Protokół wdrożenia korzysta z ukrytych poleceń odbiorcy uruchamianych jako
dołączone konto serwisowe z prywatnymi deskryptorami archiwów o uprawnieniach
`0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz sprawdzeniami
tożsamości deskryptora przed publikacją: `omnitron fleet verify-published`
weryfikuje oba zainstalowane drzewa aplikacji i potwierdzenie właściciela,
`omnitron fleet probe-static` sprawdza konto serwisowe oraz prywatny katalog
blokad, `omnitron fleet receive-static` strumieniowo odbiera i waliduje
archiwum ze stdin, `omnitron fleet review-static` sprawdza dowód odrzucenia
w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza albo
przełącza bezpośredni selektor, a `omnitron fleet gateway-operation` obsługuje
zatwierdzoną publikację. Uruchamiaj przejrzany przepływ wdrożeniowy zamiast
wywoływać te polecenia robocze ręcznie. Zobacz
[przewodnik po aktualizacjach hosta](https://github.com/omnitron-dev/omni/blob/v0.4.49/apps/omnitron/HOST-UPGRADES.md).

Dla addytywnych migracji PostgreSQL, które wymagają przygotowania zgodnego
wydania powrotnego dla tego samego SDK (`xec recovery-handlers`), weryfikacji
historycznych programów migracyjnych z rejestru (`reviewRegistryCliRelease`)
oraz koordynacji dołączonego właściciela danych PostgreSQL
(`xec migrate-release`), zobacz
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktywny wykaz obsługiwanych usług z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest przechwytywany i ponownie wykorzystywany podczas kontrolowanego restartu, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje zarządzane przez systemd zachowują przechwycone powiązanie jednostki ze środowiskiem uruchomieniowym. Po przywróceniu działania kontrole stanu właściwe dla poszczególnych aplikacji muszą zakończyć się pomyślnie.

Nowe węzły bez środowiska uruchomieniowego domyślnie korzystają z Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź zgodność silnika aplikacji i podczas aktualizacji hosta, na którym działa inne oprogramowanie, użyj konfiguracji środowiska uruchomieniowego lub nadzorcy (supervisor) o jawnie określonym zakresie.
