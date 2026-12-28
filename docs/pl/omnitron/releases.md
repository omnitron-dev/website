---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj na podstawie przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "27bfe82204c9fa07"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit platformy Omnitron** użyte do
zbudowania jego aplikacji. Proces budowania uruchamia się w czystych klonach
i przechowuje swoje bramki jakościowe, artefakty oraz manifest.

## Lokalne rozwijanie SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel mechanizmowi budującemu osobnego czytelnika. Przed utworzeniem wydania zweryfikuj dostępność przypiętych wersji.

Zatwierdź dokładne wersje platformy w katalogu pnpm oraz wynikowy plik lockfile
rejestru. Mając lokalny checkout frameworka, polecenie `omnitron sdk init`
przygotowuje niewielki hook pnpm dla repozytorium konsumenta. Zatwierdź ten hook
oraz zaktualizowany plik lockfile. Zatrzymaj aplikacje działające z drzewa
roboczego przed przełączeniem zainstalowanych zależności. Z poziomu przestrzeni
roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach przestrzeni roboczej. Prywatny profil w `.omnitron/dev-sdk`
dostarcza lokalne nadpisania oraz blokadę pnpm dla zwykłych instalacji, poleceń
testowych i środowisk IDE. Pozostaw polecenie uruchomione podczas edycji
platformy. Obserwuje ono zmiany w kodzie źródłowym, czeka na pomyślne
zbudowanie, a następnie odświeża powiązane aktywne aplikacje, których polityka
obserwacji jest włączona w nazwanym stosie lokalnym. Frontend Vite może serwować
zbudowane moduły wybranych pakietów przez swoją standardową ścieżkę HMR. Pomiń
`--stack`, aby samodzielnie zarządzać przeładowaniem aplikacji. Użyj
`--no-watch`, aby zainstalować profil osobno. Wznów pracę poleceniem
`omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany, jednak
watcher jest procesem pierwszoplanowym: kończy działanie wraz z zamknięciem tego
polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładnie poprzednie bajty SDK bez ponownego budowania ani ponownego
rozwiązywania zależności. Umieść pamięć podręczną na wolumenie deweloperskim
z wystarczającą ilością miejsca na raportowaną liczbę zachowywanych bajtów.
Jawne jednorazowe przebudowanie lub przejrzany start również zachowują kopię
odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięć podręczną Turbo
nadal może nadpisać pliki w katalogu wyjściowym.

Począwszy od wersji Omnitron 0.4.13, każdy wiersz postępu SDK wskazuje następną
fazę i podaje czas trwania ukończonej fazy wraz z całkowitym czasem wykonania.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Raportowany rozmiar w MiB obejmuje zależności oraz wygenerowane wyniki.

Odczyty plików, sprawdzanie danych wejściowych i niezależne kopie działają z
ograniczoną współbieżnością. Dowód zapisuje zawartość, uprawnienia oraz dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie się nie powiedzie,
wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego
katalogu przejściowego. Odzyskiwanie odrzuca zewnętrzne modyfikacje lub przerwany
zapis, którego własności nie da się ustalić. Zatrzymaj procesy korzystające ze
źródeł przed odzyskiwaniem; przekroczenie limitu czasu nie stanowi dowodu na to,
że poprzedni proces zapisujący zakończył działanie.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd startu dla tego zatrzymanego stanu, a następnie przekaż jego skrót do
watchera SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher buduje SDK i żąda jednego uruchomienia dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje
zarządzające własnym HMR (`watch: false`) są raportowane osobno. Dodaj
`--no-watch`, aby wykonać pojedynczy przejrzany start.

`omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--stack dev`, aby porównać istniejące
potwierdzenia z bieżącymi generacjami właściciela.
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Archiwa SDK zatwierdzone w repozytorium | `omnitron sdk vendored` | Obiekty Git blob archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów oraz zależności przechodnie frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego źródła danych wejściowych przy budowaniu wydań. W przypadku wydania typu vendored przekaż pełny identyfikator rewizji frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe do odtworzenia. Mechanizm budujący sprawdza archiwa przed instalacją projektu. Użyj `omnitron sdk recover`, jeśli przełączanie dystrybucji zostało przerwane.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Ukierunkowana kompilacja rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystym checkoucie,
a następnie stosuje deklaracje z pliku ekosystemu z pierwszeństwem przy
kolizjach nazw. Wybór artefaktów, programy migracji baz danych oraz statyki
bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik stosu zatrzymuje
budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Mechanizm budujący
klonuje całe repozytorium dla wybranego commita i odczytuje tę konfigurację
z jej zarejestrowanej ścieżki. Zaczynając od niej, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml` w górę drzewa aż do katalogu głównego
repozytorium. Katalog tego pliku lockfile odpowiada za instalację zależności,
budowanie przestrzeni roboczych oraz bramki. Zagnieżdżona konfiguracja może
współdzielić plik lockfile monorepo. Manifest zapisuje jego ścieżkę względną
w `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
bootstrapującej. Podczas pakowania mechanizm budujący rozwiązuje jej publiczny
punkt wejścia wewnątrz zainstalowanego grafu aplikacji. Zależność Titan
dostarczana wyłącznie przez nadrzędną przestrzeń roboczą nie przechodzi tego
sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu oraz frameworka z użyciem zatwierdzonych
plików lockfile i przypiętego w nich menedżera pakietów. Znacznik czasu
kompilacji w czystym pakiecie frameworka odpowiada czasowi commita; rekord
wydania zapisuje moment faktycznego uruchomienia budowania. Eksport źródeł bez
metadanych Git może przekazać `SOURCE_DATE_EPOCH` w pełnych sekundach Uniksa
jako znacznik kompilacji. CI porównuje sumy SHA-256 dwóch niezależnie
skompilowanych i spakowanych archiwów oraz weryfikuje, że zmiana zawartości
pliku lub uprawnienia wykonywalności zmienia skrót.

Identyczne skróty archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla systemu macOS uruchomią się w systemie Linux. Podczas sprawdzania
stosu korzystaj z potwierdzenia uruchomienia oraz środowiska uruchomieniowego
miejsca docelowego.

### Wybór przestrzeni dyskowej na potrzeby budowania {#choose-build-storage}

Natywny mechanizm budujący, katalog wydań, inspekcja artefaktów i czyszczenie
korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania
znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną w środowisku zarówno kontrolera, jak i CLI, aby umieścić
checkouty źródeł, zainstalowane zależności budowania, logi oraz artefakty na
dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi mieć ścieżkę bezwzględną i już istnieć. Niedostępny dysk
powoduje niepowodzenie operacji; Omnitron nie tworzy zastępczej ścieżki
montowania ani nie przełącza się awaryjnie na dysk systemowy. Tymczasowe wyniki
budowania korzystają z unikalnego prywatnego katalogu w systemowym katalogu
tymczasowym (`TMPDIR` w systemach macOS/Linux, `TEMP`/`TMP` w systemie Windows).
Każdy proces potomny otrzymuje ten prywatny katalog; normalne zakończenie,
błąd oraz anulowanie powodują jego usunięcie. Nagłe przerwanie procesu
budowania może pozostawić dane robocze. Utrzymuj krótką ścieżkę katalogu
tymczasowego, gdy testy tworzą gniazda Unix. Flaga `--keep-source` zachowuje
checkouty źródeł, ale nie pliki tymczasowe.

Wybór pamięci należy do hosta. Nadpisania zmiennych środowiskowych na poziomie
pojedynczego budowania nie mogą zmienić tych ścieżek. Zmiana katalogu nie
migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz
skoordynuj każde przeniesienie z aktywnymi kompilacjami i wdrożeniami.
Działający kontroler musi otrzymać to samo ustawienie poprzez swoją standardową,
przejrzaną aktywację.

### Kwalifikowanie osobnej kopii roboczej {#qualify-a-separate-working-copy}

Instaluj zależności w każdym checkoucie przy użyciu docelowej wersji Node oraz
wersji pnpm przypiętej przez projekt. Zachowaj `verifyDepsBeforeRun: error`.
Dowiązanie symboliczne do całego katalogu `node_modules` innego checkoutu
współużywa również stanu przestrzeni roboczej i dowiązań tamtego checkoutu;
same zgodne pliki lockfile nie czynią z tego instalacji bieżącego checkoutu.
Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. Na świeżym checkoucie uruchom zadeklarowane sprawdzenia
projektu w zwykły sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj `--offline` podczas instalacji, gdy magazyn zawiera już każdy wymagany
pakiet. Brakujący pakiet oznacza niespełnione wymaganie wstępne. Zachowaj plik
lockfile, weryfikację integralności archiwów oraz dozwolone skrypty budowania
w stanie nienaruszonym. Bezpośrednie uruchomienie bazowego pliku binarnego
testów może pomóc w diagnozie błędu, ale nie dowodzi, że standardowy punkt
wejścia menedżera pakietów zakończył się powodzeniem. Zależności natywne muszą
odpowiadać wybranej wersji Node, systemowi operacyjnemu oraz architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia.
W przypadku wydania zatwierdź zamierzony kod źródłowy i użyj istniejącego
mechanizmu budującego. Tworzy on świeże klony, instaluje zależności z
zamrożonego pliku lockfile oraz zapisuje zadeklarowane bramki i artefakty.
W przypadku archiwów frameworka typu vendored przekaż ich pełną rewizję źródłową
oraz lokalne repozytorium zawierające tę rewizję; mechanizm budujący odtwarza
i weryfikuje ich bajty. Odtwarzanie wykonuje zadeklarowane dla frameworka
`pnpm run build`, łącznie z wszelkimi pomocniczymi krokami generowania i
deklaracji, przy wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje
go częściowa lista zadań. Wynik musi być zgodny ze skrótem SHA-512 każdego
zatwierdzonego archiwum przed uruchomieniem instalacji aplikacji lub bramek.
Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga wypychania zmian.

Bieżące kompilacje pakietów SDK rozwiązują kompilator z pliku lockfile
przestrzeni roboczej. W przypadku historycznego SDK zachowaj narzędzia
budowania wymagane przez tę rewizję w zmiennej `PATH` izolowanego mechanizmu
budującego. Jeśli jego skrypty budowania wywołują `npx`, dołącz CLI npm
dostarczane z przypiętą dystrybucją Node.js. Uruchom zadeklarowane dla pakietu
budowanie w tym samym obrazie, z tą samą zmienną `PATH` i polityką sieciową,
przed zakwalifikowaniem pełnego wydania. Potwierdzenie dla pełnego budowania
identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje kwalifikacyjne oraz dane
wyjściowe z dala od rejestru aktywnego kontrolera. Utwórz świeży katalog dla
próby, pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu
poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający `omnitron.config.ts`, który może być
zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w
pliku `package.json` przestrzeni roboczej lub w istniejącym `scripts/gates.mjs`,
nigdy w obu naraz. Bez żadnego z nich manifest zapisuje `not-run`; artefakt nie
stanowi dowodu przejścia testów. `OMNITRON_HOME` izoluje stan kontrolera, a nie
testowe bazy danych, porty aplikacji czy usługi zewnętrzne. Skonfiguruj je
osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Zweryfikowane wydanie zachowuje graf zależności produkcyjnych zainstalowany na podstawie zamrożonego pliku lockfile. Ponowne użycie kompilacji wylicza skrót z obowiązujących reguł nadpisań pnpm, ich kolejności oraz zawartości lokalnych archiwów nadpisań. Pliki kwalifikowane wersją, aliasy, selektory zależne od pakietu nadrzędnego oraz usunięcia zależności współtworzą więc tę samą tożsamość kompilacji bez konwersji do reguł innego menedżera pakietów. Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza w innej ścieżce tymczasowej tego nie powoduje. Lokalne archiwa nadpisań muszą pozostawać wewnątrz wybranej przestrzeni roboczej i zachowywać swoje zweryfikowane bajty.

Pakiet źródłowy możliwy do zainstalowania przez npm jest innym rodzajem artefaktu wyjściowego. Obsługiwane w nim formy nadpisań są węższe. W szczególności zapis `parent>child` w pnpm dotyczy bezpośredniego pakietu podrzędnego, podczas gdy zagnieżdżone nadpisanie w npm wpływa również na głębszych potomków. Omnitron odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej zakres działania. Lokalne archiwa kwalifikowane wersją również wymagają ścieżki zweryfikowanego wydania:

```bash
omnitron release build <project>
```

Spakuje to zweryfikowany zainstalowany graf dla wybranego celu. Nie osłabia to kontroli źródeł, pliku lockfile, archiwum ani weryfikacji dopuszczenia w środowisku uruchomieniowym. Zobacz natywną [semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides) oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się jawnym pochodzeniem kompilacji w CLI, Console oraz eksportowanych manifestach. Do uwierzytelniania używaj pomocnika poświadczeń Git lub agenta SSH. Kompilacje wydań odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania lub fragmenty jeszcze przed sklonowaniem albo zapisaniem tych adresów. Zwykłe nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako **nieprawidłowy manifest** wraz z bezpiecznym powodem odmowy; nie jest prezentowany jako niedokończona kompilacja. Katalog wstrzymuje udostępnianie jego surowych metadanych, w tym osadzonych manifestów producenta. Weryfikacja dopuszczenia sprawdza te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany oryginalny manifest lub utwórz nowe wydanie ze zdalnym adresem pozbawionym poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektu może zlecić kompilację na kontrolerze z poziomu CLI lub w sekcji **Wydania → Budowanie** w Console. Oba sposoby wysyłają zlecenie do tej samej usługi Netron. Zwrócony identyfikator zadania identyfikuje tę pracę między klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty budowania oraz obsługę publikacji. Okno dialogowe budowania w Console odczytuje te same możliwości i respektuje starsze kontrolery z jednym wyłącznym środowiskiem budującym. Różne projekty mogą budować się równocześnie. Zduplikowane zgłoszenie zostaje odrzucone ze wskazaniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Domyślnie kontroler uruchamia do dwóch kompilacji naraz lub jedną na środowisku budującym z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji, aby dopasować tę wartość do zasobów CPU, pamięci, dysku oraz przepustowości usług testowych. Kolejne projekty czekają w kolejności zgłoszenia. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródłowy, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce oraz uruchomione pojawiają się w widoku **Wydania** projektu. Globalna przestrzeń robocza pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Przeglądający mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają dostępu administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest odtwarza wynik. Niekompletne zadanie jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby ponowić próbę, wyślij nowe zgłoszenie.

#### Wdrożenie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie odpowiadającej docelowemu środowisku wykonania, w tym plikowi wykonywalnemu Node, ABI oraz bibliotece libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane środowiska budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między środowiskiem budującym a kontrolerem. Indeks jest publikowany po przesłaniu wszystkich bajtów. Obecne procesy zapisujące adresują każdy ładunek według SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Równolegli wydawcy z różnymi kompilacjami pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji są scalane z bieżącym indeksem. Procesy odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące lub pobierające ze współdzielonego magazynu przed włączeniem zapisu w formacie 2. Obecne procesy odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub zlecenie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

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

Sekcja **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we wspólnym magazynie**, gdy kontroler ogłasza skonfigurowany cel publikacji. Oba klienty zlecają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowane środowisko budujące nadal może uruchomić kompilację pierwszoplanową i opublikować swój zweryfikowany katalog poleceniem `release push` ze skonfigurowanej maszyny.

Sekcja **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa wyłącznie w trybie odczytu. Opcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i powtarza weryfikację dopuszczenia celu. Etap przygotowania rozmieszcza także zainstalowane archiwa dla lokalnego stosu. Operatorzy na różnych stosach żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do analizy. Jawne polecenie `stack start --release` może samo pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznowienie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe może otworzyć stos, gdy wykonanie jeszcze trwa. Zakończony transfer ani niedostępny strumień postępu nie przesądzają o zakończeniu uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie używa poprzedniego zweryfikowanego wydania poprzez te same operacje dopuszczenia i uruchomienia. Sprawdź zgodność bazy danych i zachowaj punkt przywracania właściwy dla stosu, gdy migracja zmienia utrwalone dane.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty wdrażają się niezależnie. Wdrożenia niezmienne czekają do pięciu minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza rywalizację o zasób. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go blokuje. Pozostałe pozyskane węzły są zwalniane na czas oczekiwania. Pierwszą mutację po rywalizacji poprzedza nowa weryfikacja dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Wszystkie docelowe węzły muszą być osiągalne, aby pozyskać ich dzierżawy na potrzeby niezmiennego wdrożenia.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspekcja pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój nadrzędny pakiet Git w polu `artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły wejściowe, w tym rejestry, których nazwy plików nie zawierają `migrations`.

Każdy zadeklarowany wpis zawiera ścieżkę źródłową, obiekt blob Git i skrót SHA-256, a także skompilowaną ścieżkę i skrót SHA-256 z faktycznie spakowanego domknięcia. Środowisko budujące stosuje tę samą własność baz danych oraz nadpisania stosu co wdrożenie. Z flagą `--for <stack>` zapisuje deklaracje tego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty źródłowe bez wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr może ulec zmianie po dodaniu migracji; jego odcisk palca jest oddzielony od niezmiennej mapy plików migracji. Współdzielony runner Kysera pozostaje odpowiedzialny za porównywanie treści zastosowanych migracji z historią bazy danych. Zaimportowane aplikacje zachowują wpisy producenta. Brak wpisów w starszym artefakcie oznacza stan **nieznany**, a pusta mapa plików migracji nie dowodzi braku programów migracyjnych.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy narzędzia muszą sprawdzać skompilowane moduły, binaria natywne lub zasoby statyczne w trybie offline:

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

Pobierz `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie od sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego oryginalnego producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie oraz pełną weryfikację domknięcia. Akceptuje cel inny niż maszyna wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani nie zapisuje instalacji. Żądane pliki muszą być fizycznymi zwykłymi elementami archiwum. Wyliczanie skrótu odbywa się strumieniowo; `includeContents` umożliwia dołączenie zawartości do maksymalnie 4 MiB na plik i 16 MiB na żądanie. Poza punktem uruchomienia można zażądać maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno w przypadku powodzenia, jak i błędu. Dotychczasowe limity zasobów weryfikatora pełnego drzewa nadal obowiązują.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do wdrożenia, zaliczonych bramek wydania, zachowania aplikacji czy bezpieczeństwa migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchomienia, domknięcia lub celu jest odrzucane. Współdzielony mechanizm ładujący weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony artefakt równorzędny również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peers). Zbuduj je
z wykorzystaniem docelowego systemu operacyjnego, architektury, pliku binarnego Node oraz
biblioteki libc. Polecenie `omnitron release show <release>` oraz sekcja
**Releases → Built with** wyświetlają cel wykonania. Starsze manifesty wyświetlają komunikat
*Target not recorded*. Wyjście JSON zawiera również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego kompletnego pakietu SDK oraz adaptera rozruchowego.
Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf zależności: zawartość
bajtowa pakietów, zależności równorzędne, zależności opcjonalne oraz tożsamości modułów
pozostają dokładnie takie, jakie zostały dopuszczone podczas budowania. Niezależnie
aktualizowany właściciel zapewnia nadzór nad procesem oraz dokładny plik wykonywalny Node;
nie zastępuje on pakietów Titan ani Omnitron należących do aplikacji. Commit SDK aplikacji
oraz commit właściciela to odrębne tożsamości i mogą się różnić.

Obie ścieżki wykorzystują to samo ograniczone rozpakowywanie archiwum oraz weryfikację
domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum, skompilowany punkt
wejścia uruchomienia, prywatny graf pakietów, kompletność ładunku, cel wykonania oraz
dozwolone opcje Node. Weryfikowane dostarczanie działa w trybie offline, bez instalowania
zależności ani ponownego wiązania grafu. Niezgodność powoduje odrzucenie operacji wraz
z podaniem przyczyny; przebuduj wydanie pod wymagany cel lub napraw zadeklarowane dane
wejściowe zamiast modyfikować zainstalowane archiwum.

Zdalne dopuszczenie i weryfikowane dostarczanie korzystają z tej samej uwierzytelnionej,
natywnej sondy właściciela. Weryfikuje ona zarejestrowanego nadzorcę, aktywny proces,
zapieczętowane środowisko uruchomieniowe oraz prywatny protokół wykonania rezydentnego
Netron w wersji 1. Sonda mierzy cel wykonania za pomocą rzeczywistego pliku wykonywalnego
Node właściciela, niezależnie od kontrolera oraz powłoki logowania SSH. Proces dopuszczenia
porównuje platformę, architekturę, wersję Node, natywne ABI, sumę SHA-256 pliku wykonywalnego
oraz bibliotekę libc z parametrami producenta każdego artefaktu. Zgodny commit frameworka nie
może zastąpić tego dowodu; różne commity frameworka są dopuszczalne.

Odbierający backend dostarcza ekstraktor ze swojego poświadczonego środowiska uruchomieniowego,
natomiast właściciel zapewnia powiązanie wykonania. Identyfikator właściciela, PID oraz epoka
kontrolera są sprawdzane przed dostarczeniem, rejestracją i uruchomieniem. Nieznany protokół,
sprzężony demon lub zmienione uprawnienie (grant) powodują odrzucenie operacji. Sprawdzenia te
zachowują dotychczasowe wymagania dotyczące ról oraz izolacji odbiorców (recipient-fencing); nie
stanowią one transakcji rozproszonej między węzłami. Starszy właściciel może uruchamiać własne,
kompatybilne SDK aplikacji bez deklarowania obsługi nowszych funkcji potwierdzenia uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne z wartością
zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery oraz mechanizmy preload nie mogą zostać
poświadczone. Po uruchomieniu właściciel weryfikuje punkt wejścia aplikacji, środowisko
uruchomieniowe oraz zainstalowane drzewo plików. Potwierdzenie uruchomienia (launch receipt)
pozwala CLI oraz Console odróżnić historię dostarczania od wydania, które proces faktycznie wykonuje.

### Interpretacja zdalnego uruchomienia po utraconej odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa osobne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji online oraz ich stan zdrowia.

Kontroler może odczytać zawężoną diagnostykę odbiorcy po utracie odpowiedzi SSH. Rozróżnia ona wynik oczekujący, przekroczenie czasu (timeout), utratę połączenia z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę aplikacji w stanie online. Surowe wyjście CLI pozostaje na węźle odbierającym.

Prowizjonowanie może oczekiwać do dwóch minut, gdy jedynymi niedokończonymi sprawdzeniami są pierwsze sondy stanu zdrowia Dockera. Przed instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz pełny wynik prowizjonowania.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może utrzymywać kod aplikacji oddzielnie od roboczej kopii deweloperskiej.
Wybrane dla niego wydanie wskazuje archiwum oraz manifest używane podczas kolejnych uruchomień.
Konfiguracja zarejestrowanego projektu nadal dostarcza katalogi robocze, środowisko, lokalizacje
danych oraz infrastrukturę. Stos, dla którego nigdy nie wybrano wydania, nadal uruchamia się
ze swojego drzewa roboczego.

Proces dopuszczenia porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą odwoływać się do sąsiednich konfiguracji lub plików współdzielonych
w dowolnym miejscu tego samego repozytorium; te pliki oraz dostarczane katalogi
konfiguracyjne biorą udział w weryfikacji. Użyte dowiązanie symboliczne oraz jego docelowy
obiekt po rozwiązaniu ścieżki uczestniczą w sprawdzeniu równocześnie: zmiana samego
dowiązania nie może po cichu wybrać innej konfiguracji o identycznej bieżącej zawartości
bajtowej. Każde użyte dowiązanie musi być śledzone, wliczając dowiązania w ścieżkach katalogów;
jego rozwiązany cel musi pozostawać wewnątrz tego samego repozytorium i nie może być
ignorowanym źródłowym plikiem wejściowym. Te same zasady obejmują dowiązania używane przez
dostarczane pliki konfiguracyjne. Nieśledzone dowiązania symboliczne, dowiązania wykraczające
poza obręb repozytorium, ignorowane cele, kod importowany z zewnątrz repozytorium oraz
źródła wewnątrz submodułu Git bez własnego zweryfikowanego powiązania powodują
odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zawęża on po cichu
zestawu sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak lokalne
dla maszyny sekrety jawnie odczytywane przez konfigurację, pozostają danymi wejściowymi
czasu wykonania, których bajty nie są weryfikowane względem commita wydania. Wyjątek ten
nie sprawia, że ignorowany importowany kod ani ignorowany cel użytego dowiązania symbolicznego
stają się dopuszczalne. Potwierdzenie źródła (source receipt) nie poświadcza każdego
zewnętrznego pliku ani usługi, które zaufany kod konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz pełnego produkcyjnego grafu zależności.
   Aplikacje rozruchowe muszą rozwiązywać własny, kompatybilny adapter Titan
   i Omnitron. Domyślnie spakowanym punktem rozruchowym jest `dist/bootstrap.js`.
   Ustaw `releaseEntry` aplikacji, aby wybrać inny skompilowany plik JavaScript
   wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je przejściowo w prywatnym katalogu.
   Może ono działać, gdy stos obsługuje ruch. Pomyślne przygotowanie może zwrócić
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe, ale
   aktywne aplikacje nadal korzystają z poprzedniego kodu.
   W przypadku niezależnie zarządzanego lokalnego stosu wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   z tego konkretnego kandydata, zanim będzie mógł ocenić zachowanie zasobów.
   Administrator uruchamia polecenie
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Sprawdź ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal raportuje ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe dla aplikacji. Aby pozostawić bazy danych oraz inne
   kontenery stosu uruchomione, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   wykonaj ten sam tryb z flagą `--review <digest>`. Zatrzymuje to aplikacje,
   wyłącza automatyczne wznawianie oraz zachowuje własność infrastruktury i wybrane
   wydanie. Przed przejściem dalej potwierdź każde potwierdzenie zatrzymania. Pomiń
   `--keep-infrastructure` tylko wtedy, gdy przejrzany plan obejmuje usunięcie
   kontenerów. Zachowaj poprzednie wydanie lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu specyficzne dla źródła. Zwykłe kolejne
   uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam manifest.
   Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler przechowuje wybrane ID oraz sumę SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje izolację (fencing) aplikacji podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu
przed wydaniem jawnego polecenia start w celu dokończenia operacji. Zmieniona lub
brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wydaniem
kolejnego certyfikatu sprawia, że rezydentny właściciel nadal obsługuje swoje
aplikacje, a nadzorca oczekuje na uzgodnienie stanu (reconciliation). Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wykonać wycofanie (rollback), potwierdź, że dotknięte aplikacje zostały zatrzymane,
i uruchom to samo polecenie start z identyfikatorem poprzedniego wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj
`omnitron stack start <project> <stack> --working-tree`. Ten wybór wpływa na późniejsze
restarty. Migracje baz danych, zapisy zewnętrzne oraz zdarzenia, które nadeszły podczas
przestoju, wymagają własnego planu kompatybilności i odzyskiwania. Wycofanie kodu nie
przywraca tych danych.

Lokalne przypięcie wymaga połączonego niezależnego właściciela wykonania w systemie
macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego w czasie budowania.
Alokacja należąca do innego kontrolera pobiera swoje wydanie od tego kontrolera.
Lokalna brama serwująca zmienny katalog statyczny z drzewa roboczego nie może korzystać
z takiego wyboru wydania. Aplikacja polegająca na skrypcie lub dowiązaniu symbolicznym
poza archiwum musi spakować tę zależność, zanim będzie mogła zostać przypięta.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Stosuj to samo przygotowanie wydania, zweryfikowane zatrzymanie i jawne uruchomienie, gdy do lokalnego stosu dodawane są lub są z niego usuwane aplikacje. Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela w oparciu o swoją zapisaną konfigurację. Właściciel musi deklarować obsługę `stoppedStackReconciliation@1`. Polecenie `stack prepare-release` w CLI oraz ekran akceptacji wydania w Console wskazują, które z zachowanych wpisów zostaną wycofane. Starsza wersja właściciela zgłasza konieczność jego aktualizacji jeszcze przed zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych. Przygotuj nową konfigurację i nowe wydanie, w tym kompletne archiwa producenta dla wszystkich importowanych aplikacji. Sam skrót skryptu współdzielonego workera nie przypina importowanego przez niego SDK.
2. Zweryfikuj i przeprowadź zatrzymanie **całego starego stosu**. Jego zachowany inwentarz obejmuje również aplikacje usunięte już z konfiguracji docelowej. Użyj flagi `--keep-infrastructure`, jeśli bazy danych i pozostałe kontenery muszą pozostać uruchomione.
3. Uruchom jawnie nowe wydanie. Właściciel weryfikuje dokładne zatrzymane generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane definicje oraz wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza normalne uruchomienie w kolejności wynikającej z zależności. Logi, artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz stan zdrowia każdej aplikacji. Po przerwaniu pracy kontrolera sprawdź rzeczywisty stan właściciela i jawnie ponów wybrane uruchomienie. Odzyskiwanie na zimno odczytuje ten sam wybór zapisany w SQLite. Rozruch systemu i automatyczne wznawianie nigdy samoczynnie nie usuwają zachowanych aplikacji.

Aby wykonać wycofanie zmian (rollback), zatrzymaj bieżący stos, przywróć poprzednią konfigurację i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są odtwarzane z oryginalnych, zapieczętowanych artefaktów. Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja lub nieudany trwały zapis blokują przejście; taka sytuacja nie jest traktowana jako pomyślne usunięcie.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług współdzielonych zachowuje swój zapieczętowany graf producenta. Podział istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego, publicznego zatrzymywania pojedynczych aplikacji ani wyboru źródła na poziomie aplikacji i nie czyni przełączenia całego stosu bezpiecznym bez przeglądu usług współdzielonych, na które wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może działać w oparciu o przypisane drzewo robocze albo wybrane wydanie. Lokalny host, kopia robocza projektu użyta jako `cwd` oraz ustawienie `watch: true` nie oznaczają, że uruchomiony kod pochodzi z tej kopii roboczej. Sprawdzaj zaobserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji. Spakietowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR; edycja plików w kopii roboczej nie zaktualizuje takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie `stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie `project reread` zachowuje wybrane wydanie. Obecnie nie istnieje trwały przełącznik na poziomie pojedynczej aplikacji między kodem z drzewa roboczego a kodem wydania. Nie podmieniaj zainstalowanego ładunku ani nie redefiniuj prywatnie wpisu właściciela, aby zasymulować taki przełącznik: omija to mechanizm wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego utrwalonego wyboru źródła podczas uruchamiania, ponownego odczytu (`reread`) i diagnostyki, a także przejścia po stronie właściciela ograniczonego do wybranych aplikacji. Musi ono zachowywać tożsamości pozostałych procesów, przetrwać przerwanie pracy kontrolera oraz zachowywać poprzednie źródło na potrzeby wycofania zmian. Dopóki taki kontrakt nie zostanie zaimplementowany i zakwalifikowany, stosu zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać w tryb deweloperski w celu naprawy frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera. Uzyskaj jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą polecenia `omnitron --json release show <release-id>`; w Console ten sam skrót widoczny jest w sekcji **Releases → Built with → Manifest SHA-256**. Zapisz obie wartości w konfiguracji konsumenta:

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

Zbuduj konsumenta za pomocą zwykłego polecenia `omnitron release build`. Sprawdza ono bramki jakościowe producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło pakietu oraz cel wykonania. Starego archiwum bez tych zapisów nie można zaimportować. Alias po stronie konsumenta zmienia nazwę aplikacji w jego stosie; nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przenosi dokładne bajty manifestu producenta oraz jego archiwum, dzięki czemu pozostaje samowystarczalny nawet po późniejszym usunięciu samodzielnego wydania producenta z magazynu. Zagnieżdżone importy zachowują każde odwołanie do producenta oraz jego niezależne wyniki bramek.

W sekcji **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć repozytorium i commit producenta, commit SDK, cel oraz łańcuch manifestów. Wyjście tekstowe i JSON w CLI pokazują to samo pochodzenie dla każdej aplikacji. Pola źródłowe najwyższego poziomu po stronie konsumenta nadal opisują jego własną kompilację. Są to utrwalone dane wejściowe kompilacji; bieżące obserwacje uruchomień pozostają w sekcji **Deployment state**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej** instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać lokalnemu właścicielowi wykonania, a jego własny adapter i zależności muszą pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym aplikacji jest zainstalowany pakiet. Jawnie określony `cwd` może wskazywać na zewnętrzne zmienne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani zależności z deweloperskiej kopii roboczej. Wpis `releaseFrom` nie może jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać obserwatora (`watcher`).

Przygotowanie weryfikuje kod bez wykonywania bootstrapu producenta. Szczegóły dotyczące wymagań wstępnych oraz topologii pozostają nieznane do momentu udostępnienia jego deklaracji w ramach standardowego cyklu życia aplikacji; nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego wydania mechanizmy sprawdzania migracji porównują rzeczywisty pakiet producenta i jego istniejące pliki migracji. Brak wcześniejszej informacji o pochodzeniu lub zmiana zastosowanych migracji blokują aktualizację.

Zdalne wdrożenie importowanej aplikacji jest odrzucane przed wprowadzeniem zmian w prowizjonowaniu lub rejestracji. Wymaga ono deklaracji wdrożeniowych przechwyconych przez producenta oraz kompatybilnego zdalnego właściciela; lokalny import nie zapewnia tych możliwości. Starsi lokalni właściciele mogą uruchomić zweryfikowany pakiet, nie zwracając potwierdzenia uruchomienia. Wybrane wydanie oraz zweryfikowane pliki pozostają przydatnym dowodem, jednak żadne z nich nie jest prezentowane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama (gateway) potrzebuje plików dostarczonych w artefakcie aplikacji. Przykładowo, brama może serwować katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj aplikację `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama serwuje jej pliki, a stos nie powinien uruchamiać procesu webowego. Kreator wydań dołącza wskazany artefakt, sprawdza deklarację montowania oraz zapisuje wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron weryfikuje zainstalowany ładunek i montuje jego katalog w trybie tylko do odczytu pod ścieżką `target`. Diagnostyka stosu w CLI i Console wskazuje aplikację, usługę oraz ścieżkę docelową, które nadal oczekują na wybór wydania. Widok topologii może pokazywać zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczytywanie pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakietowana aplikacja może użyć publicznego punktu wejścia `@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe wyniki z bajtami dopuszczonymi przy jej uruchomieniu. Standardowy bootstrap platformy Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności w Titan jeszcze przed inicjalizacją chętnych dostawców (eager providers). Nie dodaje to zależności od platformy Omnitron do samego Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisz tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma kompatybilnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Uszkodzone metadane, zmieniony ładunek lub niezgodne środowisko uruchomieniowe zgłaszają wyjątek `RuntimeOriginVerificationError`. Takie błędy nigdy nie przekształcają się w kontekst `unavailable`. Zweryfikowane procesy potomne bootstrapu muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca na drzewie roboczym zachowuje swoją standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Importowane artefakty zachowują oryginalne wydanie, manifest, archiwum, commit projektu oraz commit SDK producenta. Konsument osobno zapisuje wybrane wydanie oraz alias aplikacji. Lokalne przygotowanie i zdalne generowanie potwierdzeń używają tego samego mapowania pochodzenia. Gdy kompatybilny właściciel zweryfikuje powiązanie konsumenta, CLI i Console grupują jego aplikacje pod wybranym wydaniem i zachowują każdego oryginalnego producenta w rozwiniętym materiale dowodowym. Różni producenci w obrębie jednego wydania konsumenta nie są więc mylnie uznawani za sprzeczne wdrożenia. Brakujący lub uszkodzony dowód po stronie konsumenta nigdy nie staje się potwierdzonym wyborem; starsze potwierdzenia uruchomień zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku przy starcie nie jest potwierdzeniem uruchomienia przez właściciela procesu ani ciągłą weryfikacją działającej pamięci. Starszy właściciel może uruchomić aplikację, podczas gdy jej tożsamość uruchomieniowa pozostaje niezgłoszona. SDK aplikacji nie jest w stanie dodać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj `verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy. Weryfikuje to rzeczywisty punkt wejścia skryptu; zmienne środowiskowe, `HEAD` w repozytorium Git kopii roboczej ani wersja pakietu nie mogą tego zastąpić. Obiekty DTO w przeglądarce mogą używać `ArtifactIdentity`, `assertArtifactIdentity` oraz `parseArtifactIdentity` z `@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików czy procesów. Parsowanie waliduje sześć pól tożsamości; nie dopuszcza ono artefaktu do użycia ani nie dowodzi, że wywołujący przekazał prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania (ingestion) wraz z tym kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej sesji na kolejnych etapach przetwarzania. Nie oznaczaj ponownie historycznych wierszy ani komunikatów innego producenta kontekstem uruchomieniowym bieżącego agregatora. Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

### Pakietowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezgłowego (headless) punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij świeży katalog roboczy (staging) zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem własnego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Moduł zapisujący archiwa obsługuje również wewnętrzne względne dowiązania na potrzeby grafów zależności, sortuje wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki czasu systemu plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy budujące zakończą pracę jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu określa, w jaki sposób kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze przestrzeni roboczej. Kontroler odczytuje konfigurację rejestru projektu, sprawdza oryginalne archiwa względem sum kontrolnych SHA-512 z pliku blokady, weryfikuje ich wspólny commit źródłowy oraz sprawdza zainstalowane pliki pakietów. Sąsiednia kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełne pole `gitHead`; starsze pakiety bez tego dowodu nie mogą potwierdzić swojego commitu frameworka. Poświadczenia rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Przestrzeń robocza może przypinać lokalne archiwa tar frameworka w Git. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`. Kreator wydań niezależnie buduje ten commit z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich sumy SHA-512 w pliku blokady i weryfikuje zainstalowane pliki pakietów. Żaden konkretny dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest zapisany przez projekt konsumujący nie może samodzielnie potwierdzić pochodzenia pakietu.
- **Powiązana kopia robocza.** Na potrzeby rozwijania frameworka skieruj powiązania przestrzeni roboczej na pojedynczą kopię roboczą Omnitron. Kontroler buduje powiązane pakiety z jej czystego klonu. Mieszanie powiązanych pakietów frameworka z pakietami z rejestru powoduje niepowodzenie budowania.

### Odczyt wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zostało zakończone; nie oznacza to, że wydanie przeszło swoje sprawdzenia. CLI oraz Console interpretują te same zapisane wyniki bramek i artefaktów. Polecenie `release build` kończy się kodem **0** wyłącznie wtedy, gdy każde zapisane sprawdzenie zakończyło się sukcesem i żaden artefakt nie zawiódł, kodem **1** w przypadku niepowodzenia sprawdzenia lub artefaktu oraz kodem **2**, gdy brakuje sprawdzeń lub są one nieukończone (wliczając `--skip-gates`, przekroczenia czasu oraz przerwane sprawdzenia). Niepowodzenie ma pierwszeństwo przed nieukończonymi sprawdzeniami. Sygnały i wcześniejsze wyjątki budowania zachowują swoje standardowe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone niepowodzeniem, wyświetla konkretną przyczynę dotyczącą bramki lub artefaktu oraz zachowuje identyfikator wydania, manifest, logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne sprawdzenia budowania nie autoryzują wdrożenia: dopuszczenie docelowego miejsca, źródła, środowiska uruchomieniowego, roli oraz cyklu życia nadal wykonuje się podczas wybierania wydania.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to odrębne kwestie. Omnitron używa Git zamiast API dostawcy hostingu do inspekcji historii źródeł. GitHub, GitLab, serwery prywatne, mirrory i lokalne repozytoria korzystają z tego samego kontraktu. Repozytorium oficjalnego pakietu jest wartością domyślną dostarczaną przez jego metadane, a nie wymaganiem platformy.

Domyślne ustawienia projektu przechowuj obok jego istniejących bramek wydania w pliku `package.json` przestrzeni roboczej:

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

Pole `repository` wybiera właściwe źródło SDK. Pole `ref` jest opcjonalne: pełne `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi; pełne `refs/tags/...` wymaga, aby odpowiadał temu tagowi. Pominięcie go nie implikuje gałęzi `main`. Konfiguracja jest odczytywana z wybranego commitu projektu. Wybór przebiega w ustalonej kolejności: nadpisanie budowania, zatwierdzona sekcja `omnitron.framework`, a następnie metadane repozytorium zablokowanego pakietu frameworka. Starsze pakiety bez metadanych repozytorium używają repozytorium zadeklarowanego przez pakiet kreatora. Rozwój z użyciem powiązanych pakietów korzysta z powiązanej kopii roboczej, chyba że wybrano jawne źródło. Nieprawidłowa jawna konfiguracja kończy się błędem zamiast cichego wyboru innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Za pośrednictwem Console lub RPC wybór innego repozytorium SDK bądź podanie dowolnego niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji administratora oraz trwałego zapisu intencji audytowej przed rozpoczęciem budowania. Skrypty źródłowe oraz ustawienia środowiskowe dla Git, menedżerów pakietów lub interpreterów mogą wykonywać kod jako użytkownik systemowy kontrolera. Audyt rejestruje nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych nie stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty, korzystając z zatwierdzonych ustawień źródeł i dotychczasowego środowiska kontrolera. Lokalne CLI działa z dotychczasowymi uprawnieniami wywołującego je użytkownika systemowego; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze przeglądarkowe mogą walidować to samo żądanie za pomocą czystej funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource` i odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie pobiera kodu ani nie przyznaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **SDK source**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console raportują wybrane repozytorium, referencję i dokładny commit w postępie budowania. Nadpisania są zapisywane razem z żądaniem budowania, a wynikowy manifest zachowuje ustalone repozytorium, dokładny commit oraz wszelkie wymagane referencje. Console wyłącza nadpisania bez aktywnego dostępu administratora lub gdy starszy kontroler nie zgłasza obsługi tej funkcji; takie kontrolery zachowują swoje wcześniejsze zachowanie wyboru źródła.
Poświadczenia muszą pozostawać w agencie SSH lub helperze poświadczeń Git; adresy URL zawierające hasła lub tokeny HTTP są odrzucane przed zarejestrowaniem żądania.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP pnpm. Czysta wybrana przestrzeń robocza dostarcza `pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza poświadczenia, w tym polecenia `tokenHelper` wyłącznie po stronie użytkownika. Rejestry dla zakresów, opcje TLS i proxy podlegają tej samej kolejności pierwszeństwa co zamrożona instalacja. Weryfikacja pobierania nigdy nie wykonuje hooków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty muszą być zgodne z zatwierdzoną sumą SHA-512, zanim ich zawartość będzie mogła potwierdzić tożsamość pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł odrzuca te nadpisania, ponieważ mogą one zmienić to, które repozytorium jest poddawane inspekcji. Proces wykonawczy wydań dziedziczy zastane klucze środowiska. Wewnętrzne żądanie rejestru, które wymaga usunięcia klucza, jest odrzucane przed uruchomieniem workera; częściowe środowisko nie jest traktowane jako odizolowane środowisko procesu. Helpery poświadczeń Git i konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit; osiągalna usługa hostingu projektu nie jest wymagana do sklonowania tych lokalnych danych wejściowych. Użyj jawnie lokalnego repozytorium SDK, gdy jego commit jest dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Kreator nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane zależności lub dostępny rejestr; wybór lokalnego Git nie sprawia, że brakujące pakiety stają się dostępne. W przypadku budowania w pełni offline przygotuj najpierw te zależności oraz wszelkie dane testowe bramek.

Publikacja źródeł jest osobną obserwacją wykonywaną w czasie budowania. Lokalne repozytorium może być prawidłowym materiałem wejściowym do budowania bez zdalnej publikacji. Błąd sieci lub niedostępna historia przodków oznacza stan **niezweryfikowany**, a nie dowód na to, że commit nie został opublikowany. Same buforowane zdalne gałęzie śledzące nie potwierdzają publikacji. Polityka `release.requireOnRemote` stosu decyduje o tym, czy potwierdzona zdalna publikacja jest wymagana do wdrożenia. Gdy zostanie pominięta lub ustawiona na `false`, publikacja nie jest warunkiem wstępnym; wydanie nadal musi spełniać każde inne wymaganie. Jawne `true` pozostaje egzekwowane, w tym dla importowanych producentów. Nadpisania źródeł nie pomijają bramek, sprawdzeń sum kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie działa aplikacja. Użycie w trybie offline wymaga również, aby wybrane źródła, zależności i zadeklarowane bramki były dostępne w tym środowisku.

W Console sekcja **Releases → Built with** oraz polecenie CLI `omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj `--json` w CLI, aby sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz zgodnego celu Node. SDK aplikacji pozostaje dokładnym spakowanym grafem zidentyfikowanym przez producenta; nie musi dzielić commitu SDK właściciela. Sama aktualizacja backendu może pozostawić starszego właściciela zarządzającego aplikacjami.

Dopuszczenie wydania uzyskuje natywne dowody za pośrednictwem tych samych zarejestrowanych poświadczeń SSH, weryfikacji hosta oraz prywatnego punktu końcowego Netron co instalacja. Nie wnioskuje ono zgodności na podstawie wersji publicznego demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna zdalna sonda właściciela zarządzanego obsługuje instalacje Linux systemd; instalacja lokalna weryfikuje swojego rezydującego właściciela oraz natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnień kontrolera unieważnia dowód. Niedostępny właściciel, niekompletny cel lub sprzężony demon powodują odmowę przed jakąkolwiek migracją lub restartem aplikacji. Napraw wskazany warunek i powtórz sprawdzenie wydania; zmiana znacznika budowania nie ustanawia zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. W przypadku powiązanych źródeł `--omni-commit` wybiera rewizję. W przypadku pakietów z rejestru sprawdza dokładny commit przypięty już przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza paczkę statyczną dla środowiska bramki tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez działające i zatrzymane bramki, w tym starsze bramki, które montują budowanie bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego budowania: oryginalne montowanie pozostaje chronione przed czyszczeniem retencyjnym. Istniejące karty przeglądarki zachowują dostęp do swoich zasobów z hashami w nazwach po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony budowania po sukcesie. Flaga `--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego wydania odpowiedniego dla stosu, który wymaga tych bramek.

Aby uruchamiać istniejące sprawdzenia przestrzeni roboczej jako bramki wydania, zadeklaruj nazwy ich skryptów w pliku `package.json` przestrzeni roboczej. Na przykład ustaw `"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy istnieją oba skrypty. Każdy z nich uruchamia się po kolei poprzez `pnpm run`. Nieudany lub przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną jako `not-run`. Użyj jednej definicji bramek na przestrzeń roboczą. Projekt dostarczający zarówno tę listę, jak i `scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest opisuje to, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął dany stos.

## Zrozumienie, co zostało zbudowane i co aktualnie działa {#understand-what-is-built-and-what-is-running}

Projekt zarządza wieloma stosami. Wydanie to zapisana kompilacja, którą można
wdrożyć na kilku stosach; samo jej zbudowanie lub pobranie nie uruchamia żadnych
aplikacji. Należy rozdzielić następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki budowania i spakowane artefakty |
| Bieżący inwentarz stosu | Zaobserwowany stan procesów, liczba aplikacji oraz osiągalność węzłów |
| Ostatnie odnotowane wdrożenie | Najnowszy wpis audytu `stack.start` dla danego stosu |
| Atestacja | Co zmierzyły sondy, na jakim stosie i o jakiej godzinie |
| Migawka publikacji Git | Odnotowany wynik publikacji źródeł w momencie budowania; nowe kompilacje odpytują zadeklarowane repozytorium origin |

W Console wybierz projekt i otwórz sekcję **Releases**. Sekcja **Deployment state**
zawiera listę jego stosów, rozmieszczenie, liczbę uruchomionych i skonfigurowanych
aplikacji oraz ostatnie odnotowane wdrożenie. Ten sam widok pojawia się w
szczegółach wydania oraz stosu, a odnośniki do stosów i wydań łączą te widoki
ze sobą. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach
wybranego filtra projektu — nie jest to liczba aktywnych wdrożeń. Oznaczenie
**High host load** informuje, że pięciominutowa średnia obciążenia hosta
budującego przekroczyła liczbę rdzeni CPU w momencie zakończenia kontroli;
wyniki bramek pozostają oddzielne.

Przykładowo `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie
widoczne obok `test` nie dowodzi, że po późniejszych aktualizacjach te procesy
nadal korzystają z tamtej kompilacji. Zaktualizowani właściciele procesów
przekazują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania,
pierwotną sumę SHA-256 manifestu, sumę SHA-256 artefaktu, identyfikator uruchomienia
oraz czas weryfikacji są przesyłane wraz z każdą obserwacją procesu. Console
wyświetla status **Launch release verified** wyłącznie wtedy, gdy każda
zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia.
Brakujące węzły równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz
mieszane wydania pozostają jawnie oznaczone. Potwierdzenie identyfikuje artefakt
dopuszczony podczas uruchomienia; nie bada ono w sposób ciągły kodu załadowanego
już do pamięci. Nigdy nie wnioskuj tożsamości uruchomienia na podstawie ostatniego
wpisu audytu, nazwy katalogu ani znacznika pamięci podręcznej budowania.
Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają w stanie
nieznanym, a nie zatrzymanym czy pustym. Potwierdzenia uruchomienia opierają się
na zaufaniu do węzła, właściciela procesu i lokalnego systemu plików; nie stanowią
podpisanych zdalnych atestacji chroniących przed przejętym hostem ani przed innym
procesem działającym z uprawnieniami tego samego użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie
od pola `launchId` w potwierdzeniu. Współdzielony mechanizm odczytu wymaga
zgodności tych wartości, gdy właściciel przekazuje generację. Obejmuje to wątki
robocze, pule procesów oraz aplikacje czysto robocze bez pojedynczego głównego
identyfikatora PID; wartość `pid: null` nie oznacza, że taka aplikacja została
zatrzymana. Zastąpienie procesu potomnego unieważnia bieżące potwierdzenie.
W przypadku zainstalowanych aplikacji automatyczne zastąpienie powtarza pierwotną
weryfikację pliku wykonywalnego i środowiska ładującego przed uruchomieniem procesu.
Po ustabilizowaniu się składu właściciel ponownie sprawdza zainstalowane wydanie
i potwierdza wyłącznie te działające procesy potomne nadzorcy oraz procesy
robocze puli, które były obserwowane przez cały czas trwania kontroli. Zmieniony
plik, nieudane dopuszczenie, brakujący proces roboczy lub równoległe zatrzymanie
powodują jawne utrzymanie przyczyny jako **unreported**. Standardowy recykling
procesów roboczych może zatem odzyskać zweryfikowane potwierdzenie bez
restartowania całej aplikacji. Częściowo zakończona zmiana rozmiaru puli może
potwierdzić faktycznych jej członków; gotowość oraz żądana liczba procesów
roboczych pozostają odrębnymi obserwacjami.

Nieaktualnej lub niepoprawnie sformatowanej generacji nie można uratować dodatnim
identyfikatorem PID. Starsi właściciele bez obsługi generacji zachowują odczyt
oparty na PID; aplikacje bez głównego PID pozostają w stanie **unreported**,
dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama
aktualizacja backendu nie jest w stanie wygenerować tych brakujących dowodów.
W przypadku stosów rozproszonych każda fizyczna replika ma własną generację
i potwierdzenie; wiersz zbiorczy nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć
raport; `2` oznacza niekompletne dowody, w tym niezaraportowane bieżące wydanie
lub niedostępną historię albo inwentarz; `1` oznacza błąd polecenia. Format JSON
rozdziela `inventory`, `history` oraz `runningRelease` dla każdego stosu. Starszy
format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zachowania
zgodności i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj akcji
**Inspect installed files** w wierszu Deployment state stosu albo flagi
`--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna
dla przeglądających; nigdy nie uruchamia się podczas odpytywania o stan i nigdy
nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami
właściciela dotyczącymi procesu, czasu uruchomienia i punktu wejścia, a następnie
oblicza skróty zachowanych archiwów oraz bieżącego programu startowego. Kontroler
porównuje sumę SHA-256 archiwum **oraz liczbę bajtów** z każdym pasującym
manifestem projektu.

Wynik oddziela zachowane wydanie bazowe od wprowadzonych zmian w instalacji.
Zmodyfikowany program startowy lub inna zaraportowana kompilacja frameworka
otrzymuje status **modified**. Ponownie użyte artefakty mogą pasować do kilku
wydań: wszyscy kandydaci pozostają widoczni jako wynik niejednoznaczny. Zgodny
program startowy stanowi jedynie częściową kontrolę instalacji; pozostałe pliki
oraz kod załadowany do pamięci nie zostały w ten sposób zweryfikowane. Obserwacje
dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa,
nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu
oraz zmiany zachodzące w trakcie inspekcji pozostają jawnie wykazane zamiast
dawać fałszywe dopasowanie. Format JSON dodaje osobną kolekcję `installed` bez
zmieniania `runningRelease`; wykrycie modyfikacji, niejednoznaczności lub
niekompletnej inspekcji również kończy się kodem wyjścia `2`.

Inspekcja podlega ograniczeniom: jedno skanowanie na węzeł, maksymalnie 32
uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB
danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają
dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe na węźle
mają 45-sekundowy limit czasu. Stos wykonuje inspekcję na maksymalnie 16 węzłach
przy czterech współbieżnych żądaniach i zgłasza wszystkie węzły pominięte z powodu
budżetu czasowego. Większe instalacje lub brakujące źródła wymagają odrębnego
badania integralności. Od użytkownika przeglądającego nie są przyjmowane żadne
ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **History: test** oznacza odnotowane wdrożenie. **Git:
publication recorded** oznacza, że manifest zapisał pozytywny wynik publikacji
źródeł. **Git: unpublished source** oznacza zapis wyniku negatywnego, w tym
źródła jawnie lokalnego. **Git: unverified** oznacza, że mechanizm budujący nie
był w stanie ustalić publikacji. Etykiety te opisują dowody dotyczące kodu
źródłowego, a nie uruchamianie na localhost, stan przesłania do magazynu
artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego repozytorium
origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do
potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację
śledzenia zdalnego wykonaną przez swój mechanizm budujący; aktualizacja Console
nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację,
należy przebudować wydanie. Istniejąca polityka stosu `requireOnRemote` nadal
ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu
przypiętych wydań ani nie psuje wycofywania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest potrzebne żadne dodatkowe
zgłaszanie projektu.

Bezpieczny dla przeglądarek punkt wejścia `@omnitron-dev/omnitron/release-reading`
eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API
stosów i audytu bez aprowizowania, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są rozwiązywane względem przestrzeni roboczej konsumenta w profilu deweloperskim, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalna paczka wdrożeniowa przenosi pakiety przestrzeni roboczej oraz lokalne
nadpisania archiwów `file:`. Odpytuje ona pnpm o efektywne nadpisania, weryfikuje
nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz sumę SHA-256 w pliku
`BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące
archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą powoduje
błąd budowania zamiast cichego wyboru opublikowanego pakietu. Kopia jest
weryfikowana ponownie przed ukończeniem paczki; zmiana archiwum w trakcie
pakowania przerywa budowanie błędem. Zawartość archiwów, konfiguracja
rozwiązywania zależności oraz pliki blokady również uczestniczą w pamięci
podręcznej budowania aplikacji, włącznie z podmianami w ramach tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co
konsumenci przechodni. Nadpisania wersji z rejestru również są zachowywane. Pliki
binarne specyficzne dla platformy są instalowane w środowisku docelowym; drzewo
`node_modules` z systemu macOS nigdy nie jest kopiowane na system Linux. Po
opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń
lokalne nadpisanie archiwum i przed wdrożeniem zweryfikuj czystą instalację.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję z sumą SHA-512 zapisaną przez wydawcę. Przyjęte przesłanie, tag
dystrybucyjny oraz możliwe do pobrania archiwum tarball mogą stać się widoczne
w różnym czasie. Pobieraj po nazwie pakietu i dokładnej wersji ze świeżej pamięci
podręcznej, aby sprawdzić ten sam indeks co podczas instalacji. Jeśli po
przyjęciu przesłania przez npm taki odczyt zwróci `ETARGET`, zachowaj pierwotne
potwierdzenie i ponów odczyt w miarę aktualizacji indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj sumę SHA-512 pobranych bajtów zarówno z integralnością podawaną przez
rejestr, jak i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna,
zaktualizuj jednocześnie manifesty i plik blokady. Każdy wyjątek od minimalnego
wieku wydania ograniczaj do konkretnej, zweryfikowanej wersji pakietu. Uruchom
dwie kompilacje z osobnych, czystych kopii roboczych z użyciem tego samego pliku
wykonywalnego Node, wersji pnpm i środowiska docelowego. Porównaj środowisko
uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj
dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego.
Aktywne wpisy wydań nadal wskazują swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz sekcję **Deployments** w przestrzeni roboczej projektu lub uruchom
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na
wszystkich jego węzłach. Rozwiń **Transfer details**, aby skopiować ten
identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące hosta
i nazwę aplikacji mają odrębne obserwacje. Najnowszy raport dla każdego stosu,
węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może
dostarczać raporty bez tożsamości przestrzeni roboczej — Console ukrywa je za
jawną kontrolką. Użyj sekcji **Audit**, aby zobaczyć odnotowane uruchomienia,
oraz **Releases**, aby sprawdzić dowody na to, który artefakt załadował dany proces.

## Walidacja powiązanych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron.
Mechanizm budujący wydania odtwarza ten względny układ za pomocą czystych klonów
przypiętych commitów. Narzędzia aplikacyjne mogą korzystać z tej samej walidacji
poprzez przeznaczony wyłącznie dla Node punkt wejścia
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planista odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza
przestrzeni roboczej oraz układy wykraczające poza izolowany katalog budowania.
Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty
pakietów istnieją. Opublikowane zależności nie wymagają układu sąsiednich kopii
roboczych. Nie zastępuj tej walidacji dopuszczalną liczbą powiązań: dodanie
modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje to, co sondy zmierzyły dla wydania na wskazanym stosie.
Samo powodzenie budowania nie przesądza jeszcze o tym, że wdrożona aplikacja działa.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` lub `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zapisane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego dane uwierzytelniające
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pobranie weryfikuje otrzymane wydanie przed udostępnieniem go lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` przepisuje obiekty,
gdy magazyn został uznany za uszkodzony; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać środowiska budujące na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy środowiska budujące mogą się z nim łączyć bezpośrednio. W przypadku usługi MinIO powiązanej z interfejsem loopback skonfiguruj środowisko budujące na hoście pamięci masowej z użyciem jego lokalnego punktu końcowego. Na pozostałych środowiskach budujących dodaj trasę SSH do tego samego zasobnika w konfiguracji demona. Omnitron używa narzędzia Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. Interfejs CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu loopback i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz zdalne przekierowanie. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH podczas rejestracji węzła lub innym zaufanym kanałem. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia zapisującego do obiektów jego projektu, a czytającym przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Releases → Build a release**, aby zobaczyć skonfigurowane miejsce docelowe. Ta inspekcja odczytuje konfigurację. Potwierdź faktyczne dostarczanie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe loopback na różnych maszynach wskazują na osobne usługi, o ile nie skonfigurowano trasy. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wydaj niezależne poświadczenia z prawem zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj zapisującym warunkowe operacje PUT i GET na obiektach ich projektu. Tożsamość administracyjną zachowaj na hoście pamięci masowej. Zweryfikuj dostęp za pomocą syntetycznego wydania przed przypisaniem profilu roboczego. Odbiorca z prawem tylko do odczytu nie może mieć możliwości zapisu, środowisko budujące nie może zapisywać w prefiksie innego projektu, a anonimowe żądanie GET znanego indeksu musi kończyć się błędem. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Uniksa i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla tego konta. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucone miejsce docelowe. Przechowuj poświadczenia SSH oraz poświadczenia S3 w odpowiednich skarbcach węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3, a także jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisanym trailerem w warunkach opisanych w komunikacie dostawcy. Izolowany zasobnik oraz sieć prywatna nie weryfikują podpisu żądania. [Komunikat bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie odzyskiwalnych artefaktów {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` czyszczenie raportuje, co zostałoby usunięte. Zastosowane czyszczenie chroni
wydania wskazane w najnowszych zapisach wdrożeń. Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma tożsamości, zwykłe zastosowane czyszczenie odmawia wykonania. Ta
ochrona nie poświadcza bieżącej tożsamości procesu; jawnie zachowuj artefakty
odzyskiwania i zbadaj wdrożenia wykonane poza standardowym obiegiem przed usunięciem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
nadal musi być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Specyficzne dla aplikacji sondy i narzędzia kont należą do repozytorium
aplikacji. Omnitron dostarcza transport węzła, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` i `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi od nazwy projektu zapisanej przy rejestracji, zamienionej na wielkie litery, ze znakami
interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają rzeczywistego prefiksu kontenerów stosu. Projekt
o nazwie `sample` otrzymuje więc `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem do testów integracyjnych
bez czynienia z jej tożsamości części samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` i
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera/CLI: nie dołączaj go do paczek przeglądarkowych i pozwól
demonowi przechowywać poświadczenia transportowe w swoim skarbcu. Standardowe potoki CLI i Console
pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Pipeline może zakończyć się powodzeniem po przygotowaniu kompilacji. Aby stwierdzić, czy
aktywował również zamierzoną aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Weryfikacja |
| --- | --- |
| Czy to jest zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponawiania prób ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać temu krokowi. |
| Czy to było zrecenzowane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie parametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia dla całego uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia zero i końcowego wiersza JSON zawierającego wyłącznie `status: "confirmed"` oraz pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` na pierwszych dwóch wynikach wykrywania ograniczonego zakresem.
Odrzuca ono niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby poznać bieżący stan procesu, sprawdź
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Przegląd poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Buduje przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetla artefakty kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Obserwuje rozmieszczenie na stosach, stan procesów oraz oddzielną historię wdrożeń |
| `omnitron release show <id>` | Sprawdza commity, bramki oraz artefakty |
| `omnitron release attest <id>` | Zapisuje wyniki sond dla stosu |
| `omnitron release push <id>` | Wysyła do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobiera i weryfikuje przechowywane wydanie |
| `omnitron release prune` | Wyświetla podgląd lub stosuje reguły retencji |

Użyj `--help` przy poleceniu, aby zobaczyć pełny zestaw opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji wykorzystuje osobny katalog identyfikowany przez wersję pakietu i skrót artefaktu. Ponowna instalacja wersji pakietu nie czyści aktualnie działającego katalogu. Nieudany transfer, błąd walidacji archiwum lub sprawdzenia celu pozostawia istniejące pliki aplikacji na miejscu. Sprawdzone wydania nigdy nie instalują pakietów po dostarczeniu. Jawna starsza ścieżka pakietu deweloperskiego ma osobne kontrole instalacji oraz silnika; nie stanowi ona rozwiązania awaryjnego dla odrzuconego sprawdzonego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK i ładunek aplikacji, tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie z fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela zostaje odrzucone, nawet jeśli bajty jego SDK są identyczne. Przygotowanie nie wykonuje ewaluacji modułu aplikacji. Zainstalowany wpis musi przejść kontrolę potwierdzenia przed introspekcją rozruchu lub uruchomieniem skryptu; brakujące lub zmodyfikowane potwierdzenie nie może po cichu zamienić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji rozruchowych. Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to transakcja obejmująca bazy danych wszystkich aplikacji. Stosuj wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań jawnego kontraktu aktualizacji hosta przy jednoczesnym utrzymaniu jego haków oraz zapisuje prywatne pliki rozruchowe poprzez atomową podmianę plików. Prywatna migawka rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po błędzie publikacji lub rejestracji. Publikacja obejmująca wiele plików może zostać przerwana; wstępna kontrola aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi jeszcze wycofania działających procesów; sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem bieżącej kopii roboczej {#published-source}

Załóżmy, że czysta zarejestrowana kopia robocza musi pozostać na rewizji A, podczas gdy jej opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji `builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA dla A. Przełączona gałąź, jej lokalna referencja gałęzi oraz `HEAD` muszą być zgodne. |
| `commit` | Pełny skrót SHA dla B, innego commita wywodzącego się z A. Lokalna referencja śledząca gałąź zdalną oraz gałąź ogłaszana przez repozytorium zdalne muszą wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania, bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania i jeden identyczny adres URL wypychania. |

Węzeł wydający buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając zarejestrowaną kopię roboczą i jej zależności bez zmian. Zmiana którejkolwiek rewizji lub repozytorium zdalnego przed wysłaniem blokuje aktualizację. Zachowaj tę samą politykę podczas przeglądu, przygotowania, aktywacji i uzgadniania po utraconej odpowiedzi. Późniejsza zmiana gałęzi nie powie Ci, czy wysłana operacja została wykonana. Sprawdź jej potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza użycie `--watch`. Pomiń `publishedSource`, aby podążać za lokalną gałęzią. W przypadku przekazania backendu zweryfikuj osobno wszelkie [historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Testy selektywne, budowanie na węźle wydającym i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i wykonywanie testów selektywnych:** przed uruchomieniem budowania sprawdź, jakie bramki testowe zostałyby uruchomione dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego `--test-scope <digest>` wiąże budowanie z tym konkretnym wyborem; pamiętaj, że płytkie klony bez historii `--test-base` nie mogą udowodnić zbioru zmienionych elementów). Projekty implementujące bramki selektywne udostępniają
  `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta mogą również wymuszać
  `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Budowanie na węźle wydającym i pakiety rejestru offline:** przekaż tworzenie wydania do przypisanego węzła wydającego poleceniem `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (lub sprawdź plan budowania za pomocą `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku budowania na węźle wydającym Linux x64 bez dostępu do rejestru online dostarcz zweryfikowany mirror offline poprzez `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa web offline i natywnego `sourceStamp`:**
  funkcja `inspectReleaseArtifact` weryfikuje zarówno `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych wydań webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja wbudowanego SDK i przygotowanie wycofania:** dołącz czystą rewizję Omnitron (vendoring) za pomocą
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zaadoptuj ją poleceniem `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru przygotuj jego migawkę wycofania poleceniem `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty przeglądarki pomiędzy wdrożeniami frontendu, zachowuj wcześniejsze zahaszowane zasoby w niezmiennej puli zasobów hosta w katalogu `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest SHA-256 dla całego katalogu. Publikacja odrzuca kolizje adresów URL o różnej zawartości bajtowej, zapisuje trwały oczekujący manifest na potrzeby odzyskiwania po awarii oraz serwuje prawdziwe odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów (nigdy zapasowy kod HTML aplikacji SPA). Skrypty wdrożeniowe po stronie serwera mogą korzystać z `RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela), `immutableAssetsRoot(owner)` oraz `publishLocalAssets` z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramki podczas gdy stara witryna obsługuje ruch {#prepare-gateway}

W przypadku bezpośredniej bramki zażądaj przygotowania etapowego podczas **pierwszego** dostarczenia plików (`Files`). Z poziomu zbudowanej kopii roboczej kontrolera z przejrzaną polityką aplikacji zatrzymaj się na etapie przygotowania, aby zweryfikować wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy oryginalna witryna pozostaje aktywna. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz przejrzane drzewa źródłowe i docelowe. Powrót również weryfikuje wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą obsługiwać flagę `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway` podczas pierwszego przygotowania. W zamontowanym drzewie może zmienić się tylko jeden zwykły plik `lua/<name>.lua` o uprawnieniach `0644`. Katalog musi pozostać zamontowany w trybie tylko do odczytu w tym samym kontenerze bramki.

Podczas zachowanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje konfigurację i zezwala na jedno przeładowanie po walidacji. Musi zaobserwować stabilne procesy robocze zastępujące poprzednie pod tym samym procesem nadrzędnym. Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od normy, zachowaj oba wydania, rekord zatrzymania oraz dziennik odbiorcy. Uzgodnij operację przed podjęciem kolejnego działania. Nie powtarzaj przeładowania.

Jeśli przesłanie bezpośredniej bramki zostanie odrzucone przed publikacją, CLI odbiorcy kończy działanie z kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji. Zarówno kontroler, jak i CLI odbiorcy mogą przejrzeć pojedynczą ponowną próbę obejmującą wyłącznie pliki statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń `--stage-direct-gateway` oraz `--stage-gateway-lua` podczas przeglądu i ponownej próby; Xec odzyskuje pierwotne parametry przygotowania z dziennika przygotowań. Przegląd weryfikuje pierwotne żądanie, oba zainstalowane drzewa aplikacji po stronie odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1 sprawdza pojedyncze nienaruszone odrzucone przesłanie pasujące do rozmiaru archiwum i skrótu SHA-256; protokół 2 weryfikuje typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo statyczne bez ponownej instalacji aplikacji, przełączania selektora czy przeładowania bramki.

W przypadku stosu z lokalnego drzewa roboczego z zachowanymi kontenerami zobacz [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git i zamontowanych plików na żywo. Po zimnym starcie na wyłączonym lokalnym stosie bez aktywnego monitora infrastruktury najpierw przejrzyj zachowane kontenery poleceniem `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (co oznacza `coldGateway: true` i wymaga jawnego `--review <digest>`, aby zapisać `retainedGatewaySha256`), a następnie uruchom `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Potwierdzenie zimnej bramki utrzymuje aplikacje zatrzymane (`savedStart: null`, `launch: "separate-review-required"`) i nie autoryzuje uruchomienia, aktualizacji SDK, kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` niezależnie zachowuje niezmienne zasoby publiczne. Wybierz jedno ID węzła lub `--local` i podaj `--request` z właścicielem oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie raportuje pliki dodane i użyte ponownie. Pozwala to zachować dostępność starych zahaszowanych chunków dla przeglądarek podczas przełączenia.

Protokół wdrożenia używa ukrytych poleceń odbiorcy uruchamianych jako przypisane konto serwisowe z prywatnymi deskryptorami archiwum o uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolą tożsamości deskryptora przed publikacją: `omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static` sprawdza konto serwisowe i prywatny katalog blokad, `omnitron fleet receive-static` przesyła strumieniowo i waliduje archiwum przez `stdin`, `omnitron fleet review-static` kontroluje dowód odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza lub przełącza bezpośredni selektor, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną publikację. Uruchamiaj przejrzany przepływ pracy wdrożenia zamiast wywoływać te polecenia robocze ręcznie. Zobacz [przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.42/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL wymagających przygotowania kompatybilnego wydania powrotnego o tym samym SDK (`xec recovery-handlers`), weryfikacji historycznych programów migracji z rejestru (`reviewRegistryCliRelease`) oraz koordynacji z przypisanym właścicielem danych PostgreSQL (`xec migrate-release`), zobacz [Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje obsługiwany inwentarz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie wstępnej kontroli przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest przechwytywany i ponownie używany do kontrolowanego restartu, bez zmieniania globalnego linku Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą przejść testy stanu zdrowia specyficzne dla danej aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez wdrożenie. Sprawdź kompatybilność silnika aplikacji i użyj jawnie ograniczonej konfiguracji środowiska uruchomieniowego lub nadzorcy podczas aktualizacji hosta, na którym działa inne oprogramowanie.
