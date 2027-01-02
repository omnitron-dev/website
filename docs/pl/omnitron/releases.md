---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowaj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "5ddac7f63569c6ef"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrożenia. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Budowanie przebiega w czystych klonach i zapisuje swoje bramki,
artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel środowisku budowania osobny dostęp do odczytu. Przed utworzeniem wydania zweryfikuj, czy przypięte wersje są dostępne.

Zatwierdź dokładne wersje platformy w katalogu pnpm oraz wynikowym pliku
lockfile rejestru. Mając lokalną kopię roboczą frameworka, użyj `omnitron sdk init`,
aby przygotować niewielki hook pnpm dla repozytorium konsumenta. Zatwierdź ten
hook oraz zaktualizowany plik lockfile. Przed przełączeniem zainstalowanych
zależności zatrzymaj aplikacje działające z drzewa roboczego. W przestrzeni
roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich pakietach importujących w przestrzeni roboczej. Prywatny profil w
katalogu `.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz plik blokady pnpm
dla standardowych instalacji, poleceń testowych i środowisk IDE. Pozostaw to
polecenie uruchomione podczas edycji platformy. Obserwuje ono zmiany w źródłach,
czeka na pomyślne zakończenie budowania, a następnie odświeża dotknięte nimi
działające aplikacje, które mają włączoną politykę obserwowania we wskazanym
lokalnym stosie. Frontend Vite może serwować zbudowane moduły wybranych
pakietów swoją zwykłą ścieżką HMR. Pomiń `--stack`, aby samodzielnie
odpowiadać za przeładowywanie aplikacji. Użyj `--no-watch`, aby zainstalować
profil osobno. Wznów obserwowanie poleceniem `omnitron sdk dev --stack dev`.
Zapisany wybór zostaje zachowany, ale watcher jest procesem działającym na
pierwszym planie: zatrzymuje się po zakończeniu tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności i wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładnie poprzednie bajty SDK bez ponownego budowania ani ponownego
rozwiązywania zależności. Umieść pamięć podręczną na wolumenie deweloperskim
z wystarczającą ilością miejsca na zgłoszoną liczbę zachowywanych bajtów.
Jawne jednorazowe przebudowanie lub uruchomienie po przeglądzie również
zachowuje kopię odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięci
podręcznej Turbo może nadal nadpisać pliki w katalogu wyjściowym.

Dla drzew `node_modules` o rozmiarze `8 MiB` lub większym migawki odzyskiwania
środowiska deweloperskiego i rejestru używają **formatu 1 obrazu odzyskiwania
SDK** — dwóch prywatnych plików (`data` jako strumienia sekwencyjnego oraz
`index` zapisującego skróty SHA-256 poszczególnych stron, skróty plików, prawa
dostępu, znaczniki czasu, katalogi i dowiązania symboliczne). Przywracanie
migawek formatu 1 wymaga CLI obsługującego format 1 obrazu (wcześniejsze
migawki katalogowe pozostają możliwe do odczytu). `omnitron sdk dev --prepared`
odczytuje aktywną instalację i obraz odzyskiwania współbieżnie, a
`preflightRuntimeRegistrySdks` z góry sprawdza status Git, weryfikuje
współbieżnie do dwóch katalogów głównych SDK i współdzieli deterministyczne,
sparsowane dowody z archiwów (`archiveScope`) między operacjami odczytu.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK podaje nazwę następnej fazy
oraz czas trwania ukończonej fazy wraz z łącznym czasem, jaki upłynął.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Zgłaszana liczba MiB obejmuje zależności i wynikowe pliki budowania.

Odczyty plików, sprawdzanie danych wejściowych, obliczanie skrótów
potwierdzeń, weryfikacja archiwów oraz niezależne kopie działają z ograniczoną
współbieżnością (równoległe kopiowanie sąsiednich drzew we współdzielonych
torach, przerywalne obliczanie skrótów w wątkach roboczych dla nietrywialnych
drzew oraz współdzielony limit deskryptorów plików podczas weryfikacji
zainstalowanych archiwów frameworka). Wiersze postępu zgłaszają ukończone
zwykłe pliki, dowiązania symboliczne i logiczne MiB najwyżej raz na 2 sekundy
w fazie `retain` oraz raz w fazie `verify` (obejmując bajty logiczne, w tym
odrzucone kandydaty z pamięci podręcznej i sklonowane pliki, a nie fizyczne
zajęcie dysku). Dowód zapisuje zawartość, prawa dostępu oraz dowiązania
symboliczne w deterministycznej kolejności. Jeśli kopiowanie nie powiedzie się,
wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego
katalogu przejściowego. Odzyskiwanie odrzuca obce zmiany lub przerwany zapis,
którego własności nie da się ustalić. Przed odzyskiwaniem zatrzymaj konsumentów
źródeł; przekroczenie limitu czasu nie jest dowodem, że poprzedni proces
zapisujący zakończył pracę.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót watcherowi SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Watcher buduje SDK i zleca jedno uruchomienie dla tego zatrzymania. Pierwsze
potwierdzone generacje aplikacji ustanawiają potwierdzenia SDK. Jeśli odpowiedź
zostanie utracona, sprawdź zgłaszany stan przed kolejną próbą. Aplikacje, które
samodzielnie zarządzają HMR (`watch: false`), są zgłaszane osobno. Dodaj
`--no-watch`, aby wykonać pojedyncze uruchomienie po przeglądzie.

Polecenie `omnitron --json sdk status` zgłasza aktywne źródło pochodzenia oraz
liczbę zweryfikowanych importów. Dodaj `--explain`, aby uzyskać diagnostykę
offline porównującą lokalne metadane rejestru, rewizję/drzewo kopii roboczej,
plik lockfile/dane wejściowe, rozwiązane wersje SDK oraz `previous.identity`
(oznaczając starsze potwierdzenia macOS jako `device-changed-without-uuid` —
nowe potwierdzenia macOS wiążą UUID wolumenu APFS z numerem i-węzła, dzięki czemu
ponowne montowania pozostają możliwe do zweryfikowania, a
`verifyPreparedRegistryInputs` obsługuje migrację ze starszych potwierdzeń
opartych na numerze urządzenia) bez kontaktu z właścicielem wykonania
(`admission: "not-checked"`). Dodaj `--stack dev`, aby sprawdzić istniejące
potwierdzenia względem bieżących generacji właściciela, w tym łańcuchy
zaakceptowanych aktualizacji środowiska uruchomieniowego `local-sync`
weryfikowane na podstawie punktu odniesienia `registrySdk` tylko do odczytu,
zapisanego podczas przygotowywania lokalnego środowiska uruchomieniowego po
przeglądzie (rozwiązuje on granicę dowiązanego `registeredPath` do jego
fizycznego `root` i nigdy nie modyfikuje potwierdzeń instalacji ani nie
autoryzuje wyboru lub odzyskiwania SDK). Aby potwierdzić jedno świeże
uruchomienie `preserve` (lub zmianę ograniczoną do podanych
`staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK z rejestru bez
ingerencji w inne stosy, uruchom
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Rewizje repozytorium konsumenta w `sdk reattest` i przejściach SDK przyjmują
pełne identyfikatory obiektów Git zapisane małymi literami w formacie
**SHA-1 (40 hex)** lub **SHA-256 (64 hex)** zgodnym z
`--show-object-format=storage` — skrócone hashe i tagi są odrzucane, obie kopie
robocze w przejściu lub przeglądzie statycznym muszą używać tego samego formatu
obiektów konsumenta, a rewizje frameworka i środowiska uruchomieniowego
(`--omni-commit`, `--reader-commit`, `framework`) pozostają 40-znakowym SHA-1.
Podczas inspekcji lokalnych projektów równorzędnych przypinających inną wersję
pnpm w `sdk registry --prepare/--check/--review` ustaw
`OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę do pliku wykonywalnego
pnpm. Podczas **pierwszego** ograniczonego zakresem przejścia na rejestr
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` z
`--prepare` lub `--prepared --start-stopped` i bez wcześniejszego potwierdzenia
uruchomienia SDK) planer może zachować jedną konkretną, zatwierdzoną łatkę
`@omnitron-dev/prism@<semver>` pod ścieżką `patches/<name>.patch` (zwykły blob
Git `<= 1 MiB`, wskazany w `pnpm-workspace.yaml` i przypięty skrótem SHA-256 w
pliku lockfile) na potrzeby wycofania zmian po ścisłej weryfikacji w pamięci
dokładnych podmian tekstu LF w maksymalnie 16 plikach `dist/**/*.js` /
`dist/**/*.d.ts` (łącznie `<= 8 MiB`); zweryfikowana łatka pojawia się w
`plan.before.rollbackPatch` (objętym skrótem przeglądu), natomiast kandydujące
wydanie musi przejść na inną wersję `@omnitron-dev/prism` oraz inny commit
frameworka **bez** żadnych łatek `@omnitron-dev/*`. Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie
odpowiadające dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i skróty SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty w pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać tego źródła wejściowego podczas budowania wydań. W przypadku wydania typu vendored podaj pełną rewizję frameworka za pomocą `--omni-commit` oraz repozytorium źródłowe do odtworzenia kompilacji. Narzędzie budujące sprawdza archiwa przed instalacją projektu. Użyj `omnitron sdk recover`, jeśli przełączanie dystrybucji zostało przerwane.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Ukierunkowane budowanie rozwiązuje te same nazwy stosów co demon. Odczytuje ono
`omnitron.stacks.json` ze wskazanego w rejestrze katalogu w czystej kopii
roboczej, a następnie stosuje deklaracje z pliku ekosystemu, które mają
pierwszeństwo przy kolizjach nazw. Wybór artefaktów, programy migracji baz
danych oraz pliki statyczne bramy używają tej rozwiązanej mapy. Nieprawidłowy
plik stosów zatrzymuje budowanie.

Dodaj do rejestru katalog zawierający konfigurację ekosystemu. Narzędzie
budujące klonuje całe repozytorium w wybranym commicie i odczytuje tę
konfigurację ze ścieżki zapisanej dla niej w rejestrze. Zaczynając od tego
miejsca, szuka najbliższego zatwierdzonego pliku `pnpm-lock.yaml` w kierunku
katalogu głównego repozytorium. Katalog tego pliku lockfile odpowiada za
instalację zależności, budowanie przestrzeni roboczej oraz bramki. Zagnieżdżona
konfiguracja może współdzielić plik lockfile monorepo. Manifest zapisuje jej
ścieżkę względną w polu `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
bootstrapowej. Podczas pakowania narzędzie budujące rozwiązuje jego publiczny
punkt wejścia wewnątrz grafu zainstalowanej aplikacji. Zależność Titan
dostarczana wyłącznie przez nadrzędną przestrzeń roboczą nie przechodzi tego
sprawdzenia przed zapisaniem archiwum.

Buduj z czystych commitów projektu i frameworka z użyciem zatwierdzonych plików
lockfile oraz przypiętego w nich menedżera pakietów. Znacznik czasu kompilacji
w czystym pakiecie frameworka odpowiada czasowi commita; wpis wydania zapisuje
moment faktycznego wykonania budowania. Eksport źródeł bez metadanych Git może
podać wartość `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych jako znacznik
kompilacji. CI porównuje skróty SHA-256 dwóch niezależnie skompilowanych i
spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub uprawnień
wykonywania zmienia hash.

Identyczne hashe archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują one działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla systemu macOS uruchomią się w systemie Linux. Podczas sprawdzania
stosu użyj potwierdzenia uruchomienia oraz środowiska uruchomieniowego miejsca
docelowego.

### Wybór miejsca przechowywania kompilacji {#choose-build-storage}

Natywne narzędzie budujące, katalog wydań, inspekcja artefaktów oraz
czyszczenie używają tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania
znajdują się w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`).
Ustaw tę zmienną zarówno w środowisku kontrolera, jak i CLI, aby umieścić kopie
robocze źródeł, zainstalowane zależności budowania, logi oraz artefakty na
dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna, a sam katalog musi już istnieć.
Niedostępny dysk kończy operację błędem; Omnitron nie tworzy zastępczej ścieżki
montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki budowania
korzystają z unikalnego prywatnego katalogu w głównym katalogu tymczasowym
systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy
proces potomny otrzymuje ten prywatny katalog; normalne zakończenie, błąd i
anulowanie usuwają go. Nagłe przerwanie procesu budowania może pozostawić dane
robocze. Utrzymuj krótką ścieżkę głównego katalogu tymczasowego, gdy testy
tworzą gniazda Uniksa. Flaga `--keep-source` zachowuje kopie robocze źródeł,
ale nie pliki tymczasowe.

Wybór miejsca przechowywania należy do hosta. Nadpisania zmiennych środowiskowych
dla pojedynczej kompilacji nie mogą zmienić tych ścieżek. Zmiana katalogu nie
migruje istniejącego katalogu wydań: zachowaj jego artefakty i wpisy w rejestrze
oraz skoordynuj ewentualne przeniesienie z aktywnymi kompilacjami i
wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie poprzez
swoją standardową aktywację po przeglądzie.

### Kwalifikowanie osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej repozytorium przy użyciu docelowej wersji Node oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie `verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu `node_modules` innej kopii roboczej współdzieli również stan obszaru roboczego i dowiązania tej kopii; same zgodne pliki blokady (lockfile) nie czynią z niego instalacji właściwej dla bieżącej kopii. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure) menedżera pakietów. W świeżej kopii roboczej uruchom zadeklarowane sprawdzenia projektu w standardowy sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie wymagane pakiety. Brak pakietu oznacza niespełnione wymaganie wstępne. Zachowaj plik blokady, weryfikację integralności archiwów oraz listę dozwolonych skryptów budowania w niezmienionym stanie. Bezpośrednie uruchomienie docelowego pliku binarnego testów może pomóc w diagnozie błędu, ale nie dowodzi, że standardowy punkt wejścia menedżera pakietów zakończył się powodzeniem. Zależności natywne muszą być zgodne z wybraną wersją Node, systemem operacyjnym i architekturą.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas danego uruchomienia. W przypadku wydania zatwierdź docelowy kod źródłowy w repozytorium i skorzystaj z istniejącego mechanizmu budowania (builder). Tworzy on świeże klony, instaluje zależności z zamrożonego pliku blokady i zapisuje zadeklarowane bramki oraz artefakty. W przypadku dołączonych do repozytorium archiwów frameworka (vendored) podaj ich pełną rewizję źródłową oraz lokalne repozytorium, które ją zawiera; mechanizm budowania odtworzy ich zawartość i zweryfikuje ją bajt po bajcie. Odtworzenie wykonuje zadeklarowane polecenie `pnpm run build` frameworka, wraz ze wszystkimi pomocniczymi krokami generowania i tworzenia deklaracji, przy wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje go częściowa lista zadań. Wynik musi być zgodny z sumą SHA-512 każdego zatwierdzonego archiwum przed instalacją aplikacji i uruchomieniem bramek. Lokalne repozytorium Git jest obsługiwanym źródłem i nie wymaga wypychania zmian (push).

Bieżące kompilacje pakietów SDK rozwiązują kompilator na podstawie pliku blokady obszaru roboczego. W przypadku historycznych wersji SDK zachowaj narzędzia budowania wymagane przez daną rewizję w zmiennej `PATH` odizolowanego buildera. Jeśli jej skrypty budowania wywołują `npx`, dołącz CLI npm dostarczane z przypiętą dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom zadeklarowaną kompilację pakietu w tym samym obrazie, z tą samą zmienną `PATH` oraz polityką sieciową. Potwierdzenie pełnej kompilacji identyfikuje powstałe artefakty.

Odizolowany katalog kontrolera utrzymuje wpisy kwalifikacyjne oraz dane wyjściowe z dala od rejestru działającego kontrolera. Utwórz świeży katalog dla danej próby, pozostaw jego demona zatrzymanego i użyj tego samego katalogu w obu poleceniach:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zgłoś katalog zawierający plik `omnitron.config.ts`, który może znajdować się w podkatalogu monorepo. Bramki deklaruj przez `omnitron.release.gates` w pliku `package.json` obszaru roboczego albo w istniejącym pliku `scripts/gates.mjs` (który musi być zwykłym obiektem Git typu blob w przypiętym commicie Git), nigdy w obu miejscach naraz. Opcjonalne pole `omnitron.release.gateTimeoutMinutes` mapuje nazwy bramek zadeklarowanych w `omnitron.release.gates` na limity czasu w pełnych minutach (`1..1440`, domyślnie `120` minut, zapisywane w każdym `GateOutcome.timeoutMs`). Builder weryfikuje w `package.json` nazwy bramek, limity czasu, dane wejściowe Git dla `omnitronEsbuildRecovery` oraz treści skryptów — a także obecność i typ pliku `scripts/gates.mjs` — względem przypiętego commita Git po instalacji oraz przed **każdym** skryptem bramki, aby hooki cyklu życia nie mogły zmienić polityki bramek po pobraniu kodu. Gdy brak obu definicji, manifest zapisuje `not-run`; sam artefakt nie dowodzi, że testy zakończyły się powodzeniem. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Zweryfikowane wydanie zachowuje produkcyjny graf zależności zainstalowany z zamrożonego pliku blokady. Mechanizm ponownego użycia kompilacji wylicza skrót (hash) efektywnych reguł nadpisywania (overrides) pnpm, ich kolejności oraz zawartości lokalnych archiwów nadpisań. Dzięki temu pliki z kwalifikatorem wersji, aliasy, selektory zależne od rodzica oraz usunięcia zależności współtworzą tę samą tożsamość kompilacji bez konwersji na reguły innego menedżera pakietów. Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne użycie; identyczna kopia robocza pod inną ścieżką tymczasową już nie. Lokalne archiwa nadpisań muszą pozostać wewnątrz wybranego obszaru roboczego i zachować swoją zweryfikowaną zawartość bajtową.

Pakiet źródeł możliwy do zainstalowania przez npm stanowi inny artefakt wyjściowy. Obsługuje węższy zestaw form nadpisań. W szczególności zapis `parent>child` w pnpm dotyczy bezpośredniego dziecka, podczas gdy zagnieżdżone nadpisanie w npm obejmuje również głębszych potomków. Omnitron odrzuca nieobsługiwaną konwersję, zamiast poszerzać zakres jej działania. Lokalne archiwa z kwalifikatorem wersji również wymagają ścieżki zweryfikowanego wydania:

```bash
omnitron release build <project>
```

Polecenie to pakuje zweryfikowany, zainstalowany graf zależności dla wybranego środowiska docelowego. Nie łagodzi ono sprawdzeń źródła, pliku blokady, archiwów ani warunków dopuszczenia w środowisku uruchomieniowym. Zobacz natywną [semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides) oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznymi danymi o pochodzeniu kompilacji w CLI, Console i eksportowanych manifestach. Do uwierzytelniania używaj pomocnika poświadczeń Git (credential helper) lub agenta SSH. Kompilacje wydań odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania lub fragmenty jeszcze przed sklonowaniem repozytorium albo zapisaniem tych adresów. Zwykłe nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub nieprawidłowo sformułowany manifest jest zgłaszany jako **nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest prezentowany jako niedokończona kompilacja. Katalog wstrzymuje udostępnianie jego surowych metadanych, w tym osadzonych manifestów producenta. Weryfikacja dopuszczenia sprawdza te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem bez poświadczeń; edycja wybranego manifestu unieważnia jego skrót (digest).

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację po stronie kontrolera z poziomu CLI lub sekcji **Wydania → Zbuduj** w Console. Oba sposoby wysyłają zgłoszenie do tej samej usługi Netron. Zwrócony identyfikator zadania identyfikuje tę operację we wszystkich klientach. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji oraz obsługę publikacji. Okno dialogowe kompilacji w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym builderem. Różne projekty mogą być budowane równolegle. Zduplikowane zgłoszenie zostaje odrzucone z podaniem identyfikatora istniejącego zadania. Użyj tego identyfikatora, aby śledzić zadanie lub je anulować. Kontroler domyślnie uruchamia maksymalnie dwie kompilacje jednocześnie albo jedną na builderze z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji odpowiednio do zasobów CPU, pamięci, dysku i usług testowych. Kolejne projekty oczekują w kolejności zgłoszeń. Anulowanie zadania oczekującego w kolejce usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania oczekujące w kolejce i uruchomione są widoczne w widoku **Wydania** danego projektu. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą przeglądać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone zadanie jest oznaczane jako przerwane i pozostaje dostępne do wglądu. Aby ponowić próbę, wyślij nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Buduj na maszynie zgodnej ze środowiskiem docelowym wykonania, uwzględniając plik wykonywalny Node, ABI oraz bibliotekę libc. Uruchamiany na pierwszym planie punkt wejścia `release build` obsługuje odizolowanych builderów CI bez działającego kontrolera. Skonfigurowany, wspólny magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między builderem a kontrolerem. Indeks jest publikowany dopiero po dotarciu wszystkich bajtów. Bieżące moduły zapisujące adresują każdy ładunek (payload) według sumy SHA-256 i zatwierdzają indeks w formacie 2 za pomocą warunkowego żądania S3 PUT. Równoległe publikacje różnych kompilacji pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Równoległe pomiary tej samej kompilacji są scalane z bieżącym indeksem. Moduły odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące do wspólnego magazynu lub pobierające z niego dane przed włączeniem zapisu w formacie 2. Bieżące moduły odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Aktualizacja jego zawartości lub zlecenie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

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

Widok **Wydania → Zbuduj wydanie** udostępnia opcję **Opublikuj zweryfikowaną kompilację we wspólnym magazynie**, gdy kontroler zgłasza skonfigurowane miejsce docelowe. Oba klienty wysyłają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera sumę SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj polecenia `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowany builder może nadal uruchomić kompilację na pierwszym planie i opublikować swój zweryfikowany katalog za pomocą `release push` ze skonfigurowanej maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu akceptują wybór z katalogu albo dokładny identyfikator wydania. Wstępne sprawdzenie odbywa się w trybie tylko do odczytu. Opcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i powtarza sprawdzenie dopuszczenia dla środowiska docelowego. Przygotowanie umieszcza również zainstalowane archiwa w obszarze przygotowawczym (staging) dla stosu lokalnego. Operatorzy obsługujący różne stosy, którzy żądają tego samego brakującego wydania, współdzielą pobieranie. Niekompletny lokalny katalog pozostaje nienaruszony do celów diagnostycznych. Jawne wywołanie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI oraz Console wyświetlają zmieniające się obserwacje dotyczące węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno dialogowe umożliwia otwarcie widoku stosu w trakcie dalszego wykonywania operacji. Zakończony transfer ani niedostępny strumień postępu nie rozstrzygają o wyniku uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie (rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych samych operacji dopuszczenia i uruchamiania. Sprawdź zgodność bazy danych i zachowaj punkt przywracania właściwy dla danego stosu, jeśli migracja zmienia utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają maksymalnie pięć minut na zakończenie pracy zidentyfikowanego procesu zapisującego na współdzielonym węźle. Ustaw wartość `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go zajmuje. Pozostałe zajęte węzły są zwalniane na czas oczekiwania. Po ustąpieniu konfliktu pierwszą modyfikację poprzedza nowe sprawdzenie dopuszczenia. Nierozstrzygnięte polecenie zdalne wymaga inspekcji. Aby uzyskać dzierżawy na potrzeby niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice odpowiedzialności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Sprawdzanie pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git będący jego właścicielem w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji, natomiast `migrationPrograms` wskazuje jawnie zadeklarowane moduły
wejściowe, w tym wykazy, których nazwy plików nie zawierają ciągu `migrations`.

Każdy zadeklarowany wpis zawiera ścieżkę źródłową, obiekt blob Git i skrót
SHA-256, a także ścieżkę skompilowaną i skrót SHA-256 z rzeczywistego
spakowanego domknięcia. Narzędzie budujące używa tych samych zasad własności baz
danych oraz nadpisań stosów co wdrożenie. Z opcją `--for <stack>` zapisuje
deklaracje wskazanego stosu. Bez wybranego stosu łączy skonfigurowane stosy i
odrzuca sprzeczne powiązania. Weryfikuje fizyczne pliki oraz zatwierdzone bajty
źródłowe bez wykonywania kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego zaimportowanego pliku źródłowego. Wykaz
może się zmieniać podczas dodawania migracji; jego odcisk jest niezależny od
niezmiennej mapy plików migracji. Wspólny moduł uruchamiający Kysera nadal
odpowiada za porównywanie treści zastosowanych migracji z historią w bazie
danych. Zaimportowane aplikacje zachowują zapisy producenta. Brak zapisów w
starszym artefakcie oznacza stan **nieznany**, a pusta mapa plików migracji nie
dowodzi braku programów migracyjnych.

### Inspekcja archiwum bez uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy
narzędzia muszą sprawdzić skompilowane moduły, natywne binaria lub zasoby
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

Pobierz wartość `trustedManifestSha256` z przejrzanego wyboru wydania,
niezależnie od sprawdzanego magazynu. Wynik obejmuje artefakt konsumenta, jego
pierwotnego producenta i cel wykonania, zweryfikowane domknięcie oraz rozmiar i
skrót SHA-256 każdego żądanego pliku. Domyślny magazyn można nadpisać za pomocą
parametru `releasesRoot`.

Inspekcja wykorzystuje istniejące mechanizmy ładowania wydania, ograniczonego
rozpakowywania oraz pełnej weryfikacji domknięcia. Akceptuje cel wykonania inny
niż maszyna wykonująca inspekcję i nigdy nie importuje kodu aplikacji, nie
uruchamia właściciela ani nie zapisuje instalacji. Żądane pliki muszą być
fizycznymi, zwykłymi elementami archiwum. Obliczanie skrótów odbywa się
strumieniowo; opcja `includeContents` włącza zwracanie zawartości do
maksymalnie 4 MiB na plik i 16 MiB na żądanie. Poza wpisem startowym można
zażądać maksymalnie 64 plików. Prywatne kopie robocze są usuwane zarówno po
powodzeniu, jak i po błędzie. Nadal obowiązują dotychczasowe limity zasobów
weryfikatora pełnego drzewa plików.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do
wdrożenia, zaliczenia bramek wydania, poprawności działania aplikacji czy
bezpieczeństwa migracji. Starsze archiwum bez zapisanego skompilowanego wpisu
startowego, domknięcia lub celu wykonania zostaje odrzucone. Wspólna procedura
ładowania weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub
uszkodzony sąsiedni artefakt również powoduje odrzucenie inspekcji.

### Dopasowanie celu wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności
produkcyjne, zainstalowane pakiety opcjonalne oraz rozwiązane zależności peer.
Należy je budować z użyciem docelowego systemu operacyjnego, architektury, pliku
binarnego Node oraz biblioteki libc. Polecenie `omnitron release show <release>`
oraz sekcja **Wydania → Zbudowano przy użyciu** wyświetlają ten cel wykonania.
Starsze manifesty pokazują komunikat *Nie zapisano celu*. Wyjście JSON zawiera
także skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego pełnego SDK i adaptera uruchamiania
(bootstrap). Instalacja lokalna i zdalna zachowują ten sam graf zależności z
archiwum: bajty pakietów, zależności peer, zależności opcjonalne oraz tożsamości
modułów pozostają dokładnie te, które zostały dopuszczone podczas budowania.
Niezależnie aktualizowany właściciel zapewnia nadzór nad procesami oraz dokładny
plik wykonywalny Node; nie zastępuje pakietów Titan ani Omnitron aplikacji.
Commit SDK aplikacji i commit właściciela są odrębnymi tożsamościami i mogą się
różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum i
weryfikacji domknięcia. Przed uruchomieniem sprawdzają skrót i rozmiar archiwum,
skompilowany wpis startowy, prywatny graf pakietów, kompletną zawartość, cel
wykonania oraz dozwolone opcje Node. Zweryfikowane dostarczanie odbywa się w
trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; zamiast
modyfikować zainstalowane archiwum, przebuduj je dla wymaganego celu lub napraw
zadeklarowane dane wejściowe.

Zdalne dopuszczenie i zweryfikowane dostarczanie używają tej samej
uwierzytelnionej natywnej sondy właściciela. Weryfikuje ona przypisanego
nadzorcę, aktywny proces, zapieczętowane środowisko uruchomieniowe oraz prywatny
protokół rezydentnego wykonywania Netron w wersji 1. Sonda mierzy cel wykonania
za pomocą rzeczywistego pliku wykonywalnego Node właściciela, niezależnie od
kontrolera i powłoki logowania SSH. Dopuszczenie porównuje platformę,
architekturę, wersję Node, natywne ABI, skrót SHA-256 pliku wykonywalnego oraz
bibliotekę libc z producentem każdego artefaktu. Zgodny commit frameworka nie
zastępuje tego dowodu; różne commity frameworka są dopuszczalne.

Odbierający backend dostarcza mechanizm rozpakowujący ze swojego poświadczonego
środowiska uruchomieniowego; właściciel dostarcza powiązanie wykonania. ID
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem,
zgłoszeniem i uruchomieniem.
Nieznany protokół, sprzężony demon lub zmienione uprawnienie powodują odrzucenie
operacji. Kontrole te zachowują istniejące wymagania dotyczące ról i izolowania
odbiorców (recipient fencing); nie stanowią transakcji między węzłami. Starszy
właściciel może uruchamiać własne, zgodne SDK swojej aplikacji bez deklarowania
obsługi nowszych potwierdzeń uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i moduły
ładowane wstępnie (preload) nie mogą zostać poświadczone. Weryfikacja rozruchu
wydania sprawdza drzewa Git w ograniczonych partiach, weryfikacja zamrożonej
aplikacji oblicza `treeSha256` w jednym przebiegu (a klasyczne uruchomienia
pomijają zbędną weryfikację przed introspekcją), natomiast po uruchomieniu
właściciel weryfikuje punkt wejścia aplikacji, środowisko uruchomieniowe oraz
zainstalowane drzewo plików. Potwierdzenie uruchomienia pozwala CLI i Console
odróżnić historię dostarczania od wydania faktycznie uruchomionego w procesie.

### Interpretacja zdalnego uruchomienia po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbiorczy uruchomił aplikację? Czy kontroler potrafi potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia odbiorcy, liczbę aplikacji online oraz stan zdrowia aplikacji.

Kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie po utracie odpowiedzi SSH. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmianę konfiguracji. Częściowe uruchomienie może zawierać liczbę aplikacji online. Surowe wyjście CLI pozostaje na węźle odbiorczym.

Przygotowanie środowiska (provisioning) może poczekać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze sondy stanu zdrowia Docker. Przed instalacją aplikacji weryfikuje ono te same tożsamości kontenerów oraz pełny wynik przygotowania środowiska.

### Przypinanie lokalnego stosu {#pin-a-local-stack}

Lokalny stos może utrzymywać kod aplikacji oddzielnie od roboczej kopii
dewelopera. Wybrane dla niego wydanie wskazuje archiwum i manifest używane przy
kolejnych uruchomieniach. Konfiguracja dodanego projektu nadal dostarcza katalogi
robocze, środowisko, lokalizacje danych i infrastrukturę. Stos, dla którego
nigdy nie wybrano wydania, nadal uruchamia się z drzewa roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać do sąsiednich konfiguracji lub współdzielonych plików
w dowolnym miejscu tego samego repozytorium; te pliki oraz dostarczane katalogi
konfiguracji biorą udział w kontroli. Użyte dowiązanie symboliczne oraz jego
docelowa ścieżka po rozwiązaniu uczestniczą w sprawdzeniu razem: zmiana samego
dowiązania nie może po cichu wybrać innej konfiguracji o identycznych bieżących
bajtach. Każde użyte dowiązanie musi być śledzone, włącznie z dowiązaniami w
ścieżkach katalogów; jego rozwiązany cel musi pozostawać w tym samym
repozytorium i nie może być ignorowanym źródłowym plikiem wejściowym. Te same
zasady obejmują dowiązania używane przez dostarczane pliki konfiguracji.
Nieśledzone lub wychodzące z repozytorium dowiązania, ignorowane cele,
importowany kod spoza tego repozytorium oraz kod źródłowy wewnątrz submodułu Git bez
własnego zweryfikowanego powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zawęża po
cichu zestawu sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie
jak lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację, pozostają
danymi wejściowymi czasu uruchomienia, których bajty nie są weryfikowane względem
commita wydania. Ten wyjątek nie dopuszcza ignorowanego importowanego kodu ani
ignorowanego celu używanego dowiązania symbolicznego. Potwierdzenie źródeł nie
poświadcza każdego zewnętrznego pliku ani usługi, które zaufany kod konfiguracji
może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja
   wymaga spakowanego punktu wejścia oraz pełnego grafu zależności
   produkcyjnych. Aplikacje rozruchowe (bootstrap) muszą rozwiązywać własny,
   zgodny adapter Titan i Omnitron. Domyślnie spakowanym plikiem rozruchowym
   jest `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji, aby wybrać
   inny skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je tymczasowo (staging) w
   prywatnym katalogu. Może przebiegać, gdy stos obsługuje ruch. Pomyślne
   przygotowanie może zwrócić `prepared: true`, `ok: false`,
   `state: "requires-stop"`. Pliki są gotowe, lecz aktywne aplikacje wciąż
   korzystają z poprzedniego kodu. W przypadku lokalnego stosu o niezależnym
   właścicielu wartość `declarations: "refresh-required"` oznacza, że kontroler
   potrzebuje deklaracji właśnie z tego kandydata, zanim będzie mógł przejrzeć
   plan zachowania zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas
   gdy bieżące wdrożenie obsługuje ruch. Sprawdź ewentualne błędy przechwytywania
   dla poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania. Rozmieszczenie
   wymagające zatrzymania nadal zgłasza ten stan.
3. Zapisz bieżący wybór z polecenia
   `omnitron --json stack status <project> <stack>` i uzgodnij okno serwisowe
   aplikacji. Aby utrzymać działanie baz danych oraz pozostałych kontenerów
   stosu, przejrzyj
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a
   następnie wykonaj ten sam tryb z opcją `--review <digest>`. Zatrzymuje to
   aplikacje, wyłącza automatyczne wznawianie oraz zachowuje własność
   infrastruktury i wybrane wydanie. Przed przejściem dalej zweryfikuj wszystkie
   potwierdzenia zatrzymania. Pomiń `--keep-infrastructure` wyłącznie wtedy, gdy
   przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie wydanie lub
   drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz właściwe dla źródła kontrole stanu
   zdrowia. Kolejne zwykłe uruchomienie, w tym odzyskiwanie kontrolera, wybierze
   ten sam manifest. Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler zapisuje wybrane ID oraz skrót SHA-256 manifestu w bazie SQLite.
Właściciel utrzymuje izolację aplikacji (fencing) podczas zmiany ich definicji.
Jeśli właściciel utraci potwierdzenie w trakcie przełączania, sprawdź stan stosu
przed wydaniem jawnego polecenia start w celu dokończenia operacji. Zmieniona
lub brakująca zawartość wydania blokuje uruchomienie.

Przed testowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wydaniem kolejnego certyfikatu pozostawia rezydentnego właściciela obsługującego
swoje aplikacje oraz nadzorcę oczekującego na uzgodnienie stanu. Zobacz
[Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, upewnij się, że objęte nią aplikacje zostały zatrzymane, i
uruchom to samo polecenie start z poprzednim ID wydania. Jeśli pierwotnym
źródłem było drzewo robocze, użyj
`omnitron stack start <project> <stack> --working-tree`. Wybór ten wpływa na
kolejne restarty. Migracje baz danych, zewnętrzne zapisy oraz zdarzenia, które
nadeszły podczas przestoju, wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga połączonego niezależnego właściciela wykonania w
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego podczas
budowania. Przydział należący do innego kontrolera pobiera swoje wydanie z tego
kontrolera. Lokalna brama udostępniająca zmienny katalog statyczny z drzewa
roboczego nie może używać takiego wyboru wydania. Aplikacja zależąca od skryptu
lub dowiązania symbolicznego spoza archiwum musi spakować tę zależność, zanim
będzie można ją przypiąć.

### Zmiana aplikacji w lokalnym stosie {#changing-a-local-stacks-applications}

Stosuj tę samą procedurę przygotowania wydania, zweryfikowanego zatrzymania i jawnego
uruchomienia, gdy lokalny stos dodaje lub usuwa aplikacje. Nieprzypięty stos deweloperski
korzysta z tego samego kontraktu właściciela z przypisaną mu konfiguracją. Właściciel musi
deklarować obsługę `stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release`
oraz etap dopuszczenia wydania w konsoli Console pokazują, które zachowane wpisy aplikacji
zostaną wycofane. Starszy właściciel zgłasza wymóg aktualizacji właściciela, zanim wybrane
wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych. Przygotuj
   nową konfigurację i wydanie, uwzględniając kompletne archiwa producenta dla wszystkich
   importowanych aplikacji. Sam skrót skryptu współdzielonego workera nie przypina
   importowanego przez niego SDK.
2. Zweryfikuj i przeprowadź zatrzymanie **całego starego stosu**. Jego zachowany wykaz
   obejmuje także aplikacje usunięte już z konfiguracji docelowej. Użyj flagi
   `--keep-infrastructure`, jeśli jego bazy danych i pozostałe kontenery muszą zostać
   zachowane.
3. Jawnie uruchom nowe wydanie. Właściciel sprawdza dokładne zatrzymane generacje,
   zwalnia nieaktualne obserwatory źródeł, aktualizuje zachowane definicje i wycofuje
   wpisy spoza grafu docelowego. Następnie dopuszcza standardowe uruchamianie w kolejności
   wynikającej z zależności. Logi, artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz stan zdrowia każdej aplikacji. Po przerwaniu
   pracy kontrolera sprawdź rzeczywisty stan właściciela i jawnie ponów uruchomienie
   wybranego wydania. Zimne odzyskiwanie odczytuje ten sam wybór zapisany w SQLite.
   Rozruch i automatyczne wznawianie nigdy nie usuwają samodzielnie zachowanych aplikacji.

Aby wycofać zmianę, zatrzymaj bieżący stos, przywróć poprzednią konfigurację i jawnie
wybierz jej poprzednie wydanie. Wcześniej wycofane wpisy są odtwarzane z oryginalnych,
zapieczętowanych artefaktów. Nieaktualny plan, niepotwierdzone zakończenie procesu,
niedokończona operacja lub nieudany trwały zapis blokują przejście; taka sytuacja nie
jest traktowana jako udane usunięcie.

W przypadku odwracalnych rozszerzeń o jedną aplikację na odbiorcy deklarującym obsługę
`stoppedStackReconciliation` polecenia `omnitron stack check-release` oraz
`omnitron stack start` akceptują flagi `--infrastructure preserve --add-application <name>`
(dla jednej niezależnej aplikacji bez zależności startowych ani migracji) oraz
`--return-expansion <digest>` (wraz z `--deployment-review`), aby bezpiecznie wrócić do
poprzedniego stanu.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Podział istniejącego
mieszanego stosu nadal wymaga jednego zweryfikowanego zatrzymania wszystkich aplikacji
należących do tego starego stosu. Nie zapewnia to trwałego, publicznego zatrzymywania
ani wyboru źródła na poziomie pojedynczej aplikacji i nie czyni przełączenia całego
stosu bezpiecznym bez wcześniejszego przeglądu usług współdzielonych, na które wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może działać z poziomu przypisanego drzewa roboczego albo wybranego
wydania. Lokalny host, kopia robocza projektu używana jako `cwd` oraz ustawienie
`watch: true` nie oznaczają, że uruchomiony kod pochodzi z tej kopii roboczej. Sprawdź
zaobserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji. Spakowany
statyczny serwer WWW nie uruchamia narzędzia Vite ani nie zapewnia HMR; edycja kopii
roboczej nie zaktualizuje takiego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie `stack start --working-tree`
zmienia kolejne uruchomienia wszystkich jego aplikacji i wymaga zweryfikowanego
zatrzymania tego stosu. `project reread` zachowuje wybrane wydanie. Obecnie nie ma
trwałego przełącznika na poziomie pojedynczej aplikacji między kodem z drzewa
roboczego a kodem wydania. Nie podmieniaj zainstalowanego pakietu wykonawczego ani nie
przedefiniowuj prywatnie wpisu właściciela, aby to zasymulować: omija to mechanizm
wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego trwałego
wyboru źródła podczas uruchamiania, ponownego odczytu oraz diagnostyki, wraz z
operacją przejścia po stronie właściciela ograniczoną do wybranych aplikacji. Musi ona
zachowywać tożsamość pozostałych procesów, przetrwać przerwanie pracy kontrolera oraz
zachować poprzednie źródło na potrzeby wycofania zmiany. Dopóki ten kontrakt nie
zostanie zaimplementowany i zakwalifikowany, stosu zawierającego współdzielone usługi
naukowe lub produkcyjne nie wolno przełączać w tryb deweloperski w ramach poprawki
frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć jedną aplikację z niezależnie zbudowanego wydania producenta.
Wydanie producenta musi już istnieć w magazynie wydań kontrolera. Pobierz jego
identyfikator oraz dokładną wartość `manifestSha256` za pomocą polecenia
`omnitron --json release show <release-id>`; konsola Console pokazuje ten sam skrót
w sekcji **Wydania → Zbudowano z → SHA-256 manifestu**. Zapisz obie wartości w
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

Zbuduj konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza ono bramki
producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło pakietu oraz
cel wykonania. Starego archiwum bez tych zapisów nie można zaimportować. Alias po
stronie konsumenta zmienia nazwę aplikacji w jego stosie; nie przebudowuje archiwum
ani nie zastępuje SDK producenta. Konsument przenosi dokładne bajty manifestu
producenta wraz z jego archiwum, dzięki czemu pozostaje samowystarczalny nawet po
późniejszym usunięciu samodzielnego wydania producenta z magazynu. Zagnieżdżone importy
zachowują każde odwołanie do producenta oraz niezależne wyniki jego bramek.

W sekcji **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć repozytorium
i commit producenta, commit SDK, cel wykonania oraz łańcuch manifestów. Wyjście tekstowe
CLI oraz JSON prezentują to samo pochodzenie dla każdej aplikacji. Pola źródła
najwyższego poziomu konsumenta nadal opisują jego własną kompilację. Są to zapisane
dane wejściowe kompilacji; bieżące obserwacje uruchomień pozostają w sekcji
**Stan wdrożenia**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej** instalacji
wydania. Przygotuj i wybierz wydanie konsumenta w sposób opisany powyżej. Plik
wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać lokalnemu
właścicielowi wykonania, a jego własny adapter i zależności muszą pozostać wewnątrz
archiwum. Domyślnym katalogiem roboczym aplikacji jest zainstalowany pakiet. Jawnie
ustawione `cwd` może wskazywać zewnętrzne modyfikowalne dane, ale nie może ponownie
wprowadzać kodu uruchomieniowego ani zależności z deweloperskiej kopii roboczej. Wpis
`releaseFrom` nie może jednocześnie nadpisywać pól `bootstrap`, `script`,
`releaseEntry`, `releaseRoot` ani włączać obserwatora zmian.

Przygotowanie weryfikuje kod bez uruchamiania procedury bootstrap producenta. Szczegóły
wymagań wstępnych oraz topologii pozostają nieznane, dopóki jej deklaracja nie stanie
się dostępna w ramach standardowego cyklu życia aplikacji; nierozwiązany import jest
zgłaszany jawnie. Podczas zastępowania wybranego wydania kontrole migracji porównują
rzeczywisty pakiet producenta z jego istniejącymi plikami migracji. Brak poprzednich
danych o pochodzeniu lub zmiana już zastosowanych migracji blokują aktualizację.

Zdalne wdrożenie importowanej aplikacji zostaje odrzucone jeszcze przed udostępnianiem
zasobów lub zmianą wpisów aplikacji. Wymaga ono deklaracji wdrożeniowych utrwalonych
przez producenta oraz zgodnego zdalnego właściciela; lokalny import nie nadaje tych
możliwości. Starsi lokalni właściciele mogą uruchomić zweryfikowany pakiet, nie
raportując przy tym potwierdzenia uruchomienia. Wybrane wydanie oraz sprawdzone pliki
pozostają użytecznym dowodem, ale żaden z tych elementów nie jest prezentowany jako
potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj `infrastructure.artifactVolumes`, gdy usługa taka jak brama sieciowa (gateway)
potrzebuje plików dostarczanych w artefakcie aplikacji. Na przykład brama może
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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama obsługuje jej
pliki i stos nie powinien uruchamiać procesu web. Narzędzie budujące wydanie dołącza
wskazany artefakt, sprawdza deklarację montowania oraz zapisuje wszystkie zdefiniowane
programy migracji. Zbudowanie pierwszego wydania konsumenta nie wymaga działającego
stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron weryfikuje
zainstalowaną zawartość i montuje jej katalog w trybie tylko do odczytu w ścieżce
`target`. Diagnostyka stosu w CLI i Console wskazuje aplikację, usługę oraz ścieżkę
docelową, które nadal oczekują na wybór. Topologia może wyświetlać usługę ujętą w
deklaracji jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia uruchomionej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może używać publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe z bajtami
dopuszczonymi do jej uruchomienia. Standardowy bootstrap platformy Omnitron dostarcza
`RUNTIME_CONTEXT` przez wstrzykiwanie zależności Titan, zanim zainicjują się
dostawcy ładowani zachłannie. Nie dodaje to zależności od Omnitron w samym frameworku
Titan.

`InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowana zawartość, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje są zgodne z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie mają zgodnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Uszkodzone lub nieprawidłowe metadane, zmieniona zawartość lub niedopasowane środowisko
uruchomieniowe powodują rzucenie wyjątku `RuntimeOriginVerificationError`. Takie błędy
nigdy nie zamieniają się w niedostępny kontekst. Zweryfikowane procesy potomne
bootstrapu muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca
deweloperska na drzewie roboczym zachowuje swoją zwykłą ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Importowane artefakty
zachowują wydanie, manifest, archiwum, commit projektu oraz commit SDK oryginalnego
producenta. Konsument zapisuje wybrane wydanie i alias aplikacji osobno. Lokalne
przygotowanie oraz generowanie zdalnych potwierdzeń korzystają z tego samego mapowania
pochodzenia. Gdy zgodny właściciel zweryfikuje powiązanie konsumenta, CLI i Console
grupują jego aplikacje pod tym wybranym wydaniem i zachowują każdego oryginalnego
producenta w rozwijanych szczegółach dowodowych. Dzięki temu różni producenci w ramach
jednego wydania konsumenta nie są myleni z konfliktującymi wdrożeniami. Brakujące lub
nieprawidłowe dowody po stronie konsumenta nigdy nie stają się potwierdzonym wyborem;
starsze potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja zawartości podczas
uruchamiania nie jest potwierdzeniem uruchomienia od właściciela procesu ani ciągłą
weryfikacją pamięci działającego procesu. Starszy właściciel może uruchomić aplikację,
podczas gdy jej tożsamość uruchomienia pozostaje niezgłoszona. SDK aplikacji nie może
dodać nieobsługiwanych możliwości właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy. Weryfikuje
to rzeczywisty punkt wejścia skryptu; zmienne środowiskowe, Git HEAD kopii roboczej
źródeł ani wersja pakietu nie mogą tego zastąpić. Przeglądarkowe obiekty DTO mogą używać
`ArtifactIdentity`, `assertArtifactIdentity` oraz `parseArtifactIdentity` z modułu
`@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików ani
procesów. Parsowanie sprawdza poprawność sześciu pól tożsamości; nie dopuszcza
artefaktu ani nie dowodzi, że wywołujący dostarczył prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pozyskiwania danych wraz z tym kontekstem
przed otwarciem zewnętrznego strumienia i zachowaj tę tożsamość sesji podczas dalszego
przetwarzania. Nie oznaczaj ponownie historycznych wierszy ani komunikatów innego
producenta bieżącym środowiskiem uruchomieniowym agregatora. Jawnie zaznaczaj brak
dowodów historycznych.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy projekt
dodaje własny podpisany manifest lub natywne artefakty. Wypełnij nowy katalog
roboczy (staging) zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem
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

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie zapisujące
archiwum obsługuje także wewnętrzne dowiązania względne dla grafów zależności, sortuje
wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki czasu systemu plików.
Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa procesy budowania zakończą
pracę w tym samym czasie.

## Budowanie i inspekcja {#build-and-inspect}

Dodaj projekt do kontrolera i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany
commit projektu decyduje o tym, jak kontroler pozyskuje framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru
  roboczego. Kontroler ustala konfigurację rejestru projektu, sprawdza
  oryginalne archiwa względem skrótów SHA-512 z pliku blokady, weryfikuje ich
  wspólny commit źródłowy oraz sprawdza zainstalowane pliki pakietów. Sąsiednia
  kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełną wartość
  `gitHead`; starsze pakiety bez tego dowodu nie pozwalają ustalić commita
  frameworka. Poświadczenia rejestru należą do konfiguracji menedżera pakietów,
  a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać lokalne
  archiwa tarball frameworka w Git. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Narzędzie budujące wydania niezależnie buduje ten
  commit z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza
  ich skróty SHA-512 z pliku blokady oraz weryfikuje zainstalowane pliki
  pakietów. Żaden dostawca hostingu ani nazwa gałęzi nie są wymagane. Sam
  manifest zapisany przez projekt konsumujący nie może potwierdzić pochodzenia
  pakietu.
- **Powiązana kopia robocza.** Podczas pracy nad frameworkiem skieruj dowiązania
  obszaru roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje
  powiązane pakiety z jej czystego klonu. Mieszanie powiązanych pakietów
  frameworka z pakietami z rejestru powoduje niepowodzenie budowania.

### Odczyt wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zostało zakończone; nie oznacza jednak,
że wydanie przeszło kontrole. CLI i Console interpretują te same zapisane
wyniki bramek i artefaktów. Polecenie `release build` kończy się kodem **0**
wyłącznie wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden
artefakt nie zawiódł, kodem **1** w przypadku niepowodzenia kontroli lub
artefaktu oraz kodem **2**, gdy kontrole są nieobecne lub nieukończone (w tym
przy użyciu `--skip-gates`, przekroczeniu limitu czasu i wymuszonym zakończeniu
kontroli). Błąd ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały oraz
wcześniejsze wyjątki podczas budowania zachowują swoje zwykłe niezerowe kody
wyjścia.

Console oznacza nieudaną kompilację jako zakończoną niepowodzeniem, wyświetla
konkretną przyczynę dotyczącą bramki lub artefaktu oraz zachowuje identyfikator
wydania, manifest, dzienniki i poszczególne wyniki na potrzeby diagnostyki.
Pomyślne kontrole budowania nie upoważniają do wdrożenia: podczas wyboru wydania
nadal wykonywana jest weryfikacja dopuszczenia miejsca docelowego, źródła,
środowiska uruchomieniowego, roli oraz cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Omnitron
korzysta z Git, a nie z API dostawcy hostingu, aby sprawdzać historię źródeł.
GitHub, GitLab, prywatne serwery, serwery lustrzane i lokalne repozytoria
podlegają temu samemu kontraktowi. Repozytorium oficjalnego pakietu to wartość
domyślna dostarczana przez jego metadane, a nie wymóg platformy.

Przechowuj domyślne ustawienia projektu obok jego istniejących bramek wydania w
pliku `package.json` obszaru roboczego:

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

Pole `repository` wskazuje faktyczne źródło SDK. Pole `ref` jest opcjonalne:
pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej
gałęzi; pełna referencja `refs/tags/...` wymaga, aby odpowiadał temu tagowi.
Pominięcie tego pola nie oznacza domyślnie `main`. Konfiguracja jest odczytywana
z wybranego commita projektu. Wybór odbywa się zawsze w jednej kolejności:
nadpisanie dla konkretnego budowania, zatwierdzone pole `omnitron.framework`, a
następnie metadane repozytorium zablokowanego pakietu frameworka. Starsze
pakiety bez metadanych repozytorium korzystają z repozytorium zadeklarowanego w
pakiecie narzędzia budującego. Praca w trybie powiązanym korzysta z powiązanej
kopii roboczej, chyba że jawnie wybrano inne źródło. Nieprawidłowa jawna
konfiguracja powoduje błąd zamiast cichego wyboru innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Przez Console lub RPC wybór innego repozytorium SDK albo podanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktualnej sesji
administratora oraz trwałego wpisu intencji w dzienniku audytu przed
rozpoczęciem budowania. Skrypty źródłowe i ustawienia środowiska dla Git,
menedżerów pakietów lub interpreterów mogą wykonywać kod z uprawnieniami
użytkownika systemu operacyjnego kontrolera. Audyt zapisuje wyłącznie nazwy
zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt środowiska nie
stanowi nadpisania. Operatorzy nadal mogą budować dodane projekty z użyciem
zatwierdzonych ustawień źródła i bieżącego środowiska kontrolera. Lokalne CLI
działa z dotychczasowym dostępem wywołującego je użytkownika systemu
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
i odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie
pobiera kodu ani nie nadaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji
**Źródło SDK**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console
raportują wybrane repozytorium, referencję oraz dokładny commit w postępie
budowania. Nadpisania są zapisywane razem z żądaniem budowania, a wynikowy
manifest zachowuje ustalone repozytorium, dokładny commit oraz ewentualną
wymaganą referencję. Console wyłącza nadpisania bez aktualnego dostępu
administratora lub gdy starszy kontroler nie zgłasza ich obsługi; takie
kontrolery zachowują wcześniejszy sposób wyboru źródła. Poświadczenia muszą
pozostawać w agencie SSH lub pomocniku poświadczeń Git; adresy URL zawierające
hasła lub tokeny HTTP są odrzucane przed zapisaniem żądania w dzienniku.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i klienta
HTTP narzędzia pnpm. Wybrany czysty obszar roboczy dostarcza
`pnpm-workspace.yaml` i `.npmrc`; konfiguracja użytkownika dostarcza
poświadczenia, w tym dostępne wyłącznie dla użytkownika polecenia
`tokenHelper`. Rejestry dla zakresów, ustawienia TLS i proxy zachowują tę samą
kolejność pierwszeństwa co zamrożona instalacja. Weryfikacja pobieranych plików
nigdy nie uruchamia hooków cyklu życia pakietów ani `.pnpmfile`. Oryginalne
skompresowane bajty muszą zgadzać się z zatwierdzonym skrótem SHA-512, zanim ich
zawartość posłuży do ustalenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja
źródła odrzuca te nadpisania, ponieważ mogą zmienić sprawdzane repozytorium.
Wykonawca wydań dziedziczy klucze ze środowiska otaczającego. Wewnętrzne
żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed
uruchomieniem procesu roboczego; częściowe środowisko nie jest traktowane jako
odizolowane środowisko procesu. Pomocniki poświadczeń Git oraz konfiguracja SSH
pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git dodanego projektu dostarcza wybrany commit; do
sklonowania tych lokalnych danych wejściowych nie jest wymagana osiągalność
usługi hostingu projektu. Jawnie wskaż lokalne repozytorium SDK, gdy jego commit
jest dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Narzędzie budujące nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz
zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności lub dostępny rejestr; wybór lokalnego Git nie udostępnia brakujących
pakietów. Aby wykonać budowanie całkowicie offline, najpierw przygotuj te
zależności oraz wszelkie dane testowe potrzebne dla bramek.

Publikacja źródła jest osobną obserwacją wykonywaną podczas budowania. Lokalne
repozytorium może stanowić prawidłowe dane wejściowe budowania bez publikacji
zdalnej. Błąd sieci lub niedostępna historia przodków oznacza stan
**niezweryfikowany**, a nie dowód, że commit nie został opublikowany. Same
zapisane w pamięci podręcznej zdalne gałęzie śledzące nie potwierdzają
publikacji. Polityka `release.requireOnRemote` stosu decyduje, czy potwierdzona
publikacja zdalna jest wymagana do wdrożenia. Gdy zostanie pominięta lub ustawiona
na `false`, publikacja nie jest warunkiem wstępnym; wydanie nadal musi spełniać
wszystkie pozostałe wymagania. Jawne `true` pozostaje egzekwowane, w tym dla
zaimportowanych producentów. Nadpisania źródła nie pomijają bramek, weryfikacji
sum kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie działa
aplikacja. Praca offline wymaga również, aby wybrane źródła, zależności oraz
zadeklarowane bramki były dostępne w tym środowisku.

W Console sekcja **Wydania → Zbudowano z** oraz polecenie CLI
`omnitron release show` identyfikują źródło frameworka i liczbę pakietów. Użyj
opcji `--json` w CLI, aby sprawdzić zapisane wersje npm oraz skróty integralności.
Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania
oraz zgodnego środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnie
tym spakowanym grafem pakietów, który wskazał producent; nie musi współdzielić
commita SDK właściciela. Sama aktualizacja backendu może pozostawić starszego
właściciela odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania pozyskuje natywne dowody przy użyciu tych
samych zapisanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu
końcowego Netron co podczas instalacji. Nie wnioskuje zgodności na podstawie
publicznej wersji demona ani nie wymaga, aby aplikacja korzystała z SDK
kontrolera. Bieżąca sonda zdalnego nadzorowanego właściciela obsługuje instalacje
Linux systemd; instalacja lokalna weryfikuje swojego rezydującego właściciela
oraz natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub
uprawnień kontrolera unieważnia ten dowód. Niedostępny właściciel, niekompletne
środowisko docelowe lub sprzężony demon powodują odmowę przed jakąkolwiek
migracją lub restartem aplikacji. Usuń wskazaną przyczynę i powtórz sprawdzenie
wydania; zmiana znacznika kompilacji nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla źródeł powiązanych
opcja `--omni-commit` wybiera rewizję. Dla pakietów z rejestru sprawdza
dokładny commit już przypięty przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Opcja `--for <stack>` dołącza pakiet statyczny dla środowiska bramy tego stosu.
Wdrożenie zachowuje katalogi kompilacji zamontowane przez uruchomione i
zatrzymane bramy, w tym starsze bramy montujące kompilację bezpośrednio.
Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innej kompilacji:
pierwotny punkt montowania pozostaje chroniony przed czyszczeniem w ramach
retencji. Istniejące karty przeglądarki zachowują dostęp do swoich zasobów ze
skrótem zawartości w nazwie po opublikowaniu nowszej kompilacji.

Opcja `--keep-source` zachowuje klony budowania po udanym budowaniu. Opcja
`--skip-gates` oznacza bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu wymagającego tych bramek.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` obszaru roboczego. Na
przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy oba skrypty istnieją. Każdy skrypt uruchamiany jest kolejno przez `pnpm run`
z własnym limitem czasu (liczba całkowita minut z zakresu `1..1440`;
niewymienione bramki mają domyślnie `120` minut, a każdy obiekt `GateOutcome`
zapisuje `timeoutMs`). Nieznane nazwy bramek lub limity spoza zakresu powodują
niepowodzenie zarówno podglądu, jak i budowania, a narzędzie budujące ponownie
weryfikuje przypiętą w Git politykę bramek i treści skryptów przed każdą bramką.
Nieudany lub przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną jako
`not-run`. Używaj jednej definicji bramek na obszar roboczy. Projekt dostarczający
jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz `scripts/gates.mjs` nie
przechodzi walidacji.

Przeczytaj wyniki bramek i listę artefaktów przed wdrożeniem. Manifest opisuje,
co zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął
stos.

## Co jest zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt ma wiele stosów. Wydanie to zapisana kompilacja, którą można wdrożyć
na kilku stosach; samo jej zbudowanie ani pobranie nie uruchamia żadnej
aplikacji. Traktuj poniższe obserwacje oddzielnie:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie odnotowane wdrożenie | Najnowszy wpis audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na jakim stosie i o jakiej porze |
| Migawka publikacji Git | Odnotowany wynik publikacji źródeł w chwili kompilacji; nowe kompilacje odpytują zadeklarowane źródło zdalne origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia**
zawiera listę jego stosów, ich rozmieszczenie, liczbę uruchomionych i
skonfigurowanych aplikacji oraz ostatnie odnotowane wdrożenie. Ten sam widok
pojawia się w szczegółach wydania oraz stosu. Linki do stosów i wydań łączą te
widoki. Lista artefaktów zlicza pamięć masową na kontrolerze w ramach wybranego
filtra projektu. Nie jest to liczba aktywnych wdrożeń. Oznaczenie **Wysokie
obciążenie hosta** odnotowuje, że pięciominutowe średnie obciążenie hosta
kompilacji przekroczyło liczbę rdzeni CPU w chwili zakończenia sprawdzeń; wyniki
bramek pozostają oddzielne.

Na przykład `dev: stopped, Apps 0/6` i `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie
wyświetlane obok `test` nie dowodzi, że po późniejszych aktualizacjach procesy
nadal korzystają z tej kompilacji. Zaktualizowani właściciele procesów raportują
zweryfikowane poświadczenia uruchomienia: identyfikator wydania, pierwotny skrót
SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas
weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla
**Zweryfikowano wydanie uruchomieniowe** tylko wtedy, gdy każda zaobserwowana
działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące
instancje równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz
mieszane wydania pozostają jawnie oznaczone. Poświadczenie identyfikuje artefakt
dopuszczony przy uruchomieniu; nie sprawdza ono w sposób ciągły kodu już
załadowanego do pamięci. Nigdy nie wnioskuj o tożsamości uruchomienia na
podstawie ostatniego wpisu audytu, nazwy katalogu ani znacznika pamięci podręcznej
kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają
nieznane, a nie zatrzymane czy puste. Poświadczenia uruchomienia opierają się na
zaufaniu do węzła, jego właściciela procesów oraz lokalnego systemu plików; nie
są one podpisanymi zdalnymi atestacjami chroniącymi przed przejętym hostem ani
innym procesem o tych samych uprawnieniach użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie
od pola `launchId` w jej poświadczeniu. Współdzielony mechanizm odczytu wymaga,
aby wartości te się zgadzały, gdy właściciel dostarcza generację. Obejmuje to
workery wątkowe, pule procesów oraz aplikacje składające się wyłącznie z
workerów, które nie mają jednego głównego PID-u; wartość `pid: null` nie oznacza,
że taka aplikacja została zatrzymana. Zastąpienie procesu potomnego unieważnia
bieżące poświadczenie. W przypadku zainstalowanych aplikacji automatyczne
zastąpienie powtarza przed uruchomieniem pierwotną weryfikację pliku
wykonywalnego oraz środowiska loadera. Gdy skład procesów się ustabilizuje,
właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie
dokładnie te żywe procesy potomne nadzorcy oraz workery puli, które były
obserwowane przez cały czas tego sprawdzania. Zmieniony plik, nieudane
dopuszczenie, brakujący worker lub równoczesne zatrzymanie pozostawiają przyczynę
jawnie oznaczoną jako **niezgłoszona**. Standardowy recykling workerów może zatem
odzyskać zweryfikowane poświadczenie bez ponownego uruchamiania całej aplikacji.
Częściowo ukończone skalowanie może potwierdzić rzeczywistych członków; gotowość
oraz żądana liczba workerów pozostają osobnymi obserwacjami.

Nieaktualnej lub uszkodzonej generacji nie da się uratować dodatnim PID-em.
Starsi właściciele bez obsługi generacji zachowują odczyt oparty na PID;
aplikacje bez głównego PID-u pozostają oznaczone jako **niezgłoszone**, dopóki
zaktualizowany właściciel nie będzie mógł zaobserwować ich uruchomienia. Sama
aktualizacja backendu nie jest w stanie wytworzyć tego brakującego dowodu. W
stosach rozproszonych każda fizyczna replika ma własną generację i poświadczenie;
zagregowany wiersz nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje pozwalają jednoznacznie rozstrzygnąć
raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie
albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Format
JSON rozdziela pola `inventory`, `history` oraz `runningRelease` dla każdego
stosu. Starsze dane wyjściowe JSON dla `list` i `show` zachowują pole
`deployedOn` dla zgodności i określają jego znaczenie za pomocą
`deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj opcji
**Sprawdź zainstalowane pliki** w wierszu stosu w sekcji Stan wdrożenia albo
flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu
dostępna dla użytkowników z rolą przeglądającego; nigdy nie uruchamia się podczas
odpytywania o status i nigdy nie restartuje aplikacji. Węzeł wiąże swój odczyt
ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu uruchomienia
oraz punktu wejścia, a następnie wyznacza skróty zachowanych archiwów i bieżącego
bootstrapu. Kontroler dopasowuje skrót SHA-256 archiwum **oraz liczbę bajtów**
do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zmian wprowadzonych w instalacji.
Zmieniony bootstrap lub inna raportowana kompilacja frameworka otrzymuje status
**zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy
kandydaci pozostają widoczni jako niejednoznaczni. Zgodny bootstrap stanowi
jedynie częściowe sprawdzenie instalacji; pozostałe pliki i załadowana pamięć
nie zostały zweryfikowane. Obserwacje dyskowe nigdy nie tworzą poświadczeń
uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne
znaczniki kompilacji, błędy katalogu oraz zmiany zachodzące w trakcie inspekcji
pozostają jawnie wykazane zamiast dawać fałszywe dopasowanie. Format JSON dodaje
osobną kolekcję `installed`, nie zmieniając pola `runningRelease`; wykrycie
modyfikacji, niejednoznaczności lub niekompletnej inspekcji również kończy się
kodem wyjścia `2`.

Inspekcja ma ograniczenia: jedno skanowanie na węzeł, maksymalnie 32 uchwyty
aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych
wejściowych z archiwów na węzeł. Podprocesy obsługujące archiwa mają
dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe węzła
mają limit 45 sekund. Na jednym stosie inspekcja obejmuje maksymalnie 16 węzłów
przy czterech równoległych żądaniach i zgłasza wszystkie węzły pominięte z
powodu przekroczenia budżetu czasu. Większe instalacje lub brakujące źródła
wymagają osobnego postępowania wyjaśniającego w sprawie integralności. Od
użytkownika z rolą przeglądającego nie są przyjmowane żadne ścieżki plików,
zmienne środowiskowe ani zawartości archiwów.

Neutralna etykieta **Historia: test** oznacza odnotowane wdrożenie. **Git:
odnotowano publikację** oznacza, że manifest odnotował pozytywny wynik
publikacji źródeł. **Git: nieopublikowane źródła** oznacza wynik negatywny, w
tym źródło jawnie lokalne. **Git: niezweryfikowano** oznacza, że środowisko
budowania nie zdołało ustalić statusu publikacji. Etykiety te opisują dowody
dotyczące źródeł, a nie uruchamianie na localhost, stan wysyłania do magazynu
artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego źródła zdalnego
origin. Same buforowane referencje zdalne nie wystarczają do potwierdzenia
publikacji. Starsze manifesty zachowują słabszą obserwację zdalnych gałęzi
śledzących wykonaną przez ich środowisko budowania; aktualizacja Console nie
wzmacnia ani nie przepisuje tych poświadczeń. Aby uzyskać nową obserwację,
wykonaj ponowną kompilację. Istniejąca polityka stosu `requireOnRemote` nadal
ocenia odnotowany wynik, dzięki czemu aktualizacja nie unieważnia po cichu
przypiętych wydań ani możliwości wycofania zmian.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy wpis. Sprzeczne wpisy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest wymagane żadne dodatkowe
zgłaszanie projektu.

Bezpieczny dla przeglądarki punkt wejścia `@omnitron-dev/omnitron/release-reading`
eksportuje funkcje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API
stosów i audytu bez aprowizacji, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego tworzenia z użyciem SDK uruchom `omnitron sdk init`, aby
zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i
`link:` są w profilu deweloperskim rozwiązywane względem przestrzeni roboczej
odbiorcy, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry`
dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów
zatwierdzonych w repozytorium.

Lokalny pakiet dystrybucyjny zawiera pakiety z przestrzeni roboczej oraz lokalne
nadpisania archiwów `file:`. Pobiera z pnpm efektywne nadpisania, sprawdza nazwę
pakietu w każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku
`BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące
archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą powoduje
niepowodzenie kompilacji zamiast cichego wybrania opublikowanego pakietu. Kopia
jest weryfikowana ponownie przed ukończeniem pakietu dystrybucyjnego; zmiana
archiwum podczas pakowania przerywa kompilację błędem. Zawartość archiwów,
konfiguracja rozwiązywania zależności oraz pliki blokady również wchodzą do
pamięci podręcznej kompilacji aplikacji, w tym podmiany w ramach tej samej
wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co
zależności przechodnie. Nadpisania wersji z katalogu pakietów również są
zachowywane. Pliki binarne specyficzne dla platformy są instalowane w środowisku
docelowym; drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane na
system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik
blokady, usuń lokalne nadpisanie archiwum i zweryfikuj czystą instalację przed
wdrożeniem.

### Weryfikacja zależności z katalogu pakietów {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowana wysyłka, tag
dystrybucyjny oraz archiwum tarball gotowe do pobrania mogą stać się widoczne w
różnych momentach. Pobierz pakiet według nazwy i dokładnej wersji z czystej
pamięci podręcznej, aby sprawdzić ten sam indeks co podczas instalacji. Jeśli ten
odczyt zwróci `ETARGET` po zaakceptowaniu wysyłki przez npm, zachowaj pierwotne
poświadczenie i ponawiaj odczyt w miarę aktualizacji indeksu katalogu pakietów.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z wartością integralności z
katalogu pakietów, jak i z poświadczeniem przygotowania (Omnitron 0.4.47 przypina
Xec `0.13.11` oraz Kysera `0.10.8`). Gdy cała partia będzie zgodna, zaktualizuj
wspólnie manifesty i plik blokady. Każdy wyjątek dotyczący minimalnego wieku
wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie
kompilacje z oddzielnych, czystych kopii roboczych z tym samym plikiem
wykonywalnym Node, wersją pnpm oraz platformą docelową. Porównaj środowisko
uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj
dopuszczenie wynikowych archiwów w docelowym środowisku uruchomieniowym. Aktywne
wpisy wydań nadal odwołują się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu lub uruchom
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na
wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten
identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące hosta
i nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego stosu,
węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler
może dostarczać raporty bez tożsamości przestrzeni roboczej. Console umieszcza je
za jawnym elementem sterującym. Użyj widoku **Audyt** dla odnotowanych
uruchomień oraz **Wydania** dla dowodów na to, który artefakt załadował dany
proces.

## Walidacja połączonych kopii roboczych źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron.
Narzędzie budowania wydań odtwarza ten względny układ przy użyciu czystych klonów
przypiętych commitów. Narzędzia aplikacyjne mogą korzystać z tej samej walidacji
poprzez działający wyłącznie w Node punkt wejścia
`@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów źródłowych, cele spoza przestrzeni
roboczej oraz układy wykraczające poza odizolowany katalog kompilacji. Narzędzia
muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów
istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią
roboczą. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie modułu
frameworka nie zmienia tego, czy układ jest odtwarzalny.

Podczas weryfikacji poprzedniego pliku blokady z łatką w trakcie pierwszego
przejścia na publikacje zakresowe z katalogu pakietów punkt wejścia
`@omnitron-dev/omnitron/source-layout` eksportuje również funkcję
`previousPrismLayout(lockfile, selector, digest)` (wymagającą dokładnego
selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego szesnastkowego
skrótu SHA-256 zgodnego z polem `patchedDependencies` pliku blokady i polem
`patch_hash` każdej migawki Prism). Funkcje `readReleaseGraph` oraz
`readFrameworkLayout` nadal odrzucają wszystkie lokalne łatki `@omnitron-dev/*`
w kandydujących wydaniach.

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

Poświadczenie zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie.
Samo powodzenie kompilacji nie dowodzi, że wdrożona aplikacja działa poprawnie.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` umieszcza własne sondy wydania na węźle stosu i uruchamia je
w ramach jego dzierżawy wdrożeniowej (deployment lease). Implementację sond dostarcza projekt.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać wcześniej zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza świeżość
poświadczenia względem historii wdrożeń. Zapisane niepowodzenie sondy pozostaje
niepowodzeniem; zachowanie wyniku nie zamienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona i przechowuj jego poświadczenia
w sejfie (vault). Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pobranie weryfikuje odebrane wydanie przed udostępnieniem go lokalnie.
`--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` nadpisuje obiekty,
gdy magazyn okaże się uszkodzony; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden kubełek (bucket) S3 może obsługiwać buildery na różnych maszynach. Użyj jego punktu końcowego HTTPS, jeśli buildery mają do niego bezpośredni dostęp. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej (loopback) skonfiguruj builder na hoście magazynu z jego lokalnym punktem końcowym. Na pozostałych builderach dodaj w konfiguracji demona trasę SSH do tego samego kubełka. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania i Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania na zadeklarowany numeryczny adres pętli zwrotnej i port. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem wpisu węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta zapisującego do obiektów jego projektu, a kontom odczytującym przyznaj wyłącznie dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta kontrola odczytuje konfigurację. Rzeczywiste dostarczanie potwierdź, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują osobne usługi, chyba że trasa jest skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego kubełka.

W przypadku współdzielonego magazynu wydaj niezależne poświadczenia zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Przyznaj kontom zapisującym warunkowe operacje PUT i GET na obiektach ich projektu. Tożsamość administracyjną pozostaw na hoście magazynu. Zweryfikuj dostęp za pomocą syntetycznego wydania przed przypisaniem profilu roboczego. Zapis przez konto odczytujące musi się nie powieść, zapis przez builder do prefiksu innego projektu musi się nie powieść, a anonimowe żądanie GET znanego indeksu musi zostać odrzucone. Porównaj rzeczywisty skrót (digest) indeksu i bajty archiwum po pobraniu na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH służące wyłącznie do przekierowania może używać dyrektyw `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz przydzielanie PTY. Wydaj osobny klucz dla każdego węzła i spraw, aby autoryzowane klucze publiczne były czytelne dla tego konta. Potwierdź efektywną politykę `sshd -T -C` i przetestuj dozwolone oraz odrzucane miejsce docelowe. Poświadczenia SSH i poświadczenia S3 przechowuj w sejfach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisanymi sekcjami końcowymi (unsigned trailer) w warunkach opisanych w biuletynie producenta. Odizolowany kubełek i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie odtwarzalnych artefaktów {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie czyszczenia raportuje, co zostałoby usunięte. Przez RPC (`OmnitronRelease.prune`)
oraz w Console w widoku **Wydania → Oczyszczanie** usunięcie wymaga 64-znakowego szesnastkowego skrótu `review`
zwróconego przez podgląd (przestarzałe `apply: true` jest odrzucane) i obsługuje
ograniczenie zakresu do pojedynczego projektu. Zastosowane czyszczenie chroni wydania wskazane przez najnowsze
zapisy wdrożeń oraz aktywne wybory stosu (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody
działania workerów lub odbiorców). Jeśli ta historia jest niedostępna
albo zapisane wydanie nie ma tożsamości, zwykłe zastosowane czyszczenie odmawia wykonania. Ta
ochrona nie poświadcza bieżącej tożsamości procesu; przed usunięciem jawnie zachowaj artefakty
odzyskiwania i zbadaj wdrożenia wykonane poza standardowym obiegiem (out-of-band).

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
musi nadal być zgodna z bieżącym schematem bazy danych. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji i narzędzia do obsługi kont należą do repozytorium
aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń oraz
adresy kontenerów.

Środowisko kontenera udostępnia zmienne `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi z nazwy projektu zapisanej w systemie, zamienionej na wielkie litery z zastąpieniem
znaków interpunkcyjnych podkreśleniami. Wartości używają rzeczywistego prefiksu kontenerów stosu. Projekt
o nazwie `sample` otrzymuje więc `SAMPLE_PG_CONTAINER`, nawet jeśli jego
kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych
bez czynienia z jej tożsamości części frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia serwerowy/CLI: nie dołączaj go do paczek przeglądarkowych i pozwól, aby
demon przechowywał poświadczenia transportu w swoim sejfie. Standardowe potoki CLI i Console
pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się powodzeniem po samym przygotowaniu kompilacji. Aby ustalić, czy
aktywował również właściwą aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze z
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień ani zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję i skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla dwóch pierwszych wyników wykrywania ograniczonego zakresem.
Odrzuca niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres.
Zapisana trasa nie nadaje żadnych uprawnień. Aby poznać bieżący stan procesów, przejdź do sekcji
[uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Wykaz poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl artefakty kontrolera i zapisaną historię wdrożeń |
| `omnitron release status <project>` | Sprawdź rozmieszczenie stosów, stan procesów i odrębną historię wdrożeń |
| `omnitron release show <id>` | Sprawdź commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Prześlij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj retencję |

Użyj flagi `--help` dla wybranego polecenia, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez naruszania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji używa osobnego katalogu identyfikowanego przez wersję
pakietu i skrót artefaktu. Ponowna instalacja tej samej wersji pakietu nie usuwa
aktualnie działającego katalogu. Nieudany transfer, weryfikacja archiwum lub sprawdzenie celu
pozostawiają istniejące pliki aplikacji na miejscu. Sprawdzone wydania nigdy nie instalują
pakietów po dostarczeniu. Jawna starsza ścieżka paczki deweloperskiej ma osobne
kontrole instalacji i silnika; nie stanowi planu awaryjnego dla odrzuconego sprawdzonego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK aplikacji i jej ładunek (payload),
tożsamości producenta i odbiorcy, dokładny cel wykonania oraz powiązanie z fizycznym
właścicielem. Ponowne użycie potwierdzenia innego właściciela jest odrzucane, nawet gdy bajty jego SDK
się zgadzają. Przygotowanie nie ewaluuje modułu aplikacji. Zainstalowany wpis
musi przejść weryfikację potwierdzenia przed introspekcją startową lub wykonaniem skryptu;
brakujące lub zmodyfikowane potwierdzenie nie może po cichu zamienić go w aplikację deweloperską.

Dla każdego węzła wszystkie wybrane artefakty muszą się pomyślnie zainstalować i zmigrować przed opublikowaniem nowych definicji startowych. Jeśli choć jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogły już zostać zatwierdzone: nie jest to transakcja obejmująca wiele baz danych aplikacji. Stosuj zmiany schematu zgodne wstecz oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta przy zachowaniu jego haków (hooks) oraz zapisuje prywatne pliki startowe przez atomową podmianę plików. Prywatna migawka wpisów na węźle pozwala przywrócić poprzednią konfigurację po błędzie publikacji lub zapisu na węźle. Publikacja obejmująca wiele plików może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Przywrócenie konfiguracji samo w sobie nie dowodzi, że uruchomione procesy zostały wycofane; sprawdź stan zdrowia aplikacji oraz wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającego katalogu roboczego {#published-source}

Załóżmy, że czysta, zapisana w systemie kopia robocza musi pozostać na rewizji A, podczas gdy jej
opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto`
umieść obiekt `publishedSource` w sekcji `builder` w osobnej
prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny SHA commitu A. Aktywna gałąź, jej lokalna referencja i HEAD muszą się zgadzać. |
| `commit` | Pełny SHA commitu B, innego commitu wywodzącego się z A. Lokalna referencja śledząca zdalną gałąź oraz gałąź rozgłaszana przez repozytorium zdalne muszą obie wskazywać na B. |
| `remoteSha256` | Skrót SHA-256 (małymi literami) zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Wydawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej, pozostawiając
zapisaną kopię roboczą i jej zależności bez zmian. Zmiana którejkolwiek
rewizji lub repozytorium zdalnego przed wysłaniem blokuje aktualizację. Zachowaj tę samą
politykę dla przeglądu, przygotowania, aktywacji i uzgadniania po utraconej
odpowiedzi. Późniejsza zmiana gałęzi nie powie ci, czy wysłana operacja
została wykonana. Sprawdź jej potwierdzenie przed podjęciem kolejnej decyzji.

Ten tryb wyklucza flagę `--watch`. Pomiń `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu (backend handoff) osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, kompilacje wystawcy i pakiety offline {#selective-tests-and-issuer-builds}

- **Podgląd i wykonywanie selektywnych testów:** przed uruchomieniem sprawdź,
  które bramki testowe uruchomiłaby kompilacja dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego `--test-scope <digest>` wiąże kompilację dokładnie z
  tym wyborem; pamiętaj, że płytkie klony bez historii `--test-base` nie są w
  stanie wykazać zbioru elementów objętych zmianami). Projekty obsługujące
  bramki selektywne udostępniają `scripts/gates.mjs --only=...`. Stosy
  importujące artefakty producenta mogą także wymuszać
  `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Kompilacje na węźle wystawcy i pakiety rejestru offline:** zleć kompilację
  wydania przyłączonemu węzłowi wystawcy za pomocą
  `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (lub sprawdź plan kompilacji poleceniem
  `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku kompilacji na węźle wystawcy dla Linux x64 bez dostępu do
  działającego rejestru przekaż zweryfikowaną kopię lustrzaną offline przez
  `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje zarówno
  `subtree: { directory, manifestSha256, artifactSha256 }` dla statycznych
  kompilacji webowych, jak i
  `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Adopcja osadzonego SDK (vendored) i przygotowanie wycofania:** osadź czystą
  rewizję Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i zaadoptuj ją za pomocą
  `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru
  przygotuj jego migawkę do wycofania poleceniem
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  a następnie sprawdź utworzony token przygotowania za pomocą
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (flagi `--prepare` i `--check` wykluczają się wzajemnie, a `--previous`
  wymaga `--registry-artifacts`).

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiegać błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty
przeglądarki podczas wdrożeń frontendu, zachowuj poprzednie zasoby z hashem w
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
SHA-256 całego katalogu. Publikacja odrzuca kolizje adresów URL o różnych
bajtach, zapisuje trwały oczekujący manifest na potrzeby odtwarzania po awarii
i zwraca rzeczywiste odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla
brakujących zasobów (nigdy nie zwraca zastępczego HTML aplikacji SPA). Skrypty
wdrożeniowe po stronie serwera mogą korzystać z
`RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela),
`immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets`
(`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy podczas obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zleć etapowanie podczas **pierwszego**
dostarczenia plików (Files). Ze skompilowanej kopii repozytorium kontrolera z
przejrzaną polityką aplikacji zatrzymaj proces na etapie przygotowania, aby
sprawdzić wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Przygotowanie weryfikuje drzewo kandydata, podczas gdy oryginalna witryna nadal
działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe.
Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz
przejrzane drzewa źródłowe i docelowe. Powrót sprawdza także wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, oba węzły muszą
obsługiwać `--stage-gateway-lua`. Dołącz tę flagę wraz z
`--stage-direct-gateway` przy pierwszym przygotowaniu. W zamontowanym drzewie
może zmienić się wyłącznie jeden zwykły plik `lua/<name>.lua` o uprawnieniach
`0644`. Katalog musi pozostać zamontowany tylko do odczytu w tym samym
kontenerze bramy.

Podczas zatrzymania z zachowaniem zasobów odbiorca weryfikuje zamontowane
bajty, testuje konfigurację i zezwala na jedno przeładowanie po walidacji. Musi
zaobserwować stabilne procesy robocze zastępujące poprzednie pod tym samym
procesem nadrzędnym (master). Izolacja bramy podczas prac konserwacyjnych
wykorzystuje operację compare-and-set w skrypcie Lua w Redis na kluczach
wdrożenia i powiadomienia, a zarówno aktualizacje hostów, jak i wdrożenia
aplikacji weryfikują ścieżki `/` oraz `/api/main/health` (wymagając odpowiedzi
JSON `status: "online"` i odrzucając zastępczy HTML aplikacji SPA) w ramach
jednej generacji bramy i jednego tokenu sondy. Wysyłanie wdrożenia aplikacji
korzysta z `OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe
liczniki prób kontrolera, aby przerwana wysyłka mogła zostać bezpiecznie
wznowiona raz, wymagając 3 świeżych potwierdzeń poprawnego stanu w odstępie co
najmniej 5 sekund oraz weryfikując `builder.sdk` i uchwyty puli procesów
roboczych); nienadzorowane wdrożenia na systemie Linux można również uruchamiać
za pomocą `pnpm exec xec update deploy <policy>`. Jeśli brakuje odpowiedzi lub
procesy robocze odbiegają od oczekiwanego stanu, zachowaj obie kompilacje,
rekord zatrzymania oraz dziennik odbiorcy. Uzgodnij operację przed podjęciem
kolejnych działań. Nie powtarzaj przeładowania.

Jeśli przesyłanie do bramy bezpośredniej zostanie odrzucone przed publikacją,
odbierające CLI kończy działanie z kodem `GATEWAY_UPLOAD_REFUSED` i zachowuje
dziennik odbiorcy bez modyfikowania aktywnego selektora ani działających
aplikacji. Zarówno kontroler, jak i odbierające CLI mogą przejrzeć pojedynczą
ponowną próbę wyłącznie dla plików statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń `--stage-direct-gateway` oraz `--stage-gateway-lua` podczas przeglądu i
ponownej próby; Xec odzyskuje pierwotne dane wejściowe etapowania z dziennika
przygotowania. Przegląd weryfikuje pierwotne żądanie, oba zainstalowane drzewa
aplikacji u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1
sprawdza pojedyncze nienaruszone odrzucone przesłanie pod kątem rozmiaru
archiwum i SHA-256; protokół 2 weryfikuje typowaną pieczęć odrzucenia). Ponowna
próba etapuje wyłącznie drzewo statyczne bez ponownej instalacji aplikacji,
przełączania selektora ani przeładowywania bramy.

W przypadku lokalnego stosu z drzewa roboczego z zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć jedną lokalną zmianę w `lua/*.lua` względem commitów Git oraz
aktywnie zamontowanych plików. Po zimnym starcie na wyłączonym lokalnym stosie
bez aktywnego monitora infrastruktury najpierw przejrzyj zachowane kontenery
poleceniem
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (które
ustawia `coldGateway: true` i wymaga jawnego `--review <digest>`, aby zapisać
`retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy utrzymuje aplikacje zatrzymane (`savedStart: null`,
`launch: "separate-review-required"`) i nie autoryzuje uruchomienia,
aktualizacji SDK, kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` oddzielnie zachowuje niezmienne
publiczne zasoby. Wybierz jeden identyfikator węzła lub `--local` i przekaż
`--request` z właścicielem oraz przypiętymi inwentarzami źródłowymi.
Potwierdzenie zawiera informację o dodanych i ponownie użytych plikach. Pozwala
to zachować stare fragmenty z hashem dostępne dla przeglądarek podczas
przełączania.

Protokół wdrożenia wykorzystuje ukryte polecenia odbiorcy uruchamiane jako
przyłączone konto usługowe z prywatnymi deskryptorami archiwów o uprawnieniach
`0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz weryfikacją tożsamości
deskryptora przed publikacją: `omnitron fleet verify-published` weryfikuje oba
zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static`
sprawdza konto usługowe i prywatny katalog blokad, `omnitron fleet receive-static`
przesyła strumieniowo i waliduje archiwum przez stdin, `omnitron fleet review-static`
sprawdza dowód odrzucenia w trybie tylko do odczytu, `omnitron fleet select-static`
sprawdza lub przełącza selektor bezpośredni, a `omnitron fleet gateway-operation`
obsługuje zatwierdzoną publikację. Uruchamiaj przejrzany przepływ wdrożenia
zamiast ręcznego wywoływania tych narzędzi roboczych. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/HOST-UPGRADES.md).

Informacje o addytywnych migracjach PostgreSQL wymagających przygotowania
zgodnego wydania powrotnego opartego na tym samym SDK (`xec recovery-handlers`),
weryfikacji historycznych programów migracji z rejestru
(`reviewRegistryCliRelease`) oraz koordynacji przyłączonego właściciela danych
PostgreSQL (`xec migrate-release`) znajdziesz w rozdziale
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje aktywny inwentarz obsługujący ruch z konfiguracją, którą nowy demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node rozwidlonego demona jest zapisywany i ponownie używany przy kontrolowanym restarcie bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują zapisane powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu testy stanu specyficzne dla aplikacji muszą zakończyć się pomyślnie.

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Podczas aktualizacji hosta uruchamiającego inne oprogramowanie sprawdź zgodność wersji silnika aplikacji i użyj jawnie ograniczonego środowiska uruchomieniowego lub konfiguracji nadzorcy (supervisor).
