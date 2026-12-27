---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, potwierdzaj na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "833598c43be96c95"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Kompilacja uruchamia się w czystych klonach i zapisuje swoje bramki,
artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Zapewnij runnerowi kompilacji osobny dostęp do odczytu. Zweryfikuj dostępność przypiętych wersji przed utworzeniem wydania.

Zatwierdź dokładne wersje platformy w katalogu pnpm i wynikowym pliku lockfile
rejestru. W przypadku lokalnego checkoutu frameworka polecenie `omnitron sdk init`
przygotowuje niewielki hook pnpm dla repozytorium konsumenta. Zatwierdź ten hook
wraz ze zaktualizowanym plikiem lockfile. Zatrzymaj aplikacje działające z drzewa
roboczego przed zmianą ich zainstalowanych zależności. Z poziomu przestrzeni
roboczej konsumenta:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie
w importerach przestrzeni roboczej. Prywatny profil w katalogu `.omnitron/dev-sdk`
dostarcza lokalne nadpisania i blokadę pnpm dla zwykłych instalacji, poleceń
testowych oraz środowisk IDE. Pozostaw polecenie uruchomione podczas edycji
platformy. Obserwuje ono zmiany w kodzie źródłowym, czeka na pomyślne
zakończenie kompilacji, a następnie odświeża dotknięte aplikacje online, których
polityka obserwowania jest włączona we wskazanym stosie lokalnym. Frontend Vite
może serwować zbudowane moduły wybranych pakietów przez swoją zwykłą ścieżkę HMR.
Pomiń `--stack`, aby samodzielnie zarządzać przeładowaniem aplikacji. Użyj
`--no-watch`, aby zainstalować profil oddzielnie. Wznów pracę poleceniem
`omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany, ale
obserwator jest procesem pierwszoplanowym: zatrzymuje się po zakończeniu tego
polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności i wyniki
kompilacji w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest oddzielona od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładnie poprzednie bajty SDK bez ponownej kompilacji ani kolejnego rozwiązywania
zależności. Umieść pamięć podręczną na wolumenie deweloperskim z wystarczającą
ilością miejsca na raportowany rozmiar zachowywanych bajtów. Jawna jednorazowa
przebudowa lub zweryfikowane uruchomienie również zachowuje kopię odzyskiwania,
gdy wybór jest już aktywny. Trafienie w pamięć podręczną Turbo nadal może
zastąpić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK nazywa kolejną fazę i podaje
czas trwania ukończonej fazy wraz z łącznym czasem, jaki upłynął.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Raportowany rozmiar w MiB obejmuje zależności oraz wygenerowane wyniki kompilacji.

Odczyty plików, sprawdzanie danych wejściowych oraz niezależne kopie działają
z ograniczoną współbieżnością. Dowód zapisuje zawartość, uprawnienia i dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie,
wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego
katalogu tymczasowego. Odzyskiwanie odrzuca obce modyfikacje lub przerwany zapis,
którego własności nie da się ustalić. Zatrzymaj konsumentów źródła przed
odzyskiwaniem; przekroczenie limitu czasu nie jest dowodem, że stary proces
zapisujący zakończył pracę.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i żąda jednego uruchomienia dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje
zarządzające własnym HMR (`watch: false`) są raportowane oddzielnie. Dodaj
`--no-watch`, aby wykonać pojedyncze zweryfikowane uruchomienie.

`omnitron --json sdk status` raportuje aktywne pochodzenie oraz zweryfikowaną
liczbę importów. Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia
względem bieżących generacji właściciela.
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie
odpowiadające dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, hasze pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego źródła wejściowego dla kompilacji wydań. W przypadku wydania z archiwów vendored podaj pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe do odtworzenia kompilacji. Builder sprawdza archiwa przed instalacją projektu. Użyj `omnitron sdk recover`, jeśli zmiana dystrybucji została przerwana.

## Przebudowa artefaktu {#rebuilding-an-artifact}

Docelowa kompilacja rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystym checkoucie,
a następnie stosuje deklaracje z pliku ekosystemu, nadając im pierwszeństwo
w przypadku kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz
statyczne zasoby bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik
stosów zatrzymuje kompilację.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe
repozytorium na wybranym commicie i odczytuje tę konfigurację z jej
zarejestrowanej ścieżki. Zaczynając od tego miejsca, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml` aż do katalogu głównego repozytorium. Katalog
tego pliku lockfile odpowiada za instalację zależności, kompilacje przestrzeni
roboczej i bramki. Zagnieżdżona konfiguracja może współdzielić plik lockfile
monorepo. Manifest zapisuje jej ścieżkę względną w `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
bootstrapowej. Podczas pakowania builder rozwiązuje jej publiczny punkt wejścia
wewnątrz zainstalowanego grafu zależności aplikacji. Zależność Titan dostarczana
wyłącznie przez nadrzędną przestrzeń roboczą nie przechodzi tego sprawdzenia
przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych plików
lockfile i przypiętego menedżera pakietów. Znacznik czasu kompilacji w czystym
pakiecie frameworka jest czasem commita; rekord wydania zapisuje, kiedy
kompilacja faktycznie została uruchomiona. Eksport źródła bez metadanych Git może
dostarczyć `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych dla znacznika
kompilacji. CI porównuje sumy SHA-256 dwóch niezależnie skompilowanych
i spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub
uprawnienia do wykonywania zmienia hasz.

Identyczne hasze archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują one działającego procesu ani nie dowodzą, że zależności natywne
zbudowane dla systemu macOS zadziałają na systemie Linux. Podczas sprawdzania
stosu użyj potwierdzenia uruchomienia oraz środowiska uruchomieniowego miejsca
docelowego.

### Wybór pamięci masowej dla kompilacji {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów i czyszczenie korzystają
z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania znajdują się w
`$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną
w środowisku zarówno kontrolera, jak i CLI, aby umieścić checkouty źródeł,
zainstalowane zależności kompilacji, logi i artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku kompilacji. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi być ścieżką bezwzględną i już istnieć. Niedostępny dysk
kończy operację niepowodzeniem; Omnitron nie tworzy zastępczej ścieżki
montowania ani nie wraca do dysku systemowego. Tymczasowe wyniki kompilacji
używają unikalnego prywatnego katalogu w systemowym katalogu tymczasowym
(`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy proces potomny otrzymuje
ten prywatny katalog; normalne zakończenie, niepowodzenie oraz anulowanie
usuwają go. Nagłe przerwanie procesu kompilacji może pozostawić dane robocze.
Utrzymuj krótką ścieżkę do katalogu tymczasowego, gdy testy tworzą gniazda
uniksowe. `--keep-source` zachowuje checkouty źródeł, ale nie pliki tymczasowe.

Wybór pamięci masowej należy do hosta. Nadpisania środowiska na poziomie
pojedynczej kompilacji nie mogą zmienić tych ścieżek. Zmiana katalogu nie
migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz
skoordynuj wszelkie przeniesienia z aktywnymi kompilacjami i wdrożeniami.
Działający kontroler musi otrzymać to samo ustawienie poprzez zwykłą,
zweryfikowaną aktywację.

### Kwalifikacja oddzielnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdym checkoucie przy użyciu docelowej wersji Node
i wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innego checkoutu ponownie wykorzystuje również stan i dowiązania
przestrzeni roboczej tamtego checkoutu; same zgodne pliki lockfile nie czynią go
instalacją tego checkoutu. Zamiast tego współdziel
[magazyn adresowany treścią](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżym checkoucie uruchom normalnie zadeklarowane
sprawdzenia projektu:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj `--offline` podczas instalacji, gdy magazyn zawiera już każdy wymagany
pakiet. Brakujący pakiet oznacza niespełnione wymaganie wstępne. Zachowaj plik
lockfile, sprawdzanie integralności archiwów oraz dozwolone skrypty kompilacji
w stanie nienaruszonym. Bezpośrednie uruchomienie bazowego pliku binarnego testów
może pomóc w zdiagnozowaniu błędu, ale nie dowodzi, że zwykły punkt wejścia
menedżera pakietów zakończył się powodzeniem. Zależności natywne muszą być
zgodne z wybraną wersją Node, systemem operacyjnym i architekturą.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia. Dla
wydania zatwierdź zamierzony kod źródłowy i użyj istniejącego buildera. Tworzy
on świeże klony, instaluje zależności z zamrożonego pliku lockfile oraz zapisuje
zadeklarowane bramki i artefakty. W przypadku archiwów frameworka typu vendored
podaj ich pełną rewizję źródłową oraz lokalne repozytorium, które ją zawiera;
builder odtwarza i weryfikuje ich bajty. Odtwarzanie wykonuje zadeklarowane
przez framework polecenie `pnpm run build`, włącznie z wszelkimi pomocniczymi
krokami generowania i deklaracji, z wyłączonym odczytem pamięci podręcznej Turbo.
Nie zastępuje go częściową listą zadań. Wynik musi być zgodny z sumą SHA-512
każdego zatwierdzonego archiwum przed uruchomieniem instalacji aplikacji lub
bramek. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga
wypchnięcia (push).

Aktualne kompilacje pakietów SDK rozwiązują kompilator z pliku lockfile
przestrzeni roboczej. W przypadku historycznego SDK zachowaj narzędzia
kompilacji wymagane przez daną rewizję w zmiennej `PATH` odizolowanego buildera.
Jeśli jej skrypty kompilacji wywołują `npx`, uwzględnij CLI npm dostarczane
z przypiętą dystrybucją Node.js. Uruchom zadeklarowaną kompilację pakietu w tym
samym obrazie, z tą samą zmienną `PATH` i polityką sieciową, przed
zakwalifikowaniem pełnego wydania. Potwierdzenie pełnej kompilacji identyfikuje
wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje kwalifikacyjne i wyniki
spoza spisu działającego kontrolera. Utwórz świeży katalog dla tej próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający `omnitron.config.ts`, który może być zagnieżdżony
w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w pliku
`package.json` przestrzeni roboczej lub w istniejącym `scripts/gates.mjs`, nigdy
w obu miejscach jednocześnie. Bez żadnego z nich manifest zapisuje `not-run`;
artefakt nie stanowi dowodu, że testy zakończyły się powodzeniem.
`OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty
aplikacji ani usługi zewnętrzne. Skonfiguruj je oddzielnie dla sprawdzeń
projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany z
zamrożonego pliku lockfile. Ponowne użycie kompilacji uwzględnia w skrócie
(hashu) efektywne reguły nadpisań pnpm, ich kolejność oraz zawartość lokalnych
archiwów nadpisań. Pliki z kwalifikatorem wersji, aliasy, selektory zależne od
pakietu nadrzędnego i usunięcia zależności uczestniczą zatem w tej samej
tożsamości kompilacji bez konwersji na reguły innego menedżera pakietów. Zmiana
bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczny
checkout w innej ścieżce tymczasowej — nie. Lokalne archiwa nadpisań muszą
pozostać wewnątrz wybranego obszaru roboczego i zachować zweryfikowane bajty.

Pakiet źródłowy instalowalny przez npm to inny rodzaj artefaktu wyjściowego.
Zakres obsługiwanych w nim form nadpisań jest węższy. W szczególności zapis
`parent>child` w pnpm wskazuje bezpośrednią zależność potomną, podczas gdy
zagnieżdżone nadpisanie w npm obejmuje również dalszych potomków. Omnitron
odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej działanie. Lokalne
archiwa z kwalifikatorem wersji również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Tworzy to pakiet ze zweryfikowanym, zainstalowanym grafem dla wybranego
środowiska docelowego. Nie łagodzi to kontroli dopuszczenia kodu źródłowego,
pliku lockfile, archiwów ani środowiska uruchomieniowego. Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań w pakiecie npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznym zapisem pochodzenia kompilacji
(provenance) w CLI, Console oraz eksportowanych manifestach. Do uwierzytelniania
używaj mechanizmu Git credential helper lub agenta SSH. Kompilacje wydań
odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry
zapytania lub fragmenty, zanim dojdzie do klonowania lub zapisania tych adresów.
Zwykłe nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają
obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako
**nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest
prezentowany jako niedokończona kompilacja. Katalog nie udostępnia jego
surowych metadanych, w tym osadzonych manifestów producenta. Kontrola
dopuszczenia sprawdza te same tożsamości bez zmiany ich przypiętych bajtów.
Przywróć zweryfikowany oryginalny manifest lub utwórz nowe wydanie z adresem
zdalnym niezawierającym poświadczeń; edycja wybranego manifestu unieważnia jego
skrót (digest).

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację w kontrolerze z poziomu CLI lub widoku **Wydania → Zbuduj** w Console. Obie metody wysyłają żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania pozwala śledzić je w różnych klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji i obsługę publikacji. Okno dialogowe kompilacji w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym procesem budującym (builderem). Różne projekty mogą być budowane równolegle. Zduplikowane zgłoszenie zostaje odrzucone wraz z identyfikatorem istniejącego zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Domyślnie kontroler uruchamia do dwóch kompilacji jednocześnie albo jedną na maszynie budującej z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU, pamięci, dysku i usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce i uruchomione pojawiają się w widoku **Wydania** projektu. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, ale pomija ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie jest oznaczane jako przerwane i dostępne do inspekcji. Aby je ponowić, utwórz nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Kompiluj na maszynie zgodnej z docelowym środowiskiem wykonawczym, w tym pod względem pliku wykonywalnego Node, ABI i libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dostarczeniu wszystkich bajtów. Bieżące procesy zapisujące adresują każdy ładunek (payload) za pomocą SHA-256 i zatwierdzają indeks w formacie 2 przy użyciu warunkowego żądania S3 PUT. Współbieżni wydawcy z różnymi kompilacjami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego ładunku. Równoczesne pomiary tej samej kompilacji są scalane względem bieżącego indeksu. Procesy odczytujące weryfikują każdy ładunek i manifest przed zainstalowaniem wydania.

Przed włączeniem zapisu w formacie 2 zaktualizuj kontrolery, które publikują we współdzielonym magazynie lub z niego pobierają. Bieżące procesy odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we współdzielonym magazynie**, gdy kontroler ogłasza skonfigurowany cel publikacji. Oba interfejsy klienckie wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek weryfikacji i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca nadal może uruchomić kompilację pierwszoplanową i opublikować swój sprawdzony katalog poleceniem `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu akceptują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa w trybie tylko do odczytu. Opcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i ponawia kontrolę dopuszczenia dla środowiska docelowego. Etap przygotowania udostępnia również zainstalowane archiwa dla lokalnego stosu (staging). Operatorzy na różnych stosach żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony na potrzeby analizy. Jawne polecenie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje dotyczące węzłów i aplikacji dla wybranego projektu, stosu i wydania. Z okna dialogowego można otworzyć stos, gdy wykonywanie trwa nadal. Zakończony transfer ani niedostępny strumień postępu nie przesądzają o zakończeniu uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie (rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchomienia. Sprawdź zgodność bazy danych i zachowaj punkt przywracania specyficzny dla stosu, gdy migracja zmienia utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeń chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go zajmuje. Pozostałe przejęte węzły są na czas oczekiwania zwalniane. Nowa kontrola dopuszczenia poprzedza pierwszą mutację po ustąpieniu konfliktu. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice własności i scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój nadrzędny pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły
wejściowe, w tym rejestry, których nazwy plików nie zawierają `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt Git blob i skrót
SHA-256, a także skompilowaną ścieżkę i skrót SHA-256 z rzeczywistego
spakowanego domknięcia (closure). Proces budujący stosuje te same zasady
własności baz danych i nadpisania stosów co wdrożenie. Z flagą `--for <stack>`
zapisuje deklaracje tego stosu. Bez wybranego stosu łączy skonfigurowane stosy i
odrzuca sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty
źródłowe bez wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr
może się zmieniać podczas dodawania migracji; jego odcisk palca (fingerprint)
jest niezależny od niezmiennej mapy plików migracji. Współdzielony runner Kysera
pozostaje odpowiedzialny za porównywanie treści zastosowanych migracji z
historią bazy danych. Zaimportowane aplikacje zachowują zapisy producenta.
Brakujące zapisy w starszym artefakcie oznaczają stan **nieznany**, a pusta mapa
plików migracji nie dowodzi braku programów migracji.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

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

Pobierz `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie od
sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego pierwotnego
producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót SHA-256 każdego
żądanego pliku. Domyślny magazyn można nadpisać za pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje środowisko docelowe inne niż
maszyna wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia
właściciela ani nie rejestruje instalacji. Żądane pliki muszą być fizycznymi
zwykłymi elementami archiwum. Obliczanie skrótów odbywa się strumieniowo; opcja
`includeContents` zezwala na dołączenie co najwyżej 4 MiB na plik i 16 MiB na
żądanie. Oprócz punktu wejścia uruchamiania można zażądać maksymalnie 64 plików.
Prywatne kopie robocze są usuwane zarówno po sukcesie, jak i po błędzie. Nadal
obowiązują istniejące limity zasobów weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do
wdrożenia, zaliczonych bramek wydania, zachowania aplikacji ani bezpieczeństwa
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchamiania,
domknięcia lub celu jest odrzucane. Współdzielony loader weryfikuje wszystkie
archiwa w wybranym wydaniu, dlatego brakujący lub uszkodzony sąsiedni artefakt
również powoduje odrzucenie inspekcji.

### Dopasuj cel wykonawczy {#match-the-execution-target}

Sprawdzone archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne. Zbuduj je
dla docelowego systemu operacyjnego, architektury, pliku binarnego Node oraz
biblioteki libc. Polecenie `omnitron release show <release>` oraz sekcja
**Wydania → Zbudowano przy użyciu** wyświetlają cel wykonawczy. Starsze manifesty
wyświetlają *Nie zapisano celu*. Wyjście JSON zawiera również skrót pliku
wykonywalnego Node.

Aplikacja posiada własne, kompletne SDK oraz adapter rozruchowy (bootstrap).
Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf zależności:
bajty pakietów, zależności równorzędne, zależności opcjonalne i tożsamości modułów
pozostają dokładnie takie, jakie zostały dopuszczone podczas budowania.
Niezależnie aktualizowany właściciel zapewnia nadzór nad procesami oraz właściwy,
ściśle określony plik wykonywalny Node; nie podmienia on pakietów Titan ani
Omnitron aplikacji. Commit SDK aplikacji oraz commit właściciela stanowią odrębne
tożsamości i mogą się różnić.

Obie ścieżki wykorzystują to samo ograniczone rozpakowywanie archiwum oraz
weryfikację domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum,
skompilowany punkt wejścia, prywatny graf pakietów, kompletność zawartości, cel
wykonawczy oraz dozwolone opcje Node. Weryfikowane dostarczanie działa w trybie
offline, bez instalowania zależności i bez ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; przebuduj
wydanie dla wymaganego celu albo napraw zadeklarowane dane wejściowe, zamiast
modyfikować zainstalowane archiwum.

Zdalne dopuszczenie i weryfikowane dostarczanie korzystają z tej samej
uwierzytelnionej, natywnej sondy właściciela. Sprawdza ona zarejestrowanego
nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonywania Netron w wersji 1. Sonda mierzy cel
wykonawczy za pomocą rzeczywistego pliku wykonywalnego Node używanego przez
właściciela, niezależnie od kontrolera oraz powłoki logowania SSH. Dopuszczenie
porównuje platformę, architekturę, wersję Node, natywne ABI, skrót SHA-256 pliku
wykonywalnego oraz bibliotekę libc z danymi producenta każdego artefaktu. Zgodny
commit frameworka nie może zastąpić tego dowodu; różne commity frameworka są
prawidłowe.

Odbierający backend dostarcza ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego, a właściciel zapewnia powiązanie wykonawcze. Identyfikator
właściciela, PID oraz epoka kontrolera są weryfikowane przed dostarczeniem,
rejestracją i uruchomieniem. Nieznany protokół, sprzężony demon lub zmienione
uprawnienie powodują odrzucenie operacji. Sprawdzenia te zachowują istniejące
wymagania dotyczące ról i izolacji odbiorców; nie stanowią jednak transakcji
rozproszonej między węzłami. Starszy właściciel może uruchamiać własne, zgodne
SDK aplikacji bez deklarowania nowszych możliwości obsługi potwierdzeń
uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi odpowiadać
wartości zapisanej w archiwum. Dodatkowe ścieżki modułów, moduły ładujące
(loaders) oraz ładowane wstępnie (preloads) nie mogą zostać poświadczone. Po
uruchomieniu właściciel weryfikuje punkt wejścia aplikacji, środowisko
uruchomieniowe oraz zainstalowane drzewo plików. Potwierdzenie uruchomienia
pozwala CLI i Console odróżnić historię dostarczania od wydania faktycznie
działającego w procesie.

### Zinterpretuj zdalne uruchomienie po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler potrafi potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę aplikacji online oraz stan zdrowia aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać ograniczoną zakresem diagnostykę odbiorcy. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utracone połączenie z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę aplikacji online. Surowe wyjście CLI pozostaje na węźle odbierającym.

Przygotowanie środowiska (provisioning) może poczekać do dwóch minut, gdy jedynymi niezakończonymi sprawdzeniami są pierwsze sprawdzenia stanu zdrowia Docker. Przed instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz kompletny wynik przygotowania środowiska.

### Przypnij lokalny stos {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od kopii roboczej
dewelopera. Wybrane dla niego wydanie wskazuje archiwum i manifest używane przy
przyszłych uruchomieniach. Konfiguracja zarejestrowanego projektu nadal dostarcza
katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla
którego nigdy nie wybrano wydania, nadal uruchamia się z drzewa roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub współdzielonych plików
w dowolnym miejscu tego samego repozytorium; te pliki oraz dostarczane katalogi
konfiguracji uczestniczą w sprawdzeniu. Zarówno użyte dowiązanie symboliczne, jak
i jego rozwiązany cel biorą udział w weryfikacji: zmiana samego dowiązania nie
może po cichu wybrać innej konfiguracji o identycznej bieżącej zawartości bajtowej.
Każde użyte dowiązanie musi być śledzone, włącznie z dowiązaniami w ścieżkach
katalogów; jego rozwiązany cel musi pozostawać w obrębie tego samego repozytorium
i nie może być ignorowanym źródłowym plikiem wejściowym. Te same zasady obejmują
dowiązania używane przez dostarczane pliki konfiguracji. Nieśledzone lub
wychodzące na zewnątrz repozytorium dowiązania, ignorowane cele, importowany kod z zewnątrz
repozytorium oraz kod źródłowy w podmodule Git bez własnego zweryfikowanego
powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie i nie zawęża po
cichu zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie
jak lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację, pozostają
danymi uruchomieniowymi, których bajty nie są weryfikowane względem commitu wydania.
Wyjątek ten nie sprawia, że ignorowany importowany kod ani ignorowany cel użytego
dowiązania symbolicznego stają się dopuszczalne. Potwierdzenie źródeł (source
receipt) nie poświadcza każdego pliku zewnętrznego ani usługi, które zaufany kod
konfiguracji może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonawczego. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności
   produkcyjnych. Aplikacje rozruchowe (bootstrap) muszą rozwiązywać własny,
   zgodny adapter Titan i Omnitron. Domyślnie spakowanym plikiem rozruchowym
   jest `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać
   inny skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w katalogu prywatnym.
   Może działać, gdy stos obsługuje ruch. Pomyślne przygotowanie może
   zgłosić `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są
   gotowe, lecz aktywne aplikacje nadal korzystają z poprzedniego kodu.
   W przypadku lokalnego stosu z niezależnym właścicielem wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   od tego konkretnego kandydata, zanim będzie mógł przeanalizować zachowanie
   zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Przeanalizuj ewentualne błędy przechwytywania
   dla poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal będzie zgłaszać ten stan.
3. Zapisz bieżący wybór na podstawie wyniku
   `omnitron --json stack status <project> <stack>` i uzgodnij okno serwisowe
   dla aplikacji. Aby utrzymać działanie baz danych i innych kontenerów stosu,
   przejrzyj plan za pomocą
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`,
   a następnie uruchom ten sam tryb z opcją `--review <digest>`. Zatrzyma to
   aplikacje, wyłączy automatyczne wznawianie oraz zachowa własność infrastruktury
   i wybrane wydanie. Przed przejściem dalej zweryfikuj każde potwierdzenie
   zatrzymania. Pomiń opcję `--keep-infrastructure` wyłącznie wtedy, gdy
   przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie
   lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz sprawdzenia stanu zdrowia właściwe dla
   danego źródła. Kolejne zwykłe uruchomienie, w tym odzyskiwanie kontrolera,
   wybierze ten sam manifest. Przeładowania projektu zachowują fizyczny punkt
   wejścia wydania.

Kontroler zapisuje wybrany identyfikator oraz skrót SHA-256 manifestu w bazie
SQLite. Właściciel utrzymuje aplikacje w izolacji podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu,
zanim wywołasz jawne uruchomienie w celu dokończenia operacji. Zmieniona lub
brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera upewnij się, że wartość
`execution.recovery.status` dla nowej generacji wynosi `ready`. Zatrzymanie lub
uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu sprawia, że rezydentny właściciel nadal obsługuje swoje
aplikacje, a nadzorca oczekuje na uzgodnienie stanu. Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź, że objęte nią aplikacje zostały zatrzymane,
i uruchom to samo polecenie startu z identyfikatorem poprzedniego wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj polecenia
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
kolejne restarty. Migracje baz danych, zewnętrzne zapisy oraz zdarzenia, które
dotarły w trakcie przestoju, wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga podłączonego, niezależnego właściciela wykonawczego
w systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas
budowania. Alokacja należąca do innego kontrolera pobiera swoje wydanie z tego
kontrolera. Lokalna brama obsługująca zmienny katalog plików statycznych z drzewa
roboczego nie może korzystać z tego wyboru wydania. Aplikacja polegająca na
skrypcie lub dowiązaniu symbolicznym spoza archiwum musi spakować tę zależność,
zanim będzie można ją przypiąć.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Gdy w lokalnym stosie dodajesz lub usuwasz aplikacje, zastosuj tę samą procedurę
przygotowania wydania, przejrzanego zatrzymania oraz jawnego uruchomienia.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela ze
swoją zarejestrowaną konfiguracją. Właściciel musi ogłaszać obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz widok
dopuszczenia wydania w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłosi konieczność aktualizacji właściciela przed
zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa
   producentów dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przejrzyj i przeprowadź zatrzymanie **całego starego stosu**. Jego zachowany
   wykaz obejmuje również aplikacje już usunięte z konfiguracji docelowej.
   Użyj flagi `--keep-infrastructure`, gdy jego bazy danych i pozostałe
   kontenery muszą pozostać uruchomione.
3. Uruchom nowe wydanie jawnie. Właściciel weryfikuje dokładne zatrzymane
   generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza
   normalne uruchamianie w kolejności zależności. Logi, artefakty i
   infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan zdrowia każdej aplikacji. Po
   przerwaniu działania kontrolera sprawdź rzeczywisty stan właściciela i jawnie
   ponów wybrane uruchomienie. Zimne odtwarzanie odczytuje ten sam wybór
   z SQLite. Rozruch i automatyczne wznawianie nigdy samodzielnie nie usuwają
   zachowanych aplikacji.

Aby wykonać wycofanie (rollback), zatrzymaj bieżący stos, przywróć poprzednią
konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane
rejestracje są tworzone z oryginalnych zapieczętowanych artefaktów. Nieaktualny
plan, niepotwierdzone zakończenie procesu, niedokończona operacja lub błąd
trwałego zapisu blokują przejście i nie są traktowane jako pomyślne usunięcie.

Osobny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego wciąż wymaga jednego przejrzanego zatrzymania
wszystkich aplikacji należących do starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania pojedynczych aplikacji ani wyboru źródła dla każdej z
nich osobno i nie czyni przełączania całego stosu bezpiecznym bez przeglądu
współdzielonych usług, których dotyczy.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać kod ze swojego przypisanego drzewa roboczego
albo z wybranego wydania. Lokalny host, katalog projektu użyty jako `cwd` oraz
ustawienie `watch: true` nie oznaczają, że działający kod pochodzi z tego
katalogu. Sprawdź zaobserwowaną tożsamość wydania i punkt wejścia każdej
aplikacji. Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia
HMR; edycja plików w katalogu roboczym nie może zaktualizować tego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga przejrzanego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie ma trwałego
przełącznika dla pojedynczej aplikacji między kodem z drzewa roboczego a kodem
wydania. Nie podmieniaj zainstalowanego ładunku ani nie zmieniaj prywatnie
definicji wpisu właściciela, aby to zasymulować: obchodzi to mechanizm wyboru
i może zostać utracone podczas odtwarzania.

Niezawodne przełączanie pojedynczych aplikacji wymaga tego samego utrwalonego
wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, wraz z
operacją przejścia po stronie właściciela ograniczoną do wybranych aplikacji.
Musi ono zachowywać tożsamość pozostałych procesów, przetrwać przerwanie
działania kontrolera i zachowywać poprzednie źródło na potrzeby wycofania
zmian. Dopóki ten kontrakt nie zostanie zaimplementowany i zweryfikowany, stosu
zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać
w tryb deweloperski jako poprawki frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć pojedynczą aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator i dokładny skrót `manifestSha256` za pomocą polecenia
`omnitron --json release show <release-id>`; Console wyświetla ten sam skrót w
sekcji **Releases → Built with → Manifest SHA-256**. Zapisz obie wartości w
konfiguracji konsumenta:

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
pakietu oraz cel wykonania. Starego archiwum bez tych zapisów nie można
zaimportować. Alias po stronie konsumenta zmienia nazwę aplikacji w jego stosie,
ale nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument
przenosi dokładne bajty manifestu producenta wraz z jego archiwum, dzięki czemu
pozostaje samowystarczalny nawet po późniejszym usunięciu samodzielnego wydania
producenta z magazynu. Zagnieżdżone importy zachowują każde odniesienie do
producenta oraz jego niezależne wyniki bramek.

W widoku **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch
manifestów. Tekstowe wyjście CLI i JSON pokazują to samo pochodzenie dla
każdej aplikacji. Pola źródła na najwyższym poziomie konsumenta nadal opisują
jego własną kompilację. Są to zapisane dane wejściowe kompilacji; bieżące
obserwacje uruchomienia pozostają w sekcji **Deployment state**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym
opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą być zgodne z
lokalnym właścicielem wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym aplikacji jest
zainstalowany pakiet. Jawne ustawienie `cwd` może wskazywać zewnętrzne
modyfikowalne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z katalogu deweloperskiego. Wpis `releaseFrom` nie może jednocześnie
nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać
obserwatora zmian.

Przygotowanie weryfikuje kod bez uruchamiania bootstrapu producenta. Szczegóły
wymagań wstępnych i topologii pozostają nieznane, dopóki jej deklaracja nie
będzie dostępna w ramach normalnego cyklu życia aplikacji; nierozwiązany import
jest zgłaszany jawnie. Podczas zastępowania wybranego wydania kontrole migracji
porównują rzeczywisty pakiet producenta i jego istniejące pliki migracji. Brak
wcześniejszego pochodzenia lub zmiana zastosowanych migracji blokują
aktualizację.

Zdalne wdrażanie importowanej aplikacji jest odrzucane przed wprowadzeniem
jakichkolwiek zmian w udostępnianiu zasobów lub rejestracji. Wymaga ono
deklaracji wdrożeniowych utrwalonych przez producenta oraz kompatybilnego
zdalnego właściciela; lokalny import nie nadaje tych możliwości. Starsi lokalni
właściciele mogą uruchomić zweryfikowany pakiet, nie zgłaszając przy tym
potwierdzenia uruchomienia. Wybrane wydanie i sprawdzone pliki pozostają
przydatnym dowodem, ale żadne z nich nie jest prezentowane jako potwierdzona
bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa
potrzebuje plików dostarczanych w artefakcie aplikacji. Przykładowo brama może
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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama serwuje jej
pliki, a stos nie powinien uruchamiać procesu webowego. Narzędzie do budowania
wydań dołącza wskazany artefakt, sprawdza deklarację montowania i zapisuje
wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania
konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowany ładunek i montuje jego katalog tylko do odczytu pod
ścieżką `target`. Diagnostyka stosu w CLI i Console wskazuje aplikację, usługę
oraz ścieżkę docelową wciąż oczekujące na wybór. Topologia może wyświetlać
zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z
bajtami dopuszczonymi do jej uruchomienia. Standardowy bootstrap Omnitron
dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan, zanim
zostaną zainicjowani dostawcy ładowani natychmiastowo (eager providers). Nie
dodaje to zależności od Omnitron w samym Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma kompatybilnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Uszkodzone metadane, zmieniony ładunek lub niezgodne środowisko uruchomieniowe
powodują rzucenie wyjątku `RuntimeOriginVerificationError`. Te błędy nigdy nie
zamieniają się w niedostępny kontekst. Zweryfikowane procesy potomne bootstrapu
muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca na
drzewie roboczym zachowuje swoją zwykłą ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
oryginalnego producenta. Konsument osobno zapisuje wybrane wydanie oraz alias
aplikacji. Lokalne przygotowanie i zdalne generowanie potwierdzeń korzystają z
tego samego mapowania pochodzenia. Gdy kompatybilny właściciel zweryfikuje
powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego oryginalnego producenta w rozwiniętych danych
dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc
myleni z konfliktującymi wdrożeniami. Brakujące lub uszkodzone dane dowodowe
konsumenta nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia
uruchomienia zachowują swoje pierwotne znaczenie. Zdalne importy nadal podlegają
ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas
startu nie jest potwierdzeniem uruchomienia od właściciela procesu ani ciągłą
weryfikacją działającej pamięci. Starszy właściciel może uruchomić aplikację,
pozostawiając jej tożsamość uruchomieniową niezaraportowaną. SDK aplikacji nie
może dodać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
katalogu źródłowego oraz wersja pakietu nie stanowią zamienników. Obiekty DTO po
stronie przeglądarki mogą korzystać z `ArtifactIdentity`,
`assertArtifactIdentity` i `parseArtifactIdentity` z modułu
`@omnitron-dev/omnitron/runtime/identity` bez importowania interfejsów API
systemu plików ani procesu. Parsowanie sprawdza poprawność sześciu pól
tożsamości; nie dopuszcza jednak artefaktu ani nie dowodzi, że wywołujący
dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych wraz z tym
kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej
sesji w dalszym przetwarzaniu. Nie oznaczaj ponownie historycznych wierszy ani
komunikatów innego producenta bieżącym środowiskiem uruchomieniowym agregatora.
Zachowuj jawny zapis braku historycznych dowodów.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego (headless) punktu wejścia
`@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany
manifest lub natywne artefakty. Wypełnij świeży katalog przejściowy (staging)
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

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Mechanizm zapisu
archiwum obsługuje również wewnętrzne dowiązania względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania kończą pracę w tym samym momencie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
określa sposób, w jaki kontroler pozyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru roboczego.
  Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza oryginalne
  archiwa pod kątem skrótów SHA-512 z pliku blokady, weryfikuje ich wspólny commit
  źródłowy oraz sprawdza zainstalowane pliki pakietów. Sąsiednia kopia robocza Omnitron
  nie jest wymagana. Archiwa muszą zawierać pełną wartość `gitHead`; starsze pakiety bez
  tego dowodu nie mogą potwierdzić swojego commita frameworka. Dane uwierzytelniające
  rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypiąć lokalne archiwa
  tarball frameworka w Git. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`.
  Narzędzie budujące wydanie niezależnie buduje ten commit z wybranego źródła,
  porównuje zawartość pakietów z archiwami, sprawdza ich skróty SHA-512 w pliku blokady
  i weryfikuje zainstalowane pliki pakietów. Żaden dostawca hostingu ani nazwa gałęzi
  nie są wymagane. Sam manifest zapisany przez projekt korzystający z pakietu nie może
  potwierdzić jego pochodzenia.
- **Powiązana kopia robocza.** Na potrzeby rozwijania frameworka skieruj dowiązania
  obszaru roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje powiązane
  pakiety z jej czystego klonu. Mieszanie powiązanych pakietów frameworka z pakietami
  z rejestru powoduje błąd budowania.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza zakończenie pakowania; nie oznacza, że wydanie przeszło
kontrole. CLI i Console interpretują te same zapisane wyniki bramek i artefaktów.
Polecenie `release build` kończy się kodem **0** wyłącznie wtedy, gdy każda zapisana
kontrola zakończyła się powodzeniem i żaden artefakt nie zawiódł, kodem **1** w przypadku
nieudanej kontroli lub artefaktu oraz kodem **2**, gdy brakuje kontroli lub nie zostały
ukończone (w tym przy użyciu `--skip-gates`, przekroczeniu limitu czasu i wymuszonym
zakończeniu kontroli). Niepowodzenie ma pierwszeństwo przed nieukończonymi kontrolami.
Sygnały i wcześniejsze wyjątki budowania zachowują swoje zwykłe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone błędem, wyświetla konkretną
przyczynę dotyczącą bramki lub artefaktu oraz zachowuje identyfikator wydania,
manifest, logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne kontrole
budowania nie autoryzują wdrożenia: podczas wyboru wydania nadal wykonywana jest
weryfikacja dopuszczenia miejsca docelowego, źródła, środowiska uruchomieniowego, roli oraz cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to odrębne kwestie. Omnitron używa Git zamiast
API dostawcy hostingu do inspekcji historii źródeł. GitHub, GitLab, serwery prywatne,
mirrory i lokalne repozytoria korzystają z tego samego kontraktu. Repozytorium
oficjalnego pakietu to wartość domyślna dostarczana przez jego metadane, a nie
wymaganie platformy.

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
referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi; pełna
referencja `refs/tags/...` wymaga zgodności z tym tagiem. Jego pominięcie nie oznacza
domyślnie `main`. Konfiguracja jest odczytywana z wybranego commita projektu. Wybór
odbywa się w jednej ustalonej kolejności: nadpisanie dla budowania, zatwierdzona
sekcja `omnitron.framework`, a następnie metadane repozytorium pakietu frameworka
przypiętego w pliku blokady. Starsze pakiety bez metadanych repozytorium korzystają z repozytorium
zadeklarowanego w pakiecie budującym. Praca w trybie powiązanym korzysta ze swojej
powiązanej kopii roboczej, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast cichego wyboru innego źródła.

Świadome nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Przez Console lub RPC wybór innego repozytorium SDK albo przekazanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktualnej sesji administratora
oraz trwałego wpisu intencji w dzienniku audytu przed rozpoczęciem budowania. Skrypty
źródłowe i ustawienia środowiskowe dla Git, menedżerów pakietów lub interpreterów
mogą wykonywać kod jako użytkownik systemu operacyjnego kontrolera. Audyt zapisuje
nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych
nie stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty, korzystając
z zatwierdzonych ustawień źródła oraz istniejącego środowiska kontrolera. Lokalne CLI
działa z istniejącymi uprawnieniami wywołującego je użytkownika systemu operacyjnego;
walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą czystej
funkcji `parseFrameworkSource` z modułu `@omnitron-dev/omnitron/release-source`.
Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne
referencje oraz dane uwierzytelniające; nie pobiera kodu ani nie nadaje uprawnień
do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło SDK** (SDK source).
Zwykłe budowanie nie wymaga dodatkowych pól. CLI i Console raportują w postępie
budowania wybrane repozytorium, referencję oraz dokładny commit. Nadpisania są zapisywane
razem z żądaniem budowania, a wynikowy manifest zachowuje rozwiązane repozytorium,
dokładny commit oraz wszelkie wymagane referencje. Console wyłącza nadpisania bez
aktualnych uprawnień administratora lub gdy starszy kontroler nie zgłasza ich obsługi;
takie kontrolery zachowują dotychczasowe zachowanie wyboru źródła.
Dane uwierzytelniające muszą pozostać w agencie SSH lub pomocniku uwierzytelniania
Git (credential helper); adresy URL zawierające hasła lub tokeny HTTP są odrzucane
przed zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP
narzędzia pnpm. Czysty, wybrany obszar roboczy dostarcza pliki `pnpm-workspace.yaml`
oraz `.npmrc`; konfiguracja użytkownika dostarcza dane uwierzytelniające, w tym polecenia
`tokenHelper` wyłącznie z poziomu użytkownika. Rejestry zakresów (scope), opcje TLS
oraz proxy stosują tę samą kolejność pierwszeństwa co zamrożona instalacja (frozen install).
Weryfikacja pobierania nigdy nie wykonuje hooków cyklu życia pakietów ani `.pnpmfile`.
Oryginalne skompresowane bajty muszą odpowiadać zatwierdzonemu skrótowi SHA-512, zanim
ich zawartość będzie mogła potwierdzić tożsamość pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub obiektów
Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł odrzuca
te nadpisania, ponieważ mogą zmieniać to, które repozytorium jest sprawdzane.
Wykonawca wydań dziedziczy zastane klucze środowiska. Wewnętrzne żądanie do rejestru,
które wymaga usunięcia klucza, jest odrzucane przed uruchomieniem procesu roboczego;
częściowe środowisko nie jest traktowane jako izolowane środowisko procesu. Pomocniki
uwierzytelniania Git i konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit;
dostępny serwis hostingu projektu nie jest wymagany do sklonowania tych lokalnych danych
wejściowych. Jawnie wskaż lokalne repozytorium SDK, gdy jego commit jest dostępny
wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Narzędzie budujące nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz
zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności lub dostępny rejestr; wybór lokalnego repozytorium Git nie sprawia, że
brakujące pakiety staną się dostępne. Aby zbudować wydanie całkowicie w trybie offline,
przygotuj wcześniej te zależności oraz wszelkie dane testowe (fixtures) dla bramek.

Publikacja źródła to odrębna obserwacja rejestrowana w trakcie budowania. Lokalne
repozytorium może stanowić poprawne wejście budowania bez publikacji zdalnej. Błąd
sieci lub niedostępność historii przodków (ancestry) ma status **niezweryfikowany**,
a nie stanowi dowodu, że commit nie został opublikowany. Same zapisane w pamięci
podręcznej gałęzie śledzące repozytorium zdalne nie potwierdzają publikacji.
Polityka stosu `release.requireOnRemote` określa, czy do wdrożenia wymagane jest
potwierdzenie zdalnej publikacji. Gdy zostanie pominięta lub ustawiona na `false`,
publikacja nie jest warunkiem wstępnym; wydanie nadal musi spełniać wszystkie pozostałe
wymagania. Jawna wartość `true` pozostaje egzekwowana, również w przypadku importowanych
producentów. Nadpisania źródła nie pomijają bramek, sprawdzania sum kontrolnych ani tej
polityki. Te stany nigdy nie wskazują, gdzie aplikacja działa. Praca w trybie offline
wymaga również dostępności wybranych źródeł, zależności oraz zadeklarowanych bramek w tym środowisku.

W Console sekcja **Wydania → Zbudowano z** (Releases → Built with) oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj opcji
`--json` w CLI, aby sprawdzić zapisane wersje npm oraz skróty integralności. Na stosie
zdalnym wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz zgodnego
środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnym spakowanym grafem
zidentyfikowanym przez producenta; nie musi współdzielić commita SDK z właścicielem.
Sama aktualizacja backendu może pozostawić starszego właściciela odpowiedzialnego za
aplikacje.

Weryfikacja dopuszczenia wydania uzyskuje natywne dowody za pośrednictwem tych samych
zarejestrowanych danych uwierzytelniających SSH, weryfikacji hosta oraz prywatnego
punktu końcowego Netron co instalacja. Nie wnioskuje o zgodności na podstawie publicznej
wersji demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Aktualny
mechanizm weryfikujący nadzorowany proces właściciela na zdalnym hoście obsługuje
instalacje Linux systemd; instalacja lokalna sprawdza rezydującego właściciela oraz
natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnienia
przyznanego kontrolerowi unieważnia dowód. Niedostępny właściciel, niekompletne środowisko
docelowe lub sprzężony demon powodują odmowę przed jakąkolwiek migracją czy restartem
aplikacji. Usuń wskazaną przyczynę i powtórz sprawdzenie wydania; zmiana znacznika
budowania nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla powiązanych źródeł opcja
`--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza dokładny commit
przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza statyczny pakiet (bundle) dla środowiska bramy (gateway)
tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez działające
i zatrzymane bramy, w tym starsze bramy montujące budowanie bezpośrednio. Brakujące
dowiązanie `current-<project>-<stack>` nie wskazuje innego budowania: oryginalne
montowanie pozostaje chronione przed czyszczeniem w ramach polityki retencji. Istniejące
karty przeglądarki zachowują dostęp do swoich zasobów z hashem zawartości, gdy zostanie
opublikowane nowsze budowanie.

Opcja `--keep-source` zachowuje klony budowania po jego pomyślnym zakończeniu.
Opcja `--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania, zadeklaruj
nazwy ich skryptów w pliku `package.json` obszaru roboczego. Przykładowo ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy istnieją oba skrypty.
Każdy z nich jest uruchamiany po kolei za pomocą `pnpm run`. Nieudany lub przerwany
skrypt pozostawia każdą kolejną bramkę oznaczoną jako `not-run`. Używaj jednej definicji
bramek na obszar roboczy. Projekt dostarczający jednocześnie tę listę oraz plik
`scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem sprawdź wyniki bramek oraz listę artefaktów. Manifest opisuje, co
zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął stos.

## Zrozumienie, co jest zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt posiada wiele stosów. Wydanie to zapisana kompilacja, którą można
wdrożyć na kilku stosach; samo jej zbudowanie lub pobranie nie uruchamia żadnych
aplikacji. Należy rozdzielać następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zarejestrowane wdrożenie | Najnowszy rekord audytu `stack.start` dla danego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i kiedy |
| Migawka publikacji Git | Zarejestrowany wynik publikacji źródeł w momencie kompilacji; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia**
wyświetla jego stosy, rozmieszczenie, liczbę uruchomionych i skonfigurowanych
aplikacji oraz ostatnie zarejestrowane wdrożenie. Ten sam widok pojawia się w
szczegółach wydania i stosu. Łącza do stosów i wydań łączą te widoki. Lista
artefaktów zlicza zajęte miejsce na kontrolerze w ramach wybranego filtra
projektu. Nie jest to liczba aktywnych wdrożeń. Etykieta **Wysokie obciążenie hosta**
oznacza, że pięciominutowa średnia obciążenia hosta kompilacji przekroczyła
liczbę jego rdzeni CPU w momencie zakończenia kontroli; wyniki bramek pozostają
osobne.

Przykładowo `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa wyłącznie stos zdalny. Historyczne wydanie
widoczne przy stosie `test` nie dowodzi, że procesy te nadal korzystają z tej
kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele raportują
zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót
SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas
weryfikacji są przekazywane razem z każdą obserwacją procesu. Console wyświetla
status **Wydanie uruchomieniowe zweryfikowane** tylko wtedy, gdy każda
zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia.
Brakujące instancje równorzędne, starsi właściciele, sprzeczne manifesty i
mieszane wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt
dopuszczony podczas uruchomienia; nie sprawdza w sposób ciągły kodu załadowanego
już do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie
ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej
kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają
nieznane — nie są traktowane jako zatrzymane ani puste. Potwierdzenia
uruchomienia opierają się na zaufaniu do węzła, właściciela procesu i lokalnego
systemu plików; nie są podpisanymi zdalnymi atestacjami chroniącymi przed
przejętym hostem ani innym procesem działającym z uprawnieniami tego samego
użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji niezależnie
od wartości `launchId` w potwierdzeniu. Wspólny moduł odczytu wymaga, aby były
one zgodne, gdy właściciel dostarcza generację. Dotyczy to workerów wątkowych,
pul procesów oraz aplikacji złożonych wyłącznie z workerów, które nie mają
pojedynczego głównego PID; `pid: null` nie oznacza, że taka aplikacja została
zatrzymana. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W
przypadku zainstalowanych aplikacji automatyczne zastąpienie powtarza
pierwotną weryfikację pliku wykonywalnego i środowiska programu ładującego przed
uruchomieniem nowego procesu. Gdy skład zestawu procesów się ustabilizuje,
właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie
dokładne, działające procesy potomne nadzorcy oraz workery puli zaobserwowane w
trakcie całej tej kontroli. Zmieniony plik, nieudane dopuszczenie, brakujący
worker lub równoczesne zatrzymanie pozostawiają przyczynę jawnie oznaczoną jako
**niezaraportowano**. Zwykły recykling workerów może zatem odzyskać
zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo
zakończona zmiana rozmiaru może potwierdzić faktyczny skład; gotowość i żądana
liczba workerów pozostają osobnymi obserwacjami.

Nieaktualna lub nieprawidłowo sformatowana generacja nie może zostać uratowana
przez dodatni PID. Starsi właściciele bez pola generacji zachowują odczyt oparty
na PID; aplikacje bez głównego PID pozostają oznaczone jako **niezaraportowano**,
dopóki zaktualizowany właściciel nie będzie mógł zaobserwować ich uruchomienia.
Sama aktualizacja backendu nie może wytworzyć tego brakującego dowodu. W
przypadku stosów rozproszonych każda fizyczna replika ma własną generację i
potwierdzenie; wiersz zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu wykorzystuje ten sam model co Console. Kod wyjścia
`0` oznacza, że dostępne obserwacje pozwalają rozstrzygnąć raport; `2` oznacza
niekompletne dowody, w tym niezaraportowane bieżące wydanie albo niedostępną
historię lub inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela
`inventory`, `history` oraz przypisane do każdego stosu pole `runningRelease`.
Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla
zgodności i określa jego znaczenie przez `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji
**Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi
`--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna
dla użytkowników z uprawnieniami do przeglądania; nigdy nie uruchamia się podczas
odpytywania o status i nigdy nie restartuje aplikacji. Węzeł wiąże swój odczyt
ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu uruchomienia i
punktu wejścia, a następnie oblicza skróty zachowanych archiwów oraz bieżącego
pliku rozruchowego. Kontroler porównuje skrót SHA-256 archiwum **oraz liczbę bajtów**
z każdym pasującym manifestem projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji.
Zmieniony plik rozruchowy lub inna zgłoszona kompilacja frameworka daje status
**zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań:
wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny plik rozruchowy
stanowi jedynie częściową kontrolę instalacji; pozostałe pliki i załadowana
pamięć nie zostały zweryfikowane. Obserwacje dysku nigdy nie tworzą potwierdzeń
uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne
znaczniki kompilacji, błędy katalogu oraz zmiany zaszłe w trakcie inspekcji
pozostają jawnie zgłaszane, zamiast zamieniać się w fałszywe dopasowanie.
Format JSON dodaje osobną kolekcję `installed` bez modyfikowania pola
`runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja
również kończą się kodem wyjścia `2`.

Inspekcja jest ograniczona: jedno skanowanie na węzeł, maksymalnie 32 uchwyty
aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych
archiwów na węzeł. Procesy podrzędne obsługujące archiwa mają dziesięciosekundowy
limit czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund.
Stos sprawdza maksymalnie 16 węzłów przy czterech równoczesnych żądaniach i
raportuje wszelkie węzły wykluczone z powodu budżetu czasu. Większe instalacje
lub brakujące źródła wymagają osobnego dochodzenia w sprawie integralności. Od
użytkownika przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne
środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zarejestrowane wdrożenie.
**Git: odnotowano publikację** oznacza, że manifest zapisał pozytywny wynik
publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapisanie wyniku
negatywnego, w tym jawnie lokalnego źródła. **Git: niezweryfikowane** oznacza,
że mechanizm budujący nie zdołał ustalić statusu publikacji. Te etykiety
opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, status
przesyłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same
buforowane referencje zdalne nie wystarczają do potwierdzenia publikacji. Starsze
manifesty zachowują słabszą obserwację referencji śledzących gałęzie zdalne
dokonaną przez ich mechanizm budujący; aktualizacja Console nie wzmacnia ani
nie przepisuje tych potwierdzeń. Przebuduj wydanie, aby uzyskać nową obserwację.
Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki
czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani możliwości
wycofania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa
rejestracja projektu.

Bezpieczny w przeglądarce punkt wejścia `@omnitron-dev/omnitron/release-reading`
eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API
stosów i audytu bez alokowania zasobów, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować
lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` w
profilu deweloperskim są rozwiązywane względem przestrzeni roboczej konsumenta,
w tym również dla zależności przechodnich. Użyj `omnitron sdk registry` dla
opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych
w repozytorium.

Lokalny bundle zawiera pakiety przestrzeni roboczej oraz lokalne nadpisania
archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza nazwę pakietu w
każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku `BUNDLE.json`.
Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum lub
archiwum znajdujące się poza źródłową przestrzenią roboczą kończy kompilację
błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie
weryfikowana przed ukończeniem tworzenia bundle; zmiana archiwum podczas
pakowania powoduje błąd kompilacji. Zawartość archiwów, konfiguracja rozwiązywania
zależności oraz pliki blokad również wchodzą do pamięci podręcznej kompilacji
aplikacji, w tym podmiany w ramach tej samej wersji.

Zależności bezpośrednie i zależności opcjonalne używają tego samego nadpisania
co konsumenci przechodni. Nadpisania wersji z rejestru również są zachowywane.
Pliki binarne specyficzne dla platformy są instalowane w środowisku docelowym;
drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux.
Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń
lokalne nadpisanie archiwum i zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję ze skrótem SHA-512 zapisanym przez publikującego. Zaakceptowane
przesłanie, tag dystrybucyjny i archiwum tarball gotowe do pobrania mogą stać
się widoczne w różnym czasie. Pobieraj po nazwie pakietu i dokładnej wersji ze
świeżej pamięci podręcznej, aby sprawdzić ten sam indeks, którego używa
instalacja. Jeśli ten odczyt zwróci `ETARGET` po tym, jak npm zaakceptował
przesłanie, zachowaj pierwotne potwierdzenie i ponów odczyt, gdy indeks
rejestru się zaktualizuje.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z sumą integralności z rejestru,
jak i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna, zaktualizuj
jednocześnie manifesty i plik blokady. Każdy wyjątek dotyczący minimalnego wieku
wydania ograniczaj do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie
kompilacje z osobnych, czystych kopii repozytorium przy użyciu tego samego pliku
wykonywalnego Node, tej samej wersji pnpm oraz tego samego celu. Porównaj
środowisko uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie
przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska
uruchomieniowego. Aktywne rejestracje wydań nadal wskazują na swoje pierwotne
skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu lub uruchom
`omnitron --json stack progress <project> [stack]`. Każde uruchomienie stosu
zdalnego przypisuje jeden identyfikator operacji do alokowania zasobów i
dostarczania plików na jego węzłach. Rozwiń **Szczegóły transferu**, aby
skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy
współdzielące hosta i nazwę aplikacji mają osobne obserwacje. Najnowszy raport
dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera.
Starszy kontroler może zwracać raporty bez tożsamości przestrzeni roboczej.
Console ukrywa je za jawnym przełącznikiem. Użyj widoku **Audyt**, aby sprawdzić
zarejestrowane uruchomienia, oraz widoku **Wydania**, aby zobaczyć dowody na to,
który artefakt załadował dany proces.

## Walidacja połączonych kopii źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię repozytorium Omnitron.
Mechanizm budujący wydania odtwarza ten względny układ za pomocą czystych
klonów przypiętych commitów. Narzędzia aplikacji mogą korzystać z tej samej
walidacji poprzez przeznaczony wyłącznie dla Node punkt wejścia
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planista odrzuca wiele zewnętrznych katalogów źródłowych, cele nienależące do
przestrzeni roboczej oraz układy wykraczające poza odizolowany katalog
kompilacji. Narzędzia muszą również sprawdzać, czy istnieją zainstalowane
dowiązania i manifesty pakietów. Opublikowane zależności nie wymagają układu z
sąsiednią kopią repozytorium. Nie zastępuj tej walidacji dozwoloną liczbą
dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest
odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja rejestruje wyniki pomiarów sond dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie dowodzi, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` umieszcza własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejściowego: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zarejestrowane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego poświadczenie
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pobranie weryfikuje otrzymane wydanie przed udostępnieniem go lokalnie.
Opcja `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair` zapisuje obiekty na nowo
w przypadku stwierdzenia uszkodzenia magazynu; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać środowiska budowania na różnych maszynach. Użyj jego punktu końcowego HTTPS, jeśli środowiska te mają do niego bezpośredni dostęp. W przypadku usługi MinIO powiązanej z interfejsem zwrotnym (loopback) skonfiguruj środowisko budowania na hoście magazynu za pomocą lokalnego punktu końcowego. Na pozostałych maszynach budujących dodaj trasę SSH do tego samego zasobnika w konfiguracji demona. Omnitron korzysta z Xec, aby dla każdego transferu otworzyć prywatne gniazdo przekierowania. CLI, zadania budowania i Console używają tej samej konfiguracji.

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

Konto usługi SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, PTY oraz zdalne przekierowanie. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów jego projektu, a kontom odczytującym przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta kontrola odczytuje konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks w S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, chyba że trasa jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wygeneruj niezależne poświadczenia do zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisującym uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Zachowaj tożsamość administracyjną na hoście magazynu. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Zapis z konta do odczytu musi zakończyć się błędem, zapis środowiska budowania do prefiksu innego projektu musi się nie powieść, a anonimowe żądanie GET znanego indeksu musi zostać odrzucone. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i zapewnij temu kontu możliwość odczytu autoryzowanych kluczy publicznych. Sprawdź efektywną politykę `sshd -T -C` oraz przetestuj zarówno dozwolone, jak i odrzucone miejsce docelowe. Przechowuj poświadczenia SSH i S3 w skarbcach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisanymi stopkami (unsigned-trailer) w warunkach opisanych w biuletynie dostawcy. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie odzyskiwalnych artefaktów {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune raportuje, co zostałoby usunięte. Zastosowane czyszczenie chroni
wydania wskazane w najnowszych wpisach historii wdrożeń. Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma tożsamości, zwykłe zastosowane czyszczenie odmawia działania. Ta
ochrona nie poświadcza bieżącej tożsamości procesu; jawnie zachowuj artefakty
do odzyskiwania i zbadaj wdrożenia wykonane poza standardowym obiegiem przed usunięciem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Specyficzne dla aplikacji sondy i narzędzia do obsługi kont należą do repozytorium
aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z zarejestrowanej nazwy projektu, zapisanej wielkimi literami z zamianą
znaków interpunkcyjnych na podkreślenia. Wartości wykorzystują rzeczywisty prefiks kontenerów stosu. Projekt
o nazwie `sample` otrzymuje zatem `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez czynienia z jej tożsamości części frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera i CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól
demonowi przechowywać poświadczenia transportowe w swoim skarbcu. Standardowe potoki CLI i Console
pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się powodzeniem po przygotowaniu kompilacji. Aby stwierdzić, czy
aktywował również docelową aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było zweryfikowane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku (Pipeline), oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla pierwszych dwóch wyników wykrywania z zakresem.
Odrzuca niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić bieżący stan procesu, przejdź do sekcji
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Dokumentacja poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Buduje przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetla artefakty kontrolera i zapisaną historię wdrożeń |
| `omnitron release status <project>` | Pokazuje rozmieszczenie stosu, stan procesów oraz osobną historię wdrożeń |
| `omnitron release show <id>` | Sprawdza commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisuje wyniki sond dla stosu |
| `omnitron release push <id>` | Wysyła wydanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobiera i weryfikuje zapisane wydanie |
| `omnitron release prune` | Pokazuje podgląd lub stosuje reguły retencji |

Użyj flagi `--help` dla dowolnego polecenia, aby wyświetlić pełny zestaw opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji wykorzystuje osobny katalog identyfikowany przez wersję
pakietu i skrót artefaktu. Ponowna instalacja danej wersji pakietu nie czyści
aktualnie działającego katalogu. Nieudany transfer, błąd walidacji archiwum lub
niepowodzenie weryfikacji docelowej pozostawiają istniejące pliki aplikacji na miejscu.
Zweryfikowane wydania nigdy nie instalują pakietów po dotarciu na węzeł. Jawna,
starsza ścieżka pakietu deweloperskiego ma osobne kontrole instalacji i silnika;
nie stanowi ona mechanizmu awaryjnego dla odrzuconego zweryfikowanego wydania.

Potwierdzenie instalacji rejestruje niezmienione SDK aplikacji i jej zawartość
(payload), tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie
z fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela jest
odrzucane, nawet jeśli bajty jego SDK się zgadzają. Przygotowanie nie wykonuje
kodu modułu aplikacji. Zainstalowany wpis musi przejść weryfikację swojego
potwierdzenia przed introspekcją startową lub uruchomieniem skryptu; brakujące
albo zmodyfikowane potwierdzenie nie może po cichu przekształcić go w aplikację
deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji uruchamiania. Jeśli choć jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już jednak zostać zatwierdzone — nie jest to transakcja obejmująca wiele baz danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta (zachowując jego hooki) oraz zapisuje prywatne pliki startowe poprzez atomową podmianę plików. Prywatna migawka rejestracji na węźle pozwala przywrócić poprzednią konfigurację po niepowodzeniu publikacji lub rejestracji. Publikacja obejmująca wiele plików może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane — sprawdź kondycję aplikacji i wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta, zarejestrowana kopia robocza musi pozostać na rewizji A,
podczas gdy jej opublikowana gałąź jest już gotowa na rewizję B. W przypadku
pojedynczej operacji `xec update stack-auto` umieść obiekt `publishedSource`
pod kluczem `builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie
trzy pola.

| Pole | Wymagane dowody |
| --- | --- |
| `localCommit` | Pełne SHA rewizji A. Gałąź w kopii roboczej, jej lokalna referencja i HEAD muszą być zgodne. |
| `commit` | Pełne SHA rewizji B — innego commitu będącego potomkiem A. Lokalna referencja śledząca zdalną gałąź oraz gałąź rozgłaszana przez zdalne repozytorium muszą wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 zapisany małymi literami dla zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Wystawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej,
pozostawiając zarejestrowaną kopię roboczą i jej zależności bez zmian. Zmiana
którejkolwiek rewizji albo zdalnej definicji remote przed wysłaniem blokuje
aktualizację. Zachowaj tę samą politykę na potrzeby przeglądu, przygotowania,
aktywacji oraz uzgodnienia po utraconej odpowiedzi. Późniejsza zmiana gałęzi
nie pozwala stwierdzić, czy wysłana operacja została wykonana. Sprawdź jej
potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza użycie `--watch`. Pomiń `publishedSource`, aby śledzić
lokalną gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Przygotowanie bramy w trakcie obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj wstępnego przygotowania (staging)
podczas **pierwszego** dostarczenia Files. Ze zbudowanej kopii roboczej
kontrolera z przejrzaną polityką aplikacji zatrzymaj proces na etapie
przygotowania, aby sprawdzić wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy pierwotna witryna
nadal działa. Istniejące przygotowanie zachowuje swoje pierwotne dane
wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą
infrastrukturę oraz zweryfikowane drzewa źródłowe i docelowe. Powrót
sprawdza również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony
muszą obsługiwać flagę `--stage-gateway-lua`. Dołącz ją wraz z
`--stage-direct-gateway` podczas pierwszego przygotowania. W zamontowanym
drzewie może zmienić się tylko jeden zwykły plik `lua/<name>.lua` z
uprawnieniami `0644`. Katalog musi pozostać zamontowany tylko do odczytu
w tym samym kontenerze bramy.

Podczas zachowanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i zezwala na jedno przeładowanie po pomyślnej walidacji. Musi on
zaobserwować stabilne procesy robocze (workery) zastępujące poprzednie pod tym
samym procesem głównym (master). Jeśli brakuje odpowiedzi lub procesy robocze
odbiegają od oczekiwanego stanu, zachowaj obie kompilacje, zapis zatrzymania
oraz dziennik odbiorcy. Uzgodnij operację przed podjęciem kolejnego działania.
Nie powtarzaj przeładowania.

Jeśli przesłanie do bramy bezpośredniej zostanie odrzucone przed publikacją,
odbierające CLI kończy działanie z kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje
dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji.
Zarówno kontroler, jak i odbierające CLI mogą przejrzeć pojedynczą ponowną próbę
ograniczoną wyłącznie do zasobów statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponownej próby pomiń `--stage-direct-gateway` oraz
`--stage-gateway-lua`; Xec odzyskuje pierwotne dane wejściowe przygotowania
z dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie, oba
zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowód
odrzucenia (protokół 1 sprawdza pojedyncze, nienaruszone odrzucone przesłanie
zgodne pod względem rozmiaru archiwum i SHA-256; protokół 2 weryfikuje
typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo
statyczne — bez ponownej instalacji aplikacji, przełączania selektora ani
przeładowywania bramy.

W przypadku lokalnego stosu z drzewa roboczego z zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git oraz
aktywnie zamontowanych plików.

Polecenie `omnitron fleet publish-assets` osobno przechowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła albo `--local` i przekaż `--request`
z właścicielem oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie zawiera
informację o dodanych i ponownie użytych plikach. Pozwala to utrzymać dostępność
starych fragmentów (chunków) z haszami dla przeglądarek podczas przełączenia.

Protokół wdrożeniowy wykorzystuje ukryte polecenia odbiorcy uruchamiane na
zarejestrowanym koncie usługowym z prywatnymi deskryptorami archiwów o
uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolą
tożsamości deskryptora przed publikacją: `omnitron fleet verify-published`
weryfikuje oba zainstalowane drzewa aplikacji i dowody właściciela,
`omnitron fleet probe-static` sprawdza konto usługowe oraz prywatny katalog
blokad, `omnitron fleet receive-static` przesyła strumieniowo i waliduje
archiwum przez stdin, `omnitron fleet review-static` przegląda dowód odrzucenia
w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza lub przełącza
selektor bezpośredni, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną
publikację. Uruchamiaj przejrzany przepływ wdrożenia zamiast wywoływać te
polecenia robocze ręcznie. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL wymagających wstępnego przygotowania
kompatybilnego wydania powrotnego z tym samym SDK (`xec recovery-handlers`),
weryfikacji historycznych programów migracji rejestru (`reviewRegistryCliRelease`)
oraz koordynacji zarejestrowanego właściciela danych PostgreSQL
(`xec migrate-release`) zobacz
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktywny inwentarz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej jeszcze przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest przechwytywany i ponownie używany podczas kontrolowanego restartu bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują powiązanie środowiska uruchomieniowego przechwyconej jednostki. Po przywróceniu muszą przejść testy kondycji specyficzne dla poszczególnych aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4. Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez wdrożenie. Sprawdź kompatybilność silnika aplikacji i użyj jawnie ograniczonej konfiguracji środowiska uruchomieniowego lub nadzorcy procesów (supervisor) podczas aktualizacji hosta obsługującego inne oprogramowanie.
