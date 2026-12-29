---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "d2c0f743769c5519"
---

# Wydania i weryfikacja {#releases-and-verification}

Polecenie `omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego aplikacji. Budowanie odbywa się w czystych klonach repozytoriów, a jego bramki, artefakty i manifest są zapisywane.

## Lokalne tworzenie SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Zapewnij runnerowi budowania osobne uprawnienia do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zapisz w commicie dokładne wersje platformy w katalogu pnpm oraz wynikowy plik blokady rejestru. Jeśli masz lokalny checkout frameworka, `omnitron sdk init` przygotowuje niewielki hook pnpm dla repozytorium konsumenckiego. Dodaj do commita ten hook i zaktualizowany plik blokady. Zatrzymaj aplikacje działające z drzewa roboczego przed przełączeniem zainstalowanych zależności. Z poziomu przestrzeni roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we wszystkich importerach przestrzeni roboczej. Prywatny profil w katalogu `.omnitron/dev-sdk` dostarcza lokalne nadpisania i plik blokady pnpm dla zwykłych instalacji, poleceń testowych oraz środowisk IDE. Pozostaw polecenie uruchomione podczas edycji platformy. Obserwuje ono zmiany w kodzie źródłowym, czeka na pomyślne zakończenie budowania, a następnie odświeża dotknięte aktywne aplikacje z włączoną polityką obserwowania w nazwanym stosie lokalnym. Frontend Vite może serwować zbudowane moduły wybranych pakietów przez swoją standardową ścieżkę HMR. Pomiń `--stack`, aby samodzielnie przeładowywać aplikacje. Użyj `--no-watch`, aby zainstalować profil osobno. Pracę wznowisz poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór jest zachowywany, lecz obserwator jest procesem pierwszoplanowym: kończy działanie wraz z zamknięciem tego polecenia.

Zmiana wyboru w pierwszej kolejności zachowuje bieżącą instalację zależności oraz wyniki budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii zapasowych baz danych aplikacji: pozwala `sdk recover` przywrócić dokładne poprzednie bajty SDK bez ponownego budowania ani kolejnego rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim z wystarczającą ilością miejsca na raportowaną liczbę zachowanych bajtów. Jawne jednorazowe przebudowanie lub uruchomienie po przeglądzie również zachowuje kopię odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięci podręcznej Turbo może nadal podmienić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy oraz czas trwania zakończonej fazy obok łącznego czasu, jaki upłynął. Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie. Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania. Raportowany rozmiar w MiB obejmuje zależności i wygenerowane wyniki.

Odczyty plików, sprawdzanie danych wejściowych, haszowanie potwierdzeń, weryfikacja archiwów oraz niezależne kopie działają z ograniczoną współbieżnością (równoległe kopie sąsiednich drzew na współdzielonych kanałach, przerywalne haszowanie w wątkach roboczych dla nietrywialnych drzew oraz współdzielony budżet deskryptorów plików podczas weryfikacji zainstalowanych archiwów frameworka). Wiersze postępu raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne MiB co najwyżej raz na 2 sekundy w fazie `retain` i raz w fazie `verify` (dotyczy to bajtów logicznych, w tym odrzuconych kandydatów pamięci podręcznej i sklonowanych plików, a nie fizycznego zużycia dysku). Dowód zapisuje zawartość, uprawnienia i dowiązania symboliczne w deterministycznej kolejności. Jeśli kopiowanie nie powiedzie się, wszystkie aktywne operacje zapisu kończą pracę przed usunięciem prywatnego katalogu przejściowego. Odzyskiwanie odrzuca obce modyfikacje lub przerwany zapis, którego własności nie można ustalić. Przed odzyskiwaniem zatrzymaj procesy korzystające ze źródeł; przekroczenie limitu czasu nie dowodzi, że poprzedni proces zapisujący się zakończył.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego skrót obserwatorowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i wysyła jedno żądanie uruchomienia dla tego zatrzymania. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź zostanie utracona, sprawdź raportowany stan przed ponowną próbą. Aplikacje, które samodzielnie obsługują własny HMR (`watch: false`), są raportowane osobno. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie po przeglądzie.

Polecenie `omnitron --json sdk status` raportuje aktywne źródło pochodzenia oraz liczbę zweryfikowanych importów. Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska uruchomieniowego `local-sync` zweryfikowane na podstawie punktu odniesienia `registrySdk` tylko do odczytu zapisanego podczas zatwierdzonego lokalnego przygotowania środowiska uruchomieniowego (które rozwiązuje powiązaną granicę `registeredPath` do jej fizycznego katalogu `root` i nigdy nie modyfikuje potwierdzeń instalacji ani nie autoryzuje wyboru/odzyskiwania SDK). Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające dystrybucji w pliku blokady projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz skróty SHA-512 zgadzają się z zamrożonym plikiem blokady rejestru. |
| Archiwa SDK zapisane w commicie | `omnitron sdk vendored` | Obiekty blob Git archiwów, skróty w pliku blokady, zainstalowane pliki pakietów oraz zależności przechodnie frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać takiego wejścia podczas budowania wydań. W przypadku wydania typu vendored przekaż pełną rewizję frameworka przez `--omni-commit` oraz repozytorium źródłowe do odtworzenia. Moduł budujący sprawdza archiwa przed instalacją projektu. Użyj `omnitron sdk recover`, jeśli przełączenie dystrybucji zostało przerwane.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje plik `omnitron.stacks.json` z katalogu przypisanego w rejestrze w czystym checkoucie, a następnie stosuje deklaracje z pliku ekosystemu, które mają pierwszeństwo w razie kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz pliki statyczne bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik stosów przerywa budowanie.

Dodaj do rejestru katalog zawierający konfigurację ekosystemu. Moduł budujący klonuje całe repozytorium na wybranym commicie i odczytuje tę konfigurację ze ścieżki wskazanej w rejestrze. Zaczynając od tego miejsca, wyszukuje w górę do katalogu głównego repozytorium najbliższy zapisany w commicie plik `pnpm-lock.yaml`. Katalog tego pliku blokady odpowiada za instalację zależności, budowanie przestrzeni roboczej i bramki. Zagnieżdżona konfiguracja może współdzielić plik blokady monorepo. Manifest zapisuje jej ścieżkę względną w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji typu bootstrap. Podczas pakowania moduł budujący rozwiązuje jej publiczny punkt wejścia wewnątrz grafu zainstalowanej aplikacji. Zależność Titan dostarczana wyłącznie przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tego sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zapisanych w repozytorium plików blokady oraz przypiętego menedżera pakietów. Znacznik czasu budowania w czystym pakiecie frameworka odpowiada czasowi commitu; rekord wydania zapisuje, kiedy budowanie faktycznie się odbyło. Eksport źródeł bez metadanych Git może podać `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych jako znacznik budowania. System CI porównuje skrót SHA-256 dwóch niezależnie skompilowanych i spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub uprawnienia do wykonywania zmienia skrót.

Jednakowe skróty archiwów identyfikują dostarczone bajty. Same w sobie nie identyfikują działającego procesu ani nie dowodzą, że zależności natywne zbudowane dla systemu macOS uruchomią się w systemie Linux. Podczas sprawdzania stosu używaj potwierdzenia uruchomienia oraz środowiska uruchomieniowego miejsca docelowego.

### Wybór przestrzeni dyskowej dla budowania {#choose-build-storage}

Natywny moduł budujący, katalog wydań, inspekcja artefaktów oraz czyszczenie korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania trafiają do `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną w środowiskach kontrolera oraz CLI, aby umieścić checkouty źródeł, zainstalowane zależności budowania, logi oraz artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku do budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Katalog wydań musi być ścieżką bezwzględną i już istnieć. Niedostępny dysk powoduje błąd operacji; Omnitron nie tworzy zastępczej ścieżki montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki budowania korzystają z unikalnego prywatnego katalogu w katalogu tymczasowym systemu operacyjnego (`TMPDIR` na macOS/Linux, `TEMP`/`TMP` na Windows). Każdy proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd i anulowanie usuwają go. Nagłe przerwanie procesu budowania może pozostawić dane robocze. Jeśli testy tworzą gniazda uniksowe, zachowaj krótką ścieżkę katalogu tymczasowego. Opcja `--keep-source` zachowuje checkouty źródeł, ale nie pliki tymczasowe.

Wybór pamięci należy do hosta. Nadpisania zmiennych środowiskowych dla pojedynczego budowania nie mogą zmieniać tych ścieżek. Zmiana katalogu nie migruje istniejącego katalogu wydań: zachowaj jego artefakty i wpisy w rejestrze oraz skoordynuj ewentualne przenosiny z aktywnymi budowaniami i wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie w ramach swojej zwykłej aktywacji po przeglądzie.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Instaluj zależności w każdym checkoucie przy użyciu docelowej wersji Node oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu `node_modules` innego checkoutu ponownie wykorzystuje również stan przestrzeni roboczej i dowiązania tamtego checkoutu; same zgodne pliki blokady nie czynią z niego instalacji tego checkoutu. Zamiast tego współdziel [magazyn adresowany treścią](https://pnpm.io/symlinked-node-modules-structure) menedżera pakietów. W świeżym checkoucie uruchom zadeklarowane sprawdzenia projektu w normalny sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Używaj opcji `--offline` podczas instalacji, gdy magazyn zawiera już każdy wymagany pakiet. Brakujący pakiet oznacza niespełniony warunek wstępny. Zachowaj plik blokady, sprawdzanie integralności archiwów oraz dozwolone skrypty budowania bez zmian. Bezpośrednie uruchomienie docelowego pliku binarnego testów może pomóc w diagnozie błędu, ale nie dowodzi, że standardowy punkt wejścia menedżera pakietów przeszedł pomyślnie. Zależności natywne muszą odpowiadać wybranej wersji Node, systemowi operacyjnemu oraz architekturze.

Sprawdzenia na kopii roboczej obejmują pliki obecne podczas tego przebiegu. Na potrzeby wydania zapisz docelowy kod w commicie i użyj istniejącego modułu budującego. Tworzy on świeże klony, instaluje zależności z zamrożonego pliku blokady i rejestruje zadeklarowane bramki oraz artefakty. W przypadku archiwów frameworka typu vendored przekaż ich pełną rewizję źródłową oraz lokalne repozytorium, które ją zawiera; moduł budujący odtwarza i weryfikuje ich bajty. Odtwarzanie wykonuje zadeklarowane przez framework polecenie `pnpm run build`, w tym wszelkie pomocnicze kroki generowania/deklaracji, z wyłączonym odczytem z pamięci podręcznej Turbo. Nie zastępuje go częściową listą zadań. Wynik musi zgadzać się ze skrótem SHA-512 każdego zapisanego w commicie archiwum przed uruchomieniem instalacji aplikacji lub bramek. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga operacji push.

Obecne budowania pakietów SDK rozwiązują kompilator z pliku blokady przestrzeni roboczej. W przypadku historycznego SDK zachowaj narzędzia budowania wymagane przez tamtą rewizję w zmiennej `PATH` odizolowanego modułu budującego. Jeśli jej skrypty budowania wywołują `npx`, dołącz CLI npm dostarczane razem z przypiętą dystrybucją Node.js. Uruchom zadeklarowane budowanie pakietu w tym samym obrazie, z tą samą zmienną `PATH` i polityką sieciową, zanim zakwalifikujesz pełne wydanie. Potwierdzenie pełnego budowania identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje wpisy kwalifikacyjne i wyniki z dala od rejestru działającego kontrolera. Utwórz świeży katalog dla tej próby, pozostaw jego demon zatrzymany i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Dodaj do rejestru katalog zawierający `omnitron.config.ts`, który może być zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w pliku `package.json` przestrzeni roboczej albo przez istniejący plik `scripts/gates.mjs` (który musi być zwykłym obiektem blob Git w przypiętym commicie) — nigdy jednocześnie przez oba. Opcjonalne pole `omnitron.release.gateTimeoutMinutes` mapuje zadeklarowane nazwy `omnitron.release.gates` na limity czasu w pełnych minutach (`1..1440`, domyślnie `120` minut, zapisywane w każdym `GateOutcome.timeoutMs`). Moduł budujący weryfikuje nazwy bramek, limity czasu oraz treści skryptów w `package.json` — a także obecność i typ `scripts/gates.mjs` — względem przypiętego commitu Git po instalacji i przed **każdym** skryptem bramki, aby hooki cyklu życia nie mogły zmienić polityki bramek po wykonaniu checkoutu. Gdy nie ma żadnego z nich, manifest zapisuje `not-run`; sam artefakt nie jest dowodem, że testy zakończyły się pomyślnie. `OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany na podstawie
zamrożonego pliku blokady (lockfile). Ponowne użycie kompilacji wylicza skrót z
efektywnych reguł nadpisań pnpm, ich kolejności oraz zawartości lokalnych
archiwów nadpisań. Pliki kwalifikowane wersją, aliasy, selektory zależne od
pakietu nadrzędnego oraz usunięcia zależności współtworzą zatem tę samą
tożsamość kompilacji bez przeliczania ich na reguły innego menedżera pakietów.
Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczne
pobranie repozytorium pod inną ścieżką tymczasową nie ma takiego skutku.
Lokalne archiwa nadpisań muszą pozostać wewnątrz wybranego obszaru roboczego i
zachować swoje zweryfikowane bajty.

Pakiet źródłowy możliwy do zainstalowania przez npm jest innym rodzajem
artefaktu wyjściowego. Obsługuje on węższy zestaw form nadpisań. W
szczególności zapis pnpm `parent>child` dotyczy bezpośredniego potomka, podczas
gdy zagnieżdżone nadpisanie w npm obejmuje również głębiej położonych potomków.
Omnitron odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej działanie.
Lokalne archiwa kwalifikowane wersją również wymagają sprawdzonej ścieżki
wydania:

```bash
omnitron release build <project>
```

Ten proces pakuje zweryfikowany, zainstalowany graf dla wybranego środowiska
docelowego. Nie łagodzi on kontroli dopuszczenia źródeł, pliku blokady,
archiwów ani środowiska uruchomieniowego. Zobacz natywne opisy
[semantyki nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantyki nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznym zapisem pochodzenia kompilacji w CLI,
Console oraz eksportowanych manifestach. Do uwierzytelniania używaj mechanizmu
Git credential helper lub agenta SSH. Kompilacje wydań odrzucają zdalne adresy
URL zawierające dane użytkownika HTTP, hasła, parametry zapytania lub fragmenty
jeszcze przed sklonowaniem albo zapisaniem tych adresów. Zwykłe nazwy
użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako
**nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest on
prezentowany jako niedokończona kompilacja. Katalog wstrzymuje jego surowe
metadane, w tym osadzone manifesty producenta. Kontrola dopuszczenia sprawdza
te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany
oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem niezawierającym
poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację po stronie kontrolera z poziomu CLI lub widoku **Wydania → Zbuduj** w Console. Obie metody wysyłają żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania jednoznacznie określa je między klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji oraz obsługę publikowania. Okno dialogowe kompilacji w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym procesem budowania. Różne projekty mogą budować się równolegle. Zduplikowane zgłoszenie jest odrzucane ze wskazaniem istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler domyślnie uruchamia maksymalnie dwie kompilacje jednocześnie albo jedną na maszynie budującej z pojedynczym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU, pamięci, dysku oraz usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania oczekującego w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, dzienniki, grupy procesów oraz sygnał anulowania.

Zadania w kolejce oraz uruchomione pojawiają się w widoku **Wydania** danego projektu. Globalny obszar roboczy wyświetla aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą przeglądać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, pomijając ich wartości. Po restarcie kontrolera końcowy manifest odtwarza wynik. Nieukończone zadanie jest oznaczane jako przerwane i dostępne do inspekcji. Aby spróbować ponownie, utwórz nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej ze środowiskiem docelowym wykonania, uwzględniając plik wykonywalny Node, ABI oraz bibliotekę libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dotarciu wszystkich bajtów. Obecne procesy zapisujące adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Równoległe procesy publikujące różne kompilacje pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji są łączone z bieżącym indeksem. Procesy odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające z niego przed włączeniem zapisu w formacie 2. Obecne procesy odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub uruchomienie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne nagłówki ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we współdzielonym magazynie**, gdy kontroler zgłasza skonfigurowany cel publikacji. Oba interfejsy klienckie wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek oraz zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca nadal może uruchomić kompilację na pierwszym planie i opublikować swój sprawdzony katalog za pomocą `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno wyboru wydania stosu przyjmują wybór z katalogu albo dokładny identyfikator wydania. Początkowa kontrola działa w trybie tylko do odczytu. Przycisk **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i powtarza kontrolę dopuszczenia celu. Przygotowanie obejmuje także wstępne umieszczenie zainstalowanych archiwów dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny lokalny katalog pozostaje nienaruszony na potrzeby analizy. Jawne polecenie `stack start --release` potrafi samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje dotyczące węzłów oraz aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe może otworzyć stos, gdy wykonywanie jest kontynuowane. Ukończony transfer albo niedostępny strumień postępu nie rozstrzygają wyniku uruchomienia. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie zmian korzysta z poprzedniego zweryfikowanego wydania poprzez te same operacje dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt odzyskiwania specyficzny dla stosu, gdy migracja modyfikuje utrwalone dane.

Sloty kompilacji oraz dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty wdrażają się niezależnie. Niemodyfikowalne wdrożenia czekają maksymalnie pięć minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i przetrzymujący go stos. Pozostałe uzyskane węzły są zwalniane na czas oczekiwania. Pierwszą modyfikację po konflikcie poprzedza nowa kontrola dopuszczenia. Nierozstrzygnięte zdalne polecenie wymaga inspekcji. Wszystkie węzły docelowe muszą być osiągalne, aby uzyskać ich dzierżawy dla niemodyfikowalnego wdrożenia.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój nadrzędny pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` wskazuje śledzone pliki migracji,
a `migrationPrograms` identyfikuje jawnie zadeklarowane moduły wejściowe, w tym
rejestry, których nazwy plików nie zawierają `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt Git blob i skrót
SHA-256, a także skompilowaną ścieżkę oraz skrót SHA-256 z faktycznie
spakowanego domknięcia. Proces budowania używa tych samych reguł własności baz
danych i nadpisań stosu co wdrożenie. Z flagą `--for <stack>` zapisuje
deklaracje tego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty
źródłowe bez wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr
może ulec zmianie po dodaniu migracji; jego odcisk jest oddzielony od
niemodyfikowalnej mapy plików migracji. Współdzielony mechanizm uruchamiania
Kysera pozostaje odpowiedzialny za porównywanie treści zastosowanych migracji z
historią bazy danych. Zaimportowane aplikacje zachowują zapisy producenta.
Brakujące zapisy w starszym artefakcie oznaczają stan **nieznane**, a pusta
mapa plików migracji nie dowodzi braku programów migracyjnych.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzać skompilowane moduły, binaria natywne lub zasoby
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

Uzyskaj `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie od
sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego pierwotnego
producenta i środowisko docelowe, zweryfikowane domknięcie oraz rozmiar i skrót
SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać parametrem
`releasesRoot`.

Inspekcja wykorzystuje ponownie mechanizmy wczytywania wydań, ograniczonego
rozpakowywania oraz pełnej weryfikacji domknięcia. Akceptuje środowisko
docelowe inne niż maszyna wykonująca inspekcję i nigdy nie importuje kodu
aplikacji, nie uruchamia właściciela ani nie zapisuje instalacji. Żądane pliki
muszą być fizycznymi zwykłymi elementami archiwum. Wyliczanie skrótów odbywa
się strumieniowo; opcja `includeContents` włącza zwracanie zawartości do
maksymalnie 4 MiB na plik i 16 MiB na żądanie. Oprócz punktu uruchomienia można
zażądać maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno po
powodzeniu, jak i po błędzie. Nadal obowiązują limity zasobów istniejącego
weryfikatora pełnego drzewa.

Potwierdza to integralność względem zaufanego manifestu, a nie uprawnienia do
wdrożenia, zaliczone bramki wydaniowe, zachowanie aplikacji czy bezpieczeństwo
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchomienia,
domknięcia lub celu jest odrzucane. Współdzielony mechanizm wczytywania
weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony
artefakt sąsiadujący również powoduje odrzucenie inspekcji.

### Dopasuj środowisko docelowe wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer).
Zbuduj je dla docelowego systemu operacyjnego, architektury, pliku binarnego Node
i biblioteki libc. Polecenie `omnitron release show <release>` oraz sekcja
**Releases → Built with** wyświetlają środowisko docelowe. Starsze manifesty wyświetlają
komunikat *Target not recorded*. Wyjście w formacie JSON zawiera również skrót pliku
wykonywalnego Node.

Aplikacja jest właścicielem kompletnego pakietu SDK oraz adaptera rozruchowego.
Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf zależności:
bajty pakietów, zależności równorzędne (peer), zależności opcjonalne oraz tożsamości
modułów pozostają identyczne z dopuszczonymi podczas budowania. Niezależnie
aktualizowany właściciel zapewnia nadzór nad procesami oraz dokładny plik wykonywalny
Node; nie podmienia pakietów Titan ani Omnitron należących do aplikacji. Commit SDK
aplikacji i commit właściciela to odrębne tożsamości, które mogą się różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum
i weryfikacji domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum,
skompilowany punkt wejścia uruchamiania, prywatny graf pakietów, kompletność
ładunku, środowisko docelowe oraz dozwolone opcje Node. Zweryfikowane dostarczanie
działa w trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny — przebuduj
wydanie dla wymaganego środowiska docelowego lub napraw zadeklarowane wejście
zamiast modyfikować zainstalowane archiwum.

Zdalne dopuszczanie oraz zweryfikowane dostarczanie wykorzystują tę samą
uwierzytelnioną natywną sondę właściciela. Sprawdza ona zarejestrowanego nadzorcę,
działający proces, zapieczętowane środowisko uruchomieniowe oraz prywatny protokół
wykonania rezydującego Netron w wersji 1. Sonda mierzy środowisko docelowe przy
użyciu faktycznego pliku wykonywalnego Node należącego do właściciela, niezależnie
od kontrolera i powłoki logowania SSH. Procedura dopuszczenia porównuje platformę,
architekturę, wersję Node, natywne ABI, sumę SHA-256 pliku wykonywalnego oraz
bibliotekę libc z danymi producenta każdego artefaktu. Zgodny commit frameworka nie
zastępuje tego dowodu; różne commity frameworka są poprawne.

Backend odbierający udostępnia ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel dostarcza powiązanie wykonawcze. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem,
rejestracją i uruchomieniem. Nieznany protokół, sprzężony demon lub zmienione
uprawnienie powodują odrzucenie operacji. Sprawdzenia te zachowują istniejące
wymagania dotyczące ról i izolacji odbiorcy (fencing); nie stanowią transakcji
rozproszonej między węzłami. Starszy właściciel może uruchamiać własny zgodny
pakiet SDK aplikacji, nie deklarując nowszych możliwości potwierdzeń uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i pliki preload
nie mogą zostać poświadczone. Po uruchomieniu właściciel weryfikuje punkt wejścia
aplikacji, środowisko uruchomieniowe oraz zainstalowane drzewo plików. Potwierdzenie
uruchomienia pozwala interfejsowi CLI i aplikacji Console odróżnić historię
dostarczeń od wydania faktycznie działającego w procesie.

### Zinterpretuj zdalne uruchomienie po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwie odrębne kwestie. Czy węzeł odbierający uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji oraz stan ich zdrowia.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie. Rozróżnia ona oczekujący wynik, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę aktywnych aplikacji. Surowe wyjście CLI pozostaje na węźle odbierającym.

Udostępnianie środowiska może poczekać do dwóch minut, gdy jedynymi nieukończonymi sprawdzeniami są pierwsze sondy stanu Docker. Przed instalacją aplikacji weryfikowane są te same tożsamości kontenerów oraz pełny wynik udostępniania środowiska.

### Przypnij lokalny stos {#pin-a-local-stack}

Lokalny stos może utrzymywać kod aplikacji oddzielnie od kopii roboczej programisty.
Wybrane wydanie wskazuje archiwum i manifest używane podczas kolejnych uruchomień.
Konfiguracja zarejestrowanego projektu nadal dostarcza katalogi robocze, środowisko,
lokalizacje danych oraz infrastrukturę. Stos, dla którego nigdy nie wybrano wydania,
nadal uruchamia się z drzewa roboczego.

Procedura dopuszczenia porównuje źródłowe pliki wejściowe konfiguracji z commitem
wydania. Importy względne mogą sięgać sąsiednich konfiguracji lub plików
współdzielonych w dowolnym miejscu tego samego repozytorium; te pliki oraz
dostarczane katalogi konfiguracyjne biorą udział w sprawdzeniu. W weryfikacji
uczestniczy zarówno użyte dowiązanie symboliczne, jak i jego rozwiązany cel:
sama zmiana dowiązania nie może po cichu wybrać innej konfiguracji o identycznej
bieżącej zawartości bajtowej. Każde użyte dowiązanie musi być śledzone, włącznie
z dowiązaniami w ścieżkach katalogów; jego rozwiązany cel musi pozostawać wewnątrz
tego samego repozytorium i nie może być ignorowanym źródłowym plikiem wejściowym.
Te same reguły obejmują dowiązania wykorzystywane przez dostarczane pliki
konfiguracyjne. Nieśledzone dowiązania lub dowiązania wykraczające poza granice
repozytorium, ignorowane cele, kod importowany z zewnątrz tego repozytorium,
a także źródła wewnątrz submodułu Git bez własnego zweryfikowanego powiązania
powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji wejść zatrzymuje przygotowanie; nie zawęża po cichu zbioru
sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak lokalne dla
maszyny sekrety odczytywane jawnie przez konfigurację, pozostają wejściami
uruchomieniowymi, których bajty nie są weryfikowane względem commita wydania.
Wyjątek ten nie czyni dopuszczalnym ignorowanego kodu importowanego ani
ignorowanego celu używanego dowiązania symbolicznego. Potwierdzenie źródeł nie
poświadcza każdego zewnętrznego pliku ani usługi, które zaufany kod konfiguracji
może odczytać.

1. Zbuduj wydanie projektu dla lokalnego środowiska docelowego wykonania. Każda
   aplikacja wymaga spakowanego punktu wejścia oraz kompletnego grafu zależności
   produkcyjnych. Aplikacje rozruchowe muszą rozwiązywać własny zgodny adapter
   Titan i Omnitron. Domyślnie spakowanym plikiem rozruchowym jest
   `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wskazać inny
   skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w prywatnym katalogu.
   Może ono działać, gdy stos obsługuje ruch. Udane przygotowanie może zwrócić
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe,
   ale aktywne aplikacje wciąż korzystają z poprzedniego kodu.
   W przypadku niezależnie zarządzanego lokalnego stosu wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje deklaracji
   od tego konkretnego kandydata, zanim będzie mógł przeanalizować zachowanie
   zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie nadal działa. Sprawdź ewentualne błędy przechwytywania dla
   poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal będzie zgłaszać ten stan.
3. Zapisz bieżący wybór z polecenia `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe dla aplikacji. Aby utrzymać działanie baz danych oraz
   pozostałych kontenerów stosu, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a
   następnie uruchom ten sam tryb z flagą `--review <digest>`. Zatrzyma to
   aplikacje, wyłączy automatyczne wznawianie oraz zachowa własność infrastruktury
   i wybrane wydanie. Zweryfikuj każde potwierdzenie zatrzymania przed przejściem
   dalej. Pomiń `--keep-infrastructure` wyłącznie wtedy, gdy przejrzany plan
   obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie lub drzewo robocze
   na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu specyficzne dla źródła. Zwykłe kolejne
   uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam manifest.
   Przeładowania projektu zachowują fizyczny punkt wejścia wydania.

Kontroler zapisuje wybrany identyfikator oraz skrót SHA-256 manifestu w bazie
SQLite. Właściciel utrzymuje aplikacje w izolacji (fencing) podczas zmiany ich
definicji. Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź
stan stosu przed wydaniem jawnego polecenia uruchomienia w celu dokończenia
operacji. Zmieniona lub brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy wartość
`execution.recovery.status` wynosi `ready` dla nowej generacji. Zatrzymanie lub
uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu sprawia, że rezydujący właściciel nadal obsługuje swoje
aplikacje, a nadzorca oczekuje na uzgodnienie. Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź, że objęte aplikacje zostały zatrzymane, i uruchom
to samo polecenie uruchomienia z identyfikatorem poprzedniego wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj polecenia
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
kolejne restarty. Migracje baz danych, zapisy zewnętrzne oraz zdarzenia, które
dotarły podczas przestoju, wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego niezależnego właściciela wykonania w systemie
macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas budowania.
Alokacja zarządzana przez inny kontroler pobiera swoje wydanie z tamtego kontrolera.
Lokalna bramka obsługująca modyfikowalny katalog statyczny z drzewa roboczego nie
może korzystać z tego wyboru wydania. Aplikacja polegająca na skrypcie lub dowiązaniu
symbolicznym poza archiwum musi spakować tę zależność, zanim będzie można ją przypiąć.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Gdy w lokalnym stosie dodajesz lub usuwasz aplikacje, zastosuj ten sam schemat
obejmujący przygotowanie wydania, zweryfikowane zatrzymanie i jawne uruchomienie.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela na
podstawie swojej zapisanej konfiguracji. Właściciel musi ogłaszać obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz etap
dopuszczania wydania w Console pokazują, które zachowane wpisy zostaną wycofane.
Starszy właściciel zgłasza wymóg swojej aktualizacji, zanim wybrane wydanie
zostanie zmienione.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa
   producenta dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego pakietu SDK.
2. Przejrzyj i zakończ zatrzymanie **całego starego stosu**. Jego zachowany stan
   obejmuje również aplikacje już usunięte z konfiguracji docelowej. Użyj flagi
   `--keep-infrastructure`, jeśli jego bazy danych i inne kontenery mają
   pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje wpisy nieobjęte grafem docelowym. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi,
   artefakty oraz infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan działania każdej aplikacji. Po
   przerwaniu pracy kontrolera sprawdź rzeczywisty stan właściciela i jawnie
   ponów wybrane uruchomienie. Odtwarzanie po zimnym restarcie odczytuje ten sam
   wybór zapisany w SQLite. Rozruch oraz automatyczne wznawianie nigdy samoczynnie
   nie usuwają zachowanych aplikacji.

Aby wykonać wycofanie zmian, zatrzymaj bieżący stos, przywróć poprzednią
konfigurację i jawnie wybierz jej wcześniejsze wydanie. Wcześniej wycofane wpisy
zostaną odtworzone na podstawie oryginalnych zapieczętowanych artefaktów.
Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja
lub nieudany trwały zapis blokują przejście — nie są one traktowane jako
pomyślne usunięcie.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego,
publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie czyni
przełączenia całego stosu bezpiecznym bez uprzedniego przejrzenia usług
współdzielonych, na które ono wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może działać albo w oparciu o zapisane drzewo robocze, albo o
wybrane wydanie. Lokalny host, kopia robocza projektu używana jako `cwd` oraz
opcja `watch: true` nie oznaczają, że działający kod pochodzi z tej kopii.
Sprawdzaj zaobserwowaną tożsamość wydania i punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR; edycja
kopii roboczej nie może zaktualizować takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie istnieje trwały
przełącznik między kodem z drzewa roboczego a kodem z wydania dla pojedynczej
aplikacji. Nie podmieniaj zainstalowanej zawartości ani nie nadpisuj prywatnie
wpisu właściciela, aby zasymulować taki przełącznik: omija to mechanizm wyboru i
może zostać utracone podczas odzyskiwania.

Niezawodne przejście dla pojedynczej aplikacji wymaga tego samego utrwalonego
wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki, a także
przejścia po stronie właściciela ograniczonego wyłącznie do wybranych aplikacji.
Musi ono zachowywać tożsamości pozostałych procesów, przetrwać przerwanie pracy
kontrolera i utrzymywać poprzednie źródło na potrzeby wycofania zmian. Dopóki ten
kontrakt nie zostanie zaimplementowany i nie przejdzie kwalifikacji, stosu
zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać
w tryb deweloperski w ramach poprawki frontendu.

### Używanie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację pochodzącą z niezależnie zbudowanego
wydania producenta. Wydanie producenta musi już istnieć w magazynie wydań
kontrolera. Jego identyfikator oraz dokładny skrót `manifestSha256` uzyskasz
poleceniem `omnitron --json release show <release-id>`; Console wyświetla ten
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
pakietu oraz cel wykonania. Stare archiwum bez tych zapisów nie może zostać
zaimportowane. Alias po stronie konsumenta zmienia nazwę aplikacji w jego stosie;
nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przechowuje
dokładne bajty manifestu producenta oraz jego archiwum, dzięki czemu pozostaje
samowystarczalny, nawet jeśli samodzielne wydanie producenta zostanie później
usunięte z magazynu. Zagnieżdżone importy zachowują każde odwołanie do
producenta oraz niezależne wyniki jego bramek.

W sekcji **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel oraz łańcuch manifestów.
Wyjście tekstowe oraz JSON w CLI prezentują to samo pochodzenie dla każdej
aplikacji. Pola źródła najwyższego poziomu po stronie konsumenta nadal opisują
jego własną kompilację. Są to zapisane dane wejściowe kompilacji; bieżące
obserwacje uruchomień nadal znajdują się w sekcji **Deployment state**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta w sposób opisany
powyżej. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać
lokalnemu właścicielowi wykonawczemu, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym aplikacji jest
zainstalowany pakiet. Jawnie ustawione `cwd` może wskazywać zewnętrzne
modyfikowalne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z kopii roboczej projektu. Wpis `releaseFrom` nie może jednocześnie
nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać
obserwatora zmian.

Etap przygotowania weryfikuje kod bez uruchamiania bootstrapu producenta.
Szczegóły wymagań wstępnych oraz topologii pozostają nieznane do czasu
udostępnienia deklaracji aplikacji w ramach zwykłego cyklu życia; nierozwiązany
import jest zgłaszany jawnie. Podczas zastępowania wybranego wydania kontrole
migracji porównują rzeczywisty pakiet producenta oraz jego istniejące pliki
migracji. Brak wcześniejszego pochodzenia lub zmiana zastosowanych migracji
blokują aktualizację.

Zdalne wdrażanie importowanej aplikacji jest odrzucane przed rozpoczęciem
aprowizacji lub wprowadzeniem zmian we wpisach rejestru. Wymaga ono deklaracji
wdrożeniowych zapisanych przez producenta oraz zgodnego zdalnego właściciela;
lokalny import nie nadaje tych możliwości. Starsi lokalni właściciele mogą
uruchamiać zweryfikowany pakiet, nie zgłaszając potwierdzenia uruchomienia.
Wybrane wydanie i sprawdzone pliki pozostają przydatnym dowodem, ale żaden z
tych elementów nie jest prezentowany jako potwierdzona bieżąca tożsamość
procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj pola `infrastructure.artifactVolumes`, gdy usługa taka jak bramka (gateway)
potrzebuje plików dostarczonych w artefakcie aplikacji. Przykładowo bramka może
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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, jeśli bramka udostępnia
jej pliki, a stos nie powinien uruchamiać żadnego procesu webowego. Kreator wydań
dołącza wskazywany artefakt, sprawdza deklarację montowania i zapisuje wszelkie
zadeklarowane programy migracji. Zbudowanie pierwszego wydania konsumenta nie
wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowaną zawartość i montuje jej katalog w trybie tylko do
odczytu w ścieżce `target`. Diagnostyka stosu w CLI i Console wskazuje
aplikację, usługę oraz miejsce docelowe nadal oczekujące na wybór. Widok
topologii może pokazywać zadeklarowaną usługę, zanim jej artefakt zostanie
zainstalowany.

### Odczytywanie pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z
bajtami dopuszczonymi do jej uruchomienia. Standardowa procedura startowa
Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan,
przed inicjalizacją dostawców ładowanych zachłannie (eager). Nie dodaje to
zależności od Omnitron do samego pakietu Titan.

Typ `InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowana zawartość, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje zgadzają się z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta razem z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma zgodnego kontraktu pochodzenia. | Zgłaszaj nieznane pochodzenie albo odrzucaj operację, która go wymaga. |

Uszkodzone metadane, zmodyfikowana zawartość lub niezgodne środowisko
uruchomieniowe powodują zgłoszenie wyjątku `RuntimeOriginVerificationError`.
Takie błędy nigdy nie zmieniają się w stan niedostępnego kontekstu.
Zweryfikowane procesy potomne uruchamiane przez procedurę startową muszą
ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca na drzewie
roboczym zachowuje standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
oryginalnego producenta. Konsument osobno zapisuje wybrane wydanie i alias
aplikacji. Lokalne przygotowanie oraz generowanie zdalnych potwierdzeń
korzystają z tego samego mapowania pochodzenia. Gdy zgodny właściciel
zweryfikuje powiązanie konsumenta, CLI i Console grupują jego aplikacje w ramach
tego wybranego wydania i zachowują każdego oryginalnego producenta w
rozszerzonych danych dowodowych. Różni producenci w obrębie jednego wydania
konsumenta nie są więc mylnie traktowani jako sprzeczne wdrożenia. Brakujące lub
uszkodzone dane dowodowe konsumenta nigdy nie stają się potwierdzonym wyborem;
starsze potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie. Zdalne
importy nadal podlegają opisanym powyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja zawartości przy
uruchomieniu nie zastępuje potwierdzenia uruchomienia od właściciela procesu ani
ciągłej weryfikacji działającej pamięci. Starszy właściciel może uruchomić
aplikację, nie zgłaszając jej tożsamości uruchomieniowej. Pakiet SDK aplikacji
nie może dodawać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to rzeczywisty punkt wejścia skryptu; zmienne środowiskowe, commit
Git HEAD z kopii roboczej ani wersja pakietu nie stanowią zamiennika. Obiekty
DTO po stronie przeglądarki mogą korzystać z `ArtifactIdentity`,
`assertArtifactIdentity` oraz `parseArtifactIdentity` z pakietu
`@omnitron-dev/omnitron/runtime/identity` bez importowania interfejsów API
systemu plików ani procesów. Parsowanie sprawdza poprawność sześciu pól
tożsamości; nie dopuszcza artefaktu ani nie dowodzi, że wywołujący przekazał
prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pobierania danych (ingestion) z tym
kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej
sesji na dalszych etapach przetwarzania. Nie nadpisuj etykiet historycznych
wierszy ani komunikatów innego producenta informacją o bieżącym środowisku
uruchomieniowym agregatora. Brakujące dowody historyczne pozostawiaj jawnie
oznaczone jako nieobecne.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego (headless) punktu wejścia
`@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany
manifest lub natywne artefakty. Wypełnij nowy katalog przygotowawczy (staging)
zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem własnego
manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Moduł zapisujący
archiwum obsługuje ponadto wewnętrzne dowiązania względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania kończą pracę jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
decyduje o tym, jak kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru roboczego.
  Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza oryginalne archiwa
  względem skrótów SHA-512 z pliku blokady, weryfikuje ich wspólny commit źródłowy
  i sprawdza zainstalowane pliki pakietów. Sąsiednia kopia robocza Omnitron nie jest
  potrzebna. Archiwa muszą zawierać pełny identyfikator `gitHead`; starsze pakiety
  pozbawione tego dowodu nie pozwalają ustalić swojego commita frameworka. Poświadczenia
  rejestru należą do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać lokalne archiwa tar
  frameworka w Git. Podaj dokładny commit źródłowy za pomocą `--omni-commit <sha>`.
  Moduł budujący wydania niezależnie buduje ten commit z wybranego źródła, porównuje
  zawartość pakietów z archiwami, sprawdza ich skróty SHA-512 z pliku blokady i weryfikuje
  zainstalowane pliki pakietów. Żaden dostawca hostingu ani nazwa gałęzi nie są wymagane.
  Manifest zapisany przez projekt korzystający z pakietu nie może samodzielnie potwierdzić
  jego pochodzenia.
- **Dowiązana kopia robocza.** Na potrzeby rozwijania frameworka skieruj dowiązania obszaru
  roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje dowiązane pakiety z jej
  czystego klonu. Mieszanie dowiązanych pakietów frameworka z pakietami z rejestru powoduje
  niepowodzenie budowania.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie dobiegło końca; nie oznacza to, że wydanie przeszło
kontrole. CLI i Console interpretują te same zapisane wyniki bramek i artefaktów. Polecenie
`release build` kończy się kodem **0** wyłącznie wtedy, gdy każda zapisana kontrola zakończyła
się powodzeniem i żaden artefakt nie zawiódł, kodem **1** w przypadku błędu kontroli lub
artefaktu oraz kodem **2**, gdy brakuje kontroli lub nie zostały one ukończone (w tym przy
użyciu `--skip-gates`, po przekroczeniu limitu czasu lub wymuszonym zakończeniu kontroli).
Niepowodzenie ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały oraz wcześniejsze
wyjątki budowania zachowują swoje standardowe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone niepowodzeniem, wyświetla konkretną
przyczynę związaną z bramką lub artefaktem oraz zachowuje identyfikator wydania, manifest,
logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne kontrole budowania nie
upoważniają do wdrożenia: weryfikacja dopuszczenia miejsca docelowego, źródła, środowiska
uruchomieniowego, roli i cyklu życia nadal przebiega podczas wyboru wydania.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to odrębne kwestie. Omnitron korzysta z Git zamiast API
dostawcy hostingu do sprawdzania historii źródeł. GitHub, GitLab, serwery prywatne, serwery
lustrzane i lokalne repozytoria korzystają z tego samego kontraktu. Repozytorium oficjalnego
pakietu jest wartością domyślną dostarczaną przez jego metadane, a nie wymaganiem platformy.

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

Pole `repository` wskazuje faktyczne źródło SDK. Pole `ref` jest opcjonalne: pełna referencja
`refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi, a pełna `refs/tags/...`
wymaga zgodności z tym tagiem. Jego pominięcie nie oznacza gałęzi `main`. Konfiguracja jest
odczytywana z wybranego commita projektu. Wybór przebiega w jednej ustalonej kolejności:
nadpisanie dla danego budowania, zatwierdzone pole `omnitron.framework`, a następnie metadane
repozytorium przypiętego w pliku blokady pakietu frameworka. Starsze pakiety bez metadanych
repozytorium używają repozytorium zadeklarowanego przez pakiet budujący. Praca z dowiązaną
kopią roboczą korzysta z tej kopii, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast po cichu wybierać inne źródło.

Świadome nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Przez Console lub RPC wybór innego repozytorium SDK albo przekazanie dowolnego niepustego
nadpisania zmiennych środowiskowych wymaga aktualnej sesji administratora oraz trwałego zapisu
zamiaru w dzienniku audytu przed rozpoczęciem budowania. Skrypty źródłowe i ustawienia
środowiskowe dla Git, menedżerów pakietów lub interpreterów mogą uruchamiać kod jako
użytkownik systemu operacyjnego kontrolera. Audyt zapisuje wyłącznie nazwy zmiennych
środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych nie stanowi
nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty przy użyciu zatwierdzonych
ustawień źródła i istniejącego środowiska kontrolera. Lokalne CLI działa z dotychczasowymi
uprawnieniami wywołującego je użytkownika systemu operacyjnego; walidacja środowiska nadal
obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą czystej
funkcji `parseFrameworkSource` z `@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt
`FrameworkSource` oraz odrzuca nieznane pola, niejednoznaczne referencje i poświadczenia;
nie pobiera kodu ani nie nadaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło SDK**. Zwykłe
budowania nie wymagają dodatkowych pól. CLI i Console zgłaszają wybrane repozytorium,
referencję i dokładny commit w postępie budowania. Nadpisania są zapisywane wraz z żądaniem
budowania, a wynikowy manifest zachowuje rozwiązane repozytorium, dokładny commit i ewentualną
wymaganą referencję. Console wyłącza możliwość nadpisywania bez aktualnych uprawnień
administratora albo gdy starszy kontroler nie zgłasza jej obsługi; takie kontrolery zachowują
swoje dotychczasowe zachowanie przy wyborze źródła. Poświadczenia muszą pozostać w agencie
SSH lub narzędziu credential helper systemu Git; adresy URL zawierające hasła lub tokeny
HTTP są odrzucane przed zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta HTTP
narzędzia pnpm. Czysty, wybrany obszar roboczy dostarcza pliki `pnpm-workspace.yaml` i
`.npmrc`; konfiguracja użytkownika dostarcza poświadczenia, w tym przeznaczone wyłącznie dla
użytkownika polecenia `tokenHelper`. Rejestry zakresów, opcje TLS i proxy podlegają tym samym
zasadom pierwszeństwa co zamrożona instalacja. Weryfikacja pobrania nigdy nie wykonuje hooków
cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty muszą być zgodne z
zatwierdzonym skrótem SHA-512, zanim ich zawartość posłuży do ustalenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub obiektów Git,
takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł odrzuca takie nadpisania,
ponieważ mogą one zmienić to, które repozytorium jest sprawdzane. Wykonawca wydań dziedziczy
zastane klucze środowiska. Wewnętrzne żądanie do rejestru wymagające usunięcia klucza jest
odrzucane przed uruchomieniem workera; częściowe środowisko nie jest traktowane jako
odizolowane środowisko procesu. Narzędzia credential helper dla Git oraz konfiguracja SSH
pozostają dostępne.

### Budowanie z lokalnych źródeł {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit; do sklonowania
tych lokalnych danych wejściowych nie jest wymagany dostępny serwis hostingu projektu.
Jawnie wskaż lokalne repozytorium SDK, gdy jego commit jest dostępny wyłącznie na maszynie
budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Moduł budujący nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz zadeklarowane
bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane zależności lub dostępny
rejestr; wybór lokalnego Git nie sprawia, że brakujące pakiety staną się dostępne. Na potrzeby
budowania całkowicie offline przygotuj wcześniej te zależności oraz wszelkie dane testowe
(fixtures) bramek.

Publikacja źródła jest odrębną obserwacją z czasu budowania. Lokalne repozytorium może
stanowić prawidłowe dane wejściowe budowania, nawet jeśli nie zostało opublikowane zdalnie.
Awaria sieci lub niedostępność historii przodków daje stan **niezweryfikowany**, a nie dowód
na to, że commit nie został opublikowany. Same gałęzie zdalnego śledzenia zapisane w pamięci
podręcznej nie potwierdzają publikacji. Zasada `release.requireOnRemote` stosu decyduje o
tym, czy do wdrożenia wymagana jest potwierdzona publikacja zdalna. Gdy zostanie pominięta
lub ma wartość `false`, publikacja nie jest warunkiem wstępnym; wydanie musi jednak nadal
spełniać wszystkie pozostałe wymagania. Jawna wartość `true` pozostaje egzekwowana, także w
przypadku importowanych producentów. Nadpisania źródła nie pomijają bramek, sprawdzania sum
kontrolnych ani tej zasady. Stany te nigdy nie wskazują, gdzie działa aplikacja. Praca
offline wymaga ponadto, aby wybrane źródła, zależności i zadeklarowane bramki były dostępne
w danym środowisku.

W Console sekcja **Wydania → Zbudowano przy użyciu** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi `--json` w
CLI, aby sprawdzić zapisane wersje npm i skróty integralności. Na zdalnym stosie wydanie z
rejestru wymaga zweryfikowanego właściciela wykonania i zgodnego środowiska docelowego Node.
Jego SDK aplikacji pozostaje dokładnym spakowanym grafem wskazanym przez producenta; nie musi
dzielić commita SDK właściciela. Sama aktualizacja backendu może pozostawić starszego
właściciela odpowiedzialnego za aplikacje.

Dopuszczenie wydania pozyskuje natywne dowody za pośrednictwem tych samych zarejestrowanych
poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego Netron co instalacja. Nie
wnioskuje o zgodności na podstawie publicznej wersji demona ani nie wymaga, aby aplikacja
korzystała z SDK kontrolera. Obecna zdalna sonda zarządzanego właściciela obsługuje instalacje
Linux z systemd; instalacja lokalna weryfikuje swojego rezydującego właściciela oraz natywny
plik wykonywalny na lokalnym hoście. Zmiana właściciela lub przyznanego kontrolerowi
uprawnienia unieważnia dowód. Niedostępny właściciel, niekompletne środowisko docelowe lub
sprzężony demon skutkują odmową przed jakąkolwiek migracją lub restartem aplikacji. Usuń
wskazany problem i powtórz sprawdzenie wydania; zmiana znacznika budowania nie potwierdza
zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. W przypadku dowiązanych źródeł parametr
`--omni-commit` wybiera rewizję. W przypadku pakietów z rejestru sprawdza on dokładny commit
już przypięty przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza paczkę statyczną dla środowiska bramy tego stosu. Wdrożenie
zachowuje katalogi budowania zamontowane przez uruchomione i zatrzymane bramy, w tym starsze
bramy montujące budowanie bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie
wskazuje innego budowania: pierwotne montowanie pozostaje chronione przed czyszczeniem
wynikającym z polityki retencji. Istniejące karty przeglądarki zachowują dostęp do swoich
zasobów z haszem zawartości po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony budowania po zakończeniu z powodzeniem. Flaga
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego wydania
odpowiedniego dla stosu, który ich wymaga.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania, zadeklaruj nazwy
ich skryptów w pliku `package.json` obszaru roboczego. Na przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy oba skrypty istnieją. Każdy z nich jest uruchamiany po kolei przez `pnpm run` z własnym
limitem czasu dla danej bramki (liczba całkowita minut z zakresu `1..1440`; niewymienione
bramki mają domyślny limit `120` minut, a każdy wynik `GateOutcome` zapisuje `timeoutMs`).
Nieznane nazwy bramek lub limity czasu spoza zakresu powodują błąd zarówno podczas podglądu,
jak i budowania, a moduł budujący przed każdą bramką ponownie weryfikuje przypiętą w Git
politykę bramek oraz treść skryptów. Skrypt zakończony błędem lub przerwany pozostawia każdą
kolejną bramkę oznaczoną jako `not-run`. Stosuj jedną definicję bramek na obszar roboczy.
Projekt dostarczający jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz `scripts/gates.mjs`
nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest opisuje to, co
zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął stos.

## Co jest zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt obejmuje wiele stosów. Wydanie to zapisana kompilacja, którą można wdrożyć na kilku stosach; jej zbudowanie ani pobranie nie uruchamia żadnych aplikacji. Traktuj te obserwacje osobno:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zapisane wdrożenie | Najnowszy rekord audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i w jakim momencie |
| Migawka publikacji Git | Zapisany wynik publikacji źródeł w momencie kompilacji; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz **Releases**. Sekcja **Deployment state** zawiera listę jego stosów, ich rozmieszczenie, liczbę uruchomionych i skonfigurowanych aplikacji oraz ostatnie zapisane wdrożenie. Ten sam widok pojawia się w szczegółach wydania i stosu. Odnośniki do stosów i wydań łączą te widoki. Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego filtra projektu. Nie jest to liczba aktywnych wdrożeń. Oznaczenie **High host load** wskazuje, że w momencie zakończenia kontroli pięciominutowa średnia obciążenia hosta budującego przekraczała liczbę jego rdzeni CPU; wyniki bramek pozostają osobne.

Na przykład `dev: stopped, Apps 0/6` i `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie obok `test` nie dowodzi, że procesy te po późniejszych aktualizacjach nadal korzystają z tej kompilacji. Zaktualizowani właściciele procesów przekazują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, SHA-256 oryginalnego manifestu, SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są dołączane do każdej obserwacji procesu. Console wyświetla **Launch release verified** wyłącznie wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące instancje równorzędne, stare wersje właścicieli procesów, sprzeczne manifesty i mieszane wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt dopuszczony przy uruchomieniu; nie sprawdza ono w sposób ciągły kodu już załadowanego do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostaje w stanie nieznanym, a nie zatrzymanym czy pustym. Potwierdzenia uruchomienia ufają węzłowi, właścicielowi procesu i lokalnemu systemowi plików; nie są podpisanymi zdalnymi atestacjami chroniącymi przed przejętym hostem ani innym procesem działającym z uprawnieniami tego samego użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie od `launchId` w potwierdzeniu. Wspólny czytnik wymaga ich zgodności, gdy właściciel przekazuje wartość generation. Obejmuje to wątki robocze, pule procesów oraz aplikacje składające się wyłącznie z procesów roboczych bez jednego głównego PID; `pid: null` nie oznacza zatrzymania takiej aplikacji. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna podmiana powtarza pierwotną weryfikację pliku wykonywalnego i środowiska programu ładującego przed uruchomieniem nowego procesu. Gdy skład grupy się ustabilizuje, właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne, aktywne procesy potomne nadzorcy oraz procesy robocze puli zaobserwowane przez cały czas tego sprawdzania. Zmieniony plik, nieudane dopuszczenie, brakujący proces roboczy lub równoczesne zatrzymanie pozostawiają przyczynę jawnie oznaczoną jako **niezgłoszoną**. Normalny recykling procesów roboczych może więc odzyskać zweryfikowane potwierdzenie bez restartu całej aplikacji. Częściowo ukończona zmiana rozmiaru może potwierdzić faktyczny skład; gotowość i żądana liczba procesów roboczych pozostają osobnymi obserwacjami.

Nieaktualna lub nieprawidłowo sformatowana wartość generation nie może zostać uratowana przez dodatni PID. Starsi właściciele procesów bez wartości generation zachowują odczyt oparty na PID; aplikacje bez głównego PID pozostają **niezgłoszone**, dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja backendu nie może wytworzyć tego brakującego dowodu. W stosach rozproszonych każda fizyczna replika ma własną wartość generation i własne potwierdzenie; wiersz zbiorczy nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Format JSON rozdziela `inventory`, `history` oraz przypisane do każdego stosu pole `runningRelease`. Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zgodności i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj przycisku **Inspect installed files** w wierszu Deployment state danego stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu dostępna dla użytkowników z rolą przeglądającego; nigdy nie uruchamia się podczas odpytywania statusu i nigdy nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu uruchomienia i punktu wejścia, a następnie oblicza skróty zachowanych archiwów oraz bieżącego pliku rozruchowego (bootstrap). Kontroler porównuje SHA-256 archiwum **oraz liczbę bajtów** z każdym pasującym manifestem projektu.

Wynik oddziela zachowane wydanie bazowe od modyfikacji w instalacji. Zmieniony plik rozruchowy lub inna zgłoszona kompilacja frameworka oznacza stan **zmodyfikowany**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny plik rozruchowy to jedynie częściowe sprawdzenie instalacji; pozostałe pliki i załadowana pamięć nie zostały zweryfikowane. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu i zmiany zachodzące podczas inspekcji pozostają jawnie widoczne, zamiast dawać fałszywe dopasowanie. JSON dodaje osobną kolekcję `installed` bez modyfikowania `runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja również kończą się kodem wyjścia `2`.

Inspekcja jest ograniczona: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum i 2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund. Stos kontroluje maksymalnie 16 węzłów przy czterech równoczesnych żądaniach i raportuje wszystkie węzły pominięte z powodu przekroczenia budżetu czasu. Większe instalacje lub brakujące źródła wymagają osobnej analizy integralności. Od użytkownika z rolą przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **History: test** oznacza zapisane wdrożenie. **Git: publication recorded** oznacza, że manifest odnotował pozytywny wynik publikacji źródeł. **Git: unpublished source** oznacza wynik negatywny, w tym źródło jawnie lokalne. **Git: unverified** oznacza, że narzędzie budujące nie mogło ustalić statusu publikacji. Etykiety te opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, status wysyłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację opartą na zdalnych referencjach śledzących, wykonaną przez ich narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, wykonaj ponowną kompilację. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani operacji wycofywania (rollback).

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; dodatkowa rejestracja projektu nie jest wymagana.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje `readReleaseDeploymentState`, `stackDeploymentHistory` i `readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API stosów i audytu bez przydzielania zasobów, uruchamiania, zatrzymywania ani wdrażania czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Do lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są rozwiązywane względem przestrzeni roboczej odbiorcy w profilu deweloperskim, również dla zależności przechodnich. Użyj `omnitron sdk registry` dla opublikowanych pakietów albo `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalna paczka przenosi pakiety przestrzeni roboczej i lokalne nadpisania archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz SHA-256 w `BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące archiwum lub archiwum położone na zewnątrz źródłowej przestrzeni roboczej kończy kompilację błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie weryfikowana przed ukończeniem paczki; zmiana archiwum w trakcie pakowania przerywa kompilację błędem. Zawartość archiwum, konfiguracja rozwiązywania zależności i pliki lockfile również uczestniczą w pamięci podręcznej kompilacji aplikacji, w tym przy podmianach tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co zależności przechodnie. Nadpisania wersji z rejestru również są zachowywane. Pliki binarne specyficzne dla platformy są instalowane na maszynie docelowej; drzewo `node_modules` z macOS nigdy nie jest kopiowane na system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik lockfile, usuń lokalne nadpisanie archiwum i przed wdrożeniem zweryfikuj czystą instalację.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowana publikacja, tag dystrybucyjny i archiwum tarball gotowe do pobrania mogą stać się widoczne w różnym czasie. Pobieraj pakiet według nazwy i dokładnej wersji z czystej pamięci podręcznej, aby użyć tego samego indeksu co podczas instalacji. Jeśli ten odczyt zwróci `ETARGET` po zaakceptowaniu przesłania przez npm, zachowaj oryginalne potwierdzenie i ponów odczyt, gdy indeks rejestru się zaktualizuje.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.10'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów z wartością integralności z rejestru i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna, zaktualizuj wspólnie manifesty i plik lockfile. Ogranicz każdy wyjątek dotyczący minimalnego wieku wydania do dokładnej, zweryfikowanej wersji pakietu. Wykonaj dwie kompilacje z osobnych, czystych kopii roboczych z użyciem tego samego pliku wykonywalnego Node, tej samej wersji pnpm oraz tego samego celu. Porównaj środowisko uruchomieniowe, archiwa aplikacji i zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego. Aktywne wpisy wydań nadal odnoszą się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Deployments** w przestrzeni roboczej projektu albo uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do przydzielania zasobów i dostarczania plików na jego węzłach. Rozwiń **Transfer details**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host i nazwę aplikacji mają osobne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może przekazywać raporty bez tożsamości przestrzeni roboczej. Console udostępnia je za osobnym, jawnym elementem sterującym. Użyj **Audit**, aby sprawdzić zapisane uruchomienia, oraz **Releases**, aby zweryfikować, który artefakt załadował dany proces.

## Walidacja powiązanych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron. Narzędzie budujące wydania odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacji mogą skorzystać z tej samej walidacji poprzez dostępny wyłącznie w Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów głównych źródeł, cele niebędące przestrzeniami roboczymi oraz układy wykraczające poza odizolowany katalog kompilacji. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią roboczą. Nie zastępuj tej walidacji dozwoloną liczbą dowiązań: dodanie modułu frameworka nie zmienia tego, czy dany układ jest odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie budowania nie dowodzi, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przenosi sondy należące do samego wydania na węzeł stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zapisany błąd sondy pozostaje
błędem; przechowanie wyniku nie zamienia go w bramkę zakończoną powodzeniem.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego poświadczenia
w sejfie. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Polecenie pobrania (pull) weryfikuje otrzymane wydanie, zanim udostępni je lokalnie.
Flaga `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` nadpisuje obiekty
po wykryciu uszkodzenia magazynu; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik (bucket) S3 może obsługiwać maszyny budujące na różnych hostach. Użyj jego punktu końcowego HTTPS, gdy maszyny budujące mają do niego bezpośredni dostęp. Dla usługi MinIO powiązanej z pętlą zwrotną (loopback) skonfiguruj maszynę budującą na hoście pamięci masowej z lokalnym punktem końcowym. Na pozostałych maszynach budujących dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa narzędzia Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH poprzez rejestrację węzła lub inny zaufany kanał. Klucz S3 kontroluje dostęp niezależnie. Ogranicz klucz zapisujący do obiektów danego projektu, a kluczom do odczytu nadaj wyłącznie uprawnienia potrzebne do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` albo otwórz **Releases → Build a release** (Wydania → Zbuduj wydanie), aby sprawdzić skonfigurowane miejsce docelowe. To sprawdzenie odczytuje konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują na osobne usługi, chyba że skonfigurowano odpowiednią trasę. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wydawaj niezależne poświadczenia zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego konsumentów. Przyznaj kluczom zapisującym uprawnienia do warunkowych operacji PUT i GET na obiektach ich projektu. Tożsamość administracyjną przechowuj na hoście pamięci masowej. Zweryfikuj dostęp na syntetycznym wydaniu przed przypisaniem roboczego profilu. Klucz tylko do odczytu nie może zapisywać, maszyna budująca nie może zapisywać do prefiksu innego projektu, a anonimowe żądanie GET dla znanego indeksu musi zakończyć się niepowodzeniem. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać opcji `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Uniksa i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i upewnij się, że autoryzowane klucze publiczne są czytelne dla tego konta. Potwierdź efektywną politykę za pomocą `sshd -T -C` i przetestuj dozwolone oraz odrzucane miejsce docelowe. Poświadczenia SSH oraz S3 przechowuj w sejfach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Archiwalny obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisaną sekcją końcową (unsigned-trailer) w warunkach opisanych w biuletynie producenta. Odizolowany zasobnik i prywatna sieć nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odzyskiwania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune raportuje, co zostałoby usunięte. Zastosowane czyszczenie chroni
wydania wskazane przez najnowsze rekordy wdrożeń. Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma identyfikatora, standardowe czyszczenie odmawia działania. Ta
ochrona nie poświadcza bieżącej tożsamości procesu; jawnie zachowuj artefakty
do odzyskiwania i zbadaj wdrożenia wykonane poza standardowym mechanizmem przed ich usunięciem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
musi pozostać zgodna z bieżącym schematem danych. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji i narzędzia obsługi kont należą do repozytorium
aplikacji. Omnitron dostarcza transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi od nazwy projektu wpisanej do rejestru, zapisanej wielkimi literami z zamianą znaków interpunkcyjnych
na podkreślenia. Wartości wykorzystują rzeczywisty prefiks kontenerów stosu. Projekt
o nazwie `sample` otrzymuje więc `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z modułu `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera/CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól,
aby demon przechowywał poświadczenia transportowe w swoim sejfie. Standardowe potoki CLI i Console
pozostają właściwym interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Pipeline może zakończyć się powodzeniem po samym przygotowaniu (stagingu) buildu. Aby określić, czy
aktywował również zamierzoną aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze z modułu
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję i skrót artefaktu. Węzeł musi odpowiadać temu krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory przebiegu i Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Przebieg sparametryzowany nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia przebiegu i pojedynczego kroku Xec, kodu wyjścia równego zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` na dwóch pierwszych wynikach wyszukiwania o ograniczonym zakresie (scoped discovery).
Odrzuca niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić bieżący stan procesu, zapoznaj się z sekcją
[działające wydanie](#understand-what-is-built-and-what-is-running).

## Zestawienie poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlanie listy artefaktów kontrolera i zapisanej historii wdrożeń |
| `omnitron release status <project>` | Obserwacja rozmieszczenia stosu, stanu procesów oraz oddzielnej historii wdrożeń |
| `omnitron release show <id>` | Podgląd commitów, bramek i artefaktów |
| `omnitron release attest <id>` | Zapisywanie wyników sond dla stosu |
| `omnitron release push <id>` | Wysyłanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobieranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub zastosowanie polityki retencji |

Użyj `--help` przy dowolnym poleceniu, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji wykorzystuje osobny katalog identyfikowany na
podstawie wersji pakietu i skrótu (digest) artefaktu. Ponowna instalacja tej
samej wersji pakietu nie czyści aktualnie działającego katalogu. Nieudany
transfer, błąd walidacji archiwum lub niezaliczona weryfikacja celu pozostawiają
istniejące pliki aplikacji bez zmian. Zweryfikowane wydania (checked releases)
nigdy nie doinstalowują pakietów po dotarciu na węzeł. Jawna, starsza ścieżka
pakietu deweloperskiego ma własne kontrole instalacji i silnika uruchomieniowego;
nie stanowi ona trybu awaryjnego dla odrzuconego wydania zweryfikowanego.

Potwierdzenie instalacji (installation receipt) zapisuje niezmieniony zestaw SDK
aplikacji i jej zawartość, tożsamości producenta i konsumenta, dokładny cel
uruchomieniowy oraz powiązanie z fizycznym właścicielem. Ponowne użycie
potwierdzenia innego właściciela zostaje odrzucone, nawet jeśli bajty SDK się
zgadzają. Etap przygotowania nie ewaluuje modułu aplikacji. Zainstalowany wpis
musi przejść weryfikację swojego potwierdzenia przed introspekcją startową lub
wykonaniem skryptów; brakujące albo zmodyfikowane potwierdzenie nie może po
cichu zamienić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą się pomyślnie zainstalować i zmigrować przed opublikowaniem nowych definicji startowych. Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostaje aktywowany. Wcześniejsze udane migracje mogły już jednak zostać zatwierdzone — nie jest to transakcja obejmująca wiele baz danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematów oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta (host-upgrade contract), zachowując jego hooki, oraz zapisuje prywatne pliki startowe przez atomową podmianę plików. Prywatna migawka rejestracji na węźle pozwala przywrócić poprzednią konfigurację po błędzie publikacji lub rejestracji. Publikacja wieloplikowa może zostać przerwana; kontrola wstępna (preflight) aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane — sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającego repozytorium {#published-source}

Załóżmy, że czysty, wpisany do rejestru checkout musi pozostać na rewizji A,
podczas gdy jego opublikowana gałąź jest już gotowa na rewizję B. Na potrzeby
pojedynczej operacji `xec update stack-auto` umieść obiekt `publishedSource` w
sekcji `builder` w osobnym, prywatnym pliku polityki. Przyjmuje on dokładnie
trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny SHA rewizji A. Przełączona gałąź, jej lokalna referencja oraz HEAD muszą się zgadzać. |
| `commit` | Pełny SHA rewizji B, innego commita wywodzącego się z A. Lokalna referencja śledząca zdalną gałąź oraz gałąź ogłaszana przez zdalne repozytorium muszą wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 (małymi literami) zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć dokładnie jeden adres fetch i identyczny adres push. |

Węzeł wydający (issuer) buduje czystą migawkę ze zweryfikowanej referencji
śledzącej, pozostawiając wpisany do rejestru checkout i jego zależności bez
zmian. Zmiana którejkolwiek z rewizji lub zdalnego repozytorium przed wysyłką
blokuje aktualizację. Zachowaj tę samą politykę podczas przeglądu,
przygotowania, aktywacji oraz uzgadniania stanu po utraconej odpowiedzi.
Późniejsza zmiana gałęzi nie powie ci, czy wysłana operacja została wykonana.
Zanim podejmiesz kolejną decyzję, sprawdź jej potwierdzenie.

Ten tryb wyklucza opcję `--watch`. Pomiń `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu (handoff) osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Selektywne testy, budowanie na węźle wydającym i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie testów selektywnych:** przed rozpoczęciem budowania
  możesz podejrzeć, jakie bramki testowe zostaną uruchomione dla przypiętej
  rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego parametru `--test-scope <digest>` wiąże budowanie
  dokładnie z tym wyborem; pamiętaj, że płytkie klony bez historii dla
  `--test-base` nie pozwalają udowodnić zbioru zmienionych obszarów). Projekty
  implementujące bramki selektywne udostępniają `scripts/gates.mjs --only=...`.
  Stosy importujące artefakty producenta mogą dodatkowo egzekwować
  `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Budowanie na węźle wydającym i pakiety rejestru offline:** zleć budowanie
  wydania węzłowi wydającemu włączonemu do rejestru poleceniem
  `omnitron release build ... --issuer <node-id> --run-id <uuid>` (lub sprawdź
  plan budowania poleceniem
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  Dla budowań na węźle wydającym Linux x64 bez dostępu do aktywnego rejestru
  przekaż zweryfikowane lustro offline przez
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:** funkcja
  `inspectReleaseArtifact` weryfikuje zarówno
  `subtree: { directory, manifestSha256, artifactSha256 }` dla statycznych
  kompilacji webowych, jak i
  `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja lokalnie osadzonego SDK (vendored) i przygotowanie wycofania:**
  osadź czystą rewizję Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` i
  przejmij ją za pomocą
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru
  przygotuj jego migawkę do wycofania poleceniem
  `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Niezmienne pule statycznych zasobów {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty
przeglądarki w trakcie wdrożenia frontendu, zachowuj wcześniejsze zasoby z
hashami w niezmiennej puli zasobów hosta w katalogu
`/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest
SHA-256 obejmujący cały katalog. Publikacja odrzuca kolizje adresów URL z różną
zawartością bajtową, zapisuje trwały manifest oczekujący na potrzeby odzyskiwania
po awarii i zwraca prawdziwe odpowiedzi `404` z nagłówkiem
`Cache-Control: no-store` dla brakujących zasobów (nigdy nie stosując fallbacku
do HTML aplikacji SPA). Skrypty wdrożeniowe po stronie serwera mogą korzystać z
`RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela),
`immutableAssetsRoot(owner)` oraz `publishLocalAssets` z pakietu
`@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy w trakcie obsługi ruchu przez starą wersję {#prepare-gateway}

W przypadku bramy bezpośredniej (direct gateway) zażądaj wstępnego
przygotowania (stagingu) podczas **pierwszego** dostarczenia plików (Files). Z
poziomu zbudowanego repozytorium kontrolera z przejrzaną polityką aplikacji
zatrzymaj się na etapie przygotowania, aby zweryfikować wynik przed
przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy pierwotna witryna nadal
obsługuje ruch. Istniejące przygotowanie zachowuje swoje pierwotne dane
wejściowe. Podczas aktywacji przejście `preserve` sprawdza działającą
infrastrukturę oraz przejrzane drzewa źródłowe i docelowe. Powrót weryfikuje
również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, oba węzły muszą
obsługiwać opcję `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway`
przy pierwszym przygotowaniu. W zamontowanym drzewie może zmienić się tylko
jeden zwykły plik `lua/<name>.lua` z uprawnieniami `0644`. Katalog musi
pozostać zamontowany w trybie tylko do odczytu w tym samym kontenerze bramy.

Podczas utrzymywanego zatrzymania (retained stop) odbiorca weryfikuje
zamontowane bajty, testuje konfigurację i zezwala na jedno przeładowanie po
pomyślnej walidacji. Musi zaobserwować stabilne procesy robocze (workery) nowej
puli pod tym samym procesem głównym (master). Jeśli zabraknie odpowiedzi albo
procesy robocze ulegną dryfowi, zachowaj obie kompilacje, zapis zatrzymania i
dziennik odbiorcy. Uzgodnij stan operacji przed podjęciem kolejnego działania.
Nie powtarzaj przeładowania.

Jeśli przesłanie danych dla bramy bezpośredniej zostanie odrzucone przed
publikacją, odbierające CLI kończy działanie z błędem `GATEWAY_UPLOAD_REFUSED`
i zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani
działających aplikacji. Zarówno kontroler, jak i odbierające CLI mogą
zweryfikować pojedynczą ponowną próbę dotyczącą wyłącznie plików statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponownej próby pomiń opcje `--stage-direct-gateway` oraz
`--stage-gateway-lua`; Xec odtwarza pierwotne dane wejściowe stagingu z
dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie, oba
zainstalowane drzewa aplikacji u odbiorcy, aktywny selektor oraz dowód
odrzucenia (protokół 1 sprawdza pojedyncze, nienaruszone odrzucone przesłanie
zgodne co do rozmiaru archiwum i SHA-256; protokół 2 weryfikuje typowaną pieczęć
odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo plików statycznych bez
ponownej instalacji aplikacji, przełączania selektora ani przeładowywania bramy.

W przypadku lokalnego stosu z drzewa roboczego z zachowanymi kontenerami
zapoznaj się z opisem polecenia
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby
zweryfikować i poświadczyć jedną lokalną zmianę pliku `lua/*.lua` względem
commitów Git oraz aktualnie zamontowanych plików. Po zimnym starcie na
wyłączonym lokalnym stosie bez aktywnego monitora infrastruktury najpierw
przejrzyj zachowane kontenery poleceniem
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (które
ustawia `coldGateway: true` i wymaga jawnego `--review <digest>`, aby zapisać
`retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy utrzymuje aplikacje w stanie zatrzymania
(`savedStart: null`, `launch: "separate-review-required"`) i nie autoryzuje
uruchomienia, aktualizacji SDK, kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła albo `--local` i przekaż
`--request` wraz z właścicielem oraz przypiętymi inwentarzami źródeł.
Potwierdzenie raportuje pliki dodane oraz ponownie użyte. Dzięki temu stare
chunki z hashami pozostają dostępne dla przeglądarek po przełączeniu.

Protokół wdrożeniowy wykorzystuje ukryte polecenia odbiorcy uruchamiane na
koncie serwisowym włączonym do rejestru, z prywatnymi deskryptorami archiwów o
uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz
weryfikacją tożsamości deskryptora przed publikacją:
`omnitron fleet verify-published` sprawdza oba zainstalowane drzewa aplikacji i
dowód właściciela, `omnitron fleet probe-static` kontroluje konto serwisowe
oraz prywatny katalog blokad, `omnitron fleet receive-static` odbiera
strumieniowo i waliduje archiwum ze stdin, `omnitron fleet review-static`
odczytuje dowód odrzucenia w trybie tylko do odczytu,
`omnitron fleet select-static` sprawdza lub przełącza bezpośredni selektor, a
`omnitron fleet gateway-operation` obsługuje zatwierdzoną publikację. Zamiast
wywoływać te procesy robocze ręcznie, uruchamiaj przejrzany przepływ
wdrożeniowy. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/HOST-UPGRADES.md).

W przypadku addytywnych migracji PostgreSQL wymagających wstępnego
przygotowania kompatybilnego wydania powrotnego dla tego samego SDK
(`xec recovery-handlers`), weryfikacji historycznych programów migracyjnych z
rejestru (`reviewRegistryCliRelease`) oraz koordynacji właściciela danych
PostgreSQL włączonego do rejestru (`xec migrate-release`) zobacz
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktywnie obsługiwany inwentarz z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań przerywają kontrolę wstępną (preflight) jeszcze przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona (fork) jest przechwytywany i ponownie używany podczas kontrolowanego restartu bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu działania muszą przejść testy zdrowia specyficzne dla aplikacji.

Nowe węzły bez zainstalowanego środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź kompatybilność aplikacji z silnikiem i użyj jawnie ograniczonej konfiguracji środowiska uruchomieniowego lub nadzorcy (supervisora), gdy aktualizujesz host uruchamiający także inne oprogramowanie.
