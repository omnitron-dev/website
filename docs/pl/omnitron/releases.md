---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj z przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "d229b559ebb09879"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania
aplikacji. Proces budowania przebiega w czystych klonach i zapisuje wyniki
bramek weryfikacyjnych, artefakty oraz manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojego obszaru roboczego. Zapewnij runnerowi budowania osobny dostęp do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zacommituj dokładne wersje platformy w katalogu pnpm oraz wynikowy plik lockfile
rejestru. Dysponując lokalnym checkoutem frameworka, polecenie `omnitron sdk init`
przygotowuje niewielki hook pnpm dla repozytorium konsumenckiego. Zacommituj ten
hook oraz zaktualizowany plik lockfile. Przed przełączeniem zainstalowanych
zależności zatrzymaj aplikacje działające z drzewa roboczego. Z poziomu obszaru
roboczego projektu konsumenckiego:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach obszaru roboczego. Prywatny profil w `.omnitron/dev-sdk`
dostarcza lokalne nadpisania i blokadę pnpm dla zwykłych instalacji, poleceń
testowych oraz środowisk IDE. Podczas edytowania platformy pozostaw polecenie
uruchomione. Obserwuje ono zmiany w źródłach, czeka na pomyślne zakończenie
budowania, a następnie odświeża we wskazanym lokalnym stosie dotknięte zmianami
działające aplikacje, które mają włączoną politykę obserwowania zmian. Frontend
Vite może serwować zbudowane moduły wybranych pakietów przez swoją standardową
ścieżkę HMR. Pomiń `--stack`, aby samodzielnie zarządzać przeładowaniem
aplikacji. Użyj `--no-watch`, aby zainstalować profil osobno. Pracę wznowisz
poleceniem `omnitron sdk dev --stack dev`. Zapisany wybór pozostaje aktywny,
ale obserwator działa jako proces pierwszoplanowy: zatrzymuje się po zakończeniu
tego polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia do odzyskiwania jest niezależna od
kopii zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover`
przywrócić dokładnie poprzednie bajty SDK bez ponownego budowania ani ponownego
rozwiązywania zależności. Umieść pamięć podręczną na wolumenie deweloperskim
z miejscem wystarczającym na raportowaną liczbę zachowanych bajtów. Jawne
jednorazowe przebudowanie lub uruchomienie objęte przeglądem również zachowuje
kopię do odzyskiwania, gdy wybór jest już aktywny. Trafienie w pamięci podręcznej
Turbo nadal może nadpisać pliki w katalogu wyjściowym.

Dla drzew `node_modules` o rozmiarze `8 MiB` lub większym migawki odzyskiwania
dla trybu dev i rejestru używają **formatu 1 obrazu odzyskiwania SDK** — dwóch
prywatnych plików (`data` jako strumienia sekwencyjnego oraz `index`
zapisującego skróty SHA-256 dla poszczególnych stron, skróty plików, uprawnienia,
znaczniki czasu, katalogi i dowiązania symboliczne). Przywracanie migawek
w formacie 1 wymaga CLI obsługującego format 1 obrazu (wcześniejsze migawki
katalogowe pozostają czytelne). `omnitron sdk dev --prepared` odczytuje
działającą instalację i obraz odzyskiwania współbieżnie,
`preflightRuntimeRegistrySdks` od razu sprawdza status Git, weryfikuje
równolegle do trzech niezależnych katalogów głównych SDK
(`REGISTRY_PROJECT_CONCURRENCY = 3`) z ponowną weryfikacją powiązań
rejestracyjnych między równorzędnymi projektami po każdym zakończeniu oraz przed
każdym nowym slotem, współdzieli deterministyczne dane z analizy archiwów
(`archiveScope`) między czytnikami i pozwala długim przejściom po katalogach
dynamicznie pożyczać bezczynne wątki robocze na granicach przebiegów
(`>= 128` pozostałych wpisów), gdy krótsze sprawdzenia dobiegają końca.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK nazywa następną fazę i podaje
czas trwania ukończonej fazy wraz z łącznym czasem działania. Inwentaryzacja
mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie. Weryfikacja
ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania. Raportowana
liczba MiB obejmuje zależności oraz wygenerowane wyniki.

Odczyty plików, sprawdzanie danych wejściowych, haszowanie potwierdzeń,
weryfikacja archiwów oraz niezależne kopie przebiegają z ograniczoną
współbieżnością (równoległe kopiowanie sąsiednich struktur katalogowych we
wspólnych kanałach wykonawczych, możliwe do przerwania haszowanie w wątkach
roboczych dla nietrywialnych drzew katalogów oraz wspólny budżet deskryptorów
plików podczas weryfikacji archiwów zainstalowanego frameworka). Wiersze
postępu raportują ukończone zwykłe pliki, dowiązania symboliczne oraz logiczne
MiB najwyżej raz na 2 sekundy w fazie `retain` i raz w fazie `verify`
(obejmując logiczne bajty, w tym odrzucone pliki kandydujące z pamięci
podręcznej oraz sklonowane pliki, a nie fizyczne zużycie dysku). Dowód zapisuje
zawartość, uprawnienia i dowiązania symboliczne w deterministycznej kolejności.
Jeśli kopiowanie się nie powiedzie, wszystkie aktywne procesy zapisujące kończą
pracę przed usunięciem prywatnego katalogu przejściowego. Odzyskiwanie odrzuca
zewnętrzne modyfikacje oraz przerwany zapis, którego właściciela nie można
ustalić. Przed odzyskiwaniem zatrzymaj konsumentów źródeł; przekroczenie limitu
czasu nie stanowi dowodu, że poprzedni proces zapisujący został zatrzymany.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że jego ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót do obserwatora SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
# Or wait for two distinct healthy observations of the same process generations:
omnitron stack start example dev --working-tree --infrastructure preserve --review <digest> --wait-healthy 120
```

Obserwator buduje SDK i zgłasza jedno żądanie uruchomienia dla tego
zatrzymania. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia
SDK. Jeśli odpowiedź zostanie utracona, sprawdź zgłoszony stan przed ponowną
próbą. Aplikacje samodzielnie zarządzające własnym HMR (`watch: false`) są
raportowane osobno. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie
objęte przeglądem.

`omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--explain`, aby uzyskać diagnostykę offline
porównującą lokalne metadane rejestru, rewizję i drzewo checkoutu, plik
lockfile i dane wejściowe, rozwiązane wersje SDK oraz `previous.identity`
(identyfikującą starsze potwierdzenia z macOS jako
`device-changed-without-uuid` — nowe potwierdzenia z macOS wiążą UUID wolumenu
APFS z numerem i-węzła, dzięki czemu ponowne montowania pozostają
weryfikowalne, a `verifyPreparedRegistryInputs` obsługuje migrację ze starszych
potwierdzeń opartych na numerze urządzenia) bez kontaktowania się z właścicielem
wykonania (`admission: "not-checked"`).
Dodaj `--stack dev`, aby sprawdzić istniejące potwierdzenia względem bieżących
generacji właściciela, w tym łańcuchy zaakceptowanych aktualizacji środowiska
uruchomieniowego `local-sync` weryfikowane za pośrednictwem punktu odniesienia
`registrySdk` tylko do odczytu zapisanego podczas objętego przeglądem lokalnego
przygotowywania środowiska uruchomieniowego (rozwiązuje on powiązaną granicę
`registeredPath` do jej fizycznego `root` i nigdy nie modyfikuje potwierdzeń
instalacji ani nie autoryzuje wyboru lub odzyskiwania SDK).
Aby potwierdzić jedno świeże uruchomienie `preserve` (lub zmianę ograniczoną do
zadeklarowanych `staticCheckoutFiles`) na niezmienionym, zaakceptowanym SDK
z rejestru bez naruszania innych stosów, uruchom
`omnitron sdk reattest --stack <name> --revision <sha> [--project-dir <path>] [--check | --review <digest>]`
(lub `pnpm exec xec update reattest <project-dir> --stack <name> --revision <sha>`).
Gdy checkout projektu konsumenckiego z zaakceptowanym `scopedReview` przechodzi
na czysty commit, `xec update local-auto` może również zweryfikować niezależnie
zaakceptowane `stack-reattest` u tego samego właściciela za pomocą
`omnitron --json sdk status --project-dir <root> --stack <stack>` przed
przygotowaniem i ponownie przed aktywacją.
Rewizje repozytoriów konsumenckich w `sdk reattest` i przejściach SDK
akceptują pełne identyfikatory obiektów Git zapisane małymi literami w formacie
**SHA-1 (40 znaków szesnastkowych)** lub **SHA-256 (64 znaki szesnastkowe)**
zgodne z `--show-object-format=storage` — skrócone hasze oraz tagi są
odrzucane, oba checkouty w ramach przejścia lub przeglądu statycznego muszą
używać tego samego formatu obiektów konsumenta, natomiast rewizje frameworka
i środowiska uruchomieniowego (`--omni-commit`, `--reader-commit`, `framework`)
pozostają 40-znakowymi skrótami SHA-1.
Podczas inspekcji lokalnych projektów równorzędnych przypinających inną wersję
pnpm w trakcie `sdk registry --prepare/--check/--review` ustaw
`OMNITRON_SDK_INSPECTION_PNPM` na bezwzględną ścieżkę do pliku wykonywalnego
pnpm. Przy **pierwszym** przejściu na wersje z rejestru w zawężonym zakresie
(`omnitron sdk registry --previous-registry-artifacts --stack <name>` z
`--prepare` lub `--prepared --start-stopped` i bez wcześniejszego potwierdzenia
uruchomienia SDK) planer może zachować jedną dokładnie określoną, zacommitowaną
łatkę `@omnitron-dev/prism@<semver>` w `patches/<name>.patch` (zwykły blob Git
`<= 1 MiB`, wskazany w `pnpm-workspace.yaml` i przypięty przez SHA-256 w pliku
lockfile) na potrzeby wycofania po rygorystycznej weryfikacji w pamięci
dokładnych zamian tekstu z końcami linii LF w maksymalnie 16 plikach
`dist/**/*.js` / `dist/**/*.d.ts` (łącznie `<= 8 MiB`); zweryfikowana łatka
pojawia się w `plan.before.rollbackPatch` (objętym skrótem przeglądu), podczas
gdy wydanie kandydujące musi przejść na inną wersję `@omnitron-dev/prism` oraz
inny commit frameworka bez **żadnych** łatek `@omnitron-dev/*`. Zobacz
[SDK-REATTEST.md](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/SDK-REATTEST.md).
Po zatrzymaniu aplikacji korzystających z dev SDK wybierz polecenie pasujące do
sposobu dystrybucji w pliku lockfile projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje oraz skróty SHA-512 są zgodne z zamrożonym plikiem lockfile rejestru. |
| Zacommitowane archiwa SDK | `omnitron sdk vendored` | Bloby Git archiwów, skróty z pliku lockfile, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na
`"registry"` lub `"vendored"`, aby wymagać tego źródła danych wejściowych dla
budowania wydań. W przypadku wydania vendored przekaż pełną rewizję frameworka
przez `--omni-commit` oraz repozytorium źródłowe do reprodukcji. Builder
sprawdza archiwa przed zainstalowaniem projektu. Jeśli przełączenie sposobu
dystrybucji zostało przerwane, użyj `omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z katalogu wpisanego do rejestru w czystym checkoucie,
a następnie nakłada deklaracje z pliku ekosystemu, nadając im pierwszeństwo w
przypadku kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz
zasoby statyczne bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik
stosów przerywa budowanie.

Wpisz do rejestru katalog zawierający konfigurację ekosystemu. Builder klonuje
całe repozytorium na wybranym commicie i odczytuje tę konfigurację ze ścieżki
zapisanej w rejestrze. Zaczynając od tego miejsca, wyszukuje najbliższy
zacommitowany plik `pnpm-lock.yaml` w górę aż do katalogu głównego
repozytorium. Katalog zawierający ten plik lockfile odpowiada za instalację
zależności, budowanie obszarów roboczych oraz bramki weryfikacyjne. Zagnieżdżona
konfiguracja może współdzielić plik lockfile monorepo. Manifest zapisuje jego
względną ścieżkę w `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
startowej. Podczas pakowania builder rozwiązuje jej publiczny punkt wejścia
wewnątrz zainstalowanego grafu zależności aplikacji. Zależność Titan dostarczona
wyłącznie przez nadrzędny obszar roboczy nie przechodzi tego sprawdzenia, zanim
archiwum zostanie zapisane.

Buduj z czystych commitów projektu i frameworka z użyciem zacommitowanych plików
lockfile oraz przypiętego menedżera pakietów. Commity projektu w procesach
budowania, rozwiązywania obszarów roboczych, podglądu testów (`previewTests`),
inspekcji artefaktów, kwalifikacji odzyskiwania (`probeCommit`), zdalnego
rozmieszczania i okien dialogowych Console akceptują pełne identyfikatory
obiektów Git zapisane małymi literami w formacie **SHA-1 (40 znaków
szesnastkowych)** lub **SHA-256 (64 znaki szesnastkowe)** (`isGitOid`
eksportowane z `@omnitron-dev/omnitron/release-reading`), wymuszane za pomocą
`--no-replace-objects`, dokładnej równości commitów (aby 40-znakowy skrót SHA-1
nie mógł dopasować się jako prefiks 64-znakowego commita SHA-256) oraz zgodnych
formatów obiektów między `projectCommit` i `testBase`; commity frameworka
pozostają 40-znakowymi skrótami SHA-1. Znacznik czasu budowania w czystym
pakiecie frameworka odpowiada czasowi commita; rekord wydania zapisuje
rzeczywisty czas wykonania budowania. Eksport źródeł bez metadanych Git może
przekazać `SOURCE_DATE_EPOCH` w pełnych sekundach uniksowych jako znacznik
budowania. CI porównuje skróty SHA-256 dwóch niezależnie skompilowanych i
spakowanych archiwów oraz weryfikuje, że zmiana zawartości pliku lub uprawnienia
do wykonywania zmienia ten skrót.

Identyczne skróty archiwów identyfikują dostarczone bajty. Same w sobie nie
identyfikują działającego procesu ani nie dowodzą, że natywne zależności
zbudowane dla macOS będą działać na Linuksie. Podczas sprawdzania stosu używaj
potwierdzenia uruchomienia oraz docelowego środowiska uruchomieniowego.

### Wybór magazynu budowania {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów oraz czyszczenie korzystają z tej
samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania znajdują się w
`$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę zmienną w
środowisku zarówno kontrolera, jak i CLI, aby umieszczać kopie źródeł,
zainstalowane zależności budowania, logi oraz artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna, a sam katalog musi już istnieć.
Niedostępność dysku powoduje niepowodzenie operacji; Omnitron nie tworzy
zastępczej ścieżki montowania ani nie przełącza się awaryjnie na dysk systemowy.
Tymczasowe wyniki budowania trafiają do unikalnego, prywatnego katalogu w głównym
katalogu tymczasowym systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP`
w Windows). Każdy proces potomny otrzymuje ten prywatny katalog; jest on usuwany
po prawidłowym zakończeniu, błędzie oraz anulowaniu. Nagłe przerwanie procesu
budowania może pozostawić robocze dane tymczasowe. Zachowaj krótką ścieżkę
katalogu tymczasowego, gdy testy tworzą gniazda Unix. Flaga `--keep-source`
zachowuje kopie źródeł, ale nie pliki tymczasowe.

Wybór magazynu należy do hosta. Nadpisania zmiennych środowiskowych na poziomie
pojedynczego budowania nie mogą zmienić tych ścieżek. Zmiana katalogu nie
powoduje migracji istniejącego katalogu wydań: zachowaj jego artefakty oraz
rejestracje i skoordynuj ewentualne przeniesienie z aktywnymi procesami
budowania i wdrożeniami. Działający kontroler musi otrzymać to samo ustawienie
w ramach standardowej, poddanej przeglądowi aktywacji.

### Kwalifikacja oddzielnej kopii roboczej {#qualify-a-separate-working-copy}

Instaluj zależności w każdej kopii repozytorium przy użyciu docelowej wersji Node
oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innej kopii roboczej współdzieli również stan przestrzeni roboczej
i dowiązania tamtej kopii; same zgodne pliki lockfile nie sprawiają, że jest to
instalacja właściwa dla bieżącej kopii. Zamiast tego współdziel
[magazyn adresowany treścią (content-addressable store)](https://pnpm.io/symlinked-node-modules-structure)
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
Pozostaw plik lockfile, weryfikację integralności archiwów oraz dozwolone skrypty
budowania bez zmian. Bezpośrednie uruchomienie bazowego pliku binarnego testów
może pomóc w diagnozie błędu, ale nie dowodzi, że standardowy punkt wejścia
menedżera pakietów zakończył się pomyślnie. Zależności natywne muszą odpowiadać
wybranej wersji Node, systemowi operacyjnemu oraz architekturze.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia.
W przypadku wydania zatwierdź docelowy kod źródłowy w repozytorium i użyj
istniejącego buildera. Tworzy on świeże klony, instaluje zależności z
zamrożonego pliku lockfile oraz zapisuje wyniki zadeklarowanych bramek (gates)
i artefakty. W przypadku archiwów frameworka przechowywanych w repozytorium
(vendored) przekaż ich pełną rewizję źródłową oraz lokalne repozytorium, które
ją zawiera; builder odtwarza i weryfikuje ich zawartość bajt po bajcie.
Odtwarzanie wykonuje zadeklarowane przez framework polecenie `pnpm run build`,
łącznie z wszelkimi pomocniczymi krokami generowania i tworzenia deklaracji, przy
wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje ono tego polecenia
częściową listą zadań. Wynik musi odpowiadać sumie SHA-512 każdego zatwierdzonego
archiwum przed uruchomieniem instalacji aplikacji lub bramek. Lokalne repozytorium
Git jest obsługiwanym źródłem i nie wymaga wypychania zmian (push).

Bieżące kompilacje pakietów SDK rozwiązują kompilator na podstawie pliku lockfile
przestrzeni roboczej. W przypadku historycznej wersji SDK udostępnij narzędzia
budowania wymagane przez daną rewizję w zmiennej `PATH` odizolowanego buildera.
Jeśli jego skrypty budowania wywołują `npx`, uwzględnij CLI npm dołączone do
przypiętej dystrybucji Node.js. Przed kwalifikacją pełnego wydania uruchom
zadeklarowane budowanie pakietu w tym samym obrazie, z taką samą zmienną `PATH`
i polityką sieciową. Potwierdzenie (receipt) pełnego budowania wskazuje
wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje kwalifikacyjne oraz wyniki
oddzielnie od rejestru działającego kontrolera. Utwórz świeży katalog na potrzeby tej
próby, pozostaw jego demona zatrzymanego i użyj tego samego katalogu dla obu
poleceń:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający plik `omnitron.config.ts`; może on znajdować się
głębiej w strukturze monorepo. Deklaruj bramki przez `omnitron.release.gates` w
pliku `package.json` przestrzeni roboczej albo w istniejącym pliku
`scripts/gates.mjs` (który musi być zwykłym obiektem blob Git w przypiętym
commicie) — nigdy w obu miejscach naraz. Opcjonalne pole
`omnitron.release.gateTimeoutMinutes` mapuje nazwy zadeklarowanych bramek
`omnitron.release.gates` na limity czasu w pełnych minutach (`1..1440`, domyślnie
`120` minut, zapisywane w każdym polu `GateOutcome.timeoutMs`). Builder
weryfikuje nazwy bramek z `package.json`, limity czasu, wejścia Git
`omnitronEsbuildRecovery` oraz treści skryptów — a także obecność i typ pliku
`scripts/gates.mjs` — względem przypiętego commita Git po instalacji oraz przed
**każdym** skryptem bramki, aby hooki cyklu życia nie mogły zmienić polityki
bramek po pobraniu źródeł (checkout). Jeśli nie zadeklarowano żadnego z tych
mechanizmów, manifest zapisuje status `not-run`; sam artefakt nie jest dowodem
przejścia testów. Zmienna `OMNITRON_HOME` izoluje stan kontrolera, ale nie
testowe bazy danych, porty aplikacji ani usługi zewnętrzne. Skonfiguruj je
osobno na potrzeby sprawdzeń projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany na podstawie
zamrożonego pliku blokady. Ponowne wykorzystanie kompilacji oblicza skrót efektywnych reguł nadpisań pnpm, ich
kolejności oraz zawartości lokalnych archiwów nadpisań. Pliki kwalifikowane wersją, aliasy,
selektory przypisane do pakietu nadrzędnego oraz usunięcia zależności uczestniczą zatem w
tej samej tożsamości kompilacji bez konwersji do reguł innego menedżera pakietów.
Zmiana bajtów archiwum pod tą samą ścieżką unieważnia ponowne wykorzystanie; identyczna kopia robocza
pod inną ścieżką tymczasową nie unieważnia go. Lokalne archiwa nadpisań muszą pozostać wewnątrz
wybranego obszaru roboczego i zachować zweryfikowane bajty.

Pakiet źródłowy instalowalny przez npm to inny artefakt wyjściowy. Jego obsługiwane formy
nadpisań są węższe. W szczególności zapis `parent>child` w pnpm wskazuje bezpośredniego
potomka, podczas gdy zagnieżdżone nadpisanie w npm obejmuje również głębszych potomków. Omnitron
odrzuca nieobsługiwaną konwersję zamiast rozszerzać jej zakres działania.
Lokalne archiwa kwalifikowane wersją również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Powoduje to spakowanie zweryfikowanego, zainstalowanego grafu dla wybranego środowiska docelowego. Nie
osłabia to kontroli źródeł, pliku blokady, archiwum ani dopuszczenia w środowisku uruchomieniowym. Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielanie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publiczną informacją o pochodzeniu kompilacji w CLI, Console oraz eksportowanych
manifestach. Do uwierzytelniania używaj pomocnika poświadczeń Git (credential helper) lub agenta SSH. Kompilacje wydań
odrzucają zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry
zapytania lub fragmenty jeszcze przed sklonowaniem repozytorium bądź zapisaniem tych adresów. Zwykłe
nazwy użytkowników SSH oraz lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub nieprawidłowo sformułowany manifest jest zgłaszany jako **nieprawidłowy manifest**,
wraz z bezpiecznym powodem odrzucenia; nie jest prezentowany jako niedokończona kompilacja.
Katalog wstrzymuje jego surowe metadane, w tym osadzone manifesty producenta.
Procedura dopuszczenia sprawdza te same tożsamości bez zmieniania ich przypiętych bajtów. Przywróć
zweryfikowany oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem bez poświadczeń;
edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację po stronie kontrolera z poziomu CLI lub widoku **Wydania → Zbuduj** w Console. Obie ścieżki wysyłają zgłoszenie do tej samej usługi Netron. Zwrócony identyfikator zadania pozwala śledzić pracę między różnymi klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia, sloty kompilacji oraz obsługę publikacji. Okno dialogowe kompilacji w Console odczytuje te same możliwości i uwzględnia starsze kontrolery z jednym wyłącznym środowiskiem budującym. Różne projekty mogą być kompilowane równolegle. Zduplikowane zgłoszenie zostaje odrzucone ze wskazaniem istniejącego identyfikatora zadania. Użyj tego identyfikatora, aby śledzić lub anulować zadanie. Kontroler uruchamia domyślnie maksymalnie dwie kompilacje lub jedną na maszynie budującej z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji tak, aby odpowiadało dostępnym zasobom CPU, pamięci, dysku oraz usług testowych. Kolejne projekty czekają w kolejności zgłoszeń. Anulowanie zadania z kolejki usuwa je przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania w kolejce i uruchomione pojawiają się w widoku projektu **Wydania**. Globalny obszar roboczy pokazuje aktywne zadania ze wszystkich projektów. Operatorzy mogą anulować pojedyncze zadanie. Przeglądający mogą sprawdzać jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora. Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości. Po restarcie kontrolera końcowy manifest odtwarza wynik. Nieukończone zadanie jest oznaczane jako przerwane i dostępne do inspekcji. Aby ponowić próbę, utwórz nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Kompiluj na maszynie zgodnej ze środowiskiem docelowym wykonania, w tym pod względem pliku wykonywalnego Node, ABI oraz biblioteki libc. Pierwszoplanowy punkt wejścia `release build` obsługuje odizolowane maszyny budujące CI bez działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3 przenosi zakwalifikowane wydania między maszyną budującą a kontrolerem. Indeks jest publikowany dopiero po dotarciu wszystkich bajtów. Obecne komponenty zapisujące adresują każdy ładunek za pomocą skrótu SHA-256 i zatwierdzają indeks w formacie 2 przy użyciu warunkowego żądania S3 PUT. Współbieżni publikujący z różnymi kompilacjami pod tym samym identyfikatorem nie mogą nadpisać zwycięskiego ładunku. Współbieżne pomiary tej samej kompilacji są scalane z bieżącym indeksem. Komponenty odczytujące weryfikują każdy ładunek oraz manifest przed zainstalowaniem wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające z niego wydania przed włączeniem zapisu w formacie 2. Obecne komponenty odczytujące akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1. Zaktualizowanie jego zawartości lub zlecenie naprawy publikuje zweryfikowaną migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego wyboru. Punkt końcowy S3 musi obsługiwać warunkowe żądania PUT oraz silne znaczniki ETag.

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

Opcja **Wydania → Zbuduj wydanie** udostępnia wybór **Opublikuj zweryfikowaną kompilację we współdzielonym magazynie**, gdy kontroler zgłasza skonfigurowane miejsce docelowe. Obaj klienci zlecają to samo zadanie. Publikacja rozpoczyna się po przejściu wszystkich bramek kontrolnych i zbudowaniu żądanych artefaktów. Końcowe potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź, sprawdź zadanie i użyj polecenia `release push <id>`, aby uzgodnić ukończoną kompilację. Odizolowana maszyna budująca nadal może wykonać kompilację pierwszoplanową i opublikować swój sprawdzony katalog poleceniem `release push` ze skonfigurowanej maszyny.

Opcja **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór z katalogu lub dokładny identyfikator wydania. Wstępne sprawdzenie działa tylko w trybie odczytu. Akcja **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu kontrolera i powtarza kontrolę dopuszczenia dla środowiska docelowego. Etap przygotowania umieszcza również zainstalowane archiwa w obszarze przejściowym lokalnego stosu. Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą pobieranie. Niekompletny lokalny katalog pozostaje nienaruszony do celów diagnostycznych. Jawne polecenie `stack start --release` może samodzielnie pobrać wydanie ze skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się obserwacje węzłów i aplikacji dla wybranego projektu, stosu oraz wydania. Okno dialogowe pozwala otworzyć stos, gdy wykonanie nadal trwa. Ukończony transfer ani niedostępny strumień postępu nie przesądzają o zakończeniu uruchamiania. Po wdrożeniu sprawdź potwierdzenia uruchomienia i gotowość aplikacji. Wycofanie zmian korzysta z poprzedniego zweryfikowanego wydania poprzez te same operacje dopuszczenia i uruchamiania. Sprawdź kompatybilność bazy danych i zachowaj punkt odzyskiwania właściwy dla stosu, gdy migracja zmienia utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia czekają maksymalnie pięć minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw `settings.deploymentLeaseWaitSeconds` w zakresie od 0 do 1800 w deklaracji stosu. Wartość zero natychmiast zgłasza konflikt dostępu. Polecenie `stack progress` oraz widok wdrożenia w Console pokazują zajęty węzeł i stos, który go zajmuje. Pozostałe przejęte węzły są zwalniane na czas oczekiwania. Pierwszą mutację po wystąpieniu konfliktu poprzedza ponowne sprawdzenie dopuszczenia. Nierozstrzygnięte zdalne polecenie wymaga inspekcji. Aby uzyskać dzierżawy dla niezmiennego wdrożenia, wszystkie węzły docelowe muszą być osiągalne.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspekcja pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje pakiet Git będący jego właścicielem w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt blob Git oraz skrót SHA-256, a także
skompilowaną ścieżkę i skrót SHA-256 z faktycznie spakowanego domknięcia. Maszyna budująca używa tych
samych reguł własności baz danych oraz nadpisań stosu co podczas wdrożenia. Z opcją `--for <stack>`
zapisuje deklaracje tego konkretnego stosu. Bez wybranego stosu łączy
skonfigurowane stosy i odrzuca sprzeczne powiązania. Weryfikuje fizyczne pliki
oraz zatwierdzone bajty źródłowe bez ewaluacji kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie danych, ani nie
inwentaryzuje każdego zaimportowanego pliku źródłowego. Rejestr może ulec zmianie po dodaniu
migracji; jego odcisk cyfrowy jest odrębny od niezmiennej mapy plików migracji.
Współdzielony runner Kysera pozostaje odpowiedzialny za porównywanie treści zastosowanych migracji
z historią bazy danych. Zaimportowane aplikacje zachowują wpisy producenta.
Brakujące wpisy w starszym artefakcie oznaczają stan **nieznane**, a pusta
mapa plików migracji nie dowodzi braku programów migracji.

### Inspekcja archiwum bez jego uruchamiania {#inspect-an-archive-without-running-it}

Użyj publicznego punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy narzędzia
muszą w trybie offline sprawdzić skompilowane moduły, natywne binaria lub zasoby statyczne:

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

Uzyskaj `trustedManifestSha256` z przejrzanego wyboru wydania, niezależnie
od sprawdzanego magazynu. Wynik zawiera artefakt konsumenta, jego pierwotnego
producenta i środowisko docelowe, zweryfikowane domknięcie oraz rozmiar i skrót SHA-256 każdego żądanego pliku.
Domyślny magazyn można nadpisać opcją `releasesRoot`.

Inspekcja ponownie wykorzystuje mechanizmy ładowania wydań, ograniczonego rozpakowywania oraz pełnej weryfikacji
domknięcia. Akceptuje środowisko docelowe inne niż maszyna wykonująca inspekcję i
nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani nie odnotowuje instalacji.
Żądane pliki muszą być fizycznymi, zwykłymi elementami archiwum. Obliczanie skrótów odbywa się strumieniowo;
opcja `includeContents` pozwala dołączyć zawartość do maksymalnie 4 MiB na plik i 16 MiB na żądanie.
Można zażądać maksymalnie 64 plików, oprócz punktu wejścia uruchamiania. Prywatne
kopie robocze są usuwane zarówno po powodzeniu, jak i po błędzie. Nadal obowiązują istniejące limity zasobów
weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, lecz nie uprawnień do wdrożenia,
przejścia bramek wydania, zachowania aplikacji ani bezpieczeństwa migracji. Starsze archiwum
bez zapisanego skompilowanego punktu uruchamiania, domknięcia lub środowiska docelowego zostaje odrzucone. Współdzielony
mechanizm ładowania weryfikuje wszystkie archiwa w wybranym wydaniu, więc brakujący lub uszkodzony
bliźniaczy artefakt również powoduje odrzucenie inspekcji.

### Dopasuj cel wykonania {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności
produkcyjne, zainstalowane pakiety opcjonalne oraz rozwiązane zależności
równorzędne. Zbuduj je przy użyciu docelowego systemu operacyjnego,
architektury, pliku binarnego Node oraz biblioteki libc. Polecenie
`omnitron release show <release>` oraz sekcja **Wydania → Zbudowano przy
użyciu** wyświetlają cel. Starsze manifesty wyświetlają *Nie zapisano celu*.
Wynik w formacie JSON zawiera również skrót pliku wykonywalnego Node.

Aplikacja jest właścicielem swojego kompletnego zestawu SDK oraz adaptera
bootstrap. Instalacja lokalna i zdalna zachowują ten sam zarchiwizowany graf
zależności: bajty pakietów, zależności równorzędne, zależności opcjonalne oraz
tożsamości modułów pozostają dokładnie takie, jakie zostały dopuszczone podczas
budowania. Niezależnie aktualizowany właściciel zapewnia nadzór nad procesami
oraz dokładny plik wykonywalny Node; nie zastępuje pakietów Titan ani Omnitron
należących do aplikacji. Commit zestawu SDK aplikacji i commit właściciela są
odrębnymi tożsamościami i mogą się różnić.

Obie ścieżki korzystają z tego samego ograniczonego rozpakowywania archiwum i
weryfikacji domknięcia. Przed uruchomieniem weryfikują skrót i rozmiar archiwum,
skompilowany punkt wejścia uruchamiania, prywatny graf pakietów, kompletność
ładunku, cel wykonania oraz dozwolone opcje Node. Zweryfikowane dostarczanie
odbywa się w trybie offline, bez instalowania zależności ani ponownego wiązania
grafu. Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny;
zamiast modyfikować zainstalowane archiwum, przebuduj je dla wymaganego celu lub
napraw zadeklarowane dane wejściowe.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej
uwierzytelnionej natywnej sondy właściciela. Weryfikuje ona nadzorcę zapisanego
w rejestrze, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonania Netron w wersji 1. Sonda bada cel
wykonania przy użyciu rzeczywistego pliku wykonywalnego Node właściciela,
niezależnie od kontrolera i powłoki logowania SSH. Procedura dopuszczenia
porównuje platformę, architekturę, wersję Node, natywne ABI, sumę SHA-256 pliku
wykonywalnego oraz bibliotekę libc z producentem każdego artefaktu. Zgodny
commit frameworka nie może zastąpić tego dowodu; różne commity frameworka są
dopuszczalne.

Backend odbierający dostarcza ekstraktor ze swojego poświadczonego środowiska
uruchomieniowego; właściciel zapewnia powiązanie wykonania. Identyfikator
właściciela, PID oraz epoka kontrolera są sprawdzane przed dostarczeniem,
rejestracją i uruchomieniem. Nieznany protokół, sprzężony demon lub zmienione
uprawnienie powodują odrzucenie operacji. Te sprawdzenia zachowują istniejące
wymagania dotyczące ról i izolowania odbiorcy (fencing); nie stanowią transakcji
obejmującej wiele węzłów. Starszy właściciel może uruchamiać własny zgodny
zestaw SDK aplikacji bez deklarowania nowszych możliwości związanych z
potwierdzeniami uruchomienia.

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne
z wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i mechanizmy
wstępnego ładowania (preload) nie mogą zostać poświadczone. Weryfikacja rozruchu
(bootstrap) wydania sprawdza drzewa Git w ograniczonych partiach, weryfikacja
zamrożonej aplikacji oblicza `treeSha256` w jednym przebiegu (a klasyczne
uruchomienia pomijają nadmiarową weryfikację przed introspekcją), natomiast po
uruchomieniu właściciel weryfikuje punkt wejścia aplikacji, środowisko
uruchomieniowe oraz zainstalowane drzewo plików. Potwierdzenie uruchomienia
pozwala CLI i Console odróżnić historię dostarczania od wydania, które faktycznie
działa w procesie.

### Zinterpretuj zdalne uruchomienie po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbierający uruchomił aplikację? Czy kontroler potrafi potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia odbiorcy, liczbę działających aplikacji (online) oraz kondycję aplikacji.

Po utracie odpowiedzi SSH kontroler może odczytać diagnostykę odbiorcy o ograniczonym zakresie. Rozróżnia ona oczekujący wynik, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę działających aplikacji (online). Surowe wyjście CLI pozostaje na węźle odbierającym.

Aprowizacja (provisioning) może poczekać do dwóch minut, jeśli jedynymi nieukończonymi sprawdzeniami są pierwsze sondy kondycji Dockera. Przed instalacją aplikacji sprawdza te same tożsamości kontenerów oraz pełny wynik aprowizacji.

### Przypnij lokalny stos {#pin-a-local-stack}

Lokalny stos może przechowywać kod aplikacji oddzielnie od kopii roboczej
programisty. Wybrane dla niego wydanie wskazuje archiwum i manifest używane przy
przyszłych uruchomieniach. Konfiguracja projektu zapisanego w rejestrze nadal
dostarcza katalogi robocze, środowisko, lokalizacje danych oraz infrastrukturę.
Stos, dla którego nigdy nie wybrano wydania, nadal uruchamia się z drzewa
roboczego.

Procedura dopuszczenia porównuje źródłowe dane wejściowe konfiguracji z commitem
wydania. Importy względne mogą sięgać do siostrzanych konfiguracji lub
współdzielonych plików w dowolnym miejscu tego samego repozytorium; pliki te
oraz dostarczane katalogi konfiguracji uczestniczą w sprawdzeniu. W sprawdzeniu
uczestniczą zarówno użyte dowiązanie symboliczne, jak i jego docelowa ścieżka
po rozwiązaniu: zmiana samego dowiązania nie może po cichu wybrać innej
konfiguracji o identycznych bieżących bajtach. Każde użyte dowiązanie musi być
śledzone w repozytorium, w tym dowiązania w ścieżkach katalogów; jego rozwiązany
cel musi pozostawać wewnątrz tego samego repozytorium i nie może być ignorowanym
źródłowym plikiem wejściowym. Te same zasady obejmują dowiązania używane przez
dostarczane pliki konfiguracji. Nieśledzone lub wykraczające za granice repozytorium
dowiązania, ignorowane cele, kod importowany z zewnątrz repozytorium oraz źródła
wewnątrz podmodułu Git bez własnego zweryfikowanego powiązania powodują
odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie zmniejsza
po cichu zbioru sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe,
takie jak lokalne dla maszyny sekrety odczytywane jawnie przez konfigurację,
pozostają danymi wejściowymi czasu wykonania, których bajty nie są weryfikowane
względem commitu wydania. Ten wyjątek nie czyni dopuszczalnym ignorowanego
importowanego kodu ani ignorowanego celu użytego dowiązania symbolicznego.
Potwierdzenie źródeł nie poświadcza każdego zewnętrznego pliku ani usługi, które
zaufany kod konfiguracyjny może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonania. Każda aplikacja wymaga
   spakowanego punktu wejścia oraz kompletnego produkcyjnego grafu zależności.
   Aplikacje typu bootstrap muszą rozwiązywać własny zgodny adapter Titan i
   Omnitron. Domyślnie spakowanym plikiem rozruchowym jest `dist/bootstrap.js`.
   Ustaw pole `releaseEntry` aplikacji, aby wybrać inny skompilowany plik
   JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je w katalogu prywatnym. Może
   działać w czasie, gdy stos obsługuje ruch. Udane przygotowanie może zwrócić
   `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki są gotowe,
   ale aktywne aplikacje nadal korzystają z poprzedniego kodu. W przypadku
   lokalnego stosu z niezależnym właścicielem wartość
   `declarations: "refresh-required"` oznacza, że kontroler potrzebuje
   deklaracji z tego konkretnego kandydata, zanim będzie mógł ocenić zachowanie
   zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, gdy
   bieżące wdrożenie obsługuje ruch. Sprawdź ewentualne błędy przechwytywania
   dla poszczególnych aplikacji. Ponownie sprawdź dopuszczenie i uruchom
   `stack start <project> <stack> --release <release> --infrastructure preserve --dry-run`,
   aby przejrzeć rzeczywiste zasoby przed zaplanowaniem zatrzymania.
   Rozmieszczenie wymagające zatrzymania nadal zgłasza ten stan.
3. Zapisz bieżący wybór z polecenia
   `omnitron --json stack status <project> <stack>` i uzgodnij okno serwisowe
   aplikacji. Aby utrzymać działanie baz danych i pozostałych kontenerów stosu,
   przejrzyj
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a
   następnie wykonaj ten sam tryb z flagą `--review <digest>`. Powoduje to
   zatrzymanie aplikacji, wyłączenie automatycznego wznawiania oraz zachowanie
   własności infrastruktury i wybranego wydania. Przed kontynuowaniem potwierdź
   każde pokwitowanie zatrzymania. Pomiń `--keep-infrastructure` tylko wtedy,
   gdy przejrzany plan obejmuje usunięcie kontenerów. Zachowaj poprzednie
   wydanie lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`.
   Zweryfikuj gotowość aplikacji oraz sprawdzenia kondycji właściwe dla źródła.
   Zwykłe kolejne uruchomienie, w tym odzyskiwanie kontrolera, wybiera ten sam
   manifest. Przeładowania projektu zachowują fizyczny wpis wydania.

Kontroler przechowuje wybrany identyfikator oraz sumę SHA-256 manifestu w bazie
SQLite. Właściciel utrzymuje aplikacje w stanie odizolowania (fencing) podczas
zmiany ich definicji. Jeśli właściciel utraci potwierdzenie w trakcie
przełączania, sprawdź stan stosu przed wydaniem jawnego polecenia uruchomienia w
celu dokończenia operacji. Zmieniona lub brakująca zawartość wydania blokuje
uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy pole
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie
lub uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed
wystawieniem kolejnego certyfikatu pozostawia rezydentnego właściciela
obsługującego swoje aplikacje oraz nadzorcę oczekującego na uzgodnienie stanu.
Zobacz [Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wykonać wycofanie (rollback), potwierdź, że objęte zmianą aplikacje zostały
zatrzymane, i uruchom to samo polecenie startu z identyfikatorem poprzedniego
wydania. Jeśli pierwotnym źródłem było drzewo robocze, użyj
`omnitron stack start <project> <stack> --working-tree`. Ten wybór wpływa na
późniejsze restarty. Migracje baz danych, zapisy zewnętrzne oraz zdarzenia,
które nadeszły podczas przestoju, wymagają własnego planu zgodności i
odzyskiwania. Wycofanie kodu nie przywraca tych danych.

Lokalne przypięcie wymaga podłączonego niezależnego właściciela wykonania na
systemie macOS lub Linux oraz skrótu pliku wykonywalnego Node zapisanego
podczas budowania. Alokacja należąca do innego kontrolera pobiera swoje wydanie
z tego kontrolera. Lokalna brama (gateway) obsługująca zmienny katalog
statyczny z drzewa roboczego nie może używać tego wyboru wydania. Aplikacja
polegająca na skrypcie lub dowiązaniu symbolicznym spoza archiwum musi spakować
tę zależność, zanim będzie można ją przypiąć.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Użyj tego samego przygotowania wydania, przejrzanego zatrzymania oraz jawnego
uruchomienia, gdy lokalny stos dodaje lub usuwa aplikacje. Nieprzypięty stos
deweloperski korzysta z tego samego kontraktu właściciela dla swojej
konfiguracji zapisanej w rejestrze. Właściciel musi ogłaszać obsługę
`stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz
dopuszczanie wydań w Console pokazują, które zachowane rejestracje zostaną
wycofane. Starszy właściciel zgłasza wymaganą aktualizację właściciela, zanim
wybrane wydanie ulegnie zmianie.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych.
   Przygotuj nową konfigurację i wydanie, w tym kompletne archiwa producentów
   dla wszystkich importowanych aplikacji. Sam skrót skryptu współdzielonego
   workera nie przypina importowanego przez niego zestawu SDK.
2. Przejrzyj i dokończ zatrzymanie **całego starego stosu**. Jego zachowany
   inwentarz obejmuje aplikacje już usunięte z konfiguracji docelowej. Użyj
   flagi `--keep-infrastructure`, gdy jego bazy danych i inne kontenery muszą
   pozostać uruchomione.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane
   generacje, usuwa nieaktualne mechanizmy śledzenia źródeł, aktualizuje
   zachowane definicje i wycofuje rejestracje spoza grafu docelowego. Następnie
   dopuszcza standardowe uruchamianie w kolejności wynikającej z zależności.
   Logi, artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj zaobserwowane wydanie oraz kondycję każdej aplikacji. Po przerwie
   w działaniu kontrolera sprawdź rzeczywisty stan właściciela i jawnie ponów
   wybrane uruchomienie. Odzyskiwanie na zimno odczytuje ten sam wybór z
   SQLite. Rozruch i automatyczne wznawianie nigdy nie usuwają samodzielnie
   zachowanych aplikacji.

Aby wykonać wycofanie, zatrzymaj bieżący stos, przywróć poprzednią konfigurację
i jawnie wybierz jej poprzednie wydanie. Wcześniej wycofane rejestracje są
tworzone z tych oryginalnych zapieczętowanych artefaktów. Nieaktualny plan,
niepotwierdzone zakończenie procesu, nieukończona operacja lub nieudany trwały
zapis blokują przejście; nie jest to traktowane jako udane usunięcie.

W przypadku odwracalnych rozszerzeń o jedną aplikację na odbiorcy ogłaszającym
`stoppedStackReconciliation` polecenia `omnitron stack check-release` oraz
`omnitron stack start` akceptują
`--infrastructure preserve --add-application <name>` (dla jednej niezależnej
aplikacji bez zależności startowych ani migracji) oraz
`--return-expansion <digest>` (z flagą `--deployment-review`) w celu czystego
powrotu.

Osobny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług
współdzielonych zachowuje swój zapieczętowany graf producenta. Podział
istniejącego stosu mieszanego nadal wymaga jednego przejrzanego zatrzymania
wszystkich aplikacji należących do tego starego stosu. Nie zapewnia to trwałego
publicznego zatrzymywania ani wyboru źródła dla pojedynczej aplikacji i nie
czyni przełączania całego stosu bezpiecznym bez przejrzenia współdzielonych
usług, których ono dotyczy.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać kod z przypisanego drzewa roboczego albo z wybranego
wydania. Lokalny host, katalog projektu wskazany jako `cwd` oraz ustawienie
`watch: true` nie oznaczają, że działający kod pochodzi z tej kopii repozytorium.
Sprawdź obserwowaną tożsamość wydania i punkt wejścia każdej aplikacji.
Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR;
edycja kopii roboczej repozytorium nie zaktualizuje tego serwera.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie
`stack start --working-tree` zmienia kolejne uruchomienia dla wszystkich jego
aplikacji i wymaga zatwierdzonego zatrzymania tego stosu. Polecenie
`project reread` zachowuje wybrane wydanie. Obecnie nie ma trwałego przełącznika
dla pojedynczej aplikacji między kodem z drzewa roboczego a kodem z wydania.
Nie podmieniaj zainstalowanej zawartości ani nie zmieniaj prywatnie wpisu
właściciela, aby zasymulować taki przełącznik: omija to mechanizm wyboru i może
zostać utracone podczas odtwarzania stanu.

Niezawodne przełączenie pojedynczej aplikacji wymaga takiego samego trwale
zapisanego wyboru źródła podczas uruchamiania, ponownego odczytu i diagnostyki,
a także operacji po stronie właściciela ograniczonej wyłącznie do wskazanych
aplikacji. Musi ono zachować tożsamość pozostałych procesów, przetrwać przerwę
w działaniu kontrolera oraz zachować poprzednie źródło na potrzeby wycofania zmian.
Dopóki ten kontrakt nie zostanie zaimplementowany i zakwalifikowany, stosu
zawierającego współdzielone usługi naukowe lub produkcyjne nie wolno przełączać
w tryb deweloperski w ramach poprawki frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć pojedynczą aplikację z niezależnie zbudowanego wydania
producenta. Wydanie producenta musi już istnieć w magazynie wydań kontrolera.
Pobierz jego identyfikator oraz dokładną wartość `manifestSha256` za pomocą
polecenia `omnitron --json release show <release-id>`; Console pokazuje ten sam
skrót w sekcji **Releases → Built with → Manifest SHA-256**. Zapisz obie wartości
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

Zbuduj wydanie konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza
ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło
pakietu oraz cel wykonania. Starszego archiwum bez tych zapisów nie można
zaimportować. Alias po stronie konsumenta zmienia nazwę aplikacji w jego stosie;
nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przenosi
dokładne bajty manifestu producenta wraz z jego archiwum, dzięki czemu pozostaje
samowystarczalny nawet wtedy, gdy samodzielne wydanie producenta zostanie później
usunięte z magazynu. Zagnieżdżone importy zachowują każde odwołanie do producenta
oraz niezależne wyniki jego bramek.

W widoku **Releases → Artifacts** rozwiń źródło aplikacji, aby zobaczyć
repozytorium i commit producenta, commit SDK, cel wykonania oraz łańcuch
manifestów. Tekstowe wyjście CLI i format JSON pokazują to samo pochodzenie dla
każdej aplikacji. Główne pola źródłowe konsumenta nadal opisują jego własne
budowanie. Są to zapisane dane wejściowe budowania; bieżące obserwacje
z uruchomienia pozostają w sekcji **Deployment state**.

Zaimportowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej**
instalacji wydania. Przygotuj i wybierz wydanie konsumenta w sposób opisany
powyżej. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać
lokalnemu właścicielowi wykonania, a jego własny adapter i zależności muszą
pozostawać wewnątrz archiwum. Domyślnym katalogiem roboczym takiej aplikacji jest
zainstalowany pakiet. Jawnie podany parametr `cwd` może wskazywać zewnętrzne
zmienne dane, ale nie może ponownie wprowadzać kodu uruchomieniowego ani
zależności z deweloperskiej kopii repozytorium. Wpis `releaseFrom` nie może
jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot`
ani włączać watchera.

Przygotowanie weryfikuje kod bez uruchamiania bootstrapu producenta. Szczegóły
wymagań wstępnych i topologii pozostają nieznane, dopóki jego deklaracja nie
stanie się dostępna w ramach standardowego cyklu życia aplikacji; nierozwiązany
import jest zgłaszany jawnie. Podczas zastępowania wybranego wydania kontrole
migracji porównują faktyczny pakiet producenta oraz jego istniejące pliki
migracji. Brak wcześniejszego pochodzenia lub zmiana zastosowanych już migracji
blokują aktualizację.

Zdalne wdrożenie zaimportowanej aplikacji jest odrzucane przed zmianami
w aprowizacji lub we wpisach ewidencji. Wymaga ono deklaracji wdrożeniowych
utrwalonych po stronie producenta oraz zgodnego zdalnego właściciela; lokalny
import nie nadaje tych możliwości. Starsi lokalni właściciele mogą uruchamiać
zweryfikowany pakiet bez raportowania potwierdzenia uruchomienia. Wybrane wydanie
i sprawdzone pliki pozostają użytecznym dowodem, ale żadne z nich nie jest
prezentowane jako potwierdzona tożsamość bieżącego procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj pola `infrastructure.artifactVolumes`, gdy usługa taka jak brama potrzebuje
plików dostarczanych w artefakcie aplikacji. Przykładowo brama może serwować
katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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
serwuje jej pliki, a stos nie powinien uruchamiać procesu aplikacji webowej.
Narzędzie budowania wydań dołącza wskazany artefakt, sprawdza deklarację
montowania oraz zapisuje wszelkie zadeklarowane programy migracji. Zbudowanie
pierwszego wydania konsumenta nie wymaga działającego stosu ani istniejącej
instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron
weryfikuje zainstalowaną zawartość i montuje jej katalog w trybie tylko do
odczytu pod ścieżką `target`. Diagnostyka stosu w CLI i Console wskazuje
aplikację, usługę oraz punkt docelowy `target`, które wciąż oczekują na wybór
wydania. Topologia może pokazywać zadeklarowaną usługę jeszcze przed instalacją
jej artefaktu.

### Odczyt pochodzenia uruchomionej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może użyć publicznego punktu wejścia
`@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe dane wyjściowe
z bajtami dopuszczonymi do jej uruchomienia. Standardowy bootstrap Omnitron
dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan jeszcze przed
inicjalizacją dostawców inicjowanych natychmiastowo. Nie dodaje to zależności
od Omnitron do samego pakietu Titan.

Typ `InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowana zawartość, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje zgadzają się z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie ma zgodnego kontraktu pochodzenia. | Raportuj nieznane pochodzenie albo odrzuć operację, która go wymaga. |

Nieprawidłowo sformułowane metadane, zmieniona zawartość lub niedopasowane
środowisko uruchomieniowe zgłaszają wyjątek `RuntimeOriginVerificationError`.
Takie błędy nigdy nie zamieniają się w niedostępny kontekst. Zweryfikowane
procesy potomne bootstrapu muszą ładować skompilowane moduły z tej samej
sprawdzonej instalacji. Praca na drzewie roboczym zachowuje swoją zwykłą ścieżkę
ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`,
`entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane
artefakty zachowują oryginalne wydanie producenta, manifest, archiwum, commit
projektu i commit SDK. Konsument osobno zapisuje wybrane wydanie oraz alias
aplikacji. Lokalne przygotowanie i generowanie zdalnych potwierdzeń korzystają
z tego samego mapowania pochodzenia. Gdy zgodny właściciel zweryfikuje powiązanie
konsumenta, CLI i Console grupują jego aplikacje pod tym wybranym wydaniem,
zachowując każdego oryginalnego producenta w rozwiniętym materiale dowodowym.
Różni producenci w obrębie jednego wydania konsumenta nie są więc myleni ze
sprzecznymi wdrożeniami. Brakujący lub nieprawidłowy dowód po stronie konsumenta
nigdy nie staje się potwierdzonym wyborem; starsze potwierdzenia uruchomienia
zachowują swoje pierwotne znaczenie.
Zdalne importy nadal podlegają ograniczeniom wdrożeniowym opisanym powyżej.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja zawartości przy
uruchomieniu nie jest potwierdzeniem uruchomienia wystawionym przez właściciela
procesu ani ciągłą weryfikacją działającej pamięci. Starszy właściciel może
uruchomić aplikację przy niezgłoszonej tożsamości uruchomienia. SDK aplikacji
nie może dodawać nieobsługiwanych możliwości po stronie właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj
`verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy.
Weryfikuje to faktyczny punkt wejścia skryptu; zmienne środowiskowe, wskaźnik
Git HEAD kopii roboczej repozytorium ani wersja pakietu nie zastępują tej
weryfikacji. Obiekty DTO w przeglądarce mogą używać `ArtifactIdentity`,
`assertArtifactIdentity` oraz `parseArtifactIdentity` z modułu
`@omnitron-dev/omnitron/runtime/identity` bez importowania interfejsów API
systemu plików ani procesów. Parsowanie waliduje sześć pól tożsamości; nie
dopuszcza artefaktu ani nie dowodzi, że wywołujący przekazał prawdziwe metadane.

W przypadku kolektora danych zapisz sesję pozyskiwania danych z tym kontekstem
przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej sesji na
dalszych etapach przetwarzania. Nie oznaczaj ponownie historycznych wierszy ani
komunikatów innego producenta przy użyciu środowiska uruchomieniowego bieżącego
agregatora. Jawnie zachowuj informację o braku dowodów historycznych.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj bezinterfejsowego punktu wejścia `@omnitron-dev/omnitron/release-archive`,
gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij
nowy katalog przejściowy zatwierdzonymi plikami, a następnie wygeneruj skróty
przed dodaniem swojego manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Moduł zapisu
archiwum obsługuje również wewnętrzne dowiązania względne dla grafów
zależności, sortuje wpisy, zachowuje bity wykonywalności i usuwa znaczniki czasu
systemu plików. Tworzenie na wyłączność chroni istniejące wydanie, gdy dwa
procesy budujące zakończą pracę w tym samym momencie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru
  roboczego. Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza
  oryginalne archiwa względem skrótów SHA-512 z pliku blokady, weryfikuje ich
  wspólny commit źródłowy i kontroluje zainstalowane pliki pakietów. Sąsiednia
  kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełną wartość
  `gitHead`; starsze pakiety pozbawione tego dowodu nie pozwalają ustalić
  swojego commita frameworka. Poświadczenia rejestru należą do konfiguracji
  menedżera pakietów, a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać w Git
  lokalne archiwa tar frameworka. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Moduł budowania wydań niezależnie buduje ten commit z
  wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich
  skróty SHA-512 z pliku blokady i weryfikuje zainstalowane pliki pakietów.
  Żaden dostawca hostingu ani nazwa gałęzi nie są wymagane. Manifest zapisany
  przez projekt korzystający z pakietu nie może sam w sobie potwierdzać jego
  pochodzenia.
- **Powiązana kopia robocza.** Na potrzeby rozwijania frameworka skieruj
  dowiązania obszaru roboczego na jedną kopię roboczą Omnitron. Kontroler
  buduje powiązane pakiety z jej czystego klonu. Mieszanie powiązanych pakietów
  frameworka z pakietami z rejestru powoduje niepowodzenie budowania.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza zakończenie pakowania; nie oznacza to, że wydanie
przeszło kontrole. CLI i Console interpretują te same zapisane wyniki bramek i
artefaktów. Polecenie `release build` kończy się kodem **0** tylko wtedy, gdy
każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie
zawiódł, kodem **1** w przypadku nieudanej kontroli lub artefaktu oraz kodem
**2**, gdy brakuje kontroli lub nie zostały one ukończone (w tym przy użyciu
`--skip-gates`, przekroczeniu limitu czasu oraz wymuszonym zakończeniu
kontroli). Niepowodzenie ma pierwszeństwo przed nieukończonymi kontrolami.
Sygnały i wcześniejsze wyjątki budowania zachowują swoje zwykłe niezerowe kody
wyjścia.

Console oznacza nieudane budowanie jako zakończone niepowodzeniem, wyświetla
konkretną przyczynę związaną z bramką lub artefaktem i zachowuje identyfikator
wydania, manifest, logi oraz pojedyncze wyniki do celów diagnostycznych.
Pomyślne kontrole budowania nie uprawniają jeszcze do wdrożenia: podczas wyboru
wydania nadal wykonywana jest weryfikacja dopuszczenia miejsca docelowego,
źródła, środowiska uruchomieniowego, roli i cyklu życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie do niego to dwie odrębne kwestie. Omnitron
korzysta z Git, a nie z API dostawcy hostingu, aby sprawdzać historię źródeł.
GitHub, GitLab, prywatne serwery, mirrory i lokalne repozytoria używają tego
samego kontraktu. Repozytorium oficjalnego pakietu to wartość domyślna
dostarczana przez jego metadane, a nie wymaganie platformy.

Przechowuj ustawienia domyślne projektu obok jego istniejących bramek wydania w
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

Pole `repository` wybiera rzeczywiste źródło SDK. Pole `ref` jest opcjonalne:
pełna referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej
gałęzi; pełna referencja `refs/tags/...` wymaga zgodności z tym tagiem. Jej
pominięcie nie oznacza domyślnie `main`. Konfiguracja jest odczytywana z
wybranego commita projektu. Wybór przebiega w jednej kolejności: nadpisanie dla
budowania, zatwierdzone pole `omnitron.framework`, a następnie metadane
repozytorium pakietu frameworka przypiętego w pliku blokady. Starsze pakiety
bez metadanych repozytorium korzystają z repozytorium zadeklarowanego w
pakiecie modułu budującego. Praca w trybie powiązanym korzysta z powiązanej
kopii roboczej, chyba że jawnie wskazano inne źródło. Nieprawidłowa jawna
konfiguracja kończy się błędem zamiast cichego wyboru innego źródła.

Świadome nadpisanie dla pojedynczego budowania zastępuje ten wybór:

W Console lub przez RPC wybór innego repozytorium SDK albo podanie dowolnego
niepustego nadpisania zmiennych środowiskowych wymaga aktywnej sesji
administratora oraz trwałego zapisu intencji w audycie przed rozpoczęciem
budowania. Skrypty źródłowe oraz ustawienia środowiska dla Git, menedżerów
pakietów lub interpreterów mogą wykonywać kod z uprawnieniami użytkownika
systemu operacyjnego kontrolera. Audyt zapisuje wyłącznie nazwy zmiennych
środowiskowych, nigdy ich wartości. Pusty obiekt zmiennych środowiskowych nie
stanowi nadpisania. Operatorzy nadal mogą budować projekty dodane do rejestru,
korzystając z zatwierdzonych ustawień źródła i istniejącego środowiska
kontrolera. Lokalne CLI działa z bieżącymi uprawnieniami uruchamiającego je
użytkownika systemu operacyjnego; walidacja środowiska nadal obowiązuje.

```bash
omnitron release build sample \
  --framework-repository https://mirror.example/platform/omni.git \
  --framework-ref refs/tags/v1.0.0 \
  --omni-commit <full-commit>
```

Integracje i formularze w przeglądarce mogą walidować to samo żądanie za pomocą
czystej funkcji `parseFrameworkSource` z
`@omnitron-dev/omnitron/release-source`. Zwraca ona kontrakt `FrameworkSource` i
odrzuca nieznane pola, niejednoznaczne referencje oraz poświadczenia; nie
pobiera kodu ani nie nadaje uprawnień do budowania.

Okno dialogowe budowania w Console udostępnia te same opcje w sekcji **Źródło
SDK**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console raportują
wybrane repozytorium, referencję oraz dokładny commit w informacjach o postępie
budowania. Nadpisania są zapisywane wraz z żądaniem budowania, a wynikowy
manifest zachowuje ustalone repozytorium, dokładny commit oraz każdą wymaganą
referencję. Console wyłącza możliwość nadpisywania bez bieżącego dostępu
administratora lub wtedy, gdy starszy kontroler nie zgłasza jej obsługi; takie
kontrolery zachowują wcześniejsze zachowanie wyboru źródła. Poświadczenia muszą
pozostawać w agencie SSH lub pomocniku poświadczeń Git; adresy URL zawierające
hasła lub tokeny HTTP są odrzucane przed zapisaniem żądania w logach.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania i
klienta HTTP narzędzia pnpm. Czysty wybrany obszar roboczy dostarcza pliki
`pnpm-workspace.yaml` oraz `.npmrc`; konfiguracja użytkownika dostarcza
poświadczenia, w tym polecenia `tokenHelper` dostępne wyłącznie w konfiguracji
użytkownika. Rejestry zakresów, opcje TLS oraz proxy podlegają tej samej
kolejności pierwszeństwa co instalacja w trybie zamrożonym (frozen install).
Weryfikacja pobranych plików nigdy nie wykonuje hooków cyklu życia pakietu ani
`.pnpmfile`. Oryginalne skompresowane bajty muszą być zgodne z zatwierdzonym
skrótem SHA-512, zanim ich zawartość posłuży do ustalenia tożsamości pakietu.

Uruchamiaj kontroler w zwykłym środowisku bez przekierowań repozytorium lub
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja
źródeł odrzuca te nadpisania, ponieważ mogą one zmienić repozytorium poddawane
inspekcji. Moduł wykonawczy wydań dziedziczy klucze z otaczającego środowiska.
Wewnętrzne żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed
uruchomieniem workera; częściowe środowisko nie jest traktowane jako
odizolowane środowisko procesu. Pomocniki poświadczeń Git i konfiguracja SSH
pozostają dostępne.

### Budowanie ze źródeł lokalnych {#build-from-local-sources}

Lokalna kopia robocza Git projektu z rejestru dostarcza jego wybrany commit;
dostępność usługi hostującej projekt nie jest wymagana do sklonowania tych
lokalnych danych wejściowych. Użyj jawnie lokalnego repozytorium SDK, gdy jego
commit jest dostępny wyłącznie na maszynie budującej:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Moduł budowania nadal tworzy czyste klony, wykonuje instalację w trybie
zamrożonym oraz zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane
są wcześniej przygotowane zależności lub dostępny rejestr; wybór lokalnego Git
nie sprawia, że brakujące pakiety staną się dostępne. Aby przeprowadzić
budowanie w pełni offline, najpierw przygotuj te zależności oraz wszystkie dane
testowe (fixtures) używane przez bramki.

Publikacja źródeł jest odrębną obserwacją rejestrowaną w czasie budowania.
Lokalne repozytorium może stanowić prawidłowe dane wejściowe budowania bez
publikacji na zdalnym serwerze. Błąd sieci lub niedostępna historia przodków
oznaczają stan **niezweryfikowany**, a nie dowód na to, że commit nie został
opublikowany. Same buforowane gałęzie śledzące zdalne repozytorium nie
potwierdzają publikacji. Polityka stosu `release.requireOnRemote` decyduje, czy
potwierdzona zdalna publikacja jest wymagana do wdrożenia. Gdy zostanie
pominięta lub ustawiona na `false`, publikacja nie jest warunkiem wstępnym;
wydanie nadal musi spełniać każde inne wymaganie. Jawna wartość `true` pozostaje
egzekwowana, także w przypadku zaimportowanych producentów. Nadpisania źródła
nie pomijają bramek, kontroli sum kontrolnych ani tej polityki. Stany te nigdy
nie wskazują, gdzie działa aplikacja. Praca offline wymaga ponadto, aby wybrane
źródła, zależności oraz zadeklarowane bramki były dostępne w danym środowisku.

W Console sekcja **Wydania → Zbudowano przy użyciu** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka oraz liczbę pakietów. Użyj
opcji `--json` w CLI, aby sprawdzić zapisane wersje npm i skróty integralności.
Na zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela
wykonania oraz zgodnego celu Node. Jego SDK aplikacji pozostaje dokładnie tym
spakowanym grafem, który wskazał producent; nie musi ono współdzielić commita
SDK właściciela. Sama aktualizacja backendu może pozostawić starszego
właściciela jako odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania uzyskuje natywne dowody przy użyciu tych
samych poświadczeń SSH zapisanych w rejestrze, weryfikacji hosta oraz prywatnego
punktu końcowego Netron co instalacja. Nie wnioskuje o zgodności na podstawie
publicznej wersji demona ani nie wymaga, aby aplikacja korzystała z SDK
kontrolera. Obecna zdalna sonda zarządzanego właściciela obsługuje instalacje
Linux systemd; instalacja lokalna weryfikuje swojego rezydującego właściciela
oraz natywny plik wykonywalny na hoście lokalnym. Zmiana właściciela lub
uprawnienia kontrolera unieważnia dowód. Niedostępny właściciel, niekompletny
cel lub sprzężony demon powodują odmowę przed jakąkolwiek migracją czy
restartem aplikacji. Usuń wskazany problem i powtórz kontrolę wydania; zmiana
znacznika budowania nie potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. W przypadku źródeł
powiązanych flaga `--omni-commit` wybiera rewizję. W przypadku pakietów z
rejestru sprawdza ona dokładny commit już przypięty przez ich archiwa.

```bash
omnitron release build sample \
  --project-commit <project-sha> \
  --omni-commit <omni-sha> \
  --for test
omnitron release list
omnitron release show <release-id>
```

Flaga `--for <stack>` dołącza statyczny pakiet (bundle) dla środowiska bramy
tego stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez
uruchomione i zatrzymane bramy, w tym starsze bramy montujące katalog budowania
bezpośrednio. Brak dowiązania `current-<project>-<stack>` nie wskazuje innego
budowania: oryginalne montowanie pozostaje chronione przed czyszczeniem
retencyjnym. Istniejące karty przeglądarki zachowują dostęp do swoich zasobów z
hashem treści po opublikowaniu nowszego budowania.

Flaga `--keep-source` zachowuje klony budowania po jego pomyślnym zakończeniu.
Flaga `--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy
zweryfikowanego wydania odpowiedniego dla stosu, który wymaga tych bramek.

Aby uruchomić istniejące kontrole obszaru roboczego jako bramki wydania,
zadeklaruj nazwy ich skryptów w pliku `package.json` obszaru roboczego. Na
przykład ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"], "gateTimeoutMinutes": {"test": 45}}}`,
gdy oba skrypty istnieją. Każdy z nich uruchamia się kolejno przez `pnpm run` z
indywidualnym limitem czasu na bramkę (`1..1440` pełnych minut; niewymienione
bramki mają domyślnie `120` minut, a każdy obiekt `GateOutcome` zapisuje wartość
`timeoutMs`). Nieznane nazwy bramek lub limity czasu spoza zakresu powodują błąd
zarówno podczas podglądu, jak i budowania, a moduł budowania ponownie
weryfikuje przypiętą w Git politykę bramek oraz treść skryptów przed każdą
bramką. Nieudany lub przerwany skrypt pozostawia każdą kolejną bramkę oznaczoną
jako `not-run`. Używaj jednej definicji bramek na obszar roboczy. Projekt, który
dostarcza jednocześnie tę listę (lub `gateTimeoutMinutes`) oraz
`scripts/gates.mjs`, nie przechodzi walidacji.

Przed wdrożeniem zapoznaj się z wynikami bramek oraz listą artefaktów. Manifest
opisuje, co zostało zbudowane; dziennik audytu demona opisuje, które wydanie
przyjął stos.

## Zrozumienie, co zostało zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt może mieć wiele stosów. Wydanie jest zapisaną kompilacją, którą można
wdrożyć na kilku stosach; jej zbudowanie ani pobranie nie uruchamia żadnych
aplikacji. Te obserwacje należy traktować rozdzielnie:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki budowania i spakowane artefakty |
| Bieżący inwentarz stosu | Zaobserwowany stan procesów, liczba aplikacji i osiągalność węzłów |
| Ostatnie zapisane wdrożenie | Najnowszy zapis audytowy `stack.start` dla tego stosu |
| Poświadczenie | Co zmierzyły sondy, na jakim stosie i o jakim czasie |
| Migawka publikacji Git | Zapisany wynik publikacji źródeł w chwili budowania; nowe kompilacje odpytują zadeklarowany origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia**
wyświetla jego stosy, rozmieszczenie, liczbę uruchomionych/skonfigurowanych
aplikacji oraz ostatnie zapisane wdrożenie. Ten sam widok jest dostępny w
szczegółach wydania i stosu. Łącza między stosami i wydaniami łączą te widoki.
Lista artefaktów zlicza zajętość pamięci na kontrolerze w ramach wybranego
filtra projektu. Nie jest to liczba aktywnych wdrożeń. Etykieta **Wysokie
obciążenie hosta** odnotowuje pięciominutowe średnie obciążenie hosta budowania
przekraczające liczbę rdzeni CPU w chwili zakończenia sprawdzeń; wyniki bramek
pozostają niezależne.

Na przykład `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa
skonfigurowane stosy, z których działa tylko stos zdalny. Historyczne wydanie
obok `test` nie dowodzi, że te procesy nadal używają tej kompilacji po
późniejszych aktualizacjach. Zaktualizowani właściciele raportują zweryfikowane
potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót SHA-256
manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas
weryfikacji towarzyszą każdej obserwacji procesu. Console wyświetla
**Zweryfikowano wydanie uruchomieniowe** tylko wtedy, gdy każda zaobserwowana
uruchomiona aplikacja ma kompletne, spójne dowody uruchomienia. Brakujące
instancje równorzędne, starsi właściciele, sprzeczne manifesty oraz mieszane
wydania pozostają jawnie widoczne. Potwierdzenie identyfikuje artefakt
dopuszczony przy uruchomieniu; nie bada w sposób ciągły kodu już załadowanego
do pamięci. Nigdy nie wnioskuj tożsamości uruchomienia na podstawie ostatniego
zapisu audytowego, nazwy katalogu ani znacznika pamięci podręcznej budowania.
Nieosiągalny węzeł lub nieudane żądanie pobrania inwentarza pozostają w stanie
nieznanym, a nie zatrzymanym czy pustym. Potwierdzenia uruchomienia ufają
węzłowi, właścicielowi jego procesów i lokalnemu systemowi plików; nie są to
podpisane zdalne poświadczenia chroniące przed skompromitowanym hostem ani
innym procesem o tych samych uprawnieniach użytkownika systemu operacyjnego.

Właściciel raportuje również bieżącą wartość `generation` aplikacji,
niezależnie od pola `launchId` w potwierdzeniu. Wspólny mechanizm odczytu wymaga,
aby wartości te były zgodne, gdy właściciel dostarcza generację. Obejmuje to
workery wątkowe, pule procesów oraz aplikacje złożone wyłącznie z workerów,
które nie mają pojedynczego głównego PID; wartość `pid: null` nie oznacza, że
taka aplikacja została zatrzymana. Zastąpienie procesu potomnego unieważnia
bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna
wymiana powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska
loadera przed utworzeniem procesu. Gdy skład grupy się ustabilizuje, właściciel
ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie te działające
procesy potomne nadzorcy oraz workery puli, które były obserwowane nieprzerwanie
przez cały czas trwania sprawdzenia. Zmieniony plik, nieudane dopuszczenie,
brakujący worker lub współbieżne zatrzymanie pozostawiają przyczynę jawnie
oznaczoną jako **niezgłoszoną**. Zwykła wymiana workerów może więc odzyskać
zweryfikowane potwierdzenie bez ponownego uruchamiania całej aplikacji.
Częściowo zakończona zmiana rozmiaru może potwierdzić faktycznych członków;
gotowość oraz żądana liczba workerów pozostają osobnymi obserwacjami.

Nieaktualnej ani błędnie sformułowanej generacji nie może uratować dodatni PID.
Starsi właściciele bez generacji zachowują odczyt oparty na PID; aplikacje bez
głównego PID pozostają jako **niezgłoszone**, dopóki zaktualizowany właściciel
nie będzie mógł zaobserwować ich uruchomienia. Sama aktualizacja backendu nie
może wytworzyć tych brakujących dowodów. W przypadku stosów rozproszonych każda
fizyczna replika niesie własną generację i własne potwierdzenie; wiersz
zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu korzysta z tego samego modelu co Console. Kod
wyjścia `0` oznacza, że dostępne obserwacje pozwalają rozstrzygnąć raport; `2`
oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie lub niedostępną
historię bądź inwentarz; `1` oznacza błąd polecenia. Format JSON rozdziela
`inventory`, `history` oraz pole `runningRelease` dla każdego stosu. Starszy
format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zgodności i
określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj akcji
**Sprawdź zainstalowane pliki** w wierszu stosu w sekcji Stan wdrożenia albo
flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu,
dostępna dla użytkowników z uprawnieniami do odczytu; nigdy nie uruchamia się
podczas odpytywania statusu ani nie restartuje aplikacji. Węzeł wiąże swój
odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu startu
i punktu wejścia, a następnie oblicza skróty zachowanych archiwów oraz bieżącego
pliku bootstrap. Kontroler dopasowuje skrót SHA-256 archiwum **oraz liczbę
bajtów** do każdego pasującego manifestu projektu.

Wynik oddziela zachowane wydanie bazowe od zainstalowanych modyfikacji.
Zmieniony bootstrap lub inna zgłoszona kompilacja frameworka są oznaczane jako
**zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań:
wszystkie kandydatury pozostają widoczne jako niejednoznaczne. W przypadku
zamrożonych instalacji obiekt `InstalledArtifactObservation` może również
zawierać maksymalnie dwa wpisy `retentionPins` (`{ releaseId, manifestSha256 }`
z prywatnego potwierdzenia v2, czyszczonych przy `changed-during-inspection`)
wyłącznie jako pozytywne wskazówki dotyczące retencji — nigdy jako dowód
załadowanego kodu ani zgoda na usuwanie nieprzypiętych wydań. Pasujący
bootstrap to tylko częściowa kontrola instalacji; inne pliki oraz zawartość
załadowanej pamięci nie zostały udowodnione. Obserwacje z dysku nigdy nie
tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy
węzłów, niedostępne znaczniki budowania, błędy katalogu oraz zmiany podczas
inspekcji pozostają jawne zamiast dawać fałszywe dopasowanie. Format JSON dodaje
osobną kolekcję `installed` bez zmiany `runningRelease`; modyfikacje,
niejednoznaczność lub niekompletna inspekcja również kończą się kodem wyjścia
`2`.

Inspekcja ma określone limity: jedno skanowanie na węzeł, maksymalnie 32
uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz
2 GiB danych wejściowych z archiwów na węzeł. Podprocesy obsługi archiwów mają
dziesięciosekundowy limit czasu i ograniczone wyjście; operacje dyskowe na węźle
mają 45-sekundowy limit czasu. Stos sprawdza maksymalnie 16 węzłów przy
czterech współbieżnych żądaniach i zgłasza wszystkie węzły pominięte z powodu
budżetu czasowego. Większe instalacje lub brakujące źródła wymagają osobnej
weryfikacji integralności. Od użytkownika z uprawnieniami do odczytu nie są
przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zapisane wdrożenie. **Git:
zapisano publikację** oznacza, że manifest odnotował pozytywny wynik publikacji
źródeł. **Git: źródła nieopublikowane** oznacza zapisany wynik negatywny, w tym
źródło jawnie lokalne. **Git: niezweryfikowano** oznacza, że proces budowania
nie zdołał potwierdzić publikacji. Etykiety te opisują dowody dotyczące źródeł,
a nie uruchamianie na localhost, stan wysłania do magazynu artefaktów ani
bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego origin. Same
zapisane w pamięci podręcznej referencje zdalne nie wystarczają do
potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację opartą
na referencjach śledzących zdalne repozytorium, wykonaną przez ich środowisko
budowania; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń.
Aby uzyskać nową obserwację, przebuduj wydanie. Istniejąca polityka stosu
`requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie
unieważnia po cichu przypiętych wydań ani możliwości wycofania.

Zaimportowane konfiguracje zachowują swoją przestrzeń nazw środowiska
uruchomieniowego. Stan wdrożenia łączy tę przestrzeń nazw z kanoniczną parą
projekt/stos i wybiera najnowszy zapis. Sprzeczne zapisy lub nieprawidłowe
znaczniki czasu pozostają jawną niepewnością; nie jest wymagane dodatkowe
dodawanie projektu.

Bezpieczny dla przeglądarki punkt wejścia
`@omnitron-dev/omnitron/release-reading` eksportuje `isGitOid`,
`readReleaseDeploymentState`, `stackDeploymentHistory` oraz
`readSourcePublication` dla innych klientów. Łączy istniejące interfejsy API
stosów i audytu bez aprowizowania, uruchamiania, zatrzymywania ani wdrażania
czegokolwiek; `preparationFromRun` i `deploymentConfirmed` odrzucają przebiegi
wydawcy lub wdrożenia, których kroki zgłaszają
`remoteOutcome === 'unconfirmed'`.

## Tożsamość zależności {#dependency-identity}

Na potrzeby lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są rozwiązywane względem przestrzeni roboczej konsumenta w profilu deweloperskim, w tym dla zależności przechodnich. Użyj `omnitron sdk registry` dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zapisanych w repozytorium.

Lokalny bundle zawiera pakiety przestrzeni roboczej oraz lokalne nadpisania
archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, sprawdza nazwę pakietu
w każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku
`BUNDLE.json`. Środowisko docelowe instaluje dokładnie te same bajty. Brakujące
archiwum lub archiwum znajdujące się poza źródłową przestrzenią roboczą kończy
budowanie błędem zamiast po cichu wybierać opublikowany pakiet. Kopia jest
ponownie weryfikowana przed ukończeniem paczki; zmiana archiwum w trakcie
pakowania przerywa budowanie błędem. Zawartość archiwów, konfiguracja
rozwiązywania zależności oraz pliki blokady również wchodzą w skład pamięci
podręcznej budowania aplikacji, włącznie z podmianami w ramach tej samej wersji.

Zależności bezpośrednie i zależności opcjonalne używają tego samego nadpisania
co konsumenci przechodni. Nadpisania wersji z rejestru również są zachowywane.
Pliki binarne specyficzne dla platformy są instalowane w środowisku docelowym;
drzewo `node_modules` z systemu macOS nigdy nie jest kopiowane do systemu Linux.
Po opublikowaniu zależności w npm zaktualizuj jej wersję i plik blokady, usuń jej
lokalne nadpisanie archiwum oraz zweryfikuj czystą instalację przed wdrożeniem.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną
wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowane przesłanie, tag
dystrybucyjny i archiwum tarball dostępne do pobrania mogą stać się widoczne w
różnych momentach. Pobierz pakiet po nazwie i dokładnej wersji z nowej pamięci
podręcznej, aby sprawdzić ten sam indeks co podczas instalacji. Jeśli ten odczyt
zwróci `ETARGET` po zaakceptowaniu przesłania przez npm, zachowaj pierwotne
potwierdzenie i ponawiaj odczyt wraz z aktualizacją indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.11'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów zarówno z wartością integralności z
rejestru, jak i z potwierdzeniem przygotowania (Omnitron 0.4.51 przypina Xec
`0.13.11` i Kysera `0.10.8`). Gdy cała partia będzie zgodna, zaktualizuj
jednocześnie manifesty i plik blokady. Każdy wyjątek dotyczący minimalnego wieku
wydania ograniczaj do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie
kompilacje z osobnych, czystych kopii roboczych z użyciem tego samego pliku
wykonywalnego Node, wersji pnpm i celu. Porównaj środowisko uruchomieniowe,
archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj dopuszczenie
powstałych archiwów względem docelowego środowiska uruchomieniowego. Aktywne
wpisy wydań nadal odwołują się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz **Wdrożenia** w przestrzeni roboczej projektu albo uruchom polecenie
`omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie
stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na
wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten
identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host
oraz nazwę aplikacji mają oddzielne obserwacje. Najnowszy raport dla każdego
stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy
kontroler może dostarczać raporty bez tożsamości przestrzeni roboczej. Console
ukrywa je za jawną kontrolką. Użyj sekcji **Audyt**, aby przejrzeć zapisane
uruchomienia, oraz **Wydania**, aby sprawdzić dowody na to, który artefakt
załadował dany proces.

## Walidacja powiązanych kopii źródłowych {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię źródłową Omnitron. Narzędzie do budowania wydań odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacji mogą używać tej samej walidacji przez przeznaczony wyłącznie dla środowiska Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów głównych źródeł, cele spoza obszaru roboczego oraz układy wykraczające poza odizolowany katalog budowania. Narzędzia muszą też sprawdzać, czy istnieją zainstalowane dowiązania i manifesty pakietów. Opublikowane zależności nie wymagają układu z sąsiednią kopią źródłową. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

Podczas weryfikacji pliku lockfile poprzednika zawierającego poprawki (patche) w trakcie pierwszego przejścia na rejestr dla pakietów z zakresem (scoped registry), `@omnitron-dev/omnitron/source-layout` eksportuje również `previousPrismLayout(lockfile, selector, digest)` (wymaga dokładnego selektora `'@omnitron-dev/prism@<semver>'` oraz 64-znakowego szesnastkowego skrótu SHA-256 zgodnego z `patchedDependencies` w pliku lockfile i wartością `patch_hash` każdego zrzutu Prism). Funkcje `readReleaseGraph` i `readFrameworkLayout` nadal odrzucają wszystkie lokalne poprawki `@omnitron-dev/*` w wydaniach kandydujących.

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

Atestacja zapisuje wyniki pomiarów wykonanych przez sondy dla danego wydania na wskazanym stosie. Samo powodzenie budowania nie dowodzi, że wdrożona aplikacja działa.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Opcja `--on-node` przygotowuje na węźle stosu własne sondy wydania i uruchamia je w ramach jego dzierżawy wdrożeniowej (deployment lease). Projekt dostarcza implementację sond. Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać już zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` albo `--from`. Demon sprawdza aktualność atestacji na podstawie historii wdrożeń. Odnotowane niepowodzenie sondy pozostaje niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenoszenie wydania między maszynami {#move-a-release-between-machines}

Skonfiguruj `releaseStore` w konfiguracji demona, a dane uwierzytelniające przechowuj w sejfie (vault). Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Operacja pull sprawdza otrzymane wydanie przed udostępnieniem go lokalnie. `--root <dir>` zmienia lokalny katalog główny wydań. `push --repair` nadpisuje obiekty po wykryciu uszkodzenia magazynu; jest to jawna operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden kubełek (bucket) S3 może obsługiwać węzły budowania na różnych maszynach. Użyj jego punktu końcowego HTTPS, gdy węzły budowania mają do niego bezpośredni dostęp. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej (loopback) skonfiguruj węzeł budowania na hoście pamięci masowej, wskazując jego lokalny punkt końcowy. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego kubełka. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. CLI, zadania budowania i Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie lokalnego przekierowania do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, PTY oraz zdalne przekierowanie. Zaszyfrowany klucz prywatny może wskazywać wpis w sejfie w polu `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH za pośrednictwem wpisu węzła lub innego zaufanego kanału. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta z prawem zapisu do obiektów jego projektu, a kontom tylko do odczytu nadaj wyłącznie dostęp niezbędny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Wydania → Zbuduj wydanie**, aby zobaczyć skonfigurowane miejsce docelowe. Ta inspekcja odczytuje konfigurację. Potwierdź rzeczywiste dostarczenie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując skrót SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe loopback na różnych maszynach wskazują na osobne usługi, jeśli trasa nie została skonfigurowana. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów w formacie 2 do współdzielonego kubełka.

W przypadku współdzielonego magazynu wydaj niezależne poświadczenia z prawem zapisu dla prefiksu każdego projektu oraz poświadczenia tylko do odczytu dla jego odbiorców. Nadaj kontom z prawem zapisu uprawnienia do warunkowych operacji PUT oraz GET na obiektach ich projektu. Zachowaj tożsamość administracyjną na hoście pamięci masowej. Przed przypisaniem profilu roboczego zweryfikuj dostęp za pomocą syntetycznego wydania. Próba zapisu z konta tylko do odczytu musi zakończyć się błędem, węzeł budowania musi otrzymać błąd przy próbie zapisu w prefiksie innego projektu, a anonimowe żądanie GET znanego indeksu musi zakończyć się niepowodzeniem. Porównaj rzeczywisty skrót indeksu i bajty archiwum po pobraniu (pull) na każdym uczestniczącym hoście oraz po przerwanym transferze.

Konto OpenSSH służące wyłącznie do przekierowania może używać ustawień `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz alokację PTY. Wydaj osobny klucz dla każdego węzła i zapewnij temu kontu prawo odczytu autoryzowanych kluczy publicznych. Potwierdź efektywną politykę `sshd -T -C` oraz przetestuj jedno dozwolone i jedno zabronione miejsce docelowe. Przechowuj poświadczenia SSH i S3 w odpowiednich sejfach (vault) na węzłach.

Sprawdź wsparcie bezpieczeństwa serwera S3, a także jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 roku akceptuje sfałszowane zapisy z niepodpisanymi stopkami (unsigned-trailer) w warunkach opisanych w biuletynie producenta. Odizolowany kubełek i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowywanie artefaktów do odtworzenia {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` polecenie prune raportuje, co zostałoby usunięte. Poprzez RPC (`OmnitronRelease.prune`) oraz w Console w sekcji **Wydania → Oczyszczanie** usunięcie wymaga 64-znakowego szesnastkowego skrótu `review` zwróconego przez podgląd (starsza opcja `apply: true` jest odrzucana) i obsługuje ograniczanie zakresu do pojedynczego projektu. Rzeczywiste czyszczenie chroni wydania wskazane w najnowszych wpisach wdrożeń oraz aktywnych wyborach stosów (`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody dotyczące workerów lub konsumentów). Jeśli ta historia jest niedostępna lub odnotowane wydanie nie ma tożsamości, zwykłe czyszczenie z zastosowaniem zmian odmawia wykonania. Ta ochrona nie poświadcza bieżącej tożsamości procesu; przed usunięciem jawnie zachowaj artefakty do odtworzenia i zbadaj wdrożenia wykonane poza standardowym obiegiem (out-of-band).

Zachowanie artefaktu to tylko jedna część procesu odtwarzania. Poprzednia wersja aplikacji musi być nadal zgodna z bieżącym schematem. Zobacz [Gotowość produkcyjna](../deployment/production-readiness.md).

### Wycofywanie archiwów po potwierdzeniu {#post-confirmation-archive-retirement}

W domyślnym, prywatnym dla demona magazynie wydań kontrolera (operacja jest pomijana, gdy ustawiono `OMNITRON_RELEASES_DIR`, trwają lub są w kolejce zadania budowania, dziennik audytu jest niedostępny albo dowolny stos ma niedokończone operacje, niekompletne dowody rozmieszczenia lub niepotwierdzone wydania aplikacji), nowe potwierdzone wdrożenie lub przekazanie (handoff) automatycznie wycofuje przestarzałe archiwa aplikacji bez odniesień:

- **Zbiory chronione:** zachowuje 5 najnowszych kompletnych kompilacji na fizyczny projekt (tożsamość `project` + `omni`), aktywne wybory stosów, potwierdzenia uruchomienia, aktywne cele wdrożeń i wydania do wycofania (rollback), wydania workerów/konsumentów, zaimportowane łańcuchy producentów, kopie źródłowe z katalogiem `src/` oraz aktywne transfery `files:job:*`.
- **Zwolnienie zużytego uprawnienia (grant):** zwalnia zużyte uprawnienie publikacji Files dopiero po przejściu nieprzerwanego łańcucha potwierdzonych wdrożeń wstecz o co najmniej dwie potwierdzone podmiany (`depth >= 2`, co zachowuje możliwość wycofania zmian) oraz po zweryfikowaniu pojedynczego ukończonego zadania transferu względem i-węzła (inode) fizycznego katalogu wydania.
- **Atomowe odłączenie i odzyskiwanie przestrzeni u odbiorców:** pod blokadą zapisu SQLite ponownie sprawdza własność, atomowo zmienia nazwę `<release>/artifacts` na `<release>/.retired-artifacts` i usuwa (unlink) wyłącznie zweryfikowane archiwa `.tar.gz` (izolując uszkodzone lub niekompletne archiwa zamiast kasować niezweryfikowane bajty). Katalog wydania, ścieżki bramy `statics/`, plik `manifest.json` i logi przygotowania pozostają nienaruszone, zainstalowane drzewa workerów nie są dotykane, wycofane wydania znikają z list wydań gotowych do wdrożenia (`loadRelease` odrzuca je komunikatem `'The release archives have been retired'`), a wynik trafia do audytu jako `release.retention.archived` albo `release.retention.deferred`. Gdy potwierdzona promocja na kontrolerze wycofa przestarzałe archiwum lokalnie, kontroler powiadamia również bezczynne węzły podrzędne odbierające pliki za pomocą `OmnitronFileNode.confirmArchiveRetirement` (gdy `OMNITRON_RELEASES_DIR` nie jest ustawione), aby bezpiecznie odłączyły i usunęły zweryfikowane przestarzałe archiwa wydań oraz drzewa instalacji o potwierdzonym zatrzymaniu poprzez przechodzenie po deskryptorach z flagą `O_NOFOLLOW` (zapisując w audycie `release.retention.recipient-archived` lub `release.retention.recipient-deferred`), ponawiając do 4 najstarszych odroczonych operacji czyszczenia u odbiorców przy kolejnych potwierdzonych uruchomieniach.

## Integracja narzędzi projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia do obsługi kont należą do repozytorium aplikacji. Omnitron zapewnia transport do węzłów, koordynację wdrożeń i adresy kontenerów.

Środowisko kontenerów korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`, `<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw pochodzi z nazwy projektu dodanej do katalogu, zamienionej na wielkie litery, ze znakami interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają rzeczywistego prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje zatem `SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery używają niestandardowego prefiksu.

Ten kontrakt pozwala prywatnej aplikacji pozostać środowiskiem testów integracyjnych bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`, `ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz `StackInfrastructureManager` z `@omnitron-dev/omnitron/operations`. Jest to punkt wejścia serwerowy/CLI: nie dołączaj go do pakietów przeglądarkowych i pozwól demonowi przechowywać poświadczenia transportowe w swoim sejfie (vault). Standardowe CLI oraz potoki (pipelines) w Console pozostają interfejsem do uruchamiania i śledzenia wdrożeń.

### Weryfikacja potwierdzenia wdrożenia {#deployment-target}

Potok (Pipeline) może zakończyć się pomyślnie po samym przygotowaniu kompilacji. Aby sprawdzić, czy aktywował również docelową aplikację, zweryfikuj osobno zapisany cel oraz potwierdzenie wykonania. Funkcje pomocnicze w `@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję i skrót artefaktu. Węzeł musi odpowiadać krokowi. |
| Czy to było przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i potoku, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu (review digest). Uruchomienie sparametryzowane nie może się zakwalifikować. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia dla uruchomienia oraz pojedynczego kroku Xec, kodu wyjścia zero i końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` oraz pasujące `deployment`. |

Użyj `checkedDeploymentCatalog` na dwóch pierwszych wynikach wykrywania z zakresem. Funkcja ta odrzuca niepowiązane wiersze ze starszych kontrolerów, które ignorują zakres. Zapisana trasa nie nadaje żadnych uprawnień. Aby poznać bieżący stan procesu, zapoznaj się z sekcją [uruchomione wydanie](#understand-what-is-built-and-what-is-running).

## Spis poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Zbuduj przypięte commity projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetl artefakty kontrolera oraz zapisaną historię wdrożeń |
| `omnitron release status <project>` | Sprawdź rozmieszczenie na stosie, stan procesów i osobną historię wdrożeń |
| `omnitron release show <id>` | Przejrzyj commity, bramki i artefakty |
| `omnitron release attest <id>` | Zapisz wyniki sond dla stosu |
| `omnitron release push <id>` | Prześlij do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobierz i zweryfikuj zapisane wydanie |
| `omnitron release prune` | Wyświetl podgląd lub zastosuj zasady retencji |

Użyj flagi `--help` dla dowolnego polecenia, aby wyświetlić pełny zestaw jego opcji.

## Przygotowanie bez uszkadzania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego przez wersję
pakietu i skrót artefaktu. Ponowna instalacja wersji pakietu nie czyści aktualnie
działającego katalogu. Ponowne otwarcie już przygotowanej zdalnej publikacji
wykorzystuje ponownie jej zapisane ścieżki aplikacji (zarówno główne
`directory`/`treeSha256`, jak i używane przy zarządzanym przekazaniu
`requestDirectory`/`requestTreeSha256` wraz z `installationDigest`) oraz waliduje pełną
mapę katalogów, kont i par **przed** rozpakowaniem lub dotknięciem jakiejkolwiek
aplikacji — odrzucając każdą zmienioną parę lub niezgodność katalogu zamiast alokować
dodatkowe katalogi kolizyjne z UUID. Nieudany transfer, nieudana walidacja archiwum
lub nieudane sprawdzenie celu pozostawiają istniejące pliki aplikacji na miejscu.
Sprawdzane wydania nigdy nie instalują pakietów po dostarczeniu. Jawna, starsza ścieżka
paczki deweloperskiej ma osobne sprawdzenia instalacji i silnika; nie jest rozwiązaniem
awaryjnym dla odrzuconego, sprawdzanego wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK i ładunek aplikacji, tożsamości
producenta i konsumenta, dokładny cel wykonania oraz powiązanie z fizycznym
właścicielem. Ponowne użycie potwierdzenia innego właściciela jest odrzucane, nawet
gdy bajty jego SDK są zgodne. Etap przygotowania nie ewaluuje modułu aplikacji.
Zainstalowany wpis musi przejść weryfikację swojego potwierdzenia przed introspekcją
etapu bootstrap lub wykonaniem skryptów; brakujące lub zmodyfikowane potwierdzenie
nie może po cichu przekształcić go w aplikację deweloperską.

Dla każdego węzła wszystkie wybrane artefakty muszą się poprawnie zainstalować i przejść migracje przed opublikowaniem nowych definicji startowych. Jeśli jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogą być już zatwierdzone: nie jest to transakcja obejmująca wiele baz danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematu i zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta (zachowując jego hooki) oraz zapisuje prywatne pliki startowe przez atomową podmianę plików. Prywatna migawka ewidencji na węźle pozwala przywrócić poprzednią konfigurację po niepowodzeniu publikacji lub aktualizacji ewidencji. Publikacja obejmująca wiele plików może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi, że działające procesy zostały wycofane; sprawdź kondycję aplikacji i wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającego checkoutu {#published-source}

Załóżmy, że czysty, wpisany do ewidencji checkout musi pozostać na rewizji A, podczas gdy
jego opublikowana gałąź jest gotowa na rewizję B. Dla pojedynczej operacji `xec update stack-auto`
umieść obiekt `publishedSource` w sekcji `builder` w osobnej prywatnej polityce.
Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA commita A. Aktywna gałąź w checkoucie, jej lokalna referencja i HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA commita B — innego commita będącego potomkiem A. Lokalna referencja śledząca gałąź zdalną oraz gałąź rozgłaszana przez zdalne repozytorium muszą obie wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania (fetch), bez końcowego znaku nowej linii. Zdalne repozytorium musi mieć jeden adres URL pobierania i jeden identyczny adres URL wysyłania (push). |

Wydawca buduje czystą migawkę na podstawie zweryfikowanej referencji śledzącej,
pozostawiając wpisany do ewidencji checkout i jego zależności bez zmian. Zmiana
którejkolwiek rewizji lub zdalnego repozytorium przed wysłaniem blokuje aktualizację.
Zachowaj tę samą politykę na potrzeby przeglądu, przygotowania, aktywacji oraz
uzgadniania po utraconej odpowiedzi. Późniejsza zmiana gałęzi nie powie Ci, czy wysłana
operacja została wykonana. Przed podjęciem kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza opcję `--watch`. Pomiń `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowań](./backend-handoff.md#historical-mounts).

### Selektywne testy, budowanie u wydawcy i paczki offline {#selective-tests-and-issuer-builds}

- **Podgląd i uruchamianie selektywnych testów:** przed uruchomieniem sprawdź, które
  bramki testowe uruchomiłoby budowanie dla przypiętej rewizji:
  `omnitron release build <project> --for <stack> --preview-tests --tests affected|all|none [--test-base <sha>]`
  (przekazanie zwróconego parametru `--test-scope <digest>` wiąże budowanie dokładnie
  z tym wyborem; pamiętaj, że płytkie klony bez historii `--test-base` nie pozwalają
  udowodnić zbioru dotkniętych elementów). Projekty implementujące selektywne bramki
  udostępniają `scripts/gates.mjs --only=...`. Stosy importujące artefakty producenta
  mogą również wymuszać `release.requiredProducerGates` w `StackReleaseRequirements`.
- **Budowanie u wydawcy i offline'owe paczki rejestru:** zleć budowanie wydania
  przyłączonemu węzłowi wydawcy za pomocą `omnitron release build ... --issuer <node-id> --run-id <uuid>`
  (polecenie waliduje `--run-id` przed ustaleniem bazowych punktów odniesienia dla testów,
  opróżnia cały strumień stdout przed walidacją potwierdzeń budowania wydawcy i wstrzymuje
  `releaseBuild`, ilekroć zdalny krok kończy się wynikiem `remoteOutcome === 'unconfirmed'`;
  możesz też sprawdzić plan budowania poleceniem `omnitron release plan-build ... --capture-for --workflow --issuer ...`).
  W przypadku budowania u wydawcy dla Linux x64 bez dostępu do aktywnego rejestru przekaż
  zweryfikowane lustro offline za pomocą `--registry-bundle <absolute-dir> --registry-bundle-sha256 <digest>`.
- **Weryfikacja poddrzewa webowego offline i natywnego `sourceStamp`:**
  `inspectReleaseArtifact` weryfikuje zarówno `subtree: { directory, manifestSha256, artifactSha256 }`
  dla statycznych buildów webowych, jak i `sourceStamp: { path: 'dist/native/asset.json', manifestSha256, artifactSha256 }`
  (`outputsSha256`) dla artefaktów natywnych.
- **Wdrożenie osadzonego (vendored) SDK i przygotowanie wycofania:** przygotuj kopię
  vendored czystej rewizji Omnitron poleceniem
  `pnpm exec xec vendored-sdk --from-main --revision <commit> --out <dir>`
  i wdróż ją za pomocą `pnpm exec xec adopt-sdk --project ... --qualification ... --revision ... --manifest ... --scratch ... [--managed-registry] [--dry-run]`.
  Przed przełączeniem stosu konsumenckiego na nowe wydanie SDK z rejestru przygotuj
  jego migawkę do wycofania poleceniem
  `omnitron sdk registry --previous <checkout> --registry-artifacts <abs-dir> [--previous-registry-artifacts <abs-dir>] [--stack <name>] --prepare <candidate>`,
  a następnie sprawdź wygenerowany token przygotowania poleceniem
  `omnitron sdk registry --prepared <token> [--start-stopped] --check`
  (opcje `--prepare` i `--check` wzajemnie się wykluczają, a `--previous` wymaga
  `--registry-artifacts`).

### Niezmienne pule zasobów statycznych {#immutable-static-asset-pools}

Aby zapobiec błędom `ChunkLoadError`, gdy użytkownicy mają otwarte karty podczas wdrożeń
frontendu, zachowuj wcześniejsze zasoby z hashem w niezmiennej puli zasobów na hoście
w ścieżce `/opt/omnitron/stack-static/assets/<project>/<stack>/<app>/public`:

```bash
# Publish to an enrolled remote node or locally on the host
omnitron --json fleet publish-assets <node-id> --request assets.json
omnitron --json fleet publish-assets --local --request assets.json

# Verify a previously published local asset pool against pinned request/receipt bytes
omnitron --json fleet verify-assets --local \
  --request assets.json --request-sha256 <sha256> \
  --receipt receipt.json --receipt-sha256 <sha256>
```

Każde żądanie deklaruje właściciela `(project, stack, app)` oraz manifest SHA-256
całego katalogu. Publikacja odrzuca kolizje adresów URL z różnymi bajtami, zapisuje
trwały manifest oczekujący na potrzeby odzyskiwania po awarii i zwraca prawdziwe
odpowiedzi `404` z nagłówkiem `Cache-Control: no-store` dla brakujących zasobów
(nigdy strony zastępczej HTML aplikacji SPA). Serwerowe skrypty wdrożeniowe mogą używać
funkcji `RemoteDeployer.carryPreviousBuildForward` (w zakresie właściciela),
`immutableAssetsRoot(owner)`, `publishLocalAssets` oraz `verifyLocalAssets`
(`LocalAssetProof`) z pakietu `@omnitron-dev/omnitron/operations`.

### Przygotowanie bramy w trakcie obsługi ruchu przez starą witrynę {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj wstępnego przygotowania (staging) podczas
**pierwszego** dostarczenia plików Files. Z poziomu zbudowanego checkoutu kontrolera
z przejrzaną polityką aplikacji zatrzymaj proces na etapie przygotowania, aby sprawdzić
wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Etap przygotowania weryfikuje drzewo kandydata, podczas gdy oryginalna witryna pozostaje
aktywna. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe. Podczas
aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz przejrzane drzewa
źródłowe i docelowe. Powrót sprawdza również wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą obsługiwać
opcję `--stage-gateway-lua`. Dodaj ją obok `--stage-direct-gateway` podczas pierwszego
przygotowania. W zamontowanym drzewie może się zmienić tylko jeden zwykły plik
`lua/<name>.lua` z uprawnieniami `0644`. Katalog musi pozostać zamontowany tylko do
odczytu w tym samym kontenerze bramy.

Podczas utrzymanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i zezwala na jedno przeładowanie po walidacji. Musi zaobserwować stabilne
procesy robocze (workery) zastępujące poprzednie pod tym samym procesem nadrzędnym
(master). Izolowanie trybu serwisowego bramy wykorzystuje operację Redis Lua
compare-and-set na kluczach wdrożenia i powiadomienia, a zarówno aktualizacje hosta,
jak i wdrożenia aplikacji weryfikują `/` oraz `/api/main/health` (wymagając odpowiedzi
JSON `status: "online"` i odrzucając stronę zastępczą HTML aplikacji SPA) w ramach
jednej generacji bramy i jednego tokenu sondy. Wysyłanie wdrożeń aplikacji korzysta
z `OmnitronProject.dispatchReviewedRelease` (wiążąc jednorazowe liczniki prób
kontrolera, aby przerwane wysłanie można było bezpiecznie wznowić raz, wymagając
3 świeżych obserwacji potwierdzających sprawność w odstępie co najmniej 5 sekund oraz
weryfikując `builder.sdk` i uchwyty puli workerów); nienadzorowane wdrożenia w systemie
Linux można też uruchamiać przez `pnpm exec xec update deploy <policy>`. Jeśli brakuje
odpowiedzi lub workery odbiegają od oczekiwanego stanu, zachowaj oba buildy, zapis
zatrzymania i dziennik odbiorcy. Uzgodnij operację przed podjęciem kolejnego działania.
Nie powtarzaj przeładowania.

Jeśli przesłanie plików dla bramy bezpośredniej zostanie odrzucone przed publikacją,
odbierające CLI kończy pracę błędem `GATEWAY_UPLOAD_REFUSED` i zachowuje dziennik
odbiorcy bez modyfikowania aktywnego selektora ani działających aplikacji. Zarówno
kontroler, jak i odbierające CLI mogą przejrzeć pojedynczą ponowną próbę wyłącznie
dla zasobów statycznych:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Podczas przeglądu i ponownej próby pomiń `--stage-direct-gateway` oraz
`--stage-gateway-lua`; Xec odtwarza pierwotne dane wejściowe stagingu z dziennika
przygotowania. Przegląd weryfikuje pierwotne żądanie, oba zainstalowane drzewa aplikacji
u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1 sprawdza pojedynczy,
nienaruszony odrzucony plik odpowiadający rozmiarowi i SHA-256 archiwum; protokół 2
weryfikuje typowaną pieczęć odrzucenia). Ponowna próba przygotowuje wyłącznie drzewo
statyczne bez ponownej instalacji aplikacji, przełączania selektora ani przeładowywania
bramy.

W przypadku lokalnego stosu działającego na drzewie roboczym z zachowanymi kontenerami
zobacz [`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git oraz aktywnie
zamontowanych plików. Po zimnym starcie wyłączonego lokalnego stosu bez aktywnego
monitora infrastruktury najpierw przejrzyj zachowane kontenery poleceniem
`omnitron stack stop <project> <stack> --keep-infrastructure --dry-run` (ustawia ono
`coldGateway: true` i wymaga jawnego `--review <digest>`, aby zapisać
`retainedGatewaySha256`), a następnie uruchom
`omnitron stack reload-gateway <project> <stack> --from <sha> --to <sha> --retained-stop <uuid>`.
Potwierdzenie zimnej bramy utrzymuje aplikacje zatrzymane (`savedStart: null`,
`launch: "separate-review-required"`) i nie autoryzuje uruchomienia, aktualizacji SDK,
kopii zapasowej ani migracji bazy danych.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne publiczne zasoby.
Wybierz jeden identyfikator węzła lub `--local` i przekaż `--request` z właścicielem
oraz przypiętymi inwentarzami źródłowymi. Potwierdzenie raportuje pliki dodane i użyte
ponownie. Pozwala to utrzymać stare fragmenty (chunki) z hashem dostępne dla
przeglądarek po przełączeniu.

Protokół wdrożeniowy korzysta z ukrytych poleceń odbiorcy uruchamianych jako
przyłączone konto usługi z prywatnymi deskryptorami archiwów `0600`
(`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolą tożsamości deskryptora
przed publikacją: `omnitron fleet verify-published` weryfikuje oba zainstalowane drzewa
aplikacji i dowód właściciela, `omnitron fleet probe-static` sprawdza konto usługi
i prywatny katalog blokad, `omnitron fleet receive-static` przesyła strumieniowo
i waliduje archiwum przez stdin, `omnitron fleet review-static` bada dowód odrzucenia
w trybie tylko do odczytu, `omnitron fleet select-static` sprawdza lub przełącza
bezpośredni selektor, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną
publikację. Uruchamiaj przejrzany przepływ wdrożeniowy zamiast wywoływać te programy
robocze ręcznie. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.51/apps/omnitron/HOST-UPGRADES.md).

Informacje o addytywnych migracjach PostgreSQL wymagających wstępnego przygotowania
kompatybilnego wydania powrotnego z tym samym SDK (`xec recovery-handlers`), weryfikacji
historycznych programów migracji z rejestru (`reviewRegistryCliRelease`) oraz koordynacji
przyłączonego właściciela danych PostgreSQL (`xec migrate-release`) znajdziesz w sekcji
[Przejrzane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

### Weryfikacja kolejnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje wykaz działających aplikacji z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node używany przez demona w trybie fork jest przechwytywany i ponownie wykorzystywany podczas kontrolowanego restartu, bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują powiązanie środowiska uruchomieniowego przechwyconej jednostki. Po przywróceniu muszą zakończyć się powodzeniem kontrole kondycji specyficzne dla aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie korzystają z Node 22.23.4. Wdrożenie nie zastępuje globalnie istniejących środowisk uruchomieniowych. Sprawdź zgodność silnika aplikacji i użyj środowiska uruchomieniowego lub konfiguracji procesu nadzorującego o jawnie określonym zakresie podczas aktualizacji hosta, na którym działa inne oprogramowanie.
