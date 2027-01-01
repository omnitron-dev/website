---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, potwierdzaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "c4dc8d1fb979b6c7"
---

# Wydania i weryfikacja {#releases-and-verification}

Polecenie `omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
rejestruje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Proces budowania odbywa się w czystych klonach i zapisuje wyniki bramek
weryfikacyjnych, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojego obszaru roboczego. Zapewnij środowisku budowania osobną tożsamość z uprawnieniami tylko do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź w repozytorium dokładne wersje platformy w katalogu pnpm oraz wynikowy plik
blokady rejestru. Gdy dysponujesz lokalną kopią repozytorium frameworka, polecenie
`omnitron sdk init` przygotuje niewielki hook pnpm dla repozytorium konsumenckiego.
Zatwierdź ten hook i zaktualizowany plik blokady. Przed przełączeniem zainstalowanych
zależności zatrzymaj aplikacje działające z drzewa roboczego. Z poziomu obszaru
roboczego projektu konsumenckiego uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie w obrębie
importerów obszaru roboczego. Prywatny profil w katalogu `.omnitron/dev-sdk` dostarcza
lokalne nadpisania oraz blokadę pnpm dla zwykłych instalacji, poleceń testowych i
środowisk IDE. Pozostaw to polecenie uruchomione podczas edytowania platformy. Obserwuje
ono zmiany w kodzie źródłowym, czeka na pomyślne zakończenie budowania, a następnie
odświeża dotknięte działające aplikacje na wskazanym lokalnym stosie, które mają
włączoną politykę obserwowania. Frontend oparty na Vite może serwować zbudowane moduły
wybranych pakietów przez standardową ścieżkę HMR. Pomiń flagę `--stack`, aby samodzielnie
zarządzać przeładowaniem aplikacji. Użyj flagi `--no-watch`, aby zainstalować profil
osobno. Obserwowanie wznowisz poleceniem `omnitron sdk dev --stack dev`. Zapisany
wybór pozostaje trwały, ale obserwator jest procesem działającym na pierwszym planie:
kończy pracę wraz z zakończeniem tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki budowania
w katalogu `OMNITRON_DEV_CACHE`. Ta kopia do odzyskiwania jest niezależna od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić dokładnie
poprzednie bajty SDK bez ponownego budowania ani kolejnego rozwiązywania zależności.
Umieść pamięć podręczną na wolumenie deweloperskim z ilością wolnego miejsca wystarczającą
na zgłoszony rozmiar zachowanych danych. Jawne jednorazowe przebudowanie lub uruchomienie
na podstawie przeglądu również zapisuje kopię do odzyskiwania, gdy ten sam wybór jest
już aktywny. Trafienie w pamięci podręcznej Turbo może nadal nadpisać pliki w katalogu
wyjściowym.

Od wersji Omnitron 0.4.13 każda linia postępu SDK podaje nazwę następnej fazy oraz
czas trwania ukończonej fazy wraz z łącznym czasem wykonania. Inwentaryzacja mierzy
wybrane pliki. Archiwizacja (retention) kopiuje je i sprawdza utworzone kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Raportowana liczba MiB obejmuje zależności oraz wygenerowane pliki wyjściowe.

Odczyty plików, sprawdzanie danych wejściowych, wyliczanie skrótów potwierdzeń,
weryfikacja archiwów i niezależne kopiowanie działają z ograniczoną współbieżnością
(równoległe kopiowanie sąsiednich poddrzew na współdzielonych torach, możliwe do
anulowania haszowanie w wątkach roboczych dla większych drzew oraz współdzielony budżet
deskryptorów plików podczas weryfikacji zainstalowanych archiwów frameworka). Linie
postępu podają liczbę przetworzonych zwykłych plików, dowiązań symbolicznych i logicznych
MiB nie częściej niż co 2 sekundy podczas etapu `retain` oraz raz podczas etapu `verify`
(obejmując bajty logiczne, w tym odrzucone kandydaty z pamięci podręcznej i sklonowane
pliki, a nie fizyczne zużycie dysku). Dowód zapisuje zawartość, uprawnienia i dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie nie powiedzie się, wszystkie
aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego katalogu roboczego
(staging). Procedura odzyskiwania odrzuca obce modyfikacje oraz przerwany zapis, którego
właściciela nie można ustalić. Przed odzyskiwaniem zatrzymaj procesy korzystające ze
źródeł; przekroczenie limitu czasu nie dowodzi, że poprzedni proces zapisujący się
zatrzymał.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw potwierdź,
że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj nowy przegląd uruchomienia dla
tego zatrzymanego stanu, a następnie przekaż jego skrót (digest) do obserwatora SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i zleca jedno uruchomienie dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji tworzą potwierdzenia SDK. Jeśli odpowiedź zaginie,
przed ponowną próbą sprawdź zgłoszony stan. Aplikacje samodzielnie zarządzające
własnym HMR (`watch: false`) są raportowane oddzielnie. Dodaj flagę `--no-watch`, aby
wykonać pojedyncze uruchomienie na podstawie przeglądu.

Polecenie `omnitron --json sdk status` zwraca aktywne źródło oraz liczbę zweryfikowanych
importów. Dodaj flagę `--explain`, aby uzyskać diagnostykę offline porównującą lokalne
metadane rejestru, rewizję i drzewo kopii roboczej, plik blokady i dane wejściowe,
rozwiązane wersje SDK oraz `previous.identity` (oznaczając starsze potwierdzenia w macOS
jako `device-changed-without-uuid` — nowe potwierdzenia w macOS wiążą UUID wolumenu APFS
z numerem i-węzła, dzięki czemu ponowne zamontowanie pozostaje weryfikowalne, a funkcja
`verifyPreparedRegistryInputs` obsługuje migrację ze starszych potwierdzeń opartych na
numerze urządzenia) bez kontaktowania się z właścicielem wykonania (`admission: "not-checked"`).
Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących generacji
właściciela, w tym łańcuchów zaakceptowanych aktualizacji środowiska uruchomieniowego
`local-sync` weryfikowanych za pomocą zapisanego tylko do odczytu stanu bazowego
`registrySdk`, utworzonego podczas poddanego przeglądowi lokalnego przygotowania środowiska
uruchomieniowego (rozwiązuje on granicę dowiązanej ścieżki `registeredPath` do jej
fizycznego katalogu `root` i nigdy nie modyfikuje potwierdzeń instalacji ani nie autoryzuje
wyboru czy odzyskiwania SDK).
Aby potwierdzić jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do
zadeklarowanych plików `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK
z rejestru bez naruszania innych stosów, uruchom polecenie
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Rewizje repozytorium konsumenckiego w `sdk reattest` oraz przejściach SDK akceptują pełne,
pisane małymi literami identyfikatory obiektów Git w formacie **SHA-1 (40 znaków hex)**
lub **SHA-256 (64 znaki hex)** zgodnym z `--show-object-format=storage` — skrócone hasze
i tagi są odrzucane, obie kopie robocze w przejściu lub przeglądzie statycznym muszą używać
tego samego formatu obiektów konsumenta, natomiast rewizje frameworka i środowiska
uruchomieniowego (`--omni-commit`, `--reader-commit`, `framework`) pozostają
40-znakowymi skrótami SHA-1.
Podczas inspekcji równorzędnych projektów lokalnych, które przypinają inną wersję pnpm
w trakcie `sdk registry --prepare/--check/--review`, ustaw zmienną
`OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę do pliku wykonywalnego pnpm.
Przy **pierwszym** przejściu na SDK z rejestru o ograniczonym zakresie
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` z `--prepare` lub
`--prepared --start-stopped` i bez wcześniejszego potwierdzenia uruchomienia SDK) mechanizm
planowania może zachować jedną dokładnie określoną, zatwierdzoną łatkę `@omnitron-dev/prism@<semver>`
w ścieżce `patches/<name>.patch` (zwykły obiekt blob Gita o rozmiarze `<= 1 MiB`, wskazany
w `pnpm-workspace.yaml` i przypięty sumą SHA-256 w pliku blokady) na potrzeby wycofania
po ścisłej weryfikacji w pamięci dokładnych podmian tekstu LF w maksymalnie 16 plikach
`dist/**/*.js` / `dist/**/*.d.ts` (łącznie `<= 8 MiB`); zweryfikowana łatka pojawia się
w polu `plan.before.rollbackPatch` (objętym skrótem przeglądu), podczas gdy kandydujące
wydanie musi przejść na inną wersję `@omnitron-dev/prism` oraz inny commit frameworka
**bez** żadnych łatek `@omnitron-dev/*`. Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające
dystrybucji zapisanej w pliku blokady projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz sumy SHA-512 zgadzają się z zamrożonym plikiem blokady rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Obiekty blob archiwów w repozytorium Git, hasze pliku blokady, zainstalowane pliki pakietów oraz przejściowe zależności frameworka są zgodne. |

Ustaw pole `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać danego źródła wejściowego podczas budowania wydań. W przypadku wydania z archiwami (vendored) przekaż pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe na potrzeby odtworzenia wydania. Narzędzie budujące sprawdza archiwa przed instalacją projektu. Jeśli przełączenie dystrybucji zostało przerwane, użyj polecenia `omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Ukierunkowane budowanie rozwiązuje te same nazwy stosów co demon. Odczytuje ono
plik `omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii roboczej,
a następnie nakłada deklaracje z pliku ekosystemu, dając im pierwszeństwo w razie
kolizji nazw. Z tej rozwiązanej mapy korzystają wybór artefaktów, programy migracji
baz danych oraz zasoby statyczne bramy. Nieprawidłowy plik stosów zatrzymuje budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Narzędzie budujące klonuje
całe repozytorium na wybranym commicie i odczytuje tę konfigurację spod zarejestrowanej
ścieżki. Idąc w górę aż do katalogu głównego repozytorium, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml`. Katalog zawierający ten plik blokady odpowiada za
instalację zależności, budowanie obszaru roboczego i bramki weryfikacyjne. Zagnieżdżona
konfiguracja może współdzielić plik blokady monorepo. Manifest zapisuje jej ścieżkę
względną w polu `project.directory`.

Zadeklaruj pakiet `@omnitron-dev/titan` jako zależność środowiska uruchomieniowego
każdej aplikacji startowej (bootstrap). Podczas pakowania narzędzie budujące rozwiązuje
jego publiczny punkt wejścia wewnątrz zainstalowanego grafu zależności aplikacji.
Zależność od Titan dostarczana wyłącznie przez nadrzędny obszar roboczy nie przechodzi
tego sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych plików blokady
oraz przypiętego w nich menedżera pakietów. Znacznik czasu budowania w czystym pakiecie
frameworka odpowiada czasowi commita, natomiast rekord wydania zapisuje faktyczny czas
uruchomienia budowania. Eksport źródeł pozbawiony metadanych Git może podać wartość
`SOURCE_DATE_EPOCH` w pełnych sekundach epoki Unix na potrzeby znacznika czasu budowania.
System CI porównuje sumy SHA-256 dwóch niezależnie skompilowanych i spakowanych archiwów
oraz weryfikuje, czy zmiana zawartości pliku lub uprawnień wykonywalności zmienia ten skrót.

Identyczne skróty archiwów potwierdzają zgodność dostarczonych bajtów. Same w sobie nie
identyfikują jednak działającego procesu ani nie dowodzą, że natywne zależności zbudowane
dla macOS uruchomią się w systemie Linux. Podczas sprawdzania stosu korzystaj z potwierdzenia
uruchomienia oraz środowiska uruchomieniowego maszyny docelowej.

### Wybór miejsca przechowywania danych budowania {#choose-build-storage}

Natywne narzędzie budujące, katalog wydań, inspekcja artefaktów i czyszczenie
starych wydań korzystają ze wspólnej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej
wydania trafiają do `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną w środowisku kontrolera oraz CLI, aby umieścić kopie robocze źródeł,
zainstalowane zależności budowania, dzienniki i artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna i już istnieć. Niedostępność dysku
powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej ścieżki montowania
ani nie przełącza się awaryjnie na dysk systemowy. Tymczasowe wyniki budowania używają
unikalnego prywatnego katalogu wewnątrz głównego katalogu tymczasowego systemu operacyjnego
(`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy proces potomny otrzymuje ten
prywatny katalog; normalne zakończenie, błąd i anulowanie powodują jego usunięcie.
Nagłe przerwanie procesu budowania może pozostawić dane robocze. Gdy testy tworzą gniazda
Unix, zachowaj krótką ścieżkę głównego katalogu tymczasowego. Flaga `--keep-source`
zachowuje kopie robocze źródeł, ale nie pliki tymczasowe.

Wybór miejsca przechowywania należy do hosta. Nadpisania środowiska dla pojedynczego
budowania nie mogą zmieniać tych ścieżek. Zmiana katalogu nie przenosi istniejącego
katalogu wydań: zachowaj jego artefakty oraz rejestracje i skoordynuj ewentualne
przeniesienie z aktywnymi procesami budowania oraz wdrożeniami. Działający kontroler
musi otrzymać to samo ustawienie poprzez standardową aktywację objętą przeglądem.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej, używając docelowej wersji Node oraz wersji pnpm
przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne
do całego katalogu `node_modules` innej kopii roboczej ponownie wykorzystuje również jej stan
przestrzeni roboczej i powiązania; same zgodne pliki lockfile nie czynią z niego instalacji tej kopii
roboczej. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. Na świeżej kopii roboczej uruchom zadeklarowane kontrole projektu w zwykły sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie wymagane
pakiety. Brakujący pakiet oznacza niespełnione wymaganie wstępne. Pozostaw plik lockfile,
weryfikację integralności archiwów oraz dozwolone skrypty budowania w nienaruszonym stanie.
Bezpośrednie uruchomienie bazowego pliku binarnego testów może pomóc w diagnozie błędu,
ale nie dowodzi, że standardowy punkt wejścia menedżera pakietów zakończył się powodzeniem.
Zależności natywne muszą być zgodne z wybraną wersją Node, systemem operacyjnym i architekturą.

Kontrole kopii roboczej obejmują pliki obecne podczas danego uruchomienia. W przypadku wydania
zatwierdź docelowy kod źródłowy w repozytorium i użyj istniejącego buildera. Tworzy on świeże klony,
instaluje zależności z zamrożonego pliku lockfile oraz rejestruje zadeklarowane bramki i artefakty.
Dla dołączonych archiwów frameworków (vendored) podaj ich pełną rewizję źródłową oraz lokalne
repozytorium, które ją zawiera; builder odtwarza i weryfikuje ich bajty.
Odtworzenie uruchamia zadeklarowane dla frameworka polecenie `pnpm run build`, łącznie z wszelkimi
pomocniczymi krokami generowania kodu i deklaracji, z wyłączonym odczytem pamięci podręcznej Turbo.
Nie zastępuje go częściową listą zadań. Wynik musi odpowiadać sumie SHA-512 każdego
zatwierdzonego archiwum przed uruchomieniem instalacji aplikacji lub bramek.
Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga wypchnięcia zmian (push).

Bieżące kompilacje pakietów SDK rozwiązują kompilator z pliku lockfile przestrzeni roboczej.
W przypadku historycznej wersji SDK utrzymuj narzędzia budowania wymagane przez daną rewizję
w zmiennej `PATH` odizolowanego buildera. Jeśli skrypty budowania wywołują `npx`, dołącz interfejs
CLI npm dostarczany wraz z przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom
zadeklarowaną kompilację pakietu w tym samym obrazie, z tą samą zmienną `PATH` i polityką sieciową.
Potwierdzenie pełnej kompilacji identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje kwalifikacyjne oraz dane wyjściowe
poza aktywnym rejestrem działającego kontrolera. Utwórz świeży katalog dla danej próby, pozostaw
jego demona zatrzymanego i użyj tego samego katalogu w obu poleceniach:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający plik `omnitron.config.ts`, który może być zagnieżdżony w
monorepo. Zadeklaruj bramki poprzez `omnitron.release.gates` w pliku `package.json` przestrzeni
roboczej albo w istniejącym pliku `scripts/gates.mjs` (który musi być zwykłym blobem Git
w przypiętym commicie) — nigdy w obu miejscach naraz. Opcjonalne ustawienie
`omnitron.release.gateTimeoutMinutes` mapuje zadeklarowane nazwy z `omnitron.release.gates`
na limity czasu w pełnych minutach (`1..1440`, domyślnie `120` minut, zapisywane w polu
`GateOutcome.timeoutMs` każdego wyniku). Po instalacji oraz przed **każdym** skryptem bramki
builder weryfikuje względem przypiętego commitu Git nazwy bramek w `package.json`, limity czasu,
dane wejściowe Git dla `omnitronEsbuildRecovery` i treść skryptów — a także obecność i typ pliku
`scripts/gates.mjs` — aby hooki cyklu życia nie mogły zmienić polityki bramek po pobraniu kodu.
W przypadku braku obu mechanizmów manifest zapisuje status `not-run`; sam artefakt nie jest
dowodem przejścia testów. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy
danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je osobno na potrzeby kontroli projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje graf zależności produkcyjnych zainstalowany na podstawie
zamrożonego pliku lockfile. Mechanizm ponownego użycia kompilacji wylicza skrót z efektywnych
reguł nadpisań pnpm, ich kolejności oraz zawartości lokalnych archiwów nadpisań. Pliki z kwalifikacją
wersji, aliasy, selektory zależne od rodzica oraz usunięcia zależności uczestniczą zatem w tej samej
tożsamości kompilacji bez konwersji na reguły innego menedżera pakietów. Zmiana bajtów archiwum pod
tą samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza pod inną ścieżką tymczasową już
nie. Lokalne archiwa nadpisań muszą pozostać wewnątrz wybranej przestrzeni roboczej i zachować swoje
zweryfikowane bajty.

Pakiet źródłowy możliwy do zainstalowania przez npm to inny rodzaj wyniku. Obsługuje on węższy
zakres form nadpisań. W szczególności zapis `parent>child` w pnpm dotyczy bezpośredniej zależności
potomnej, podczas gdy zagnieżdżone nadpisanie w npm obejmuje również dalszych potomków. Omnitron
odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej działanie. Lokalne archiwa z kwalifikacją
wersji również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Tworzy to pakiet ze zweryfikowanego zainstalowanego grafu dla wybranego celu. Nie łagodzi to
kontroli źródła, pliku lockfile, archiwów ani kontroli dopuszczenia w czasie wykonania. Zobacz
natywną [semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznym zapisem pochodzenia kompilacji w CLI, Console oraz
eksportowanych manifestach. Do uwierzytelniania używaj helpera poświadczeń Git lub agenta SSH.
Kompilacje wydań odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry
zapytania lub fragmenty, zanim dojdzie do sklonowania lub zapisania tych adresów. Zwykłe nazwy
użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako **nieprawidłowy manifest**,
wraz z bezpiecznym powodem odrzucenia; nie jest prezentowany jako niedokończona kompilacja.
Katalog wstrzymuje udostępnianie jego surowych metadanych, w tym osadzonych manifestów producenta.
Kontrola dopuszczenia sprawdza te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć
zweryfikowany oryginalny manifest lub utwórz nowe wydanie ze zdalnym adresem niezawierającym
poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację przez kontroler z poziomu CLI lub widoku **Wydania → Zbuduj** w Console. Oba kanały wysyłają żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania identyfikuje tę operację we wszystkich klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji oraz obsługę publikacji. Okno dialogowe kompilacji w Console odczytuje te same możliwości i respektuje starsze kontrolery z jednym wyłącznym builderem. Różne projekty mogą być budowane równocześnie. Zduplikowane zgłoszenie zostaje odrzucone ze zwróceniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić zadanie lub je anulować. Kontroler domyślnie uruchamia do dwóch kompilacji jednocześnie lub jedną na builderze z pojedynczym CPU. Ustaw parametr `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować limit do zasobów CPU, pamięci, dysku i usług testowych. Kolejne projekty czekają w kolejności zgłoszenia. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródłowy, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce oraz uruchomione są widoczne w widoku **Wydania** danego projektu. Globalna przestrzeń robocza pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Użytkownicy z rolą przeglądającego mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Niedokończone zadanie jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby je ponowić, utwórz nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej z docelowym środowiskiem wykonawczym, włącznie z plikiem wykonywalnym Node, ABI oraz biblioteką libc. Działający na pierwszym planie punkt wejścia `release build` obsługuje odizolowane buildery CI bez aktywnego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między builderem a kontrolerem. Indeks jest publikowany dopiero po dotarciu wszystkich bajtów. Bieżące procesy zapisujące adresują każdy ładunek według sumy SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Równoległe procesy publikujące z różnymi kompilacjami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji są scalane z bieżącym indeksem. Procesy odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące lub pobierające dane ze współdzielonego magazynu przed włączeniem zapisów w formacie 2. Bieżące procesy odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne tagi ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we wspólnym magazynie**, gdy kontroler zgłasza skonfigurowane miejsce docelowe. Oba klienty wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek oraz zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera sumę SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj polecenia `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowany builder może nadal uruchomić kompilację na pierwszym planie i opublikować swój sprawdzony katalog za pomocą polecenia `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Początkowa kontrola ma charakter wyłącznie do odczytu. Opcja **Pobierz i zweryfikuj** przesyła brakujące wydanie do katalogu kontrolera i powtarza kontrolę dopuszczenia dla celu. Etap przygotowania rozmieszcza również zainstalowane archiwa w katalogu przejściowym dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do celów analizy. Jawne wywołanie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI oraz Console wyświetlają zmieniające się obserwacje dotyczące węzłów i aplikacji dla wybranego projektu, stosu oraz wydania. Okno dialogowe pozwala otworzyć widok stosu w trakcie kontynuowania operacji. Ani ukończony transfer, ani niedostępny strumień postępu nie przesądzają o wyniku uruchomienia. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie (rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchomienia. Sprawdź zgodność bazy danych i zachowaj punkt przywracania właściwy dla stosu, gdy migracja zmienia utrwalone dane.

Sloty kompilacji oraz dzierżawy wdrożeń chronią różne zasoby. Na rozłącznych węzłach projekty wdrażane są niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. W deklaracji stosu możesz ustawić `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go blokuje. Pozostałe zajęte już węzły są zwalniane na czas oczekiwania. Pierwszą mutację po wystąpieniu konfliktu poprzedza nowa kontrola dopuszczenia. Nierozwiązane polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git, do którego należy, w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły
wejściowe, w tym rejestry, których nazwy plików nie zawierają ciągu
`migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, blob Git i sumę SHA-256,
a także skompilowaną ścieżkę i sumę SHA-256 z faktycznego spakowanego
domknięcia. Builder stosuje te same zasady własności baz danych i nadpisań
stosu co wdrożenie. Z flagą `--for <stack>` zapisuje deklaracje tego stosu.
Bez wybranego stosu łączy skonfigurowane stosy i odrzuca sprzeczne powiązania.
Weryfikuje fizyczne pliki oraz zatwierdzone bajty źródłowe bez ewaluacji kodu
aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego.
Rejestr może ulec zmianie podczas dodawania migracji; jego odcisk palca jest
oddzielony od niezmiennej mapy plików migracji. Współdzielony runner Kysera
nadal odpowiada za porównywanie treści zastosowanych migracji z historią bazy
danych. Zaimportowane aplikacje zachowują zapisy producenta. Brak zapisów w
starszym artefakcie oznacza stan **nieznany**, a pusta mapa plików migracji
nie dowodzi braku programów migracji.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzać skompilowane moduły, natywne pliki binarne lub
zasoby statyczne w trybie offline:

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

Pobierz wartość `trustedManifestSha256` z przejrzanego wyboru wydania,
niezależnie od sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego
oryginalnego producenta i cel, zweryfikowane domknięcie oraz rozmiar i sumę
SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za pomocą
opcji `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel inny niż maszyna wykonująca
inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani
nie rejestruje instalacji. Żądane pliki muszą być fizycznymi, zwykłymi
elementami archiwum. Obliczanie sumy skrótu odbywa się strumieniowo; opcja
`includeContents` pozwala dołączyć zawartość do maksymalnie 4 MiB na plik i
16 MiB na żądanie. Oprócz punktu wejścia uruchamiania można zażądać
maksymalnie 64 plików. Prywatne kopie robocze są usuwane niezależnie od
powodzenia lub niepowodzenia operacji. Istniejące limity zasobów weryfikatora
pełnego drzewa nadal obowiązują.

Dowodzi to integralności względem zaufanego manifestu, lecz nie uprawnień do
wdrożenia, przejścia bramek wydania, działania aplikacji ani bezpieczeństwa
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchamiania,
domknięcia lub celu jest odrzucane. Współdzielony loader weryfikuje wszystkie
archiwa w wybranym wydaniu, więc brakujący lub uszkodzony artefakt sąsiedni
również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności
produkcyjne, zainstalowane pakiety opcjonalne oraz rozwiązane zależności
równorzędne (peers). Zbuduj je dla docelowego systemu operacyjnego,
architektury, pliku binarnego Node i biblioteki libc. Polecenie
`omnitron release show <release>` oraz sekcja **Wydania → Zbudowano przy
użyciu** wyświetlają ten cel. Starsze manifesty pokazują komunikat *Cel nie
został zapisany*. Wyjście JSON zawiera także skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem kompletnego zestawu SDK oraz adaptera bootstrap.
Wdrażanie lokalne i zdalne utrzymuje dokładnie ten sam graf zależności
zapisany w archiwum: bajty pakietów, zależności równorzędne (peers),
zależności opcjonalne oraz tożsamości modułów pozostają takie, jakie zostały
dopuszczone podczas budowania. Niezależnie aktualizowany właściciel zapewnia
nadzór nad procesem oraz dokładny plik wykonywalny Node; nie zastępuje on
pakietów Titan ani Omnitron aplikacji. Commit SDK aplikacji i commit właściciela
są odrębnymi tożsamościami i mogą się różnić.

Obie ścieżki stosują to samo ograniczone rozpakowywanie archiwum oraz
weryfikację domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum,
skompilowany punkt uruchamiania, prywatny graf pakietów, kompletny ładunek
(payload), cel oraz dozwolone opcje Node. Zweryfikowane dostarczanie działa w
trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; zamiast
modyfikować zainstalowane archiwum, zbuduj je ponownie dla wymaganego celu lub
napraw zadeklarowane dane wejściowe.

Dopuszczanie zdalne i zweryfikowane dostarczanie korzystają z tej samej
uwierzytelnionej, natywnej sondy właściciela. Weryfikuje ona zarejestrowanego
nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonywania Netron w wersji 1. Sonda mierzy cel
przy użyciu faktycznego pliku wykonywalnego Node właściciela, niezależnie od
kontrolera i powłoki logowania SSH. Dopuszczanie porównuje platformę,
architekturę, wersję Node, natywne ABI, sumę SHA-256 pliku wykonywalnego oraz
bibliotekę libc z producentem każdego artefaktu. Zgodny commit frameworka nie
może zastąpić tego dowodu; różne commity frameworka są dopuszczalne.

Odbierający backend dostarcza ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel dostarcza powiązanie wykonawcze. Identyfikator
właściciela, PID i epoka kontrolera są sprawdzane przed dostarczeniem,
rejestracją oraz uruchomieniem. Nieznany protokół, sprzężony demon lub
zmienione uprawnienie powodują odrzucenie operacji. Kontrole te zachowują
istniejące wymagania dotyczące ról i izolacji odbiorców (recipient fencing);
nie stanowią transakcji między węzłami. Starszy właściciel może uruchomić
własne zgodne SDK aplikacji bez deklarowania nowszych możliwości potwierdzeń
uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowych ścieżek modułów, loaderów ani
mechanizmów preload nie można poświadczyć. Po uruchomieniu właściciel weryfikuje
punkt wejścia aplikacji, środowisko uruchomieniowe oraz zainstalowane drzewo
plików. Potwierdzenie uruchomienia pozwala interfejsowi CLI i Console
odróżnić historię dostarczania od wydania faktycznie działającego w procesie.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji oraz stan zdrowia aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę o ograniczonym zakresie ze strony odbiorcy. Rozróżnia ona oczekujący wynik, przekroczenie limitu czasu, utracone połączenie z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę aplikacji w stanie online. Surowe wyjście CLI pozostaje na węźle odbierającym.

Aprowizacja (provisioning) może poczekać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze testy kondycji Docker. Przed zainstalowaniem aplikacji sprawdza te same tożsamości kontenerów oraz kompletny wynik aprowizacji.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od roboczej kopii
deweloperskiej. Wybrane dla niego wydanie identyfikuje archiwum i manifest
używane przy przyszłych uruchomieniach. Konfiguracja zarejestrowanego projektu
nadal dostarcza katalogi robocze, środowisko, lokalizacje danych oraz
infrastrukturę. Stos, dla którego nigdy nie wybrano wydania, nadal uruchamia
się z drzewa roboczego.

Dopuszczanie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać do sąsiednich konfiguracji lub współdzielonych
plików w dowolnym miejscu tego samego repozytorium; pliki te oraz dostarczane
katalogi konfiguracji uczestniczą w tej kontroli. W kontroli uczestniczą użyte
dowiązanie symboliczne oraz jego rozwiązany cel: zmiana samego dowiązania nie
może po cichu wybrać innej konfiguracji o identycznych bieżących bajtach.
Każde użyte dowiązanie musi być śledzone, w tym dowiązania w ścieżkach
katalogów; jego rozwiązany cel musi pozostawać w tym samym repozytorium i nie
może być ignorowanym źródłowym elementem wejściowym. Te same zasady obejmują
dowiązania używane przez dostarczane pliki konfiguracji. Nieśledzone lub
wychodzące na zewnątrz repozytorium dowiązania, ignorowane cele, importowany kod z zewnątrz
repozytorium oraz źródła wewnątrz submodułu Git bez własnego zweryfikowanego
powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie ogranicza
po cichu zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe,
takie jak lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację,
pozostają danymi wejściowymi czasu wykonania, których bajty nie są
weryfikowane względem commitu wydania. Ten wyjątek nie czyni dopuszczalnym
ignorowanego importowanego kodu ani ignorowanego celu użytego dowiązania
symbolicznego. Potwierdzenie źródła nie poświadcza każdego zewnętrznego pliku
ani usługi, które może odczytać zaufany kod konfiguracji.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności
   produkcyjnych. Aplikacje typu bootstrap muszą rozwiązywać własny zgodny
   adapter Titan i Omnitron. Domyślnie spakowanym plikiem bootstrap jest
   `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w prywatnym katalogu
   przejściowym. Może działać, gdy stos obsługuje ruch. Udane przygotowanie
   może zwrócić `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki
   są gotowe, lecz aktywne aplikacje nadal korzystają z poprzedniego kodu. W
   przypadku lokalnego stosu o niezależnym właścicielu wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje
   deklaracji z tego konkretnego kandydata, zanim będzie mógł przejrzeć
   zachowanie zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas
   gdy bieżące wdrożenie obsługuje ruch. Sprawdź wszelkie błędy przechwytywania
   dla poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania.
   Rozmieszczenie wymagające zatrzymania nadal zgłasza ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe aplikacji. Aby utrzymać działanie baz danych i
   innych kontenerów stosu, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a
   następnie wykonaj ten sam tryb z flagą `--review <digest>`. Spowoduje to
   zatrzymanie aplikacji, wyłączenie automatycznego wznawiania oraz zachowanie
   własności infrastruktury i wybranego wydania. Przed przejściem dalej
   potwierdź każde potwierdzenie zatrzymania. Pomiń `--keep-infrastructure`
   tylko wtedy, gdy przejrzany plan obejmuje usunięcie kontenerów. Zachowaj
   poprzednie wydanie lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz właściwe dla źródła testy kondycji.
   Zwykłe kolejne uruchomienie, w tym w ramach odzyskiwania kontrolera, wybiera
   ten sam manifest. Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler zapisuje wybrany identyfikator oraz sumę SHA-256 manifestu w SQLite.
Właściciel utrzymuje aplikacje odizolowane podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie podczas przełączania, sprawdź stan stosu
przed wydaniem jawnego polecenia uruchomienia, aby dokończyć operację.
Zmieniona lub brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji.
Zatrzymanie lub uruchomienie aplikacji unieważnia poprzedni certyfikat.
Awaria przed wydaniem kolejnego certyfikatu sprawia, że rezydentny właściciel
nadal obsługuje swoje aplikacje, a nadzorca czeka na uzgodnienie stanu. Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź, że aplikacje, których dotyczy zmiana, zostały
zatrzymane, i uruchom to samo polecenie startu z poprzednim identyfikatorem
wydania. Jeśli pierwotnym źródłem było drzewo robocze, użyj polecenia
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
późniejsze restarty. Migracje baz danych, zewnętrzne zapisy oraz zdarzenia,
które napłynęły w czasie przestoju, wymagają własnego planu zgodności i
odzyskiwania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga podłączonego, niezależnego właściciela wykonania w
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego w
czasie budowania. Alokacja należąca do innego kontrolera pobiera swoje wydanie
od tego kontrolera. Lokalna bramka obsługująca zmienny katalog statyczny z
drzewa roboczego nie może użyć tego wyboru wydania. Aplikacja polegająca na
skrypcie lub dowiązaniu symbolicznym spoza archiwum musi spakować tę zależność,
zanim będzie można ją przypiąć.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Podczas dodawania lub usuwania aplikacji w lokalnym stosie stosuj to samo
przygotowanie wydania, zatrzymanie po przeglądzie oraz jawne uruchomienie.
Nieprzypięty stos deweloperski wykorzystuje ten sam kontrakt właściciela wraz ze
swoją zarejestrowaną konfiguracją. Właściciel musi ogłaszać obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz
dopuszczenie wydania w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłasza wymóg własnej aktualizacji, zanim wybrane
wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa
   producenta dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przeprowadź przegląd i dokończ zatrzymanie **całego starego stosu**. Jego
   zachowany inwentarz obejmuje również aplikacje usunięte już z konfiguracji
   docelowej. Użyj opcji `--keep-infrastructure`, gdy bazy danych i pozostałe
   kontenery muszą pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi,
   artefakty oraz infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan zdrowia każdej aplikacji. Po
   przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela i jawnie
   ponów wybrane uruchomienie. Zimne odzyskiwanie odczytuje ten sam wybór
   z SQLite. Uruchamianie systemu i automatyczne wznawianie nigdy nie usuwają
   samodzielnie zachowanych aplikacji.

Aby wykonać wycofanie zmian, zatrzymaj bieżący stos, przywróć poprzednią
konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane
rejestracje są odtwarzane z oryginalnych zapieczętowanych artefaktów.
Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja
lub nieudany trwały zapis blokują przejście; sytuacje te nie są traktowane jako
pomyślne usunięcie.

W przypadku odwracalnych rozszerzeń o jedną aplikację na odbiorcy ogłaszającym
`stoppedStackReconciliation` polecenia `omnitron stack check-release` oraz
`omnitron stack start` akceptują flagi `--infrastructure preserve --add-application <name>`
(dla jednej niezależnej aplikacji bez zależności startowych i migracji) oraz
`--return-expansion <digest>` (wraz z `--deployment-review`), aby czysto
powrócić do poprzedniego stanu.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego wciąż wymaga jednego zatrzymania po przeglądzie
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie
czyni przełączenia całego stosu bezpiecznym bez przeglądu usług współdzielonych,
na które wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać swoje zarejestrowane drzewo robocze albo wybrane
wydanie. Lokalny host, kopia robocza projektu użyta jako `cwd` oraz ustawienie
`watch: true` nie oznaczają, że działający kod pochodzi z tej kopii roboczej.
Sprawdź zaobserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR; edycja
plików w kopii roboczej nie zaktualizuje takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zatrzymania tego stosu po przeglądzie. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie istnieje trwały
przełącznik między kodem z drzewa roboczego a kodem wydania dla pojedynczej
aplikacji. Nie podmieniaj zainstalowanej zawartości ani nie redefiniuj prywatnie
wpisu właściciela, aby symulować taki przełącznik: omija to mechanizm wyboru
i może zostać utracone podczas odzyskiwania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego
utrwalonego wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki,
a także przejścia właściciela ograniczonego do wybranych aplikacji. Musi ono
zachować tożsamość pozostałych procesów, przetrwać przerwanie pracy kontrolera
oraz zachować poprzednie źródło na potrzeby wycofania zmian. Dopóki ten kontrakt
nie zostanie zaimplementowany i zakwalifikowany, stosu zawierającego
współdzielone usługi naukowe lub produkcyjne nie wolno przełączać w tryb
deweloperski w celu naprawy frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą
polecenia `omnitron --json release show <release-id>`; Console wyświetla ten
sam skrót w sekcji **Wydania → Zbudowano przy użyciu → Manifest SHA-256**.
Zapisz obie wartości w konfiguracji konsumenta:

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

Zbuduj konsumenta za pomocą zwykłego polecenia `omnitron release build`.
Sprawdza ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt
wejścia, źródło pakietu oraz docelowe środowisko uruchomieniowe. Starego
archiwum bez tych zapisów nie można zaimportować. Alias konsumenta zmienia nazwę
aplikacji w jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK
producenta. Konsument zawiera dokładne bajty manifestu producenta oraz jego
archiwum, dzięki czemu pozostaje samowystarczalny nawet wtedy, gdy samodzielne
wydanie producenta zostanie później usunięte z magazynu. Zagnieżdżone importy
zachowują wszystkie referencje do producentów oraz ich niezależne wyniki bramek.

W widoku **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, środowisko docelowe oraz łańcuch
manifestów. Tekstowe wyjście CLI oraz JSON pokazują to samo pochodzenie dla
każdej aplikacji. Pola źródłowe najwyższego poziomu konsumenta nadal opisują
jego własną kompilację. Są to zapisane w rejestrze dane wejściowe kompilacji;
bieżące obserwacje uruchomienia pozostają w sekcji **Stan wdrożenia**.

Zaimportowane aplikacje obecnie korzystają ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym
opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać
lokalnemu właścicielowi wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym jest zainstalowany
pakiet. Jawne ustawienie `cwd` może wskazywać zewnętrzne modyfikowalne dane,
ale nie może ponownie wprowadzać kodu uruchomieniowego ani zależności z kopii
roboczej. Wpis `releaseFrom` nie może jednocześnie nadpisywać pól `bootstrap`,
`script`, `releaseEntry`, `releaseRoot` ani włączać obserwatora.

Przygotowanie weryfikuje kod bez wykonywania procedury bootstrap producenta.
Szczegóły wymagań wstępnych oraz topologii pozostają nieznane do momentu, gdy
deklaracja stanie się dostępna w ramach standardowego cyklu życia aplikacji;
nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego
wydania kontrole migracji porównują faktyczny pakiet producenta i jego istniejące
pliki migracji. Brak poprzedniego pochodzenia lub zmiana zastosowanych migracji
blokują aktualizację.

Zdalne wdrożenie zaimportowanej aplikacji jest odrzucane przed wprowadzeniem
zmian w udostępnianiu zasobów lub rejestracji. Wymaga ono deklaracji wdrożenia
uchwyconych u producenta oraz kompatybilnego zdalnego właściciela; lokalny
import nie nadaje takich możliwości. Starsi lokalni właściciele mogą uruchomić
zweryfikowany pakiet, nie zgłaszając potwierdzenia uruchomienia. Wybrane wydanie
oraz sprawdzone pliki pozostają przydatnym materiałem dowodowym, jednak żadne
z nich nie jest przedstawiane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj opcji `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa
potrzebuje plików dostarczanych w artefakcie aplikacji. Przykładowo brama może
udostępniać katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama udostępnia
jej pliki i stos nie powinien uruchamiać procesu aplikacji webowej. Narzędzie
budujące wydanie dołącza wskazany artefakt, sprawdza deklarację montowania oraz
rejestruje wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego
wydania konsumenta nie wymaga działającego stosu ani istniejącej instalacji
konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowaną zawartość i montuje jej katalog w trybie tylko do
odczytu w ścieżce `target`. Diagnostyka stosu w CLI i Console wskazuje
aplikację, usługę oraz punkt docelowy wciąż oczekujące na wybór. Topologia może
wyświetlać zadeklarowaną usługę, zanim jej artefakt zostanie zainstalowany.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe
z bajtami dopuszczonymi do jej uruchomienia. Standardowa procedura bootstrap
Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan,
przed inicjalizacją dostawców tworzonych od razu (eager). Nie dodaje to
zależności od Omnitron do samego Titan.

Typ `InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowana zawartość, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisz tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma zgodnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Nieprawidłowo sformatowane metadane, zmieniona zawartość lub niezgodne
środowisko uruchomieniowe zgłaszają wyjątek `RuntimeOriginVerificationError`.
Takie błędy nigdy nie przekształcają się w kontekst niedostępny. Zweryfikowane
procesy potomne uruchamiane przez bootstrap muszą ładować skompilowane moduły
z tej samej sprawdzonej instalacji. Praca deweloperska na drzewie roboczym
zachowuje swoją standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
oryginalnego producenta. Konsument osobno rejestruje wybrane wydanie oraz alias
aplikacji. Lokalne przygotowanie oraz generowanie zdalnych potwierdzeń
korzystają z tego samego mapowania pochodzenia. Gdy zgodny właściciel zweryfikuje
powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego oryginalnego producenta w rozszerzonym materiale
dowodowym. Różni producenci w obrębie jednego wydania konsumenta nie są zatem
myleni z konfliktującymi wdrożeniami. Brakujące lub błędnie sformatowane
dowody po stronie konsumenta nigdy nie stają się potwierdzonym wyborem; starsze
potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja zawartości przy
uruchomieniu nie jest potwierdzeniem uruchomienia od właściciela procesu ani
ciągłą weryfikacją działającej pamięci. Starszy właściciel może uruchomić
aplikację, podczas gdy jej tożsamość uruchomienia pozostaje niezgłoszona. SDK
aplikacji nie może dodawać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
kopii roboczej źródeł oraz wersja pakietu nie stanowią zamienników. Przeglądarkowe
obiekty DTO mogą używać `ArtifactIdentity`, `assertArtifactIdentity` oraz
`parseArtifactIdentity` z modułu `@omnitron-dev/omnitron/runtime/identity` bez
importowania API systemu plików lub procesów. Parsowanie sprawdza poprawność
sześciu pól tożsamości; nie dopuszcza artefaktu ani nie dowodzi, że wywołujący
dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych z tym kontekstem
przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej sesji na
dalszych etapach przetwarzania. Nie oznaczaj ponownie wierszy historycznych ani
komunikatów innego producenta środowiskiem uruchomieniowym bieżącego agregatora.
Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego punktu wejścia `@omnitron-dev/omnitron/release-archive`,
gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij
świeży katalog przejściowy (staging) zatwierdzonymi plikami, a następnie
wygeneruj skróty przed dodaniem swojego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Mechanizm zapisu
archiwum obsługuje także wewnętrzne dowiązania względne na potrzeby grafów
zależności, sortuje wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki
czasu systemu plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy
dwa procesy budowania zakończą się w tym samym czasie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź w repozytorium jego plik `pnpm-lock.yaml`. Wybrany
commit projektu określa sposób, w jaki kontroler pozyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru
  roboczego. Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza
  oryginalne archiwa pod kątem skrótów SHA-512 z pliku blokady, weryfikuje ich
  wspólny commit źródłowy i sprawdza zainstalowane pliki pakietów. Równoległy
  checkout Omnitron nie jest potrzebny. Archiwa muszą zawierać pełną wartość
  `gitHead`; starsze pakiety bez tego dowodu nie pozwalają ustalić swojego
  commitu frameworka. Poświadczenia rejestru należą do konfiguracji menedżera
  pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypiąć w Git
  lokalne archiwa tarball frameworka. Przekaż dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Mechanizm budujący wydanie niezależnie buduje ten commit
  z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich
  skróty SHA-512 w pliku blokady oraz weryfikuje zainstalowane pliki pakietów.
  Żaden dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest zapisany
  przez projekt korzystający z pakietu nie może samodzielnie potwierdzić
  pochodzenia pakietu.
- **Powiązany checkout.** Na potrzeby prac nad frameworkiem skieruj dowiązania
  obszaru roboczego na pojedynczy checkout Omnitron. Kontroler buduje powiązane
  pakiety z jego czystego klonu. Mieszanie powiązanych pakietów frameworka
  z pakietami z rejestru powoduje niepowodzenie budowania.

### Odczyt wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zakończyło się; nie oznacza to jednak,
że wydanie przeszło swoje kontrole. CLI i Console interpretują te same zapisane
wyniki bramek oraz artefaktów. Polecenie `release build` kończy się kodem **0**
wyłącznie wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden
artefakt nie zawiódł, kodem **1** w przypadku błędu kontroli lub artefaktu oraz
kodem **2**, gdy kontroli brakuje lub nie zostały ukończone (w tym przy
`--skip-gates`, przekroczeniach limitu czasu oraz wymuszenie zakończonych
kontrolach). Błąd ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały
oraz wcześniejsze wyjątki budowania zachowują swoje zwykłe niezerowe kody
wyjścia.

Console oznacza niepomyślne budowanie statusem niepowodzenia, wyświetla
konkretną przyczynę dotyczącą bramki lub artefaktu i zachowuje identyfikator
wydania, manifest, logi oraz pojedyncze wyniki do celów diagnostycznych.
Pomyślne kontrole budowania nie autoryzują wdrożenia: przy wyborze wydania nadal
uruchamiana jest weryfikacja dopuszczenia miejsca docelowego, źródła, środowiska
uruchomieniowego, roli oraz cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to odrębne kwestie. Omnitron używa
systemu Git zamiast API dostawcy hostingu do inspekcji historii źródeł. GitHub,
GitLab, prywatne serwery, kopie lustrzane oraz lokalne repozytoria korzystają
z tego samego kontraktu. Repozytorium oficjalnego pakietu jest wartością domyślną
dostarczaną w jego metadanych, a nie wymaganiem platformy.

Domyślne ustawienia projektu przechowuj obok jego istniejących bramek wydania
w pliku `package.json` obszaru roboczego:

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

Pole `repository` wybiera właściwe źródło SDK. Pole `ref` jest opcjonalne:
pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej
gałęzi; pełna referencja `refs/tags/...` wymaga zgodności z tym tagiem. Jego
pominięcie nie oznacza domyślnego `main`. Konfiguracja jest odczytywana
z wybranego commitu projektu. Wybór przebiega w jednej ustalonej kolejności:
nadpisanie dla budowania, zatwierdzona sekcja `omnitron.framework`, a następnie
metadane repozytorium zablokowanego pakietu frameworka. Starsze pakiety bez
metadanych repozytorium używają repozytorium zadeklarowanego w pakiecie
mechanizmu budującego. Praca z powiązanym checkoutem korzysta z niego, chyba że
wybrano jawne źródło. Nieprawidłowa jawna konfiguracja kończy się błędem zamiast
cichego wyboru innego źródła.

Świadome nadpisanie dla pojedynczego budowania zastępuje ten wybór:

W Console lub przez RPC wybór innego repozytorium SDK albo przekazanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktualnej sesji
administratora oraz trwałego zapisu zamiaru w audycie przed rozpoczęciem
budowania. Skrypty źródłowe oraz ustawienia środowiska dla Git, menedżerów
pakietów lub interpreterów mogą wykonywać kod jako użytkownik systemu
operacyjnego kontrolera. Audyt zapisuje nazwy zmiennych środowiskowych, nigdy
ich wartości. Pusty obiekt zmiennych środowiskowych nie stanowi nadpisania.
Operatorzy nadal mogą budować zarejestrowane projekty z użyciem zatwierdzonych
ustawień źródła i istniejącego środowiska kontrolera. Lokalne CLI działa
z dotychczasowymi uprawnieniami użytkownika systemu operacyjnego, który je
uruchamia; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje oraz formularze przeglądarkowe mogą walidować to samo żądanie za
pomocą czystej funkcji `parseFrameworkSource` z modułu
`@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource`
i odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie
pobiera kodu ani nie nadaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło
SDK**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console raportują
wybrane repozytorium, referencję oraz dokładny commit w postępie budowania.
Nadpisania są zapisywane wraz z żądaniem budowania, a wynikowy manifest
zachowuje rozwiązane repozytorium, dokładny commit oraz ewentualną wymaganą
referencję. Console wyłącza możliwość nadpisań bez aktualnego dostępu
administratora lub gdy starszy kontroler nie zgłasza obsługi tej funkcji; takie
kontrolery zachowują swoje dotychczasowe zachowanie wyboru źródła. Poświadczenia
muszą pozostawać w agencie SSH lub narzędziu credential helper systemu Git;
adresy URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed
zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania
i klienta HTTP narzędzia pnpm. Czysty wybrany obszar roboczy dostarcza pliki
`pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza
poświadczenia, w tym polecenia `tokenHelper` dostępne wyłącznie dla użytkownika.
Rejestry dla zakresów (scope), opcje TLS oraz proxy podlegają tej samej
kolejności pierwszeństwa co zamrożona instalacja. Weryfikacja pobierania nigdy
nie wykonuje hooków cyklu życia pakietów ani hooków `.pnpmfile`. Oryginalne
skompresowane bajty muszą być zgodne z zatwierdzonym skrótem SHA-512, zanim ich
zawartość będzie mogła potwierdzić tożsamość pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja
źródeł odrzuca te nadpisania, ponieważ mogą one zmienić repozytorium poddawane
inspekcji. Wykonawca wydań dziedziczy zastane zmienne środowiskowe. Wewnętrzne
żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed
uruchomieniem procesu roboczego (worker); częściowe środowisko nie jest
traktowane jako odizolowane środowisko procesu. Pomocniki poświadczeń Git oraz
konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalny checkout Git zarejestrowanego projektu dostarcza wybrany commit; do
sklonowania tych lokalnych danych wejściowych nie jest wymagany dostępny serwis
hostingowy projektu. Jeśli commit SDK jest dostępny wyłącznie na maszynie
budującej, wskaż lokalne repozytorium SDK jawnie:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Mechanizm budujący nadal tworzy czyste klony, wykonuje zamrożoną instalację
i zadeklarowane bramki oraz weryfikuje zawartość archiwów. Wymagane są
przygotowane zależności lub dostępny rejestr; wybór lokalnego Git nie sprawia,
że brakujące pakiety staną się dostępne. Aby przeprowadzić budowanie w pełni
offline, najpierw przygotuj te zależności oraz wszelkie dane testowe dla
bramek.

Publikacja źródeł jest odrębną obserwacją rejestrowaną podczas budowania.
Lokalne repozytorium może stanowić prawidłowe źródło budowania bez publikacji
na zdalnym serwerze. Awaria sieci lub niedostępna historia przodków oznaczają
stan **niezweryfikowany**, a nie dowód na to, że commit nie został
opublikowany. Same buforowane zdalne gałęzie śledzące nie potwierdzają
publikacji. O tym, czy potwierdzona publikacja zdalna jest wymagana do
wdrożenia, decyduje polityka stosu `release.requireOnRemote`. Gdy jest pominięta
lub ustawiona na `false`, publikacja nie jest warunkiem wstępnym; wydanie nadal
musi spełniać wszystkie pozostałe wymagania. Jawne `true` pozostaje
egzekwowane, także w przypadku importowanych producentów. Nadpisania źródła nie
pomijają bramek, kontroli sum kontrolnych ani tej polityki. Stany te nigdy nie
wskazują, gdzie uruchomiona jest aplikacja. Praca offline wymaga dodatkowo, aby
wybrane źródła, zależności oraz zadeklarowane bramki były dostępne w tym
środowisku.

W Console sekcja **Wydania → Zbudowano za pomocą** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi
`--json` w CLI, aby sprawdzić zapisane wersje npm oraz skróty integralności.
Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela
wykonania oraz zgodnego środowiska docelowego Node. Jego aplikacyjne SDK
pozostaje dokładnie tym samym spakowanym grafem zidentyfikowanym przez
producenta; nie musi dzielić commitu SDK z właścicielem. Sama aktualizacja
backendu może pozostawić starszego właściciela odpowiedzialnego za aplikacje.

Dopuszczenie wydania uzyskuje natywne dowody za pośrednictwem tych samych
zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu
końcowego Netron co instalacja. Nie wnioskuje zgodności z publicznej wersji
demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Bieżąca
zdalna sonda zarządzanego właściciela obsługuje instalacje Linux systemd;
lokalna instalacja weryfikuje swojego rezydującego właściciela oraz natywny
plik wykonywalny na lokalnym hoście. Zmiana właściciela lub nadanych uprawnień
kontrolera unieważnia ten dowód. Niedostępny właściciel, niekompletne
środowisko docelowe lub sprzężony demon powodują odrzucenie jeszcze przed
jakąkolwiek migracją lub restartem aplikacji. Usuń wskazaną przyczynę
i powtórz sprawdzenie wydania; zmiana znacznika budowania nie potwierdza
zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. W przypadku powiązanych
źródeł flaga `--omni-commit` wybiera rewizję. W przypadku pakietów z rejestru
sprawdza ona dokładny commit już przypięty przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza statyczny pakiet dla środowiska bramy tego stosu.
Wdrożenie zachowuje katalogi budowania zamontowane przez uruchomione
i zatrzymane bramy, w tym starsze bramy montujące budowanie bezpośrednio.
Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego
budowania: pierwotne montowanie pozostaje chronione przed czyszczeniem w ramach
retencji. Otwarte karty przeglądarki zachowują dostęp do swoich zasobów
z hashem zawartości po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony budowania po sukcesie. Flaga
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` obszaru roboczego. Na
przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy oba skrypty istnieją. Każdy z nich uruchamia się kolejno poprzez `pnpm run`
z indywidualnym limitem czasu dla bramki (`1..1440` pełnych minut; niewymienione
bramki domyślnie otrzymują `120` minut, a każdy obiekt `GateOutcome` zapisuje
`timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu powodują
błąd dla podglądu oraz budowania, a mechanizm budujący ponownie weryfikuje
politykę bramek przypiętą w Git oraz treść skryptów przed każdą bramką.
Nieudany lub przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną jako
`not-run`. Stosuj jedną definicję bramek na obszar roboczy. Projekt
dostarczający jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz
`scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem sprawdź wyniki bramek oraz listę artefaktów. Manifest opisuje,
co zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął
dany stos.

## Zrozumienie różnicy między tym, co zbudowane, a tym, co działa {#understand-what-is-built-and-what-is-running}

Projekt posiada wiele stosów. Wydanie to zapisana kompilacja, którą można wdrożyć na kilku stosach; jej zbudowanie lub pobranie nie uruchamia żadnych aplikacji. Należy oddzielać od siebie następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zapisane wdrożenie | Najnowszy rekord audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i o jakiej porze |
| Migawka publikacji Git | Zapisany wynik publikacji źródeł z czasu kompilacji; nowe kompilacje odpytują zadeklarowane źródło origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** zawiera listę stosów projektu, ich rozmieszczenie, liczbę działających i skonfigurowanych aplikacji oraz ostatnie zapisane wdrożenie. Ten sam widok jest dostępny na stronach szczegółów wydania i stosu, a odnośniki do stosów i wydań łączą te widoki. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra projektu — nie jest to liczba aktywnych wdrożeń. Oznaczenie **Wysokie obciążenie hosta** odnotowuje pięciominutową średnią obciążenia hosta kompilującego przekraczającą liczbę jego rdzeni CPU w chwili zakończenia sprawdzeń; wyniki bramek pozostają odrębne.

Na przykład `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa wyłącznie zdalny stos. Historyczne wydanie widoczne obok `test` nie dowodzi, że te procesy nadal korzystają z tamtej kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele procesów raportują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, oryginalny skrót SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są przekazywane razem z każdą obserwacją procesu. Console wyświetla status **Zweryfikowano wydanie uruchomieniowe** wyłącznie wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące instancje równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt dopuszczony przy uruchomieniu; nie bada ono w sposób ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają stanem nieznanym, a nie zatrzymanym ani pustym. Potwierdzenia uruchomienia opierają się na zaufaniu do węzła, właściciela procesu oraz lokalnego systemu plików; nie są podpisanymi zdalnymi atestacjami chroniącymi przed przejętym hostem ani innym procesem działającym z uprawnieniami tego samego użytkownika systemu operacyjnego.

Właściciel procesu raportuje również bieżącą wartość `generation` aplikacji, niezależnie od pola `launchId` w potwierdzeniu. Wspólny czytnik wymaga zgodności tych wartości, jeśli właściciel dostarcza generację. Dotyczy to wątków roboczych, pul procesów oraz aplikacji złożonych wyłącznie z procesów roboczych, które nie mają jednego głównego PID; wartość `pid: null` nie oznacza, że taka aplikacja została zatrzymana. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna podmiana przed utworzeniem nowego procesu powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska loadera. Po ustabilizowaniu się składu właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie te konkretne, działające procesy potomne nadzorcy oraz procesy robocze puli, które były obserwowane przez cały czas tego sprawdzania. Zmieniony plik, nieudane dopuszczenie, brakujący proces roboczy lub równoległe zatrzymanie pozostawiają powód jawnie oznaczony jako **niezgłoszony**. Zwykła wymiana procesów roboczych może zatem odzyskać zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo zakończona zmiana rozmiaru puli może potwierdzić faktyczny skład; gotowość i żądana liczba procesów roboczych pozostają odrębnymi obserwacjami.

Nieaktualnej ani niepoprawnie sformułowanej generacji nie może uratować dodatni PID. Starsi właściciele bez obsługi generacji zachowują odczyt oparty na PID; aplikacje bez głównego PID pozostają **niezgłoszone**, dopóki zaktualizowany właściciel nie będzie mógł zaobserwować ich uruchomienia. Sama aktualizacja backendu nie jest w stanie odtworzyć brakujących dowodów. W stosach rozproszonych każda fizyczna replika ma własną generację i własne potwierdzenie; zagregowany wiersz nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie działające wyłącznie w trybie odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie sporządzić raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Wyjście JSON rozdziela `inventory`, `history` oraz przypisane do każdego stosu pole `runningRelease`. Starsze formaty JSON dla poleceń `list` i `show` zachowują pole `deployedOn` dla zgodności i określają jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub zawartość wdrożonych plików mogła ulec zmianie, użyj opcji **Sprawdź zainstalowane pliki** w wierszu Stan wdrożenia stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna dla użytkowników z uprawnieniami podglądu; nigdy nie uruchamia się podczas odpytywania statusu ani nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu startu i punktu wejścia, po czym oblicza skróty zachowanych archiwów oraz bieżącego pliku bootstrap. Kontroler dopasowuje sumę SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od wprowadzonych modyfikacji. Zmieniony plik bootstrap lub inna zgłoszona kompilacja frameworka otrzymuje status **zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań — wszyscy kandydaci pozostają widoczni jako wynik niejednoznaczny. Zgodny plik bootstrap stanowi jedynie częściową weryfikację wdrożonych plików; pozostałe pliki oraz kod załadowany do pamięci nie zostały w ten sposób potwierdzone. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany zachodzące podczas inspekcji pozostają jawnie zgłoszone zamiast dawać fałszywe dopasowanie. Wyjście JSON dodaje osobną kolekcję `installed` bez zmieniania `runningRelease`; wykrycie modyfikacji, niejednoznaczności lub niekompletna inspekcja również kończą się kodem wyjścia `2`.

Inspekcja ma określone limity: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście, a operacje dyskowe węzła mają limit 45 sekund. Stos sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i zgłasza wszystkie węzły pominięte z powodu budżetu czasu. Większe wdrożenia lub brakujące źródła wymagają osobnego postępowania wyjaśniającego dotyczącego integralności. Od użytkownika z uprawnieniami podglądu nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zapisane wdrożenie. **Git: zapisano publikację** oznacza, że manifest odnotował pozytywny wynik publikacji kodu źródłowego. **Git: źródło nieopublikowane** oznacza wynik negatywny, w tym źródło jawnie lokalne. **Git: niezweryfikowane** oznacza, że narzędzie budujące nie było w stanie potwierdzić publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie wykonywanie na localhost, stan przesłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego źródła origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację referencji śledzących zdalne repozytorium wykonaną przez wcześniejsze narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, należy ponownie uruchomić kompilację. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani możliwości wycofania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawnie oznaczoną niepewnością; nie jest wymagana dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API stosów i audytu, nie przygotowując zasobów, nie uruchamiając, nie zatrzymując ani nie wdrażając żadnych elementów.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` oraz `link:` są w profilu deweloperskim rozwiązywane względem przestrzeni roboczej projektu konsumenta, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla opublikowanych pakietów albo `omnitron sdk vendored` dla archiwów zapisanych w repozytorium.

Lokalna paczka zawiera pakiety przestrzeni roboczej oraz lokalne nadpisania archiwów `file:`. Pobiera z pnpm efektywne nadpisania, sprawdza nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w `BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum albo archiwum znajdujące się poza źródłową przestrzenią roboczą przerywa kompilację błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie weryfikowana przed ukończeniem paczki; zmiana archiwum podczas pakowania kończy kompilację błędem. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki blokad również wchodzą w skład pamięci podręcznej kompilacji aplikacji, w tym przy podmianach plików o tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co zależności przechodnie. Zachowywane są również nadpisania wersji z rejestru. Binaria specyficzne dla platformy są instalowane w środowisku docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń lokalne nadpisanie archiwum i przed wdrożeniem zweryfikuj czystą instalację.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z zapisanym przez wydawcę skrótem SHA-512. Przyjęte przesłanie, tag dystrybucyjny oraz archiwum tarball gotowe do pobrania mogą stać się widoczne w różnym czasie. Pobierz pakiet według nazwy i dokładnej wersji przy użyciu świeżej pamięci podręcznej, aby sprawdzić ten sam indeks co podczas instalacji. Jeśli ten odczyt zwróci błąd `ETARGET` po tym, jak npm przyjął przesłanie, zachowaj pierwotne potwierdzenie i ponów próbę odczytu w miarę aktualizacji indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów z sumą integralności z rejestru oraz z potwierdzeniem przygotowania (Omnitron 0.4.46 przypina Xec `0.13.11` oraz Kysera `0.10.8`). Gdy cała partia się zgadza, zaktualizuj jednocześnie manifesty i plik blokady. Każdy wyjątek dotyczący minimalnego wieku wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie kompilacje z osobnych, czystych kopii repozytorium przy użyciu tego samego pliku wykonywalnego Node, wersji pnpm i platformy docelowej. Porównaj środowisko uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów na docelowym środowisku uruchomieniowym. Aktywne rejestracje wydań nadal wskazują na swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu albo uruchom `omnitron --json stack progress <project> [stack]`. Każde uruchomienie zdalnego stosu przypisuje jeden identyfikator operacji do przygotowania środowiska i dostarczania artefaktów na wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące hosta i nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starsza wersja kontrolera może dostarczać raporty bez tożsamości przestrzeni roboczej — Console ukrywa je za jawną kontrolką. Użyj sekcji **Audyt**, aby sprawdzić zapisane uruchomienia, oraz sekcji **Wydania**, aby uzyskać dowody określające, jaki artefakt załadował dany proces.

## Walidacja połączonych kopii źródłowych {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą repozytorium Omnitron. Narzędzie budujące wydania odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacji mogą korzystać z tej samej walidacji przez przeznaczony wyłącznie dla Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza przestrzeni roboczej oraz układy wykraczające poza izolowany katalog kompilacji. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią repozytorium. Nie zastępuj tej walidacji limitem dozwolonych dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

Podczas weryfikacji poprzedniego pliku blokady zawierającego łatkę w trakcie pierwszego przejścia na rejestr zakresowy punkt wejścia `@omnitron-dev/omnitron/source-layout` eksportuje również funkcję `previousPrismLayout(lockfile, selector, digest)` (wymagającą dokładnego selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego szesnastkowego skrótu SHA-256 zgodnego z polem `patchedDependencies` w pliku blokady i z `patch_hash` każdego zrzutu Prism). Funkcje `readReleaseGraph` i `readFrameworkLayout` nadal odrzucają wszystkie lokalne łatki `@omnitron-dev/*` w wydaniach kandydujących.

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

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie potwierdza, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Implementację sond dostarcza projekt.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przekazać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zapisane niepowodzenie sondy pozostaje
niepowodzeniem; samo zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj pole `releaseStore` w konfiguracji demona i przechowuj jego poświadczenie
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja `pull` weryfikuje odebrane wydanie przed udostępnieniem go lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair`
ponownie zapisuje obiekty, gdy magazyn okaże się uszkodzony; jest to jawna operacja naprawcza.

### Prywatny serwer S3 na węźle budującym {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budujące na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy maszyny budujące mogą się z nim łączyć bezpośrednio. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej (loopback) skonfiguruj węzeł budujący na hoście pamięci masowej z lokalnym punktem końcowym. Na pozostałych węzłach budujących dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa narzędzia Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania oraz Konsola korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje jedynie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu za pomocą pola `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk klucza serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisu do obiektów jego projektu, a kontom odczytu przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom polecenie `omnitron release preflight` albo otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta kontrola odczytuje konfigurację. Potwierdź rzeczywiste dostarczenie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks w S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, chyba że trasa jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wystaw niezależne poświadczenia z prawem zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisu uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Tożsamość administracyjną przechowuj na hoście pamięci masowej. Zweryfikuj dostęp na syntetycznym wydaniu przed przypisaniem profilu roboczego. Próba zapisu z konta odczytu musi się nie powieść, próba zapisu z węzła budującego do prefiksu innego projektu musi się nie powieść, a anonimowe żądanie GET dla znanego indeksu musi zakończyć się niepowodzeniem. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać ustawień `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Uniksa i przekierowanie odwrotne, przekierowanie agenta, przekierowanie X11 oraz przydzielanie PTY. Wystaw osobny klucz dla każdego węzła i zapewnij kontu prawo odczytu autoryzowanych kluczy publicznych. Potwierdź efektywną politykę zwracaną przez `sshd -T -C` oraz przetestuj dozwolone i odrzucane miejsce docelowe. Przechowuj poświadczenia SSH i poświadczenia S3 w odpowiednich skarbcach węzłów.

Sprawdź status wsparcia bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisanymi stopkami (unsigned-trailer) w warunkach opisanych w komunikacie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Komunikat bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odzyskiwania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie `prune` informuje, co zostałoby usunięte. Przez RPC (`OmnitronRelease.prune`)
oraz w Konsoli w sekcji **Wydania → Oczyszczanie** usunięcie wymaga 64-znakowego
szesnastkowego skrótu `review` zwróconego przez podgląd (starsza opcja `apply: true`
jest odrzucana) i obsługuje ograniczanie zakresu do wybranego projektu. Oczyszczanie
z zastosowaniem zmian chroni wydania wskazane w najnowszych rekordach wdrożeń oraz
aktywnych wyborach stosów (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease`, a także dowody po stronie workerów
lub konsumentów). Jeśli ta historia jest niedostępna lub zapisane wydanie nie ma
tożsamości, zwykłe oczyszczanie z zastosowaniem zmian odmawia wykonania operacji. Ta
ochrona nie potwierdza bieżącej tożsamości procesu; jawnie zachowuj artefakty
odzyskiwania i przed usunięciem zbadaj wdrożenia wykonane poza standardowym procesem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia do obsługi kont należą do
repozytorium aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń
oraz adresy kontenerów.

Środowisko kontenerów korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z zarejestrowanej nazwy projektu, zapisanej wielkimi literami, ze znakami
interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają rzeczywistego
prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje więc zmienną
`SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia serwer/CLI: nie dołączaj go do paczek przeglądarkowych
i pozwól demonowi przechowywać poświadczenia transportowe w swoim skarbcu.
Standardowe CLI oraz potoki w Konsoli pozostają interfejsem do uruchamiania
i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się powodzeniem po samym przygotowaniu kompilacji.
Aby stwierdzić, czy aktywował również docelową aplikację, sprawdź osobno zapisany
cel oraz potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy było to przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia zero i końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` oraz pasujące pole `deployment`. |

Użyj funkcji `checkedDeploymentCatalog` na dwóch pierwszych wynikach wykrywania
z ograniczonym zakresem. Odrzuca ona niepowiązane wiersze ze starszych kontrolerów,
które ignorują zakres. Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić
bieżący stan procesu, przejdź do sekcji
[uruchomionego wydania](#understand-what-is-built-and-what-is-running).

## Spis poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlenie artefaktów kontrolera i zapisanej historii wdrożeń |
| `omnitron release status <project>` | Obserwacja rozmieszczenia stosu, stanu procesu oraz osobnej historii wdrożeń |
| `omnitron release show <id>` | Inspekcja commitów, bramek i artefaktów |
| `omnitron release attest <id>` | Zapis wyników sond dla stosu |
| `omnitron release push <id>` | Przesłanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub zastosowanie zasad retencji |

Użyj flagi `--help` dla dowolnego polecenia, aby wyświetlić pełny zestaw jego opcji.

## Przygotowanie bez uszkadzania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego przez
wersję pakietu i skrót artefaktu. Ponowna instalacja tej samej wersji pakietu
nie czyści aktualnie działającego katalogu. Nieudany transfer, błąd walidacji
archiwum lub niezaliczona weryfikacja celu pozostawiają istniejące pliki aplikacji
na miejscu. Zweryfikowane wydania nigdy nie instalują pakietów po dostarczeniu.
Jawna starsza ścieżka pakietu deweloperskiego ma oddzielne kontrole instalacji
i silnika; nie stanowi ona ścieżki awaryjnej dla odrzuconego zweryfikowanego
wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK i ładunek aplikacji,
tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie z
fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela jest
odrzucane nawet wtedy, gdy bajty jego SDK są identyczne. Przygotowanie nie
wykonuje żadnego modułu aplikacji. Zainstalowany wpis musi przejść weryfikację
potwierdzenia przed introspekcją startową lub uruchomieniem skryptu; brakujące
lub zmodyfikowane potwierdzenie nie może po cichu przekształcić go w aplikację
deweloperską.

W przypadku każdego węzła wszystkie wybrane artefakty muszą się pomyślnie
zainstalować i zmigrować przed opublikowaniem nowych definicji startowych.
Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym
węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogą być już
zatwierdzone: nie jest to transakcja obejmująca bazy danych aplikacji. Stosuj
wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz
danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje
ścieżki wydań jawnego kontraktu aktualizacji hosta, pozostawiając jego hooki,
oraz zapisuje prywatne pliki startowe przez atomową podmianę plików. Prywatna
migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji
po awarii publikacji lub rejestracji. Publikacja obejmująca wiele plików może
zostać przerwana; wstępna kontrola aktualizacji hosta odrzuca niespójną
konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy
zostały wycofane; sprawdź stan zdrowia aplikacji i wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta, zarejestrowana kopia robocza musi pozostać na rewizji A,
podczas gdy jej opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej
operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji
`builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA commitu A. Bieżąca gałąź w kopii roboczej, jej lokalna referencja oraz HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA commitu B — innego commitu będącego potomkiem A. Lokalna referencja śledząca gałąź zdalną i gałąź ogłaszana przez repozytorium zdalne muszą obie wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Wydawca (issuer) buduje czystą migawkę ze zweryfikowanej referencji śledzącej,
pozostawiając zarejestrowaną kopię roboczą i jej zależności bez zmian. Zmiana
którejkolwiek rewizji lub repozytorium zdalnego przed wysłaniem operacji
blokuje aktualizację. Zachowaj tę samą politykę na potrzeby przeglądu,
przygotowania, aktywacji oraz uzgodnienia stanu po utraconej odpowiedzi.
Późniejsza zmiana gałęzi nie wykaże, czy wysłana operacja została wykonana.
Przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza flagę `--watch`. Pomiń pole `publishedSource`, aby śledzić
lokalną gałąź. W przypadku przekazania backendu (handoff) osobno zweryfikuj
wszelkie [historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, budowanie u wydawcy i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie selektywnych testów:** sprawdź przed rozpoczęciem
  budowania, które bramki testowe zostaną uruchomione dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego parametru `--test-scope <digest>` wiąże budowanie z
  tym dokładnie wyborem; zwróć uwagę, że płytkie klony bez historii dla
  `--test-base` nie są w stanie udowodnić zbioru testów objętych zmianami).
  Projekty implementujące selektywne bramki udostępniają
  `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta mogą
  również wymuszać `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Budowanie u wydawcy i pakiety rejestru offline:** deleguj budowanie wydania
  do wcześniej zarejestrowanego węzła wydawcy poleceniem
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (lub sprawdź plan budowania za pomocą
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku budowania na wydawcy Linux x64 bez aktywnego dostępu do rejestru
  przekaż zweryfikowany mirror offline przez
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:**
  funkcja `inspectReleaseArtifact` weryfikuje `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych kompilacji webowych oraz `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja SDK dołączonego lokalnie (vendored) i przygotowanie do wycofania:**
  dołącz czystą rewizję Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zastosuj ją za pomocą
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru
  przygotuj jego migawkę do wycofania poleceniem
  `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiegać błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty
podczas kolejnych wdrożeń frontendu, zachowuj wcześniejsze zasoby z hashem w
niezmiennej puli zasobów na hoście pod ścieżką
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
SHA-256 dla całego katalogu. Publikacja odrzuca kolizje adresów URL o różnej
zawartości bajtowej, zapisuje trwały oczekujący manifest na potrzeby odzyskiwania
po awarii i zwraca prawdziwe odpowiedzi `404` z nagłówkiem
`Cache-Control: no-store` dla brakujących zasobów (nigdy nie zwraca zastępczego
pliku HTML aplikacji SPA). Skrypty wdrożeniowe po stronie serwera mogą korzystać
z `RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela),
`immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets`
(`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy podczas obsługi ruchu przez starą wersję {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj przygotowania (staging) podczas
**pierwszego** dostarczenia plików (Files). Ze zbudowanej kopii roboczej
kontrolera ze zweryfikowaną polityką aplikacji zatrzymaj się na etapie
przygotowania, aby sprawdzić wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy oryginalna wersja nadal
działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe.
Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz
przejrzane drzewa źródłowe i docelowe. Powrót sprawdza również wybraną
generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą
obsługiwać flagę `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway`
przy pierwszym przygotowaniu. W zamontowanym drzewie może się zmienić tylko
jeden zwykły plik `lua/<name>.lua` z uprawnieniami `0644`. Katalog musi
pozostać zamontowany w trybie tylko do odczytu w tym samym kontenerze bramy.

Podczas zachowanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i po walidacji zezwala na jedno przeładowanie. Musi zaobserwować
stabilne procesy robocze zastępujące poprzednie pod tym samym procesem głównym
(master). Blokada konserwacyjna bramy (fencing) używa operacji compare-and-set
w Lua w Redisie na kluczach wdrożenia i komunikatu, a aktualizacje hosta oraz
wdrożenia aplikacji weryfikują ścieżki `/` i `/api/main/health` (wymagając
odpowiedzi JSON `status: "online"` i odrzucając zastępczy plik HTML aplikacji
SPA) w ramach jednej generacji bramy i tokenu sondy. Wysyłanie wdrożeń aplikacji
korzysta z `OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe
liczniki prób kontrolera, aby przerwane wysłanie można było bezpiecznie
jednokrotnie wznowić, wymagając 3 świeżych poprawnych obserwacji stanu zdrowia
w odstępie co najmniej 5 sekund oraz weryfikując `builder.sdk` i uchwyty puli
procesów roboczych); nienadzorowane wdrożenia na Linuksie można również
uruchamiać za pomocą `pnpm exec xec update deploy <policy>`. Jeśli brakuje
odpowiedzi lub procesy robocze odbiegają od oczekiwanego stanu, zachowaj obie
kompilacje, zapis zatrzymania oraz dziennik odbiorcy. Uzgodnij operację przed
podjęciem kolejnego działania. Nie powtarzaj przeładowania.

Jeśli wysłanie plików do bramy bezpośredniej zostanie odrzucone przed
publikacją, CLI odbiorcy kończy działanie z kodem `GATEWAY_UPLOAD_REFUSED` i
zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani
działających aplikacji. Kontroler oraz CLI odbiorcy mogą przejrzeć pojedynczą
ponowną próbę obejmującą wyłącznie pliki statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń flagi `--stage-direct-gateway` i `--stage-gateway-lua` podczas przeglądu
oraz ponownej próby; Xec odzyskuje pierwotne dane wejściowe stagingu z
dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie, oba
zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowody
odrzucenia (protokół 1 sprawdza pojedynczy nienaruszony odrzucony transfer
odpowiadający rozmiarowi i skrótowi SHA-256 archiwum; protokół 2 weryfikuje
typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo
statyczne, bez ponownej instalacji aplikacji, przełączania selektora ani
przeładowywania bramy.

Dla lokalnego stosu z drzewa roboczego z zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć pojedynczą lokalną zmianę `lua/*.lua` względem commitów Git oraz
aktywnych zamontowanych plików. Po zimnym starcie na wyłączonym lokalnym stosie
bez aktywnego monitora infrastruktury najpierw sprawdź zachowane kontenery
poleceniem `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`
(które ustawia `coldGateway: true` i wymaga jawnego `--review <digest>`, aby
zapisać `retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy utrzymuje aplikacje zatrzymane (`savedStart: null`,
`launch: "separate-review-required"`) i nie upoważnia do uruchomienia,
aktualizacji SDK, wykonania kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne publiczne
zasoby. Wybierz jeden identyfikator węzła lub flagę `--local` i przekaż
`--request` z właścicielem oraz przypiętymi inwentarzami źródłowymi.
Potwierdzenie zawiera informacje o dodanych i ponownie użytych plikach. Dzięki
temu stare fragmenty (chunki) z hashem mogą pozostać dostępne dla przeglądarek
podczas przełączenia.

Protokół wdrożeniowy wykorzystuje ukryte polecenia odbiorcy uruchamiane na
zarejestrowanym koncie usługowym z prywatnymi deskryptorami archiwum o
uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz
sprawdzaniem tożsamości deskryptora przed publikacją:
`omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa aplikacji
i dowód własności, `omnitron fleet probe-static` sprawdza konto usługowe oraz
prywatny katalog blokad, `omnitron fleet receive-static` przesyła strumieniowo
i waliduje archiwum przez stdin, `omnitron fleet review-static` kontroluje
dowody odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static`
sprawdza lub przełącza bezpośredni selektor, a `omnitron fleet gateway-operation`
obsługuje zatwierdzoną publikację. Uruchamiaj przejrzany przepływ wdrożeniowy
zamiast wywoływać te procesy robocze ręcznie. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.46/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL wymagających przygotowania
kompatybilnego wydania powrotnego dla tego samego SDK (`xec recovery-handlers`),
weryfikacji historycznych programów migracyjnych z rejestru
(`reviewRegistryCliRelease`) oraz koordynacji zarejestrowanego właściciela
danych PostgreSQL (`xec migrate-release`) zobacz
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktualnie obsługiwany
inwentarz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku.
Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie
kontroli wstępnej jeszcze przed zatrzymaniem demona. Rzeczywisty plik
wykonywalny Node uruchomionego przez fork demona jest przechwytywany i ponownie
używany podczas kontrolowanego restartu, bez zmiany globalnego dowiązania Node
na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska
uruchomieniowego jednostki. Po przywróceniu muszą przejść kontrole stanu
zdrowia specyficzne dla aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4.
Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez
wdrożenie. Podczas aktualizacji hosta uruchamiającego inne oprogramowanie
sprawdź zgodność wersji silnika aplikacji i użyj jawnie ograniczonej
konfiguracji środowiska uruchomieniowego lub nadzorcy procesów (supervisor).
