---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "e028a816d5103a3f"
---

# Wydania i weryfikacja {#releases-and-verification}

Polecenie `omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** i **commit Omnitron** użyte do zbudowania jego
aplikacji. Proces budowania działa w czystych klonach i zapisuje swoje bramki
weryfikacyjne, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojego obszaru roboczego. Zapewnij środowisku budowania osobne konto tylko do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź dokładne wersje platformy w katalogu pnpm oraz wynikowy plik lockfile
z rejestru. Jeśli masz lokalną kopię roboczą frameworka, `omnitron sdk init`
przygotuje niewielki hook pnpm dla repozytorium konsumenta. Zatwierdź ten hook
i jego zaktualizowany plik lockfile. Przed przełączeniem zainstalowanych zależności
zatrzymaj aplikacje uruchomione z drzewa roboczego. Z poziomu obszaru roboczego
konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie
we wszystkich modułach importujących w obszarze roboczym. Prywatny profil w katalogu
`.omnitron/dev-sdk` dostarcza lokalne nadpisania i blokadę pnpm dla zwykłych
instalacji, poleceń testowych oraz środowisk IDE. Pozostaw polecenie uruchomione
podczas edycji platformy. Monitoruje ono zmiany w kodzie źródłowym, czeka na
pomyślne zakończenie kompilacji, a następnie odświeża aktywne aplikacje objęte
zmianami, które mają włączoną politykę obserwowania we wskazanym stosie lokalnym.
Frontend Vite może serwować zbudowane moduły wybranych pakietów przez swoją
standardową ścieżkę HMR. Pomiń `--stack`, aby samodzielnie zarządzać
przeładowaniem aplikacji. Użyj `--no-watch`, aby zainstalować profil osobno.
Wznów pracę poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór pozostaje
aktywny, ale obserwator jest procesem pierwszoplanowym i kończy pracę po
zakończeniu tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz pliki
wyjściowe kompilacji w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna
od kopii zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover`
przywrócić dokładnie poprzednie bajty SDK bez ponownego budowania ani kolejnego
rozwiązywania zależności. Umieść pamięć podręczną na wolumenie deweloperskim
z odpowiednią ilością miejsca na zgłoszony rozmiar zachowywanych bajtów.
Jawna jednorazowa odbudowa lub zrecenzowane uruchomienie również zapisują kopię
odzyskiwania, gdy dany wybór jest już aktywny. Trafienie w pamięć podręczną Turbo
nadal może zastąpić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy
oraz czas trwania zakończonej fazy wraz z łącznym czasem wykonania.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie (retention) kopiuje je i
sprawdza utworzone kopie. Weryfikacja ponownie sprawdza oryginalne pliki i
zapisuje dowód odzyskiwania. Zgłaszana liczba MiB obejmuje zależności oraz
wygenerowane pliki wyjściowe.

Odczyty plików, kontrole wejść, wyliczanie skrótów potwierdzeń, weryfikacja
archiwów oraz niezależne kopie działają z ograniczoną współbieżnością
(równoległe kopiowanie sąsiednich poddrzew w ramach współdzielonych ścieżek,
możliwe do anulowania haszowanie w wątkach roboczych dla nietrywialnych drzew oraz
wspólny budżet deskryptorów plików podczas weryfikacji zainstalowanych archiwów
frameworka). Wiersze postępu zgłaszają ukończone zwykłe pliki, dowiązania
symboliczne oraz logiczne MiB co najwyżej raz na 2 sekundy w fazie `retain` oraz
raz w fazie `verify` (obejmując bajty logiczne, w tym odrzucone kandydaty z
pamięci podręcznej i sklonowane pliki, a nie fizyczne zajęcie dysku). Dowód
zapisuje zawartość, tryby dostępu i dowiązania symboliczne w deterministycznej
kolejności. Jeśli kopiowanie nie powiedzie się, wszystkie aktywne procesy
zapisujące kończą pracę przed usunięciem prywatnego katalogu przejściowego
(staging). Odzyskiwanie odrzuca obce modyfikacje oraz przerwany zapis, którego
własności nie da się ustalić. Przed odzyskiwaniem zatrzymaj konsumentów źródeł;
przekroczenie limitu czasu nie jest dowodem, że poprzedni proces zapisujący
zakończył działanie.

W przypadku celowo zatrzymanego stosu uruchomionego z drzewa roboczego najpierw
potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego stanu zatrzymania, a następnie przekaż jego
skrót (digest) do obserwatora SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i zgłasza jedno żądanie uruchomienia dla tego
zatrzymania. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia
(receipts) SDK. Jeśli odpowiedź zostanie utracona, sprawdź zgłoszony stan przed
ponowną próbą. Aplikacje zarządzające własnym HMR (`watch: false`) są zgłaszane
osobno. Dodaj `--no-watch`, aby wykonać pojedyncze zrecenzowane uruchomienie.

Polecenie `omnitron --json sdk status` zgłasza aktywne źródło pochodzenia oraz
liczbę zweryfikowanych importów. Dodaj `--explain`, aby uruchomić diagnostykę
offline porównującą lokalne metadane rejestru, rewizję i drzewo kopii roboczej,
plik lockfile i pliki wejściowe, rozwiązane wersje SDK oraz `previous.identity`
(identyfikując starsze potwierdzenia z macOS jako `device-changed-without-uuid` —
nowe potwierdzenia na macOS wiążą UUID wolumenu APFS wraz z numerem i-węzła,
dzięki czemu ponowne montowania pozostają weryfikowalne, a
`verifyPreparedRegistryInputs` obsługuje migrację ze starszych potwierdzeń opartych
na numerze urządzenia) bez kontaktowania się z właścicielem wykonania
(`admission: "not-checked"`).
Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących
generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska
uruchomieniowego `local-sync` weryfikowanych za pomocą punktu odniesienia
`registrySdk` (tylko do odczytu) zapisanego podczas zrecenzowanego lokalnego
przygotowywania środowiska uruchomieniowego (rozwiązuje on granicę dowiązanej
ścieżki `registeredPath` do jej fizycznego katalogu `root` i nigdy nie modyfikuje
potwierdzeń instalacji ani nie autoryzuje wyboru lub odzyskiwania SDK).
Aby potwierdzić jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do
zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z
rejestru bez naruszania innych stosów, uruchom
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Podczas inspekcji sąsiednich lokalnych projektów przypinających inną wersję pnpm
w trakcie `sdk registry --prepare/--check/--review` ustaw
`OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę pliku wykonywalnego pnpm.
Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie
odpowiadające dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz skróty SHA-512 zgadzają się z zamrożonym plikiem lockfile z rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Obiekty blob Git archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na
`"registry"` lub `"vendored"`, aby wymagać tego źródła wejściowego dla kompilacji
wydaniowych. W przypadku wydania opartego na zatwierdzonych archiwach (vendored)
podaj pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium
źródłowe do odtworzenia kompilacji. Builder sprawdza archiwa przed instalacją
projektu. Jeśli przełączanie dystrybucji zostało przerwane, użyj
`omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Ukierunkowana kompilacja rozwiązuje te same nazwy stosów co demon. Odczytuje
plik `omnitron.stacks.json` z zarejestrowanego katalogu w czystej kopii
roboczej, a następnie stosuje deklaracje z pliku ekosystemu, które mają
pierwszeństwo w przypadku kolizji nazw. Wybór artefaktów, programy migracji baz
danych oraz zasoby statyczne bramy (gateway) korzystają z tej rozwiązanej mapy.
Nieprawidłowy plik stosów zatrzymuje kompilację.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe
repozytorium na wybranym commicie i odczytuje tę konfigurację z jej
zarejestrowanej ścieżki. Zaczynając od tego miejsca, wyszukuje najbliższy
zatwierdzony plik `pnpm-lock.yaml` w kierunku katalogu głównego repozytorium.
Katalog tego pliku lockfile odpowiada za instalację zależności, budowanie
obszaru roboczego oraz bramki weryfikacyjne. Zagnieżdżona konfiguracja może
współdzielić plik lockfile monorepo. Manifest zapisuje jej ścieżkę względną w
polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
startowej (bootstrap). Podczas pakowania builder rozwiązuje jej publiczny punkt
wejścia wewnątrz zainstalowanego grafu aplikacji. Zależność Titan dostarczana
wyłącznie przez nadrzędny obszar roboczy nie przechodzi tej kontroli jeszcze
przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych w
repozytorium plików lockfile oraz przypiętego menedżera pakietów. Znacznik czasu
kompilacji w czystym pakiecie frameworka to czas commita; rekord wydania
zapisuje faktyczny czas uruchomienia kompilacji. Eksport źródeł bez metadanych
Git może podać zmienną `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych dla
znacznika czasu kompilacji. CI porównuje skróty SHA-256 dwóch niezależnie
skompilowanych i spakowanych archiwów oraz weryfikuje, że zmiana zawartości
pliku lub uprawnień do wykonywania zmienia skrót.

Równe skróty archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują uruchomionego procesu ani nie dowodzą, że natywne zależności
zbudowane dla macOS będą działać na systemie Linux. Podczas sprawdzania stosu
korzystaj z potwierdzenia uruchomienia oraz środowiska uruchomieniowego maszyny
docelowej.

### Wybór pamięci masowej dla kompilacji {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów oraz czyszczenie (pruning)
korzystają z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania
znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną w środowisku zarówno kontrolera, jak i CLI, aby umieścić kopie
źródłowe, zainstalowane zależności kompilacji, logi i artefakty na
dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku kompilacji. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna, a katalog musi już istnieć.
Niedostępny dysk przerywa operację błędem; Omnitron nie tworzy zastępczej
ścieżki montowania ani nie przełącza się na dysk systemowy. Tymczasowe pliki
wyjściowe kompilacji używają unikalnego, prywatnego katalogu w głównym katalogu
tymczasowym systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w
Windows). Każdy proces potomny otrzymuje ten prywatny katalog; normalne
zakończenie, błąd i anulowanie usuwają go. Nagłe przerwanie procesu kompilacji
może pozostawić dane robocze. Utrzymuj krótką ścieżkę do katalogu tymczasowego,
gdy testy tworzą gniazda Uniksa. Flaga `--keep-source` zachowuje kopie
źródłowe, ale nie pliki tymczasowe.

Wybór pamięci masowej należy do hosta. Nadpisania zmiennych środowiskowych na
poziomie pojedynczej kompilacji nie mogą zmienić tych ścieżek. Zmiana katalogu
nie migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje
oraz skoordynuj ewentualne przeniesienie z aktywnymi kompilacjami i
wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie poprzez
swoją standardową, zrecenzowaną aktywację.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej przy użyciu docelowej wersji Node oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu `node_modules` innej kopii roboczej powoduje również ponowne użycie stanu obszaru roboczego i dowiązań z tamtej kopii; same zgodne pliki blokady nie sprawiają, że staje się to instalacją bieżącej kopii roboczej. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure) menedżera pakietów. W świeżej kopii roboczej uruchamiaj zadeklarowane sprawdzenia projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie wymagane pakiety. Brakujący pakiet oznacza niespełniony warunek wstępny. Pozostaw plik blokady, kontrole integralności archiwów oraz dozwolone skrypty budowania bez zmian. Bezpośrednie uruchomienie bazowego pliku binarnego testów może pomóc w diagnozie awarii, ale nie dowodzi, że standardowy punkt wejścia menedżera pakietów zakończył się pomyślnie. Zależności natywne muszą odpowiadać wybranej wersji Node, systemowi operacyjnemu i architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia. Aby przygotować wydanie, zatwierdź docelowy kod źródłowy i skorzystaj z istniejącego narzędzia budującego. Tworzy ono świeże klony, instaluje zależności z zamrożonego pliku blokady i zapisuje zadeklarowane bramki oraz artefakty. W przypadku dołączonych do repozytorium archiwów frameworka przekaż ich pełną rewizję źródłową oraz lokalne repozytorium zawierające tę rewizję; narzędzie budujące odtwarza i weryfikuje ich bajty. Odtwarzanie uruchamia zadeklarowane polecenie `pnpm run build` frameworka, włącznie z wszelkimi pomocniczymi krokami generowania i tworzenia deklaracji, z wyłączonym odczytem pamięci podręcznej Turbo. Nie zastępuje go częściową listą zadań. Wynik musi być zgodny z sumą SHA-512 każdego zatwierdzonego archiwum przed rozpoczęciem instalacji aplikacji lub uruchomieniem bramek. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga wypchnięcia zmian.

Bieżące kompilacje pakietów SDK rozwiązują kompilator na podstawie pliku blokady obszaru roboczego. W przypadku historycznych wersji SDK udostępnij narzędzia budowania wymagane przez daną rewizję w zmiennej `PATH` odizolowanego środowiska budowania. Jeśli skrypty budowania wywołują `npx`, dołącz interfejs CLI narzędzia npm dostarczany z przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom zadeklarowaną kompilację pakietu w tym samym obrazie, z tą samą zmienną `PATH` i polityką sieciową. Potwierdzenie pełnej kompilacji wskazuje wynikowe artefakty.

Odizolowany katalog kontrolera oddziela wpisy kwalifikacyjne i wyniki od ewidencji uruchomionego kontrolera. Utwórz świeży katalog dla danej próby, pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Dodaj do ewidencji katalog zawierający `omnitron.config.ts`, który może być zagnieżdżony w monorepo. Zadeklaruj bramki przez `omnitron.release.gates` w pliku `package.json` obszaru roboczego albo w istniejącym pliku `scripts/gates.mjs` (musi to być zwykły obiekt typu blob w Git w przypiętym commicie) — nigdy w obu miejscach naraz. Opcjonalne pole `omnitron.release.gateTimeoutMinutes` mapuje zadeklarowane nazwy `omnitron.release.gates` na limity czasu wyrażone w pełnych minutach (`1..1440`, domyślnie `120` minut, zapisywane w każdym `GateOutcome.timeoutMs`). Narzędzie budujące weryfikuje nazwy bramek w `package.json`, limity czasu, wejścia Git `omnitronEsbuildRecovery` oraz treści skryptów — a także obecność i typ `scripts/gates.mjs` — względem przypiętego commitu Git po instalacji oraz przed **każdym** skryptem bramki, aby hooki cyklu życia nie mogły zmienić polityki bramek po pobraniu źródeł. W przypadku braku obu deklaracji manifest zapisuje wartość `not-run`; sam artefakt nie jest dowodem przejścia testów. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, a nie testowe bazy danych, porty aplikacji czy usługi zewnętrzne. Skonfiguruj je osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Zweryfikowane wydanie zachowuje produkcyjny graf zależności zainstalowany na podstawie zamrożonego pliku blokady. Ponowne użycie kompilacji opiera się na skrócie obejmującym efektywne reguły nadpisywania pnpm, ich kolejność oraz zawartość lokalnych archiwów nadpisań. Pliki kwalifikowane wersją, aliasy, selektory zależne od pakietu nadrzędnego oraz usunięcia zależności współtworzą zatem tę samą tożsamość kompilacji bez przeliczania ich na reguły innego menedżera pakietów. Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza w innej ścieżce tymczasowej nie powoduje unieważnienia. Lokalne archiwa nadpisań muszą pozostać wewnątrz wybranego obszaru roboczego i zachować swoje zweryfikowane bajty.

Pakiet źródłowy instalowalny przez npm to inny rodzaj wyniku. Obsługiwane w nim formy nadpisań są węższe. W szczególności zapis `parent>child` w pnpm dotyczy wyłącznie bezpośredniej zależności potomnej, podczas gdy zagnieżdżone nadpisanie w npm obejmuje także dalszych potomków. Omnitron odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej działanie. Lokalne archiwa kwalifikowane wersją również wymagają ścieżki zweryfikowanego wydania:

```bash
omnitron release build <project>
```

Polecenie to pakuje zweryfikowany, zainstalowany graf dla wybranego celu. Nie łagodzi ono kontroli dopuszczenia źródeł, pliku blokady, archiwów ani środowiska uruchomieniowego. Zobacz natywną [semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides) oraz [semantykę nadpisań w pakietach npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się jawnymi informacjami o pochodzeniu kompilacji w CLI, Console oraz eksportowanych manifestach. Do uwierzytelniania użyj pomocnika poświadczeń Git (credential helper) lub agenta SSH. Kompilacje wydań odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania lub fragmenty, zanim nastąpi klonowanie albo zapisanie tych adresów. Zwykłe nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub nieprawidłowo sformułowany manifest jest zgłaszany jako **nieprawidłowy manifest** z bezpiecznym powodem odmowy; nie jest prezentowany jako niedokończona kompilacja. Katalog nie udostępnia jego surowych metadanych, w tym osadzonych manifestów producenta. Kontrola dopuszczenia sprawdza te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem pozbawionym poświadczeń; edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację w kontrolerze z poziomu CLI albo widoku **Wydania → Buduj** w Console. Oba kanały wysyłają żądanie do tej samej usługi Netron. Zwrócony identyfikator zadania pozwala śledzić pracę między klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty budowania oraz obsługę publikacji. Okno dialogowe budowania w Console odczytuje te same możliwości i uwzględnia starsze kontrolery dysponujące jednym wyłącznym procesem budującym. Różne projekty mogą budować się równocześnie. Zduplikowane zgłoszenie jest odrzucane z podaniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler uruchamia domyślnie maksymalnie dwie kompilacje albo jedną na maszynie budującej z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU, pamięci, dysku oraz wydajności usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania w kolejce oraz uruchomione pojawiają się w widoku **Wydania** danego projektu. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają dostępu administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych, ale pomija ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby spróbować ponownie, utwórz nowe zgłoszenie.

#### Wdrożenie kwalifikowanego wydania {#deploy-a-qualified-release}

Kompiluj na maszynie zgodnej z docelowym środowiskiem wykonawczym, włącznie z plikiem wykonywalnym Node, ABI oraz libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez aktywnego kontrolera. Skonfigurowany, wspólny magazyn wydań kompatybilny z S3 przenosi kwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany po dostarczeniu wszystkich bajtów. Aktualne mechanizmy zapisu adresują każdy ładunek według skrótu SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowej operacji S3 PUT. Równoczesne publikacje różnych kompilacji pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoczesne pomiary tej samej kompilacji są scalane z bieżącym indeksem. Mechanizmy odczytu weryfikują każdy ładunek oraz manifest przed instalacją wydania.

Zaktualizuj kontrolery publikujące do wspólnego magazynu lub pobierające z niego wydania przed włączeniem zapisu w formacie 2. Aktualne mechanizmy odczytu akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe operacje PUT oraz silne znaczniki ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we wspólnym magazynie**, gdy kontroler zgłasza skonfigurowane miejsce docelowe. Oba klienty zlecają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek oraz zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca nadal może uruchomić kompilację pierwszoplanową i opublikować swój zweryfikowany katalog za pomocą polecenia `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa wyłącznie w trybie odczytu. Opcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i ponawia kontrolę dopuszczenia dla celu. Etap przygotowania umieszcza także zainstalowane archiwa w obszarze przejściowym dla lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny lokalny katalog pozostaje nienaruszony do celów analizy. Jawne polecenie `stack start --release` może samo pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI oraz Console wyświetlają zmieniające się obserwacje dotyczące węzłów i aplikacji dla wybranego projektu, stosu oraz wydania. Okno dialogowe pozwala otworzyć stos, gdy wykonanie nadal trwa. Zakończony transfer lub niedostępny strumień postępu nie przesądzają o zakończeniu uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie (rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt przywracania właściwy dla stosu, gdy migracja zmienia utrwalone dane.

Sloty budowania i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają maksymalnie pięć minut na zidentyfikowany proces zapisujący na wspólnym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go utrzymuje. Pozostałe przejęte węzły są zwalniane na czas oczekiwania. Nowa kontrola dopuszczenia poprzedza pierwszą mutację po ustąpieniu konfliktu. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Opis architektury płaszczyzny sterowania przedstawia granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdź pochodzenie migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój macierzysty pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły
wejściowe, w tym wykazy, których nazwy plików nie zawierają ciągu `migrations`.

Każdy zadeklarowany wpis zawiera ścieżkę źródłową, blob Git i skrót SHA-256,
a także skompilowaną ścieżkę oraz skrót SHA-256 z faktycznie spakowanego
domknięcia. Narzędzie budujące stosuje tę samą własność bazy danych i te same
nadpisania stosu co wdrożenie. Z opcją `--for <stack>` zapisuje deklaracje
tego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
konfliktujące powiązania. Weryfikuje fizyczne pliki i zatwierdzone bajty
źródłowe bez ewaluacji kodu aplikacji ani kodu migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego importowanego pliku źródłowego. Wykaz
może się zmienić po dodaniu migracji; jego odcisk palca jest oddzielony od
niezmiennej mapy plików migracji. Za porównywanie treści zastosowanych migracji
z historią bazy danych nadal odpowiada współdzielony runner Kysera.
Zaimportowane aplikacje zachowują zapisy producenta. Brak zapisów w starszym
artefakcie oznacza stan **nieznany**, a pusta mapa plików migracji nie dowodzi
braku programów migracji.

### Sprawdź archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą w trybie offline sprawdzić skompilowane moduły, binaria natywne
lub zasoby statyczne:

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

Wartość `trustedManifestSha256` pobierz ze zweryfikowanego wyboru wydania,
niezależnie od badanego magazynu. Wynik zawiera artefakt konsumenta, jego
pierwotnego producenta i cel wykonania, zweryfikowane domknięcie oraz rozmiar
i skrót SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za
pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel wykonania inny niż maszyna
wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia
właściciela ani nie zapisuje instalacji. Żądane pliki muszą być fizycznymi,
zwykłymi elementami archiwum. Skróty są obliczane strumieniowo; opcja
`includeContents` włącza odczyt zawartości do maksymalnie 4 MiB na plik
i 16 MiB na żądanie. Poza wpisem startowym można zażądać maksymalnie 64 plików.
Prywatne kopie robocze są usuwane zarówno w przypadku powodzenia, jak i błędu.
Nadal obowiązują dotychczasowe limity zasobów weryfikatora pełnego drzewa.

Potwierdza to integralność względem zaufanego manifestu, a nie uprawnienia do
wdrożenia, zaliczenie bramek wydania, zachowanie aplikacji czy bezpieczeństwo
migracji. Starsze archiwum bez zapisanego skompilowanego wpisu startowego,
domknięcia lub celu wykonania jest odrzucane. Współdzielony moduł ładujący
weryfikuje wszystkie archiwa w wybranym wydaniu, dlatego brakujący lub
uszkodzony siostrzany artefakt również powoduje odrzucenie inspekcji.

### Dopasuj cel wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności
produkcyjne, zainstalowane pakiety opcjonalne oraz rozwiązane zależności peer.
Buduj je z docelowym systemem operacyjnym, architekturą, plikiem binarnym Node
oraz biblioteką libc. Polecenie `omnitron release show <release>` oraz widok
**Wydania → Zbudowano przy użyciu** wyświetlają cel wykonania. Starsze manifesty
wyświetlają *Cel wykonania nie został zapisany*. Wynik w formacie JSON zawiera
również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego kompletnego pakietu SDK oraz adaptera
startowego. Tak lokalna, jak i zdalna instalacja zachowują ten sam
zarchiwizowany graf zależności: bajty pakietów, zależności peer, zależności
opcjonalne oraz tożsamości modułów pozostają dokładnie takie, jakie zostały
dopuszczone podczas budowania. Niezależnie aktualizowany właściciel zapewnia
nadzór nad procesami oraz dokładny plik wykonywalny Node; nie podmienia pakietów
Titan ani Omnitron aplikacji. Commit pakietu SDK aplikacji i commit właściciela
to odrębne tożsamości i mogą się różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum
oraz weryfikacji domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar
archiwum, skompilowany wpis startowy, prywatny graf pakietów, pełną zawartość,
cel wykonania oraz dozwolone opcje Node. Zweryfikowane dostarczanie odbywa się
w trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; przebuduj
wydanie dla wymaganego celu lub napraw zadeklarowane wejście, zamiast
modyfikować zainstalowane archiwum.

Zdalne dopuszczenie i zweryfikowane dostarczanie używają tej samej
uwierzytelnionej natywnej sondy właściciela. Weryfikuje ona zaewidencjonowanego
nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonania Netron w wersji 1. Sonda mierzy cel
przy użyciu rzeczywistego pliku wykonywalnego Node właściciela, niezależnie od
kontrolera i powłoki logowania SSH. Dopuszczenie porównuje platformę,
architekturę, wersję Node, natywne ABI, skrót SHA-256 pliku wykonywalnego oraz
libc z danymi producenta każdego artefaktu. Zgodny commit frameworka nie może
zastąpić tego dowodu; różne commity frameworka są dopuszczalne.

Odbierający backend udostępnia ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel dostarcza powiązanie wykonania. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem,
zaewidencjonowaniem i uruchomieniem. Nieznany protokół, sprzężony demon lub
zmienione uprawnienie powodują odrzucenie operacji. Sprawdzenia te zachowują
istniejące wymagania dotyczące ról i izolacji odbiorców (recipient fencing);
nie stanowią transakcji między węzłami. Starszy właściciel może uruchamiać
własne, kompatybilne SDK aplikacji bez deklarowania nowszych możliwości
potwierdzeń uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, moduły ładujące
i wstępne ładowanie (preload) nie mogą zostać poświadczone. Po uruchomieniu
właściciel weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe oraz
zainstalowane drzewo plików. Potwierdzenie uruchomienia pozwala interfejsowi CLI
i Console odróżnić historię dostarczania od wydania, na którym proces
faktycznie działa.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa oddzielne pytania. Czy węzeł odbierający
uruchomił aplikację? Czy kontroler potrafi potwierdzić, które wydanie działa?
Zanim ponowisz uruchomienie, sprawdź potwierdzenie uruchomienia po stronie
odbiorcy, liczbę działających aplikacji oraz stan aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę odbiorcy
o ograniczonym zakresie. Rozróżnia ona wynik oczekujący, przekroczenie limitu
czasu, utracone połączenie z demonem oraz zmienioną konfigurację. Częściowe
uruchomienie może zawierać liczbę działających aplikacji. Surowe wyjście CLI
pozostaje na węźle odbierającym.

Przygotowanie środowiska (provisioning) może poczekać do dwóch minut, gdy
jedynymi nieukończonymi sprawdzeniami są pierwsze sondy stanu Dockera. Przed
instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz pełny
wynik przygotowania środowiska.

### Przypnij lokalny stos {#pin-a-local-stack}

Lokalny stos może utrzymywać kod aplikacji oddzielnie od kopii roboczej
programisty. Wybrane wydanie określa archiwum i manifest używane przy kolejnych
uruchomieniach. Konfiguracja zaewidencjonowanego projektu nadal dostarcza jego
katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę. Stos,
który nigdy nie wybrał wydania, nadal uruchamia się z własnego drzewa roboczego.

Dopuszczenie porównuje wejściowe pliki źródłowe konfiguracji z commitem
wydania. Importy względne mogą sięgać do sąsiednich konfiguracji lub
współdzielonych plików w dowolnym miejscu tego samego repozytorium; te pliki
oraz dostarczane katalogi konfiguracyjne również podlegają sprawdzeniu. Użyte
dowiązanie symboliczne i jego rozwiązany cel uczestniczą w sprawdzeniu razem:
zmiana samego dowiązania nie może po cichu wybrać innej konfiguracji o
identycznych bieżących bajtach. Każde użyte dowiązanie musi być śledzone, w tym
dowiązania w ścieżkach katalogów; jego rozwiązany cel musi pozostawać wewnątrz
tego samego repozytorium i nie może być ignorowanym plikiem źródłowym. Te same
zasady obejmują dowiązania używane przez dostarczane pliki konfiguracyjne.
Nieśledzone lub wychodzące poza granice repozytorium dowiązania, ignorowane
cele, importowany kod znajdujący się poza granicami repozytorium oraz źródła
wewnątrz podmodułu Git bez własnego zweryfikowanego powiązania powodują
odrzucenie dopuszczenia.

Błąd inwentaryzacji wejść zatrzymuje przygotowanie; nie zmniejsza po cichu
zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak
lokalne dla maszyny sekrety jawnie odczytywane przez konfigurację, pozostają
wejściami uruchomieniowymi, których bajty nie są weryfikowane względem commitu
wydania. Ten wyjątek nie czyni dopuszczalnym ignorowanego importowanego kodu
ani ignorowanego celu użytego dowiązania symbolicznego. Potwierdzenie źródła
nie poświadcza każdego zewnętrznego pliku ani usługi, które zaufany kod
konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz pełnego grafu zależności
   produkcyjnych. Aplikacje korzystające z mechanizmu bootstrap muszą
   rozwiązywać własny, kompatybilny adapter Titan i Omnitron. Domyślnie
   spakowanym plikiem startowym jest `dist/bootstrap.js`. Ustaw pole
   `releaseEntry` aplikacji, aby wybrać inny skompilowany plik JavaScript
   wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w prywatnym katalogu
   przejściowym. Może działać podczas obsługi ruchu przez stos. Pomyślne
   przygotowanie może zwrócić `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Pliki są gotowe, ale aktywne aplikacje nadal
   korzystają z poprzedniego kodu.
   W przypadku lokalnego stosu z niezależnym właścicielem wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje
   deklaracji właśnie z tego kandydata, zanim będzie mógł ocenić możliwość
   zachowania zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie nadal obsługuje ruch. Sprawdź wszelkie błędy przechwytywania
   dla poszczególnych aplikacji. Sprawdź dopuszczenie ponownie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania.
   Rozmieszczenie wymagające zatrzymania nadal raportuje ten stan.
3. Zapisz bieżący wybór z polecenia
   `omnitron --json stack status <project> <stack>` i uzgodnij okno serwisowe
   dla aplikacji. Aby utrzymać działanie baz danych oraz innych kontenerów
   stosu, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`,
   a następnie wykonaj ten sam tryb z opcją `--review <digest>`. Zatrzymuje to
   aplikacje, wyłącza automatyczne wznawianie oraz zachowuje własność
   infrastruktury i wybrane wydanie. Przed przejściem dalej zweryfikuj każde
   potwierdzenie zatrzymania. Pomiń `--keep-infrastructure` wyłącznie wtedy,
   gdy przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie
   wydanie lub drzewo robocze na potrzeby wycofania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz testy stanu specyficzne dla danego
   źródła. Kolejne zwykłe uruchomienie, w tym podczas odzyskiwania kontrolera,
   wybierze ten sam manifest. Przeładowania projektu zachowują fizyczny plik
   wejściowy wydania.

Kontroler przechowuje wybrany identyfikator i skrót SHA-256 manifestu w bazie
SQLite. Właściciel utrzymuje aplikacje odizolowane (fenced) na czas zmiany ich
definicji. Jeśli właściciel utraci potwierdzenie podczas przełączania, sprawdź
stan stosu przed wydaniem jawnego polecenia uruchomienia w celu dokończenia
operacji. Zmieniona lub brakująca zawartość wydania blokuje uruchomienie.

Przed testowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wydaniem kolejnego certyfikatu pozostawia rezydentnego właściciela
obsługującego aplikacje oraz nadzorcę oczekującego na uzgodnienie. Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź, że objęte nią aplikacje zostały zatrzymane,
i uruchom to samo polecenie start z identyfikatorem poprzedniego wydania. Jeśli
pierwotnym źródłem było drzewo robocze, użyj
`omnitron stack start <project> <stack> --working-tree`. Wybór wpływa na
kolejne restarty. Migracje baz danych, zapisy zewnętrzne oraz zdarzenia, które
dotarły w trakcie przestoju, wymagają własnego planu zgodności i odzyskiwania.
Cofnięcie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego, niezależnego właściciela wykonania w
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas
budowania. Przydział należący do innego kontrolera pobiera swoje wydanie z tego
kontrolera. Lokalna brama obsługująca zmienny katalog statyczny z drzewa
roboczego nie może korzystać z tego wyboru wydania. Aplikacja polegająca na
skrypcie lub dowiązaniu symbolicznym spoza archiwum musi spakować tę zależność,
zanim będzie mogła zostać przypięta.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Używaj tego samego procesu przygotowania wydania, zweryfikowanego zatrzymania i
jawnego uruchomienia również wtedy, gdy lokalny stos dodaje lub usuwa aplikacje.
Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela z
przypisaną mu konfiguracją. Właściciel musi deklarować obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz etap
dopuszczenia wydania w Console pokazują, które zachowane wpisy zostaną
wycofane. Starszy właściciel zgłasza wymóg aktualizacji właściciela, zanim
wybrane wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie i plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa
   producenta dla wszystkich importowanych aplikacji. Sam skrót skryptu
   współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przeanalizuj i przeprowadź zatrzymanie **całego starego stosu**. Jego
   zachowany wykaz obejmuje również aplikacje już usunięte z konfiguracji
   docelowej. Użyj flagi `--keep-infrastructure`, gdy jego bazy danych i
   pozostałe kontenery muszą zostać zachowane.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, zamyka nieaktualne obserwatory źródeł, aktualizuje zachowane
   definicje i wycofuje wpisy spoza grafu docelowego. Następnie dopuszcza
   standardowe uruchamianie w kolejności wynikającej z zależności. Logi,
   artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie i stan działania każdej aplikacji. Po
   przerwie w pracy kontrolera sprawdź faktyczny stan właściciela i jawnie
   ponów wybrane uruchomienie. Zimne odzyskiwanie odczytuje ten sam wybór z
   SQLite. Rozruch i automatyczne wznawianie nigdy samoczynnie nie usuwają
   zachowanych aplikacji.

Aby wycofać zmianę, zatrzymaj bieżący stos, przywróć poprzednią konfigurację i
jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane wpisy są odtwarzane z
tamtych pierwotnych, zapieczętowanych artefaktów. Nieaktualny plan,
niepotwierdzone zakończenie procesu, niedokończona operacja lub nieudany trwały
zapis blokują przejście i nie są traktowane jako udane usunięcie.

W przypadku odwracalnych rozszerzeń o pojedynczą aplikację po stronie odbiorcy
deklarującego `stoppedStackReconciliation` polecenia
`omnitron stack check-release` oraz `omnitron stack start` akceptują flagi
`--infrastructure preserve --add-application <name>` (dla jednej niezależnej
aplikacji bez zależności startowych ani migracji) oraz
`--return-expansion <digest>` (wraz z `--deployment-review`), aby w kontrolowany
sposób powrócić do poprzedniego stanu.

Oddzielny stos deweloperski może wtedy zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Rozdzielenie
istniejącego stosu mieszanego nadal wymaga jednego zweryfikowanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Rozwiązanie to nie
zapewnia trwałego, publicznego zatrzymywania ani wyboru źródła dla pojedynczych
aplikacji i nie sprawia, że przełączenie całego stosu staje się bezpieczne bez
przeanalizowania usług współdzielonych, na które wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może działać z przypisanego drzewa roboczego albo z wybranego
wydania. Host lokalny, kopia repozytorium projektu używana jako `cwd` oraz
ustawienie `watch: true` nie oznaczają, że działający kod pochodzi z tej kopii.
Sprawdzaj zaobserwowaną tożsamość wydania i punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR — edycja
lokalnej kopii projektu nie może zaktualizować takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie ma trwałego
przełącznika na poziomie pojedynczej aplikacji między kodem z drzewa roboczego
a kodem z wydania. Nie podmieniaj zainstalowanego ładunku ani nie zmieniaj
prywatnie wpisu właściciela, aby go zasymulować: omija to mechanizm wyboru i
może zostać utracone podczas odzyskiwania.

Niezawodne przełączenie na poziomie pojedynczej aplikacji wymaga tego samego
utrwalonego wyboru źródła podczas uruchamiania, ponownego odczytu i
diagnostyki, a także przejścia po stronie właściciela ograniczonego do
wybranych aplikacji. Musi ono zachowywać tożsamość pozostałych procesów,
przetrwać przerwę w pracy kontrolera i zachować poprzednie źródło na wypadek
wycofania zmiany. Dopóki ten kontrakt nie zostanie zaimplementowany i
zakwalifikowany, stosu zawierającego współdzielone usługi naukowe lub
produkcyjne nie wolno przełączać w tryb deweloperski jako obejścia problemu we
frontendzie.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładną wartość `manifestSha256` poleceniem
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
pakietu oraz docelowe środowisko wykonawcze. Stare archiwum bez tych zapisów
nie może zostać zaimportowane. Alias po stronie konsumenta zmienia nazwę
aplikacji w jego stosie — nie przebudowuje archiwum ani nie podmienia SDK
producenta. Konsument przenosi dokładne bajty manifestu producenta wraz z jego
archiwum, więc pozostaje samowystarczalny nawet po późniejszym usunięciu
samodzielnego wydania producenta z magazynu. Zagnieżdżone importy zachowują
każde odniesienie do producenta oraz niezależne wyniki jego bramek.

W widoku **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch
manifestów. Wyjście tekstowe i JSON z CLI pokazują to samo pochodzenie dla
każdej aplikacji. Główne pola źródłowe konsumenta nadal opisują jego własną
kompilację. To utrwalone dane wejściowe kompilacji; bieżące obserwacje
uruchomieniowe pozostają w sekcji **Deployment state**.

Zaimportowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym
opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać
lokalnemu właścicielowi wykonania, a jego własny adapter i zależności muszą
pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym aplikacji jest
zainstalowany pakiet. Jawne ustawienie `cwd` może wskazywać zewnętrzne,
modyfikowalne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z lokalnej kopii deweloperskiej. Wpis `releaseFrom` nie może
jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot`
ani włączać obserwator.

Przygotowanie weryfikuje kod bez uruchamiania procedury bootstrap producenta.
Szczegóły wymagań wstępnych i topologii pozostają nieznane, dopóki jej
deklaracja nie stanie się dostępna w ramach standardowego cyklu życia aplikacji;
nierozwiązany import jest zgłaszany wprost. Podczas zastępowania wybranego
wydania kontrole migracji porównują faktyczny pakiet producenta i jego
istniejące pliki migracji. Brak wcześniejszych informacji o pochodzeniu lub
zmienione zastosowane migracje blokują aktualizację.

Zdalne wdrożenie zaimportowanej aplikacji jest odrzucane przed przygotowaniem
zasobów lub zmianą wpisów aplikacji. Wymaga ono deklaracji wdrożeniowych
utrwalonych przez producenta oraz kompatybilnego zdalnego właściciela; lokalny
import nie nadaje tych możliwości. Starsi lokalni właściciele mogą uruchomić
zweryfikowany pakiet, nie zgłaszając potwierdzenia uruchomienia. Wybrane wydanie
i sprawdzone pliki pozostają przydatnymi dowodami, ale żadne z nich nie jest
prezentowane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa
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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama serwuje jej
pliki, a stos nie powinien uruchamiać procesu webowego. Narzędzie budowania
wydania dołącza wskazany artefakt, sprawdza deklarację montowania i zapisuje
wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania
konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowany ładunek i montuje jego katalog tylko do odczytu w
ścieżce `target`. Diagnostyka stosu w CLI i Console wskazuje aplikację, usługę
oraz ścieżkę docelową wciąż oczekujące na wybór. Topologia może wyświetlać
zadeklarowaną usługę, zanim jej artefakt zostanie zainstalowany.

### Odczyt pochodzenia uruchomionej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z
bajtami dopuszczonymi do jej uruchomienia. Standardowy proces bootstrap
Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan,
zanim nastąpi inicjalizacja dostawców ładowanych natychmiast (eager). Nie dodaje
to zależności od Omnitron do samego Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje odpowiadają prywatnemu potwierdzeniu instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma kompatybilnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Uszkodzone metadane, zmieniony ładunek lub niezgodne środowisko uruchomieniowe
rzucają wyjątek `RuntimeOriginVerificationError`. Takie błędy nigdy nie stają
się niedostępnym kontekstem. Zweryfikowane procesy potomne uruchamiane przez
bootstrap muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji.
Praca na drzewie roboczym zachowuje swoją zwykłą ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK
pierwotnego producenta. Konsument zapisuje wybrane wydanie i alias aplikacji
oddzielnie. Przygotowanie lokalne oraz generowanie zdalnych potwierdzeń używają
tego samego mapowania pochodzenia. Gdy kompatybilny właściciel zweryfikuje
powiązanie konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym
wydaniem i zachowują każdego pierwotnego producenta w rozwijanych szczegółach
dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc
myleni z kolidującymi wdrożeniami. Brakujące lub uszkodzone dowody konsumenta
nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia uruchomienia
zachowują swoje pierwotne znaczenie.
Importy zdalne nadal podlegają opisanym wyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku podczas
uruchamiania nie jest potwierdzeniem uruchomienia wydanym przez właściciela
procesu ani ciągłą weryfikacją działającej pamięci. Starszy właściciel może
uruchomić aplikację, podczas gdy jej tożsamość uruchomieniowa pozostaje
niezgłoszona. SDK aplikacji nie może dodawać nieobsługiwanych możliwości
właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu — zmienne środowiskowe, Git HEAD
lokalnej kopii źródeł ani wersja pakietu nie mogą tego zastąpić. Obiekty DTO w
przeglądarce mogą używać typów i funkcji `ArtifactIdentity`,
`assertArtifactIdentity` oraz `parseArtifactIdentity` z
`@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików
ani procesów. Parsowanie sprawdza poprawność sześciu pól tożsamości; nie
dopuszcza jednak artefaktu ani nie dowodzi, że wywołujący podał prawdziwe
metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych z tym
kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej
sesji w dalszym przetwarzaniu. Nie oznaczaj na nowo wierszy historycznych ani
komunikatów innego producenta bieżącym środowiskiem uruchomieniowym agregatora.
Brakujące dowody historyczne pozostawiaj jawnie oznaczone.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj punktu wejścia `@omnitron-dev/omnitron/release-archive` (typu headless),
gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij
świeży katalog roboczy (staging) zatwierdzonymi plikami, a następnie wygeneruj
skróty przed dodaniem własnego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie zapisu
archiwum obsługuje również wewnętrzne dowiązania względne dla grafów zależności,
sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu systemu
plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy
budowania zakończą się w tym samym czasie.

## Budowanie i inspekcja {#build-and-inspect}

Zgłoś projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze
  przestrzeni roboczej. Kontroler rozwiązuje konfigurację rejestru projektu,
  porównuje oryginalne archiwa ze skrótami SHA-512 z pliku blokady, weryfikuje
  ich wspólny commit źródłowy i sprawdza pliki zainstalowanych pakietów.
  Sąsiednia kopia robocza Omnitron nie jest wymagana. Archiwa muszą zawierać
  pełną wartość `gitHead`; starsze pakiety bez tego potwierdzenia nie mogą
  ustalić swojego commita frameworka. Poświadczenia dostępu do rejestru należą
  do konfiguracji menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Przestrzeń robocza może przypiąć w Git
  lokalne archiwa tar frameworka. Podaj dokładny commit źródłowy za pomocą opcji
  `--omni-commit <sha>`. Narzędzie budowania wydań niezależnie kompiluje ten
  commit z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza
  ich skróty SHA-512 w pliku blokady i weryfikuje pliki zainstalowanych pakietów.
  Żaden konkretny dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest
  zapisany przez projekt korzystający z pakietu nie może samodzielnie
  potwierdzić jego pochodzenia.
- **Powiązana kopia robocza.** Podczas rozwijania frameworka skieruj dowiązania
  przestrzeni roboczej na jedną kopię roboczą Omnitron. Kontroler buduje
  powiązane pakiety z jej czystego klonu. Mieszanie powiązanych pakietów
  frameworka z pakietami z rejestru powoduje błąd kompilacji.

### Odczytywanie wyniku kompilacji {#read-the-build-result}

Zachowany manifest oznacza jedynie, że pakowanie dobiegło końca; nie oznacza to,
że wydanie przeszło kontrole. CLI i Console interpretują te same zapisane wyniki
bramek i artefaktów. Polecenie `release build` kończy się kodem **0** wyłącznie
wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt
nie zawiódł, kodem **1** w przypadku niepowodzenia kontroli lub artefaktu oraz
kodem **2**, gdy brakuje kontroli albo nie zostały one ukończone (w tym przy
użyciu `--skip-gates`, przekroczeniu limitu czasu i przerwanych kontrolach).
Niepowodzenie ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały i
wcześniejsze wyjątki kompilacji zachowują swoje zwykłe niezerowe kody wyjścia.

Console oznacza nieudaną kompilację jako zakończoną niepowodzeniem, wyświetla
konkretną przyczynę związaną z bramką lub artefaktem oraz zachowuje jej
identyfikator wydania, manifest, logi i poszczególne wyniki na potrzeby
diagnostyki. Pomyślne kontrole kompilacji nie autoryzują wdrożenia: podczas
wyboru wydania nadal wykonywana jest weryfikacja dopuszczenia miejsca docelowego,
źródła, środowiska uruchomieniowego, roli i cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to odrębne kwestie. Do sprawdzania
historii źródeł Omnitron używa Git, a nie API dostawcy hostingu. GitHub, GitLab,
prywatne serwery, serwery lustrzane i lokalne repozytoria podlegają temu samemu
kontraktowi. Repozytorium oficjalnego pakietu to wartość domyślna pochodząca z
jego metadanych, a nie wymaganie platformy.

Przechowuj domyślne ustawienia projektu obok istniejących bramek wydania w pliku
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

Pole `repository` wskazuje właściwe źródło SDK. Pole `ref` jest opcjonalne:
pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej
gałęzi; pełna referencja `refs/tags/...` wymaga zgodności z tym tagiem. Jej
pominięcie nie implikuje gałęzi `main`. Konfiguracja jest odczytywana z
wybranego commita projektu. Wybór odbywa się zawsze w jednej kolejności:
nadpisanie dla kompilacji, zatwierdzone pole `omnitron.framework`, a na końcu
metadane repozytorium zablokowanego pakietu frameworka. Starsze pakiety bez
metadanych repozytorium korzystają z repozytorium zadeklarowanego w pakiecie
budującym. Podczas pracy na powiązanej kopii roboczej używana jest właśnie ta
kopia, chyba że jawnie wybrano inne źródło. Nieprawidłowa jawna konfiguracja
kończy się błędem zamiast cichego wyboru innego źródła.

Świadome nadpisanie dla pojedynczej kompilacji zastępuje ten wybór:

W przypadku Console lub RPC wybranie innego repozytorium SDK albo przekazanie
dowolnego niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji
administratora oraz trwałego wpisu intencji w dzienniku audytu przed
rozpoczęciem kompilacji. Skrypty źródłowe i ustawienia środowiska dla Git,
menedżerów pakietów lub interpreterów mogą uruchamiać kod z uprawnieniami
użytkownika systemu operacyjnego kontrolera. Audyt zapisuje wyłącznie nazwy
zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt środowiska nie stanowi
nadpisania. Operatorzy mogą nadal budować zgłoszone projekty, korzystając z
zatwierdzonych ustawień źródła i bieżącego środowiska kontrolera. Lokalne CLI
działa z dotychczasowymi uprawnieniami wywołującego je użytkownika systemu
operacyjnego; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą weryfikować to samo żądanie za
pomocą czystej funkcji `parseFrameworkSource` z modułu
`@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource`
oraz odrzuca nieznane pola, niejednoznaczne referencje i poświadczenia; nie
pobiera kodu ani nie przyznaje uprawnień do kompilacji.

Okno dialogowe kompilacji w Console udostępnia te same opcje w sekcji
**Źródło SDK**. Zwykłe kompilacje nie wymagają żadnych dodatkowych pól. CLI i
Console podają w postępie kompilacji wybrane repozytorium, referencję oraz
dokładny commit. Nadpisania są zapisywane wraz z żądaniem kompilacji, a
powstały manifest zachowuje rozwiązane repozytorium, dokładny commit i ewentualną
wymaganą referencję. Console wyłącza nadpisania bez bieżących uprawnień
administratora albo wtedy, gdy starszy kontroler nie zgłasza ich obsługi; takie
kontrolery zachowują dotychczasowy sposób wyboru źródła. Poświadczenia muszą
pozostawać w agencie SSH lub narzędziu pomocniczym ds. poświadczeń Git; adresy
URL zawierające hasła lub tokeny HTTP są odrzucane jeszcze przed zapisaniem
żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania oraz
klienta HTTP narzędzia pnpm. Czysta wybrana przestrzeń robocza dostarcza pliki
`pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika zapewnia poświadczenia,
w tym polecenia `tokenHelper` dostępne wyłącznie dla użytkownika. Rejestry
zakresowe, ustawienia TLS i opcje proxy mają taką samą kolejność pierwszeństwa
jak podczas zamrożonej instalacji. Weryfikacja pobieranych danych nigdy nie
uruchamia hooków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane
bajty muszą odpowiadać zatwierdzonemu skrótowi SHA-512, zanim ich zawartość może
posłużyć do potwierdzenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium ani
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródła
odrzuca te nadpisania, ponieważ mogą one zmienić, które repozytorium jest
sprawdzane. Wykonawca wydań dziedziczy zastane klucze środowiska. Wewnętrzne
żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed
uruchomieniem procesu roboczego; częściowe środowisko nie jest traktowane jako
odizolowane środowisko procesu. Narzędzia pomocnicze ds. poświadczeń Git i
konfiguracja SSH pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git zgłoszonego projektu dostarcza wybrany commit; do
sklonowania tych lokalnych danych wejściowych nie jest wymagany dostęp do
usługi hostingu projektu. Użyj jawnie lokalnego repozytorium SDK, gdy jego
commit jest dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Narzędzie budujące nadal tworzy czyste klony, przeprowadza zamrożoną instalację
i zadeklarowane bramki oraz weryfikuje zawartość archiwów. Wymagane są
przygotowane zależności lub dostępny rejestr; wybór lokalnego Git nie sprawi, że
brakujące pakiety staną się dostępne. Aby przeprowadzić kompilację w pełni
offline, najpierw przygotuj te zależności oraz wszelkie dane testowe potrzebne
dla bramek.

Publikacja źródeł to odrębna obserwacja wykonywana w czasie kompilacji. Lokalne
repozytorium może stanowić prawidłowe dane wejściowe kompilacji bez publikacji
w zdalnym repozytorium. Błąd sieci lub niedostępna historia przodków oznaczają
stan **niezweryfikowany**, a nie dowód, że commit nie został opublikowany. Same
gałęzie śledzące zdalne repozytorium zapisane w pamięci podręcznej nie
potwierdzają publikacji. O tym, czy do wdrożenia wymagane jest potwierdzenie
zdalnej publikacji, decyduje polityka stosu `release.requireOnRemote`. Gdy jest
pominięta lub ustawiona na `false`, publikacja nie stanowi warunku wstępnego;
wydanie nadal musi jednak spełniać wszystkie pozostałe wymagania. Jawna wartość
`true` pozostaje egzekwowana, także w przypadku zaimportowanych producentów.
Nadpisania źródła nie pomijają bramek, weryfikacji sum kontrolnych ani tej
polityki. Stany te nigdy nie wskazują, gdzie działa aplikacja. Praca w trybie
offline wymaga ponadto, aby wybrane źródła, zależności i zadeklarowane bramki
były dostępne w danym środowisku.

W Console sekcja **Wydania → Zbudowano z** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj opcji
`--json` w CLI, aby sprawdzić zapisane wersje npm i skróty integralności. Na
zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania
oraz zgodnego środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnym
spakowanym grafem wskazanym przez producenta; nie musi dzielić commita SDK z
właścicielem wykonania. Sama aktualizacja backendu może pozostawić starszego
właściciela jako odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania pobiera natywne dowody za pomocą tych samych
zapisanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu końcowego
Netron co podczas instalacji. Nie wnioskuje zgodności na podstawie publicznej
wersji demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna
zdalna sonda nadzorowanego właściciela obsługuje instalacje Linux systemd;
instalacja lokalna weryfikuje swojego rezydującego właściciela i natywny plik
wykonywalny na hoście lokalnym. Zmiana właściciela lub uprawnień przyznanych
kontrolerowi unieważnia dowód. Niedostępny właściciel, niekompletne środowisko
docelowe lub sprzężony demon skutkują odmową przed jakąkolwiek migracją lub
restartem aplikacji. Usuń wskazaną przyczynę i powtórz sprawdzenie wydania;
zmiana znacznika kompilacji nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć kompilację. W przypadku źródeł
powiązanych opcja `--omni-commit` wybiera rewizję. W przypadku pakietów z
rejestru sprawdza ona dokładny commit przypięty już w ich archiwach.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza statyczną paczkę zasobów dla środowiska bramy
danego stosu. Wdrożenie zachowuje katalogi kompilacji zamontowane przez
działające i zatrzymane bramy, w tym starsze bramy montujące kompilację
bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje na
inną kompilację: pierwotne montowanie pozostaje chronione przed czyszczeniem w
ramach retencji. Otwarte karty przeglądarki zachowują dostęp do swoich zasobów
oznaczonych skrótem zawartości po opublikowaniu nowszej kompilacji.

Opcja `--keep-source` zachowuje klony kompilacji po zakończeniu sukcesem. Opcja
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchamiać istniejące kontrole przestrzeni roboczej jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` przestrzeni roboczej. Na
przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy oba skrypty istnieją. Każdy z nich uruchamia się w podanej kolejności przez
`pnpm run` z własnym limitem czasu dla bramki (`1..1440` pełnych minut;
niewymienione bramki mają domyślny limit `120` minut, a każdy wynik `GateOutcome`
zapisuje pole `timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu
powodują niepowodzenie podglądu oraz kompilacji, a narzędzie budujące ponownie
weryfikuje przypiętą w Git politykę bramek i treści skryptów przed każdą bramką.
Skrypt zakończony niepowodzeniem lub przerwany pozostawia wszystkie kolejne
bramki oznaczone jako `not-run`. Używaj jednej definicji bramek na przestrzeń
roboczą. Projekt, który dostarcza jednocześnie tę listę (lub
`gateTimeoutMinutes`) oraz `scripts/gates.mjs`, nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek i listą artefaktów. Manifest
opisuje, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie
przyjął stos.

## Rozróżnianie tego, co zostało zbudowane, od tego, co działa {#understand-what-is-built-and-what-is-running}

Projekt może posiadać wiele stosów. Wydanie to zapisana kompilacja, którą można
wdrożyć na kilku stosach; samo jej zbudowanie lub pobranie nie uruchamia żadnej
aplikacji. Te obserwacje należy rozdzielać:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczby aplikacji i osiągalność węzłów |
| Ostatnie zapisane wdrożenie | Najnowszy wpis audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i w jakim momencie |
| Migawka publikacji Git | Odnotowany wynik publikacji źródeł z chwili kompilacji; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** wymienia
jego stosy, rozmieszczenie, liczbę uruchomionych i skonfigurowanych aplikacji
oraz ostatnie zapisane wdrożenie. Ten sam widok pojawia się w szczegółach
wydania oraz stosu, a odnośniki między stosami i wydaniami łączą oba widoki.
Lista artefaktów zlicza zasoby przechowywane na kontrolerze w ramach wybranego
filtra projektu. Nie jest to liczba aktywnych wdrożeń. Etykieta **Wysokie
obciążenie hosta** oznacza, że pięciominutowe średnie obciążenie hosta
budowania przekroczyło liczbę rdzeni CPU w momencie zakończenia testów; wyniki
bramek pozostają niezależne.

Na przykład `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa wyłącznie stos zdalny. Historyczne wydanie
widoczne obok `test` nie dowodzi, że te procesy nadal korzystają z tamtej
kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele raportują
zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót
SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas
weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla
**Zweryfikowano wydanie startowe** wyłącznie wtedy, gdy każda zaobserwowana
działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące węzły
równorzędne, starsi właściciele, sprzeczne manifesty oraz mieszane wydania
pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt dopuszczony przy
uruchomieniu; nie sprawdza ono w sposób ciągły kodu już załadowanego do pamięci.
Nigdy nie wnioskuj o tożsamości uruchomienia na podstawie ostatniego wpisu
audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny
węzeł lub nieudane żądanie inwentaryzacji pozostaje w stanie nieznanym, a nie
zatrzymanym lub pustym. Potwierdzenia uruchomienia opierają się na zaufaniu do
węzła, właściciela procesu oraz lokalnego systemu plików; nie są podpisanymi
zdalnymi atestacjami chroniącymi przed przejętym hostem ani innym procesem
działającym z uprawnieniami tego samego użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie
od identyfikatora `launchId` w potwierdzeniu. Wspólny moduł odczytu wymaga
zgodności tych wartości, gdy właściciel dostarcza generację. Obejmuje to workery
wątkowe, pule procesów oraz aplikacje składające się wyłącznie z workerów,
które nie mają pojedynczego głównego PID; `pid: null` nie oznacza, że taka
aplikacja została zatrzymana. Podmiana procesu potomnego unieważnia bieżące
potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna podmiana
powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska loadera
przed utworzeniem nowego procesu. Gdy skład grupy się ustabilizuje, właściciel
ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne,
aktywne procesy potomne nadzorcy oraz workery puli obserwowane przez cały czas
trwania tego sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący
worker lub równoległe zatrzymanie sprawiają, że powód pozostaje jawnie oznaczony
jako **niezgłoszony**. Normalny recykling workerów pozwala zatem odzyskać
zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo
zakończona zmiana rozmiaru puli może potwierdzić rzeczywistych członków grupy;
gotowość i żądana liczba workerów pozostają osobnymi obserwacjami.

Nieaktualnej generacji ani generacji o błędnym formacie nie da się uratować
dodatnim PID. Starsi właściciele bez generacji zachowują odczyt oparty na PID;
aplikacje bez głównego PID pozostają **niezgłoszone**, dopóki zaktualizowany
właściciel nie będzie mógł zaobserwować ich uruchomienia. Sama aktualizacja
backendu nie może wytworzyć tego brakującego dowodu. W stosach rozproszonych
każda fizyczna replika ma własną generację i potwierdzenie; wiersz zagregowany
nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie wyłącznie do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje pozwalają w pełni ustalić raport;
`2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie lub
niedostępną historię bądź inwentaryzację; `1` oznacza błąd polecenia. Format
JSON rozdziela `inventory`, `history` oraz `runningRelease` dla każdego stosu.
Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla
zgodności i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji
**Sprawdź zainstalowane pliki** w wierszu stanu wdrożenia stosu albo flagi
`--inspect-installed` w CLI. Jest to jawna operacja wyłącznie do odczytu dostępna
dla obserwatorów; nigdy nie uruchamia się podczas odpytywania statusu i nigdy nie
restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami procesu,
czasu startu i punktu wejścia od właściciela, a następnie oblicza skróty
zachowanych archiwów oraz bieżącego bootstrapu. Kontroler porównuje skrót
SHA-256 **oraz liczbę bajtów** każdego archiwum z każdym pasującym manifestem
projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji.
Zmieniony bootstrap lub inna zgłoszona kompilacja frameworka oznaczają stan
**zmodyfikowany**. Ponownie użyte artefakty mogą pasować do kilku wydań:
wszystkie kandydackie wydania pozostają widoczne jako niejednoznaczne. Zgodny
bootstrap to tylko częściowe sprawdzenie instalacji; pozostałe pliki oraz kod
załadowany do pamięci nie zostały potwierdzone. Obserwacje dyskowe nigdy nie
tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy
węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany zaszłe w
trakcie inspekcji pozostają jawne zamiast stawać się fałszywym dopasowaniem.
Format JSON dodaje osobną kolekcję `installed` bez modyfikowania
`runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja
również kończą się kodem wyjścia `2`.

Zakres inspekcji jest ograniczony: jedno skanowanie na węzeł, maksymalnie 32
uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB
danych wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają
dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe węzła
mają limit 45 sekund. Dla stosu sprawdzanych jest maksymalnie 16 węzłów przy
czterech równoczesnych żądaniach, a wszystkie węzły pominięte z powodu limitu
czasu są raportowane. Większe instalacje lub brakujące źródła wymagają
odrębnego sprawdzenia integralności. Od obserwatora nie są przyjmowane żadne
ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zapisane wdrożenie. Etykieta
**Git: publikacja odnotowana** oznacza, że manifest odnotował pozytywny wynik
publikacji źródeł. Etykieta **Git: nieopublikowane źródło** oznacza wynik
negatywny, w tym źródło jawnie lokalne. Etykieta **Git: niezweryfikowane**
oznacza, że proces budowania nie zdołał potwierdzić publikacji. Te etykiety
opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, stan przesłania
do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same
zapisane w pamięci podręcznej zdalne referencje nie wystarczają do potwierdzenia
publikacji. Starsze manifesty zachowują słabszą obserwację opartą na referencjach
śledzących zdalne repozytorium, wykonaną przez ich builder; aktualizacja Console
nie wzmacnia ani nie przepisuje tamtych potwierdzeń. Aby uzyskać nową
obserwację, wykonaj ponowną kompilację. Istniejąca polityka stosu
`requireOnRemote` nadal ocenia odnotowany wynik, dzięki czemu aktualizacja nie
unieważnia po cichu przypiętych wydań ani możliwości wycofania.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanonicznym
projektem/stosem i wybiera najnowszy wpis. Sprzeczne wpisy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie trzeba dodatkowo deklarować
projektu.

Bezpieczny w przeglądarce punkt wejścia `@omnitron-dev/omnitron/release-reading`
eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API
stosów oraz audytu bez konfigurowania, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` oraz `link:` w profilu deweloperskim są rozwiązywane względem obszaru roboczego konsumenta, w tym również dla zależności przechodnich. Użyj `omnitron sdk registry` dla opublikowanych pakietów albo `omnitron sdk vendored` dla archiwów zapisanych w repozytorium.

Lokalny pakiet zbiorczy zawiera pakiety z obszaru roboczego oraz lokalne
nadpisania archiwów `file:`. Pobiera z pnpm efektywne nadpisania, sprawdza nazwę
pakietu w każdym archiwum i zapisuje jego wersję oraz sumę SHA-256 w pliku
`BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące
archiwum lub archiwum znajdujące się poza źródłowym obszarem roboczym przerywa
kompilację błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest
ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum w
trakcie pakowania kończy kompilację błędem. Zawartość archiwów, konfiguracja
rozwiązywania zależności i pliki lockfile również wpływają na pamięć podręczną
kompilacji aplikacji, w tym przy podmianach tej samej wersji.

Zależności bezpośrednie oraz opcjonalne korzystają z tego samego nadpisania co
zależności przechodnie. Zachowywane są również nadpisania wersji z repozytorium
pakietów. Pliki binarne specyficzne dla platformy są instalowane na hoście
docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na
system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik
lockfile, usuń lokalne nadpisanie archiwum i zweryfikuj czystą instalację przed
wdrożeniem.

### Weryfikacja zależności z repozytorium pakietów {#promoting-a-dependency-from-npm}

Przy skoordynowanym wydaniu Xec lub Kysera porównaj każdą dokładną wersję z
zapisaną sumą SHA-512 wydawcy. Przyjęte przesłanie pakietu, tag dystrybucyjny
oraz archiwum możliwe do pobrania mogą pojawić się w różnych momentach. Pobierz
pakiet według nazwy i dokładnej wersji przy użyciu czystej pamięci podręcznej,
aby przetestować ten sam indeks co podczas instalacji. Jeśli ten odczyt zwróci
`ETARGET` po przyjęciu przesłania przez npm, zachowaj pierwotne potwierdzenie i
ponów próbę w miarę aktualizacji indeksu repozytorium pakietów.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj sumę SHA-512 pobranych bajtów zarówno z wartością integralności
podawaną przez repozytorium pakietów, jak i z potwierdzeniem przygotowania
(Omnitron 0.4.45 przypina Xec `0.13.11` oraz Kysera `0.10.8`). Gdy cała partia
jest zgodna, zaktualizuj jednocześnie manifesty i plik lockfile. Każdy wyjątek
od minimalnego wieku wydania ograniczaj do dokładnej, zweryfikowanej wersji
pakietu. Uruchom dwie kompilacje z osobnych, czystych kopii repozytorium przy
użyciu tego samego pliku wykonywalnego Node, tej samej wersji pnpm oraz tego
samego celu. Porównaj środowisko uruchomieniowe, archiwa aplikacji i zasoby
statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem
docelowego środowiska uruchomieniowego. Wpisy aktywnych wydań nadal wskazują na
swoje pierwotne skróty.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w obszarze roboczym projektu lub uruchom polecenie
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do przygotowania środowiska oraz
dostarczania na wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby
skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy
współdzielące host oraz nazwę aplikacji mają oddzielne obserwacje. Najnowszy
raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci
kontrolera. Starszy kontroler może zwracać raporty bez tożsamości obszaru
roboczego. Console ukrywa je za jawną kontrolką. Widok **Audyt** służy do
przeglądania odnotowanych uruchomień, a **Wydania** pokazują dowody na to,
który artefakt załadował dany proces.

## Walidacja połączonych kopii źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię repozytorium Omnitron.
Narzędzie budujące wydania odtwarza ten względny układ przy użyciu czystych
klonów przypiętych commitów. Narzędzia aplikacyjne mogą korzystać z tej samej
walidacji poprzez dostępny wyłącznie w Node punkt wejścia
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów źródłowych, cele spoza obszaru
roboczego oraz układy wychodzące poza odizolowany katalog kompilacji. Narzędzia
muszą także sprawdzać, czy zainstalowane dowiązania i manifesty pakietów
istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią
repozytorium. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie
modułu frameworka nie wpływa na to, czy układ jest odtwarzalny.

## Weryfikacja wdrożonego systemu {#verify-the-deployed-system}

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie dowodzi, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Implementację sond dostarcza projekt.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejściowego: `--on-node` albo `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Odnotowane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zamienia go w zaliczoną bramkę kontrolną.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj opcję `releaseStore` w konfiguracji demona i przechowuj jej poświadczenie
w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pull sprawdza otrzymane wydanie przed udostępnieniem go lokalnie.
Opcja `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` nadpisuje obiekty,
gdy magazyn okaże się uszkodzony; jest to jawna operacja naprawcza.

### Prywatny magazyn S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budowania na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy węzły budowania mogą się z nim łączyć bezpośrednio. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej skonfiguruj węzeł budowania na hoście magazynu, używając jej lokalnego punktu końcowego. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania i Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje jedynie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem rejestracji węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz zakres uprawnień konta z prawem zapisu do obiektów jego projektu, a kontom do odczytu przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta inspekcja odczytuje konfigurację. Potwierdź faktyczne dostarczenie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują na osobne usługi, chyba że trasa została skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisem indeksów w formacie 2 do współdzielonego zasobnika.

W przypadku współdzielonego magazynu wystawiaj niezależne poświadczenia do zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom z prawem zapisu uprawnienia do warunkowego PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście magazynu. Zweryfikuj dostęp na syntetycznym wydaniu przed przypisaniem profilu roboczego. Konto tylko do odczytu nie może zapisać danych, węzeł budowania nie może zapisać ich w prefiksie innego projektu, a anonimowe żądanie GET znanego indeksu musi zakończyć się błędem. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać dyrektyw `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i zapewnij kontu prawo odczytu autoryzowanych kluczy publicznych. Potwierdź faktycznie obowiązującą politykę za pomocą `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucane miejsce docelowe. Przechowuj poświadczenia SSH oraz poświadczenia S3 w skarbcach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisaną stopką (unsigned trailer) w warunkach opisanych w komunikacie producenta. Odizolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Komunikat bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odzyskiwania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune raportuje, co zostałoby usunięte. Przez RPC (`OmnitronRelease.prune`)
oraz w Console w sekcji **Wydania → Czyszczenie** usunięcie wymaga 64-znakowego szesnastkowego skrótu `review`
zwróconego przez podgląd (przestarzała opcja `apply: true` jest odrzucana) i obsługuje
zawężanie zakresu do pojedynczego projektu. Zatwierdzone czyszczenie chroni wydania wskazane przez najnowsze
wpisy historii wdrożeń oraz aktywne wybory stosu (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease`, a także dowody działania
workerów lub odbiorców). Jeśli ta historia jest niedostępna
lub zapisane wydanie nie ma tożsamości, zwykłe zatwierdzone czyszczenie odmawia wykonania. Ta
ochrona nie atestuje bieżącej tożsamości procesu; przed usunięciem jawnie zachowaj artefakty
do odzyskiwania i zbadaj wdrożenia wykonane poza standardowym obiegiem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
nadal musi być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektowych {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia do obsługi kont należą do repozytorium
aplikacji. Omnitron zapewnia transport między węzłami, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera używa zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z nazwy zarejestrowanego projektu, zamienionej na wielkie litery ze znakami interpunkcyjnymi
zastąpionymi podkreślnikami. Wartości wykorzystują rzeczywisty prefiks kontenerów stosu. Projekt
o nazwie `sample` otrzymuje zatem `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia serwerowy/CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól
demonowi przechowywać poświadczenia transportowe w swoim skarbcu. Standardowe CLI oraz potoki
w Console pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok może zakończyć się powodzeniem po samym przygotowaniu kompilacji. Aby sprawdzić, czy
aktywował również docelową aplikację, zweryfikuj osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze w
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy było to przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia zero i końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` oraz pasujące pole `deployment`. |

Użyj funkcji `checkedDeploymentCatalog` na pierwszych dwóch wynikach wykrywania ograniczonego zakresem.
Odrzuca ona niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić bieżący stan procesu, zapoznaj się z sekcją
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Przegląd poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl artefakty kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Obserwuj rozmieszczenie stosów, stan procesów oraz odrębną historię wdrożeń |
| `omnitron release show <id>` | Przejrzyj commity, bramki kontrolne oraz artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Prześlij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj politykę retencji |

Użyj flagi `--help` dla dowolnego polecenia, aby zobaczyć pełny zestaw opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego na podstawie wersji pakietu i skrótu (digest) artefaktu. Ponowna instalacja tej samej wersji pakietu nie czyści aktualnie działającego katalogu. Nieudany transfer, błąd walidacji archiwum lub niepowodzenie sprawdzenia środowiska docelowego pozostawiają istniejące pliki aplikacji na miejscu. Zweryfikowane wydania nigdy nie instalują pakietów po dostarczeniu. Jawna, starsza ścieżka pakietu deweloperskiego ma własne kontrole instalacji i silnika uruchomieniowego; nie stanowi ona mechanizmu awaryjnego dla odrzuconego zweryfikowanego wydania.

Potwierdzenie instalacji utrwala niezmienione SDK i ładunek aplikacji, tożsamości producenta i konsumenta, dokładny cel wykonania oraz powiązanie z fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela zostaje odrzucone, nawet jeśli bajty jego SDK są identyczne. Etap przygotowania nie wykonuje kodu żadnego modułu aplikacji. Zainstalowany wpis musi przejść weryfikację potwierdzenia przed introspekcją startową (bootstrap) lub uruchomieniem skryptu; brakujące albo zmodyfikowane potwierdzenie nie może po cichu przekształcić go w aplikację deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą pomyślnie się zainstalować i przejść migracje przed opublikowaniem nowych definicji startowych. Jeśli choć jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już jednak zostać zatwierdzone: nie jest to transakcja obejmująca wszystkie bazy danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta (zachowując jego hooki) oraz zapisuje prywatne pliki startowe metodą atomowej podmiany plików. Prywatna migawka stanu rejestracji na węźle umożliwia przywrócenie poprzedniej konfiguracji po niepowodzeniu publikacji lub rejestracji. Publikacja obejmująca wiele plików może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane — sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Kompilacja z wyprzedzeniem względem działającego checkoutu {#published-source}

Załóżmy, że czysty checkout wpisany do rejestru musi pozostać na rewizji A, podczas gdy jego opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji `builder` w osobnej, prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA dla A. Aktualnie przełączona gałąź, jej lokalna referencja gałęzi oraz HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA dla B — innego commita będącego potomkiem A. Lokalna referencja śledząca zdalne repozytorium oraz gałąź rozgłaszana przez serwer zdalny muszą wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 (małymi literami) zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć dokładnie jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Wystawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając wpisany do rejestru checkout oraz jego zależności bez zmian. Zmiana którejkolwiek rewizji lub zdalnego repozytorium przed wysłaniem operacji blokuje aktualizację. Zachowaj tę samą politykę na etapach przeglądu, przygotowania, aktywacji oraz uzgadniania stanu po utracie odpowiedzi. Późniejsza zmiana na gałęzi nie pozwala ustalić, czy wysłana operacja została wykonana — przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza opcję `--watch`. Pomiń `publishedSource`, aby śledzić lokalną gałąź. W przypadku przekazania backendu (handoff) osobno zweryfikuj wszelkie [historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, kompilacje po stronie wystawcy i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i wykonywanie selektywnych testów:** przed uruchomieniem kompilacji podejrzyj, które bramki testowe zostaną wykonane dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego `--test-scope <digest>` wiąże kompilację dokładnie z tym wyborem; pamiętaj, że płytkie klony bez historii dla `--test-base` nie są w stanie udowodnić zbioru dotkniętych zmian). Projekty implementujące selektywne bramki udostępniają
  `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta mogą również egzekwować `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Kompilacje po stronie wystawcy i pakiety rejestru offline:** deleguj budowanie wydania do przyłączonego węzła wystawcy za pomocą `omnitron release build ... --issuer <node-id> --run-id <uuid>` (albo przejrzyj plan kompilacji przy użyciu `omnitron release plan-build ... --capture-for --workflow --issuer ...`). W przypadku kompilacji po stronie wystawcy na systemie Linux x64 bez dostępu do działającego rejestru przekaż zweryfikowaną kopię lustrzaną offline poprzez `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline oraz natywnego znacznika `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje zarówno `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych kompilacji webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja lokalnie dołączonego SDK (vendored) i przygotowanie wycofania:** dołącz czystą rewizję Omnitron do repozytorium za pomocą `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>` i zaadoptuj ją poleceniem `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`. Przed przełączeniem stosu konsumenta na nowe wydanie SDK z rejestru przygotuj jego migawkę do wycofania za pomocą `omnitron sdk registry --prepare <candidate> --previous <checkout> --check`.

### Pule niezmiennych zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty przeglądarki w trakcie wdrożeń frontendu, zachowuj wcześniejsze zasoby z hashem w nazwie w puli niezmiennych zasobów na hoście pod ścieżką `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz kompletny manifest SHA-256 całego katalogu. Publikacja odrzuca kolizje adresów URL o różnej zawartości bajtowej, utrwala oczekujący manifest na potrzeby odzyskiwania po awarii i zwraca prawdziwe odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów (nigdy strony zastępczej HTML aplikacji SPA). Skrypty wdrożeniowe po stronie serwera mogą używać `RemoteDeployer.carryPreviousBuildForward` (z zakresem ograniczonym do właściciela), `immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets` (`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy podczas obsługi ruchu przez dotychczasową witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj przygotowania (staging) podczas **pierwszego** dostarczenia Files. Z poziomu zbudowanego checkoutu kontrolera z przejrzaną polityką aplikacji zatrzymaj się na etapie przygotowania, aby zweryfikować wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Etap przygotowania weryfikuje drzewo kandydata, podczas gdy oryginalna witryna nadal obsługuje ruch. Istniejące przygotowanie zachowuje swoje pierwotne wejścia. Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz przejrzane drzewa źródłowe i docelowe. Powrót również weryfikuje wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, oba węzły muszą obsługiwać flagę `--stage-gateway-lua`. Dodaj ją obok `--stage-direct-gateway` podczas pierwszego przygotowania. W zamontowanym drzewie może zmienić się tylko jeden zwykły plik `lua/<name>.lua` z uprawnieniami `0644`. Katalog musi pozostać zamontowany tylko do odczytu w tym samym kontenerze bramy.

Podczas zatrzymania z zachowaniem infrastruktury odbiorca weryfikuje zamontowane bajty, testuje konfigurację i po walidacji zezwala na jedno przeładowanie. Musi zaobserwować stabilne procesy robocze (workery) zastępujące poprzednie pod tym samym procesem nadrzędnym (master). Blokada serwisowa (fencing) bramy wykorzystuje operacje compare-and-set w skryptach Lua dla Redis na kluczach wdrożenia i powiadomień, a zarówno aktualizacje hosta, jak i wdrożenia aplikacji weryfikują ścieżki `/` oraz `/api/main/health` (wymagając odpowiedzi JSON z `status: "online"` i odrzucając stronę zastępczą HTML aplikacji SPA) w ramach jednej generacji bramy i jednego tokenu sondy. Wysyłanie wdrożenia aplikacji korzysta z `OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe liczniki prób kontrolera, aby przerwane wysłanie można było bezpiecznie wznowić raz, wymagając 3 świeżych poprawnych obserwacji stanu w odstępie co najmniej 5 sekund oraz weryfikując `builder.sdk` i uchwyty puli workerów); nienadzorowane wdrożenia na systemie Linux można również realizować przez `pnpm exec xec update deploy <policy>`. Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od oczekiwanego stanu, zachowaj obie kompilacje, zapis zatrzymania oraz dziennik odbiorcy. Przed podjęciem kolejnego działania uzgodnij stan operacji. Nie powtarzaj przeładowania.

Jeśli przesłanie plików do bramy bezpośredniej zostanie odrzucone przed publikacją, odbierające CLI kończy działanie błędem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji. Zarówno kontroler, jak i odbierające CLI mogą przejrzeć pojedynczą ponowną próbę obejmującą wyłącznie zasoby statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń flagi `--stage-direct-gateway` i `--stage-gateway-lua` podczas przeglądu i ponownej próby; Xec odzyskuje pierwotne wejścia etapu przygotowania z dziennika przygotowania. Przegląd weryfikuje pierwotne żądanie, oba zainstalowane drzewa aplikacji po stronie odbiorcy, aktywny selektor oraz dowód odmowy (protokół 1 sprawdza pojedyncze nienaruszone odrzucone przesłanie pod kątem zgodności rozmiaru archiwum i skrótu SHA-256; protokół 2 weryfikuje typowaną pieczęć odmowy). Ponowna próba przygotowuje wyłącznie drzewo statyczne bez ponownej instalacji aplikacji, przełączania selektora ani przeładowywania bramy.

Dla lokalnego stosu z katalogu roboczego z zachowanymi kontenerami zobacz [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git i aktywnych zamontowanych plików. Po zimnym starcie na wyłączonym lokalnym stosie bez aktywnego monitora infrastruktury najpierw sprawdź zachowane kontenery poleceniem `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (które oznacza `coldGateway: true` i wymaga jawnego `--review <digest>`, aby utrwalić `retainedGatewaySha256`), a następnie uruchom `omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`. Potwierdzenie bramy po zimnym starcie pozostawia aplikacje zatrzymane (`savedStart: null`, `launch: "separate-review-required"`) i nie upoważnia do uruchomienia, aktualizacji SDK, wykonania kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby publiczne. Wybierz jeden identyfikator węzła albo `--local` i przekaż `--request` wraz z właścicielem oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie raportuje pliki dodane oraz ponownie użyte. Dzięki temu stare fragmenty z hashem w nazwie mogą pozostać dostępne dla przeglądarek podczas przełączenia.

Protokół wdrożeniowy wykorzystuje ukryte polecenia po stronie odbiorcy uruchamiane jako przyłączone konto usługowe z prywatnymi deskryptorami archiwów o uprawnieniach `0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz weryfikacją tożsamości deskryptora przed publikacją: `omnitron fleet verify-published` sprawdza oba zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static` weryfikuje konto usługowe i prywatny katalog blokady, `omnitron fleet receive-static` strumieniuje i waliduje archiwum przez standardowe wejście (stdin), `omnitron fleet review-static` sprawdza dowód odmowy w trybie tylko do odczytu, `omnitron fleet select-static` weryfikuje lub przełącza bezpośredni selektor, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną publikację. Uruchamiaj przejrzany przepływ wdrożeniowy zamiast wywoływać te polecenia robocze ręcznie. Zobacz [przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/HOST-UPGRADES.md).

Informacje o addytywnych migracjach PostgreSQL wymagających przygotowania kompatybilnego wydania powrotnego dla tego samego SDK (`xec recovery-handlers`), weryfikacji historycznych programów migracyjnych z rejestru (`reviewRegistryCliRelease`) oraz koordynacji przyłączonego właściciela danych PostgreSQL (`xec migrate-release`) znajdziesz w sekcji [Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje wykaz obsługiwanych aplikacji z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona zostaje przechwycony i ponownie użyty podczas kontrolowanego restartu bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą przejść testy stanu zdrowia właściwe dla poszczególnych aplikacji.

Nowe węzły bez skonfigurowanego środowiska uruchomieniowego domyślnie otrzymują Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź kompatybilność silników aplikacji i użyj jawnie ograniczonej konfiguracji środowiska uruchomieniowego lub nadzorcy procesów (supervisor) podczas aktualizacji hosta, na którym działa inne oprogramowanie.
