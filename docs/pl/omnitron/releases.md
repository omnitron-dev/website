---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "c3fba497bf794aaa"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego aplikacji. Kompilacja odbywa się w czystych klonach repozytorium i zapisuje wyniki bramek jakości, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Udostępnij runnerowi kompilacji oddzielne uprawnienia do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź dokładne wersje platformy w katalogu pnpm oraz w wynikowym pliku lockfile rejestru. Jeśli masz lokalną kopię roboczą frameworka, `omnitron sdk init` przygotowuje niewielki hook pnpm dla repozytorium konsumenckiego. Zatwierdź ten hook oraz zaktualizowany plik lockfile. Przed przełączeniem zainstalowanych zależności zatrzymaj aplikacje uruchomione z drzewa roboczego. Z poziomu przestrzeni roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we wszystkich importerach przestrzeni roboczej. Prywatny profil w `.omnitron/dev-sdk` dostarcza lokalne nadpisania i blokadę pnpm dla zwykłych instalacji, poleceń testowych oraz środowisk IDE. Pozostaw polecenie uruchomione podczas edycji platformy. Obserwuje ono zmiany w kodzie, czeka na pomyślne kompilacje, a następnie odświeża dotknięte działające aplikacje, których polityka obserwowania jest włączona we wskazanym stosie lokalnym. Frontend Vite może serwować zbudowane moduły wybranych pakietów przez swoją zwykłą ścieżkę HMR. Pomiń `--stack`, aby samodzielnie zarządzać przeładowywaniem aplikacji. Użyj `--no-watch`, aby zainstalować profil osobno. Pracę wznowisz poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany, ale proces obserwatora działa na pierwszym planie: kończy działanie po zamknięciu tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki kompilacji w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest oddzielona od kopii zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić dokładnie poprzednie bajty SDK bez ponownej kompilacji ani kolejnego rozwiązywania zależności. Umieść pamięć podręczną na wolumenie deweloperskim z wystarczającą ilością miejsca na zgłoszoną liczbę zachowanych bajtów. Jawna jednorazowa ponowna kompilacja lub uruchomienie po przeglądzie również zachowują kopię odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięć podręczną Turbo nadal może zastąpić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy oraz czas trwania zakończonej fazy wraz z łącznym czasem działania. Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie. Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania. Podana wartość w MiB obejmuje zależności oraz wygenerowane wyniki.

Odczyty plików, sprawdzenia wejść oraz niezależne kopie działają z ograniczoną współbieżnością. Dowód zapisuje zawartość, tryby uprawnień oraz dowiązania symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie, wszystkie aktywne operacje zapisu kończą się przed usunięciem prywatnego katalogu tymczasowego. Odzyskiwanie odrzuca zewnętrzne zmiany albo przerwany zapis, dla którego nie można ustalić właściciela. Przed odzyskiwaniem zatrzymaj procesy korzystające z plików źródłowych; przekroczenie limitu czasu nie jest dowodem, że poprzedni proces zapisu się zatrzymał.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego skrót obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i żąda jednego uruchomienia dla tego zatrzymania. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź zostanie utracona, sprawdź zgłoszony stan przed ponowną próbą. Aplikacje zarządzające własnym HMR (`watch: false`) są raportowane osobno. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie po przeglądzie.

`omnitron --json sdk status` raportuje aktywne pochodzenie i liczbę zweryfikowanych importów. Dodaj `--stack dev`, aby porównać istniejące potwierdzenia z bieżącymi generacjami właściciela. Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów i przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego wejścia podczas budowania wydań. W przypadku wydania typu vendored podaj pełną rewizję frameworka za pomocą `--omni-commit` i repozytorium źródłowe potrzebne do odtworzenia kompilacji. Builder sprawdza archiwa przed instalacją projektu. Jeśli przełączanie dystrybucji zostało przerwane, użyj `omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje `omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii repozytorium, a następnie stosuje deklaracje z pliku ekosystemu, nadając im pierwszeństwo w przypadku kolizji nazw. Wybór artefaktów, programy migracji bazy danych oraz statyczne pliki bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik stosów przerywa kompilację.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe repozytorium dla wybranego commita i odczytuje tę konfigurację z zarejestrowanej ścieżki. Zaczynając od tego miejsca, wyszukuje najbliższy zatwierdzony plik `pnpm-lock.yaml` aż do katalogu głównego repozytorium. Katalog tego pliku lockfile odpowiada za instalację zależności, kompilacje w przestrzeni roboczej oraz bramki jakości. Zagnieżdżona konfiguracja może współdzielić plik lockfile monorepo. Manifest zapisuje jej ścieżkę względną w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji rozruchowej. Podczas pakowania builder rozwiązuje jego publiczny punkt wejścia wewnątrz grafu zainstalowanej aplikacji. Zależność Titan dostarczana wyłącznie przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tego sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych plików lockfile i przypiętego w nich menedżera pakietów. Znacznik czasu kompilacji w czystym pakiecie frameworka to czas commita; rekord wydania zapisuje faktyczny czas wykonania kompilacji. Eksport kodu źródłowego bez metadanych Git może podać wartość `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych jako znacznik czasu kompilacji. CI porównuje sumy SHA-256 dwóch niezależnie skompilowanych i spakowanych archiwów oraz sprawdza, czy zmiana zawartości pliku lub uprawnienia do wykonywania zmienia skrót.

Identyczne skróty archiwów identyfikują dostarczone bajty. Same w sobie nie identyfikują one działającego procesu ani nie dowodzą, że zależności natywne zbudowane dla macOS zadziałają na systemie Linux. Podczas sprawdzania stosu używaj potwierdzenia uruchomienia oraz środowiska uruchomieniowego na maszynie docelowej.

### Wybór magazynu kompilacji {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów i czyszczenie korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania są przechowywane w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną w środowisku zarówno kontrolera, jak i CLI, aby umieścić kopie źródłowe, zainstalowane zależności kompilacji, logi i artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do kompilacji. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi być ścieżką bezwzględną i już istnieć. Niedostępny dysk powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej ścieżki montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki kompilacji używają unikalnego prywatnego katalogu w systemowym katalogu tymczasowym (`TMPDIR` na macOS/Linux, `TEMP`/`TMP` na Windows). Każdy proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd i anulowanie powodują jego usunięcie. Nagłe zakończenie procesu kompilacji może pozostawić dane robocze. Utrzymuj krótką ścieżkę katalogu tymczasowego, gdy testy tworzą gniazda Unix. Opcja `--keep-source` zachowuje kopie źródłowe, ale nie pliki tymczasowe.

Wybór magazynu należy do hosta. Nadpisania środowiska dla pojedynczej kompilacji nie mogą zmieniać tych ścieżek. Zmiana katalogu na dysku nie migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz skoordynuj wszelkie przenosiny z aktywnymi kompilacjami i wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie poprzez swoją zwykłą, poddaną przeglądowi aktywację.

### Kwalifikacja oddzielnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii repozytorium przy użyciu docelowej wersji Node i wersji pnpm przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu `node_modules` innej kopii współdzieli również stan przestrzeni roboczej i dowiązania tamtej kopii; same zgodne pliki lockfile nie czynią z niego instalacji bieżącej kopii. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure) menedżera pakietów. W świeżej kopii uruchom normalnie zadeklarowane sprawdzenia projektu:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj opcji `--offline` do instalacji, gdy magazyn zawiera już każdy wymagany pakiet. Brakujący pakiet oznacza niespełniony warunek wstępny. Zachowaj plik lockfile, sprawdzanie integralności archiwów i dozwolone skrypty kompilacji w nienaruszonym stanie. Bezpośrednie uruchomienie docelowego pliku binarnego testów może pomóc w diagnozie błędu, ale nie dowodzi, że normalny punkt wejścia menedżera pakietów zakończył się powodzeniem. Zależności natywne muszą odpowiadać wybranej wersji Node, systemowi operacyjnemu oraz architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia. Na potrzeby wydania zatwierdź docelowy kod źródłowy i użyj istniejącego buildera. Tworzy on świeże klony, instaluje zależności z zamrożonego pliku lockfile oraz zapisuje zadeklarowane bramki jakości i artefakty. W przypadku archiwów frameworka typu vendored podaj ich pełną rewizję źródłową i zawierające ją lokalne repozytorium; builder odtwarza i weryfikuje ich bajty. Odtworzenie wykonuje zadeklarowane polecenie frameworka `pnpm run build`, włącznie z wszelkimi pomocniczymi krokami generowania i tworzenia deklaracji, przy wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje go częściową listą zadań. Wynik musi być zgodny z sumą SHA-512 każdego zatwierdzonego archiwum przed instalacją aplikacji i uruchomieniem bramek jakości. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga operacji push.

Bieżące kompilacje pakietów SDK rozwiązują kompilator z pliku lockfile przestrzeni roboczej. W przypadku starszego SDK utrzymuj narzędzia kompilacji wymagane przez tę rewizję w zmiennej `PATH` odizolowanego buildera. Jeśli jej skrypty kompilacji wywołują `npx`, dołącz CLI npm dostarczane z przypiętą dystrybucją Node.js. Uruchom zadeklarowaną kompilację pakietu w tym samym obrazie, z tą samą zmienną `PATH` i polityką sieciową, przed kwalifikacją pełnego wydania. Potwierdzenie pełnej kompilacji identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje i wyniki kwalifikacji oddzielnie od rejestru działającego kontrolera. Utwórz świeży katalog dla tej próby, pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający `omnitron.config.ts`, który może być zagnieżdżony w monorepo. Zadeklaruj bramki jakości przez `omnitron.release.gates` w pliku `package.json` przestrzeni roboczej albo w istniejącym pliku `scripts/gates.mjs`, ale nigdy w obu naraz. Bez żadnego z nich manifest zapisuje `not-run`; sam artefakt nie jest dowodem przejścia testów. `OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je osobno dla sprawdzeń projektu.

### Zachowaj semantykę rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany z jego
zamrożonego pliku blokady. Ponowne użycie kompilacji oblicza skrót efektywnych
reguł nadpisywania pnpm, ich kolejności oraz zawartości lokalnych archiwów
nadpisujących. Pliki kwalifikowane wersją, aliasy, selektory specyficzne dla
rodzica i usuwanie zależności współtworzą więc tę samą tożsamość kompilacji bez
konwersji na reguły innego menedżera pakietów. Zmiana bajtów archiwum pod tą
samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza repozytorium
w innej ścieżce tymczasowej tego nie robi. Lokalne archiwa nadpisujące muszą
pozostawać wewnątrz wybranego obszaru roboczego i zachować swoje zweryfikowane
bajty.

Pakiet źródłowy instalowalny przez npm jest innym wynikiem budowania. Jego
obsługiwane formy nadpisywania są węższe. W szczególności zapis `parent>child`
w pnpm wskazuje bezpośredniego potomka, natomiast zagnieżdżone nadpisanie w npm
obejmuje także głębszych potomków. Omnitron odmawia wykonania nieobsługiwanej
konwersji zamiast rozszerzać jej działanie. Lokalne archiwa kwalifikowane wersją
również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Pakuje ona zweryfikowany, zainstalowany graf dla wybranego celu. Nie łagodzi
kontroli dopuszczenia źródeł, pliku blokady, archiwów ani środowiska
uruchomieniowego. Zobacz natywną
[semantykę nadpisywania pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisywania pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddziel tożsamość repozytorium od danych uwierzytelniających {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznymi informacjami o pochodzeniu kompilacji
w CLI, Console oraz eksportowanych manifestach. Do uwierzytelniania używaj
mechanizmu Git credential helper lub agenta SSH. Kompilacje wydań odrzucają
zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania
lub fragmenty przed sklonowaniem albo zapisaniem tych adresów. Zwykłe nazwy
użytkowników SSH i lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub błędnie sformułowany manifest jest zgłaszany jako
**nieprawidłowy manifest** z bezpiecznym powodem odmowy; nie jest prezentowany
jako nieukończona kompilacja. Katalog nie ujawnia jego surowych metadanych, w tym
osadzonych manifestów producenta. Kontrola dopuszczenia sprawdza te same
tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany oryginalny
manifest lub utwórz nowe wydanie ze zdalnym adresem bez danych
uwierzytelniających; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację w kontrolerze z poziomu CLI lub widoku
**Wydania → Zbuduj** w Console. Oba sposoby wysyłają żądanie do tej samej
usługi Netron. Zwrócony identyfikator zadania identyfikuje tę pracę u wszystkich
klientów. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane
narzędzia, sloty budowania i obsługę publikacji. Okno dialogowe budowania
w Console odczytuje te same możliwości i uwzględnia starsze kontrolery
z jednym wyłącznym mechanizmem budowania. Różne projekty mogą być budowane
równolegle. Zduplikowane zgłoszenie zostaje odrzucone ze wskazaniem
istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić lub
anulować zadanie. Kontroler uruchamia domyślnie maksymalnie dwie kompilacje
albo jedną na maszynie budującej z pojedynczym CPU. Ustaw
`releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU,
pamięci, dysku i usług testowych. Kolejne projekty czekają w kolejności
zgłoszenia. Anulowanie zadania w kolejce usuwa je przed instalacją lub
wykonaniem. Każde działające zadanie ma własny katalog źródeł, logi, grupy
procesów i sygnał anulowania.

Zadania w kolejce i uruchomione pojawiają się w widoku **Wydania** projektu.
Globalny obszar roboczy wyświetla aktywne zadania ze wszystkich projektów.
Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą przeglądać jego
postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora.
Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości.
Po restarcie kontrolera końcowy manifest odtwarza wynik. Nieukończone zadanie
jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby je
ponowić, utwórz nowe zgłoszenie.

#### Wdróż zakwalifikowane wydanie {#deploy-a-qualified-release}

Buduj na maszynie zgodnej ze środowiskiem docelowym wykonania, w tym pod
względem pliku wykonywalnego Node, ABI oraz libc. Pierwszoplanowy punkt wejścia
`release build` obsługuje odizolowane maszyny budujące CI bez działającego
kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi
zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest
publikowany dopiero po przesłaniu wszystkich bajtów. Obecne komponenty zapisujące
adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2
za pomocą warunkowego żądania S3 PUT. Równolegle działający wydawcy z różnymi
kompilacjami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego ładunku.
Równoległe pomiary tej samej kompilacji są scalane z bieżącym indeksem.
Czytniki weryfikują każdy ładunek i manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające
z niego dane przed włączeniem zapisów w formacie 2. Obecne czytniki akceptują
również format 1. Niezmieniony starszy indeks pozostaje w formacie 1.
Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną
migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego
lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz
silne znaczniki ETag.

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

Widok **Wydania → Zbuduj wydanie** oferuje opcję **Opublikuj zweryfikowaną
kompilację we współdzielonym magazynie**, gdy kontroler ogłasza skonfigurowany
cel publikacji. Obaj klienci zlecają to samo zadanie. Publikacja rozpoczyna się
po przejściu wszystkich bramek i zbudowaniu wymaganych artefaktów. Końcowe
potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź,
sprawdź zadanie i użyj `release push <id>`, aby uzgodnić stan ukończonej
kompilacji. Odizolowana maszyna budująca nadal może uruchomić kompilację na
pierwszym planie i opublikować swój sprawdzony katalog poleceniem
`release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu akceptują wybór
z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie jest
wykonywane w trybie tylko do odczytu. Przycisk **Pobierz i zweryfikuj**
przesyła brakujące wydanie do katalogu kontrolera i powtarza kontrolę
dopuszczenia celu. Przygotowanie wstępnie umieszcza także zainstalowane archiwa
dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego
wydania współdzielą pobieranie. Niekompletny lokalny katalog pozostaje
nienaruszony do dalszej analizy. Jawne wywołanie `stack start --release` może
samo pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie
korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się
obserwacje węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno
dialogowe pozwala otworzyć stos, gdy wykonanie wciąż trwa. Ukończony transfer
ani niedostępny strumień postępu nie przesądzają o zakończeniu uruchomienia. Po
wdrożeniu sprawdź potwierdzenia uruchomienia i gotowość aplikacji. Wycofanie
wykorzystuje poprzednie zweryfikowane wydanie poprzez te same operacje
dopuszczenia i uruchomienia. Sprawdź zgodność bazy danych i zachowaj punkt
odzyskiwania właściwy dla stosu, gdy migracja zmienia utrwalone dane.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych
węzłach projekty wdrażają się niezależnie. Niezmienne wdrożenia czekają do
pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw
`settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji
stosu. Wartość zero natychmiast zgłasza kolizję. `stack progress` oraz widok
wdrożenia w Console pokazują zajęty węzeł i stos, który go utrzymuje. Pozostałe
uzyskane węzły są zwalniane na czas oczekiwania. Pierwszą mutację po kolizji
poprzedza nowa kontrola dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga
inspekcji. Wszystkie węzły docelowe muszą być osiągalne, aby uzyskać ich
dzierżawy dla niezmiennego wdrożenia.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze
awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdź pochodzenie migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git będący jego właścicielem w polu
`artifacts[].packageSource`. Mapa `migrations` wskazuje śledzone pliki
migracji; `migrationPrograms` wskazuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają słowa `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt Git blob i skrót
SHA-256, a także ścieżkę skompilowaną i skrót SHA-256 z faktycznie spakowanego
domknięcia. Mechanizm budowania stosuje tę samą własność bazy danych i te same
nadpisania stosu co wdrożenie. Z flagą `--for <stack>` zapisuje deklaracje tego
stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca sprzeczne
powiązania. Weryfikuje fizyczne pliki i zatwierdzone bajty źródłowe bez
wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego importowanego pliku źródłowego. Rejestr
może ulec zmianie przy dodaniu migracji; jego odcisk palca jest oddzielony od
niezmiennej mapy plików migracji. Współdzielony runner Kysera nadal odpowiada
za porównywanie treści zastosowanych migracji z historią bazy danych.
Zaimportowane aplikacje zachowują rekordy producenta. Brakujące rekordy
w starszym artefakcie oznaczają stan **nieznany**, a pusta mapa plików migracji
nie dowodzi braku programów migracji.

### Sprawdź archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą w trybie offline sprawdzić skompilowane moduły, natywne pliki
binarne lub zasoby statyczne:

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
pierwotnego producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót
SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za pomocą
`releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel inny niż maszyna wykonująca
inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani
nie zapisuje instalacji. Żądane pliki muszą być fizycznymi, zwykłymi elementami
archiwum. Obliczanie skrótów odbywa się strumieniowo; opcja `includeContents`
pozwala dołączyć najwyżej 4 MiB na plik i 16 MiB na żądanie. Oprócz punktu
startowego uruchomienia można zażądać maksymalnie 64 plików. Prywatne kopie
robocze są usuwane zarówno po sukcesie, jak i po błędzie. Nadal obowiązują
istniejące limity zasobów weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnienia do
wdrożenia, zaliczenia bramek wydania, zachowania aplikacji czy bezpieczeństwa
migracji. Starsze archiwum bez zapisanego skompilowanego punktu startowego,
domknięcia lub celu zostaje odrzucone. Współdzielony loader weryfikuje
wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony sąsiedni
artefakt również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności rówieśnicze (peer dependencies).
Zbuduj je dla docelowego systemu operacyjnego, architektury, pliku binarnego Node oraz biblioteki libc.
Polecenie `omnitron release show <release>` i sekcja **Wydania → Zbudowano przy użyciu**
wyświetlają ten cel. Starsze manifesty wyświetlają *Cel nie został zapisany*.
Wyjście w formacie JSON zawiera również skrót (digest) pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego pełnego SDK oraz adaptera rozruchowego (bootstrap).
Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf zależności:
bajty pakietów, zależności rówieśnicze (peer dependencies), zależności opcjonalne
oraz tożsamości modułów pozostają takie, jakie zostały przyjęte podczas budowania.
Niezależnie aktualizowany właściciel (owner) zapewnia nadzór nad procesami oraz konkretny
plik wykonywalny Node; nie podmienia on pakietów Titan ani Omnitron aplikacji.
Commit SDK aplikacji i commit właściciela są odrębnymi tożsamościami i mogą się różnić.

Obie ścieżki wykorzystują to samo ograniczone rozpakowywanie archiwum i weryfikację domknięcia (closure).
Przed uruchomieniem sprawdzają skrót i rozmiar archiwum, skompilowany punkt wejścia,
prywatny graf pakietów, kompletność ładunku (payload), cel wykonania oraz dozwolone opcje Node.
Zweryfikowane dostarczanie działa w trybie offline — bez instalowania zależności ani ponownego wiązania grafu.
W przypadku niezgodności operacja zostaje odrzucona z podaniem przyczyny; zamiast modyfikować
zainstalowane archiwum, przebuduj je dla wymaganego celu lub napraw zadeklarowane dane wejściowe.

Zdalne przyjęcie oraz zweryfikowane dostarczanie korzystają z tej samej uwierzytelnionej natywnej
sondy właściciela. Weryfikuje ona zarejestrowanego nadzorcę (supervisor), działający proces,
zapieczętowane środowisko uruchomieniowe oraz prywatny protokół rezydentnego wykonywania
Netron w wersji 1. Sonda bada cel przy użyciu rzeczywistego pliku wykonywalnego Node właściciela,
niezależnie od kontrolera oraz powłoki logowania SSH. Przyjęcie porównuje platformę, architekturę,
wersję Node, natywne ABI, sumę SHA-256 pliku wykonywalnego i bibliotekę libc z danymi producenta
każdego artefaktu. Zgodny commit frameworka nie zastępuje tego dowodu; różne commity frameworka
są poprawne.

Backend odbierający dostarcza mechanizm rozpakowujący ze swojego poświadczonego środowiska
uruchomieniowego, a właściciel zapewnia powiązanie wykonania (execution binding).
Przed dostarczeniem, rejestracją i uruchomieniem sprawdzane są identyfikator właściciela, PID
oraz epoka kontrolera. Nieznany protokół, sprzężony demon lub zmienione uprawnienie (grant)
powodują odrzucenie operacji. Kontrole te zachowują istniejące wymagania dotyczące ról i izolacji
odbiorców (recipient fencing); nie stanowią transakcji obejmującej wiele węzłów.
Starszy właściciel może uruchamiać własne kompatybilne SDK aplikacji bez deklarowania obsługi
nowszych potwierdzeń uruchomienia (launch receipt).

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne z wartością
zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i mechanizmy preload nie mogą zostać
poświadczone. Po uruchomieniu właściciel weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe
oraz zainstalowane drzewo plików. Potwierdzenie uruchomienia (launch receipt) pozwala CLI i Konsoli
odróżnić historię dostarczania od wydania, które proces faktycznie wykonuje.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania: czy węzeł odbierający uruchomił aplikację oraz czy kontroler potrafi potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji (online) oraz ich stan zdrowia (health).

**Dostępne w wersji 0.4.16.** Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę o ograniczonym zakresie (scoped diagnostic) z węzła odbierającego. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu (timeout), utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę działających aplikacji (online). Surowe wyjście CLI pozostaje na węźle odbierającym. [Implementacja](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

W tej samej rewizji kodu proces aprowizacji może odczekać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze sondy zdrowia (health probes) Dockera. Przed instalacją aplikacji weryfikowane są te same tożsamości kontenerów oraz kompletny wynik aprowizacji. [Zmiana w aprowizacji](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Przypięcie stosu lokalnego {#pin-a-local-stack}

Stos lokalny może utrzymywać kod swoich aplikacji oddzielnie od roboczej kopii repozytorium
programisty. Wybrane dla niego wydanie wskazuje archiwum i manifest używane podczas kolejnych
uruchomień. Konfiguracja zarejestrowanego projektu nadal dostarcza katalogi robocze,
środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla którego nigdy nie wybrano
wydania, nadal uruchamia się z drzewa roboczego.

Przyjęcie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub plików współdzielonych w dowolnym
miejscu tego samego repozytorium; pliki te oraz dołączone katalogi konfiguracji podlegają
weryfikacji. Zarówno użyte dowiązanie symboliczne, jak i jego docelowa ścieżka biorą udział
w sprawdzaniu: zmiana samego dowiązania nie może po cichu wybrać innej konfiguracji o identycznej
bieżącej zawartości bajtowej. Każde użyte dowiązanie musi być śledzone, włącznie
z dowiązaniami w ścieżkach katalogów; jego rozwiązany cel musi pozostawać wewnątrz tego samego
repozytorium i nie może być ignorowanym plikiem źródłowym. Te same zasady obejmują dowiązania
używane przez dołączone pliki konfiguracji.
Przyjęcie zostaje odrzucone w przypadku dowiązań nieśledzonych lub wychodzących poza granice
repozytorium, ignorowanych celów, importów kodu z lokalizacji zewnętrznych wobec tego
repozytorium, a także plików źródłowych umieszczonych wewnątrz submodułu Git bez własnego
zweryfikowanego powiązania.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie — nie ogranicza po cichu
zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak lokalne dla
maszyny sekrety odczytywane jawnie przez konfigurację, pozostają danymi wejściowymi czasu
wykonania, których bajty nie są weryfikowane względem commita wydania. Wyjątek ten nie czyni
dopuszczalnym ignorowanego importowanego kodu ani ignorowanego celu użytego dowiązania
symbolicznego. Potwierdzenie źródeł (source receipt) nie poświadcza każdego zewnętrznego pliku
ani każdej usługi, do których zaufany kod konfiguracji może uzyskać dostęp.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz pełnego grafu zależności produkcyjnych.
   Aplikacje rozruchowe (bootstrap) muszą rozwiązywać własny kompatybilny adapter
   Titan i Omnitron. Domyślnym spakowanym plikiem rozruchowym jest `dist/bootstrap.js`.
   Ustaw pole `releaseEntry` aplikacji, aby wskazać inny skompilowany plik
   JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je tymczasowo (staging) w prywatnym katalogu.
   Może działać w czasie, gdy stos obsługuje ruch. Pomyślne przygotowanie może zwrócić
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe, ale aktywne
   aplikacje nadal korzystają z poprzedniego kodu.
   W przypadku niezależnie zarządzanego (independently owned) stosu lokalnego wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji z tego
   konkretnego kandydata, zanim będzie mógł ocenić zachowanie zasobów (preservation).
   Administrator uruchamia polecenie
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy bieżące
   wdrożenie nadal obsługuje ruch. Sprawdź ewentualne błędy przechwytywania dla poszczególnych
   aplikacji. Ponownie zweryfikuj przyjęcie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie (placement)
   wymagające zatrzymania nadal będzie raportować ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe aplikacji. Aby utrzymać działanie baz danych i pozostałych
   kontenerów stosu, przejrzyj wynik polecenia
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   uruchom ten sam tryb z flagą `--review <digest>`. Powoduje to zatrzymanie aplikacji,
   wyłączenie automatycznego wznawiania oraz zachowanie własności infrastruktury i wybranego
   wydania. Przed przejściem dalej zweryfikuj każde potwierdzenie zatrzymania (stop receipt).
   Pomiń flagę `--keep-infrastructure` tylko wtedy, gdy przejrzany plan obejmuje usunięcie
   kontenerów. Zachowaj poprzednie wydanie lub drzewo robocze na potrzeby odtworzenia.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu zdrowia specyficzne dla danego źródła.
   Zwykłe kolejne uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam manifest.
   Przeładowania projektu zachowują fizyczny punkt wejścia wydania.

Kontroler przechowuje wybrany identyfikator i sumę SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje aplikacje w izolacji (fenced) podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu przed
wydaniem jawnego polecenia uruchomienia, aby dokończyć operację. Zmieniona lub brakująca
zawartość wydania blokuje start.

Przed przetestowaniem odzyskiwania po awarii kontrolera upewnij się, że wartość
`execution.recovery.status` wynosi `ready` dla nowej generacji. Zatrzymanie lub
uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu pozostawia rezydentnego właściciela obsługującego swoje aplikacje
oraz nadzorcę oczekującego na uzgodnienie stanu (reconciliation). Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę (rollback), potwierdź zatrzymanie dotkniętych aplikacji i uruchom
to samo polecenie start z identyfikatorem poprzedniego wydania. Jeśli pierwotnym źródłem
było drzewo robocze, użyj `omnitron stack start <project> <stack> --working-tree`.
Ten wybór wpływa na późniejsze restarty. Migracje bazy danych, zapisy zewnętrzne oraz
zdarzenia, które nadeszły podczas przestoju, wymagają własnego planu kompatybilności
i odtwarzania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego niezależnego właściciela wykonania w systemie
macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas budowania.
Alokacja należąca do innego kontrolera pobiera swoje wydanie z tego kontrolera.
Lokalna brama (gateway) obsługująca zmienny katalog statyczny z drzewa roboczego nie może
korzystać z takiego wyboru wydania. Aplikacja polegająca na skrypcie lub dowiązaniu
symbolicznym spoza archiwum musi spakować tę zależność, zanim będzie mogła zostać przypięta.

### Zmiana aplikacji w stosie lokalnym {#changing-a-local-stacks-applications}

Gdy w stosie lokalnym dodajesz lub usuwasz aplikacje, zastosuj ten sam schemat
przygotowania wydania, zweryfikowanego zatrzymania i jawnego uruchomienia.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela
wykonania ze swoją zarejestrowaną konfiguracją. Właściciel wykonania musi
udostępniać możliwość `stoppedStackReconciliation@1`. Polecenie CLI
`stack prepare-release` oraz etap dopuszczenia wydania w Konsoli pokazują, które
zachowane rejestracje zostaną wycofane. Starszy właściciel wykonania zgłosi
konieczność swojej aktualizacji przed zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, w tym kompletne archiwa producenta dla
   każdej zaimportowanej aplikacji. Sam skrót skryptu współdzielonego workera nie
   przypina importowanego przez niego SDK.
2. Przejrzyj plan i wykonaj zatrzymanie **całego starego stosu**. Jego zachowany
   wykaz obejmuje również aplikacje usunięte już z konfiguracji docelowej. Użyj
   flagi `--keep-infrastructure`, gdy bazy danych i pozostałe kontenery powinny
   pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel wykonania weryfikuje dokładne
   zatrzymane generacje, zamyka nieaktualne obserwatory zmian w kodzie,
   aktualizuje zachowane definicje i wycofuje rejestracje spoza grafu docelowego.
   Następnie dopuszcza standardowe uruchamianie w kolejności zależności. Logi,
   artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz stan zdrowia każdej aplikacji. Po
   przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela wykonania
   i jawnie ponów uruchomienie wybranego wydania. Zimne odtwarzanie odczytuje ten
   sam wybór zapisany w SQLite. Start systemu i automatyczne wznawianie nigdy
   samodzielnie nie usuwają zachowanych aplikacji.

Aby wykonać wycofanie (rollback), zatrzymaj bieżący stos, przywróć poprzednią
konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane
rejestracje zostaną odtworzone z tamtych oryginalnych, zapieczętowanych
artefaktów. Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona
operacja lub nieudany trwały zapis blokują przejście — nie są traktowane jako
pomyślne usunięcie.

Oddzielny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania
wszystkich aplikacji należących do starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania pojedynczych aplikacji ani wyboru źródła dla
pojedynczej aplikacji, a także nie czyni przełączenia całego stosu bezpiecznym
bez przeglądu współdzielonych usług, na które ono wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Stos lokalny może działać z zarejestrowanego drzewa roboczego albo z wybranego
wydania. Host lokalny, kopia robocza projektu użyta jako `cwd` oraz ustawienie
`watch: true` nie oznaczają, że uruchomiony kod pochodzi właśnie z tej kopii.
Sprawdź zaobserwowaną tożsamość wydania i punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite i nie zapewnia HMR; edycja
plików w kopii roboczej nie zaktualizuje takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia wszystkich aplikacji
stosu i wymaga jego zweryfikowanego zatrzymania. Polecenie `project reread`
zachowuje wybrane wydanie. Obecnie nie ma trwałego przełącznika dla pojedynczej
aplikacji między kodem z drzewa roboczego a kodem z wydania. Nie podmieniaj
zainstalowanego ładunku ani nie nadpisuj prywatnie wpisu właściciela wykonania,
aby zasymulować takie zachowanie: omija to mechanizm wyboru i może zostać
utracone podczas odtwarzania.

Niezawodne przejście dla pojedynczej aplikacji wymaga takiego samego utrwalonego
wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, wraz
z przejściem po stronie właściciela wykonania ograniczonym do wybranych
aplikacji. Musi ono zachować tożsamość pozostałych procesów, przetrwać
przerwanie pracy kontrolera oraz zatrzymać poprzednie źródło na potrzeby
wycofania. Dopóki ten kontrakt nie zostanie zaimplementowany i zakwalifikowany,
stosu zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno
przełączać w tryb deweloperski w celu naprawy frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą
polecenia `omnitron --json release show <release-id>`; Konsola wyświetla ten sam
skrót w sekcji **Wydania → Zbudowano z → Manifest SHA-256**. Zapisz obie wartości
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

Zbuduj konsumenta standardowym poleceniem `omnitron release build`. Weryfikuje
ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia,
pochodzenie pakietu oraz docelowe środowisko wykonania. Starsze archiwum bez tych
zapisów nie może zostać zaimportowane. Alias po stronie konsumenta zmienia nazwę
aplikacji w jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK
producenta. Konsument zawiera dokładne bajty manifestu producenta oraz jego
archiwum, więc pozostaje samowystarczalny nawet wtedy, gdy samodzielne wydanie
producenta zostanie później usunięte z magazynu. Zagnieżdżone importy zachowują
każde odwołanie do producenta i niezależne wyniki jego bramek.

W sekcji **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć
repozytorium producenta wraz z commitem, commit SDK, docelowe środowisko
wykonania i łańcuch manifestów. Tekstowe i JSON-owe wyjście CLI prezentuje to
samo pochodzenie dla każdej aplikacji. Pola źródłowe najwyższego poziomu
konsumenta nadal opisują jego własną kompilację. Są to utrwalone dane wejściowe
budowania; bieżące obserwacje z uruchomień pozostają w sekcji **Stan wdrożenia**.

Zaimportowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym
opisem. Plik wykonywalny Node producenta, jego ABI i platforma muszą odpowiadać
lokalnemu właścicielowi wykonania, a własny adapter i zależności producenta muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym jest zainstalowany
pakiet. Jawnie wskazane `cwd` może określać zewnętrzne, modyfikowalne dane, ale
nie może ponownie wprowadzać kodu uruchomieniowego ani zależności
z deweloperskiej kopii roboczej. Wpis `releaseFrom` nie może jednocześnie
nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać
obserwatora zmian.

Przygotowanie weryfikuje kod bez uruchamiania procedury bootstrap producenta.
Szczegóły wymagań wstępnych i topologii pozostają nieznane do momentu, gdy ich
deklaracja stanie się dostępna w ramach standardowego cyklu życia aplikacji;
nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego
wydania kontrole migracji porównują faktyczny pakiet producenta i jego istniejące
pliki migracji. Brak wcześniejszych danych o pochodzeniu lub zmodyfikowane, już
zastosowane migracje blokują aktualizację.

Zdalne wdrożenie zaimportowanej aplikacji jest odrzucane jeszcze przed zmianami
aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożeniowych utrwalonych
przez producenta oraz zgodnego zdalnego właściciela wykonania; import lokalny nie
nadaje takich uprawnień. Starsi lokalni właściciele wykonania mogą uruchamiać
zweryfikowany pakiet, nie zgłaszając przy tym potwierdzenia uruchomienia.
Wybrane wydanie i sprawdzone pliki pozostają użytecznym dowodem, ale żaden
z tych elementów nie jest przedstawiany jako potwierdzona bieżąca tożsamość
procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj opcji `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa
(gateway) potrzebuje plików dostarczonych w artefakcie aplikacji. Przykładowo
brama może udostępniać katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj aplikację `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama
udostępnia jej pliki, a stos nie powinien uruchamiać procesu webowego.
Narzędzie budujące wydania dołącza wskazany artefakt, sprawdza deklarację
montowania i zapisuje wszelkie zadeklarowane programy migracji. Zbudowanie
pierwszego wydania konsumenta nie wymaga działającego stosu ani istniejącej
instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowany ładunek i montuje jego katalog w trybie tylko do odczytu
w ścieżce `target`. Diagnostyka stosu w CLI i Konsoli wskazuje aplikację,
usługę oraz ścieżkę docelową wciąż oczekujące na wybór. Widok topologii może
wyświetlać zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia uruchomionej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe
z bajtami dopuszczonymi do jej uruchomienia. Standardowa procedura bootstrap
Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan,
zanim zainicjują się dostawcy uruchamiani natychmiast (eager). Nie dodaje to
zależności od Omnitron do samego Titan.

Typ `InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisz tożsamość producenta i konsumenta razem z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie udostępnia zgodnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie albo odrzuć operację, która go wymaga. |

Nieprawidłowe metadane, zmieniony ładunek lub niezgodne środowisko
uruchomieniowe rzucają wyjątek `RuntimeOriginVerificationError`. Takie błędy
nigdy nie są zamieniane w niedostępny kontekst. Zweryfikowane procesy potomne
bootstrap muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji.
Praca w drzewie roboczym zachowuje standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
pierwotnego producenta. Konsument osobno zapisuje wybrane wydanie i alias
aplikacji. Lokalne przygotowanie i zdalne generowanie potwierdzeń korzystają
z tego samego mapowania pochodzenia. Gdy zgodny właściciel wykonania zweryfikuje
powiązanie konsumenta, CLI i Konsola grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego pierwotnego producenta w rozwijanych szczegółach
dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc
myleni z konfliktującymi wdrożeniami. Brakujące lub nieprawidłowe dane dowodowe
konsumenta nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia
uruchomienia zachowują swoje pierwotne znaczenie.
Importy zdalne nadal podlegają opisanym powyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku przy
uruchomieniu nie jest potwierdzeniem uruchomienia wystawionym przez właściciela
procesu ani ciągłą weryfikacją działającej pamięci. Starszy właściciel wykonania
może uruchomić aplikację, nie raportując jej tożsamości uruchomienia. SDK
aplikacji nie może dodawać nieobsługiwanych możliwości po stronie właściciela
wykonania.

W przypadku samodzielnego, skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
kopii źródłowej ani wersja pakietu nie mogą tego zastąpić. Przeglądarkowe obiekty
DTO mogą używać `ArtifactIdentity`, `assertArtifactIdentity` oraz
`parseArtifactIdentity` z `@omnitron-dev/omnitron/runtime/identity` bez
importowania API systemu plików czy procesów. Parsowanie waliduje sześć pól
tożsamości; nie dopuszcza jednak artefaktu ani nie dowodzi, że wywołujący
przekazał prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych (ingestion)
z tym kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość
tej sesji w dalszym przetwarzaniu. Nie oznaczaj ponownie wierszy historycznych
ani komunikatów innego producenta przy użyciu środowiska uruchomieniowego
bieżącego agregatora. Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego (headless) punktu wejścia
`@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany
manifest lub artefakty natywne. Wypełnij świeży katalog tymczasowy (staging)
zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie zapisujące
archiwum obsługuje również wewnętrzne dowiązania względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania zakończą się w tym samym czasie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
określa sposób, w jaki kontroler uzyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze workspace'u.
  Kontroler ustala konfigurację rejestru projektu, porównuje oryginalne archiwa
  ze skrótami SHA-512 z pliku blokady, weryfikuje ich wspólny commit źródłowy
  oraz sprawdza zainstalowane pliki pakietów. Sąsiednia kopia robocza Omnitron nie
  jest potrzebna. Archiwa muszą zawierać pełny `gitHead`; starsze pakiety bez tego
  dowodu nie pozwalają potwierdzić swojego commita frameworka. Poświadczenia rejestru
  należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Workspace może przypiąć lokalne archiwa
  tar frameworka w repozytorium Git. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Moduł budujący wydania niezależnie buduje ten commit
  z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich skróty
  SHA-512 z pliku blokady i weryfikuje zainstalowane pliki pakietów. Żaden dostawca
  hostingu ani nazwa gałęzi nie są obowiązkowe. Manifest zapisany przez projekt
  konsumencki nie może samodzielnie potwierdzić pochodzenia pakietu.
- **Podlinkowana kopia robocza.** Podczas pracy nad samym frameworkiem skieruj
  dowiązania workspace'u na pojedynczą kopię roboczą Omnitron. Kontroler buduje
  podlinkowane pakiety z jej czystego klonu. Mieszanie podlinkowanych pakietów
  frameworka z pakietami z rejestru powoduje błąd budowania.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zostało ukończone; nie oznacza to, że wydanie
przeszło swoje sprawdzenia. CLI i Console interpretują te same zapisane wyniki bramek
i artefaktów. Polecenie `release build` kończy się kodem **0** tylko wtedy, gdy każde
zapisane sprawdzenie zakończyło się sukcesem i żaden artefakt nie zakończył się
błędem, kodem **1** w przypadku błędu sprawdzenia lub artefaktu oraz kodem **2**,
gdy sprawdzeń brakuje lub nie zostały ukończone (w tym przy użyciu `--skip-gates`,
przekroczeniu limitu czasu i przymusowo zakończonych sprawdzeniach). Błąd ma
pierwszeństwo przed nieukończonymi sprawdzeniami. Sygnały systemowe i wcześniejsze
wyjątki budowania zachowują swoje standardowe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone błędem, wyświetla konkretną
przyczynę dotyczącą bramki lub artefaktu oraz zachowuje identyfikator wydania,
manifest, logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne sprawdzenia
budowania nie autoryzują wdrożenia: przy wyborze wydania nadal wykonywana jest
weryfikacja dopuszczenia obejmująca cel, źródło, środowisko uruchomieniowe, rolę
oraz cykl życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to dwie odrębne kwestie. Omnitron używa systemu
Git, a nie API dostawcy hostingu, do sprawdzania historii kodu źródłowego. GitHub,
GitLab, serwery prywatne, serwery lustrzane i lokalne repozytoria korzystają z tego
samego kontraktu. Repozytorium oficjalnego pakietu to wartość domyślna dostarczana
przez jego metadane, a nie wymóg platformy.

Przechowuj domyślne ustawienia projektu obok istniejących bramek wydania w pliku
`package.json` workspace'u:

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
nazwa `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi; pełna
nazwa `refs/tags/...` wymaga, aby odpowiadał temu tagowi. Pominięcie tego pola nie
oznacza domyślnego wyboru `main`. Konfiguracja jest odczytywana z wybranego commita
projektu. Wybór przebiega zawsze w jednej kolejności: nadpisanie na czas budowania,
zatwierdzone pole `omnitron.framework`, a następnie metadane repozytorium pakietu
frameworka zapisanego w pliku blokady. Starsze pakiety bez metadanych repozytorium
korzystają z repozytorium zadeklarowanego w pakiecie modułu budującego. Praca na
podlinkowanej kopii roboczej korzysta z tej kopii, chyba że jawnie wybrano inne
źródło. Nieprawidłowa jawna konfiguracja kończy się błędem i nie powoduje cichego
wyboru innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Przez Console lub RPC wybór innego repozytorium SDK albo podanie jakiegokolwiek
niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji administratora
i trwałego zapisu intencji w dzienniku audytu przed rozpoczęciem budowania. Skrypty
źródłowe oraz ustawienia środowiska dla systemu Git, menedżerów pakietów lub
interpreterów mogą wykonywać kod jako użytkownik systemu operacyjnego kontrolera.
Audyt zapisuje nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt
środowiska nie stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane
projekty z użyciem zatwierdzonych ustawień źródła i istniejącego środowiska
kontrolera. Lokalne CLI działa z dotychczasowymi uprawnieniami wywołującego je
użytkownika systemu operacyjnego; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze przeglądarkowe mogą walidować to samo żądanie za pomocą
czystej funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`.
Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne
referencje oraz poświadczenia; nie pobiera kodu ani nie nadaje uprawnień do
budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło SDK**.
Standardowe budowania nie wymagają dodatkowych pól. CLI i Console raportują wybrane
repozytorium, referencję oraz dokładny commit w postępie budowania. Nadpisania są
zapisywane razem z żądaniem budowania, a wynikowy manifest zachowuje ustalone
repozytorium, dokładny commit i ewentualną wymaganą referencję. Console wyłącza
nadpisania bez aktywnych uprawnień administratora albo wtedy, gdy starszy kontroler
nie zgłasza ich obsługi; takie kontrolery zachowują dotychczasowe zachowanie
wyboru źródła. Poświadczenia muszą pozostać w agencie SSH lub pomocniku poświadczeń
systemu Git; adresy URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed
zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta
HTTP narzędzia pnpm. Czysta kopia wybranego workspace'u dostarcza
`pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza poświadczenia,
w tym dostępne tylko dla użytkownika polecenia `tokenHelper`. Rejestry przypisane
do zakresów (scope), opcje TLS i proxy podlegają tej samej kolejności pierwszeństwa
co zamrożona instalacja (frozen install). Weryfikacja pobierania nigdy nie wykonuje
hooków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty muszą
zgadzać się z zatwierdzonym skrótem SHA-512, zanim ich zawartość posłuży do
potwierdzenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub obiektów
systemu Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródła
odrzuca te nadpisania, ponieważ mogą zmienić to, które repozytorium jest sprawdzane.
Egzekutor wydań dziedziczy zastane klucze środowiskowe. Wewnętrzne żądanie do
rejestru wymagające usunięcia klucza jest odrzucane przed uruchomieniem workera;
częściowe środowisko nie jest traktowane jako odizolowane środowisko procesu.
Pomocnicy poświadczeń systemu Git i konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit;
do sklonowania tych lokalnych danych wejściowych nie jest potrzebny dostępny
serwis hostingowy projektu. Jeśli commit SDK jest dostępny wyłącznie na maszynie
budującej, wskaż lokalne repozytorium SDK jawnie:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Moduł budujący nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz
zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności lub dostępny rejestr; wybór lokalnego repozytorium Git nie sprawi, że
brakujące pakiety staną się dostępne. Aby przeprowadzić pełne budowanie offline,
najpierw przygotuj te zależności oraz wszystkie dane testowe (fixtures) dla bramek.

Publikacja kodu źródłowego jest osobną obserwacją wykonywaną w czasie budowania.
Lokalne repozytorium może stanowić poprawne wejście budowania bez publikacji zdalnej.
Awaria sieci lub niedostępna historia przodków commita oznacza stan
**niezweryfikowane**, a nie dowód na to, że commit nie został opublikowany.
Same zapisane w pamięci podręcznej gałęzie śledzące zdalne repozytorium nie
potwierdzają publikacji. O tym, czy do wdrożenia wymagana jest potwierdzona
publikacja zdalna, decyduje polityka stosu `release.requireOnRemote`. Gdy jest
pominięta lub ma wartość `false`, publikacja nie stanowi warunku wstępnego;
wydanie musi jednak spełniać wszystkie pozostałe wymagania. Jawna wartość `true`
pozostaje egzekwowana, także w przypadku zaimportowanych producentów. Nadpisania
źródła nie pomijają bramek, sprawdzania sum kontrolnych ani tej polityki. Te stany
nigdy nie wskazują miejsca uruchomienia aplikacji. Korzystanie w trybie offline
wymaga ponadto, aby wybrane źródła, zależności i zadeklarowane bramki były dostępne
w danym środowisku.

W Console widok **Wydania → Zbudowano z** oraz polecenie CLI `omnitron release show`
identyfikują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w CLI, aby
sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym stosie wydanie
z rejestru wymaga zweryfikowanego właściciela wykonania (execution owner) i
zgodnego środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnym
spakowanym grafem zidentyfikowanym przez producenta; nie musi współdzielić commita
SDK właściciela. Sama aktualizacja backendu może pozostawić starszego właściciela
odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania uzyskuje natywne dowody przy użyciu tych samych
zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego
Netron co instalacja. Nie wnioskuje o zgodności na podstawie publicznej wersji
demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna sonda zdalnego, nadzorowanego właściciela obsługuje instalacje Linux systemd; instalacja
lokalna weryfikuje rezydującego właściciela oraz natywny plik wykonywalny na
lokalnym hoście. Zmiana właściciela lub uprawnień (grant) kontrolera unieważnia
dowód. Niedostępny właściciel, niekompletny cel lub sprzężony demon skutkują odmową
przed jakąkolwiek migracją lub restartem aplikacji. Usuń wskazaną przyczynę i
powtórz sprawdzenie wydania; sama zmiana znacznika budowania nie potwierdza
zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. W przypadku źródeł
podlinkowanych flaga `--omni-commit` wybiera rewizję. W przypadku pakietów z
rejestru sprawdza dokładny commit już przypięty przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza statyczny pakiet zasobów (bundle) dla środowiska
bramy (gateway) tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane
przez uruchomione i zatrzymane bramy, w tym starsze bramy montujące katalog
budowania bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie
wskazuje innego budowania: oryginalne montowanie pozostaje chronione przed
czyszczeniem w ramach retencji. Istniejące karty przeglądarki zachowują dostęp do
swoich zasobów ze skrótem zawartości w nazwie po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony budowania po sukcesie. Flaga `--skip-gates`
zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego wydania
odpowiedniego dla stosu, który wymaga tych bramek.

Aby uruchamiać istniejące sprawdzenia workspace'u jako bramki wydania, zadeklaruj
nazwy ich skryptów w pliku `package.json` workspace'u. Na przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy oba skrypty
istnieją. Każdy z nich jest uruchamiany po kolei za pomocą `pnpm run`. Nieudany lub
przerwany skrypt powoduje oznaczenie każdej kolejnej bramki jako `not-run`. Używaj
jednej definicji bramek na workspace. Projekt dostarczający jednocześnie tę listę
oraz `scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest
opisuje to, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie
przyjął stos.

## Zrozumienie, co zostało zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt posiada wiele stosów. Wydanie jest zapisaną kompilacją, którą można
wdrożyć na kilku stosach; jej zbudowanie lub pobranie nie uruchamia żadnych
aplikacji. Należy rozróżniać następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zarejestrowane wdrożenie | Najnowszy wpis audytu `stack.start` dla danego stosu |
| Atestacja | Co zmierzyły sondy, na jakim stosie i o jakim czasie |
| Migawka publikacji Git | Zarejestrowany wynik publikacji źródeł w czasie kompilacji; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz sekcję **Wydania**. **Stan wdrożenia**
wyświetla jego stosy, rozmieszczenie, liczbę działających i skonfigurowanych
aplikacji oraz ostatnie zarejestrowane wdrożenie. Ten sam widok pojawia się w
szczegółach wydania i stosu, a odnośniki między stosami i wydaniami łączą te
widoki. Lista artefaktów zlicza pamięć zajmowaną na kontrolerze w ramach
wybranego filtra projektu — nie jest to liczba aktywnych wdrożeń. **Wysokie
obciążenie hosta** odnotowuje, że pięciominutowa średnia obciążenia hosta
budującego przekraczała liczbę jego rdzeni CPU w momencie zakończenia kontroli;
wyniki bramek pozostają osobne.

Przykładowo `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa wyłącznie zdalny stos. Historyczne wydanie
widoczne obok stosu `test` nie dowodzi, że te procesy nadal korzystają z tej
kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele procesów
raportują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania,
oryginalny skrót SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator
uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą obserwacją
procesu. Console wyświetla **Zweryfikowano wydanie uruchomieniowe** tylko wtedy,
gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody
uruchomienia. Brakujące węzły równorzędne, starsi właściciele procesów, sprzeczne
manifesty oraz mieszane wydania pozostają jawnie oznaczone. Potwierdzenie
identyfikuje artefakt dopuszczony przy uruchomieniu — nie sprawdza w sposób
ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj tożsamości
uruchomienia na podstawie ostatniego wpisu audytu, nazwy katalogu ani znacznika
pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie
inwentaryzacji pozostają w stanie nieznanym, a nie zatrzymanym czy pustym.
Potwierdzenia uruchomienia opierają się na zaufaniu do węzła, właściciela jego
procesów i lokalnego systemu plików; nie są podpisanymi zdalnymi atestacjami
chroniącymi przed przejętym hostem ani innym procesem działającym z uprawnieniami
tego samego użytkownika OS.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie
od wartości `launchId` w potwierdzeniu. Wspólny czytnik wymaga ich zgodności, gdy
właściciel dostarcza generację. Dotyczy to workerów wątkowych, pul procesów oraz
aplikacji złożonych wyłącznie z workerów, które nie mają pojedynczego głównego
PID; `pid: null` nie oznacza, że taka aplikacja została zatrzymana. Podmiana
procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych
aplikacji automatyczna podmiana powtarza pierwotną weryfikację pliku
wykonywalnego oraz środowiska loadera przed uruchomieniem nowego procesu. Gdy
skład się ustabilizuje, właściciel ponownie sprawdza zainstalowane wydanie i
potwierdza wyłącznie te konkretne, aktywne procesy potomne nadzorcy oraz workery
puli, które były obserwowane przez cały czas trwania sprawdzenia. Zmieniony
plik, nieudane dopuszczenie, brakujący worker lub równoczesne zatrzymanie
sprawiają, że stan pozostaje jawnie oznaczony jako **niezgłoszone** z podaną
przyczyną. Normalny recykling workerów może zatem odzyskać zweryfikowane
potwierdzenie bez restartowania całej aplikacji. Częściowo ukończona zmiana
rozmiaru może potwierdzić rzeczywistych członków; gotowość oraz żądana liczba
workerów pozostają osobnymi obserwacjami.

Nieaktualnej lub uszkodzonej generacji nie można uratować dodatnim PID. Starsi
właściciele procesów, którzy nie raportują generacji, zachowują odczyt oparty na
PID; aplikacje bez głównego PID pozostają w stanie **niezgłoszone**, dopóki
zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja
backendu nie jest w stanie wygenerować tego brakującego dowodu. W stosach
rozproszonych każda fizyczna replika ma własną generację i potwierdzenie; wiersz
zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje pozwalają rozstrzygnąć raport; `2`
oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną
historię lub inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela
`inventory`, `history` oraz `runningRelease` dla każdego stosu. Starszy format
JSON dla `list` i `show` zachowuje pole `deployedOn` dla zgodności i opisuje
jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj akcji
**Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi
`--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna
dla przeglądających; nigdy nie uruchamia się podczas odpytywania statusu i nigdy
nie restartuje aplikacji. Węzeł wiąże odczyt ze świeżymi obserwacjami
właściciela dotyczącymi procesu, czasu uruchomienia i punktu wejścia, a następnie
oblicza skróty zachowanych archiwów oraz bieżącego bootstrapa. Kontroler
dopasowuje skrót SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego
manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zmian wprowadzonych w instalacji.
Zmieniony bootstrap lub inna zaraportowana kompilacja frameworka oznacza stan
**zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy
kandydaci pozostają widoczni jako niejednoznaczni. Zgodny bootstrap jest jedynie
częściowym sprawdzeniem instalacji; pozostałe pliki i załadowana pamięć nie
zostały zweryfikowane. Obserwacje z dysku nigdy nie tworzą potwierdzeń
uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne
znaczniki kompilacji, błędy katalogu oraz zmiany zaszłe w trakcie inspekcji
pozostają jawnie oznaczone zamiast skutkować fałszywym dopasowaniem. Format JSON
dodaje osobną kolekcję `installed` bez modyfikowania `runningRelease`;
modyfikacje, niejednoznaczność lub niekompletna inspekcja również zwracają kod
wyjścia `2`.

Inspekcja jest ograniczona limitami: jedno skanowanie na węzeł, maksymalnie 32
uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB
danych archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy
limit czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund.
Stos sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i
raportuje wszelkie węzły pominięte z powodu budżetu czasu. Większe instalacje lub
brakujące źródła wymagają osobnego dochodzenia w sprawie integralności. Od
przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe
ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zarejestrowane wdrożenie.
**Git: zarejestrowano publikację** oznacza, że manifest zapisał pozytywny wynik
publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapisanie wyniku
negatywnego, w tym jawnie lokalnego źródła. **Git: nie zweryfikowano** oznacza,
że builder nie zdołał ustalić statusu publikacji. Etykiety te opisują dowody
dotyczące źródeł, a nie wykonywanie na localhost, status wysłania do magazynu
artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same
zapisane w pamięci podręcznej zdalne referencje nie wystarczają do potwierdzenia
publikacji. Starsze manifesty zachowują słabszą obserwację referencji śledzących
wykonaną przez ich builder; aktualizacja Console nie wzmacnia ani nie przepisuje
tych potwierdzeń. Aby uzyskać nową obserwację, wykonaj ponowną kompilację.
Istniejąca polityka stosu `requireOnRemote` nadal ocenia zarejestrowany wynik,
dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani operacji
wycofywania.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy wpis. Sprzeczne wpisy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest wymagana dodatkowa
rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading`
eksportuje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API
stosów i audytu bez aprowizacji, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Podczas lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub
zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są
rozwiązywane względem przestrzeni roboczej konsumenta w profilu deweloperskim,
łącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla
opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych
w repozytorium.

Lokalny pakiet zbiorczy przenosi pakiety z przestrzeni roboczej oraz lokalne
nadpisania archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, weryfikuje
nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku
`BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące
archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą powoduje
niepowodzenie kompilacji zamiast cichego wyboru opublikowanego pakietu. Kopia
jest ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum
w trakcie pakowania kończy kompilację błędem. Zawartość archiwum, konfiguracja
rozwiązywania zależności i pliki lockfile również biorą udział w pamięci
podręcznej kompilacji aplikacji, w tym przy podmianach tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co
zależności przechodnie. Zachowywane są również nadpisania wersji z rejestru.
Binaria specyficzne dla platformy są instalowane w środowisku docelowym; drzewo
`node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux. Po
opublikowaniu zależności w npm zaktualizuj jej wersję i plik lockfile, usuń
lokalne nadpisanie archiwum i zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję ze skrótem SHA-512 zapisanym przez publikującego. Zaakceptowane wysłanie
pakietu, tag dystrybucji oraz archiwum tarball gotowe do pobrania mogą stać się
widoczne w różnych momentach. Pobierz pakiet według nazwy i dokładnej wersji z
czystej pamięci podręcznej, aby sprawdzić ten sam indeks, z którego korzysta
instalacja. Jeśli ten odczyt zwróci `ETARGET` po zaakceptowaniu wysłania przez
npm, zachowaj pierwotne potwierdzenie i ponów odczyt po zaktualizowaniu indeksu
rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z sumą integralności w
rejestrze, jak i z potwierdzeniem przygotowania. Gdy cała partia się zgadza,
zaktualizuj jednocześnie manifesty i plik lockfile. Każdy wyjątek od minimalnego
wieku wydania ograniczaj do dokładnej, zweryfikowanej wersji pakietu. Uruchom
dwie kompilacje z oddzielnych, czystych kopii roboczych z użyciem tego samego
pliku wykonywalnego Node, tej samej wersji pnpm oraz tego samego celu. Porównaj
środowisko uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie
przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska
uruchomieniowego. Aktywne rejestracje wydań nadal wskazują na swoje oryginalne
skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu lub uruchom
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na
wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten
identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host
i nazwę aplikacji mają osobne obserwacje. Najnowszy raport dla każdego stosu,
węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler
może zwracać raporty bez tożsamości przestrzeni roboczej; Console udostępnia je
za jawnym elementem sterującym. Użyj sekcji **Audyt**, aby sprawdzić
zarejestrowane uruchomienia, oraz sekcji **Wydania**, aby znaleźć dowody na to,
jaki artefakt załadował dany proces.

## Walidacja powiązanych kopii źródłowych {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron.
Builder wydań odtwarza ten względny układ za pomocą czystych klonów przypiętych
commitów. Narzędzia aplikacyjne mogą skorzystać z tej samej walidacji poprzez
dostępny wyłącznie w Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów głównych źródeł, cele nienależące
do przestrzeni roboczej oraz układy wykraczające poza odizolowany katalog
kompilacji. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i
manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z
sąsiednią kopią roboczą. Nie zastępuj tej walidacji dopuszczalną liczbą
dowiązań: dodanie modułu frameworka nie wpływa na to, czy układ jest
odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie dowodzi jeszcze, że wdrożona aplikacja działa.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje sondy należące do wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki i pochodzenie plików sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Należy użyć jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zapisana porażka sondy pozostaje
porażką — utrwalenie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona, a dane uwierzytelniające przechowuj
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pobierania weryfikuje otrzymane wydanie przed udostępnieniem go lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair`
nadpisuje obiekty po wykryciu uszkodzenia magazynu; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budowania na różnych maszynach. Jeśli węzły mają bezpośredni dostęp do zasobnika, użyj jego punktu końcowego HTTPS. Dla usługi MinIO powiązanej z interfejsem pętli zwrotnej skonfiguruj węzeł budowania na hoście pamięci masowej z jej lokalnym punktem końcowym. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania oraz Konsola korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne wyłączone. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów jego projektu, a kontom odczytującym nadaj wyłącznie dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. To sprawdzenie odczytuje jedynie konfigurację. Potwierdź rzeczywiste dostarczanie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks w S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, jeśli trasa nie jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wydaj niezależne poświadczenia zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Nadaj zapisującym uprawnienia do warunkowego PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście pamięci masowej. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Próba zapisu przez konto tylko do odczytu musi się nie powieść, próba zapisu przez węzeł budowania do prefiksu innego projektu musi się nie powieść, a anonimowe żądanie GET dla znanego indeksu musi zakończyć się błędem. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla konta. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucane miejsce docelowe. Przechowuj poświadczenia SSH oraz S3 w skarbcach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z warunkowymi zapisami. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisaną sekcją końcową (unsigned trailer) w warunkach opisanych w biuletynie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odtwarzania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune informuje, co zostałoby usunięte. Zastosowane
czyszczenie chroni wydania wskazane w najnowszych zapisach wdrożeń. Jeśli ta
historia jest niedostępna lub zapisane wydanie nie ma tożsamości, zwykłe
czyszczenie odmawia działania. Ochrona ta nie potwierdza bieżącej tożsamości
procesu; jawnie zachowuj artefakty do odtwarzania i sprawdzaj wdrożenia
wykonane poza standardowym mechanizmem przed ich usunięciem.

Zachowanie artefaktu to tylko jedna część odtwarzania. Poprzednia wersja
aplikacji musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy i narzędzia kont specyficzne dla aplikacji należą do repozytorium
aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` i `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z zarejestrowanej nazwy projektu zapisanej wielkimi literami, ze
znakami interpunkcyjnymi zastąpionymi podkreśleniami. Wartości wykorzystują
rzeczywisty prefiks kontenerów stosu. Projekt o nazwie `sample` otrzymuje
zatem `SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają
niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów
integracyjnych bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera i CLI: nie umieszczaj go w pakietach
przeglądarkowych i pozwól demonowi przechowywać poświadczenia transportu w swoim
skarbcu. Interfejsem do uruchamiania i śledzenia wdrożeń pozostają standardowe
potoki CLI i Konsoli.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok może zakończyć się powodzeniem po przygotowaniu kompilacji. Aby sprawdzić,
czy aktywował również zamierzoną aplikację, zweryfikuj osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` na dwóch pierwszych wynikach zawężonego
wyszukiwania. Odrzuca ono niepowiązane wiersze ze starszych kontrolerów, które
ignorują zakres. Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić
bieżący stan procesu, zobacz [działające wydanie](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl artefakty kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Sprawdź rozmieszczenie stosów, stan procesów i oddzielną historię wdrożeń |
| `omnitron release show <id>` | Przejrzyj commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Wyślij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj politykę zachowywania |

Użyj flagi `--help` z dowolnym poleceniem, aby zobaczyć pełny zestaw opcji.

## Przygotowanie bez uszkadzania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji wykorzystuje osobny katalog identyfikowany przez wersję
pakietu i skrót (digest) artefaktu. Ponowna instalacja wersji pakietu nie czyści
aktualnie działającego katalogu. Nieudany transfer, weryfikacja archiwum lub sprawdzenie
celu pozostawia istniejące pliki aplikacji na miejscu. Sprawdzone wydania nigdy nie
instalują pakietów po dostarczeniu. Jawna, starsza ścieżka pakietu deweloperskiego ma
osobne kontrole instalacji i silnika; nie stanowi mechanizmu awaryjnego dla odrzuconego
sprawdzonego wydania.

Potwierdzenie instalacji rejestruje niezmienione SDK aplikacji i ładunek (payload),
tożsamości producenta i konsumenta, dokładny cel wykonania oraz fizyczne powiązanie
właściciela. Ponowne użycie potwierdzenia innego właściciela jest odrzucane nawet wtedy,
gdy bajty jego SDK są identyczne. Przygotowanie nie ewaluuje modułu aplikacji.
Zainstalowany wpis musi przejść weryfikację potwierdzenia przed introspekcją startową
(bootstrap) lub wykonaniem skryptu; brakujące lub zmodyfikowane potwierdzenie nie może
niejawnie przekształcić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji uruchamiania. Jeśli jedno z przygotowań zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostaje aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to transakcja obejmująca wiele baz danych aplikacji. Stosuj zmiany schematów kompatybilne wstecz i zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań jawnego kontraktu aktualizacji hosta przy jednoczesnym zachowaniu jego haków (hooks) oraz zapisuje prywatne pliki uruchamiania poprzez atomową podmianę plików. Prywatna migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po niepowodzeniu publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; wstępna kontrola aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane; sprawdź stan działania aplikacji i wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta, zarejestrowana kopia robocza musi pozostać na rewizji A, podczas
gdy jej opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji
`xec update stack-auto` umieść obiekt `publishedSource` pod kluczem `builder`
w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA rewizji A. Aktywna gałąź, jej lokalna referencja gałęzi i HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA rewizji B — innego commitu wywodzącego się z A. Lokalna referencja śledząca zdalną gałąź oraz gałąź rozgłaszana przez repozytorium zdalne muszą obie wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Inicjator buduje czystą migawkę ze zweryfikowanej referencji śledzącej,
pozostawiając zarejestrowaną kopię roboczą i jej zależności bez zmian. Zmiana
którejkolwiek rewizji lub repozytorium zdalnego przed wysłaniem blokuje
aktualizację. Zachowaj tę samą politykę podczas przeglądu, przygotowania,
aktywacji i uzgadniania stanu po utraconej odpowiedzi. Późniejsza zmiana gałęzi
nie pozwala określić, czy wysłana operacja została wykonana. Sprawdź jej
potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza flagę `--watch`. Pomiń pole `publishedSource`, aby śledzić
lokalną gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Przygotowanie bramy podczas obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj wstępnego przygotowania (staging) podczas
**pierwszego** dostarczenia Files. Ze zbudowanej kopii roboczej kontrolera
z przejrzaną polityką aplikacji zatrzymaj proces na etapie przygotowania, aby
sprawdzić wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy oryginalna witryna nadal
działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe.
Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz
przejrzane drzewo źródłowe i docelowe. Powrót sprawdza również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą obsługiwać
flagę `--stage-gateway-lua`. Dołącz ją wraz z `--stage-direct-gateway` przy
pierwszym przygotowaniu. W zamontowanym drzewie może ulec zmianie tylko jeden
zwykły plik `lua/<name>.lua` o uprawnieniach `0644`. Katalog musi pozostać
zamontowany tylko do odczytu w tym samym kontenerze bramy.

Podczas utrzymanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i zezwala na jedno przeładowanie po walidacji. Musi zaobserwować
stabilne zastępcze procesy robocze pod tym samym procesem głównym (master).
Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od oczekiwanego stanu,
zachowaj obie kompilacje, zapis zatrzymania i dziennik odbiorcy. Uzgodnij stan
operacji przed podjęciem kolejnego działania. Nie powtarzaj przeładowania.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła lub flagę `--local` i przekaż
`--request` z danymi właściciela oraz przypiętymi wykazami źródłowymi.
Potwierdzenie zawiera informacje o dodanych i ponownie użytych plikach.
Pozwala to zachować dostępność starych fragmentów (chunków) z hashami dla
przeglądarek po przełączeniu.

Protokół wdrożenia wykorzystuje trzy ukryte polecenia odbiorcy. Polecenie
`omnitron fleet stage-static` weryfikuje przesłane drzewo,
`omnitron fleet select-static` sprawdza lub przełącza selektor bezpośredni,
a `omnitron fleet gateway-operation` obsługuje zatwierdzoną publikację.
Uruchamiaj przejrzany przepływ pracy wdrożenia zamiast wywoływać te polecenia
robocze ręcznie. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.39/apps/omnitron/HOST-UPGRADES.md).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktualnie obsługiwany wykaz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie wstępnej kontroli przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego (forked) demona jest przechwytywany i ponownie używany podczas kontrolowanego restartu, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą zakończyć się pomyślnie specyficzne dla aplikacji kontrole stanu (health checks).

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez wdrożenie. Sprawdź kompatybilność silnika aplikacji i użyj środowiska uruchomieniowego lub konfiguracji nadzorcy (supervisora) o jawnie określonym zakresie podczas aktualizacji hosta, na którym działa inne oprogramowanie.
