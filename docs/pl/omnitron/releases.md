---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "2c9bfb708dd27015"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
rejestruje **commit projektu** oraz **commit Omnitron** użyte do zbudowania
jego aplikacji. Budowanie przebiega w czystych klonach i zapisuje swoje bramki,
artefakty i manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Zapewnij runnerowi budowania osobny dostęp do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź w repozytorium dokładne wersje platformy w katalogu pnpm oraz wynikowy
plik lockfile rejestru. W przypadku lokalnej kopii roboczej frameworka polecenie
`omnitron sdk init` przygotowuje niewielki hook pnpm dla repozytorium konsumenta.
Zatwierdź ten hook i zaktualizowany plik lockfile. Przed zmianą zainstalowanych
zależności zatrzymaj aplikacje uruchomione z drzewa roboczego. Z poziomu
przestrzeni roboczej konsumenta:

```sh
omnitron sdk dev /work/framework --stack dev
```

To polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie
we wszystkich modułach importujących przestrzeni roboczej. Prywatny profil w
katalogu `.omnitron/dev-sdk` dostarcza lokalne nadpisania i lockfile pnpm dla
standardowych instalacji, poleceń testowych oraz środowisk IDE. Pozostaw to
polecenie uruchomione podczas edycji platformy. Obserwuje ono zmiany w kodzie
źródłowym, czeka na pomyślne zakończenie budowania, a następnie odświeża objęte
zmianami aplikacje działające online, które mają włączoną politykę obserwowania
we wskazanym lokalnym stosie. Frontend oparty na Vite może serwować zbudowane
moduły wybranych pakietów przez swoją standardową ścieżkę HMR. Pomiń `--stack`,
aby samodzielnie zarządzać przeładowywaniem aplikacji. Użyj `--no-watch`, aby
zainstalować profil osobno. Wznów pracę poleceniem `omnitron sdk dev --stack dev`.
Zapisany wybór pozostaje zachowany, lecz obserwator działa jako proces
pierwszoplanowy: zatrzymuje się wraz z zakończeniem tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności i wyniki
budowania w katalogu `OMNITRON_DEV_CACHE`. Ta kopia do odzyskiwania jest
oddzielona od kopii zapasowych baz danych aplikacji: pozwala poleceniu
`sdk recover` przywrócić dokładne poprzednie bajty SDK bez ponownego budowania
ani kolejnego rozwiązywania zależności. Umieść pamięć podręczną na woluminie
programistycznym z wystarczającą ilością miejsca na raportowaną liczbę
zachowanych bajtów. Jawne jednorazowe przebudowanie lub przejrzane uruchomienie
również zachowuje kopię do odzyskiwania, gdy wybór jest już aktywny. Trafienie w
pamięci podręcznej Turbo nadal może nadpisać pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK wskazuje następną fazę i
podaje czas trwania zakończonej fazy wraz z całkowitym czasem, który upłynął.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza
powstałe kopie. Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód
odzyskiwania. Raportowana liczba MiB obejmuje zależności oraz wygenerowane
wyniki budowania.

Odczyty plików, sprawdzanie danych wejściowych oraz niezależne operacje
kopiowania działają z ograniczoną współbieżnością. Dowód zapisuje zawartość,
uprawnienia i dowiązania symboliczne w deterministycznej kolejności. Jeśli
kopiowanie zakończy się błędem, wszystkie aktywne procesy zapisujące kończą
pracę przed usunięciem prywatnego katalogu przygotowawczego. Odzyskiwanie
odrzuca obce modyfikacje lub przerwany zapis, którego właściciela nie można
ustalić. Przed rozpoczęciem odzyskiwania zatrzymaj procesy korzystające ze
źródeł; przekroczenie limitu czasu nie jest dowodem, że poprzedni proces
zapisujący się zatrzymał.

W przypadku celowo zatrzymanego stosu uruchomionego z drzewa roboczego najpierw
potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i zleca jedno uruchomienie dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje,
które samodzielnie zarządzają swoim HMR (`watch: false`), są raportowane osobno.
Dodaj `--no-watch`, aby wykonać pojedyncze przejrzane uruchomienie.

`omnitron --json sdk status` raportuje aktywne źródło i liczbę zweryfikowanych
importów. Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem
bieżących generacji właściciela.
Po zatrzymaniu aplikacji korzystających z dev SDK wybierz polecenie pasujące
do dystrybucji zapisanej w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 zgadzają się z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego źródła wejściowego podczas budowania wydań. W przypadku wydania z archiwów vendored podaj pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe do reprodukcji. Builder sprawdza archiwa przed zainstalowaniem projektu. Jeśli przełączenie dystrybucji zostało przerwane, użyj `omnitron sdk recover`.

## Przebudowywanie artefaktu {#rebuilding-an-artifact}

Ukierunkowane budowanie rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii roboczej,
a następnie nakłada deklaracje z pliku ekosystemu, które mają pierwszeństwo w
przypadku kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz
pliki statyczne bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik
stosów zatrzymuje budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe
repozytorium na wybranym commicie i odczytuje tę konfigurację spod
zarejestrowanej ścieżki. Zaczynając od tego miejsca, szuka najbliższego
zatwierdzonego pliku `pnpm-lock.yaml` aż do katalogu głównego repozytorium.
Katalog tego pliku lockfile odpowiada za instalację zależności, budowanie
przestrzeni roboczej i bramki. Zagnieżdżona konfiguracja może współdzielić plik
lockfile monorepo. Manifest zapisuje jej ścieżkę względną w polu
`project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
rozruchowej. Podczas pakowania builder rozwiązuje jego publiczny punkt wejścia
wewnątrz grafu zainstalowanej aplikacji. Zależność Titan dostarczana wyłącznie
przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tego sprawdzenia,
zanim archiwum zostanie zapisane.

Buduj z czystych commitów projektu i frameworka, używając zatwierdzonych plików
lockfile oraz przypiętego w nich menedżera pakietów. Znacznik czasu budowania
w czystym pakiecie frameworka to czas commitu; rekord wydania zapisuje moment
faktycznego wykonania budowania. Eksport źródeł bez metadanych Git może podać
`SOURCE_DATE_EPOCH` w pełnych sekundach Unix jako znacznik czasu budowania. CI
porównuje sumy SHA-256 dwóch niezależnie skompilowanych i spakowanych archiwów
oraz weryfikuje, że zmiana zawartości pliku lub uprawnień wykonywania zmienia
skrót.

Identyczne skróty archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla macOS uruchomią się na Linuksie. Podczas sprawdzania stosu używaj
potwierdzenia uruchomienia oraz docelowego środowiska uruchomieniowego.

### Wybór pamięci masowej dla budowania {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów oraz czyszczenie korzystają
z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania znajdują się w
`$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną
w środowisku zarówno kontrolera, jak i CLI, aby umieścić kopie robocze źródeł,
zainstalowane zależności budowania, logi oraz artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna i katalog musi już istnieć.
Niedostępny dysk kończy operację błędem; Omnitron nie tworzy zastępczej ścieżki
montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki budowania
korzystają z unikalnego prywatnego katalogu w głównym katalogu tymczasowym
systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy
proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd oraz
anulowanie usuwają go. Nagłe przerwanie procesu budowania może pozostawić dane
robocze. Utrzymuj krótką ścieżkę głównego katalogu tymczasowego, gdy testy
tworzą gniazda Unix. Flaga `--keep-source` zachowuje kopie robocze źródeł, lecz
nie pliki tymczasowe.

Wybór pamięci masowej należy do hosta. Nadpisania środowiskowe dla pojedynczego
budowania nie mogą zmienić tych ścieżek. Zmiana katalogu nie migruje
istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz
skoordynuj ewentualne przeniesienie z aktywnymi procesami budowania i
wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie podczas
standardowej, przejrzanej aktywacji.

### Kwalifikacja oddzielnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej, używając docelowej wersji Node
oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innej kopii roboczej współdzieli również stan przestrzeni
roboczej i dowiązania tamtej kopii; same zgodne pliki lockfile nie sprawiają,
że staje się ono instalacją bieżącej kopii roboczej. Zamiast tego współdziel
[magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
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
Zachowaj plik lockfile, weryfikację integralności archiwów oraz listę
dozwolonych skryptów budowania w niezmienionym stanie. Bezpośrednie uruchomienie
bazowego pliku binarnego testów może pomóc w diagnozie błędu, lecz nie dowodzi,
że standardowy punkt wejścia menedżera pakietów zakończył się powodzeniem.
Natywne zależności muszą pasować do wybranej wersji Node, systemu operacyjnego
oraz architektury.

Sprawdzenia w kopii roboczej obejmują pliki obecne podczas danego uruchomienia.
Aby przygotować wydanie, zatwierdź docelowy kod źródłowy i użyj istniejącego
buildera. Tworzy on świeże klony, instaluje zależności z zamrożonego pliku
lockfile oraz zapisuje zadeklarowane bramki i artefakty. W przypadku archiwów
vendored frameworka podaj ich pełną rewizję źródłową oraz lokalne repozytorium,
które ją zawiera; builder odtwarza i weryfikuje ich bajty. Odtwarzanie wykonuje
zadeklarowane dla frameworka polecenie `pnpm run build`, w tym wszelkie
pomocnicze kroki generowania i tworzenia deklaracji, z wyłączonym odczytem
pamięci podręcznej Turbo. Nie zastępuje go częściową listą zadań. Wynik musi
zgadzać się z sumą SHA-512 każdego zatwierdzonego archiwum przed instalacją
aplikacji lub uruchomieniem bramek. Lokalne repozytorium Git jest obsługiwanym
źródłem i nie wymaga wypchnięcia zmian.

Bieżące procesy budowania pakietów SDK rozwiązują kompilator z pliku lockfile
przestrzeni roboczej. W przypadku historycznej wersji SDK umieść narzędzia
budowania wymagane przez tę rewizję w zmiennej `PATH` izolowanego buildera.
Jeśli jej skrypty budowania wywołują `npx`, dołącz CLI npm dostarczane razem z
przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom
zadeklarowane budowanie pakietu w tym samym obrazie, z tą samą zmienną `PATH`
oraz tą samą polityką sieciową. Potwierdzenie pełnego budowania identyfikuje
powstałe artefakty.

Izolowany katalog kontrolera oddziela rejestracje i wyniki kwalifikacji od
rejestru działającego kontrolera. Utwórz świeży katalog na potrzeby próby,
pozostaw jego demon zatrzymany i użyj tego samego katalogu w obu poleceniach:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający plik `omnitron.config.ts`, który może być
zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w
pliku `package.json` przestrzeni roboczej albo w istniejącym pliku
`scripts/gates.mjs` — nigdy w obu jednocześnie. Jeśli nie zadeklarujesz żadnej
z tych opcji, manifest zapisze wartość `not-run`; sam artefakt nie jest dowodem,
że testy zakończyły się powodzeniem. Zmienna `OMNITRON_HOME` izoluje stan
kontrolera, lecz nie testowe bazy danych, porty aplikacji ani usługi zewnętrzne.
Skonfiguruj je osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje graf zależności produkcyjnych zainstalowany z jego
zamrożonego pliku lockfile. Ponowne wykorzystanie kompilacji uwzględnia w skrócie
efektywne reguły nadpisywania (overrides) pnpm, ich kolejność oraz zawartość
lokalnych archiwów nadpisujących. Pliki kwalifikowane wersją, aliasy, selektory
specyficzne dla pakietu nadrzędnego i usunięcia zależności wchodzą zatem w skład
tej samej tożsamości kompilacji bez konwersji na reguły innego menedżera
pakietów. Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne
wykorzystanie; identyczna kopia robocza pod inną ścieżką tymczasową tego nie
powoduje. Lokalne archiwa nadpisujące muszą pozostawać wewnątrz wybranego
obszaru roboczego i zachowywać swoje zweryfikowane bajty.

Pakiet źródłowy instalowalny przez npm jest innym rodzajem wyniku. Obsługiwane
w nim formy nadpisywania są węższe. W szczególności zapis `parent>child` w pnpm
dotyczy bezpośredniego pakietu potomnego, podczas gdy zagnieżdżone nadpisanie w
npm obejmuje także głębiej położonych potomków. Omnitron odrzuca nieobsługiwaną
konwersję zamiast rozszerzać jej zakres działania. Lokalne archiwa kwalifikowane
wersją również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Operacja ta pakuje zweryfikowany, zainstalowany graf dla wybranego celu. Nie
łagodzi kontroli dopuszczenia źródeł, pliku lockfile, archiwum ani środowiska
uruchomieniowego. Zobacz natywną
[semantykę nadpisywania w pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisywania w pakietach npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów trafiają jako publiczne informacje o pochodzeniu kompilacji
do CLI, Console oraz eksportowanych manifestów. Do uwierzytelniania używaj
pomocnika poświadczeń Git lub agenta SSH. Kompilacje wydań odrzucają zdalne
adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania lub
fragmenty przed sklonowaniem repozytorium lub zapisaniem tych adresów. Zwykłe
nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub niepoprawnie sformułowany manifest jest zgłaszany
jako **nieprawidłowy manifest** (invalid manifest) z bezpiecznym powodem odmowy;
nie jest przedstawiany jako niedokończona kompilacja. Katalog nie udostępnia
jego surowych metadanych, w tym osadzonych manifestów producenta. Kontrola
dopuszczenia sprawdza te same tożsamości bez zmieniania ich przypiętych bajtów.
Przywróć zweryfikowany oryginalny manifest lub utwórz nowe wydanie ze zdalnym
adresem bez poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację w kontrolerze z poziomu CLI lub w Console poprzez **Releases → Build**. Oba sposoby kierują żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania identyfikuje to zadanie we wszystkich klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, dostępne sloty kompilacji oraz obsługę publikacji. Okno dialogowe budowania w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym środowiskiem budującym działającym na wyłączność. Różne projekty mogą budować się równocześnie. Zduplikowane zgłoszenie zostaje odrzucone z podaniem istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler domyślnie uruchamia do dwóch kompilacji jednocześnie albo jedną na maszynie budującej z pojedynczym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU, pamięci, dysku oraz usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródłowy, logi, grupy procesów oraz sygnał anulowania.

Zadania w kolejce i uruchomione są widoczne w widoku projektu **Releases**. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą przeglądać jego postęp. Nadpisania zmiennych środowiskowych wymagają dostępu administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest odzyskuje wynik. Nieukończone zadanie jest oznaczane jako przerwane i dostępne do inspekcji. Aby je ponowić, utwórz nowe zgłoszenie.

#### Wdrożenie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej z docelowym środowiskiem uruchomieniowym, włącznie z plikiem wykonywalnym Node, ABI oraz libc. Uruchamiany na pierwszym planie punkt wejścia `release build` obsługuje izolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dostarczeniu wszystkich bajtów. Bieżące komponenty zapisujące adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Współbieżne publikacje różnych kompilacji pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Współbieżne pomiary tej samej kompilacji są scalane z bieżącym indeksem. Bieżące komponenty odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Przed włączeniem zapisu w formacie 2 zaktualizuj kontrolery, które publikują we współdzielonym magazynie lub z niego pobierają. Bieżące komponenty odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Zainstalowane już aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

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

Widok **Releases → Build a release** udostępnia opcję **Publish verified build to shared store**, gdy kontroler ogłasza skonfigurowany cel publikacji. Oba klienty zlecają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek oraz zbudowaniu wymaganych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić stan ukończonej kompilacji. Izolowana maszyna budująca może nadal uruchomić kompilację na pierwszym planie i opublikować swój sprawdzony katalog poleceniem `release push` ze skonfigurowanej maszyny.

**Releases → Deploy** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Początkowa kontrola odbywa się w trybie tylko do odczytu. Akcja **Fetch and verify** pobiera brakujące wydanie do katalogu kontrolera i powtarza kontrolę dopuszczenia celu. Etap przygotowania wstępnie umieszcza także zainstalowane archiwa dla lokalnego stosu. Operatorzy działający na różnych stosach, którzy żądają tego samego brakującego wydania, współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony na potrzeby analizy. Jawne wywołanie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje węzłów i aplikacji dla wybranego projektu, stosu oraz wydania. Okno dialogowe może otworzyć stos, podczas gdy wykonywanie trwa nadal. Ukończony transfer ani niedostępny kanał postępu nie rozstrzygają wyniku uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie zmian (rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt odzyskiwania specyficzny dla stosu, gdy migracja zmienia utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza rywalizację o zasób. `stack progress` oraz widok wdrażania w Console pokazują zajęty węzeł oraz stos, który go zajmuje. Pozostałe przejęte węzły są zwalniane podczas oczekiwania. Nowa kontrola dopuszczenia poprzedza pierwszą mutację po wystąpieniu rywalizacji. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspekcja pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git, do którego należy, w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły
wejściowe, w tym rejestry, których nazwy plików nie zawierają `migrations`.

Każdy zadeklarowany wpis zawiera ścieżkę źródłową, obiekt blob Git oraz skrót
SHA-256, a także ścieżkę skompilowaną i skrót SHA-256 z faktycznego spakowanego
domknięcia. Mechanizm budujący stosuje tę samą własność baz danych i nadpisania
stosów co wdrożenie. Z opcją `--for <stack>` zapisuje deklaracje tego stosu. Bez
wybranego stosu łączy skonfigurowane stosy i odrzuca sprzeczne powiązania.
Weryfikuje fizyczne pliki oraz zatwierdzone bajty źródłowe bez ewaluacji kodu
aplikacji ani migracji.

Pochodzenie programów nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego importowanego pliku źródłowego. Rejestr
może się zmieniać po dodaniu migracji; jego odcisk palca jest oddzielny od
niezmiennej mapy plików migracji. Współdzielony runner Kysera pozostaje
odpowiedzialny za porównywanie treści zastosowanych migracji z historią bazy
danych. Zaimportowane aplikacje zachowują wpisy producenta. Brak wpisów w
starszym artefakcie oznacza stan **nieznany**, a pusta mapa plików migracji nie
dowodzi braku programów migracyjnych.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą w trybie offline zbadać skompilowane moduły, natywne pliki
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

Pobierz `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie od
sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego oryginalnego
producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót SHA-256 każdego
żądanego pliku. Domyślny magazyn można nadpisać za pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel różny od maszyny wykonującej
inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani
nie zapisuje instalacji. Żądane pliki muszą być fizycznymi, zwykłymi elementami
archiwum. Obliczanie skrótu odbywa się strumieniowo; `includeContents` włącza
pobieranie zawartości do maksymalnie 4 MiB na plik i 16 MiB na żądanie. Można
zażądać do 64 plików, oprócz punktu uruchamiania. Prywatne kopie robocze są
usuwane niezależnie od tego, czy operacja się powiedzie, czy zakończy błędem.
Istniejące limity zasobów weryfikatora pełnego drzewa nadal obowiązują.

Potwierdza to integralność względem zaufanego manifestu, lecz nie uprawnienia
do wdrożenia, przejście bramek wydania, zachowanie aplikacji ani bezpieczeństwo
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchamiania,
domknięcia lub celu zostaje odrzucone. Współdzielony loader weryfikuje wszystkie
archiwa w wybranym wydaniu, więc brakujący lub uszkodzony sąsiedni artefakt
również uniemożliwia inspekcję.

### Dopasowanie środowiska docelowego wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer dependencies).
Zbuduj je z użyciem docelowego systemu operacyjnego, architektury, pliku binarnego Node
oraz biblioteki libc. Polecenie `omnitron release show <release>` oraz sekcja
**Wydania → Zbudowano przy użyciu** wyświetlają środowisko docelowe. Starsze manifesty
pokazują komunikat *Nie zapisano środowiska docelowego*. Dane wyjściowe JSON zawierają
również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego kompletnego pakietu SDK oraz adaptera
rozruchowego. Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf
zależności: bajty pakietów, zależności równorzędne, zależności opcjonalne oraz
tożsamości modułów pozostają dokładnie takie, jakie dopuściła kompilacja.
Niezależnie aktualizowany właściciel wykonania zapewnia nadzór nad procesami oraz
dokładny plik wykonywalny Node; nie zastępuje pakietów Titan ani Omnitron
należących do aplikacji. Commit pakietu SDK aplikacji i commit właściciela to
odrębne tożsamości, które mogą się różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum oraz
weryfikacji domknięcia zależności. Przed uruchomieniem sprawdzają skrót i rozmiar
archiwum, skompilowany punkt wejścia, prywatny graf pakietów, kompletność zawartości,
środowisko docelowe oraz dozwolone opcje Node. Zweryfikowane dostarczanie
działa w trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; zamiast
modyfikować zainstalowane archiwum, przebuduj aplikację dla wymaganego środowiska
docelowego lub napraw zadeklarowane dane wejściowe.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej
uwierzytelnionej, natywnej sondy właściciela wykonania. Weryfikuje ona
zarejestrowanego nadzorcę, aktywny proces, zapieczętowane środowisko uruchomieniowe
oraz prywatny protokół rezydentnego wykonania Netron w wersji 1. Sonda bada
środowisko docelowe za pomocą rzeczywistego pliku wykonywalnego Node właściciela,
niezależnie od kontrolera i powłoki logowania SSH. Proces dopuszczenia porównuje
platformę, architekturę, wersję Node, natywne ABI, skrót SHA-256 pliku
wykonywalnego oraz bibliotekę libc z parametrami środowiska, w którym powstał
każdy artefakt. Zgodny commit frameworka nie zastępuje tego dowodu; różne commity
frameworka są dopuszczalne.

Odbierający backend udostępnia mechanizm rozpakowujący ze swojego poświadczonego
środowiska uruchomieniowego; właściciel wykonania zapewnia powiązanie wykonawcze.
Identyfikator właściciela, PID oraz epoka kontrolera są sprawdzane przed
dostarczeniem, rejestracją i uruchomieniem. Nieznany protokół, sprzężony demon
lub zmienione uprawnienie powodują odrzucenie operacji. Sprawdzenia te zachowują
dotychczasowe wymagania dotyczące ról oraz izolacji odbiorców (recipient fencing);
nie stanowią jednak transakcji rozproszonej między węzłami. Starszy właściciel
wykonania może uruchamiać własny, kompatybilny pakiet SDK aplikacji bez deklarowania
nowszych możliwości potwierdzania uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi odpowiadać
wartości zapisanej w archiwum. Dodatkowe ścieżki modułów, loadery i mechanizmy
wstępnego ładowania (preload) nie mogą zostać poświadczone. Po uruchomieniu
właściciel wykonania weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe
oraz zainstalowane drzewo plików. Potwierdzenie uruchomienia pozwala interfejsowi
CLI i Console odróżnić historię dostarczania od wydania, które faktycznie działa
w procesie.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwie odrębne kwestie. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę uruchomionych aplikacji (online) oraz ich stan zdrowia.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać informację o liczbie aktywnych aplikacji (online). Surowe dane wyjściowe CLI pozostają na węźle odbierającym.

Aprowizacja (provisioning) może poczekać do dwóch minut, gdy jedynymi nieukończonymi sprawdzeniami są pierwsze sondy stanu (health probes) Docker. Przed instalacją aplikacji weryfikuje ona te same tożsamości kontenerów oraz pełny wynik aprowizacji.

### Przypięcie stosu lokalnego {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od kopii roboczej
programisty. Wybrane wydanie wskazuje archiwum oraz manifest używane podczas
przyszłych uruchomień. Konfiguracja zarejestrowanego projektu nadal dostarcza
katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla
którego nigdy nie wybrano wydania, nadal uruchamia się ze swojego drzewa roboczego.

Proces dopuszczenia porównuje źródłowe dane wejściowe konfiguracji z commitem
wydania. Importy względne mogą sięgać do siostrzanych konfiguracji lub plików
współdzielonych w dowolnym miejscu tego samego repozytorium; te pliki oraz
dostarczane katalogi konfiguracji również podlegają sprawdzeniu. W sprawdzeniu
uczestniczy zarówno użyte dowiązanie symboliczne, jak i jego docelowa lokalizacja
po rozwiązaniu ścieżki: zmiana samego dowiązania nie może po cichu wybrać innej
konfiguracji o identycznej bieżącej zawartości bajtowej. Każde użyte dowiązanie
musi być śledzone, w tym dowiązania w ścieżkach katalogów; jego cel po rozwiązaniu
musi pozostawać w obrębie tego samego repozytorium i nie może być ignorowanym
wejściowym plikiem źródłowym. Te same zasady obejmują dowiązania używane przez
dostarczane pliki konfiguracyjne. Nieśledzone lub wychodzące na zewnątrz
dowiązania, ignorowane cele, importowany kod leżący na zewnątrz repozytorium
oraz źródła wewnątrz submodułu Git bez własnego zweryfikowanego powiązania
powodują odrzucenie dopuszczenia.

Błąd podczas inwentaryzacji danych wejściowych przerywa przygotowanie i nie
powoduje cichego zmniejszenia zbioru sprawdzanych plików. Zwykłe ignorowane pliki
uruchomieniowe, takie jak lokalne dla maszyny sekrety odczytywane jawnie przez
konfigurację, pozostają danymi wejściowymi czasu wykonania, których bajty nie są
weryfikowane względem commitu wydania. Wyjątek ten nie dopuszcza ignorowanego
kodu importowanego ani ignorowanego celu użytego dowiązania symbolicznego.
Potwierdzenie źródeł nie poświadcza każdego zewnętrznego pliku ani usługi, które
zaufany kod konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego środowiska docelowego wykonania. Każda
   aplikacja wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności
   produkcyjnych. Aplikacje rozruchowe muszą rozwiązywać własny, kompatybilny
   adapter Titan i Omnitron. Domyślnym spakowanym plikiem rozruchowym jest
   `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w katalogu prywatnym. Może
   odbywać się w czasie, gdy stos obsługuje ruch. Udane przygotowanie może
   zwrócić `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są
   gotowe, ale aktywne aplikacje nadal korzystają z poprzedniego kodu. W przypadku
   lokalnego stosu z niezależnym właścicielem wykonania wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   od tego konkretnego kandydata, zanim będzie mógł zweryfikować zachowanie
   zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Przejrzyj ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Sprawdź ponownie dopuszczenie i uruchom
   `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run`, aby przejrzeć rzeczywiste zasoby przed
   zaplanowaniem zatrzymania. Rozmieszczenie wymagające zatrzymania nadal zgłasza
   ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe dla aplikacji. Aby utrzymać działanie baz danych oraz
   pozostałych kontenerów stosu, przejrzyj wynik polecenia
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   wykonaj ten sam tryb z flagą `--review <digest>`. Zatrzymuje to aplikacje,
   wyłącza automatyczne wznawianie oraz zachowuje własność infrastruktury i wybrane
   wydanie. Przed przejściem dalej zweryfikuj każde potwierdzenie zatrzymania. Pomiń
   flagę `--keep-infrastructure` wyłącznie wtedy, gdy zweryfikowany plan obejmuje
   usunięcie kontenerów. Zachowaj poprzednie wydanie lub drzewo robocze na potrzeby
   odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu (health checks) właściwe dla danego źródła.
   Zwykłe kolejne uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam
   manifest. Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler przechowuje wybrany identyfikator oraz skrót SHA-256 manifestu w bazie
SQLite. Właściciel wykonania utrzymuje aplikacje w stanie izolacji (fenced) podczas
zmiany ich definicji. Jeśli właściciel utraci potwierdzenie w trakcie przełączania,
sprawdź stan stosu przed wywołaniem jawnego uruchomienia kończącego operację.
Zmieniona lub brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wydaniem kolejnego certyfikatu sprawia, że rezydentny właściciel nadal obsługuje
swoje aplikacje, a nadzorca czeka na uzgodnienie stanu. Zobacz [Odzyskiwanie po
awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź, że dotknięte aplikacje zostały zatrzymane,
i uruchom to samo polecenie uruchamiania z identyfikatorem poprzedniego wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj polecenia
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
późniejsze ponowne uruchomienia. Migracje bazy danych, zapisy zewnętrzne oraz
zdarzenia odebrane podczas przestoju wymagają własnego planu kompatybilności
i odzyskiwania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego, niezależnego właściciela wykonania w
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas
budowania. Przydział (alokacja) należący do innego kontrolera pobiera swoje
wydanie z tamtego kontrolera. Lokalna brama (gateway) udostępniająca modyfikowalny
katalog statyczny z drzewa roboczego nie może korzystać z tego wyboru wydania.
Aplikacja polegająca na skrypcie lub dowiązaniu symbolicznym nieznajdującym się
w archiwum musi spakować tę zależność, zanim będzie można ją przypiąć.

### Zmiana aplikacji w stosie lokalnym {#changing-a-local-stacks-applications}

Kiedy w stosie lokalnym dodawane lub usuwane są aplikacje, stosuj ten sam proces
przygotowania wydania, przejrzanego zatrzymania oraz jawnego uruchomienia.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela
wraz z konfiguracją zapisaną w rejestrze. Właściciel musi ogłaszać obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz
przyjęcie wydania w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłasza wymaganą aktualizację właściciela przed
zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa
   producentów dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przejrzyj i zakończ zatrzymanie **całego starego stosu**. Jego zachowany
   wykaz obejmuje również aplikacje usunięte już z konfiguracji docelowej. Użyj
   flagi `--keep-infrastructure`, jeśli jego bazy danych i pozostałe kontenery
   mają nadal działać.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, zwalnia nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza
   standardowe uruchamianie w kolejności zależności. Logi, artefakty oraz
   infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan zdrowia każdej aplikacji. Po
   przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela i jawnie
   ponów wybrane uruchomienie. Odzyskiwanie po zimnym starcie odczytuje ten sam
   wybór z SQLite. Rozruch i automatyczne wznawianie nigdy samodzielnie nie
   usuwają zachowanych aplikacji.

Aby wycofać zmianę, zatrzymaj bieżący stos, przywróć poprzednią konfigurację
i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są
tworzone na podstawie tamtych oryginalnych, zapieczętowanych artefaktów.
Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja
lub nieudany trwały zapis blokują przejście; nie jest to traktowane jako
pomyślne usunięcie.

Osobny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego nadal wymaga jednego przejrzanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to
trwałego, publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji
i nie sprawia, że przełączenie całego stosu staje się bezpieczne bez przeglądu
usług współdzielonych, na które wpływa.

### Tryb deweloperski i wybrane wydanie {#development-mode-and-a-selected-release}

Stos lokalny może uruchamiać swoje zapisane w rejestrze drzewo robocze albo
wybrane wydanie. Lokalny host, kopia robocza projektu użyta jako `cwd` oraz
ustawienie `watch: true` nie oznaczają, że działający kod pochodzi z tej kopii
roboczej. Sprawdź zaobserwowaną tożsamość wydania i punkt wejścia każdej
aplikacji. Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia
HMR; edycja tej kopii roboczej nie zaktualizuje takiego serwera.

Bieżący trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga przejrzanego zatrzymania tego stosu. `project reread`
zachowuje wybrane wydanie. Obecnie nie istnieje trwały przełącznik dla
pojedynczej aplikacji między kodem z drzewa roboczego a kodem z wydania. Nie
podmieniaj zainstalowanego ładunku ani nie redefiniuj prywatnie wpisu
właściciela, aby zasymulować takie działanie: omija to mechanizm wyboru i może
zostać utracone podczas odzyskiwania.

Niezawodne przejście dla pojedynczej aplikacji wymaga tego samego trwale
zapisanego wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki
wraz z przejściem po stronie właściciela ograniczonym do wybranych aplikacji.
Musi ono zachowywać tożsamość pozostałych procesów, przetrwać przerwanie pracy
kontrolera oraz utrzymywać poprzednie źródło na potrzeby wycofania zmian.
Dopóki ten kontrakt nie zostanie zaimplementowany i zakwalifikowany, stosu
zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać
w tryb deweloperski jako poprawki frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć pojedynczą aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładny skrót `manifestSha256` za pomocą
polecenia `omnitron --json release show <release-id>`; Console wyświetla ten
sam skrót w sekcji **Releases → Built with → Manifest SHA-256**. Zapisz obie
wartości w konfiguracji konsumenta:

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

Zbuduj konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza ono
bramki producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło
pakietu oraz cel wykonania. Stare archiwum bez tych rekordów nie może zostać
zaimportowane. Alias konsumenta zmienia nazwę aplikacji w jego stosie; nie
przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przenosi
dokładne bajty manifestu producenta oraz jego archiwum, dzięki czemu pozostaje
samowystarczalny nawet wtedy, gdy samodzielne wydanie producenta zostanie
później usunięte z magazynu. Zagnieżdżone importy zachowują każde odwołanie do
producenta oraz jego niezależne wyniki bramek.

W sekcji **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch
manifestów. Wyjście tekstowe i JSON z CLI pokazują to samo pochodzenie dla
każdej aplikacji. Pola źródłowe najwyższego poziomu konsumenta nadal opisują
jego własną kompilację. Są to zapisane dane wejściowe kompilacji; bieżące
obserwacje uruchomień pozostają w sekcji **Deployment state**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta w sposób opisany
powyżej. Plik wykonywalny Node, ABI oraz platforma producenta muszą pasować do
lokalnego właściciela wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Jej domyślnym katalogiem roboczym jest
zainstalowany pakiet. Jawnie podane `cwd` może wskazywać zewnętrzne
modyfikowalne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z deweloperskiej kopii roboczej. Wpis `releaseFrom` nie może
jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`,
`releaseRoot` ani włączać obserwatora.

Przygotowanie weryfikuje kod bez uruchamiania procedury bootstrap producenta.
Szczegóły wymagań wstępnych i topologii pozostają nieznane do momentu, gdy
deklaracja aplikacji stanie się dostępna w normalnym cyklu życia;
nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego
wydania sprawdzanie migracji porównuje faktyczny pakiet producenta i jego
istniejące pliki migracji. Brak poprzedniego pochodzenia lub zmienione, już
zastosowane migracje blokują aktualizację.

Zdalne wdrażanie importowanej aplikacji jest odrzucane przed rozpoczęciem
provisioningu lub wprowadzeniem zmian w rejestracji. Wymaga ono deklaracji
wdrożeniowych zapisanych przez producenta oraz kompatybilnego zdalnego
właściciela; lokalny import nie zapewnia takich możliwości. Starsi lokalni
właściciele mogą uruchamiać zweryfikowany pakiet, nie zwracając potwierdzenia
uruchomienia. Wybrane wydanie i sprawdzone pliki pozostają użytecznymi
dowodami, jednak żadne z nich nie jest prezentowane jako potwierdzona bieżąca
tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama (gateway)
potrzebuje plików dostarczanych w artefakcie aplikacji. Na przykład brama może
serwować katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama serwuje
jej pliki, a stos nie powinien uruchamiać procesu web. Narzędzie budujące
wydanie dołącza wskazywany artefakt, sprawdza deklarację montowania i zapisuje
wszelkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania
konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowany ładunek i montuje jego katalog w trybie tylko do
odczytu w ścieżce `target`. Diagnostyka stosu w CLI i Console wskazuje
aplikację, usługę oraz `target`, które nadal oczekują na wybór. Widok
topologii może wyświetlać zadeklarowaną usługę jeszcze przed zainstalowaniem
jej artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe
z bajtami dopuszczonymi do jej uruchomienia. Standardowy bootstrap Omnitron
dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan jeszcze
przed inicjalizacją providerów typu eager. Nie wprowadza to zależności od
Omnitron w samym Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje zgadzają się z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta razem z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma kompatybilnego kontraktu pochodzenia. | Zgłaszaj nieznane pochodzenie albo odrzuć operację, która go wymaga. |

Niepoprawnie sformułowane metadane, zmieniony ładunek lub niezgodne środowisko
uruchomieniowe rzucają wyjątek `RuntimeOriginVerificationError`. Błędy te nigdy
nie są zamieniane w kontekst oznaczony jako niedostępny. Zweryfikowane procesy
potomne uruchomione przez bootstrap muszą ładować skompilowane moduły z tej
samej sprawdzonej instalacji. Praca w drzewie roboczym zachowuje standardową
ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Importowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu i commit SDK
oryginalnego producenta. Konsument osobno zapisuje wybrane wydanie oraz alias
aplikacji. Lokalne przygotowanie i zdalne generowanie potwierdzeń używają tego
samego mapowania pochodzenia. Gdy kompatybilny właściciel zweryfikuje
powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego oryginalnego producenta w rozwiniętych danych
dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc
myleni z kolidującymi wdrożeniami. Brakujące lub uszkodzone dane dowodowe
konsumenta nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia
uruchomienia zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają opisanym powyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas
startu nie jest potwierdzeniem uruchomienia od właściciela procesu ani ciągłą
weryfikacją działającej pamięci. Starszy właściciel może uruchamiać aplikację,
podczas gdy tożsamość jej uruchomienia pozostaje niezgłoszona. SDK aplikacji
nie może dodawać nieobsługiwanych możliwości po stronie właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
kopii roboczej źródeł ani wersja pakietu nie mogą tego zastąpić.
Przeglądarkowe obiekty DTO mogą używać `ArtifactIdentity`,
`assertArtifactIdentity` oraz `parseArtifactIdentity` z
`@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików
ani procesów. Parsowanie sprawdza sześć pól tożsamości; nie dopuszcza artefaktu
ani nie dowodzi, że wywołujący podał prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych z tym
kontekstem przed otwarciem zewnętrznego strumienia i zachowuj tożsamość tej
sesji w dalszym przetwarzaniu. Nie oznaczaj ponownie historycznych wierszy ani
komunikatów innego producenta bieżącym środowiskiem uruchomieniowym agregatora.
Brakujące historyczne dowody oznaczaj jawnie.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego punktu wejścia `@omnitron-dev/omnitron/release-archive`,
gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij
świeży katalog przejściowy (staging) zatwierdzonymi plikami, a następnie
wygeneruj skróty przed dodaniem manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie
zapisujące archiwa obsługuje również wewnętrzne dowiązania względne na
potrzeby grafów zależności, sortuje wpisy, zachowuje bity wykonywalności oraz
usuwa znaczniki czasu systemu plików. Tworzenie na wyłączność chroni istniejące
wydanie, gdy dwa procesy budowania zakończą się jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml` w repozytorium. Wybrany
commit projektu określa, w jaki sposób kontroler uzyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze przestrzeni
  roboczej. Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza oryginalne
  archiwa pod kątem skrótów SHA-512 z pliku lockfile, weryfikuje ich wspólny commit
  źródłowy oraz sprawdza zainstalowane pliki pakietów. Sąsiedni checkout Omnitron
  nie jest potrzebny. Archiwa muszą zawierać pełne pole `gitHead`; starsze pakiety
  pozbawione tego dowodu nie pozwalają ustalić commita frameworka. Dane uwierzytelniające
  rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Przestrzeń robocza może przypiąć lokalne archiwa
  tarball frameworka w Git. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`.
  Mechanizm budujący wydania niezależnie buduje ten commit z wybranego źródła,
  porównuje zawartość pakietów z archiwami, sprawdza ich skróty SHA-512 w pliku lockfile
  i weryfikuje zainstalowane pliki pakietów. Żaden dostawca hostingu ani nazwa gałęzi
  nie są wymagane. Manifest zapisany przez projekt konsumujący nie może samodzielnie
  potwierdzić pochodzenia pakietu.
- **Powiązany checkout.** Na potrzeby rozwijania frameworka skieruj dowiązania przestrzeni
  roboczej na pojedynczy checkout Omnitron. Kontroler buduje powiązane pakiety z jego
  czystego klonu. Mieszanie powiązanych pakietów frameworka z pakietami z rejestru powoduje
  niepowodzenie budowania.

### Odczyt wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie dobiegło końca; nie oznacza to, że wydanie
przeszło swoje kontrole. CLI i Konsola interpretują te same zapisane wyniki bramek
oraz artefaktów. Polecenie `release build` kończy się kodem **0** wyłącznie wtedy,
gdy każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie zawiódł,
kodem **1** w przypadku nieudanej kontroli lub artefaktu oraz kodem **2**, gdy brakuje
kontroli albo nie zostały ukończone (w tym przy użyciu `--skip-gates`, przekroczeniu
limitu czasu lub przerwaniu kontroli sygnałem). Błąd ma pierwszeństwo przed nieukończonymi
kontrolami. Sygnały oraz wcześniejsze wyjątki budowania zachowują swoje standardowe
niezerowe kody wyjścia.

Konsola oznacza nieudane budowanie jako zakończone niepowodzeniem, wyświetla konkretną
przyczynę dotyczącą bramki lub artefaktu oraz zachowuje identyfikator wydania, manifest,
logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne kontrole budowania nie
uprawniają do wdrożenia: przy wyborze wydania nadal uruchamiana jest weryfikacja
dopuszczenia obejmująca miejsce docelowe, źródło, środowisko uruchomieniowe, rolę
oraz cykl życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Do sprawdzania
historii kodu źródłowego Omnitron wykorzystuje Git zamiast API dostawcy hostingu.
GitHub, GitLab, prywatne serwery, lustrzane kopie oraz lokalne repozytoria korzystają
z tego samego kontraktu. Repozytorium oficjalnego pakietu jest wartością domyślną
dostarczaną przez jego metadane, a nie wymaganiem platformy.

Wartości domyślne projektu trzymaj obok istniejących bramek wydania w pliku
`package.json` przestrzeni roboczej:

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

Pole `repository` wybiera rzeczywiste źródło SDK. Pole `ref` jest opcjonalne: pełna
wartość `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi; pełna
wartość `refs/tags/...` wymaga zgodności z tym tagiem. Pominięcie tego pola nie
oznacza domyślnie gałęzi `main`. Konfiguracja jest odczytywana z wybranego commita
projektu. Wybór odbywa się zawsze w jednej kolejności: nadpisanie dla danego budowania,
zatwierdzona sekcja `omnitron.framework`, a następnie metadane repozytorium zablokowanego
pakietu frameworka. Starsze pakiety bez metadanych repozytorium używają repozytorium
zadeklarowanego w pakiecie mechanizmu budującego. Praca z powiązanym checkoutem
korzysta z tego checkoutu, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast cichego wyboru innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Poprzez Konsolę lub RPC wybór innego repozytorium SDK albo przekazanie niepustego
nadpisania środowiska wymaga aktywnej sesji administratora oraz trwałego zapisu
intencji w audycie przed rozpoczęciem budowania. Skrypty źródłowe oraz ustawienia
środowiska dla Git, menedżerów pakietów lub interpreterów mogą wykonywać kod jako
użytkownik systemu operacyjnego kontrolera. Audyt zapisuje nazwy zmiennych środowiskowych,
nigdy ich wartości. Pusty obiekt środowiska nie stanowi nadpisania. Operatorzy nadal
mogą budować zarejestrowane projekty, korzystając z zatwierdzonych ustawień źródła
oraz istniejącego środowiska kontrolera. Lokalne CLI działa z uprawnieniami użytkownika
systemu operacyjnego, który je uruchamia; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą
czystej funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`.
Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne
referencje oraz dane uwierzytelniające; nie pobiera kodu ani nie przyznaje uprawnień
do budowania.

Okno dialogowe budowania w Konsoli udostępnia te same opcje w sekcji **Źródło SDK**.
Zwykłe budowania nie wymagają dodatkowych pól. CLI i Konsola raportują w postępie
budowania wybrane repozytorium, referencję oraz dokładny commit. Nadpisania są
zapisywane wraz z żądaniem budowania, a wynikowy manifest zachowuje rozwiązane
repozytorium, dokładny commit oraz każdą wymaganą referencję. Konsola wyłącza
nadpisania bez aktywnych uprawnień administratora albo wtedy, gdy starszy kontroler
nie zgłasza ich obsługi; takie kontrolery zachowują dotychczasowe zachowanie wyboru
źródła. Dane uwierzytelniające muszą pozostać w agencie SSH lub mechanizmie poświadczeń
Git (credential helper); adresy URL zawierające hasła lub tokeny HTTP są odrzucane
przed zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta
HTTP narzędzia pnpm. Czysta, wybrana przestrzeń robocza dostarcza pliki
`pnpm-workspace.yaml` oraz `.npmrc`; konfiguracja użytkownika dostarcza dane
uwierzytelniające, w tym polecenia `tokenHelper` dostępne wyłącznie w konfiguracji
użytkownika. Rejestry dla zakresów (scope), opcje TLS i proxy podlegają tej samej
kolejności pierwszeństwa co zamrożona instalacja. Weryfikacja pobierania nigdy nie
uruchamia haków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty
muszą odpowiadać zatwierdzonemu skrótowi SHA-512, zanim ich zawartość posłuży do
ustalenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub obiektów
Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródła odrzuca
takie nadpisania, ponieważ mogą one zmienić, które repozytorium jest sprawdzane.
Egzekutor wydań dziedziczy klucze z otaczającego środowiska. Wewnętrzne żądanie
do rejestru, które wymaga usunięcia klucza, jest odrzucane przed uruchomieniem
workera; częściowe środowisko nie jest traktowane jako środowisko izolowanego
procesu. Mechanizmy poświadczeń Git oraz konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalny checkout Git zarejestrowanego projektu dostarcza jego wybrany commit; do
sklonowania tych lokalnych danych wejściowych nie jest wymagany dostępny serwis
hostingowy projektu. Jeśli commit lokalnego repozytorium SDK jest dostępny wyłącznie
na maszynie budującej, wskaż je jawnie:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Mechanizm budujący nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz
zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności albo dostępny rejestr; wybór lokalnego Git nie udostępnia brakujących
pakietów. Aby wykonać budowanie całkowicie offline, najpierw przygotuj te zależności
oraz ewentualne dane testowe (fixtures) dla bramek.

Publikacja źródła to osobna obserwacja wykonywana w trakcie budowania. Lokalne
repozytorium może być poprawnym źródłem danych wejściowych bez zdalnej publikacji.
Awaria sieci lub niedostępna historia przodków oznacza stan **niezweryfikowany**
(unverified), a nie dowód na to, że commit nie został opublikowany. Same buforowane
gałęzie śledzące zdalne repozytorium nie potwierdzają publikacji. Polityka stosu
`release.requireOnRemote` decyduje o tym, czy potwierdzona publikacja zdalna jest
wymagana do wdrożenia. Gdy zostanie pominięta lub ustawiona na `false`, publikacja
nie jest warunkiem wstępnym; wydanie nadal musi spełniać wszystkie pozostałe
wymagania. Jawne ustawienie `true` pozostaje egzekwowane, również w przypadku
zaimportowanych producentów. Nadpisania źródła nie pomijają bramek, weryfikacji sum
kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie działa aplikacja.
Praca offline wymaga także, aby wybrane źródła, zależności oraz zadeklarowane bramki
były dostępne w danym środowisku.

W Konsoli sekcja **Wydania → Zbudowano z** oraz polecenie CLI `omnitron release show`
identyfikują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w CLI, aby
sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym stosie wydanie
z rejestru wymaga zweryfikowanego właściciela wykonania oraz zgodnego środowiska
docelowego Node. Jego SDK aplikacji pozostaje dokładnym spakowanym grafem wskazanym
przez producenta; nie musi współdzielić commita SDK właściciela. Sama aktualizacja
backendu może pozostawić starszego właściciela odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania pobiera natywne dowody przy użyciu tych samych
zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego
Netron co instalacja. Nie wnioskuje o zgodności na podstawie publicznej wersji
demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna zdalna
sonda zarządzanego właściciela obsługuje instalacje Linux systemd; instalacja
lokalna weryfikuje swojego rezydentnego właściciela i natywny plik wykonywalny
na hoście lokalnym. Zmiana właściciela albo uprawnienia nadanego kontrolerowi
unieważnia dowód. Niedostępny właściciel, niekompletne środowisko docelowe lub
sprzężony demon skutkują odmową przed jakąkolwiek migracją czy restartem aplikacji.
Usuń wskazaną przyczynę i powtórz sprawdzenie wydania; zmiana znacznika budowania
nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla powiązanych źródeł opcja
`--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza ona dokładny
commit przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza statyczny pakiet (bundle) dla środowiska bramy tego
stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez działające
i zatrzymane bramy, w tym starsze bramy, które montują budowanie bezpośrednio.
Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego budowania:
oryginalne montowanie pozostaje chronione przed czyszczeniem w ramach retencji.
Istniejące karty przeglądarki zachowują dostęp do swoich zasobów z hashem zawartości
po opublikowaniu nowszego budowania.

Opcja `--keep-source` zachowuje klony budowania po zakończeniu z sukcesem. Opcja
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchomić istniejące kontrole przestrzeni roboczej jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` przestrzeni roboczej. Na
przykład ustaw `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy
oba skrypty istnieją. Każdy z nich jest uruchamiany kolejno przez `pnpm run`.
Nieudany lub przerwany skrypt powoduje oznaczenie każdej kolejnej bramki jako
`not-run`. Użyj jednej definicji bramek na przestrzeń roboczą. Projekt dostarczający
zarówno tę listę, jak i `scripts/gates.mjs`, nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest
opisuje, co zostało zbudowane; ślad audytowy demona opisuje, które wydanie przyjął
stos.

## Zrozumienie, co jest zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt zawiera wiele stosów. Wydanie to zapisana kompilacja, którą można wdrożyć na kilku stosach; jej zbudowanie lub pobranie nie uruchamia żadnej aplikacji. Rozdzielaj te obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji oraz spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zarejestrowane wdrożenie | Najnowszy wpis audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i w jakim momencie |
| Migawka publikacji Git | Zapisany wynik publikacji źródeł w momencie kompilacji; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz sekcję **Wydania**. **Stan wdrożenia** zawiera listę jego stosów, ich rozmieszczenie, liczbę działających i skonfigurowanych aplikacji oraz ostatnie zarejestrowane wdrożenie. Ten sam widok pojawia się w szczegółach wydania oraz stosu. Odnośniki łączą widoki stosów i wydań. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra projektu. Nie jest to liczba aktywnych wdrożeń. **Wysokie obciążenie hosta** odnotowuje pięciominutowe średnie obciążenie hosta kompilacji przekraczające liczbę jego rdzeni CPU w chwili zakończenia sprawdzeń; wyniki bramek pozostają odrębne.

Przykładowo wpisy `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa wyłącznie stos zdalny. Historyczne wydanie obok `test` nie dowodzi, że te procesy nadal korzystają z tej kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele procesów raportują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, oryginalną sumę SHA-256 manifestu, sumę SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla **Wydanie startowe zweryfikowane** wyłącznie wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące instancje równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt dopuszczony przy uruchomieniu; nie kontroluje w sposób ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego wpisu audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają nieznane — nie są oznaczane jako zatrzymane ani puste. Potwierdzenia uruchomienia ufają węzłowi, jego właścicielowi procesu oraz lokalnemu systemowi plików; nie stanowią podpisanych atestacji zdalnych chroniących przed przejętym hostem lub innym procesem z uprawnieniami tego samego użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie od pola `launchId` w potwierdzeniu. Wspólny moduł odczytujący wymaga ich zgodności, gdy właściciel dostarcza generację. Dotyczy to wątków roboczych, pul procesów oraz aplikacji złożonych wyłącznie z procesów roboczych, które nie mają jednego głównego PID; `pid: null` nie oznacza, że taka aplikacja się zatrzymała. Zastąpienie procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczne zastąpienie powtarza pierwotną weryfikację pliku wykonywalnego i środowiska loadera przed uruchomieniem nowego procesu. Po ustabilizowaniu się składu właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładnie te żywe procesy potomne nadzorcy oraz procesy robocze puli, które były obserwowane przez cały czas sprawdzania. Zmieniony plik, nieudane dopuszczenie, brakujący proces roboczy lub współbieżne zatrzymanie jawnie utrzymują przyczynę jako **niezaraportowaną**. Zwykłe odnawianie procesów roboczych może zatem odzyskać zweryfikowane potwierdzenie bez restartu całej aplikacji. Częściowo zakończona zmiana rozmiaru może potwierdzić faktyczny skład; gotowość oraz żądana liczba procesów roboczych pozostają odrębnymi obserwacjami.

Nieaktualnej lub niepoprawnie sformatowanej generacji nie można uratować dodatnim PID. Starsi właściciele bez generacji zachowują odczyt oparty na PID; aplikacje bez głównego PID pozostają **niezaraportowane**, dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja backendu nie może wytworzyć tego brakującego dowodu. W stosach rozproszonych każda fizyczna replika ma własną generację i potwierdzenie; wiersz zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje rozstrzygają raport; `2` oznacza niekompletne dowody, w tym niezaraportowane bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. JSON oddziela pola `inventory`, `history` oraz `runningRelease` dla każdego stosu. Starszy format JSON dla `list` i `show` zachowuje pole `deployedOn` dla zgodności i wskazuje jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj akcji **Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna dla użytkowników z uprawnieniami do podglądu; nigdy nie uruchamia się podczas odpytywania statusu i nigdy nie restartuje aplikacji. Węzeł wiąże odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu uruchomienia i punktu wejścia, a następnie oblicza skróty zachowanych archiwów oraz bieżącego bootstrapa. Kontroler dopasowuje sumę SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji. Zmieniony bootstrap lub inna zgłoszona kompilacja frameworka mają status **zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny bootstrap stanowi wyłącznie częściowe sprawdzenie instalacji; pozostałe pliki oraz załadowana pamięć nie zostały zweryfikowane. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany w trakcie inspekcji pozostają jawnie oznaczone, zamiast prowadzić do fałszywego dopasowania. JSON dodaje osobną kolekcję `installed` bez zmiany `runningRelease`; modyfikacje, niejednoznaczność lub niepełna inspekcja również kończą się kodem wyjścia `2`.

Inspekcja ma określone limity: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe na węźle mają 45-sekundowy limit czasu. Stos sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i raportuje wszelkie węzły pominięte z powodu budżetu czasowego. Większe instalacje lub brakujące źródła wymagają osobnego dochodzenia w sprawie integralności. Od użytkownika z uprawnieniami do podglądu nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zarejestrowane wdrożenie. **Git: publikacja zapisana** oznacza, że manifest odnotował pozytywny wynik publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapisanie wyniku negatywnego, w tym źródła jawnie lokalnego. **Git: niezweryfikowane** oznacza, że narzędzie budujące nie mogło potwierdzić publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, stan przesyłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same zapisane w pamięci podręcznej zdalne referencje nie mogą potwierdzić publikacji. Starsze manifesty zachowują słabszą obserwację śledzenia zdalnego repozytorium wykonaną przez ich narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Przebuduj wydanie, aby uzyskać nową obserwację. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani możliwości wycofania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` dla innych klientów. Łączy istniejące API stosów i audytu bez przydzielania zasobów, uruchamiania, zatrzymywania ani wdrażania czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` oraz `link:` są rozwiązywane względem przestrzeni roboczej konsumenta w profilu deweloperskim, również dla zależności przechodnich. Użyj `omnitron sdk registry` dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalny pakiet zbiorczy zawiera pakiety z przestrzeni roboczej oraz lokalne nadpisania archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza poprawność nazwy pakietu w każdym archiwum i zapisuje jego wersję oraz sumę SHA-256 w pliku `BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą powoduje niepowodzenie kompilacji zamiast cichego wyboru opublikowanego pakietu. Kopia jest ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum podczas pakowania przerywa kompilację błędem. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki lockfile również wchodzą w skład pamięci podręcznej kompilacji aplikacji, w tym podmiany tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co pakiety zależne przechodnio. Nadpisania wersji z rejestru również są zachowywane. Pliki binarne specyficzne dla platformy są instalowane w środowisku docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik lockfile, usuń jej lokalne nadpisanie archiwum oraz zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania pakietów Xec lub Kysera porównaj każdą dokładną wersję z zapisaną przez wydawcę sumą SHA-512. Zaakceptowane przesłanie, tag dystrybucyjny oraz możliwe do pobrania archiwum tarball mogą stać się widoczne w różnym czasie. Pobieraj według nazwy pakietu i dokładnej wersji z czystej pamięci podręcznej, aby sprawdzić ten sam indeks, którego używa instalacja. Jeśli ten odczyt zwróci `ETARGET` po zaakceptowaniu przesłania przez npm, zachowaj pierwotne potwierdzenie i ponów odczyt po zaktualizowaniu indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj sumę SHA-512 pobranych bajtów zarówno z wartością integralności z rejestru, jak i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna, zaktualizuj jednocześnie manifesty i plik lockfile. Dowolny wyjątek dotyczący minimalnego wieku wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie kompilacje z osobnych czystych kopii roboczych z tym samym plikiem wykonywalnym Node, tą samą wersją pnpm i tym samym celem. Porównaj środowisko uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego. Aktywne rejestracje wydań nadal odnoszą się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz widok **Wdrożenia** w przestrzeni roboczej projektu lub uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do przydzielania zasobów oraz dostarczania na jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host i nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może dostarczać raporty bez tożsamości przestrzeni roboczej. Console pokazuje je dopiero po użyciu jawnej kontrolki. Korzystaj z widoku **Audyt**, aby przeglądać zarejestrowane uruchomienia, oraz z **Wydania**, aby sprawdzić dowody na to, jaki artefakt załadował proces.

## Walidacja połączonych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron. Narzędzie budujące wydania odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacji mogą używać tej samej walidacji przez punkt wejścia wyłącznie dla Node `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planista odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza przestrzeni roboczej oraz układy wykraczające poza izolowany katalog kompilacji. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią roboczą. Nie zastępuj tej walidacji dozwoloną liczbą dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie dowodzi, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje na węźle stosu sondy należące do danego wydania i uruchamia je
w ramach dzierżawy wdrożeniowej tego stosu. Implementację sond dostarcza sam projekt.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zapisane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zamienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj opcję `releaseStore` w konfiguracji demona, a jej dane uwierzytelniające
przechowuj w sejfie. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pobrania (pull) sprawdza otrzymane wydanie, zanim udostępni je lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair` ponownie zapisuje obiekty,
gdy wykryto uszkodzenie magazynu; jest to jawna operacja naprawcza.

### Prywatny magazyn S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać środowiska budujące na różnych maszynach. Jeśli węzły budujące mają do niego bezpośredni dostęp, użyj jego punktu końcowego HTTPS. Dla usługi MinIO powiązanej z interfejsem pętli zwrotnej (loopback) skonfiguruj węzeł budujący na hoście magazynu z jej lokalnym punktem końcowym. Na pozostałych węzłach budujących dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa narzędzia Xec do otwarcia prywatnego gniazda przekierowania dla każdego transferu. Interfejs CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne powinny pozostać wyłączone. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów danego projektu, a kontom odczytującym przyznaj wyłącznie dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta inspekcja odczytuje samą konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe loopback na różnych maszynach wskazują na osobne usługi, chyba że trasa jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego zasobnika.

Dla współdzielonego magazynu wystaw niezależne dane uwierzytelniające zapisu dla prefiksu każdego projektu oraz dane tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisującym warunkowe operacje PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście magazynu. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Próby zapisu z konta odczytującego oraz zapisu przez węzeł budujący do prefiksu innego projektu, a także anonimowe żądanie GET dla znanego indeksu muszą zakończyć się błędem. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wystaw osobny klucz dla każdego węzła i zapewnij temu kontu prawo odczytu do autoryzowanych kluczy publicznych. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucane miejsce docelowe. Dane uwierzytelniające SSH oraz S3 przechowuj w odpowiednich sejfach poszczególnych węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisaną stopką (unsigned-trailer) w warunkach opisanych w komunikacie dostawcy. Izolowany zasobnik i prywatna sieć nie weryfikują podpisu żądania. [Komunikat bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie odzyskiwalnych artefaktów {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune jedynie raportuje, co zostałoby usunięte. Zastosowane czyszczenie chroni
wydania wskazane w najnowszych wpisach historii wdrożeń. Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma tożsamości, zwykłe zastosowane czyszczenie odmawia działania. Ta
ochrona nie potwierdza tożsamości bieżącego procesu; przed usunięciem jawnie zachowaj artefakty
do odzyskiwania i zbadaj wdrożenia wykonane poza standardowym obiegiem.

Zachowanie artefaktu to tylko jeden z elementów odzyskiwania. Poprzednia wersja aplikacji
musi być nadal zgodna z bieżącym schematem danych. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy oraz narzędzia do obsługi kont specyficzne dla aplikacji należą do repozytorium
aplikacji. Omnitron dostarcza transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenerów używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z zarejestrowanej nazwy projektu, zapisanej wielkimi literami z zamianą znaków interpunkcyjnych
na podkreślenia. Wartości wykorzystują rzeczywisty prefiks kontenerów stosu. Projekt
o nazwie `sample` otrzyma zatem zmienną `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z modułu `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia po stronie serwera/CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól,
aby demon przechowywał dane uwierzytelniające transportu w swoim sejfie. Standardowe potoki CLI i Console
pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się powodzeniem po samym przygotowaniu kompilacji. Aby określić, czy
aktywował również właściwą aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze z modułu
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać temu krokowi. |
| Czy było to przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia całego uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia zero, a także końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla dwóch pierwszych wyników wykrywania ograniczonego zakresem.
Funkcja odrzuca niepowiązane wiersze pochodzące ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Bieżący stan procesu sprawdzisz zgodnie z sekcją
[działające wydanie](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl listę artefaktów kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Obserwuj rozmieszczenie stosów, stan procesów oraz osobną historię wdrożeń |
| `omnitron release show <id>` | Przejrzyj commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Prześlij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj retencję |

Użyj flagi `--help` z wybranym poleceniem, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego przez wersję
pakietu oraz skrót (digest) artefaktu. Ponowna instalacja wersji pakietu nie czyści
aktualnie działającego katalogu. Nieudany transfer, weryfikacja archiwum lub kontrola
celu pozostawiają istniejące pliki aplikacji na miejscu. Zweryfikowane wydania nigdy nie
instalują pakietów po dostarczeniu. Jawna, starsza ścieżka paczki deweloperskiej ma
osobne kontrole instalacji i silnika; nie stanowi ona ścieżki awaryjnej dla odrzuconego
zweryfikowanego wydania.

Potwierdzenie instalacji rejestruje niezmieniony zestaw SDK aplikacji oraz ładunek
(payload), tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie
z fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela zostaje
odrzucone, nawet jeśli bajty jego SDK są identyczne. Przygotowanie nie ewaluuje
modułu aplikacji. Zainstalowany wpis musi przejść kontrolę potwierdzenia przed
introspekcją rozruchową lub uruchomieniem skryptu; brakujące lub zmodyfikowane
potwierdzenie nie może po cichu przekształcić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą się pomyślnie zainstalować i zmigrować przed opublikowaniem nowych definicji rozruchowych. Jeśli jedno z przygotowań zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to wspólna transakcja dla baz danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji nieobjętych wybranym wdrożeniem, aktualizuje ścieżki wydań jawnego kontraktu aktualizacji hosta przy jednoczesnym zachowaniu jego hooków oraz zapisuje prywatne pliki rozruchowe poprzez atomową podmianę plików. Prywatna migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po niepowodzeniu publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi jeszcze, że działające procesy zostały wycofane; sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta, zarejestrowana kopia robocza musi pozostać na rewizji A, podczas gdy
jej opublikowana gałąź jest gotowa na rewizję B. Na potrzeby pojedynczej operacji
`xec update stack-auto` umieść obiekt `publishedSource` w sekcji `builder` w osobnej
prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełne SHA rewizji A. Aktywna gałąź, jej lokalna referencja oraz HEAD muszą być zgodne. |
| `commit` | Pełne SHA rewizji B — innego commita będącego potomkiem A. Lokalna referencja śledząca zdalną gałąź oraz gałąź rozgłaszana przez repozytorium zdalne muszą wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch) zapisany małymi literami, bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć jeden adres URL pobierania (fetch) oraz jeden identyczny adres URL wysyłania (push). |

Wydawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając
zarejestrowaną kopię roboczą i jej zależności na miejscu. Zmiana którejkolwiek
z rewizji lub zdalnego repozytorium przed wysłaniem blokuje aktualizację. Zachowaj
tę samą politykę podczas przeglądu, przygotowania, aktywacji oraz uzgadniania po
utracie odpowiedzi. Późniejsza zmiana gałęzi nie pozwala stwierdzić, czy wysłana
operacja została wykonana. Sprawdź jej potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza flagę `--watch`. Pomiń pole `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Wstępne przygotowanie bramy podczas obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj wstępnego przygotowania (staging) podczas
**pierwszego** dostarczenia Files. Z poziomu zbudowanej kopii roboczej kontrolera
z przejrzaną polityką aplikacji zatrzymaj się na etapie przygotowania, aby
zweryfikować wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydujące, podczas gdy pierwotna witryna nadal
działa. Istniejące przygotowanie zachowuje swoje oryginalne dane wejściowe. Podczas
aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz przejrzane
drzewa źródłowe i docelowe. Powrót sprawdza również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą obsługiwać
flagę `--stage-gateway-lua`. Dołącz ją razem z `--stage-direct-gateway` przy
pierwszym przygotowaniu. W zamontowanym drzewie może zmienić się tylko jeden zwykły
plik `lua/<name>.lua` z uprawnieniami `0644`. Katalog musi pozostać zamontowany
w trybie tylko do odczytu w tym samym kontenerze bramy.

Podczas utrzymanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i po walidacji zezwala na jedno przeładowanie. Musi zaobserwować
stabilne procesy robocze (workers) zastępujące poprzednie pod tym samym procesem
głównym (master). Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od
oczekiwanego stanu (drift), zachowaj obie kompilacje, zapis zatrzymania oraz dziennik
odbiorcy. Uzgodnij operację przed podjęciem kolejnego działania. Nie powtarzaj
przeładowania.

Jeśli przesyłanie bramy bezpośredniej zostanie odrzucone przed publikacją, odbierające
CLI kończy działanie z błędem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik odbiorcy
bez modyfikowania aktywnego selektora ani działających aplikacji. Zarówno kontroler,
jak i odbierające CLI mogą przejrzeć pojedynczą ponowną próbę wyłącznie dla plików
statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponownej próby pomiń flagi `--stage-direct-gateway` oraz
`--stage-gateway-lua`; Xec odtwarza pierwotne dane wejściowe etapu staging z dziennika
przygotowania. Przegląd weryfikuje oryginalne żądanie, oba zainstalowane drzewa
aplikacji u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1 sprawdza
pojedyncze, nienaruszone, odrzucone przesłanie zgodne z rozmiarem archiwum oraz
skrótem SHA-256; protokół 2 weryfikuje typowaną pieczęć odrzucenia). Ponowna próba
przygotowuje (staging) wyłącznie drzewo statyczne bez ponownego instalowania aplikacji,
przełączania selektora ani przeładowywania bramy.

W przypadku lokalnego stosu drzewa roboczego z zachowanymi kontenerami zapoznaj się
z poleceniem [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby
przejrzeć i poświadczyć jedną lokalną zmianę w pliku `lua/*.lua` względem commitów
Git oraz aktywnych zamontowanych plików.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby publiczne.
Wybierz jeden identyfikator węzła lub flagę `--local` i przekaż `--request` wraz
z właścicielem oraz przypiętymi wykazami źródeł. Potwierdzenie informuje o plikach
dodanych oraz ponownie użytych. Dzięki temu stare chunki z hashami mogą pozostać
dostępne dla przeglądarek podczas przełączenia.

Protokół wdrożeniowy wykorzystuje ukryte polecenia odbiorcy uruchamiane na
zarejestrowanym koncie usługowym z prywatnymi deskryptorami archiwum o uprawnieniach
`0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolą tożsamości
deskryptora przed publikacją: `omnitron fleet verify-published` weryfikuje oba
zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static`
sprawdza konto usługowe oraz prywatny katalog blokad, `omnitron fleet receive-static`
strumieniuje i waliduje archiwum przez stdin, `omnitron fleet review-static` sprawdza
dowód odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza
lub przełącza selektor bezpośredni, a `omnitron fleet gateway-operation` obsługuje
zatwierdzoną publikację. Uruchamiaj przejrzany przepływ pracy wdrożeniowej zamiast
wywoływać te procesy robocze ręcznie. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktualnie obsługiwany wykaz aplikacji z konfiguracją, którą nowy demon załadowałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej jeszcze przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego (forked) demona jest przechwytywany i ponownie używany przy kontrolowanym restarcie, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą zakończyć się pomyślnie kontrole stanu zdrowia specyficzne dla aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź zgodność silnika aplikacji i użyj środowiska uruchomieniowego lub konfiguracji nadzorcy (supervisor) o jawnie określonym zakresie, gdy aktualizujesz host uruchamiający inne oprogramowanie.
