---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, potwierdzaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "a23cd19decdfe9c2"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania
aplikacji. Budowanie odbywa się w czystych klonach i zapisuje swoje bramki
jakościowe, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel runnerowi budowania osobne poświadczenia tylko do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź dokładne wersje platformy w katalogu pnpm i wynikowym pliku lockfile
rejestru. Gdy dysponujesz lokalną kopią roboczą frameworka, polecenie
`omnitron sdk init` przygotowuje niewielki hook pnpm dla repozytorium
konsumenta. Zatwierdź ten hook wraz ze zaktualizowanym plikiem lockfile. Przed
przełączeniem zainstalowanych zależności zatrzymaj aplikacje działające z
katalogu roboczego. W przestrzeni roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach przestrzeni roboczej. Prywatny profil w katalogu
`.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz blokadę pnpm dla zwykłych
instalacji, poleceń testowych i środowisk IDE. Pozostaw polecenie uruchomione
podczas edycji platformy. Obserwuje ono zmiany w kodzie źródłowym, czeka na
pomyślne zakończenie budowania, a następnie odświeża powiązane uruchomione
aplikacje, których polityka obserwowania jest włączona we wskazanym lokalnym
stosie. Frontend oparty na Vite może serwować zbudowane moduły wybranych
pakietów przez swoją standardową ścieżkę HMR. Pomiń `--stack`, aby samodzielnie
zarządzać przeładowaniem aplikacji. Użyj `--no-watch`, aby zainstalować profil
oddzielnie. Pracę wznowisz poleceniem `omnitron sdk dev --stack dev`. Zapisany
wybór pozostaje zachowany, lecz obserwator działa jako proces pierwszoplanowy:
zatrzymuje się po zakończeniu tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładnie poprzednie bajty SDK bez ponownego budowania ani kolejnego
rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim z
miejscem wystarczającym na raportowaną liczbę zachowywanych bajtów. Jawne
jednorazowe przebudowanie lub zatwierdzone uruchomienie również zachowuje kopię
odzyskiwania, gdy dany wybór jest już aktywny. Trafienie w pamięci podręcznej
Turbo nadal może nadpisać pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każda linia postępu SDK nazywa następną fazę i podaje
czas trwania ukończonej fazy obok całkowitego czasu, który upłynął.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza wykonane
kopie. Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód
odzyskiwania. Raportowana liczba MiB obejmuje zależności i wygenerowane pliki
wyjściowe.

Odczyty plików, sprawdzanie danych wejściowych i niezależne kopie działają z
ograniczoną współbieżnością. Dowód zapisuje zawartość, uprawnienia i dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie,
wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego
katalogu tymczasowego. Odzyskiwanie odrzuca zewnętrzne modyfikacje oraz
przerwany zapis, którego właściciela nie można ustalić. Przed odzyskiwaniem
zatrzymaj konsumentów źródeł; przekroczenie limitu czasu nie dowodzi, że
poprzedni proces zapisujący się zatrzymał.

W przypadku celowo zatrzymanego stosu działającego z katalogu roboczego najpierw
potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
digest do obserwatora SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i wysyła jedno żądanie uruchomienia dla tego zatrzymania.
Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli
odpowiedź zostanie utracona, sprawdź raportowany stan przed ponowną próbą.
Aplikacje zarządzające własnym HMR (`watch: false`) są raportowane oddzielnie.
Dodaj `--no-watch`, aby wykonać pojedyncze zatwierdzone uruchomienie.

Polecenie `omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--stack dev`, aby porównać istniejące
potwierdzenia z bieżącymi generacjami po stronie właściciela. Po zatrzymaniu
aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające
dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 zgadzają się z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, hashe w pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są ze sobą zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego rodzaju wejścia podczas budowania wydań. W przypadku wydania typu vendored podaj pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe na potrzeby odtworzenia. Builder sprawdza archiwa przed instalacją projektu. Użyj `omnitron sdk recover`, jeśli przełączenie dystrybucji zostało przerwane.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii roboczej, a
następnie stosuje deklaracje z pliku ekosystemu, nadając im pierwszeństwo w
razie kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz
statyczne pliki bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik
stosów przerywa budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe
repozytorium w wybranym commicie i odczytuje tę konfigurację z jej
zarejestrowanej ścieżki. Zaczynając od tego miejsca, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml` aż do katalogu głównego repozytorium.
Katalog tego pliku lockfile odpowiada za instalację zależności, budowanie
przestrzeni roboczej i bramki jakościowe. Zagnieżdżona konfiguracja może
współdzielić plik lockfile monorepo. Manifest zapisuje jej ścieżkę względną w
polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
typu bootstrap. Podczas pakowania builder rozwiązuje jego publiczny punkt
wejścia wewnątrz zainstalowanego grafu zależności aplikacji. Zależność Titan
udostępniana wyłącznie przez nadrzędną przestrzeń roboczą powoduje
niepowodzenie tego sprawdzenia jeszcze przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka, korzystając z zatwierdzonych
plików lockfile oraz przypiętej w nich wersji menedżera pakietów. Znacznik czasu
budowania w czystym pakiecie frameworka to czas commitu; rekord wydania
odnotowuje moment, w którym budowanie faktycznie się odbyło. Eksport źródeł bez
metadanych Git może dostarczyć `SOURCE_DATE_EPOCH` w pełnych sekundach
uniksowych dla znacznika czasu budowania. CI porównuje sumy SHA-256 dwóch
niezależnie zbudowanych i spakowanych archiwów oraz weryfikuje, że zmiana
zawartości pliku lub bitu wykonywalności zmienia sumę kontrolną.

Identyczne sumy kontrolne archiwów identyfikują dostarczone bajty. Same w sobie
nie identyfikują jednak uruchomionego procesu ani nie dowodzą, że natywne
zależności zbudowane dla systemu macOS będą działać w systemie Linux. Podczas
sprawdzania stosu korzystaj z potwierdzenia uruchomienia oraz środowiska
uruchomieniowego maszyny docelowej.

### Wybór miejsca przechowywania buildów {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów i czyszczenie starych
wydań korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania
znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną w środowisku kontrolera oraz CLI, aby umieścić kopie robocze
źródeł, zainstalowane zależności budowania, logi i artefakty na dedykowanym
dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi być określony ścieżką bezwzględną i musi już istnieć.
Niedostępny dysk powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej
ścieżki montowania ani nie przechodzi awaryjnie na dysk systemowy. Tymczasowe
wyniki budowania korzystają z unikalnego prywatnego katalogu w systemowym
katalogu tymczasowym (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy
proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd i
anulowanie usuwają go. Nagłe przerwanie procesu budowania może pozostawić pliki
tymczasowe. Jeśli testy tworzą gniazda Unix, utrzymuj krótką ścieżkę do
katalogu tymczasowego. Flaga `--keep-source` zachowuje kopie robocze źródeł, ale
nie pliki tymczasowe.

Wybór miejsca przechowywania należy do hosta. Nadpisania środowiskowe dla
pojedynczego budowania nie mogą zmieniać tych ścieżek. Zmiana katalogu nie
przenosi istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje
oraz skoordynuj ewentualne przeniesienie z aktywnymi procesami budowania i
wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie w ramach
normalnej, zatwierdzonej aktywacji.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Instaluj zależności w każdej kopii roboczej przy użyciu docelowej wersji Node i
wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innej kopii roboczej powoduje również ponowne użycie stanu
przestrzeni roboczej i dowiązań tamtej kopii; same pasujące pliki lockfile nie
czynią z tego instalacji bieżącej kopii roboczej. Zamiast tego współdziel
[magazyn adresowalny treścią](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżej kopii roboczej uruchom zadeklarowane sprawdzenia
projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już każdy
wymagany pakiet. Brakujący pakiet oznacza niespełniony warunek wstępny. Zachowaj
w nienaruszonym stanie plik lockfile, weryfikację integralności archiwów oraz
dozwolone skrypty budowania. Bezpośrednie uruchomienie bazowego pliku binarnego
testów może pomóc w zdiagnozowaniu błędu, ale nie dowodzi, że standardowy punkt
wejścia menedżera pakietów zakończył się powodzeniem. Natywne zależności muszą
odpowiadać wybranej wersji Node, systemowi operacyjnemu i architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia. Na
potrzeby wydania zatwierdź docelowy kod źródłowy i użyj istniejącego buildera.
Tworzy on świeże klony, instaluje zależności z zamrożonego pliku lockfile oraz
zapisuje zadeklarowane bramki jakościowe i artefakty. W przypadku archiwów
frameworka typu vendored podaj ich pełną rewizję źródłową oraz lokalne
repozytorium zawierające tę rewizję; builder odtwarza i weryfikuje ich bajty.
Odtworzenie wykonuje zadeklarowane przez framework polecenie `pnpm run build`,
wraz z wszelkimi pomocniczymi krokami generowania i tworzenia deklaracji, przy
wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje ono tego procesu
częściową listą zadań. Wynik musi zgadzać się z sumą SHA-512 każdego
zatwierdzonego archiwum przed uruchomieniem instalacji aplikacji lub bramek
jakościowych. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga
wypychania zmian.

Aktualne procesy budowania pakietów SDK rozwiązują kompilator z pliku lockfile
przestrzeni roboczej. W przypadku historycznego SDK zachowaj narzędzia
budowania wymagane przez tamtą rewizję w zmiennej `PATH` odizolowanego
buildera. Jeśli jego skrypty budowania wywołują `npx`, dołącz CLI npm
dostarczone razem z przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego
wydania uruchom zadeklarowane budowanie pakietu w tym samym obrazie, z tą samą
zmienną `PATH` i polityką sieciową. Potwierdzenie pełnego budowania identyfikuje
wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje i wyniki kwalifikacji z zewnątrz
rejestru działającego kontrolera. Utwórz świeży katalog na potrzeby próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu w obu
poleceniach:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający `omnitron.config.ts`, który może być
zagnieżdżony w monorepo. Bramki jakościowe deklaruj poprzez
`omnitron.release.gates` w pliku `package.json` przestrzeni roboczej lub w jej
istniejącym pliku `scripts/gates.mjs`, nigdy w obu naraz. Gdy brakuje obu,
manifest zapisuje wartość `not-run`; sam artefakt nie stanowi dowodu przejścia
testów. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, lecz nie testowe bazy
danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je oddzielnie na
potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje graf zależności produkcyjnych zainstalowany z
zamrożonego pliku blokady. Mechanizm ponownego użycia buildu oblicza skrót
obowiązujących reguł nadpisań pnpm, ich kolejności oraz zawartości lokalnych
archiwów nadpisań. Pliki z kwalifikatorem wersji, aliasy, selektory zależne od
pakietu nadrzędnego i usunięcia zależności współtworzą więc tę samą tożsamość
buildu bez konwersji do reguł innego menedżera pakietów. Zmiana bajtów archiwum
pod tą samą ścieżką unieważnia ponowne użycie; identyczna kopia źródeł pod inną
ścieżką tymczasową tego nie powoduje. Lokalne archiwa nadpisań muszą pozostawać
wewnątrz wybranego obszaru roboczego i zachowywać swoje zweryfikowane bajty.

Paczka źródłowa przeznaczona do instalacji przez npm stanowi odrębny wynik.
Obsługiwany przez nią zakres form nadpisań jest węższy. W szczególności zapis
`parent>child` w pnpm dotyczy bezpośredniego potomka, podczas gdy zagnieżdżone
nadpisanie w npm obejmuje również głębszych potomków. Omnitron odrzuca
nieobsługiwaną konwersję zamiast rozszerzać jej działanie. Lokalne archiwa
kwalifikowane wersją również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

W ten sposób pakowany jest zweryfikowany, zainstalowany graf dla wybranego
środowiska docelowego. Nie łagodzi to kontroli dopuszczenia dla źródeł, pliku
blokady, archiwów ani środowiska uruchomieniowego. Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań w paczkach npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się jawną informacją o pochodzeniu buildu w CLI,
Console i eksportowanych manifestach. Do uwierzytelniania używaj pomocnika
poświadczeń Git lub agenta SSH. Budowanie wydań odrzuca zdalne adresy URL
zawierające informacje o użytkowniku HTTP, hasła, parametry zapytania lub
fragmenty jeszcze przed sklonowaniem repozytorium lub zapisaniem tych adresów.
Zwykłe nazwy użytkowników SSH i lokalne ścieżki repozytoriów pozostają
obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako
**nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest
prezentowany jako niedokończony build. Katalog wstrzymuje udostępnianie jego
surowych metadanych, w tym osadzonych manifestów producenta. Weryfikacja
dopuszczenia sprawdza te same tożsamości bez modyfikowania ich przypiętych
bajtów. Przywróć zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze
zdalnym adresem pozbawionym poświadczeń; edycja wybranego manifestu unieważnia
jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić budowanie na kontrolerze z poziomu CLI lub widoku **Wydania → Zbuduj** w Console. Oba interfejsy przesyłają żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania identyfikuje tę operację we wszystkich klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty budowania i obsługę publikacji. Okno dialogowe budowania w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym środowiskiem budującym. Różne projekty mogą budować się równolegle. Zduplikowane zgłoszenie zostaje odrzucone wraz z podaniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić zadanie lub je anulować. Kontroler domyślnie uruchamia do dwóch procesów budowania jednocześnie albo jeden na maszynie budującej z pojedynczym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować współbieżność do zasobów CPU, pamięci, dysku i usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zakolejkowanego zadania usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów i sygnał anulowania.

Zadania zakolejkowane oraz uruchomione pojawiają się w widoku **Wydania** projektu. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą przeglądać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, pomijając ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie zostaje oznaczone jako przerwane i jest dostępne do wglądu. Aby ponowić próbę, wyślij nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej ze środowiskiem docelowym uruchomienia, w tym pod względem pliku wykonywalnego Node, ABI i libc. Punkt wejścia `release build` działający na pierwszym planie obsługuje odizolowane środowiska budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dotarciu wszystkich bajtów. Obecne komponenty zapisujące adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania PUT w S3. Równolegle publikujące procesy z różnymi buildami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tego samego buildu są scalane z bieżącym indeksem. Komponenty odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Przed włączeniem zapisu w formacie 2 zaktualizuj kontrolery, które publikują wydania do współdzielonego magazynu lub z niego pobierają. Obecne komponenty odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub uruchomienie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne tagi ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowany build we współdzielonym magazynie**, gdy kontroler zgłasza skonfigurowany cel publikacji. Oba klienty wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek weryfikacyjnych i zbudowaniu wymaganych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończony build. Odizolowana maszyna budująca może nadal wykonać budowanie na pierwszym planie i opublikować swój sprawdzony katalog poleceniem `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa wyłącznie w trybie odczytu. Opcja **Pobierz i zweryfikuj** przesyła brakujące wydanie do katalogu kontrolera i ponawia weryfikację dopuszczenia dla celu. Etap przygotowania wstępnie rozmieszcza także zainstalowane archiwa dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do celów analizy. Jawne polecenie `stack start --release` może samo pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie używa już zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje dotyczące węzłów i aplikacji dla wybranego projektu, stosu oraz wydania. Okno dialogowe pozwala otworzyć stos, gdy wykonanie nadal trwa. Zakończony transfer ani niedostępny kanał postępu nie oznaczają zakończenia uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt przywracania właściwy dla stosu, gdy migracja modyfikuje utrwalony stan.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty wdrażają się niezależnie. Niezmienne wdrożenia czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrażania w Console pokazują zajęty węzeł i stos, który go blokuje. Pozostałe pozyskane węzły są zwalniane na czas oczekiwania. Pierwszą zmianę po ustąpieniu konfliktu poprzedza nowa weryfikacja dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby pozyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrażania wieloprojektowego](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój nadrzędny pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` wskazuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają słowa `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt blob Git i skrót
SHA-256, a także skompilowaną ścieżkę oraz skrót SHA-256 z rzeczywistego
spakowanego domknięcia. Proces budowania stosuje tę samą własność baz danych i
nadpisania stosu co wdrożenie. Z flagą `--for <stack>` zapisuje deklaracje
wskazanego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty
źródłowe bez ewaluacji kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie kataloguje każdego zaimportowanego pliku źródłowego. Rejestr
może ulec zmianie po dodaniu migracji; jego odcisk cyfrowy jest oddzielony od
niezmiennej mapy plików migracji. Współdzielony mechanizm uruchamiania Kysera
nadal odpowiada za porównywanie treści zastosowanych migracji z historią bazy
danych. Zaimportowane aplikacje zachowują wpisy producenta. Brakujące wpisy w
starszym artefakcie oznaczają stan **nieznany**, a pusta mapa plików migracji
nie dowodzi braku programów migracji.

### Sprawdzanie archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzać w trybie offline skompilowane moduły, binaria
natywne lub zasoby statyczne:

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
niezależnie od sprawdzanego magazynu. Wynik obejmuje artefakt konsumenta, jego
pierwotnego producenta i środowisko docelowe, zweryfikowane domknięcie oraz
rozmiar i skrót SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać
za pomocą `releasesRoot`.

Inspekcja wykorzystuje istniejące mechanizmy ładowania wydań, ograniczonego
rozpakowywania i pełnej weryfikacji domknięcia. Akceptuje środowisko docelowe
inne niż maszyna wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie
uruchamia właściciela wykonania ani nie zapisuje instalacji. Żądane pliki muszą
być fizycznymi, zwykłymi elementami archiwum. Obliczanie skrótów odbywa się
strumieniowo; opcja `includeContents` pozwala dołączyć zawartość do maksymalnie
4 MiB na plik i 16 MiB na żądanie. Oprócz punktu uruchomieniowego można zażądać
maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno w przypadku
powodzenia, jak i błędu. Nadal obowiązują limity zasobów dotychczasowego
weryfikatora pełnego drzewa.

Potwierdza to integralność względem zaufanego manifestu, lecz nie uprawnienia
do wdrożenia, zaliczenie bramek wydania, zachowanie aplikacji ani bezpieczeństwo
migracji. Starsze archiwum bez zapisanego skompilowanego punktu
uruchomieniowego, domknięcia lub środowiska docelowego zostaje odrzucone.
Współdzielony mechanizm ładowania weryfikuje wszystkie archiwa w wybranym
wydaniu, więc brakujący lub uszkodzony sąsiedni artefakt również powoduje
odrzucenie inspekcji.

### Dopasuj środowisko wykonawcze {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej kod wynikowy, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer).
Zbuduj je pod kątem docelowego systemu operacyjnego, architektury, pliku binarnego
Node oraz biblioteki libc. Polecenie `omnitron release show <release>` oraz widok
**Wydania → Zbudowano przy użyciu** wyświetlają środowisko docelowe. Starsze manifesty
wyświetlają komunikat *Nie zapisano środowiska docelowego*. Wyjście JSON zawiera
również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem kompletnego pakietu SDK oraz adaptera startowego (bootstrap).
Zarówno instalacja lokalna, jak i zdalna zachowują ten sam graf zależności z archiwum:
bajty pakietów, zależności równorzędne, zależności opcjonalne oraz tożsamości modułów
pozostają dokładnie takie, jakie dopuszczono podczas budowania. Niezależnie aktualizowany
właściciel wykonania (owner) zapewnia nadzór nad procesami oraz dokładny plik wykonywalny
Node; nie zastępuje on pakietów Titan ani Omnitron aplikacji. Commit SDK aplikacji oraz
commit właściciela to odrębne tożsamości i mogą się różnić.

Obie ścieżki stosują to samo ograniczone rozpakowywanie archiwum oraz weryfikację
domknięcia zależności. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum,
zbudowany plik startowy, prywatny graf pakietów, kompletność zawartości, środowisko
docelowe oraz dozwolone opcje Node. Zweryfikowane dostarczanie działa w trybie offline,
bez instalowania zależności i bez ponownego wiązania grafu. Niezgodność powoduje
odrzucenie operacji wraz z podaniem przyczyny; zbuduj wydanie ponownie dla wymaganego
środowiska docelowego albo napraw zadeklarowane zasoby wejściowe, zamiast modyfikować
zainstalowane archiwum.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej uwierzytelnionej,
natywnej sondy właściciela wykonania. Weryfikuje ona wpisanego do ewidencji nadzorcę,
działający proces, zapieczętowane środowisko uruchomieniowe oraz prywatny protokół
rezydentnego wykonania Netron w wersji 1. Sonda bada środowisko docelowe przy użyciu
faktycznego pliku wykonywalnego Node właściciela, niezależnie od kontrolera i powłoki
logowania SSH. Proces dopuszczenia porównuje platformę, architekturę, wersję Node,
natywne ABI, sumę SHA-256 pliku wykonywalnego oraz bibliotekę libc względem danych
wytwórcy każdego artefaktu. Zgodny commit frameworka nie zastępuje tego dowodu;
różne commity frameworka są dopuszczalne.

Backend odbiorczy dostarcza mechanizm rozpakowujący ze swojego poświadczonego środowiska
uruchomieniowego, natomiast właściciel zapewnia powiązanie wykonawcze. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem, wpisaniem do
ewidencji i uruchomieniem. Nieznany protokół, sprzężony demon lub zmienione uprawnienie
(grant) powodują odrzucenie operacji. Kontrole te zachowują dotychczasowe wymagania
dotyczące ról i izolowania odbiorców (recipient fencing); nie stanowią transakcji
rozproszonej między węzłami. Starszy właściciel może uruchomić zgodne własne SDK
aplikacji bez deklarowania obsługi nowszych potwierdzeń uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi odpowiadać
wartości zapisanej w archiwum. Dodatkowe ścieżki modułów, loadery oraz wstępnie
ładowane moduły (preload) nie podlegają poświadczeniu. Po uruchomieniu właściciel
weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe oraz zainstalowane
drzewo plików. Potwierdzenie uruchomienia pozwala CLI oraz Console odróżnić historię
dostarczeń od wydania faktycznie uruchomionego w procesie.

### Zinterpretuj zdalne uruchomienie po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbiorczy uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie jest uruchomione? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia odbiorcy, liczbę działających aplikacji oraz stan zdrowia aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę działających aplikacji. Surowe wyjście CLI pozostaje na węźle odbiorczym.

Udostępnianie środowiska (provisioning) może poczekać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze testy stanu zdrowia Docker. Przed instalacją aplikacji sprawdza ono te same tożsamości kontenerów oraz pełny wynik udostępniania.

### Przypnij lokalny stos {#pin-a-local-stack}

Lokalny stos może utrzymywać kod aplikacji oddzielnie od roboczej kopii repozytorium
dewelopera. Wybrane dla niego wydanie wskazuje archiwum i manifest używane podczas
kolejnych uruchomień. Konfiguracja projektu wpisanego do ewidencji nadal określa jego
katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę. Stos, dla którego
nigdy nie wybrano wydania, nadal uruchamia się z drzewa roboczego.

Proces dopuszczenia porównuje źródłowe pliki wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub współdzielonych plików
w dowolnym miejscu tego samego repozytorium; te pliki oraz dostarczane katalogi
konfiguracyjne również biorą udział w sprawdzeniu. Zarówno użyte dowiązanie symboliczne,
jak i jego rozwiązany cel uczestniczą w weryfikacji: zmiana samego dowiązania nie może
po cichu wskazać innej konfiguracji o identycznej bieżącej zawartości bajtowej. Każde
użyte dowiązanie musi być śledzone, włącznie z dowiązaniami w ścieżkach katalogów; jego
rozwiązany cel musi pozostawać wewnątrz tego samego repozytorium i nie może być
ignorowanym plikiem źródłowym. Te same zasady obejmują dowiązania używane przez
dostarczane pliki konfiguracyjne. Nieśledzone lub wychodzące na zewnątrz repozytorium dowiązania,
ignorowane cele, importowany kod sna zewnątrz repozytorium oraz kod źródłowy wewnątrz submodułu
Git bez własnego zweryfikowanego powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji plików wejściowych przerywa przygotowanie i nie powoduje po cichu
zawężenia zbioru sprawdzanych plików. Zwykłe ignorowane pliki wykonawcze, takie jak
lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację, pozostają zasobami
uruchomieniowymi, których bajty nie są weryfikowane względem commita wydania. Wyjątek ten
nie sprawia, że ignorowany importowany kod ani ignorowany cel użytego dowiązania
symbolicznego stają się dopuszczalne. Poświadczenie źródeł nie potwierdza każdego
zewnętrznego pliku ani usługi, które zaufany kod konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego środowiska wykonawczego. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności produkcyjnych.
   Aplikacje startowe (bootstrap) muszą rozwiązywać własny, zgodny adapter Titan
   i Omnitron. Domyślnie spakowanym plikiem startowym jest `dist/bootstrap.js`.
   Ustaw `releaseEntry` aplikacji, aby wybrać inny plik wynikowy JavaScript
   wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je tymczasowo (staging) w prywatnym
   katalogu. Może ono przebiegać podczas obsługi ruchu przez stos. Pomyślne
   przygotowanie może zwrócić `prepared: true`, `ok: false`, `state: "requires-stop"`.
   Pliki są gotowe, lecz aktywne aplikacje wciąż korzystają z poprzedniego kodu.
   W przypadku lokalnego stosu z niezależnym właścicielem wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   z tego konkretnego kandydata, zanim będzie mógł ocenić możliwość zachowania
   infrastruktury. Administrator uruchamia polecenie
   `omnitron topology refresh <project> <stack> --release <release>` w trakcie
   działania bieżącego wdrożenia. Sprawdź ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run`, aby przejrzeć rzeczywiste zasoby przed
   zaplanowaniem zatrzymania. Rozmieszczenie wymagające zatrzymania nadal zgłasza
   taki stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe dla aplikacji. Aby pozostawić bazy danych i pozostałe
   kontenery stosu uruchomione, przejrzyj wynik polecenia
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   wykonaj ten sam tryb z flagą `--review <digest>`. Zatrzymuje to aplikacje, wyłącza
   automatyczne wznawianie oraz zachowuje własność infrastruktury i wybrane wydanie.
   Przed przejściem dalej zweryfikuj wszystkie potwierdzenia zatrzymania. Pomiń flagę
   `--keep-infrastructure` wyłącznie wtedy, gdy przejrzany plan przewiduje usunięcie
   kontenerów. Zachowaj poprzednie wydanie lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu zdrowia właściwe dla danego źródła. Kolejne
   zwykłe uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam manifest.
   Przeładowania projektu zachowują fizyczny punkt wejścia wydania.

Kontroler przechowuje wybrany identyfikator oraz skrót SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje aplikacje odizolowane (fenced) podczas zmiany ich definicji. Jeśli
właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu przed
jawnym uruchomieniem w celu dokończenia operacji. Zmieniona lub brakująca zawartość
wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera upewnij się, że pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu pozostawia rezydentnego właściciela obsługującego swoje aplikacje,
a nadzorca czeka na uzgodnienie stanu. Zobacz [Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź zatrzymanie dotkniętych aplikacji i uruchom to samo
polecenie startu z poprzednim identyfikatorem wydania. Jeśli pierwotnym źródłem
było drzewo robocze, użyj polecenia `omnitron stack start <project> <stack> --working-tree`.
Wybór ten wpływa na późniejsze restarty. Migracje baz danych, zapisy zewnętrzne oraz
zdarzenia odebrane podczas przestoju wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego, niezależnego właściciela wykonania w systemie
macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas budowania.
Alokacja należąca do innego kontrolera pobiera swoje wydanie z tego kontrolera.
Lokalna bramka (gateway) udostępniająca modyfikowalny katalog statyczny z drzewa
roboczego nie może korzystać z tego wyboru wydania. Aplikacja polegająca na skrypcie
lub dowiązaniu symbolicznym spoza archiwum musi spakować tę zależność, zanim będzie
można ją przypiąć.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Stosuj to samo przygotowanie wydania, zweryfikowane zatrzymanie oraz jawne
uruchomienie, gdy lokalny stos dodaje lub usuwa aplikacje. Nieprzypięty stos
deweloperski korzysta z tego samego kontraktu właściciela i swojej
zarejestrowanej konfiguracji. Właściciel musi deklarować obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz widok
dopuszczenia wydania w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłasza wymóg aktualizacji właściciela, zanim
wybrane wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, w tym kompletne archiwa producentów dla
   wszystkich importowanych aplikacji. Sam skrót (hash) skryptu współdzielonego
   workera nie przypina importowanego przez niego SDK.
2. Zweryfikuj i przeprowadź zatrzymanie **całego starego stosu**. Jego zachowany
   wykaz obejmuje aplikacje już usunięte z docelowej konfiguracji. Użyj flagi
   `--keep-infrastructure`, gdy jego bazy danych i pozostałe kontenery muszą
   pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje rejestracje spoza docelowego grafu. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi,
   artefakty i infrastruktura zostają zachowane.
4. Sprawdź obserwowane wydanie i stan zdrowia każdej aplikacji. Po przerwaniu
   pracy kontrolera sprawdź rzeczywisty stan właściciela i jawnie ponów
   wybrane uruchomienie. Zimne odzyskiwanie odczytuje ten sam wybór zapisany w
   SQLite. Start systemu oraz automatyczne wznawianie nigdy nie usuwają
   samoczynnie zachowanych aplikacji.

Aby wycofać zmiany (rollback), zatrzymaj bieżący stos, przywróć poprzednią
konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane
rejestracje są odtwarzane z oryginalnych, zapieczętowanych artefaktów.
Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja
lub nieudany trwały zapis blokują przejście; sytuacje te nie są traktowane jako
pomyślne usunięcie.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producentów. Podział
istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie
czyni przełączenia całego stosu bezpiecznym bez uprzedniego przeglądu usług
współdzielonych, których ono dotyczy.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać kod z zarejestrowanego drzewa roboczego albo z
wybranego wydania. Lokalny host, kopia robocza projektu używana jako `cwd` oraz
opcja `watch: true` nie oznaczają, że działający kod pochodzi z tej kopii.
Sprawdzaj obserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite i nie zapewnia HMR; edycja
kopii roboczej nie może zaktualizować takiego serwera.

Obecnie trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia wszystkich jego
aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Nie istnieje obecnie trwały
przełącznik dla pojedynczej aplikacji między kodem z drzewa roboczego a kodem z
wydania. Nie podmieniaj zainstalowanej zawartości ani nie redefiniuj prywatnie
wpisu właściciela, aby zasymulować takie przełączanie: omija to mechanizm
wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście dla pojedynczej aplikacji wymaga tego samego trwale
zapisanego wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki,
wraz z operacją właściciela ograniczoną do wybranych aplikacji. Musi ono
zachowywać tożsamości pozostałych procesów, przetrwać przerwanie pracy
kontrolera i zachowywać poprzednie źródło na potrzeby wycofania zmian. Dopóki
ten kontrakt nie zostanie zaimplementowany i zakwalifikowany, stosu
zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać
w tryb deweloperski w ramach poprawki warstwy frontendowej.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć pojedynczą aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą
`omnitron --json release show <release-id>`; Console wyświetla ten sam skrót w
sekcji **Wydania → Zbudowane przy użyciu → Manifest SHA-256**. Zapisz obie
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
pakietu oraz docelowe środowisko wykonawcze. Stare archiwum pozbawione tych
rekordów nie może zostać zaimportowane. Alias konsumenta zmienia nazwę aplikacji
w jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK producenta.
Konsument przenosi dokładnie te same bajty manifestu producenta oraz jego
archiwum, dzięki czemu pozostaje samowystarczalny nawet po późniejszym
usunięciu samodzielnego wydania producenta z magazynu. Zagnieżdżone importy
zachowują wszystkie referencje do producentów i wyniki ich niezależnych bramek.

W widoku **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, docelowe środowisko wykonawcze
oraz łańcuch manifestów. Wyjście CLI w formacie tekstowym i JSON pokazuje to samo
pochodzenie dla każdej aplikacji. Pola źródłowe najwyższego poziomu po stronie
konsumenta nadal opisują jego własny proces budowania. Odzwierciedlają one
utrwalone parametry wejściowe budowania; bieżące obserwacje uruchomień pozostają
w widoku **Stan wdrożenia**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta w sposób opisany
powyżej. Plik wykonywalny Node, ABI oraz platforma producenta muszą pasować do
lokalnego właściciela wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym takiej aplikacji jest
zainstalowany pakiet. Jawnie podany `cwd` może wskazywać zewnętrzne mutowalne
dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani zależności z
kopii deweloperskiej. Wpis `releaseFrom` nie może jednocześnie nadpisywać pól
`bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać obserwatora
zmian.

Przygotowanie weryfikuje kod bez uruchamiania procesu startowego (bootstrap)
producenta. Szczegóły wymagań wstępnych oraz topologii pozostają nieznane,
dopóki jego deklaracja nie stanie się dostępna w ramach zwykłego cyklu życia
aplikacji; nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania
wybranego wydania mechanizmy kontroli migracji porównują faktyczny pakiet
producenta oraz jego istniejące pliki migracji. Brak wcześniejszego pochodzenia
lub zmienione zastosowane migracje blokują aktualizację.

Zdalne wdrożenie importowanej aplikacji jest odrzucane, zanim nastąpią zmiany w
aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożenia zapisanych po
stronie producenta oraz zgodnego zdalnego właściciela; lokalny import nie
zapewnia takich możliwości. Starsi lokalni właściciele mogą uruchamiać
zweryfikowany pakiet, nie zwracając potwierdzenia uruchomienia. Wybrane wydanie
oraz sprawdzone pliki pozostają użytecznym dowodem, ale żadne z nich nie jest
przedstawiane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama (gateway)
potrzebuje plików dostarczonych w artefakcie aplikacji. Przykładowo brama może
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

Zadeklaruj aplikację `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama
serwuje jej pliki i stos nie powinien uruchamiać procesu webowego. Narzędzie do
budowania wydań dołącza wskazany artefakt, sprawdza deklarację montowania oraz
zapisuje wszelkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania
konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowaną zawartość i montuje jej katalog w trybie tylko do
odczytu w ścieżce `target`. Diagnostyka stosu w CLI i Console wskazuje
aplikację, usługę oraz punkt docelowy nadal oczekujące na wybór. Widok topologii
może pokazywać zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może używać publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe wyniki z bajtami
dopuszczonymi do jej uruchomienia. Standardowy bootstrap Omnitron dostarcza
`RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan przed inicjalizacją
zachłannych dostawców (eager providers). Nie dodaje to zależności od Omnitron
do samego Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowana zawartość, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi wynikami. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma zgodnego kontraktu pochodzenia. | Zgłaszaj nieznane pochodzenie albo odrzucaj operacje, które go wymagają. |

Niepoprawnie sformatowane metadane, zmieniona zawartość lub niezgodne środowisko
wykonawcze powodują rzucenie błędu `RuntimeOriginVerificationError`. Takie
błędy nigdy nie są przekształcane w niedostępny kontekst. Zweryfikowane procesy
potomne bootstrapu muszą ładować skompilowane moduły z tej samej sprawdzonej
instalacji. Praca deweloperska na drzewie roboczym zachowuje swoją zwykłą
ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Importowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
pierwotnego producenta. Konsument osobno zapisuje wybrane wydanie i alias
aplikacji. Lokalne przygotowanie oraz generowanie zdalnych potwierdzeń korzystają
z tego samego mapowania pochodzenia. Gdy zgodny właściciel zweryfikuje
powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego pierwotnego producenta w rozwiniętych szczegółach
dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc
myleni z kolidującymi wdrożeniami. Brakujące lub niepoprawnie sformatowane
dowody po stronie konsumenta nigdy nie stają się potwierdzonym wyborem; starsze
potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie. Zdalne importy
nadal podlegają opisanym powyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja zawartości podczas
uruchamiania nie jest potwierdzeniem uruchomienia wystawionym przez właściciela
procesu ani ciągłą weryfikacją działającej pamięci. Starszy właściciel może
wykonywać aplikację, podczas gdy jej tożsamość uruchomienia pozostaje
niezgłoszona. SDK aplikacji nie może dodawać nieobsługiwanych możliwości po
stronie właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD
kopii źródłowej ani wersja pakietu nie mogą tego zastąpić. Obiekty DTO po
stronie przeglądarki mogą korzystać z `ArtifactIdentity`,
`assertArtifactIdentity` oraz `parseArtifactIdentity` z modułu
`@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików
czy procesów. Parsowanie waliduje sześć pól tożsamości; nie dopuszcza artefaktu
ani nie dowodzi, że wywołujący dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych (ingestion) z
tym kontekstem przed otwarciem zewnętrznego strumienia i zachowuj tożsamość tej
sesji w dalszym przetwarzaniu. Nie oznaczaj na nowo wierszy historycznych ani
komunikatów innego producenta bieżącym środowiskiem wykonawczym agregatora.
Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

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

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie zapisujące
archiwum obsługuje również wewnętrzne dowiązania względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania zakończą się jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml` w repozytorium.
Wybrany commit projektu określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru
  roboczego (workspace). Kontroler rozwiązuje konfigurację rejestru projektu,
  porównuje oryginalne archiwa ze skrótami SHA-512 z pliku lockfile, weryfikuje ich
  wspólny commit źródłowy i sprawdza zainstalowane pliki pakietów. Sąsiednia kopia
  robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełne pole `gitHead`;
  starsze pakiety pozbawione tego dowodu nie pozwalają ustalić commita frameworka.
  Poświadczenia do rejestru należą do konfiguracji menedżera pakietów, a nie do
  manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać lokalne archiwa
  tarball frameworka w Git. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Mechanizm budowania wydań niezależnie buduje ten commit
  z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich skróty
  SHA-512 z pliku lockfile oraz weryfikuje zainstalowane pliki pakietów. Żaden
  dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest napisany przez projekt
  korzystający z pakietów nie może samodzielnie potwierdzać pochodzenia pakietu.
- **Powiązana kopia robocza.** Podczas prac nad frameworkiem skieruj dowiązania
  obszaru roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje powiązane
  pakiety z jej czystego klonu. Mieszanie powiązanych pakietów frameworka z pakietami
  z rejestru powoduje niepowodzenie buildu.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza zakończenie pakowania; nie potwierdza on, że wydanie
przeszło kontrole. CLI i Console interpretują te same zapisane wyniki bramek
i artefaktów. Polecenie `release build` zwraca kod **0** wyłącznie wtedy, gdy każda
zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie zakończył się
błędem; **1**, gdy nie powiodła się kontrola lub artefakt; oraz **2**, gdy brakuje
kontroli albo nie zostały one ukończone (w tym przy użyciu `--skip-gates`,
przekroczeniu limitu czasu lub wymuszonym zakończeniu kontroli). Błąd ma pierwszeństwo
przed nieukończonymi kontrolami. Sygnały i wcześniejsze wyjątki podczas budowania
zachowują swoje standardowe, niezerowe kody wyjścia.

Console oznacza nieudany build statusem niepowodzenia, wyświetla konkretną przyczynę
związaną z bramką lub artefaktem oraz zachowuje identyfikator wydania, manifest, logi
i poszczególne wyniki na potrzeby diagnostyki. Pomyślne kontrole buildu nie
autoryzują wdrożenia: przy wyborze wydania nadal uruchamiane jest dopuszczenie
uwzględniające miejsce docelowe, źródło, środowisko uruchomieniowe, rolę oraz cykl
życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Omnitron bada
historię źródeł przy użyciu Git, zamiast korzystać z API dostawcy hostingu. GitHub,
GitLab, prywatne serwery, mirrory i lokalne repozytoria podlegają temu samemu
kontraktowi. Repozytorium oficjalnego pakietu jest wartością domyślną dostarczaną
przez jego metadane, a nie wymogiem platformy.

Domyślne ustawienia projektu przechowuj obok istniejących bramek wydań w pliku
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

Pole `repository` wskazuje faktyczne źródło SDK. Pole `ref` jest opcjonalne: pełna
referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi,
natomiast pełna referencja `refs/tags/...` wymaga, aby odpowiadał temu tagowi.
Pominięcie tego pola nie oznacza domyślnie gałęzi `main`. Konfiguracja jest
odczytywana z wybranego commita projektu. Wybór źródła przebiega w jednej
kolejności: nadpisanie podane przy budowaniu, zatwierdzona sekcja
`omnitron.framework`, a następnie metadane repozytorium pakietu frameworka
przypiętego w lockfile. Starsze pakiety bez metadanych repozytorium korzystają z
repozytorium zadeklarowanego w pakiecie budującym. Praca z powiązaną kopią roboczą
używa tej kopii, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast po cichu wybierać inne źródło.

Świadome nadpisanie dla pojedynczego buildu zastępuje ten wybór:

W Console lub przez RPC wybranie innego repozytorium SDK albo przekazanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktualnej sesji administratora
i trwałego zapisu intencji w dzienniku audytu przed rozpoczęciem budowania. Skrypty
źródłowe oraz ustawienia środowiskowe dla Git, menedżerów pakietów lub interpreterów
mogą wykonywać kod z uprawnieniami użytkownika systemu operacyjnego kontrolera.
Audyt zapisuje nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt
zmiennych środowiskowych nie stanowi nadpisania. Operatorzy nadal mogą budować
projekty dodane do rejestru, używając zatwierdzonych ustawień źródła i bieżącego
środowiska kontrolera. Lokalne CLI działa z uprawnieniami użytkownika systemu
operacyjnego, który je uruchamia; walidacja zmiennych środowiskowych nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą
czystej funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`.
Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne
referencje oraz poświadczenia; nie pobiera kodu ani nie nadaje uprawnień do
budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji
**Źródło SDK**. Zwykłe buildy nie wymagają żadnych dodatkowych pól. CLI i Console
raportują w trakcie budowania wybrane repozytorium, referencję oraz dokładny commit.
Nadpisania są zapisywane wraz z żądaniem budowania, a wynikowy manifest zachowuje
rozwiązane repozytorium, dokładny commit oraz każdą wymaganą referencję. Console
wyłącza nadpisania bez aktualnego dostępu administratora albo gdy starszy kontroler
nie zgłasza obsługi tej funkcji; takie kontrolery zachowują dotychczasowy sposób
wyboru źródła. Poświadczenia muszą pozostać w agencie SSH lub helperze poświadczeń
Git; adresy URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed
zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta
HTTP narzędzia pnpm. Czysty wybrany obszar roboczy dostarcza pliki
`pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza poświadczenia,
w tym polecenia `tokenHelper` dostępne wyłącznie w konfiguracji użytkownika.
Rejestry dla zakresów (scope), opcje TLS i proxy podlegają tej samej kolejności
pierwszeństwa co instalacja w trybie frozen. Weryfikacja pobierania nigdy nie
uruchamia skryptów cyklu życia pakietu ani hooków `.pnpmfile`. Oryginalne
skompresowane bajty muszą być zgodne z zatwierdzonym skrótem SHA-512, zanim ich
zawartość posłuży do ustalenia tożsamości pakietu.

Uruchamiaj kontroler w standardowym środowisku bez przekierowań repozytorium lub
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródła
odrzuca takie nadpisania, ponieważ mogą one zmienić, które repozytorium jest
sprawdzane. Wykonawca wydań dziedziczy zastane klucze środowiska. Wewnętrzne
żądanie do rejestru wymagające usunięcia któregoś z kluczy zostaje odrzucone jeszcze
przed uruchomieniem procesu roboczego; częściowe środowisko nie jest traktowane jako
odizolowane środowisko procesu. Helpery poświadczeń Git oraz konfiguracja SSH
pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit; do
sklonowania tych lokalnych źródeł nie jest wymagany dostępny serwis hostingowy
projektu. Jawnie wskaż lokalne repozytorium SDK, gdy jego commit istnieje wyłącznie
na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Mechanizm budujący nadal tworzy czyste klony, wykonuje instalację w trybie frozen
oraz zadeklarowane bramki, a także weryfikuje zawartość archiwów. Wymagane są
przygotowane zależności lub dostępny rejestr; wybór lokalnego Git nie sprawia, że
brakujące pakiety staną się dostępne. W przypadku buildu całkowicie offline
przygotuj najpierw te zależności oraz wszelkie zasoby testowe (fixtures) potrzebne
dla bramek.

Publikacja źródeł stanowi osobną obserwację z etapu budowania. Lokalne repozytorium
może być poprawnym źródłem wejściowym dla buildu bez publikacji na zdalnym serwerze.
Błąd sieci lub brak dostępu do historii przodków ma status **niezweryfikowany** i nie
stanowi dowodu, że commit nie został opublikowany. Same zbuforowane gałęzie
zdalnego śledzenia nie potwierdzają publikacji. O tym, czy potwierdzona publikacja
zdalna jest wymagana do wdrożenia, decyduje polityka stosu `release.requireOnRemote`.
Gdy jest pominięta lub ustawiona na `false`, publikacja nie jest warunkiem wstępnym;
wydanie musi jednak nadal spełniać wszystkie pozostałe wymagania. Jawne ustawienie
`true` pozostaje egzekwowane, również dla zaimportowanych producentów. Nadpisania
źródła nie pomijają bramek, weryfikacji sum kontrolnych ani tej polityki. Stany te
nigdy nie wskazują, gdzie działa aplikacja. Praca w trybie offline wymaga ponadto,
aby wybrane źródła, zależności i zadeklarowane bramki były dostępne w danym
środowisku.

W Console widok **Wydania → Zbudowano przy użyciu** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi
`--json` w CLI, aby sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym
stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz
zgodnego docelowego środowiska Node. SDK aplikacji pozostaje dokładnie tym samym
spakowanym grafem zależności, który wskazał producent; nie musi ono współdzielić
commita SDK właściciela. Sama aktualizacja backendu może pozostawić aplikacje pod
nadzorem starszego właściciela.

Dopuszczenie wydania pozyskuje natywne dowody za pośrednictwem tych samych
zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego
Netron co instalacja. Nie wnioskuje zgodności na podstawie publicznej wersji demona
ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna sonda zdalnego
nadzorowanego właściciela obsługuje instalacje Linux systemd; instalacja lokalna
weryfikuje rezydującego właściciela oraz natywny plik wykonywalny na lokalnym
hoście. Zmiana właściciela lub uprawnień przyznanych kontrolerowi unieważnia dowód.
Niedostępny właściciel, niekompletny cel lub sprzężony demon powodują odmowę jeszcze
przed jakąkolwiek migracją albo restartem aplikacji. Usuń wskazany problem i
powtórz sprawdzanie wydania; zmiana znacznika buildu nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć konkretny build. W przypadku powiązanych
źródeł flaga `--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza ona
dokładny commit przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza paczkę statyczną dla środowiska bramy (gateway)
danego stosu. Wdrożenie zachowuje katalogi buildów zamontowane przez działające
oraz zatrzymane bramy, w tym starsze bramy montujące build bezpośrednio. Brakujące
dowiązanie `current-<project>-<stack>` nie wskazuje innego buildu: pierwotny punkt
montowania pozostaje chroniony przed czyszczeniem wynikającym z polityki retencji.
Istniejące karty przeglądarki zachowują dostęp do swoich zasobów z hashem treści,
gdy publikowany jest nowszy build.

Flaga `--keep-source` zachowuje klony budowania po pomyślnym zakończeniu. Flaga
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu, który ich wymaga.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydań, zadeklaruj
nazwy ich skryptów w pliku `package.json` obszaru roboczego. Przykładowo ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy oba skrypty
istnieją. Każdy z nich uruchamiany jest po kolei przez `pnpm run`. Nieudany lub
przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną jako `not-run`. W jednym
obszarze roboczym używaj tylko jednej definicji bramek. Projekt dostarczający
jednocześnie tę listę oraz plik `scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek oraz listą artefaktów. Manifest
opisuje, co zostało zbudowane, natomiast dziennik audytu demona wskazuje, które
wydanie przyjął dany stos.

## Co zostało zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt obejmuje wiele stosów. Wydanie jest zapisanym wynikiem budowania, który można wdrożyć na kilku stosach; samo jego zbudowanie lub pobranie nie uruchamia żadnych aplikacji. Należy rozdzielać następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki budowania oraz spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie odnotowane wdrożenie | Najnowszy wpis audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i kiedy |
| Migawka publikacji Git | Wynik publikacji źródeł zapisany w chwili budowania; nowe budowania odpytują zadeklarowane repozytorium origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** zawiera listę jego stosów, ich rozmieszczenie, liczbę uruchomionych/skonfigurowanych aplikacji oraz ostatnie odnotowane wdrożenie. Ten sam widok pojawia się w szczegółach wydania oraz stosu, a linki między stosami i wydaniami łączą oba widoki. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra projektu — nie odzwierciedla liczby aktywnych wdrożeń. Etykieta **Wysokie obciążenie hosta** oznacza, że w chwili zakończenia sprawdzeń pięciominutowa średnia obciążenia hosta budującego przekraczała liczbę rdzeni CPU; wyniki bramek pozostają odrębne.

Na przykład wpisy `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie widniejące przy `test` nie dowodzi, że po późniejszych aktualizacjach procesy nadal korzystają z tej samej zbudowanej wersji. Zaktualizowani właściciele procesów raportują zweryfikowane potwierdzenia uruchomienia: do każdej obserwacji procesu dołączane są identyfikator wydania, oryginalna suma SHA-256 manifestu, suma SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji. Console wyświetla **Zweryfikowano wydanie uruchomienia** tylko wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletny i spójny zestaw dowodów uruchomienia. Brakujące węzły równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie oznaczone. Potwierdzenie identyfikuje artefakt dopuszczony podczas uruchamiania; nie kontroluje ono w sposób ciągły kodu załadowanego już do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego wpisu audytu, nazwy katalogu ani znacznika pamięci podręcznej budowania. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają w stanie nieznanym, a nie zatrzymanym ani pustym. Potwierdzenia uruchomienia opierają się na zaufaniu do węzła, właściciela procesu oraz lokalnego systemu plików; nie stanowią podpisanych zdalnych atestacji chroniących przed przejętym hostem ani innym procesem działającym z uprawnieniami tego samego użytkownika OS.

Właściciel przekazuje również bieżącą wartość `generation` aplikacji, niezależnie od `launchId` w potwierdzeniu. Wspólny moduł odczytujący wymaga ich zgodności, gdy właściciel dostarcza generację. Obejmuje to wątki robocze, pule procesów oraz aplikacje złożone wyłącznie z workerów, które nie mają pojedynczego głównego identyfikatora PID; wartość `pid: null` nie oznacza, że taka aplikacja się zatrzymała. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczne zastąpienie powtarza pierwotną weryfikację pliku wykonywalnego i środowiska loadera przed uruchomieniem nowego procesu. Po ustabilizowaniu się składu właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne, działające procesy potomne nadzorcy oraz workery puli zaobserwowane w trakcie całego sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący worker lub równoległe zatrzymanie pozostawiają przyczynę jawnie jako **niezgłoszone**. Standardowy recycling workerów może więc przywrócić zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo ukończona zmiana rozmiaru puli może potwierdzić faktycznych członków; gotowość oraz żądana liczba workerów pozostają odrębnymi obserwacjami.

Nieaktualnej ani niepoprawnej generacji nie da się skompensować dodatnim PID. Starsi właściciele bez pola generacji zachowują odczyt oparty na PID; aplikacje bez głównego identyfikatora PID pozostają jako **niezgłoszone**, dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja backendu nie jest w stanie sztucznie wytworzyć tego brakującego dowodu. W przypadku stosów rozproszonych każda fizyczna replika posiada własną generację oraz potwierdzenie; zagregowany wiersz nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela pola `inventory`, `history` oraz `runningRelease` dla każdego stosu. Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zgodności wstecznej i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj przycisku **Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna dla użytkowników z rolą przeglądającego; nigdy nie uruchamia się podczas odpytywania o status i nigdy nie restartuje aplikacji. Węzeł wiąże odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu startu oraz punktu wejścia, a następnie oblicza skróty zachowanych archiwów i bieżącego pliku bootstrap. Kontroler dopasowuje sumę SHA-256 archiwum **oraz liczbę bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od wprowadzonych modyfikacji. Zmieniony plik bootstrap lub inna zgłoszona wersja frameworka oznacza stan **zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny bootstrap to jedynie częściowa kontrola instalacji; inne pliki oraz kod załadowany w pamięci nie zostały zweryfikowane. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki budowania, błędy katalogu oraz zmiany zachodzące podczas inspekcji pozostają jawnie wykazane zamiast skutkować fałszywym dopasowaniem. Format JSON dodaje osobną kolekcję `installed` bez modyfikowania `runningRelease`; wykryte modyfikacje, niejednoznaczność lub niekompletna inspekcja również kończą się kodem `2`.

Inspekcja podlega ścisłym ograniczeniom: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych archiwalnych na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe na węźle mają limit 45 sekund. Stos sprawdza maksymalnie 16 węzłów przy czterech równoległych żądaniach i zgłasza wszystkie węzły pominięte z powodu przekroczenia budżetu czasowego. Większe instalacje lub brakujące źródła wymagają osobnego sprawdzenia integralności. Od użytkownika z rolą przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza odnotowane wdrożenie. **Git: odnotowano publikację** oznacza, że manifest utrwalił pozytywny wynik publikacji źródeł. **Git: źródło nieopublikowane** wskazuje wynik negatywny, w tym źródło jawnie lokalne. **Git: niezweryfikowane** oznacza, że narzędzie budujące nie zdołało potwierdzić publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, status wysłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe budowania odpytują bieżące gałęzie i tagi zadeklarowanego repozytorium origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację śledzenia zdalnego wykonaną przez wcześniejsze narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, wykonaj ponowne budowanie. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani procedury wycofania (rollback).

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy wpis. Sprzeczne wpisy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; nie jest wymagana dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API stosów i audytu, nie wykonując żadnego udostępniania infrastruktury, uruchamiania, zatrzymywania ani wdrażania.

## Tożsamość zależności {#dependency-identity}

Podczas lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są w profilu deweloperskim rozwiązywane względem przestrzeni roboczej konsumenta, w tym dla zależności przechodnich. Dla opublikowanych pakietów użyj `omnitron sdk registry`, a dla archiwów zapisanych w repozytorium — `omnitron sdk vendored`.

Lokalny pakiet zbiorczy przenosi pakiety z przestrzeni roboczej oraz lokalne nadpisania archiwów `file:`. Odpytuje on pnpm o rzeczywiste nadpisania, sprawdza nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz sumę SHA-256 w pliku `BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum albo archiwum znajdujące się poza źródłową przestrzenią roboczą kończy budowanie błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum w trakcie pakowania przerywa budowanie błędem. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki blokady (lockfile) również uczestniczą w pamięci podręcznej budowania aplikacji, włącznie z podmianami tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co zależności przechodnie. Zachowywane są również nadpisania wersji z rejestru. Binaria specyficzne dla platformy są instalowane w środowisku docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń lokalne nadpisanie archiwum i przed wdrożeniem zweryfikuj czystą instalację.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z sumą SHA-512 zapisaną przez wydawcę. Przyjęte przesłanie, tag dystrybucji i gotowe do pobrania archiwum tarball mogą pojawić się w różnych momentach. Pobierz pakiet po nazwie i dokładnej wersji z nowej, pustej pamięci podręcznej, aby użyć tego samego indeksu co podczas instalacji. Jeśli odczyt zwróci błąd `ETARGET` po przyjęciu przesłania przez npm, zachowaj oryginalne potwierdzenie i ponawiaj próbę odczytu wraz z aktualizacją indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj sumę SHA-512 pobranych bajtów zarówno z wartością integralności z rejestru, jak i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna, zaktualizuj wspólnie manifesty oraz plik blokady. Każdy wyjątek dotyczący minimalnego wieku wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Wykonaj dwa budowania z osobnych, czystych kopii repozytorium przy użyciu tego samego pliku wykonywalnego Node, tej samej wersji pnpm oraz tego samego celu. Porównaj środowisko uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie przetestuj dopuszczenie powstałych archiwów względem docelowego środowiska uruchomieniowego. Aktywne rejestracje wydań nadal wskazują na swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu lub uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do udostępniania infrastruktury i dostarczania plików na jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host i nazwę aplikacji mają odrębne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może dostarczać raporty bez tożsamości przestrzeni roboczej; Console ukrywa je za jawną kontrolką. Użyj sekcji **Audyt**, aby przejrzeć odnotowane uruchomienia, oraz **Wydania**, aby sprawdzić dowody na to, który artefakt załadował dany proces.

## Walidacja powiązanych kopii źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą repozytorium Omnitron. Narzędzie budowania wydań odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacyjne mogą wykorzystać tę samą walidację poprzez dostępny wyłącznie w Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów źródłowych, cele nienależące do przestrzeni roboczej oraz układy wykraczające poza izolowany katalog budowania. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią źródeł. Nie zastępuj tej walidacji limitem dozwolonej liczby dowiązań: dodanie modułu frameworka nie wpływa na to, czy układ jest odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo pomyślne budowanie nie potwierdza jeszcze, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożenia. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Używaj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Odnotowane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj opcję `releaseStore` w konfiguracji demona, a jej poświadczenia przechowuj
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pull weryfikuje odebrane wydanie przed udostępnieniem go lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair` zapisuje obiekty na nowo,
gdy w magazynie wykryto uszkodzenie; jest to jawna operacja naprawcza.

### Prywatny magazyn S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden koszyk S3 może obsługiwać węzły budowania na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy węzły budowania mogą się z nim łączyć bezpośrednio. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej skonfiguruj węzeł budowania na hoście magazynu, wskazując jej lokalny punkt końcowy. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego koszyka. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania na czas każdego transferu. CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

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

Konto serwisowe SSH wymaga wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Sesje powłoki, przekierowanie agenta, PTY oraz przekierowanie zdalne pozostaw wyłączone. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz konto zapisujące do obiektów jego projektu, a kontom odczytującym przyznaj wyłącznie dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby sprawdzić skonfigurowane miejsce docelowe. Ta inspekcja odczytuje konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks w S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, chyba że trasa jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 we wspólnym koszyku.

Dla współdzielonego magazynu wystaw niezależne poświadczenia zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisującym warunkowe operacje PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście magazynu. Zweryfikuj dostęp za pomocą syntetycznego wydania przed przypisaniem profilu roboczego. Odbiorca z prawem odczytu musi otrzymać błąd przy próbie zapisu, węzeł budowania nie może zapisywać obiektów w prefiksie innego projektu, a anonimowe żądanie GET dla znanego indeksu musi zakończyć się niepowodzeniem. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać ustawień `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd uniksowych i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wystaw osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla tego konta. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucone miejsce docelowe. Przechowuj poświadczenia SSH oraz S3 w skarbcach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisaną stopką (unsigned trailer) w warunkach opisanych w biuletynie producenta. Wyizolowany koszyk i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie odzyskiwalnych artefaktów {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune informuje, co zostałoby usunięte. Zastosowane
czyszczenie chroni wydania wskazane przez najnowsze wpisy wdrożeń. Jeśli ta historia
jest niedostępna lub odnotowane wydanie nie ma tożsamości, zwykłe zastosowane
czyszczenie odmawia działania. Ta ochrona nie poświadcza bieżącej tożsamości procesu;
jawnie zachowuj artefakty do odzyskiwania i zbadaj wdrożenia wykonane poza standardowym
przepływem (out-of-band) przed ich usunięciem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
nadal musi być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia kont należą do repozytorium
aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z nazwy projektu podanej przy rejestracji, zamienionej na wielkie litery
ze znakami interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają
rzeczywistego prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje
zatem `SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają niestandardowego
prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera i CLI: nie dołączaj go do pakietów przeglądarkowych
i pozwól demonowi przechowywać poświadczenia transportowe w jego skarbcu. Standardowe
CLI oraz przepływy Pipeline w Console pozostają interfejsem do uruchamiania i śledzenia
wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Pipeline może zakończyć się pomyślnie już po przygotowaniu artefaktu budowania.
Aby sprawdzić, czy aktywował również właściwą aplikację, zweryfikuj osobno
zapisany cel oraz potwierdzenie wykonania. Funkcje pomocnicze z pakietu
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponownych prób ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy było to żądanie poddane przeglądowi? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i obiektu Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla dwóch pierwszych wyników odkrywania w
określonym zakresie. Funkcja odrzuca niepowiązane wiersze ze starszych
kontrolerów, które ignorują zakres. Zapisana trasa nie nadaje żadnych
uprawnień. Aby sprawdzić bieżący stan procesu, przejdź do sekcji
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlanie artefaktów kontrolera oraz zapisanej historii wdrożeń |
| `omnitron release status <project>` | Obserwowanie rozmieszczenia stosu, stanu procesu oraz osobnej historii wdrożeń |
| `omnitron release show <id>` | Przeglądanie commitów, bramek oraz artefaktów |
| `omnitron release attest <id>` | Zapisywanie wyników sond dla stosu |
| `omnitron release push <id>` | Wysyłanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobieranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub zastosowanie reguł zachowywania (retencji) |

Użyj flagi `--help` dla dowolnego polecenia, aby wyświetlić pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego na
podstawie wersji pakietu i skrótu artefaktu. Ponowna instalacja tej samej wersji
pakietu nie czyści aktualnie działającego katalogu. Nieudany transfer, błąd
walidacji archiwum lub niepowodzenie weryfikacji środowiska docelowego
pozostawiają istniejące pliki aplikacji bez zmian. Zweryfikowane wydania nigdy
nie instalują pakietów po dostarczeniu na węzeł. Jawna starsza ścieżka pakietów
deweloperskich ma osobne mechanizmy instalacji oraz sprawdzania wersji
środowiska uruchomieniowego; nie stanowi ona ścieżki awaryjnej dla odrzuconego
zweryfikowanego wydania.

Potwierdzenie instalacji utrwala niezmienione SDK oraz zawartość aplikacji,
tożsamości producenta i konsumenta, dokładny cel wykonania oraz fizyczne
powiązanie z właścicielem. Ponowne użycie potwierdzenia należącego do innego
właściciela zostaje odrzucone nawet wtedy, gdy bajty jego SDK są identyczne.
Etap przygotowania nie wykonuje kodu modułów aplikacji. Zainstalowany wpis
musi przejść weryfikację potwierdzenia przed introspekcją startową lub
uruchomieniem skryptu; brakujące albo zmodyfikowane potwierdzenie nie może
po cichu przekształcić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą się pomyślnie zainstalować i przeprowadzić migracje, zanim zostaną opublikowane nowe definicje uruchamiania. Jeśli przygotowanie któregokolwiek z nich zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już jednak zostać zatwierdzone — nie jest to transakcja obejmująca bazy danych wszystkich aplikacji. Stosuj zmiany schematu zgodne wstecz oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań jawnego kontraktu aktualizacji hosta przy jednoczesnym zachowaniu jego hooków oraz zapisuje prywatne pliki startowe za pomocą atomowej podmiany plików. Prywatna migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po awarii publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane — sprawdź stan aplikacji oraz wynik wdrożenia.

### Budowanie wyprzedzające działającą kopię roboczą {#published-source}

Załóżmy, że czysta zarejestrowana kopia robocza musi pozostać na rewizji A,
podczas gdy jej opublikowana gałąź jest już gotowa na rewizję B. Dla pojedynczej
operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji `builder`
w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny SHA rewizji A. Aktywna gałąź, jej lokalna referencja oraz HEAD muszą się zgadzać. |
| `commit` | Pełny SHA rewizji B — innego commita będącego potomkiem A. Lokalna referencja śledząca zdalną gałąź oraz gałąź ogłaszana przez zdalne repozytorium muszą obie wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Węzeł wydający (issuer) buduje czystą migawkę na podstawie zweryfikowanej
referencji śledzącej, pozostawiając zarejestrowaną kopię roboczą oraz jej
zależności bez zmian. Zmiana którejkolwiek rewizji lub zdalnego repozytorium
przed wysłaniem żądania blokuje aktualizację. Zachowaj tę samą politykę na
potrzeby przeglądu, przygotowania, aktywacji oraz uzgadniania stanu po utracie
odpowiedzi. Późniejsza zmiana gałęzi nie powie Ci, czy wysłana operacja została
wykonana — przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza użycie flagi `--watch`. Pomiń pole `publishedSource`, aby
śledzić lokalną gałąź. W przypadku przekazania backendu (handoff) osobno
zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Selektywne testy, budowanie na węźle wydającym i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie selektywnych testów:** przed rozpoczęciem budowania
  możesz sprawdzić, które bramki testowe zostaną uruchomione dla przypiętej
  rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego argumentu `--test-scope <digest>` wiąże budowanie
  z tym dokładnie wyborem; zwróć uwagę, że płytkie klony bez historii dla
  `--test-base` nie mogą udowodnić zbioru elementów objętych zmianami).
  Projekty obsługujące selektywne bramki udostępniają skrypt
  `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta mogą
  również wymuszać `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Budowanie na węźle wydającym i pakiety offline rejestru:** deleguj
  budowanie wydania do przyłączonego węzła wydającego (issuer) poleceniem
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (albo sprawdź plan budowania za pomocą
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku budowania dla Linux x64 na węźle wydającym bez bieżącego dostępu
  do rejestru przekaż zweryfikowane lustro offline przez
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:**
  `inspectReleaseArtifact` sprawdza zarówno `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych paczek webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja wbudowanego SDK (vendored) i przygotowanie wycofania:** wbuduj czystą
  rewizję Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zaadoptuj ją przez
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenta na nowe wydanie SDK z rejestru przygotuj
  migawkę umożliwiającą wycofanie poleceniem
  `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Niezmienne pule statycznych zasobów {#immutable-static-asset-pools}

Aby zapobiegać błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty
przeglądarki podczas wdrożeń frontendu, zachowuj wcześniejsze zasoby z hashem
w niezmiennej puli zasobów na hoście pod ścieżką
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest
SHA-256 całego katalogu. Publikacja odrzuca kolizje adresów URL z innymi
bajtami, utrwala oczekujący manifest na wypadek odzyskiwania po awarii oraz
zwraca rzeczywiste odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla
brakujących zasobów (nigdy zapasowej strony HTML aplikacji SPA). Skrypty
wdrożeniowe po stronie serwera mogą korzystać z funkcji
`RemoteDeployer.carryPreviousBuildForward` (ograniczonej do zakresu właściciela),
`immutableAssetsRoot(owner)` oraz `publishLocalAssets` z pakietu
`@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy podczas obsługi ruchu przez starą wersję serwisu {#prepare-gateway}

W przypadku bramy bezpośredniej (direct gateway) zażądaj etapowania podczas
**pierwszego** dostarczenia Files. Ze zbudowanej kopii roboczej kontrolera ze
sprawdzoną polityką aplikacji zatrzymaj się na etapie przygotowania, aby ocenić
wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Etap przygotowania weryfikuje drzewo kandydata, podczas gdy pierwotna witryna
nadal działa. Istniejące przygotowanie zachowuje swoje pierwotne dane
wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą
infrastrukturę oraz zweryfikowane drzewa źródłowe i docelowe. Powrót również
weryfikuje wybraną generację.

Jeśli wydanie modyfikuje jeden istniejący moduł OpenResty, oba węzły muszą
obsługiwać flagę `--stage-gateway-lua`. Przekaż ją razem z
`--stage-direct-gateway` podczas pierwszego przygotowania. W zamontowanym
drzewie może się zmienić wyłącznie jeden zwykły plik `lua/<name>.lua` z prawami
`0644`. Katalog musi pozostać zamontowany w trybie tylko do odczytu w tym
samym kontenerze bramy.

Podczas utrzymanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i zezwala na jedno przeładowanie po pomyślnej walidacji. Musi
zaobserwować stabilne procesy robocze zastępujące poprzednie pod tym samym
procesem głównym (master). Jeśli zabraknie odpowiedzi albo pojawi się
rozbieżność w stanie procesów roboczych, zachowaj obie zbudowane wersje, zapis
zatrzymania oraz dziennik odbiorcy. Przed podjęciem kolejnego działania
uzgodnij stan operacji. Nie powtarzaj przeładowania.

Jeśli przesyłanie do bramy bezpośredniej zostanie odrzucone przed publikacją,
odbierające CLI kończy działanie z kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje
dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających
aplikacji. Zarówno kontroler, jak i odbierające CLI mogą zweryfikować
pojedynczą ponowną próbę obejmującą wyłącznie pliki statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponowienia pomiń flagi `--stage-direct-gateway` oraz
`--stage-gateway-lua`; Xec odzyskuje pierwotne parametry etapowania z dziennika
przygotowania. Przegląd weryfikuje oryginalne żądanie, oba zainstalowane drzewa
aplikacji u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1
sprawdza pojedynczy nienaruszony odrzucony pakiet pod kątem rozmiaru archiwum
i skrótu SHA-256; protokół 2 weryfikuje typowaną pieczęć odrzucenia). Ponowna
próba etapuje wyłącznie drzewo statyczne — bez ponownej instalacji aplikacji,
przełączania selektora ani przeładowywania bramy.

W przypadku lokalnego stosu z drzewa roboczego z zachowanymi kontenerami
zobacz [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby
sprawdzić i poświadczyć jedną lokalną zmianę w `lua/*.lua` względem commitów
Git oraz bieżących zamontowanych plików.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła albo flagę `--local` i przekaż
`--request` z właścicielem oraz przypiętymi wykazami źródeł. Potwierdzenie
raportuje liczbę plików dodanych i ponownie użytych. Pozwala to utrzymać
dostępność starszych paczek (chunków) z hashem dla przeglądarek podczas
przełączenia.

Protokół wdrożeniowy wykorzystuje ukryte polecenia po stronie odbiorcy,
uruchamiane na przyłączonym koncie usługowym z prywatnymi deskryptorami archiwów
o uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz
kontrolą tożsamości deskryptora przed publikacją:
`omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa aplikacji
oraz dowody własności, `omnitron fleet probe-static` sprawdza konto usługowe
i prywatny katalog blokad, `omnitron fleet receive-static` strumieniuje i
waliduje archiwum przez stdin, `omnitron fleet review-static` przegląda dowody
odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza
lub przełącza bezpośredni selektor, a `omnitron fleet gateway-operation`
obsługuje zatwierdzoną publikację. Uruchamiaj zweryfikowany przepływ pracy
wdrożenia zamiast ręcznie wywoływać te polecenia robocze. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.41/apps/omnitron/HOST-UPGRADES.md).

Informacje o addytywnych migracjach PostgreSQL wymagających przygotowania
zgodnego wydania powrotnego na tym samym SDK (`xec recovery-handlers`),
weryfikacji historycznych programów migracji z rejestru
(`reviewRegistryCliRelease`) oraz koordynacji przyłączonego właściciela danych
PostgreSQL (`xec migrate-release`) znajdziesz w sekcji
[Zweryfikowane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja następnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje bieżący wykaz obsługiwanych aplikacji z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje albo nieaktualne ścieżki wydań przerywają kontrolę wstępną przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego (fork) demona jest przechwytywany i ponownie używany przy kontrolowanym restarcie, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie jednostki ze środowiskiem uruchomieniowym. Po przywróceniu działania muszą przejść testy kondycji specyficzne dla poszczególnych aplikacji.

Nowe węzły bez zainstalowanego środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Przed aktualizacją hosta, na którym działa także inne oprogramowanie, sprawdź zgodność aplikacji z wersją silnika i użyj jawnie ograniczonej konfiguracji środowiska uruchomieniowego lub nadzorcy procesów (supervisor).
