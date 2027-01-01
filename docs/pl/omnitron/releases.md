---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Budowanie z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikacja artefaktów, poświadczanie na stosie oraz zachowywanie ścieżki odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "be73707090a3aaf6"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Budowanie przebiega w czystych klonach i zapisuje swoje bramki
kontrolne, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przypisz modułowi budującemu osobnego czytelnika. Przed utworzeniem wydania zweryfikuj, czy przypięte wersje są dostępne.

Zatwierdź dokładne wersje platformy w katalogu pnpm oraz wynikowy plik blokady
rejestru. Mając lokalną kopię roboczą frameworka, polecenie `omnitron sdk init`
przygotowuje niewielki hook pnpm dla repozytorium konsumenta. Zatwierdź ten hook
oraz zaktualizowany plik blokady. Zatrzymaj aplikacje z drzewa roboczego przed
przełączeniem ich zainstalowanych zależności. W przestrzeni roboczej konsumenta
uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach przestrzeni roboczej. Prywatny profil w katalogu
`.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz blokadę pnpm dla zwykłych
instalacji, poleceń testowych i środowisk IDE. Pozostaw to polecenie uruchomione
podczas edycji platformy. Obserwuje ono zmiany w źródłach, czeka na pomyślne
zbudowanie, a następnie odświeża odpowiednie uruchomione aplikacje, których
polityka obserwacji jest włączona we wskazanym stosie lokalnym. Frontend Vite
może serwować zbudowane moduły wybranych pakietów przez swoją standardową
ścieżkę HMR. Pomiń `--stack`, aby samodzielnie zarządzać przeładowaniem
aplikacji. Użyj `--no-watch`, aby zainstalować profil osobno. Wznów pracę
poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany,
ale obserwator jest procesem pierwszoplanowym: zatrzymuje się po zakończeniu
tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest oddzielona od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładne poprzednie bajty SDK bez ponownego budowania ani kolejnego
rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim
z wystarczającą ilością miejsca na raportowaną liczbę zachowywanych bajtów.
Jawne jednorazowe przebudowanie lub zweryfikowane uruchomienie również zachowuje
kopię odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięci podręcznej
Turbo nadal może zastąpić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy
oraz czas trwania ukończonej fazy wraz z całkowitym czasem wykonania.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Raportowana liczba MiB obejmuje zależności oraz wygenerowane wyniki.

Odczyty plików, sprawdzanie danych wejściowych, haszowanie poświadczeń,
weryfikacja archiwów oraz niezależne kopiowanie działają z ograniczoną
współbieżnością (równoległe kopiowanie sąsiednich drzew przez współdzielone
pasma, przerywalne haszowanie w wątkach roboczych dla nietrywialnych drzew oraz
współdzielony budżet deskryptorów plików podczas weryfikacji zainstalowanych
archiwów frameworka). Wiersze postępu raportują ukończone zwykłe pliki,
dowiązania symboliczne oraz logiczne MiB co najwyżej raz na 2 sekundy podczas
fazy `retain` i raz podczas fazy `verify` (obejmując bajty logiczne wraz z
odrzuconymi kandydatami pamięci podręcznej i sklonowanymi plikami, a nie
fizyczne użycie dysku). Dowód zapisuje zawartość, uprawnienia i dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie,
wszyscy aktywni zapisujący kończą pracę przed usunięciem prywatnego katalogu
roboczego. Odzyskiwanie odrzuca obce modyfikacje lub przerwany zapis, którego
własności nie można ustalić. Zatrzymaj konsumentów źródeł przed odzyskiwaniem;
przekroczenie limitu czasu nie stanowi dowodu, że stary proces zapisujący przestał
działać.

W przypadku celowo zatrzymanego stosu w drzewie roboczym najpierw potwierdź, że
jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży przegląd
uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego skrót
obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i żąda jednego uruchomienia dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają poświadczenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje
zarządzające własnym HMR (`watch: false`) są raportowane osobno. Dodaj
`--no-watch`, aby wykonać pojedyncze zweryfikowane uruchomienie.

`omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--explain`, aby uzyskać diagnostykę offline
porównującą lokalne metadane rejestru, rewizję/drzewo kopii roboczej, plik
blokady/dane wejściowe, rozwiązane wersje SDK oraz `previous.identity`
(identyfikując starsze poświadczenia macOS jako `device-changed-without-uuid` —
nowe poświadczenia macOS wiążą UUID woluminu APFS + i-węzeł, dzięki czemu
ponowne montowania pozostają weryfikowalne, a `verifyPreparedRegistryInputs`
obsługuje migrację ze starszych poświadczeń opartych na numerze urządzenia) bez
kontaktowania się z właścicielem wykonania (`admission: "not-checked"`).
Dodaj `--stack dev`, aby sprawdzić istniejące poświadczenia względem bieżących
generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska
uruchomieniowego `local-sync` weryfikowanych przez punkt odniesienia tylko do
odczytu `registrySdk` zapisany podczas zweryfikowanego przygotowania lokalnego
środowiska uruchomieniowego (który rozwiązuje granicę dowiązanego
`registeredPath` do jego fizycznego `root` i nigdy nie mutuje poświadczeń
instalacji ani nie autoryzuje wyboru/odzyskiwania SDK).
Aby potwierdzić jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do
zadeklarowanych `staticCheckoutFiles`) na niezmienionym zaakceptowanym SDK
z rejestru bez naruszania innych stosów, uruchom
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Rewizje repozytorium konsumenta w `sdk reattest` i przejściach SDK akceptują
pełne identyfikatory obiektów Git zapisane małymi literami w formacie
**SHA-1 (40 znaków szesnastkowych)** lub **SHA-256 (64 znaki szesnastkowe)**
zgodnym z `--show-object-format=storage` — skrócone hasze oraz tagi są
odrzucane, obie kopie robocze w przejściu lub przeglądzie statycznym muszą
używać tego samego formatu obiektów konsumenta, natomiast rewizje
frameworka/środowiska uruchomieniowego (`--omni-commit`, `--reader-commit`,
`framework`) pozostają 40-znakowymi skrótami SHA-1.
Podczas inspekcji sąsiednich projektów lokalnych, które przypinają inną wersję
pnpm w trakcie `sdk registry --prepare/--check/--review`, ustaw
`OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku wykonywalnego pnpm.
Przy **pierwszym** przejściu rejestrowym o ograniczonym zakresie
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` z opcją
`--prepare` lub `--prepared --start-stopped` i bez wcześniejszego poświadczenia
uruchomienia SDK), planer może zachować jedną dokładnie zatwierdzoną łatkę
`@omnitron-dev/prism@<semver>` w `patches/<name>.patch` (zwykły obiekt blob Git
`<= 1 MiB`, wskazany w `pnpm-workspace.yaml` i przypięty przez SHA-256 w pliku
blokady) na potrzeby wycofania po ścisłej weryfikacji w pamięci dokładnych
zastąpień tekstowych LF w maksymalnie 16 plikach `dist/**/*.js` / `dist/**/*.d.ts`
(`<= 8 MiB` łącznie); zweryfikowana łatka pojawia się pod
`plan.before.rollbackPatch` (objęta skrótem przeglądu), podczas gdy kandydujące
wydanie musi przejść na inną wersję `@omnitron-dev/prism` oraz commit
frameworka **bez** żadnych łatek `@omnitron-dev/*`. Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie
odpowiadające dystrybucji w pliku blokady projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz SHA-512 zgadzają się z zamrożonym plikiem blokady rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Obiekty blob Git archiwów, hasze w pliku blokady, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na
`"registry"` albo `"vendored"`, aby wymagać tego źródła wejściowego przy
budowaniu wydań. W przypadku wydania z archiwów lokalnych podaj pełną rewizję
frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe do odtworzenia
budowania. Moduł budujący sprawdza archiwa przed instalacją projektu. Użyj
`omnitron sdk recover`, jeśli przełączanie dystrybucji zostało przerwane.

## Przebudowywanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii roboczej,
a następnie nakłada deklaracje z pliku ekosystemu z pierwszeństwem w razie
konfliktu nazw. Wybór artefaktów, programy migracji baz danych oraz zasoby
statyczne bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik stosów
zatrzymuje budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Moduł budujący klonuje
całe repozytorium w wybranym commicie i odczytuje tę konfigurację z jej
zarejestrowanej ścieżki. Począwszy od tego miejsca, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml` w górę aż do katalogu głównego repozytorium.
Katalog tego pliku blokady odpowiada za instalację zależności, budowanie
przestrzeni roboczej oraz bramki kontrolne. Zagnieżdżona konfiguracja może
współdzielić plik blokady monorepo. Manifest zapisuje jego ścieżkę względną
w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
startowej. Podczas pakowania moduł budujący rozwiązuje jej publiczny punkt
wejścia wewnątrz zainstalowanego grafu aplikacji. Zależność Titan dostarczana
wyłącznie przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tego
sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych plików
blokady oraz przypiętego menedżera pakietów. Znacznik czasu budowania w czystym
pakiecie frameworka odpowiada czasowi commita; rekord wydania rejestruje czas
faktycznego wykonania budowania. Eksport źródeł bez metadanych Git może podać
`SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych na potrzeby znacznika czasu
budowania. CI porównuje sumy SHA-256 dwóch niezależnie skompilowanych i
spakowanych archiwów oraz weryfikuje, czy zmiana zawartości pliku lub uprawnień
wykonywalności zmienia ten skrót.

Jednakowe sumy kontrolne archiwów identyfikują dostarczone bajty. Same w sobie
nie identyfikują działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla systemu macOS uruchomią się w systemie Linux. Podczas sprawdzania
stosu korzystaj z poświadczenia uruchomienia oraz docelowego środowiska
uruchomieniowego.

### Wybór pamięci masowej dla budowania {#choose-build-storage}

Natywny moduł budujący, katalog wydań, inspekcja artefaktów oraz czyszczenie
korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania
znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną w środowisku zarówno kontrolera, jak i CLI, aby umieścić
kopie robocze źródeł, zainstalowane zależności budowania, logi oraz artefakty
na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi mieć ścieżkę bezwzględną i już istnieć. Niedostępny dysk
powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej ścieżki
montowania ani nie przełącza się awaryjnie na dysk systemowy. Tymczasowe
wyniki budowania używają unikalnego prywatnego katalogu w systemowym katalogu
tymczasowym (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy proces
potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd i
anulowanie usuwają go. Nagłe przerwanie procesu budowania może pozostawić dane
robocze. Utrzymuj krótką ścieżkę głównego katalogu tymczasowego, gdy testy
tworzą gniazda Uniksa. `--keep-source` zachowuje kopie robocze źródeł, ale nie
pliki tymczasowe.

Wybór pamięci masowej należy do hosta. Nadpisania środowiskowe dla
poszczególnych budowań nie mogą zmienić tych ścieżek. Zmiana katalogu nie
migruje istniejącego katalogu wydań: zachowaj jego artefakty oraz rejestracje i
skoordynuj ewentualne przeniesienie z aktywnymi budowaniami i wdrożeniami.
Działający kontroler musi otrzymać to samo ustawienie poprzez swoją zwykłą,
zweryfikowaną aktywację.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdym pobraniu repozytorium, używając docelowej wersji Node oraz wersji pnpm
przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego
katalogu `node_modules` z innego pobrania wykorzystuje również stan przestrzeni roboczej i dowiązania tamtego pobrania;
same zgodne pliki blokady nie czynią go instalacją tego pobrania.
Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżo pobranym repozytorium uruchom zadeklarowane sprawdzenia projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już każdy wymagany
pakiet. Brakujący pakiet oznacza niespełniony warunek wstępny. Zachowaj w stanie nienaruszonym plik blokady,
weryfikację integralności archiwów oraz dozwolone skrypty budowania. Bezpośrednie uruchomienie
bazowego pliku binarnego testów może pomóc w zdiagnozowaniu błędu, ale nie stanowi dowodu, że standardowy
punkt wejścia menedżera pakietów zakończył się powodzeniem. Zależności natywne muszą być zgodne z wybraną
wersją Node, systemem operacyjnym i architekturą.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas danego uruchomienia. W przypadku wydania
zatwierdź docelowy kod źródłowy i użyj istniejącego narzędzia budującego. Tworzy ono świeże klony,
instaluje zależności z zamrożonego pliku blokady oraz rejestruje zadeklarowane bramki i artefakty.
W przypadku wbudowanych archiwów frameworka podaj ich pełną rewizję źródłową oraz lokalne
repozytorium, które ją zawiera; narzędzie budujące odtworzy i zweryfikuje ich bajty.
Odtworzenie wykonuje zadeklarowane dla frameworka polecenie `pnpm run build`, w tym wszystkie
pomocnicze kroki generowania i tworzenia deklaracji, z wyłączonym odczytem pamięci podręcznej Turbo. Nie
zastępuje ono procesu częściową listą zadań. Wynik musi być zgodny z sumą SHA-512 każdego zatwierdzonego
archiwum przed instalacją aplikacji lub uruchomieniem bramek.
Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga wypchnięcia zmian.

Bieżące kompilacje pakietów SDK rozwiązują kompilator z pliku blokady przestrzeni roboczej. W przypadku
historycznych wersji SDK umieść narzędzia budowania wymagane przez daną rewizję w zmiennej `PATH` odizolowanego
środowiska budującego. Jeśli jego skrypty budowania wywołują `npx`, uwzględnij interfejs CLI npm dołączony
do przypiętej dystrybucji Node.js. Uruchom zadeklarowaną kompilację pakietu w tym samym
obrazie, przy tej samej zmiennej `PATH` i polityce sieciowej, zanim zakwalifikujesz pełne
wydanie. Poświadczenie pełnej kompilacji identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera przechowuje wpisy kwalifikacyjne oraz dane wyjściowe
z dala od rejestru aktywnego kontrolera. Utwórz nowy katalog na potrzeby próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający plik `omnitron.config.ts`, który może być zagnieżdżony w
monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w pliku `package.json`
przestrzeni roboczej lub w istniejącym pliku `scripts/gates.mjs` (który musi być zwykłym obiektem blob
Git w przypiętym commicie) — nigdy w obu jednocześnie. Opcjonalne ustawienie
`omnitron.release.gateTimeoutMinutes` mapuje zadeklarowane nazwy `omnitron.release.gates`
na limity czasu w pełnych minutach (`1..1440`, domyślnie `120` minut, zapisywane w każdym
polu `GateOutcome.timeoutMs`). Narzędzie budujące weryfikuje nazwy bramek w `package.json`,
limity czasu, dane wejściowe Git dla `omnitronEsbuildRecovery` i treści skryptów — a także obecność i typ pliku `scripts/gates.mjs` — względem
przypiętego commita Git po instalacji i przed **każdym** skryptem bramki, dzięki czemu
hooki cyklu życia nie mogą zmodyfikować polityki bramek po pobraniu kodu. Gdy brak obu konfiguracji,
manifest zapisuje wartość `not-run`; sam artefakt nie jest dowodem zaliczenia testów.
Zmienna `OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty aplikacji
ani usługi zewnętrzne. Skonfiguruj je osobno na potrzeby sprawdzeń projektu.

### Zachowaj semantykę rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany z
zamrożonego pliku blokady. Ponowne wykorzystanie kompilacji oblicza skrót efektywnych reguł nadpisań pnpm, ich
kolejności oraz zawartości lokalnych archiwów nadpisujących. Pliki kwalifikowane wersją, aliasy,
selektory specyficzne dla elementu nadrzędnego oraz usunięcia zależności uczestniczą zatem w
tej samej tożsamości kompilacji bez konwersji na reguły innego menedżera pakietów.
Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczne pobranie repozytorium
pod inną ścieżką tymczasową — nie. Lokalne archiwa nadpisujące muszą pozostawać wewnątrz
wybranej przestrzeni roboczej i zachować swoje zweryfikowane bajty.

Pakiet źródłowy możliwy do zainstalowania przez npm stanowi inny typ produktu. Obsługiwane przez niego formy
nadpisań są węższe. W szczególności zapis `parent>child` w pnpm celuje w bezpośredniego
potomka, podczas gdy zagnieżdżone nadpisanie w npm obejmuje również dalszych potomków. Omnitron
odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej działanie.
Lokalne archiwa kwalifikowane wersją również wymagają sprawdzonej ścieżki wydania:

```bash
omnitron release build <project>
```

Spakuje to zweryfikowany zainstalowany graf dla wybranego celu. Nie
łagodzi to sprawdzeń kodu źródłowego, pliku blokady, archiwów ani dopuszczenia w środowisku uruchomieniowym. Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddziel tożsamość repozytorium od danych uwierzytelniających {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznym zapisem pochodzenia kompilacji w CLI, Console oraz eksportowanych
manifestach. Do uwierzytelniania używaj pomocnika poświadczeń Git lub agenta SSH. Kompilacje wydań
odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry
zapytania lub fragmenty przed sklonowaniem lub zapisaniem tych adresów. Standardowe
nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako **invalid manifest**,
z bezpiecznym powodem odmowy; nie jest prezentowany jako niedokończona kompilacja.
Katalog wstrzymuje jego surowe metadane, w tym osadzone manifesty producenta.
Dopuszczenie sprawdza te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć
zweryfikowany oryginalny manifest lub utwórz nowe wydanie ze zdalnym adresem pozbawionym
danych uwierzytelniających; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację kontrolera z poziomu CLI lub w widoku **Releases → Build** w Console. Oba sposoby wysyłają zgłoszenie do tej samej usługi Netron. Zwrócony identyfikator zadania jednoznacznie określa je między klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji i obsługę publikacji. Okno dialogowe kompilacji w Console odczytuje te same możliwości i respektuje starsze kontrolery z jednym wyłącznym procesem budującym. Różne projekty mogą budować się równocześnie. Zduplikowane zgłoszenie zostaje odrzucone z podaniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler uruchamia domyślnie do dwóch kompilacji jednocześnie lub jedną na maszynie budującej z pojedynczym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować współbieżność do zasobów CPU, pamięci, dysku i usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania z kolejki usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródłowy, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce i uruchomione są widoczne w widoku **Releases** projektu. Globalna przestrzeń robocza pokazuje aktywne zadania we wszystkich projektach. Operatorzy mogą anulować wybrane zadanie. Obserwatorzy mogą przeglądać jego postęp. Nadpisania zmiennych środowiskowych wymagają dostępu administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest odtwarza wynik. Nieukończone zadanie jest oznaczane jako przerwane i dostępne do wglądu. Aby ponowić próbę, utwórz nowe zgłoszenie.

#### Wdrożenie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej z docelowym środowiskiem uruchomieniowym, w tym pod względem pliku wykonywalnego Node, ABI i libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany po przesłaniu wszystkich bajtów. Obecne mechanizmy zapisujące adresują każdy ładunek za pomocą SHA-256 i zatwierdzają indeks w formacie 2 przy użyciu warunkowego żądania S3 PUT. Równolegli wydawcy z różnymi kompilacjami pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji scalają się z bieżącym indeksem. Mechanizmy odczytujące weryfikują każdy ładunek i manifest przed instalacją wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające z niego dane przed włączeniem zapisu w formacie 2. Obecne mechanizmy odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne nagłówki ETag.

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

Widok **Releases → Build a release** udostępnia opcję **Publish verified build to shared store**, gdy kontroler rozgłasza skonfigurowane miejsce docelowe. Oba klienty zlecają to samo zadanie. Publikacja rozpoczyna się po zaliczeniu wszystkich bramek i zbudowaniu żądanych artefaktów. Końcowe poświadczenie zawiera sumę SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca może nadal uruchomić kompilację pierwszoplanową i opublikować swój sprawdzony katalog za pomocą `release push` ze skonfigurowanej maszyny.

Widok **Releases → Deploy** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa wyłącznie w trybie odczytu. Operacja **Fetch and verify** przesyła brakujące wydanie do katalogu kontrolera i powtarza dopuszczenie celu. Przygotowanie obejmuje również wstępne rozmieszczenie zainstalowanych archiwów dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do celów analizy. Jawne wywołanie `stack start --release` może samodzielnie pobrać dane ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe umożliwia otwarcie stosu w trakcie dalszego wykonywania operacji. Zakończony transfer ani niedostępny strumień postępu nie przesądzają o zakończeniu uruchamiania. Po wdrożeniu sprawdź poświadczenia uruchomienia oraz gotowość aplikacji. Wycofanie zmian korzysta z poprzedniego zweryfikowanego wydania za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź kompatybilność bazy danych i zachowaj punkt przywracania specyficzny dla stosu, gdy migracja zmienia utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty wdrażają się niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza rywalizację o zasób. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł oraz stos, który go blokuje. Pozostałe przejęte węzły są zwalniane na czas oczekiwania. Pierwszą modyfikację po zakończeniu rywalizacji poprzedza nowe sprawdzenie dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Wszystkie docelowe węzły muszą być osiągalne, aby przejąć ich dzierżawy na potrzeby niezmiennego wdrożenia.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój macierzysty pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` wskazuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają ciągu `migrations`.

Każdy zadeklarowany wpis rejestruje ścieżkę źródłową, obiekt blob Git i sumę SHA-256,
a także ścieżkę skompilowaną i sumę SHA-256 z faktycznie spakowanego domknięcia.
Narzędzie budujące wykorzystuje tę samą własność baz danych i nadpisania stosu,
co wdrożenie. Z opcją `--for <stack>` zapisuje deklaracje tego konkretnego stosu.
Bez wybranego stosu łączy skonfigurowane stosy i odrzuca sprzeczne powiązania.
Weryfikuje pliki fizyczne oraz zatwierdzone bajty źródłowe bez wykonywania kodu
aplikacji ani kodu migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie danych,
ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr może ulec
zmianie podczas dodawania migracji; jego odcisk jest oddzielony od niezmiennej
mapy plików migracji. Współdzielony runner Kysera nadal odpowiada za porównywanie
treści zastosowanych migracji z historią bazy danych. Zaimportowane aplikacje
zachowują rekordy producenta. Brakujące rekordy w starszym artefakcie oznaczają
wartość **nieznane** (**unknown**), a pusta mapa plików migracji nie dowodzi braku
programów migracyjnych.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą przeprowadzić inspekcję skompilowanych modułów, natywnych binariów
lub zasobów statycznych w trybie offline:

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

Uzyskaj `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie od
badanego magazynu. Wynik zawiera artefakt konsumenta, jego oryginalnego producenta
i cel, zweryfikowane domknięcie oraz rozmiar i sumę SHA-256 każdego żądanego pliku.
Domyślny magazyn można nadpisać za pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie oraz
pełną weryfikację domknięcia. Akceptuje cel inny niż maszyna wykonująca inspekcję
i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani nie rejestruje
instalacji. Żądane pliki muszą być fizycznymi zwykłymi elementami archiwum.
Obliczanie skrótów odbywa się strumieniowo; opcja `includeContents` włącza odczyt
maksymalnie 4 MiB na plik oraz 16 MiB na żądanie. Poza punktem uruchomienia można
zażądać maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno po
powodzeniu, jak i w razie błędu. Dotychczasowe limity zasobów weryfikatora pełnego
drzewa nadal obowiązują.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do
wdrożenia, zaliczenia bramek wydania, zachowania aplikacji czy bezpieczeństwa
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchomienia,
domknięcia lub celu jest odrzucane. Współdzielony mechanizm ładowania weryfikuje
wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony artefakt
siostrzany również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Sprawdzone archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer
dependencies). Zbuduj je z docelowym systemem operacyjnym, architekturą, binarką
Node i biblioteką libc. Polecenie `omnitron release show <release>` oraz sekcja
**Releases → Built with** wyświetlają cel. Starsze manifesty wyświetlają *Target not
recorded*. Wyjście JSON zawiera również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem całego swojego SDK oraz adaptera rozruchowego
(bootstrap). Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf
zależności: bajty pakietów, zależności równorzędne, zależności opcjonalne oraz
tożsamości modułów pozostają dokładnie takie, jakie dopuściło budowanie. Niezależnie
aktualizowany właściciel dostarcza nadzór nad procesem oraz dokładny plik
wykonywalny Node; nie zastępuje pakietów Titan ani Omnitron aplikacji. Commit SDK
aplikacji oraz commit właściciela są odrębnymi tożsamościami i mogą się różnić.

Obie ścieżki wykorzystują to samo ograniczone rozpakowywanie archiwum oraz
weryfikację domknięcia. Przed uruchomieniem weryfikują skrót i rozmiar archiwum,
skompilowany punkt uruchomienia, prywatny graf pakietów, kompletny ładunek, cel
oraz dozwolone opcje Node. Zweryfikowane dostarczenie działa w trybie offline, bez
instalowania zależności ani ponownego wiązania grafu. Niezgodność odrzuca operację
wraz z podaniem przyczyny; przebuduj wydanie dla wymaganego celu lub napraw
zadeklarowane dane wejściowe zamiast modyfikować zainstalowane archiwum.

Zdalne dopuszczenie i zweryfikowane dostarczenie korzystają z tej samej
uwierzytelnionej natywnej sondy właściciela. Weryfikuje ona zarejestrowanego
nadzorcę (supervisor), żywy proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonania Netron w wersji 1. Sonda mierzy cel za
pomocą rzeczywistego pliku wykonywalnego Node właściciela, niezależnie od kontrolera
oraz powłoki logowania SSH. Dopuszczenie porównuje platformę, architekturę, wersję
Node, natywne ABI, sumę SHA-256 pliku wykonywalnego oraz libc z producentem każdego
artefaktu. Zgodny commit frameworka nie zastąpi tego dowodu; różne commity
frameworka są dopuszczalne.

Odbierający backend dostarcza ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel dostarcza powiązanie wykonania. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem,
rejestracją i uruchomieniem.
Nieznany protokół, sprzężony demon lub zmienione uprawnienie (grant) odrzucają
operację. Kontrole te zachowują dotychczasowe wymagania dotyczące ról i izolacji
odbiorcy; nie stanowią transakcji między węzłami. Starszy właściciel może
uruchomić własne kompatybilne SDK aplikacji bez deklarowania nowszych możliwości
potwierdzeń uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i preloady nie
mogą zostać poświadczone. Po uruchomieniu właściciel weryfikuje punkt wejścia
aplikacji, środowisko uruchomieniowe oraz zainstalowane drzewo plików. Potwierdzenie
uruchomienia pozwala CLI i Console odróżnić historię dostarczania od wydania,
które proces faktycznie wykonuje.

### Interpretacja zdalnego uruchomienia po utraconej odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie jest uruchomione? Sprawdź potwierdzenie uruchomienia odbiorcy, liczbę aplikacji działających online oraz kondycję aplikacji przed ponownym uruchomieniem.

Kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie po utracie odpowiedzi SSH. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utraconą łączność z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę aplikacji działających online. Surowe wyjście CLI pozostaje na węźle odbierającym.

Aprowizacja może oczekiwać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze sondy kondycji Docker. Przed instalacją aplikacji sprawdza te same tożsamości kontenerów oraz pełny wynik aprowizacji.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może utrzymywać kod swojej aplikacji oddzielnie od roboczej kopii
dewelopera. Jego wybrane wydanie identyfikuje archiwum i manifest używane przy
kolejnych uruchomieniach. Konfiguracja zarejestrowanego projektu nadal dostarcza
katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla
którego nigdy nie wybrano wydania, nadal uruchamia się z drzewa roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać do siostrzanych konfiguracji lub współdzielonych plików
w dowolnym miejscu tego samego repozytorium; te pliki oraz dostarczone katalogi
konfiguracyjne biorą udział w sprawdzaniu. Zarówno użyte dowiązanie symboliczne, jak
i jego rozwiązany obiekt docelowy biorą udział w kontroli: zmiana samego linku nie
może po cichu wybrać innej konfiguracji o identycznych bieżących bajtach. Każdy
użyty link musi być śledzony, w tym linki w ścieżkach katalogów; jego rozwiązany cel
musi pozostać w obrębie tego samego repozytorium i nie może być ignorowanym
źródłowym plikiem wejściowym. Te same zasady dotyczą linków używanych przez
dostarczone pliki konfiguracyjne. Nieśledzone linki, odwołania wychodzące poza
granice repozytorium, ignorowane cele, kod importowany z zewnątrz repozytorium oraz
kod źródłowy w submodule Git bez własnego zweryfikowanego powiązania powodują
odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zawęża po cichu
zestawu sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak
lokalne sekrety maszyny odczytywane jawnie przez konfigurację, pozostają danymi
uruchomieniowymi, których bajty nie są weryfikowane względem commita wydania. Ten
wyjątek nie sprawia, że ignorowany importowany kod lub ignorowany cel użytego
dowiązania symbolicznego staje się dopuszczalny. Potwierdzenie źródeł nie
poświadcza każdego zewnętrznego pliku ani usługi, które zaufany kod
konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   potrzebuje spakowanego punktu wejścia oraz pełnego produkcyjnego grafu
   zależności. Aplikacje rozruchowe muszą rozwiązać własny kompatybilny adapter
   Titan i Omnitron. Domyślnie spakowanym plikiem rozruchowym jest
   `dist/bootstrap.js`. Ustaw `releaseEntry` aplikacji, aby wybrać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w katalogu prywatnym. Może
   działać, gdy stos obsługuje ruch. Pomyślne przygotowanie może zwrócić
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe, ale
   aktywne aplikacje nadal korzystają z poprzedniego kodu.
   W przypadku lokalnego stosu o niezależnym właścicielu wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   z tego konkretnego kandydata, zanim będzie mógł przejrzeć zachowanie zasobów.
   Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Sprawdź ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal raportuje ten stan.
3. Zapisz bieżący wybór z `omnitron --json stack status <project> <stack>` oraz
   uzgodnij okno serwisowe aplikacji. Aby utrzymać działanie baz danych i innych
   kontenerów stosu, przejrzyj
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a
   następnie wykonaj ten sam tryb z opcją `--review <digest>`. Zatrzymuje to
   aplikacje, wyłącza automatyczne wznawianie oraz zachowuje własność
   infrastruktury i wybrane wydanie. Przed przejściem dalej potwierdź każde
   pokwitowanie zatrzymania. Pomiń `--keep-infrastructure` tylko wtedy, gdy
   przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie
   lub drzewo robocze na potrzeby przywracania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz kontrole kondycji specyficzne dla źródła.
   Zwykłe kolejne uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam
   manifest. Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler przechowuje wybrane ID oraz sumę SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje izolację (fencing) aplikacji podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu
przed wydaniem jawnego polecenia start w celu dokończenia operacji. Zmieniona lub
brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania kontrolera po awarii sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wydaniem kolejnego certyfikatu sprawia, że rezydentny właściciel nadal obsługuje
swoje aplikacje, a nadzorca czeka na uzgodnienie stanu. Zobacz [Odzyskiwanie po
awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wykonać wycofanie (rollback), potwierdź, że objęte aplikacje zostały
zatrzymane i uruchom to samo polecenie start z poprzednim ID wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
późniejsze restarty. Migracje baz danych, zewnętrzne zapisy oraz zdarzenia,
które nadeszły podczas przestoju, wymagają własnego planu kompatybilności i
odzyskiwania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga podłączonego niezależnego właściciela wykonania na
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego w
czasie budowania. Alokacja należąca do innego kontrolera pobiera swoje wydanie od
tego kontrolera. Lokalna brama obsługująca zmienny katalog statyczny z drzewa
roboczego nie może korzystać z tego wyboru wydania. Aplikacja polegająca na
skrypcie lub dowiązaniu symbolicznym poza archiwum musi spakować tę zależność,
zanim będzie mogła zostać przypięta.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Stosuj to samo przygotowanie wydania, zweryfikowane zatrzymanie i jawne uruchomienie, gdy lokalny stos dodaje lub usuwa aplikacje. Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela (owner) wraz ze swoją zarejestrowaną konfiguracją. Właściciel musi ogłaszać obsługę `stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz widok dopuszczenia wydania w Console pokazują, które zachowane rejestracje zostaną wycofane. Starszy właściciel zgłasza wymaganą aktualizację właściciela przed zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych. Przygotuj nową konfigurację i wydanie, w tym kompletne archiwa producenta dla wszystkich importowanych aplikacji. Sam skrót skryptu współdzielonego workera nie przypina importowanego przez niego SDK.
2. Zweryfikuj i przeprowadź zatrzymanie **całego starego stosu**. Jego zachowany stan obejmuje również aplikacje usunięte już z docelowej konfiguracji. Użyj flagi `--keep-infrastructure`, jeśli bazy danych i inne kontenery muszą pozostać uruchomione.
3. Uruchom jawnie nowe wydanie. Właściciel weryfikuje dokładne zatrzymane generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza standardowe uruchomienie zgodnie z kolejnością zależności. Logi, artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz stan zdrowia każdej aplikacji. Po przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela i jawnie ponów wybrane uruchomienie. Zimne odzyskiwanie odczytuje ten sam wybór z bazy SQLite. Rozruch oraz automatyczne wznawianie nigdy nie usuwają samodzielnie zachowanych aplikacji.

Aby przeprowadzić wycofanie zmian (rollback), zatrzymaj bieżący stos, przywróć poprzednią konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są odtwarzane z tych oryginalnych, zapieczętowanych artefaktów. Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja lub nieudany trwały zapis blokują przejście; taka sytuacja nie jest traktowana jako pomyślne usunięcie.

W przypadku odwracalnych rozszerzeń o pojedynczą aplikację po stronie odbiorcy ogłaszającego `stoppedStackReconciliation`, polecenia `omnitron stack check-release` oraz `omnitron stack start` akceptują opcje `--infrastructure preserve --add-application <name>` (dla jednej niezależnej aplikacji bez zależności startowych ani migracji) oraz `--return-expansion <digest>` (wraz z `--deployment-review`), aby czysto powrócić do poprzedniego stanu.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług współdzielonych zachowuje swój zapieczętowany graf producenta. Podział istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego, publicznego zatrzymywania ani wyboru źródła na poziomie pojedynczej aplikacji i nie sprawia, że przełączenie całego stosu staje się bezpieczne bez przeglądu usług współdzielonych, na które wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać albo swoje zarejestrowane drzewo robocze, albo wybrane wydanie. Lokalny host, kopia robocza projektu używana jako `cwd` oraz `watch: true` nie oznaczają, że uruchomiony kod pochodzi z tej kopii roboczej. Sprawdź zaobserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji. Spakietowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR; edycja plików w kopii roboczej nie zaktualizuje takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie `stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. `project reread` zachowuje wybrane wydanie. Obecnie nie istnieje trwały przełącznik między kodem z drzewa roboczego a kodem z wydania na poziomie pojedynczej aplikacji. Nie podmieniaj zainstalowanego ładunku ani nie redefiniuj prywatnie wpisu właściciela, aby go symulować: omija to mechanizm wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego utrwalonego wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, wraz z przejściem po stronie właściciela ograniczonym do wybranych aplikacji. Musi ono zachowywać tożsamości pozostałych procesów, przetrwać przerwanie pracy kontrolera oraz zachowywać poprzednie źródło na potrzeby wycofania zmian. Dopóki taki kontrakt nie zostanie zaimplementowany i zakwalifikowany, stos zawierający współdzielone usługi naukowe lub produkcyjne nie może być przełączany w tryb deweloperski jako doraźne rozwiązanie problemu frontendowego.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera. Uzyskaj jego identyfikator oraz dokładny skrót `manifestSha256` za pomocą `omnitron --json release show <release-id>`; Console wyświetla ten sam skrót w sekcji **Releases → Built with → Manifest SHA-256**. Zapisz obie wartości w konfiguracji konsumenta:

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

Zbuduj konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło pakietu oraz docelowe środowisko wykonania. Starego archiwum pozbawionego tych rekordów nie można zaimportować. Alias po stronie konsumenta zmienia nazwę aplikacji w jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przenosi dokładne bajty manifestu producenta wraz z jego archiwum, dzięki czemu pozostaje samowystarczalny nawet wtedy, gdy samodzielne wydanie producenta zostanie później usunięte z magazynu. Zagnieżdżone importy zachowują każde odniesienie do producenta i wyniki jego niezależnych bramek.

W sekcji **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch manifestów. Wyjście tekstowe CLI i format JSON pokazują to samo pochodzenie dla każdej aplikacji. Pola źródłowe najwyższego poziomu po stronie konsumenta nadal opisują jego własną kompilację. Stanowią one zarejestrowane dane wejściowe kompilacji; bieżące obserwacje uruchomień pozostają w sekcji **Deployment state**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej** instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą pasować do lokalnego właściciela wykonania, a jego własny adapter i zależności muszą pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym jest zainstalowany pakiet. Jawnie podane `cwd` może wskazywać zewnętrzne dane zmienne, ale nie może ponownie wprowadzać kodu uruchomieniowego ani zależności z deweloperskiej kopii roboczej. Wpis `releaseFrom` nie może jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać obserwatora plików.

Przygotowanie weryfikuje kod bez uruchamiania procedury startowej (bootstrap) producenta. Szczegóły wymagań wstępnych oraz topologii pozostają nieznane do momentu udostępnienia jej deklaracji w ramach standardowego cyklu życia aplikacji; nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego wydania kontrole migracji porównują faktyczny pakiet producenta oraz jego istniejące pliki migracji. Brak wcześniejszego pochodzenia lub zmiana zastosowanych migracji blokują aktualizację.

Zdalne wdrożenie importowanej aplikacji jest odrzucane przed wprowadzeniem zmian w aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożeniowych przechwyconych po stronie producenta oraz kompatybilnego zdalnego właściciela; lokalny import nie nadaje takich uprawnień. Starsi lokalni właściciele mogą uruchomić zweryfikowany pakiet, nie zwracając potwierdzenia uruchomienia. Wybrane wydanie oraz zweryfikowane pliki pozostają użytecznym dowodem, ale żadne z nich nie jest prezentowane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama (gateway) potrzebuje plików dostarczanych w artefakcie aplikacji. Przykładowo brama może serwować katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama serwuje jej pliki, a stos nie powinien uruchamiać procesu web. Narzędzie budujące wydanie dołącza wskazany artefakt, sprawdza deklarację montowania i zapisuje wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron weryfikuje zainstalowany ładunek i montuje jego katalog w trybie tylko do odczytu pod ścieżką `target`. Diagnostyka stosu w CLI i Console wskazuje nazwę aplikacji, usługi oraz celu montowania wciąż oczekującego na wybór. Topologia może wyświetlać zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakietowana aplikacja może użyć publicznego punktu wejścia `@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z bajtami dopuszczonymi przy jej uruchomieniu. Standardowy bootstrap Omnitron dostarcza `RUNTIME_CONTEXT` przez wstrzykiwanie zależności Titan jeszcze przed inicjalizacją chętnych dostawców (eager providers). Nie dodaje to zależności od Omnitron do samego Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisz tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma kompatybilnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie albo odrzuć operację, która go wymaga. |

Zniekształcone metadane, zmieniony ładunek lub niezgodne środowisko uruchomieniowe zgłaszają wyjątek `RuntimeOriginVerificationError`. Takie błędy nigdy nie stają się niedostępnym kontekstem. Zweryfikowane procesy potomne bootstrapu muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca na drzewie roboczym zachowuje swoją zwykłą ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Importowane artefakty zachowują oryginalne wydanie producenta, manifest, archiwum, commit projektu oraz commit SDK. Konsument osobno rejestruje wybrane wydanie i alias aplikacji. Lokalne przygotowanie oraz zdalne generowanie potwierdzeń używają tego samego mapowania pochodzenia. Gdy kompatybilny właściciel weryfikuje powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym wydaniem i zachowują każdego oryginalnego producenta w rozwiniętym materiale dowodowym. Różni producenci w ramach jednego wydania konsumenta nie są więc mylnie traktowani jako sprzeczne wdrożenia. Brakujące lub zniekształcone dowody konsumenta nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają opisanym powyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas uruchamiania nie stanowi potwierdzenia uruchomienia przez właściciela procesu ani ciągłej weryfikacji pamięci działającego procesu. Starszy właściciel może uruchomić aplikację, pozostawiając jej tożsamość uruchomienia niezgłoszoną. SDK aplikacji nie może dodać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj `verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy. Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD kopii roboczej ani wersja pakietu nie mogą tego zastąpić. Obiekty DTO w przeglądarce mogą używać `ArtifactIdentity`, `assertArtifactIdentity` oraz `parseArtifactIdentity` z `@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików ani procesów. Parsowanie waliduje sześć pól tożsamości; nie dopuszcza ono artefaktu ani nie dowodzi, że wywołujący dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania (ingestion session) z tym kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tę tożsamość sesji podczas dalszego przetwarzania. Nie oznaczaj historycznych wierszy ani komunikatów innego producenta bieżącym środowiskiem uruchomieniowym agregatora. Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

### Pakietowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezgłowego (headless) punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij świeży katalog przejściowy zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem własnego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

`releaseFileHashes` odrzuca linki symboliczne. Zapisujący archiwum obsługuje również wewnętrzne łącza względne dla grafów zależności, sortuje wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki czasu systemu plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy budujące zakończą pracę jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze przestrzeni roboczej. Kontroler rozwiązuje konfigurację rejestru projektu, porównuje oryginalne archiwa ze skrótami SHA-512 z pliku blokady, weryfikuje ich wspólny commit źródłowy oraz sprawdza pliki zainstalowanych pakietów. Sąsiednia kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełny `gitHead`; starsze pakiety bez tego dowodu nie pozwalają ustalić commita frameworka. Dane uwierzytelniające do rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Archiwa frameworka w repozytorium Git.** Przestrzeń robocza może przypinać lokalne archiwa tarball frameworka bezpośrednio w Gicie. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`. Narzędzie budujące wydanie niezależnie buduje ten commit z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich skróty SHA-512 w pliku blokady i weryfikuje pliki zainstalowanych pakietów. Nie jest wymagany konkretny dostawca hostingu ani nazwa gałęzi. Sam manifest zapisany przez projekt korzystający z pakietu nie wystarczy do potwierdzenia jego pochodzenia.
- **Dowiązana kopia robocza.** Na potrzeby prac nad samym frameworkiem skieruj dowiązania przestrzeni roboczej na pojedynczą kopię roboczą Omnitron. Kontroler buduje dowiązane pakiety z jej czystego klonu. Mieszanie pakietów frameworka pochodzących z dowiązania i z rejestru powoduje błąd budowania.

### Odczyt wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza jedynie zakończenie pakowania; nie świadczy o tym, że wydanie przeszło wszystkie kontrole. CLI i Console interpretują te same zapisane wyniki bramek oraz artefaktów. Polecenie `release build` kończy się kodem **0** wyłącznie wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie zawiódł, kodem **1** w razie niepowodzenia kontroli lub artefaktu oraz kodem **2**, gdy kontrole nie występują lub nie zostały ukończone (w tym przy użyciu `--skip-gates`, przekroczeniu limitu czasu lub przerwaniu kontroli). Niepowodzenie ma pierwszeństwo przed kontrolami nieukończonymi. Sygnały oraz wcześniejsze wyjątki na etapie budowania zachowują swoje standardowe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone błędem, wyświetla konkretną przyczynę dotyczącą bramki lub artefaktu i zachowuje identyfikator wydania, manifest, logi oraz poszczególne wyniki na potrzeby diagnostyki. Pomyślne przejście kontroli budowania nie autoryzuje jeszcze wdrożenia: podczas wyboru wydania nadal wykonywana jest weryfikacja dopuszczenia dla miejsca docelowego, źródła, środowiska uruchomieniowego, roli oraz cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Omnitron korzysta z Gita, a nie z API dostawcy hostingu, aby analizować historię źródeł. GitHub, GitLab, prywatne serwery, mirrory i lokalne repozytoria podlegają temu samemu kontraktowi. Repozytorium oficjalnego pakietu jest wartością domyślną dostarczaną przez jego metadane, a nie wymaganiem platformy.

Domyślne ustawienia projektu przechowuj obok istniejących bramek wydania w pliku `package.json` przestrzeni roboczej:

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

Pole `repository` wskazuje właściwe źródło SDK. Pole `ref` jest opcjonalne: pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do danej gałęzi; pełna referencja `refs/tags/...` wymaga, aby odpowiadał on temu tagowi. Pominięcie tego pola nie oznacza domyślnie `main`. Konfiguracja jest odczytywana z wybranego commita projektu. Wybór przebiega w stałej kolejności: nadpisanie na czas budowania, zatwierdzona w repozytorium sekcja `omnitron.framework`, a następnie metadane repozytorium zablokowanego pakietu frameworka. Starsze pakiety bez metadanych repozytorium używają repozytorium zadeklarowanego w pakiecie narzędzia budującego. Praca w trybie dowiązanym korzysta z dowiązanej kopii roboczej, o ile nie wskazano jawnie innego źródła. Nieprawidłowa jawna konfiguracja kończy się błędem zamiast cichego wybrania innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Poprzez Console lub RPC wybranie innego repozytorium SDK albo przekazanie dowolnego niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji administratora oraz trwałego zapisu intencji w dzienniku audytu przed rozpoczęciem budowania. Skrypty źródłowe oraz ustawienia środowiska dla Gita, menedżerów pakietów lub interpreterów mogą wykonywać kod z uprawnieniami użytkownika systemu operacyjnego, na którym działa kontroler. Audyt rejestruje nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych nie stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty z użyciem zatwierdzonych ustawień źródła i bieżącego środowiska kontrolera. Lokalne CLI działa z uprawnieniami użytkownika systemu operacyjnego wywołującego polecenie; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze przeglądarkowe mogą walidować to samo żądanie za pomocą czystej funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne referencje oraz dane uwierzytelniające; nie pobiera kodu ani nie nadaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **SDK source**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console raportują wybrane repozytorium, referencję i dokładny commit w trakcie postępu budowania. Nadpisania są zapisywane razem z żądaniem budowania, a wynikowy manifest zachowuje rozwiązane repozytorium, dokładny commit oraz ewentualną wymaganą referencję. Console blokuje nadpisania bez bieżącego dostępu administratora lub gdy starszy kontroler nie zgłasza ich obsługi; takie kontrolery zachowują wcześniejszy sposób wyboru źródła.
Poświadczenia muszą pozostawać w agencie SSH lub pomocniku poświadczeń Gita; adresy URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed zalogowaniem żądania.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP narzędzia pnpm. Czysta wybrana przestrzeń robocza dostarcza `pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza dane uwierzytelniające, w tym polecenia `tokenHelper` przeznaczone wyłącznie dla użytkownika. Rejestry zakresów, opcje TLS i proxy podlegają tej samej kolejności pierwszeństwa co zamrożona instalacja. Weryfikacja pobierania nigdy nie wykonuje haków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty muszą być zgodne z zatwierdzoną sumą SHA-512, zanim ich zawartość posłuży do potwierdzenia tożsamości pakietu.

Uruchamiaj kontroler w standardowym środowisku bez przekierowań repozytorium lub obiektów Gita, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł odrzuca te nadpisania, ponieważ mogą one zmienić to, które repozytorium jest sprawdzane. Wykonawca wydania dziedziczy zastane zmienne środowiskowe. Wewnętrzne żądanie rejestru wymagające usunięcia klucza ze środowiska jest odrzucane przed uruchomieniem workera; częściowe środowisko nie jest traktowane jako odizolowane środowisko procesu. Pomocniki poświadczeń Gita oraz konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza jego wybrany commit; do sklonowania tych lokalnych danych wejściowych nie jest wymagany dostępny serwis hostujący projekt. Wskaż jawnie lokalne repozytorium SDK, gdy jego commit jest dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Narzędzie budujące nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane zależności albo dostępny rejestr; wybranie lokalnego Gita nie sprawia, że brakujące pakiety staną się dostępne. Aby przeprowadzić budowanie całkowicie offline, najpierw przygotuj te zależności oraz wszelkie dane testowe potrzebne bramkom.

Publikacja źródeł to osobna obserwacja rejestrowana w trakcie budowania. Lokalne repozytorium może stanowić poprawne dane wejściowe do budowania, nawet jeśli nie zostało opublikowane zdalnie. Błąd sieci lub niedostępność historii przodków mają status **unverified**, co nie stanowi dowodu na to, że commit nie został opublikowany. Same zbuforowane gałęzie śledzące zdalne repozytorium nie potwierdzają publikacji. O tym, czy do wdrożenia wymagane jest potwierdzenie zdalnej publikacji, decyduje polityka stosu `release.requireOnRemote`. Gdy jest pominięta lub ustawiona na `false`, publikacja nie jest warunkiem wstępnym; wydanie nadal musi spełniać wszystkie pozostałe wymagania. Jawne `true` pozostaje egzekwowane, także w przypadku importowanych producentów. Nadpisania źródła nie pomijają bramek, weryfikacji sum kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie aplikacja jest aktualnie uruchomiona. Praca offline wymaga ponadto, aby wybrane źródła, zależności oraz zadeklarowane bramki były dostępne w tym środowisku.

W Console widok **Releases → Built with** oraz polecenie CLI `omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w CLI, aby sprawdzić zapisane wersje npm oraz skróty integralności. Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz zgodnego docelowego środowiska Node. SDK aplikacji pozostaje dokładnie tym spakowanym grafem zależności, który wskazał producent; nie musi dzielić commita SDK z właścicielem. Sama aktualizacja backendu może pozostawić starszego właściciela odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania pozyskuje natywne dowody poprzez te same zarejestrowane poświadczenia SSH, weryfikację hosta i prywatny punkt końcowy Netron co sama instalacja. Nie wnioskuje zgodności na podstawie publicznej wersji demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna sonda zdalnie zarządzanego właściciela obsługuje instalacje Linux systemd; instalacja lokalna weryfikuje rezydującego właściciela i natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnienia kontrolera unieważnia dowód. Niedostępny właściciel, niekompletne środowisko docelowe lub sprzężony demon powodują odmowę przed jakąkolwiek migracją czy restartem aplikacji. Usuń wskazaną przyczynę i powtórz kontrolę wydania; zmiana znacznika budowania nie ustanawia zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla źródeł dowiązanych opcja `--omni-commit` wybiera rewizję. W przypadku pakietów z rejestru sprawdza ona dokładny commit przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza statyczny pakiet dla środowiska bramy tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez uruchomione i zatrzymane bramy, w tym starsze bramy montujące budowanie bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego budowania: pierwotne montowanie pozostaje chronione przed czyszczeniem w ramach retencji. Otwarte karty przeglądarki zachowują dostęp do swoich zasobów z hashem w nazwie po opublikowaniu nowszego budowania.

`--keep-source` zachowuje klony budowania po zakończeniu z sukcesem. `--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchamiać istniejące kontrole przestrzeni roboczej jako bramki wydania, zadeklaruj nazwy ich skryptów w pliku `package.json` przestrzeni roboczej. Na przykład ustaw `"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`, gdy oba skrypty istnieją. Każdy z nich uruchamia się po kolei przez `pnpm run` z limitem czasu na bramkę (`1..1440` pełnych minut; niewymienione bramki przyjmują domyślnie `120` minut, a każdy obiekt `GateOutcome` zapisuje `timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu powodują błąd zarówno podglądu, jak i budowania, a narzędzie budujące przed każdą bramką ponownie weryfikuje przypiętą w Gicie politykę bramek oraz treść skryptów. Skrypt zakończony błędem lub przerwany pozostawia każdą kolejną bramkę oznaczoną jako `not-run`. Stosuj jedną definicję bramek na przestrzeń roboczą. Projekt dostarczający jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz `scripts/gates.mjs` nie przejdzie walidacji.

Przed wdrożeniem sprawdź wyniki bramek oraz listę artefaktów. Manifest opisuje to, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął dany stos.

## Zrozumienie, co zostało zbudowane, a co jest uruchomione {#understand-what-is-built-and-what-is-running}

Projekt posiada wiele stosów. Wydanie to zapisana kompilacja, którą można wdrożyć na kilku stosach; samo jej zbudowanie lub pobranie nie uruchamia żadnych aplikacji. Należy rozdzielić następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki budowania i spakowane artefakty |
| Bieżący stan stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zarejestrowane wdrożenie | Najnowszy rekord audytu `stack.start` dla tego stosu |
| Poświadczenie | Co zmierzyły sondy, na którym stosie i o jakim czasie |
| Migawka publikacji Git | Zarejestrowany wynik publikacji źródeł w momencie budowania; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** zawiera listę jego stosów, rozmieszczenie, liczbę uruchomionych i skonfigurowanych aplikacji oraz ostatnie zarejestrowane wdrożenie. Ten sam widok pojawia się w szczegółach wydania oraz stosu. Odnośniki do stosów i wydań łączą te widoki. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra projektu. Nie jest to liczba aktywnych wdrożeń. Oznaczenie **Wysokie obciążenie hosta** rejestruje pięciominutową średnią obciążenia hosta budującego przekraczającą liczbę rdzeni CPU w chwili zakończenia testów; wyniki bramek pozostają oddzielne.

Przykładowo `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie przy stosie `test` nie dowodzi, że te procesy po późniejszych aktualizacjach nadal korzystają z tamtej kompilacji. Zaktualizowani właściciele procesów zgłaszają zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla status **Zweryfikowane wydanie uruchomienia** wyłącznie wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące węzły równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie oznaczone. Potwierdzenie identyfikuje artefakt dopuszczony podczas startu; nie analizuje w sposób ciągły kodu załadowanego już do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej budowania. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają w stanie nieznanym, a nie zatrzymanym czy pustym. Potwierdzenia uruchomienia ufają węzłowi, jego właścicielowi procesu oraz lokalnemu systemowi plików; nie są one podpisanymi zdalnymi poświadczeniami chroniącymi przed przejętym hostem ani innym procesem o tych samych uprawnieniach użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie od `launchId` w potwierdzeniu. Wspólny czytnik wymaga ich zgodności, gdy właściciel dostarcza generację. Obejmuje to workery wątkowe, pule procesów oraz aplikacje oparte wyłącznie na workerach, które nie mają pojedynczego głównego PID; `pid: null` nie oznacza, że taka aplikacja została zatrzymana. Zastąpienie procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczne zastąpienie powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska ładowania przed utworzeniem procesu. Gdy skład procesów się ustabilizuje, właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne, aktywne procesy potomne nadzorcy oraz workery puli zaobserwowane podczas całego tego sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący worker lub równoczesne zatrzymanie pozostawiają powód jawnie oznaczony jako **niezgłoszone**. Normalny recykling workerów może zatem odzyskać zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo ukończona zmiana rozmiaru może potwierdzić rzeczywistych członków; gotowość oraz żądana liczba workerów pozostają oddzielnymi obserwacjami.

Nieaktualnej lub nieprawidłowo sformułowanej generacji nie można uratować dodatnim identyfikatorem PID. Starsi właściciele bez generacji zachowują odczyt oparty na PID; aplikacje bez głównego PID pozostają **niezgłoszone**, dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja backendu nie jest w stanie wytworzyć tych brakujących dowodów. W przypadku stosów rozproszonych każda fizyczna replika posiada własną generację i potwierdzenie; wiersz zbiorczy nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie lub niedostępną historię bądź inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela `inventory`, `history` oraz pole `runningRelease` dla każdego stosu. Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zachowania zgodności i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji **Zbadaj zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna dla przeglądających; nigdy nie uruchamia się podczas odpytywania o status i nigdy nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu uruchomienia i punktu wejścia, a następnie wylicza skróty zachowanych archiwów oraz bieżącego programu startowego. Kontroler dopasowuje skrót SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji. Zmieniony program startowy lub inna zgłoszona kompilacja frameworka otrzymuje status **zmodyfikowane**. Ponownie wykorzystane artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny program startowy to jedynie częściowe sprawdzenie instalacji; pozostałe pliki oraz pamięć załadowana do procesu nie zostały zweryfikowane. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany zaszłe w trakcie inspekcji pozostają jawne zamiast dawać fałszywe dopasowanie. Format JSON dodaje oddzielną kolekcję `installed` bez zmiany `runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja również kończą się kodem wyjścia `2`.

Inspekcja podlega limitom: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe na węźle mają 45-sekundowy limit czasu. Stos sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i zgłasza wszystkie węzły pominięte z powodu budżetu czasowego. Większe instalacje lub brakujące źródła wymagają osobnego dochodzenia integralności. Od przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zarejestrowane wdrożenie. **Git: publikacja zarejestrowana** oznacza, że manifest zapisał pozytywny wynik publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapis wyniku negatywnego, w tym źródła jawnie lokalnego. **Git: niezweryfikowane** oznacza, że narzędzie budujące nie mogło ustalić statusu publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, stan przesłania do magazynu artefaktów czy bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczą do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację zdalnego śledzenia wykonaną przez ich narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, należy przebudować wydanie. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zarejestrowany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani wycofania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarek punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` na potrzeby innych klientów. Łączy on istniejące interfejsy API stosów i audytu bez alokowania zasobów, uruchamiania, zatrzymywania ani wdrażania czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` oraz `link:` rozwiązują się względem przestrzeni roboczej konsumenta w profilu deweloperskim, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalna paczka przechowuje pakiety przestrzeni roboczej oraz lokalne nadpisania archiwów `file:`. Odpytuje ona pnpm o efektywne nadpisania, weryfikuje nazwę pakietu każdego archiwum i zapisuje jego wersję oraz skrót SHA-256 w `BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą powoduje błąd budowania zamiast cichego wyboru opublikowanego pakietu. Kopia jest weryfikowana ponownie przed ukończeniem paczki; zmiana archiwum podczas pakowania przerywa budowanie. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki blokady biorą również udział w pamięci podręcznej budowania aplikacji, włącznie z podmianami tej samej wersji.

Zależności bezpośrednie oraz opcjonalne korzystają z tego samego nadpisania co konsumenci przechodni. Nadpisania wersji z rejestru również są zachowywane. Pliki binarne specyficzne dla platformy są instalowane w środowisku docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na Linuxa. Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik blokady, usuń lokalne nadpisanie archiwum oraz zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowane przesłanie pakietu, tag dystrybucyjny oraz archiwum tarball gotowe do pobrania mogą stać się widoczne w różnym czasie. Pobieraj według nazwy pakietu i dokładnej wersji ze świeżej pamięci podręcznej, aby sprawdzić ten sam indeks co podczas instalacji. Jeśli ten odczyt zwróci `ETARGET` po zaakceptowaniu przesłania przez npm, zachowaj oryginalne potwierdzenie i ponów odczyt wraz z aktualizacją indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z sumą integralności w rejestrze, jak i z potwierdzeniem przygotowania (Omnitron 0.4.46 przypina Xec `0.13.11` oraz Kysera `0.10.8`). Gdy cała partia będzie zgodna, zaktualizuj jednocześnie manifesty oraz plik blokady. Każdy wyjątek minimalnego wieku wydania ograniczaj wyłącznie do konkretnej, zweryfikowanej wersji pakietu. Uruchom dwie kompilacje z oddzielnych czystych kopii roboczych, używając tego samego pliku wykonywalnego Node, wersji pnpm oraz platformy docelowej. Porównaj środowisko uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego. Aktywne rejestracje wydań nadal odwołują się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu lub uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do alokacji zasobów i dostarczania na wszystkie jego węzły. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące hosta oraz nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starsza wersja kontrolera może dostarczać raporty bez tożsamości przestrzeni roboczej. Console przechowuje je za osobnym przełącznikiem. Użyj widoku **Audyt** dla zarejestrowanych uruchomień oraz **Wydania** dla dowodów wskazujących, który artefakt został załadowany przez proces.

## Walidacja powiązanych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą projektu Omnitron. Narzędzie budujące wydania odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacyjne mogą korzystać z tej samej walidacji poprzez przeznaczony wyłącznie dla Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planista odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza przestrzeni roboczej oraz układy wykraczające poza odizolowany katalog budowania. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią roboczą. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest powtarzalny.

Podczas weryfikacji załatanego pliku blokady poprzednika w trakcie pierwszego przejścia na zakresowy rejestr, moduł `@omnitron-dev/omnitron/source-layout` eksportuje również funkcję `previousPrismLayout(lockfile, selector, digest)` (wymagającą dokładnego selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego szesnastkowego skrótu SHA-256 zgodnego z polem `patchedDependencies` pliku blokady i polem `patch_hash` każdej migawki Prism). Funkcje `readReleaseGraph` i `readFrameworkLayout` nadal odrzucają wszystkie lokalne łatki `@omnitron-dev/*` w wydaniach kandydujących.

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

Atestacja zapisuje wyniki pomiarów zebranych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie budowania nie potwierdza jeszcze, że wdrożona aplikacja działa prawidłowo.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon rejestruje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Należy użyć jednego trybu wejścia: `--on-node` lub `--from`. Demon sprawdza
aktualność atestacji względem historii wdrożeń. Zarejestrowane niepowodzenie sondy
pozostaje niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj powiązane poświadczenia
w sejfie. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Polecenie `pull` weryfikuje pobrane wydanie przed udostępnieniem go lokalnie.
Parametr `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair`
nadpisuje obiekty, gdy magazyn okaże się uszkodzony; jest to jawna operacja naprawcza.

### Prywatny magazyn S3 na węźle budującym {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budujące na różnych maszynach. Gdy węzły budujące mają do niego bezpośredni dostęp, użyj punktu końcowego HTTPS. W przypadku usługi MinIO powiązanej z interfejsem loopback skonfiguruj węzeł budujący na hoście pamięci masowej z użyciem jego lokalnego punktu końcowego. Na pozostałych węzłach budujących dodaj trasę SSH do tego samego zasobnika w konfiguracji demona. Omnitron wykorzystuje Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. Z tej samej konfiguracji korzystają CLI, zadania budowania oraz Console.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu loopback i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH poprzez rejestrację węzła lub inny zaufany kanał. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia zapisującego do obiektów jego projektu, a czytającym nadaj wyłącznie dostęp wymagany do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Releases → Build a release**, aby zobaczyć skonfigurowane miejsce docelowe. Taka inspekcja odczytuje konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe loopback na różnych maszynach wskazują osobne usługi, o ile nie skonfigurowano trasy. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisem indeksów w formacie 2 do współdzielonego zasobnika.

Dla współdzielonego magazynu wydaj niezależne poświadczenia z prawem zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego konsumentów. Zapisującym przyznaj uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Tożsamość administracyjną zachowaj wyłącznie na hoście pamięci masowej. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Konsument z prawem tylko do odczytu nie może mieć możliwości zapisu, węzeł budujący nie może zapisać danych pod prefiksem innego projektu, a anonimowe żądanie GET znanego indeksu musi kończyć się błędem. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowywania może używać ustawień `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla tego konta. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolony, jak i odrzucony cel połączenia. Przechowuj poświadczenia SSH oraz poświadczenia S3 w sejfach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisanymi sekcjami końcowymi (unsigned-trailer) w warunkach opisanych w komunikacie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Komunikat bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów umożliwiających przywracanie {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie `prune` raportuje jedynie, co zostałoby usunięte. Przez RPC (`OmnitronRelease.prune`)
oraz w Console w sekcji **Releases → Prune** usunięcie wymaga 64-znakowego szesnastkowego skrótu `review`
zwróconego przez podgląd (starszy parametr `apply: true` jest odrzucany) i obsługuje
zawężanie zakresu do poszczególnych projektów. Zastosowane czyszczenie chroni wydania wskazane w najnowszych
rekordach wdrożeń oraz aktywnych wyborach stosu (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody
workerów lub konsumentów). Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma tożsamości, standardowe czyszczenie odmawia wykonania operacji. Ta
ochrona nie poświadcza bieżącej tożsamości procesów; jawnie zachowuj artefakty
ratunkowe i badaj wdrożenia wykonane poza standardowym przepływem przed usunięciem.

Zachowanie artefaktu to tylko jeden z elementów odzyskiwania sprawności. Poprzednia wersja aplikacji
nadal musi być zgodna z bieżącym schematem bazy danych. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia kont należą do repozytorium
aplikacji. Omnitron dostarcza transport węzła, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenerowe używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` i `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi od zarejestrowanej nazwy projektu zapisanej wielkimi literami, ze znakami
interpunkcyjnymi zamienionymi na podkreślenia. Wartości wykorzystują rzeczywisty prefiks kontenerów stosu. Projekt
o nazwie `sample` otrzymuje więc zmienną `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` i
`StackInfrastructureManager` z modułu `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera/CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól
demonowi przechowywać poświadczenia transportowe w swoim sejfie. Standardowe CLI oraz potoki Console
pozostają właściwym interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok Pipeline może zakończyć się powodzeniem już po przygotowaniu kompilacji. Aby sprawdzić, czy
aktywował również zamierzoną aplikację, należy osobno zweryfikować zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze w module
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to jest zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać temu krokowi. |
| Czy to było sprawdzone żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia całego uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujący obiekt `deployment`. |

Użyj funkcji `checkedDeploymentCatalog` na dwóch pierwszych wynikach odkrywania z zakresem.
Odrzuca ona niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić bieżący stan procesów, zobacz
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Przegląd poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlanie artefaktów kontrolera i zarejestrowanej historii wdrożeń |
| `omnitron release status <project>` | Podgląd rozmieszczenia na stosie, stanu procesów i osobnej historii wdrożeń |
| `omnitron release show <id>` | Inspekcja commitów, bramek i artefaktów |
| `omnitron release attest <id>` | Zapisywanie wyników sond dla stosu |
| `omnitron release push <id>` | Wysyłanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobieranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub wykonanie czyszczenia według polityki retencji |

Użyj `--help` przy danym poleceniu, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez uszkadzania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji wykorzystuje osobny katalog identyfikowany przez wersję
pakietu oraz skrót artefaktu. Ponowna instalacja danej wersji pakietu nie czyści
katalogu aktualnie działającej aplikacji. Nieudany transfer, weryfikacja archiwum lub kontrola celu
pozostawia istniejące pliki aplikacji na miejscu. Sprawdzone wydania nigdy nie instalują
pakietów po dostarczeniu na węzeł. Jawna ścieżka starszego pakietu deweloperskiego ma osobne
kontrole instalacji i silnika; nie stanowi ona rozwiązania awaryjnego dla odrzuconego sprawdzonego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK aplikacji oraz ładunek,
tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie z fizycznym
właścicielem. Ponowne użycie potwierdzenia innego właściciela jest odrzucane nawet wtedy, gdy bajty SDK
się zgadzają. Etap przygotowania nie wykonuje kodu modułu aplikacji. Zainstalowany wpis
musi przejść kontrolę potwierdzenia przed introspekcją rozruchową lub uruchomieniem skryptu;
brakujące lub zmodyfikowane potwierdzenie nie może po cichu zamienić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji rozruchowych. Jeśli jedno z przygotowań zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostaje aktywowany. Wcześniejsze udane migracje mogły już jednak zostać zatwierdzone: nie jest to transakcja obejmująca wszystkie bazy danych aplikacji. Stosuj zmiany schematu zachowujące zgodność wsteczną oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydania jawnego kontraktu aktualizacji hosta przy jednoczesnym zachowaniu jego haków oraz zapisuje prywatne pliki rozruchowe poprzez atomową podmianę plików. Prywatna migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po błędzie publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że uruchomione procesy zostały wycofane; sprawdź kondycję aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta zarejestrowana kopia robocza musi pozostać na rewizji A, podczas gdy jej
opublikowana gałąź jest już gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto`
umieść obiekt `publishedSource` pod kluczem `builder` w osobnej
polityce prywatnej. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA rewizji A. Przełączona gałąź, jej lokalna referencja gałęzi oraz HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA rewizji B, czyli innego commitu wywodzącego się z A. Lokalna referencja śledząca zdalną gałąź oraz gałąź ogłaszana przez zdalne repozytorium muszą wskazywać na B. |
| `remoteSha256` | Zapisana małymi literami suma SHA-256 zatwierdzonego adresu URL pobierania, bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć dokładnie jeden adres URL pobierania i jeden identyczny adres URL wypychania. |

Wydawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając
zarejestrowaną kopię roboczą oraz jej zależności nienaruszone. Zmiana którejkolwiek
rewizji lub zdalnego repozytorium przed wysłaniem polecenia blokuje aktualizację. Zachowaj tę samą
politykę na potrzeby przeglądu, przygotowania, aktywacji oraz uzgadniania po utraconej
odpowiedzi. Późniejsza zmiana na gałęzi nie informuje, czy wysłana operacja została
wykonana. Przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza flagę `--watch`. Pomiń pole `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Testy selektywne, kompilacje u wystawcy i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i wykonywanie testów selektywnych:** sprawdź, które bramki testowe
  uruchomi kompilacja dla przypiętej rewizji przed jej rozpoczęciem:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego `--test-scope <digest>` wiąże kompilację dokładnie z
  tym wyborem; pamiętaj, że płytkie klony bez historii `--test-base` nie mogą
  potwierdzić zbioru zmienionych elementów). Projekty wdrażające bramki selektywne
  udostępniają `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta
  mogą również egzekwować `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Kompilacje na węzłach wystawcy i pakiety rejestru offline:** zleć tworzenie
  wydania zarejestrowanemu węzłowi wystawcy poleceniem
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (lub sprawdź plan kompilacji za pomocą `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku kompilacji dla systemu Linux x64 na węźle wystawcy bez dostępu do
  rejestru online podaj zweryfikowane lustro offline przez
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje zarówno `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych kompilacji webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja wbudowanego SDK i przygotowanie do wycofania:** dołącz czystą rewizję
  Omnitron poleceniem `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zaadoptuj ją za pomocą `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenta na nowe wydanie SDK z rejestru przygotuj
  jego migawkę do wycofania poleceniem
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  a następnie sprawdź wynikowy token przygotowania za pomocą
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (flagi `--prepare` i `--check` wzajemnie się wykluczają, a `--previous` wymaga
  `--registry-artifacts`).

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty
przeglądarki podczas wdrożeń frontendu, zachowaj wcześniejsze zahashowane zasoby
w niezmiennej puli zasobów hosta w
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
SHA-256 całego katalogu. Publikacja odrzuca kolizje adresów URL z różnymi
bajtami, zapisuje trwały oczekujący manifest na potrzeby odzyskiwania po awarii
i zwraca prawdziwe odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla
brakujących zasobów (nigdy zapasowego kodu HTML aplikacji SPA). Skrypty
wdrożeniowe po stronie serwera mogą korzystać z
`RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela),
`immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets`
(`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy w trakcie obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj przygotowania podczas **pierwszego**
dostarczenia `Files`. Ze zbudowanej kopii roboczej kontrolera z przejrzaną
polityką aplikacji zatrzymaj proces na etapie przygotowania, aby sprawdzić
wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Etap przygotowania weryfikuje drzewo kandydujące, podczas gdy oryginalna witryna
pozostaje aktywna. Istniejące przygotowanie zachowuje swoje pierwotne dane
wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą
infrastrukturę oraz przejrzane drzewa źródłowe i docelowe. Powrót sprawdza
również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, oba węzły muszą
obsługiwać flagę `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway`
przy pierwszym przygotowaniu. W zamontowanym drzewie może zmienić się tylko
jeden zwykły plik `lua/<name>.lua` o uprawnieniach `0644`. Katalog musi pozostać
zamontowany tylko do odczytu w tym samym kontenerze bramy.

Podczas wstrzymania z zachowaniem stanu odbiorca weryfikuje zamontowane bajty,
testuje konfigurację i zezwala na jedno przeładowanie po walidacji. Musi
zaobserwować stabilne procesy robocze zastępujące poprzednie pod tym samym
procesem nadrzędnym. Odgradzanie prac serwisowych bramy wykorzystuje operację
Redis Lua compare-and-set na kluczach wdrożenia i powiadomień, a zarówno
aktualizacje hosta, jak i wdrożenia aplikacji weryfikują ścieżki `/` oraz
`/api/main/health` (wymagając odpowiedzi JSON `status: "online"` i odrzucając
zapasowy HTML aplikacji SPA) w ramach jednej generacji bramy i jednego tokenu
sondy. Wysyłka wdrożenia aplikacji korzysta z
`OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe liczniki prób
kontrolera, aby przerwane wysłanie mogło zostać raz bezpiecznie wznowione,
wymagając 3 świeżych obserwacji poprawnego stanu w odstępie co najmniej 5 sekund
oraz weryfikując uchwyty `builder.sdk` i puli workerów); nienadzorowane
wdrożenia w systemie Linux mogą być również sterowane przez
`pnpm exec xec update deploy <policy>`. Jeśli brakuje odpowiedzi lub procesy
robocze odbiegają od normy, zachowaj obie kompilacje, rekord zatrzymania oraz
dziennik odbiorcy. Uzgodnij operację przed podjęciem kolejnego działania. Nie
powtarzaj przeładowania.

Jeśli przesyłanie do bramy bezpośredniej zostanie odrzucone przed publikacją,
odbierające CLI kończy pracę z kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje
dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających
aplikacji. Zarówno kontroler, jak i odbierające CLI mogą zweryfikować pojedynczą
ponowną próbę wyłącznie dla plików statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń flagi `--stage-direct-gateway` oraz `--stage-gateway-lua` podczas
przeglądu i ponownej próby; Xec odzyskuje pierwotne dane wejściowe etapu
przygotowania z dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie,
oba zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowód
odrzucenia (protokół 1 sprawdza pojedyncze nienaruszone odrzucone przesłanie
pasujące rozmiarem archiwum i sumą SHA-256; protokół 2 weryfikuje typowaną
pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo statyczne bez
ponownej instalacji aplikacji, przełączania selektora ani przeładowywania bramy.

W przypadku lokalnego stosu w drzewie roboczym z zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby
zweryfikować i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów
Git oraz aktualnie zamontowanych plików. Po zimnym starcie na wyłączonym
lokalnym stosie bez aktywnego monitora infrastruktury najpierw przejrzyj
zachowane kontenery za pomocą
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (co
oznacza `coldGateway: true` i wymaga jawnego `--review <digest>` do zapisania
`retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy utrzymuje aplikacje zatrzymane (`savedStart: null`,
`launch: "separate-review-required"`) i nie upoważnia do uruchomienia,
aktualizacji SDK, kopii zapasowej ani migracji bazy danych.

`omnitron fleet publish-assets` oddzielnie zachowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła lub `--local` i podaj `--request`
z właścicielem oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie informuje
o plikach dodanych i ponownie użytych. Pozwala to utrzymać dostępność starych
zahashowanych fragmentów dla przeglądarek podczas przełączania.

Protokół wdrożeniowy wykorzystuje ukryte polecenia odbiorcy uruchamiane w ramach
zarejestrowanego konta usługi z prywatnymi deskryptorami archiwów o uprawnieniach
`0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolą tożsamości
deskryptora przed publikacją:
`omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa aplikacji i
dowód właściciela, `omnitron fleet probe-static` sprawdza konto usługi oraz
prywatny katalog blokad, `omnitron fleet receive-static` przesyła strumieniowo
i waliduje archiwum przez stdin, `omnitron fleet review-static` sprawdza dowód
odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza lub
przełącza selektor bezpośredni, a `omnitron fleet gateway-operation` obsługuje
zatwierdzoną publikację. Zamiast wywoływać te procesy robocze ręcznie, uruchom
przejrzany przepływ pracy wdrożenia. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL, które wymagają przygotowania
zgodnego wydania powrotnego z tym samym SDK (`xec recovery-handlers`),
weryfikacji historycznych programów migracji z rejestru
(`reviewRegistryCliRelease`) oraz koordynacji z zarejestrowanym właścicielem
danych PostgreSQL (`xec migrate-release`), zobacz
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje obsługujący ruch inwentarz z konfiguracją, którą świeży demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej jeszcze przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest przechwytywany i ponownie używany przy kontrolowanym restarcie, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą przejść testy stanu specyficzne dla aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4. Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez wdrożenie. Sprawdź zgodność silnika aplikacji i użyj jawnie ograniczonego środowiska uruchomieniowego lub konfiguracji nadzorcy podczas aktualizacji hosta, na którym działa inne oprogramowanie.
