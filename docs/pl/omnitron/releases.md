---
id: "pl/omnitron/releases"
slug: "/pl/docs/omnitron/releases"
title: "Wydania i weryfikacja"
description: "Buduj na podstawie przypiętych commitów projektu i środowiska uruchomieniowego, weryfikuj artefakty, poświadczaj je na stosie i zachowuj ścieżkę odzyskiwania."
locale: "pl"
canonicalId: "omnitron/releases"
canonicalSha256: "a9e2452d7b24d583"
---

# Wydania i weryfikacja {#releases-and-verification}

`omnitron release` oddziela budowanie artefaktu od jego wdrażania. Wydanie
zapisuje **commit projektu** oraz **commit Omnitron** użyte do zbudowania jego
aplikacji. Budowanie odbywa się w czystych klonach repozytoriów i zapisuje
wyniki swoich bramek, artefakty i manifest.

## Lokalny rozwój SDK i wdrożenia z rejestru {#local-sdk-development-and-registry-deployments}

[Skonfiguruj rejestr](../getting-started/package-registry.md#project) dla swojej przestrzeni roboczej. Przydziel runnerowi budowania osobny dostęp do odczytu. Przed utworzeniem wydania sprawdź, czy przypięte wersje są dostępne.

Zatwierdź w repozytorium dokładne wersje platformy w katalogu pnpm oraz
wynikowy plik blokady rejestru. Gdy masz lokalną kopię frameworka, polecenie
`omnitron sdk init` przygotuje niewielki hook pnpm dla repozytorium konsumenta.
Zatwierdź ten hook i zaktualizowany plik blokady. Zatrzymaj aplikacje działające
z drzewa roboczego przed przełączeniem zainstalowanych zależności. Z poziomu
przestrzeni roboczej konsumenta uruchom:

```sh
omnitron sdk dev /work/framework --stack dev
```

Polecenie buduje wybrane pakiety i weryfikuje ich fizyczne rozwiązywanie we
wszystkich importerach w przestrzeni roboczej. Prywatny profil w katalogu
`.omnitron/dev-sdk` dostarcza lokalne nadpisania oraz blokadę pnpm dla zwykłych
instalacji, poleceń testowych i środowisk IDE. Podczas edycji platformy zostaw
to polecenie uruchomione. Obserwuje ono zmiany w źródłach, czeka na pomyślne
zbudowanie pakietów, a następnie odświeża powiązane uruchomione aplikacje z
włączoną polityką obserwowania we wskazanym stosie lokalnym. Frontend Vite może
serwować zbudowane moduły wybranych pakietów przez zwykły mechanizm HMR. Pomiń
`--stack`, jeśli chcesz samodzielnie zarządzać przeładowaniem aplikacji. Użyj
`--no-watch`, aby zainstalować profil osobno. Pracę wznowisz poleceniem
`omnitron sdk dev --stack dev`. Zapisany wybór pozostaje zachowany, jednak
obserwator działa na pierwszym planie i zatrzymuje się po zakończeniu tego
polecenia.

Zmiana wyboru najpierw zachowuje bieżącą instalację zależności oraz wyniki
budowania w `OMNITRON_DEV_CACHE`. Ta kopia odzyskiwania jest niezależna od kopii
zapasowych baz danych aplikacji: pozwala poleceniu `sdk recover` przywrócić
dokładne poprzednie bajty SDK bez ponownego budowania ani kolejnego
rozwiązywania zależności. Umieść pamięć podręczną na woluminie deweloperskim z
wystarczającą ilością miejsca na zgłoszoną liczbę zachowywanych bajtów. Jawne
jednorazowe przebudowanie lub uruchomienie po przeglądzie planu również
zachowuje kopię odzyskiwania, gdy dany wybór jest już aktywny. Trafienie w
pamięci podręcznej Turbo nadal może zastąpić pliki w katalogu wyjściowym.

Od wersji Omnitron 0.4.13 każdy wiersz postępu SDK wskazuje następną fazę i
podaje czas trwania zakończonej fazy wraz z łącznym czasem działania.
Inwentaryzacja mierzy wybrane pliki. Zachowywanie kopiuje je i sprawdza kopie.
Weryfikacja ponownie sprawdza oryginalne pliki i zapisuje dowód odzyskiwania.
Zgłaszana liczba MiB obejmuje zależności oraz wygenerowane pliki wyjściowe.

Odczyty plików, sprawdzanie danych wejściowych i niezależne kopie wykonują się z
ograniczoną współbieżnością. Dowód zapisuje zawartość, uprawnienia i dowiązania
symboliczne w deterministycznej kolejności. W razie niepowodzenia kopiowania
wszystkie aktywne procesy zapisujące kończą pracę przed usunięciem prywatnego
katalogu przygotowawczego. Odzyskiwanie odrzuca zewnętrzne modyfikacje oraz
przerwany zapis, którego właściciela nie można ustalić. Przed odzyskiwaniem
zatrzymaj procesy korzystające ze źródeł; przekroczenie limitu czasu nie jest
dowodem, że poprzedni proces zapisujący zakończył działanie.

W przypadku celowo zatrzymanego stosu działającego z drzewa roboczego najpierw
potwierdź, że ostatnie zatrzymanie zachowało infrastrukturę. Uzyskaj świeży
przegląd uruchomienia dla tego zatrzymanego stanu, a następnie przekaż jego
skrót do obserwatora SDK:

```sh
omnitron --json stack start example dev --working-tree --infrastructure preserve --dry-run
omnitron sdk dev /work/framework --stack dev --start-stopped --review <digest>
```

Obserwator buduje SDK i zleca jedno uruchomienie odpowiadające temu
zatrzymaniu. Pierwsze potwierdzone generacje aplikacji ustanawiają potwierdzenia
SDK. Jeśli odpowiedź zaginie, sprawdź zgłoszony stan przed ponowieniem próby.
Aplikacje samodzielnie zarządzające własnym HMR (`watch: false`) są raportowane
osobno. Dodaj `--no-watch`, aby wykonać pojedyncze uruchomienie po przeglądzie.

`omnitron --json sdk status` raportuje aktywne źródło oraz liczbę
zweryfikowanych importów. Dodaj `--stack dev`, aby porównać istniejące
potwierdzenia z bieżącymi generacjami właściciela.
Po zatrzymaniu aplikacji korzystających z deweloperskiego SDK wybierz polecenie odpowiadające dystrybucji w pliku blokady projektu.

| Dystrybucja projektu | Powrót z trybu deweloperskiego | Weryfikacja |
| --- | --- | --- |
| Pakiety npm | `omnitron sdk registry` | Zainstalowane wersje i sumy SHA-512 zgadzają się z zamrożonym plikiem blokady rejestru. |
| Zatwierdzone archiwa SDK | `omnitron sdk vendored` | Obiekty blob Git archiwów, skróty w pliku blokady, zainstalowane pliki pakietów oraz przechodnie zależności frameworka są zgodne. |

Ustaw `omnitron.release.frameworkInput` w głównym manifeście pakietu na `"registry"` lub `"vendored"`, aby wymagać takiego źródła wejściowego dla budowań wydań. W przypadku wydania z archiwami SDK w repozytorium (vendored) podaj pełną rewizję frameworka przez `--omni-commit` oraz repozytorium źródłowe do odtworzenia. Builder sprawdza archiwa przed instalacją projektu. Jeśli przełączenie dystrybucji zostało przerwane, użyj `omnitron sdk recover`.

## Ponowne budowanie artefaktu {#rebuilding-an-artifact}

Budowanie ukierunkowane rozwiązuje te same nazwy stosów co demon. Odczytuje
`omnitron.stacks.json` z zarejestrowanego katalogu w czystym klonie, a następnie
stosuje deklaracje z pliku ekosystemu, które mają pierwszeństwo w przypadku
kolizji nazw. Wybór artefaktów, programy migracji baz danych oraz statyczne
pliki bramy korzystają z tej rozwiązanej mapy. Nieprawidłowy plik stosów
zatrzymuje budowanie.

Zarejestruj katalog zawierający konfigurację ekosystemu. Builder klonuje całe
repozytorium w wybranym commicie i odczytuje tę konfigurację z zarejestrowanej
ścieżki. Rozpoczynając od niej, wyszukuje najbliższy zatwierdzony plik
`pnpm-lock.yaml` w górę drzewa, aż do katalogu głównego repozytorium. Katalog
tego pliku blokady odpowiada za instalację zależności, budowanie przestrzeni
roboczej i bramki. Zagnieżdżona konfiguracja może współdzielić plik blokady
monorepo. Manifest zapisuje jej ścieżkę względną w `project.directory`.

Zadeklaruj `@omnitron-dev/titan` jako zależność uruchomieniową każdej aplikacji
startowej. Podczas pakowania builder rozwiązuje jego publiczny punkt wejścia
wewnątrz zainstalowanego grafu aplikacji. Zależność Titan dostarczona wyłącznie
przez nadrzędną przestrzeń roboczą powoduje niepowodzenie tego sprawdzenia
jeszcze przed zapisaniem archiwum.

Buduj na podstawie czystych commitów projektu i frameworka z zatwierdzonymi
plikami blokady oraz przypiętym menedżerem pakietów. Znacznik czasu budowania w
czystym pakiecie frameworka odpowiada czasowi commita; rekord wydania zapisuje
faktyczny czas wykonania budowania. Eksport źródeł bez metadanych Git może
przekazać `SOURCE_DATE_EPOCH` jako pełną liczbę sekund epoki Uniksa dla
znacznika czasu budowania. CI porównuje sumy SHA-256 dwóch niezależnie
skompilowanych i spakowanych archiwów oraz weryfikuje, że zmiana zawartości
pliku lub uprawnienia wykonywalności zmienia skrót.

Identyczne skróty archiwów potwierdzają zgodność dostarczonych bajtów. Same w
sobie nie identyfikują jednak uruchomionego procesu ani nie dowodzą, że
natywne zależności zbudowane dla systemu macOS zadziałają w systemie Linux. Do
weryfikacji stosu używaj potwierdzenia uruchomienia oraz środowiska
uruchomieniowego docelowego hosta.

### Wybór magazynu budowania {#choose-build-storage}

Natywny builder, katalog wydań, inspekcja artefaktów oraz czyszczenie korzystają
z tej samej zmiennej `OMNITRON_RELEASES_DIR`. Bez niej wydania są przechowywane
w `$OMNITRON_HOME/releases` (domyślnie: `~/.omnitron/releases`). Ustaw tę
zmienną w środowisku zarówno kontrolera, jak i CLI, aby umieścić klony źródeł,
zainstalowane zależności budowania, logi i artefakty na dedykowanym dysku.

Najpierw utwórz katalogi na zamontowanym dysku budowania. Na przykład:

```bash
df -h /mnt/builds
mkdir -p /mnt/builds/omnitron-releases /mnt/builds/tmp
export OMNITRON_RELEASES_DIR=/mnt/builds/omnitron-releases
export TMPDIR=/mnt/builds/tmp
```

Ścieżka katalogu wydań musi być bezwzględna, a sam katalog musi już istnieć.
Niedostępność dysku kończy operację błędem; Omnitron nie tworzy zastępczej
ścieżki montowania ani nie przełącza się na dysk systemowy. Tymczasowe wyniki
budowania trafiają do unikalnego prywatnego katalogu w katalogu tymczasowym
systemu operacyjnego (`TMPDIR` w macOS/Linux, `TEMP`/`TMP` w Windows). Każdy
proces potomny otrzymuje ten prywatny katalog; zwykłe zakończenie, błąd i
anulowanie usuwają go. Nagłe zakończenie procesu budowania może pozostawić dane
robocze. Zachowuj krótką ścieżkę katalogu tymczasowego, gdy testy tworzą gniazda
Uniksa. Flaga `--keep-source` zachowuje klony źródeł, lecz nie pliki tymczasowe.

Wybór magazynu należy do hosta. Nadpisania środowiskowe przekazywane dla
pojedynczego budowania nie mogą zmieniać tych ścieżek. Zmiana katalogu nie
migruje istniejącego katalogu wydań: zachowaj jego artefakty i rejestracje oraz
skoordynuj ewentualne przeniesienie z aktywnymi budowaniami i wdrożeniami.
Działający kontroler musi otrzymać to samo ustawienie w ramach zwykłej
aktywacji po przeglądzie.

### Kwalifikacja osobnej kopii roboczej {#qualify-a-separate-working-copy}

Zainstaluj zależności w każdej kopii roboczej przy użyciu docelowej wersji
Node oraz wersji pnpm przypiętej przez projekt. Zachowaj ustawienie
`verifyDepsBeforeRun: error`. Dowiązanie symboliczne do całego katalogu
`node_modules` innej kopii roboczej współdzieli również stan jej przestrzeni
roboczej i dowiązania; same zgodne pliki blokady nie czynią go instalacją tej
kopii. Zamiast tego współdziel [magazyn adresowany zawartością](https://pnpm.io/symlinked-node-modules-structure)
menedżera pakietów. W świeżej kopii roboczej uruchom zadeklarowane sprawdzenia
projektu w zwykły sposób:

```bash
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run test
pnpm run build
```

Użyj flagi `--offline` podczas instalacji, gdy magazyn zawiera już wszystkie
wymagane pakiety. Brakujący pakiet oznacza niespełniony warunek wstępny. Nie
modyfikuj pliku blokady, weryfikacji integralności archiwów ani dozwolonych
skryptów budowania. Bezpośrednie uruchomienie docelowego pliku binarnego testów
może pomóc w diagnozie błędu, ale nie dowodzi, że zwykły punkt wejścia
menedżera pakietów zakończył się powodzeniem. Natywne zależności muszą pasować
do wybranej wersji Node, systemu operacyjnego i architektury.

Sprawdzenia kopii roboczej obejmują pliki obecne podczas tego uruchomienia. Na
potrzeby wydania zatwierdź docelowy kod źródłowy i użyj istniejącego buildera.
Tworzy on świeże klony, instaluje zależności z zamrożonego pliku blokady i
zapisuje zadeklarowane bramki oraz artefakty. W przypadku archiwów frameworka
przechowywanych w repozytorium podaj ich pełną rewizję źródłową oraz lokalne
repozytorium, które ją zawiera; builder odtwarza i weryfikuje ich bajty.
Odtworzenie uruchamia zadeklarowane przez framework polecenie `pnpm run build`,
łącznie z wszelkimi pomocniczymi krokami generowania i deklaracji, przy
wyłączonym odczycie z pamięci podręcznej Turbo. Nie zastępuje go częściową listą
zadań. Wynik musi odpowiadać sumie SHA-512 każdego zatwierdzonego archiwum
przed uruchomieniem instalacji aplikacji lub bramek. Lokalne repozytorium Git
jest obsługiwanym źródłem i nie wymaga wypchnięcia zmian.

Obecne budowania pakietów SDK rozwiązują kompilator z pliku blokady przestrzeni
roboczej. W przypadku historycznych wersji SDK zapewnij narzędzia budowania
wymagane przez daną rewizję w zmiennej `PATH` odizolowanego buildera. Jeśli jej
skrypty budowania wywołują `npx`, dołącz CLI npm dostarczane z przypiętą
dystrybucją Node.js. Przed kwalifikacją pełnego wydania uruchom zadeklarowane
budowanie pakietu w tym samym obrazie, z tą samą zmienną `PATH` i polityką
sieciową. Potwierdzenie pełnego budowania identyfikuje wynikowe artefakty.

Odizolowany katalog kontrolera utrzymuje rejestracje kwalifikacyjne i wyniki z
dala od rejestru działającego kontrolera. Utwórz świeży katalog dla tej próby,
pozostaw jego demona zatrzymanego i użyj tego samego katalogu w obu poleceniach:

```bash
OMNITRON_HOME=/work/qualification-instance omnitron project add example /work/example
OMNITRON_HOME=/work/qualification-instance omnitron release build example \
  --project-commit <full-project-sha> \
  --omni-commit <full-framework-sha> \
  --framework-repository /work/framework
```

Zarejestruj katalog zawierający `omnitron.config.ts`; może on być zagnieżdżony
w monorepo. Deklaruj bramki przez `omnitron.release.gates` w pliku
`package.json` przestrzeni roboczej albo w istniejącym pliku `scripts/gates.mjs`,
nigdy w obu naraz. Gdy nie ma żadnej z tych deklaracji, manifest zapisuje
`not-run`; sam artefakt nie jest dowodem, że testy przeszły. Zmienna
`OMNITRON_HOME` izoluje stan kontrolera, ale nie testowe bazy danych, porty
aplikacji ani usługi zewnętrzne. Skonfiguruj je osobno na potrzeby sprawdzeń
projektu.

### Zachowanie semantyki rozwiązywania zależności menedżera pakietów {#keep-package-manager-resolution-semantics}

Sprawdzone wydanie zachowuje produkcyjny graf zależności zainstalowany z jego
zamrożonego pliku blokady. Ponowne użycie kompilacji wylicza skrót efektywnych
reguł nadpisań pnpm, ich kolejności oraz zawartości lokalnych archiwów nadpisań.
Pliki kwalifikowane wersją, aliasy, selektory specyficzne dla rodzica i usunięcia
zależności uczestniczą więc w tej samej tożsamości kompilacji bez konwersji na
reguły innego menedżera pakietów. Zmiana bajtów archiwum pod tą samą ścieżką
unieważnia ponowne użycie; identyczna kopia robocza pod inną ścieżką tymczasową
tego nie robi. Lokalne archiwa nadpisań muszą pozostać wewnątrz wybranego obszaru
roboczego i zachować swoje zweryfikowane bajty.

Pakiet źródłowy instalowalny za pomocą npm to inny rodzaj artefaktu wyjściowego.
Obsługiwane w nim formy nadpisań są węższe. W szczególności zapis `parent>child`
w pnpm wskazuje wyłącznie bezpośrednią zależność potomną, podczas gdy zagnieżdżone
nadpisanie w npm obejmuje również głębszych potomków. Omnitron odrzuca
nieobsługiwaną konwersję, zamiast rozszerzać jej zakres działania. Lokalne archiwa
kwalifikowane wersją również wymagają ścieżki sprawdzonego wydania:

```bash
omnitron release build <project>
```

Pakuje to zweryfikowany, zainstalowany graf dla wybranego celu. Nie łagodzi to
kontroli dopuszczenia źródeł, pliku blokady, archiwum ani środowiska uruchomieniowego.
Zobacz natywną
[semantykę nadpisań pnpm](https://pnpm.io/settings/dependency-resolution#overrides)
oraz [semantykę nadpisań pakietu npm](https://docs.npmjs.com/cli/v11/configuring-npm/package-json#overrides).

### Oddzielenie tożsamości repozytorium od poświadczeń {#keep-repository-identity-separate-from-credentials}

Adresy repozytoriów stają się publicznym zapisem pochodzenia kompilacji w CLI,
Console oraz eksportowanych manifestach. Do uwierzytelniania używaj pomocnika
poświadczeń Git (credential helper) lub agenta SSH. Kompilacje wydań odrzucają
zdalne adresy URL zawierające dane użytkownika HTTP, hasła, parametry zapytania
lub fragmenty jeszcze przed sklonowaniem bądź zapisaniem tych adresów. Zwykłe
nazwy użytkowników SSH i lokalne ścieżki repozytoriów pozostają obsługiwane.

Istniejący niebezpieczny lub zniekształcony manifest jest zgłaszany jako
**nieprawidłowy manifest** wraz z bezpiecznym powodem odrzucenia; nie jest
prezentowany jako niedokończona kompilacja. Katalog wstrzymuje jego surowe
metadane, w tym osadzone manifesty producenta. Kontrola dopuszczenia weryfikuje
te same tożsamości bez zmiany ich przypiętych bajtów. Przywróć zweryfikowany
oryginalny manifest albo utwórz nowe wydanie ze zdalnym adresem bez poświadczeń;
edycja wybranego manifestu unieważnia jego skrót.

### Niezależne operacje projektowe {#independent-project-operations}

Zespół projektowy może zlecić kompilację na kontrolerze z poziomu CLI albo widoku
**Wydania → Kompiluj** w Console. Oba sposoby przekazują zadanie do tej samej
usługi Netron. Zwrócony identyfikator zadania pozwala śledzić pracę między różnymi
klientami. Zamknięcie klienta pozostawia zadanie pod nadzorem kontrolera.

```bash
omnitron --json release build example --for test --detach
omnitron --json release builds example
omnitron release job <job-id> --follow
omnitron release stop-build <job-id>
```

Uruchom `omnitron --json release preflight`, aby sprawdzić zainstalowane narzędzia,
sloty kompilacji oraz obsługę publikacji. Okno dialogowe kompilacji w Console
odczytuje te same możliwości i uwzględnia starsze kontrolery dysponujące jednym
wyłącznym środowiskiem kompilującym. Różne projekty mogą być kompilowane
jednocześnie. Zduplikowane zgłoszenie zostaje odrzucone ze wskazaniem istniejącego
identyfikatora zadania. Użyj tego identyfikatora, aby śledzić zadanie lub je
anulować. Kontroler uruchamia domyślnie do dwóch kompilacji albo jedną na maszynie
kompilującej z jednym CPU. Ustaw `releaseBuildConcurrency` w konfiguracji instancji,
aby dopasować limit do zasobów CPU, pamięci, dysku i usług testowych. Kolejne
projekty oczekują w kolejności zgłoszeń. Anulowanie zadania z kolejki usuwa je
przed instalacją lub wykonaniem. Każde uruchomione zadanie ma własny katalog
źródeł, logi, grupy procesów oraz sygnał anulowania.

Zadania w kolejce oraz uruchomione są widoczne w widoku **Wydania** danego
projektu. Globalny obszar roboczy wyświetla aktywne zadania ze wszystkich
projektów. Operatorzy mogą anulować pojedyncze zadanie. Obserwatorzy mogą śledzić
jego postęp. Nadpisania zmiennych środowiskowych wymagają uprawnień administratora.
Historia zadań zachowuje nazwy zmiennych środowiskowych i pomija ich wartości.
Po restarcie kontrolera końcowy manifest pozwala odzyskać wynik. Nieukończone
zadanie jest oznaczane jako przerwane i pozostaje dostępne do inspekcji. Aby
spróbować ponownie, utwórz nowe zgłoszenie.

#### Wdrażanie zakwalifikowanego wydania {#deploy-a-qualified-release}

Kompilację wykonuj na maszynie zgodnej z docelowym środowiskiem uruchomieniowym,
w tym z plikiem wykonywalnym Node, ABI oraz libc. Punkt wejścia `release build`
działający na pierwszym planie obsługuje izolowane maszyny kompilujące CI bez
działającego kontrolera. Skonfigurowany, współdzielony magazyn wydań zgodny z S3
przenosi zakwalifikowane wydania między maszyną kompilującą a kontrolerem. Indeks
jest publikowany dopiero po przesłaniu wszystkich bajtów. Aktualne komponenty
zapisujące adresują każdy ładunek według SHA-256 i zatwierdzają indeks w formacie
2 przy użyciu warunkowej operacji PUT w S3. Równolegle publikujące procesy
z różnymi kompilacjami o tym samym identyfikatorze nie mogą nadpisać zwycięskiego
ładunku. Równoległe pomiary tej samej kompilacji są łączone z bieżącym indeksem.
Komponenty odczytujące weryfikują każdy ładunek i manifest przed zainstalowaniem
wydania.

Zaktualizuj kontrolery publikujące do współdzielonego magazynu lub pobierające
z niego dane przed włączeniem zapisu w formacie 2. Aktualne komponenty odczytujące
akceptują również format 1. Niezmieniony starszy indeks pozostaje w formacie 1.
Aktualizacja jego zawartości lub wykonanie naprawy publikuje zweryfikowaną
migawkę w formacie 2. Już zainstalowane aplikacje korzystają ze swojego lokalnego
wyboru. Punkt końcowy S3 musi obsługiwać warunkowe operacje PUT oraz silne tagi ETag.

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
cel publikacji. Oba klienty zlecają to samo zadanie. Publikacja rozpoczyna się
po przejściu wszystkich bramek i zbudowaniu żądanych artefaktów. Końcowe
potwierdzenie zawiera skrót SHA-256 indeksu. Jeśli kontroler utraci odpowiedź,
sprawdź zadanie i użyj `release push <id>`, aby uzgodnić ukończoną kompilację.
Izolowana maszyna kompilująca może nadal uruchomić kompilację na pierwszym planie
i opublikować swój sprawdzony katalog poleceniem `release push` ze skonfigurowanej
maszyny.

Widok **Wydania → Wdróż** oraz okno dialogowe wydania stosu przyjmują wybór
z katalogu albo dokładny identyfikator wydania. Wstępne sprawdzenie jest tylko
do odczytu. **Pobierz i zweryfikuj** przenosi brakujące wydanie do katalogu
kontrolera i powtarza kontrolę dopuszczenia dla celu. Przygotowanie umieszcza
również zainstalowane archiwa w obszarze przejściowym dla lokalnego stosu.
Operatorzy różnych stosów żądający tego samego brakującego wydania współdzielą
pobieranie. Niekompletny katalog lokalny pozostaje nienaruszony do celów analizy.
Jawne polecenie `stack start --release` może samodzielnie pobrać wydanie ze
skonfigurowanego magazynu. Automatyczne wznawianie korzysta z zainstalowanego wyboru.

Podczas uruchamiania interaktywne CLI i Console wyświetlają zmieniające się
obserwacje węzłów i aplikacji dla wybranego projektu, stosu i wydania. Okno
dialogowe pozwala otworzyć stos w trakcie trwania wykonywania. Zakończony
transfer albo niedostępny strumień postępu nie przesądzają o wyniku uruchomienia.
Po wdrożeniu sprawdź potwierdzenia uruchomienia oraz gotowość aplikacji. Wycofanie
(rollback) wykorzystuje poprzednie zweryfikowane wydanie za pośrednictwem tych
samych operacji dopuszczenia i uruchomienia. Sprawdź zgodność bazy danych
i zachowaj specyficzny dla stosu punkt odzyskiwania, gdy migracja modyfikuje
utrwalone dane.

Sloty kompilacji i dzierżawy wdrożeniowe chronią różne zasoby. Na rozłącznych
węzłach projekty są wdrażane niezależnie. Niezmienne wdrożenia oczekują do pięciu
minut na zidentyfikowany proces zapisujący na współdzielonym węźle. Ustaw
`settings.deploymentLeaseWaitSeconds` na wartość od 0 do 1800 w deklaracji stosu.
Zero natychmiast zgłasza konflikt. `stack progress` oraz widok wdrożenia w Console
pokazują zajęty węzeł i stos, który go utrzymuje. Pozostałe uzyskane węzły są
zwalniane na czas oczekiwania. Nowa kontrola dopuszczenia poprzedza pierwszą
mutację po konflikcie. Nierozwiązane zdalne polecenie wymaga inspekcji. Wszystkie
węzły docelowe muszą być osiągalne, aby uzyskać ich dzierżawy dla niezmiennego
wdrożenia.

Projekt płaszczyzny sterowania opisuje granice własności oraz scenariusze awarii
dla współdzielonych hostów. [Audyt i projekt wdrożeń wieloprojektowych](./resilient-control-plane.md#multi-project-deployment-audit-and-design)

### Inspekcja pochodzenia migracji {#inspect-migration-provenance}

Artefakt aplikacji zapisuje swój macierzysty pakiet Git w polu
`artifacts[].packageSource`. Mapa `migrations` identyfikuje śledzone pliki
migracji; `migrationPrograms` identyfikuje jawnie zadeklarowane moduły wejściowe,
w tym rejestry, których nazwy plików nie zawierają słowa `migrations`.

Każdy zadeklarowany wpis zapisuje ścieżkę źródłową, obiekt blob Git oraz skrót
SHA-256, a także ścieżkę skompilowaną i skrót SHA-256 z faktycznie spakowanego
domknięcia. Mechanizm kompilacji stosuje tę samą własność bazy danych i nadpisania
stosu co podczas wdrożenia. Z opcją `--for <stack>` zapisuje deklaracje tego
konkretnego stosu. Bez wybranego stosu łączy skonfigurowane stosy i odrzuca
konfliktujące powiązania. Weryfikuje fizyczne pliki i zatwierdzone bajty źródeł
bez ewaluacji kodu aplikacji ani migracji.

Pochodzenie programu nie dowodzi, które migracje zostały uruchomione w bazie
danych, ani nie inwentaryzuje każdego importowanego pliku źródłowego. Rejestr
może się zmieniać przy dodawaniu migracji; jego odcisk cyfrowy jest niezależny od
niezmiennej mapy plików migracji. Współdzielony mechanizm wykonawczy Kysera
pozostaje odpowiedzialny za porównywanie treści zastosowanych migracji z historią
bazy danych. Zaimportowane aplikacje zachowują zapisy producenta. Brakujące zapisy
w starszym artefakcie oznaczają stan **nieznany**, a pusta mapa plików migracji
nie dowodzi braku programów migracji.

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

Pobierz `trustedManifestSha256` ze sprawdzonego wyboru wydania, niezależnie od
badanego magazynu. Wynik obejmuje artefakt konsumenta, jego oryginalnego
producenta i cel, zweryfikowane domknięcie oraz rozmiar i skrót SHA-256 każdego
żądanego pliku. Domyślny magazyn można nadpisać za pomocą `releasesRoot`.

Inspekcja ponownie wykorzystuje ładowanie wydania, ograniczone rozpakowywanie
oraz pełną weryfikację domknięcia. Akceptuje cel inny niż maszyna wykonująca
inspekcję i nigdy nie importuje kodu aplikacji, nie uruchamia właściciela ani nie
rejestruje instalacji. Żądane pliki muszą być fizycznymi, zwykłymi elementami
archiwum. Skrót jest wyliczany strumieniowo; opcja `includeContents` pozwala
dołączyć zawartość o rozmiarze maksymalnie 4 MiB na plik i 16 MiB na żądanie.
Można zażądać maksymalnie 64 plików, oprócz punktu wejścia uruchamiania. Prywatne
kopie robocze są usuwane zarówno w przypadku powodzenia, jak i błędu. Nadal
obowiązują limity zasobów istniejącego weryfikatora pełnego drzewa.

Dowodzi to integralności względem zaufanego manifestu, a nie uprawnień do
wdrożenia, przejścia bramek wydania, zachowania aplikacji ani bezpieczeństwa
migracji. Starsze archiwum bez zapisanego skompilowanego punktu uruchamiania,
domknięcia lub celu zostaje odrzucone. Współdzielony moduł ładujący weryfikuje
wszystkie archiwa w wybranym wydaniu, dlatego brakujący lub uszkodzony sąsiedni
artefakt również powoduje odrzucenie inspekcji.

### Dopasuj cel wykonawczy {#match-the-execution-target}

Zweryfikowane archiwum aplikacji zawiera jej skompilowany kod, zależności produkcyjne,
zainstalowane pakiety opcjonalne oraz rozwiązane zależności równorzędne (peer). Buduj je z użyciem docelowego systemu
operacyjnego, architektury, pliku binarnego Node oraz biblioteki libc. Polecenie `omnitron release show <release>` oraz sekcja
**Wydania → Zbudowano przy użyciu** wyświetlają ten cel. Starsze manifesty wyświetlają *Cel nie został
zapisany*. Wyjście JSON zawiera również skrót pliku wykonywalnego Node.

Aplikacja posiada własne kompletne SDK oraz adapter rozruchowy. Instalacja lokalna
i zdalna zachowują ten sam zarchiwizowany graf zależności: bajty pakietów, zależności równorzędne,
zależności opcjonalne oraz tożsamości modułów pozostają takie, jakie dopuściło budowanie.
Niezależnie aktualizowany właściciel zapewnia nadzór nad procesami oraz dokładny plik wykonywalny Node;
nie zastępuje on pakietów Titan ani Omnitron aplikacji.
Commit SDK aplikacji i commit właściciela to odrębne tożsamości, które mogą się różnić.

Obie ścieżki stosują to samo ograniczone rozpakowywanie archiwum oraz weryfikację domknięcia zależności.
Przed uruchomieniem sprawdzają skrót i rozmiar archiwum, skompilowany punkt startowy,
prywatny graf pakietów, kompletną zawartość, cel wykonawczy oraz dozwolone opcje Node. Zweryfikowane
dostarczanie działa w trybie offline, bez instalowania zależności ani ponownego wiązania grafu.
Niezgodność powoduje odrzucenie operacji wraz z podaniem przyczyny; przebuduj wydanie dla wymaganego celu
lub napraw zadeklarowane dane wejściowe, zamiast modyfikować zainstalowane archiwum.

Zdalne dopuszczenie i zweryfikowane dostarczanie korzystają z tej samej uwierzytelnionej, natywnej sondy
właściciela. Weryfikuje ona zarejestrowanego nadzorcę, działający proces, zapieczętowane środowisko uruchomieniowe oraz
prywatny protokół rezydentnego wykonywania Netron w wersji 1. Sonda bada cel wykonawczy przy użyciu
rzeczywistego pliku wykonywalnego Node właściciela, niezależnie od kontrolera i powłoki
logowania SSH. Dopuszczenie porównuje platformę, architekturę, wersję Node, natywne ABI,
skrót SHA-256 pliku wykonywalnego oraz bibliotekę libc ze środowiskiem producenta każdego artefaktu. Zgodny commit
frameworka nie może zastąpić tego dowodu; różne commity frameworka są dopuszczalne.

Backend odbiorczy dostarcza ekstraktor ze swojego poświadczonego środowiska uruchomieniowego;
właściciel dostarcza powiązanie wykonawcze. Identyfikator właściciela, PID oraz epoka kontrolera są
sprawdzane przed dostarczeniem, rejestracją i uruchomieniem.
Nieznany protokół, sprzężony demon lub zmienione uprawnienie powodują odrzucenie operacji.
Kontrole te zachowują istniejące wymagania dotyczące ról i izolacji odbiorców (recipient fencing);
nie stanowią transakcji rozproszonej między węzłami. Starszy właściciel może uruchamiać własne,
zgodne SDK swojej aplikacji bez deklarowania nowszych możliwości potwierdzeń uruchomienia (launch receipts).

Opcjonalne ustawienie `NODE_OPTIONS=--max-old-space-size=<MiB>` musi być zgodne z
wartością zapisaną w archiwum. Dodatkowe ścieżki modułów, loadery i mechanizmy preload nie mogą
zostać poświadczone. Po uruchomieniu właściciel weryfikuje punkt wejściowy aplikacji, środowisko uruchomieniowe oraz
zainstalowane drzewo plików. Potwierdzenie uruchomienia pozwala CLI i konsoli Console odróżnić historię
dostarczania od wydania, które proces faktycznie wykonuje.

### Interpretuj zdalne uruchomienie po utracie odpowiedzi {#remote-start-evidence}

Przerwane połączenie pozostawia dwa odrębne pytania. Czy węzeł odbiorczy uruchomił aplikację? Czy kontroler może potwierdzić, które wydanie działa? Przed ponowieniem uruchomienia sprawdź potwierdzenie uruchomienia po stronie odbiorcy, liczbę działających aplikacji (online) oraz stan aplikacji.

**Dostępne od wersji 0.4.16.** Po utracie odpowiedzi SSH kontroler może odczytać ograniczoną zakresem diagnostykę z węzła odbiorczego. Rozróżnia ona wynik oczekujący, przekroczenie limitu czasu, utratę połączenia z demonem oraz zmienioną konfigurację. Częściowe uruchomienie może zawierać liczbę aplikacji w trybie online. Surowe wyjście CLI pozostaje na węźle odbiorczym. [Implementacja](https://github.com/omnitron-dev/omni/commit/bc75156d7ab224a21a0b126370b38d207a3a7e07)

W tej samej rewizji źródłowej proces przygotowania środowiska może odczekać do dwóch minut, gdy jedynymi nieukończonymi kontrolami są pierwsze sondy stanu Docker. Przed instalacją aplikacji weryfikuje on te same tożsamości kontenerów oraz pełny wynik przygotowania środowiska. [Zmiana w przygotowaniu środowiska](https://github.com/omnitron-dev/omni/commit/f7966e3b)

### Przypnij stos lokalny {#pin-a-local-stack}

Stos lokalny może utrzymywać kod aplikacji oddzielnie od roboczej kopii deweloperskiej.
Wybrane dla niego wydanie wskazuje archiwum oraz manifest używane podczas kolejnych uruchomień.
Konfiguracja zarejestrowanego projektu nadal dostarcza jego katalogi robocze,
środowisko, lokalizacje danych oraz infrastrukturę. Stos, który nigdy nie miał wybranego
wydania, nadal uruchamia się ze swojego drzewa roboczego.

Dopuszczenie porównuje źródłowe dane wejściowe konfiguracji z commitem wydania.
Importy względne mogą sięgać sąsiednich konfiguracji lub plików współdzielonych w dowolnym miejscu
tego samego repozytorium; te pliki oraz dostarczane katalogi konfiguracji uczestniczą
w sprawdzaniu. W kontroli uczestniczą zarówno użyte dowiązanie symboliczne, jak i jego docelowa ścieżka po rozwiązaniu:
zmiana samego dowiązania nie może po cichu wybrać innej konfiguracji o identycznej
bieżącej zawartości bajtowej. Każde użyte dowiązanie musi być śledzone, włącznie z dowiązaniami w ścieżkach katalogów;
jego rozwiązany cel musi pozostawać wewnątrz tego samego repozytorium i nie może być ignorowanym
plikiem źródłowym. Te same reguły obejmują dowiązania używane przez dostarczane pliki konfiguracji.
Nieśledzone dowiązania lub dowiązania wykraczające poza katalog repozytorium, ignorowane cele, kod importowany z zewnątrz repozytorium
oraz źródła wewnątrz submodułu Git bez własnego zweryfikowanego powiązania powodują odrzucenie dopuszczenia.

Błąd inwentaryzacji danych wejściowych zatrzymuje przygotowanie; nie ogranicza po cichu zbioru
sprawdzanych plików. Zwykłe ignorowane pliki uruchomieniowe, takie jak lokalne dla maszyny sekrety odczytywane
jawnie przez konfigurację, pozostają danymi uruchomieniowymi, których bajty nie są weryfikowane
względem commitu wydania. Ten wyjątek nie czyni dopuszczalnym ignorowanego importowanego kodu ani
ignorowanego celu użytego dowiązania symbolicznego. Potwierdzenie źródłowe nie poświadcza każdego
zewnętrznego pliku ani usługi, które zaufany kod konfiguracji może odczytać.

1. Zbuduj wydanie projektu dla lokalnego celu wykonawczego. Każda aplikacja
   wymaga spakowanego punktu wejściowego oraz kompletnego grafu zależności produkcyjnych. Aplikacje
   rozruchowe muszą rozwiązywać własny, zgodny adapter Titan i Omnitron. Domyślnie
   spakowanym plikiem rozruchowym jest `dist/bootstrap.js`. Ustaw pole `releaseEntry` aplikacji,
   aby wybrać inny skompilowany plik JavaScript wewnątrz jej pakietu.
2. Uruchom `omnitron --json stack prepare-release <project> <stack> <release>`.
   Przygotowanie weryfikuje archiwa i umieszcza je wstępnie w prywatnym katalogu.
   Może działać w czasie, gdy stos obsługuje ruch. Pomyślne przygotowanie może
   zwrócić `prepared: true`, `ok: false`, `state: "requires-stop"`. Pliki
   są gotowe, lecz aktywne aplikacje wciąż korzystają z poprzedniego kodu.
   Dla stosu lokalnego z niezależnym właścicielem wartość `declarations: "refresh-required"`
   oznacza, że kontroler potrzebuje deklaracji z tego konkretnego kandydata, zanim
   będzie mógł ocenić możliwość zachowania zasobów. Administrator uruchamia
   `omnitron topology refresh <project> <stack> --release <release>`, podczas gdy
   bieżące wdrożenie obsługuje ruch. Sprawdź ewentualne błędy przechwytywania dla poszczególnych aplikacji.
   Ponownie sprawdź dopuszczenie i uruchom `stack start <project> <stack> --release <release>
   --infrastructure preserve --dry-run`, aby przejrzeć rzeczywiste zasoby przed
   zaplanowaniem zatrzymania. Rozmieszczenie wymagające zatrzymania nadal raportuje ten stan.
3. Zapisz bieżący wybór uzyskany z `omnitron --json stack status <project> <stack>`
   i uzgodnij okno serwisowe aplikacji. Aby utrzymać działanie baz danych oraz pozostałych
   kontenerów stosu, przejrzyj wynik
   `omnitron stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie
   wykonaj ten sam tryb z flagą `--review <digest>`. Zatrzymuje to aplikacje,
   wyłącza automatyczne wznawianie oraz zachowuje własność infrastruktury i
   wybrane wydanie. Przed przejściem dalej zweryfikuj każde potwierdzenie zatrzymania. Pomiń
   `--keep-infrastructure` tylko wtedy, gdy przejrzany plan obejmuje usunięcie kontenerów.
   Zachowaj poprzednie wydanie lub drzewo robocze na potrzeby odzyskiwania.
4. Uruchom `omnitron stack start <project> <stack> --release <release>`. Zweryfikuj
   gotowość aplikacji oraz kontrole stanu specyficzne dla źródła. Zwykłe kolejne
   uruchomienie, w tym odzyskiwanie kontrolera, wybierze ten sam manifest. Przeładowania
   projektu zachowują fizyczny wpis wydania.

Kontroler zapisuje wybrany identyfikator oraz skrót SHA-256 manifestu w bazie SQLite. Właściciel
utrzymuje izolację aplikacji (fencing) podczas zmiany ich definicji. Jeśli właściciel utraci
potwierdzenie podczas przełączania, sprawdź stan stosu przed wydaniem jawnego polecenia
uruchomienia, aby dokończyć operację. Zmieniona lub brakująca zawartość wydania blokuje uruchomienie.

Przed przetestowaniem odzyskiwania po awarii kontrolera sprawdź, czy
`execution.recovery.status` ma wartość `ready` dla nowej generacji. Zatrzymanie lub
uruchomienie aplikacji unieważnia poprzedni certyfikat. Awaria przed wystawieniem
kolejnego certyfikatu sprawia, że rezydentny właściciel nadal obsługuje swoje aplikacje, a
nadzorca oczekuje na uzgodnienie stanu. Zobacz [Odzyskiwanie po awarii backendu](./backend-handoff.md#recovery-after-a-backend-crash).

Aby wycofać zmianę, potwierdź zatrzymanie dotkniętych aplikacji i uruchom to samo
polecenie startowe z poprzednim identyfikatorem wydania. Jeśli pierwotnym źródłem było
drzewo robocze, użyj `omnitron stack start <project> <stack> --working-tree`.
Wybór ten wpływa na późniejsze restarty. Migracje baz danych, zapisy zewnętrzne oraz
zdarzenia odebrane w czasie przestoju wymagają własnego planu zgodności i odzyskiwania.
Wycofanie kodu nie przywraca tych danych.

Przypięcie lokalne wymaga podłączonego niezależnego właściciela wykonania na systemie macOS lub Linux
oraz skrótu pliku wykonywalnego Node zapisanego podczas budowania. Alokacja należąca do innego kontrolera
pobiera swoje wydanie z tego kontrolera. Lokalna brama serwująca zmienny
katalog plików statycznych z drzewa roboczego nie może używać tego wyboru wydania. Aplikacja
polegająca na skrypcie lub dowiązaniu symbolicznym spoza archiwum musi spakować tę zależność,
zanim będzie mogła zostać przypięta.

### Zmiana aplikacji lokalnego stosu {#changing-a-local-stacks-applications}

Stosuj tę samą procedurę przygotowania wydania, zweryfikowanego zatrzymania oraz jawnego uruchomienia, gdy w lokalnym stosie dodawane lub usuwane są aplikacje. Nieprzypięty stos deweloperski korzysta z tego samego kontraktu właściciela w oparciu o swoją zarejestrowaną konfigurację. Właściciel musi deklarować obsługę `stoppedStackReconciliation@1`. Polecenie CLI `stack prepare-release` oraz etap dopuszczenia wydania w Konsoli pokazują, które zachowane rejestracje zostaną wycofane. Starszy właściciel zgłasza wymaganie aktualizacji przed zmianą wybranego wydania.

1. Zachowaj poprzednią konfigurację, wydanie oraz plan odzyskiwania danych. Przygotuj nową konfigurację i wydanie, uwzględniając kompletne archiwa producentów dla wszystkich importowanych aplikacji. Sam skrót skryptu współdzielonego workera nie przypina importowanego przez niego SDK.
2. Przejrzyj plan i wykonaj zatrzymanie **całego starego stosu**. Jego zachowany inwentarz obejmuje również aplikacje usunięte już z konfiguracji docelowej. Użyj flagi `--keep-infrastructure`, jeśli bazy danych i pozostałe kontenery mają nadal działać.
3. Jawnie uruchom nowe wydanie. Właściciel weryfikuje dokładne zatrzymane generacje, usuwa nieaktualne obserwatory źródeł, aktualizuje zachowane definicje i wycofuje rejestracje spoza grafu docelowego. Następnie dopuszcza standardowe uruchamianie w kolejności wynikającej z zależności. Logi, artefakty i infrastruktura zostają zachowane.
4. Zweryfikuj obserwowane wydanie oraz stan zdrowia każdej aplikacji. Po przerwaniu pracy kontrolera sprawdź faktyczny stan właściciela i jawnie ponów wybrane uruchomienie. Zimne odzyskiwanie odczytuje ten sam wybór zapisany w SQLite. Start systemu i automatyczne wznawianie nigdy nie usuwają samodzielnie zachowanych aplikacji.

Aby wykonać wycofanie (rollback), zatrzymaj bieżący stos, przywróć poprzednią konfigurację i jawnie wybierz poprzednie wydanie. Wcześniej wycofane rejestracje są odtwarzane z oryginalnych zapieczętowanych artefaktów. Nieaktualny plan, niepotwierdzone zakończenie procesu, niedokończona operacja lub nieudany trwały zapis blokują przejście — nie są traktowane jako udane usunięcie.

Oddzielny stos deweloperski może wówczas zapewniać HMR, podczas gdy stos usług współdzielonych utrzymuje zapieczętowany graf producenta. Rozdzielenie istniejącego stosu mieszanego wciąż wymaga jednego zweryfikowanego zatrzymania wszystkich aplikacji należących do starego stosu. Mechanizm ten nie zapewnia trwałego publicznego zatrzymywania ani wyboru źródła dla pojedynczych aplikacji i nie czyni przełączenia całego stosu bezpiecznym bez uprzedniego przeglądu usług współdzielonych, na które ono wpływa.

### Tryb deweloperski a wybrane wydanie {#development-mode-and-a-selected-release}

Lokalny stos może uruchamiać kod z zarejestrowanego drzewa roboczego albo z wybranego wydania. Lokalny host, kopia robocza projektu ustawiona jako `cwd` oraz `watch: true` nie oznaczają, że działający kod pochodzi z tej kopii roboczej. Sprawdź obserwowaną tożsamość wydania oraz punkt wejścia każdej aplikacji. Spakowany statyczny serwer WWW nie uruchamia Vite ani nie zapewnia HMR — edycja kopii roboczej nie może go zaktualizować.

Obecny trwały wybór dotyczy **całego stosu**. Polecenie `stack start --working-tree` zmienia kolejne uruchomienia wszystkich jego aplikacji i wymaga zweryfikowanego zatrzymania tego stosu. Polecenie `project reread` zachowuje wybrane wydanie. Obecnie nie ma trwałego przełącznika dla pojedynczej aplikacji pozwalającego wybierać między kodem z drzewa roboczego a kodem z wydania. Nie podmieniaj zainstalowanego ładunku ani nie nadpisuj prywatnie wpisu właściciela, aby zasymulować takie przełączanie — omija to mechanizm wyboru i może zostać utracone podczas odzyskiwania.

Niezawodne przejście na poziomie pojedynczej aplikacji wymaga tego samego utrwalonego wyboru źródła podczas uruchamiania, ponownego odczytu oraz diagnostyki, a także operacji przejścia po stronie właściciela ograniczonej do wybranych aplikacji. Musi ono zachować tożsamość pozostałych procesów, przetrwać przerwanie pracy kontrolera oraz zachować poprzednie źródło na potrzeby wycofania. Dopóki ten kontrakt nie zostanie wdrożony i zakwalifikowany, nie wolno przełączać stosu zawierającego współdzielone usługi naukowe lub produkcyjne w tryb deweloperski w celu naprawy frontendu.

### Użycie aplikacji z innego projektu {#use-an-application-from-another-project}

Konsument może przypiąć pojedynczą aplikację z niezależnie zbudowanego wydania producenta. Wydanie producenta musi już znajdować się w magazynie wydań kontrolera. Jego identyfikator oraz dokładną wartość `manifestSha256` można uzyskać poleceniem `omnitron --json release show <release-id>`; Konsola wyświetla ten sam skrót w sekcji **Wydania → Zbudowano z → SHA-256 manifestu**. Zapisz obie wartości w konfiguracji konsumenta:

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

Zbuduj konsumenta zwykłym poleceniem `omnitron release build`. Sprawdza ono bramki producenta, rozmiar i skrót archiwum, zamrożony punkt wejścia, źródło pakietu oraz środowisko docelowe wykonania. Starego archiwum bez tych zapisów nie można zaimportować. Alias konsumenta zmienia nazwę aplikacji w jego stosie — nie przebudowuje archiwum ani nie zastępuje SDK producenta. Konsument przechowuje dokładne bajty manifestu producenta oraz jego archiwum, dzięki czemu pozostaje samowystarczalny nawet wtedy, gdy samodzielne wydanie producenta zostanie później usunięte z magazynu. Zagnieżdżone importy zachowują wszystkie odwołania do producentów wraz z ich niezależnymi wynikami bramek.

W sekcji **Wydania → Artefakty** rozwiń źródło aplikacji, aby zobaczyć repozytorium i commit producenta, commit SDK, środowisko docelowe oraz łańcuch manifestów. Wyjście tekstowe i JSON w CLI pokazują to samo pochodzenie dla każdej aplikacji. Pola źródła najwyższego poziomu konsumenta nadal opisują jego własną kompilację. Są to zapisane dane wejściowe kompilacji; bieżące obserwacje uruchomienia znajdują się w sekcji **Stan wdrożenia**.

Importowane aplikacje korzystają obecnie ze zweryfikowanej **lokalnej** instalacji wydania. Przygotuj i wybierz wydanie konsumenta zgodnie z powyższym opisem. Plik wykonywalny Node, ABI oraz platforma producenta muszą odpowiadać lokalnemu właścicielowi wykonania, a jego własny adapter i zależności muszą pozostać wewnątrz archiwum. Domyślnym katalogiem roboczym jest zainstalowany pakiet. Jawnie wskazane `cwd` może określać zewnętrzne modyfikowalne dane, lecz nie może ponownie wprowadzać kodu wykonawczego ani zależności z kopii roboczej środowiska deweloperskiego. Wpis `releaseFrom` nie może jednocześnie nadpisywać pól `bootstrap`, `script`, `releaseEntry`, `releaseRoot` ani włączać obserwatora.

Etap przygotowania weryfikuje kod bez uruchamiania procedury rozruchowej producenta. Szczegóły wymagań wstępnych i topologii pozostają nieznane, dopóki jego deklaracja nie będzie dostępna w ramach standardowego cyklu życia aplikacji; nierozwiązany import jest zgłaszany jawnie. Podczas zastępowania wybranego wydania weryfikacja migracji porównuje faktyczny pakiet producenta oraz jego istniejące pliki migracji. Brak wcześniejszego pochodzenia lub zmiany w zastosowanych migracjach blokują aktualizację.

Zdalne wdrożenie importowanej aplikacji jest odrzucane jeszcze przed wprowadzeniem zmian w aprowizacji lub rejestracji. Wymaga ono deklaracji wdrożeniowych utrwalonych przez producenta oraz zgodnego zdalnego właściciela; lokalny import nie nadaje tych możliwości. Starsze lokalne instancje właściciela mogą uruchomić zweryfikowany pakiet bez zgłaszania potwierdzenia uruchomienia. Wybrane wydanie i sprawdzone pliki pozostają przydatnym dowodem, ale żadne z nich nie jest prezentowane jako potwierdzona bieżąca tożsamość procesu.

### Montowanie artefaktu wydania w lokalnej usłudze Docker {#mount-a-release-artifact-in-a-local-docker-service}

Użyj pola `infrastructure.artifactVolumes`, gdy usługa taka jak brama (gateway) potrzebuje plików dostarczonych w artefakcie aplikacji. Przykładowo, brama może udostępniać katalog `dist/public` przypiętej aplikacji o nazwie `web`:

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

Zadeklaruj `web` w sekcji `apps`. Ustaw `enabled: false`, gdy brama udostępnia jej pliki i stos nie powinien uruchamiać żadnego procesu webowego. Narzędzie budujące wydania dołącza wskazany artefakt, sprawdza deklarację montowania oraz zapisuje wszystkie zadeklarowane programy migracji. Zbudowanie pierwszego wydania konsumenta nie wymaga działającego stosu ani istniejącej instalacji konsumenta.

Przed uruchomieniem stosu przygotuj i wybierz wydanie konsumenta. Omnitron weryfikuje zainstalowany ładunek i montuje jego katalog tylko do odczytu w ścieżce `target`. Diagnostyka stosu w CLI i Konsoli wskazuje aplikację, usługę oraz punkt docelowy wciąż oczekujące na wybór wydania. Widok topologii może pokazywać zadeklarowaną usługę jeszcze przed zainstalowaniem jej artefaktu.

### Odczyt pochodzenia działającej aplikacji {#read-the-executing-applications-origin}

Spakowana aplikacja może używać publicznego punktu wejścia `@omnitron-dev/omnitron/runtime`, aby powiązać swoje trwałe wyniki z bajtami dopuszczonymi przy jej uruchomieniu. Standardowy proces rozruchowy Omnitron dostarcza `RUNTIME_CONTEXT` poprzez wstrzykiwanie zależności Titan jeszcze przed inicjalizacją providerów typu eager. Nie dodaje to zależności od Omnitron w samym Titan.

Typ `InstalledRuntimeContext` ma dwa jawne stany:

| Stan | Znaczenie | Zachowanie aplikacji |
| --- | --- | --- |
| `verified` | Skompilowany punkt wejścia, zainstalowany ładunek, powiązanie SDK, plik wykonywalny Node oraz dozwolone opcje zgadzają się z prywatnym potwierdzeniem instalacji. | Zapisuj tożsamość producenta i konsumenta wraz z nowymi danymi wyjściowymi. |
| `unavailable` | Środowisko deweloperskie lub starsza instalacja nie mają zgodnego kontraktu pochodzenia. | Zgłoś nieznane pochodzenie lub odrzuć operację, która go wymaga. |

Uszkodzone metadane, zmieniony ładunek lub niezgodne środowisko uruchomieniowe powodują zgłoszenie błędu `RuntimeOriginVerificationError`. Te niepowodzenia nigdy nie zamieniają się w kontekst niedostępny. Zweryfikowane procesy potomne uruchomione podczas rozruchu muszą ładować skompilowane moduły z tej samej sprawdzonej instalacji. Praca w drzewie roboczym zachowuje standardową ścieżkę ładowania.

Zweryfikowany kontekst zawiera pola `producer` (`ArtifactIdentity`), `consumer`, `entry`, `payloadSha256`, `executableSha256` oraz `observedAt`. Zaimportowane artefakty zachowują oryginalne wydanie producenta, manifest, archiwum, commit projektu i commit SDK. Konsument osobno zapisuje wybrane wydanie oraz alias aplikacji. Lokalne przygotowanie i zdalne generowanie potwierdzeń używają tego samego mapowania pochodzenia. Gdy zgodny właściciel zweryfikuje powiązanie konsumenta, CLI i Konsola grupują jego aplikacje pod tym wybranym wydaniem i zachowują każdego oryginalnego producenta w rozwiniętych danych dowodowych. Różni producenci w obrębie jednego wydania konsumenta nie są więc myleni z kolidującymi wdrożeniami. Brakujące lub zniekształcone dane dowodowe konsumenta nigdy nie stają się potwierdzonym wyborem; starsze potwierdzenia uruchomienia zachowują swoje pierwotne znaczenie. Zdalne importy nadal podlegają opisanym wyżej ograniczeniom wdrożeniowym.

Pole `ownerAttestation` ma jawnie wartość `null`: weryfikacja ładunku przy uruchomieniu nie stanowi potwierdzenia uruchomienia od właściciela procesu ani ciągłej weryfikacji działającej pamięci. Starszy właściciel może uruchomić aplikację, podczas gdy jej tożsamość uruchomieniowa pozostaje niezgłoszona. SDK aplikacji nie może dodać nieobsługiwanych możliwości po stronie właściciela.

W przypadku samodzielnego skompilowanego skryptu wywołaj `verifyInstalledRuntime(new URL(import.meta.url))` przed rozpoczęciem pracy. Sprawdza to faktyczny punkt wejścia skryptu; zmienne środowiskowe, Git HEAD kopii roboczej oraz wersja pakietu nie mogą tego zastąpić. Obiekty DTO w przeglądarce mogą korzystać z `ArtifactIdentity`, `assertArtifactIdentity` oraz `parseArtifactIdentity` z modułu `@omnitron-dev/omnitron/runtime/identity` bez importowania API systemu plików ani procesów. Parsowanie waliduje sześć pól tożsamości — nie dopuszcza artefaktu ani nie dowodzi, że wywołujący przekazał prawdziwe metadane.

W przypadku kolektora danych zatwierdź sesję pobierania danych wraz z tym kontekstem przed otwarciem zewnętrznego strumienia i zachowaj tożsamość tej sesji na kolejnych etapach przetwarzania. Nie przypisuj ponownie historycznych wierszy ani komunikatów innego producenta do środowiska uruchomieniowego bieżącego agregatora. Jawnie oznaczaj brak historycznych danych dowodowych.

### Pakowanie wydania specyficznego dla projektu {#package-a-project-specific-release}

Użyj pozbawionego interfejsu (headless) punktu wejścia `@omnitron-dev/omnitron/release-archive`, gdy projekt dodaje własny podpisany manifest lub natywne artefakty. Wypełnij nowy katalog przejściowy zatwierdzonymi plikami, a następnie wygeneruj skróty przed dodaniem manifestu.

```ts
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { releaseFileHashes, sha256File, writePortableArchive } from '@omnitron-dev/omnitron/release-archive';

const files = await releaseFileHashes(stagingDirectory);
await writeFile(join(stagingDirectory, 'release.json'), JSON.stringify({ revision, files }));
await writePortableArchive(stagingDirectory, destination, { exclusive: true });
const checksum = await sha256File(destination);
```

Funkcja `releaseFileHashes` odrzuca dowiązania symboliczne. Narzędzie zapisujące archiwum obsługuje także wewnętrzne dowiązania względne na potrzeby grafów zależności, sortuje wpisy, zachowuje bity wykonywalności oraz usuwa znaczniki czasu systemu plików. Wyłączne tworzenie pliku chroni istniejące wydanie, gdy dwa procesy budujące zakończą pracę jednocześnie.

## Budowanie i inspekcja {#build-and-inspect}

Zarejestruj projekt i zatwierdź jego plik `pnpm-lock.yaml`. Wybrany commit projektu
określa sposób, w jaki kontroler pobiera framework.

- **Rejestr pakietów.** Zadeklaruj `@omnitron-dev/omnitron` w importerze obszaru
  roboczego. Kontroler rozwiązuje konfigurację rejestru projektu, sprawdza
  oryginalne archiwa pod kątem skrótów SHA-512 z pliku blokady, weryfikuje ich
  wspólny commit źródłowy oraz sprawdza zainstalowane pliki pakietów. Sąsiednia
  kopia robocza Omnitron nie jest potrzebna. Archiwa muszą zawierać pełną wartość
  `gitHead`; starsze pakiety pozbawione tego dowodu nie pozwalają ustalić commita
  frameworka. Poświadczenia rejestru należą do konfiguracji menedżera pakietów,
  a nie do manifestu wydania.
- **Zatwierdzone archiwa frameworka.** Obszar roboczy może przypinać lokalne
  archiwa tarball frameworka w Git. Podaj dokładny commit źródłowy za pomocą
  `--omni-commit <sha>`. Mechanizm budowania wydań niezależnie buduje ten commit
  z wybranego źródła, porównuje zawartość pakietów z archiwami, sprawdza ich
  skróty SHA-512 z pliku blokady i weryfikuje zainstalowane pliki pakietów. Żaden
  konkretny dostawca hostingu ani nazwa gałęzi nie są obowiązkowe. Manifest
  utworzony przez projekt korzystający z pakietu nie może sam w sobie potwierdzić
  pochodzenia pakietu.
- **Podłączona kopia robocza.** Na potrzeby rozwoju frameworka skieruj dowiązania
  obszaru roboczego na pojedynczą kopię roboczą Omnitron. Kontroler buduje
  podłączone pakiety z jej czystego klonu. Mieszanie podłączonych pakietów
  frameworka z pakietami z rejestru kończy budowanie błędem.

### Odczytywanie wyniku budowania {#read-the-build-result}

Zachowany manifest oznacza, że pakowanie zostało zakończone; nie oznacza jednak,
że wydanie przeszło kontrole. CLI i Console interpretują te same zapisane wyniki
bramek i artefaktów. Polecenie `release build` kończy się kodem **0** wyłącznie
wtedy, gdy każda zapisana kontrola zakończyła się powodzeniem i żaden artefakt nie
zawiódł, kodem **1** w przypadku nieudanej kontroli lub artefaktu oraz kodem **2**,
gdy kontrole nie występują lub nie zostały ukończone (w tym przy użyciu
`--skip-gates`, przekroczeniu limitu czasu i wymuszonym zakończeniu kontroli). Błąd
ma pierwszeństwo przed nieukończonymi kontrolami. Sygnały i wcześniejsze wyjątki
podczas budowania zachowują swoje zwykłe niezerowe kody wyjścia.

Console oznacza nieudane budowanie jako zakończone błędem, wyświetla konkretną
przyczynę związaną z bramką lub artefaktem oraz zachowuje jego ID wydania, manifest,
logi i poszczególne wyniki na potrzeby diagnostyki. Pomyślne kontrole budowania nie
autoryzują wdrożenia: podczas wyboru wydania nadal wykonywana jest weryfikacja
dopuszczenia obejmująca miejsce docelowe, źródło, środowisko uruchomieniowe, rolę
i cykl życia.

### Wybór źródła SDK {#choose-an-sdk-source}

Lokalizacja repozytorium i zaufanie to odrębne kwestie. Do inspekcji historii
źródeł Omnitron używa Git, a nie API dostawcy hostingu. GitHub, GitLab, prywatne
serwery, mirrory i lokalne repozytoria korzystają z tego samego kontraktu.
Repozytorium oficjalnego pakietu jest wartością domyślną dostarczaną w jego
metadanych, a nie wymaganiem platformy.

Przechowuj domyślne ustawienia projektu obok istniejących bramek wydania w pliku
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
referencja `refs/heads/...` wymaga, aby dokładny commit należał do tej gałęzi;
pełna referencja `refs/tags/...` wymaga, aby odpowiadał on temu tagowi. Pominięcie
tego pola nie oznacza domyślnie gałęzi `main`. Konfiguracja jest odczytywana
z wybranego commita projektu. Wybór przebiega w jednej kolejności: nadpisanie
podczas budowania, zatwierdzona sekcja `omnitron.framework`, a następnie metadane
repozytorium zablokowanego pakietu frameworka. Starsze pakiety bez metadanych
repozytorium używają repozytorium zadeklarowanego w pakiecie budującym. Praca na
podłączonym źródle wykorzystuje podłączoną kopię roboczą, chyba że jawnie wybrano
źródło. Nieprawidłowa jawna konfiguracja kończy się błędem zamiast cichego wyboru
innego źródła.

Celowe nadpisanie dla pojedynczego budowania zastępuje ten wybór:

Za pośrednictwem Console lub RPC wybór innego repozytorium SDK albo przekazanie
dowolnego niepustego nadpisania środowiska wymaga aktualnej sesji administratora
oraz trwałego zapisu intencji w audycie przed rozpoczęciem budowania. Skrypty
źródłowe i ustawienia środowiskowe dla Git, menedżerów pakietów lub interpreterów
mogą wykonywać kod jako użytkownik systemu operacyjnego kontrolera. Audyt zapisuje
nazwy zmiennych środowiskowych, nigdy ich wartości. Pusty obiekt środowiska nie
stanowi nadpisania. Operatorzy nadal mogą budować zarejestrowane projekty przy
użyciu zatwierdzonych ustawień źródła i istniejącego środowiska kontrolera. Lokalne
CLI działa z istniejącymi uprawnieniami wywołującego użytkownika systemu
operacyjnego; walidacja środowiska nadal obowiązuje.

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
**Źródło SDK**. Zwykłe budowania nie wymagają dodatkowych pól. CLI i Console
raportują wybrane repozytorium, referencję oraz dokładny commit w postępie
budowania. Nadpisania są zapisywane razem z żądaniem budowania, a wynikowy manifest
zachowuje rozwiązane repozytorium, dokładny commit oraz każdą wymaganą referencję.
Console wyłącza możliwość nadpisywania bez aktualnego dostępu administratora lub
gdy starszy kontroler nie zgłasza takiej obsługi; takie kontrolery zachowują
wcześniejsze zachowanie wyboru źródła. Poświadczenia muszą pozostawać w agencie SSH
lub pomocniku poświadczeń (credential helper) Git; adresy URL zawierające hasła lub
tokeny HTTP są odrzucane przed zalogowaniem żądania.

Pobieranie z rejestru korzysta z własnej konfiguracji, uwierzytelniania oraz
klienta HTTP narzędzia pnpm. Czysty wybrany obszar roboczy dostarcza pliki
`pnpm-workspace.yaml` oraz `.npmrc`; konfiguracja użytkownika dostarcza
poświadczenia, w tym dostępne tylko dla użytkownika polecenia `tokenHelper`.
Rejestry dla zakresów, opcje TLS oraz serwery proxy podlegają tej samej kolejności
pierwszeństwa co zamrożona instalacja. Weryfikacja pobranych plików nigdy nie
wykonuje hooków cyklu życia pakietu ani `.pnpmfile`. Oryginalne skompresowane bajty
muszą być zgodne z zatwierdzonym skrótem SHA-512, zanim ich zawartość będzie mogła
potwierdzić tożsamość pakietu.

Uruchamiaj kontroler w standardowym środowisku, bez przekierowań repozytorium lub
obiektów Git, takich jak `GIT_DIR` czy `GIT_OBJECT_DIRECTORY`. Weryfikacja źródeł
odrzuca takie nadpisania, ponieważ mogą one zmienić, które repozytorium jest
poddawane inspekcji. Wykonawca wydań dziedziczy zastane klucze środowiska.
Wewnętrzne żądanie do rejestru wymagające usunięcia klucza jest odrzucane przed
uruchomieniem workera; częściowe środowisko nie jest traktowane jako odizolowane
środowisko procesu. Pomocniki poświadczeń Git i konfiguracja SSH pozostają dostępne.

### Budowanie z lokalnych źródeł {#build-from-local-sources}

Lokalna kopia robocza Git zarejestrowanego projektu dostarcza wybrany commit; do
sklonowania tych lokalnych danych wejściowych nie jest wymagana dostępność serwisu
hostingowego projektu. Jeśli commit SDK jest dostępny wyłącznie na maszynie
budującej, jawnie wskaż lokalne repozytorium SDK:

```bash
omnitron release build sample \
  --project-commit <full-project-commit> \
  --framework-repository /srv/sources/omni \
  --omni-commit <full-framework-commit>
```

Mechanizm budowania nadal tworzy czyste klony, wykonuje zamrożoną instalację oraz
zadeklarowane bramki i weryfikuje zawartość archiwów. Wymagane są przygotowane
zależności lub dostępny rejestr; wybór lokalnego repozytorium Git nie udostępnia
brakujących pakietów. Aby przeprowadzić budowanie w pełni offline, przygotuj
wcześniej te zależności oraz wszystkie dane testowe (fixtures) używane przez bramki.

Publikacja źródła to odrębna obserwacja wykonywana w czasie budowania. Lokalne
repozytorium może stanowić prawidłowe dane wejściowe bez zdalnej publikacji. Błąd
sieci lub niedostępna historia przodków oznaczają stan **niezweryfikowany**, a nie
dowód na to, że commit nie został opublikowany. Same buforowane gałęzie śledzące
zdalne repozytorium nie potwierdzają publikacji. Polityka stosu
`release.requireOnRemote` decyduje o tym, czy potwierdzona publikacja zdalna jest
wymagana do wdrożenia. Gdy jest pominięta lub ustawiona na `false`, publikacja nie
stanowi warunku wstępnego; wydanie musi jednak nadal spełniać wszystkie pozostałe
wymagania. Jawna wartość `true` pozostaje egzekwowana, również w przypadku
producentów pochodzących z importu. Nadpisania źródła nie pomijają bramek,
weryfikacji sum kontrolnych ani tej polityki. Stany te nigdy nie wskazują, gdzie
uruchomiona jest aplikacja. Praca offline wymaga ponadto, aby wybrane źródła,
zależności i zadeklarowane bramki były dostępne w danym środowisku.

W Console widok **Wydania → Zbudowane za pomocą** oraz polecenie CLI
`omnitron release show` wskazują źródło frameworka i liczbę pakietów. Użyj flagi
`--json` w CLI, aby sprawdzić zapisane wersje npm oraz skróty integralności. Na
zdalnym stosie wydanie z rejestru wymaga zweryfikowanego właściciela wykonania oraz
zgodnego środowiska docelowego Node. Jego SDK aplikacji pozostaje dokładnym
spakowanym grafem wskazanym przez producenta; nie musi dzielić commita SDK
z właścicielem wykonania. Sama aktualizacja backendu może pozostawić starszego
właściciela odpowiedzialnego za aplikacje.

Weryfikacja dopuszczenia wydania uzyskuje natywne dowody za pośrednictwem tych
samych zarejestrowanych poświadczeń SSH, weryfikacji hosta i prywatnego punktu
końcowego Netron, co instalacja. Nie wnioskuje o zgodności na podstawie publicznej
wersji demona ani nie wymaga, aby aplikacja korzystała z SDK kontrolera. Obecna
zdalna sonda zarządzanego właściciela obsługuje instalacje Linux systemd; lokalna
instalacja weryfikuje swojego rezydującego właściciela oraz natywny plik wykonywalny
na lokalnym hoście. Zmiana właściciela lub uprawnienia kontrolera unieważnia ten
dowód. Niedostępny właściciel, niekompletne środowisko docelowe lub sprzężony demon
powodują odrzucenie przed jakąkolwiek migracją czy restartem aplikacji. Usuń
wskazaną przyczynę i powtórz kontrolę wydania; zmiana znacznika budowania nie
potwierdza zgodności.

Przypnij `--project-commit`, aby odtworzyć budowanie. Dla podłączonych źródeł flaga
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

Flaga `--for <stack>` dołącza statyczną paczkę (bundle) dla środowiska bramy tego
stosu. Wdrożenie zachowuje katalogi budowania zamontowane przez uruchomione
i zatrzymane bramy, w tym starsze bramy, które montują katalog budowania
bezpośrednio. Brakujące dowiązanie `current-<project>-<stack>` nie wskazuje innego
budowania: oryginalne montowanie pozostaje chronione przed czyszczeniem w ramach
retencji. Już otwarte karty przeglądarki zachowują dostęp do swoich zasobów
z hashem treści w nazwie, gdy publikowane jest nowsze budowanie.

Flaga `--keep-source` zachowuje klony budowania po udanym zakończeniu. Flaga
`--skip-gates` zapisuje bramki jako nieuruchomione; nie tworzy zweryfikowanego
wydania odpowiedniego dla stosu, który wymaga tych bramek.

Aby uruchamiać istniejące kontrole obszaru roboczego jako bramki wydania, zadeklaruj
nazwy ich skryptów w pliku `package.json` obszaru roboczego. Przykładowo ustaw
`"omnitron": {"release": {"gates": ["typecheck", "test"]}}`, gdy istnieją oba
skrypty. Każdy z nich jest uruchamiany kolejno przez `pnpm run`. Nieudany lub
przerwany skrypt powoduje oznaczenie każdej kolejnej bramki jako `not-run`. Stosuj
jedną definicję bramek na obszar roboczy. Projekt dostarczający jednocześnie tę
listę oraz plik `scripts/gates.mjs` nie przechodzi walidacji.

Przed wdrożeniem sprawdź wyniki bramek i listę artefaktów. Manifest opisuje, co
zostało zbudowane; dziennik audytu demona opisuje, które wydanie przyjął stos.

## Co jest zbudowane, a co działa {#understand-what-is-built-and-what-is-running}

Projekt posiada wiele stosów. Wydanie jest zapisaną kompilacją, którą można wdrożyć na kilku stosach; jej zbudowanie ani pobranie nie uruchamia żadnych aplikacji. Należy rozdzielać następujące obserwacje:

| Dowód | Co potwierdza |
| --- | --- |
| Manifest wydania | Commity źródłowe, bramki kompilacji i spakowane artefakty |
| Bieżąca inwentaryzacja stosu | Zaobserwowany stan procesów, liczby aplikacji i osiągalność węzłów |
| Ostatnie zapisane wdrożenie | Najnowszy rekord audytu `stack.start` dla tego stosu |
| Atestacja | Co zmierzyły sondy, na którym stosie i o jakiej porze |
| Migawka publikacji Git | Zapisany wynik publikacji źródeł z chwili kompilacji; nowe kompilacje odpytują zadeklarowane źródło zdalne origin |

W Console wybierz projekt i otwórz **Wydania**. Sekcja **Stan wdrożenia** wymienia jego stosy, rozmieszczenie, liczbę działających względem skonfigurowanych aplikacji oraz ostatnie zapisane wdrożenie. Ten sam widok pojawia się w szczegółach wydania oraz stosu. Łącza między stosami i wydaniami spajają te widoki. Lista artefaktów zlicza pamięć masową na kontrolerze w ramach wybranego filtra projektu. Nie jest to liczba aktywnych wdrożeń. Oznaczenie **Wysokie obciążenie hosta** rejestruje sytuację, w której pięciominutowa średnia obciążenia hosta kompilacji przekroczyła liczbę rdzeni CPU w chwili zakończenia kontroli; wyniki bramek pozostają odrębne.

Przykładowo, wpisy `dev: stopped, Apps 0/6` oraz `test: running, Apps 6/6` opisują dwa skonfigurowane stosy, z których działa wyłącznie stos zdalny. Historyczne wydanie wyświetlane obok `test` nie dowodzi, że te procesy nadal korzystają z tej kompilacji po późniejszych aktualizacjach. Zaktualizowani właściciele procesów raportują zweryfikowane potwierdzenia uruchomienia: identyfikator wydania, pierwotny skrót SHA-256 manifestu, skrót SHA-256 artefaktu, identyfikator uruchomienia oraz czas weryfikacji są przekazywane wraz z każdą obserwacją procesu. Console wyświetla status **Zweryfikowano wydanie uruchomieniowe** tylko wtedy, gdy każda zaobserwowana działająca aplikacja ma kompletne i spójne dowody uruchomienia. Brakujące węzły równorzędne, starsi właściciele procesów, sprzeczne manifesty oraz mieszane wydania pozostają jawnie oznaczone. Potwierdzenie identyfikuje artefakt dopuszczony w momencie uruchomienia; nie bada ono w sposób ciągły kodu załadowanego już do pamięci. Nigdy nie wnioskuj o tożsamości uruchomionej wersji na podstawie ostatniego rekordu audytu, nazwy katalogu ani znacznika pamięci podręcznej kompilacji. Nieosiągalny węzeł lub nieudane żądanie inwentaryzacji pozostają nieznane, a nie zatrzymane czy puste. Potwierdzenia uruchomienia ufają węzłowi, właścicielowi jego procesów i lokalnemu systemowi plików; nie są one podpisanymi zdalnymi atestacjami chroniącymi przed przejętym hostem ani innym procesem działającym z uprawnieniami tego samego użytkownika OS.

Właściciel raportuje również bieżącą wartość `generation` aplikacji, niezależnie od pola `launchId` w jej potwierdzeniu. Współdzielony czytnik wymaga ich zgodności, gdy właściciel dostarcza generację. Dotyczy to wątków roboczych, pul procesów oraz aplikacji złożonych wyłącznie z workerów, które nie mają jednego głównego PID; wartość `pid: null` nie oznacza, że taka aplikacja została zatrzymana. Podmiana procesu potomnego unieważnia bieżące potwierdzenie. W przypadku zainstalowanych aplikacji automatyczna podmiana powtarza pierwotną weryfikację pliku wykonywalnego oraz środowiska modułu ładującego przed utworzeniem nowego procesu. Gdy skład grupy się ustabilizuje, właściciel ponownie sprawdza zainstalowane wydanie i potwierdza wyłącznie dokładne, działające procesy potomne nadzorcy oraz workery puli zaobserwowane w trakcie całego tego sprawdzenia. Zmieniony plik, nieudane dopuszczenie, brakujący worker lub równoczesne zatrzymanie pozostawiają przyczynę jawnie jako **niezgłoszoną**. Rutynowa wymiana workerów może zatem odzyskać zweryfikowane potwierdzenie bez restartowania całej aplikacji. Częściowo zakończona zmiana rozmiaru może potwierdzić rzeczywistych członków; gotowość oraz żądana liczba workerów pozostają odrębnymi obserwacjami.

Nieaktualna lub zniekształcona generacja nie może zostać uratowana przez dodatni PID. Starsi właściciele bez generacji zachowują odczyt oparty na PID; aplikacje bez głównego PID pozostają **niezgłoszone**, dopóki zaktualizowany właściciel nie zaobserwuje ich uruchomienia. Sama aktualizacja backendu nie może wytworzyć tego brakującego dowodu. W stosach rozproszonych każda fizyczna replika ma własną generację oraz potwierdzenie; wiersz zagregowany nigdy nie zastępuje niedostępnej repliki.

```bash
omnitron release status sample
omnitron --json release status sample
omnitron release status sample --inspect-installed
```

To polecenie tylko do odczytu wykorzystuje ten sam model co Console. Kod wyjścia `0` oznacza, że dostępne obserwacje pozwalają rozstrzygnąć raport; `2` oznacza niekompletne dowody, w tym niezgłoszone bieżące wydanie albo niedostępną historię lub inwentaryzację; `1` oznacza błąd polecenia. Wynik JSON rozdziela `inventory`, `history` oraz `runningRelease` dla każdego stosu. Starszy format JSON poleceń `list` i `show` zachowuje pole `deployedOn` dla zgodności i określa jego znaczenie za pomocą `deploymentEvidence: "audit-history"`.

Gdy brakuje dowodów uruchomienia lub instalacja mogła ulec zmianie, użyj akcji **Sprawdź zainstalowane pliki** w wierszu Stan wdrożenia danego stosu albo flagi `--inspect-installed` w CLI. Jest to jawna operacja tylko do odczytu, dostępna dla przeglądających; nigdy nie jest wykonywana podczas odpytywania o status i nigdy nie restartuje aplikacji. Węzeł wiąże swój odczyt ze świeżymi obserwacjami właściciela dotyczącymi procesu, czasu startu oraz punktu wejścia, a następnie oblicza skróty zachowanych archiwów oraz bieżącego pliku startowego. Kontroler porównuje skrót SHA-256 archiwum **oraz rozmiar w bajtach** z każdym pasującym manifestem projektu.

Wynik oddziela zachowane wydanie bazowe od modyfikacji w instalacji. Zmieniony plik startowy lub inna zgłoszona kompilacja frameworka oznacza stan **zmodyfikowane**. Ponownie użyte artefakty mogą pasować do kilku wydań: wszyscy kandydaci pozostają widoczni jako niejednoznaczni. Zgodny plik startowy to jedynie częściowa kontrola instalacji; inne pliki oraz zawartość załadowana do pamięci nie zostały potwierdzone. Obserwacje dyskowe nigdy nie tworzą potwierdzeń uruchomienia. Brakujące archiwa, nieobsługiwane backendy węzłów, niedostępne znaczniki kompilacji, błędy katalogu oraz zmiany zaszłe podczas inspekcji pozostają jawnie wykazane zamiast dawać fałszywe dopasowanie. Wynik JSON dodaje osobną kolekcję `installed` bez zmieniania `runningRelease`; modyfikacje, niejednoznaczność lub niekompletna inspekcja również kończą się kodem wyjścia `2`.

Inspekcja podlega ograniczeniom: jedno skanowanie na węzeł, maksymalnie 32 uchwyty aplikacji, osiem archiwów na instalację, 512 MiB na archiwum oraz 2 GiB danych archiwów na węzeł. Procesy podrzędne obsługujące archiwa mają dziesięciosekundowe limity czasu i ograniczone wyjście; operacje dyskowe węzła mają limit 45 sekund. Stos sprawdza maksymalnie 16 węzłów przy czterech współbieżnych żądaniach i zgłasza wszystkie węzły wykluczone z powodu budżetu czasu. Większe instalacje lub brakujące źródła wymagają osobnego dochodzenia w sprawie integralności. Od użytkownika przeglądającego nie są przyjmowane żadne ścieżki plików, zmienne środowiskowe ani zawartość archiwów.

Neutralna etykieta **Historia: test** oznacza zapisane wdrożenie. **Git: zapisano publikację** oznacza, że manifest zarejestrował pozytywny wynik publikacji źródeł. **Git: nieopublikowane źródło** oznacza zapisanie wyniku negatywnego, w tym jawnie lokalnego źródła. **Git: nie zweryfikowano** oznacza, że narzędzie budujące nie było w stanie potwierdzić publikacji. Te etykiety opisują dowody dotyczące źródeł, a nie uruchamianie na localhost, stan przesłania do magazynu artefaktów ani bieżącą dostępność serwera Git.

Nowe kompilacje odpytują bieżące gałęzie i tagi zadeklarowanego zdalnego repozytorium origin. Same zapisane w pamięci podręcznej referencje zdalne nie wystarczają do potwierdzenia publikacji. Starsze manifesty zachowują słabszą obserwację śledzenia zdalnego wykonaną przez ich narzędzie budujące; aktualizacja Console nie wzmacnia ani nie przepisuje tych potwierdzeń. Aby uzyskać nową obserwację, należy przebudować wydanie. Istniejąca polityka stosu `requireOnRemote` nadal ocenia zapisany wynik, dzięki czemu aktualizacja nie unieważnia po cichu przypiętych wydań ani procedury wycofania zmian.

Importowane konfiguracje zachowują swoją przestrzeń nazw środowiska uruchomieniowego. Status wdrożenia łączy tę przestrzeń nazw z kanoniczną parą projekt/stos i wybiera najnowszy rekord. Sprzeczne rekordy lub nieprawidłowe znaczniki czasu pozostają jawną niepewnością; nie jest wymagana żadna dodatkowa rejestracja projektu.

Bezpieczny dla przeglądarek punkt wejścia `@omnitron-dev/omnitron/release-reading` eksportuje `readReleaseDeploymentState`, `stackDeploymentHistory` oraz `readSourcePublication` dla innych klientów. Łączy on istniejące interfejsy API stosów i audytu bez aprowizacji, uruchamiania, zatrzymywania ani wdrażania czegokolwiek.

## Tożsamość zależności {#dependency-identity}

W przypadku lokalnego rozwoju SDK uruchom `omnitron sdk init`, aby zainstalować lub zaktualizować zarządzany hook pnpm. Względne nadpisania `file:` i `link:` są rozwiązywane z poziomu obszaru roboczego konsumenta w profilu deweloperskim, włącznie z zależnościami przechodnimi. Użyj `omnitron sdk registry` dla opublikowanych pakietów lub `omnitron sdk vendored` dla archiwów zatwierdzonych w repozytorium.

Lokalny pakiet zbiorczy przenosi pakiety z obszaru roboczego oraz lokalne nadpisania archiwów `file:`. Odpytuje pnpm o efektywne nadpisania, weryfikuje nazwę pakietu w każdym archiwum i zapisuje jego wersję oraz skrót SHA-256 w pliku `BUNDLE.json`. Docelowe środowisko instaluje dokładnie te same bajty. Brakujące archiwum albo archiwum znajdujące się na zewnątrz źródłowego obszaru roboczego przerywa kompilację zamiast po cichu wybierać opublikowany pakiet. Kopia jest ponownie weryfikowana przed ukończeniem pakietu zbiorczego; zmiana archiwum w trakcie pakowania przerywa kompilację. Zawartość archiwów, konfiguracja rozwiązywania zależności oraz pliki blokad również wchodzą w skład pamięci podręcznej kompilacji aplikacji, w tym podmiany tej samej wersji.

Zależności bezpośrednie i opcjonalne korzystają z tego samego nadpisania co zależności przechodnie. Nadpisania wersji z rejestru również są zachowywane. Pliki binarne specyficzne dla platformy są instalowane w docelowym środowisku; drzewo `node_modules` z macOS nigdy nie jest kopiowane na system Linux. Po opublikowaniu zależności w npm zaktualizuj jej wersję oraz plik blokady, usuń lokalne nadpisanie archiwum i przed wdrożeniem zweryfikuj czystą instalację.

### Weryfikacja zależności z rejestru {#promoting-a-dependency-from-npm}

W przypadku skoordynowanego wydania Xec lub Kysera porównaj każdą dokładną wersję z zapisanym przez wydawcę skrótem SHA-512. Zaakceptowane przesłanie, tag dystrybucyjny oraz archiwum gotowe do pobrania mogą stać się widoczne w różnym czasie. Pobierz pakiet po nazwie i dokładnej wersji z nowej pamięci podręcznej, aby użyć tego samego indeksu co podczas instalacji. Jeśli ten odczyt zwróci `ETARGET` po zaakceptowaniu przesłania przez npm, zachowaj pierwotne potwierdzenie i ponów odczyt wraz z aktualizacją indeksu rejestru.

```sh
registry='https://registry.omnitron.dev/'
package='@xec-sh/core@0.13.3'
scratch=$(mktemp -d)
npm view "$package" dist.integrity --registry="$registry" --prefer-online
npm pack "$package" --registry="$registry" --ignore-scripts --cache "$scratch/cache" --pack-destination "$scratch"
printf 'sha512-%s\n' "$(openssl dgst -sha512 -binary "$scratch"/*.tgz | openssl base64 -A)"
```

Porównaj skrót SHA-512 pobranych bajtów jednocześnie z wartością integralności z rejestru i z potwierdzeniem przygotowania. Gdy cała partia będzie zgodna, zaktualizuj wspólnie manifesty i plik blokady. Każdy wyjątek od minimalnego wieku wydania ogranicz do dokładnej, zweryfikowanej wersji pakietu. Uruchom dwie kompilacje z osobnych czystych kopii roboczych z użyciem tego samego pliku wykonywalnego Node, tej samej wersji pnpm oraz tego samego celu. Porównaj środowisko uruchomieniowe, archiwa aplikacji oraz zasoby statyczne, a następnie przetestuj dopuszczenie wynikowych archiwów względem docelowego środowiska uruchomieniowego. Aktywne rejestracje wydań nadal odnoszą się do swoich pierwotnych skrótów.

### Śledzenie zdalnego transferu {#following-a-remote-transfer}

Otwórz sekcję **Wdrożenia** w obszarze roboczym projektu lub uruchom `omnitron --json stack progress <project> [stack]`. Każde zdalne uruchomienie stosu przypisuje jeden identyfikator operacji do aprowizacji i dostarczania na wszystkich jego węzłach. Rozwiń **Szczegóły transferu**, aby skopiować ten identyfikator, znacznik czasu lub wybrane wydanie. Dwa stosy współdzielące host i nazwę aplikacji mają odrębne obserwacje. Najnowszy raport dla każdego stosu, węzła i aplikacji jest przechowywany w pamięci kontrolera. Starszy kontroler może zwracać raporty bez tożsamości obszaru roboczego. Console udostępnia je za jawną kontrolką. Użyj sekcji **Audyt** dla zapisanych uruchomień oraz **Wydania** dla dowodów na to, który artefakt załadował proces.

## Walidacja połączonych kopii źródeł {#validate-linked-source-checkouts}

Aplikacje deweloperskie mogą współdzielić sąsiednią kopię roboczą Omnitron. Narzędzie budujące wydania odtwarza ten względny układ za pomocą czystych klonów przypiętych commitów. Narzędzia aplikacyjne mogą korzystać z tej samej walidacji poprzez przeznaczony wyłącznie dla Node punkt wejścia `@omnitron-dev/omnitron/source-layout`:

```typescript
import { readLinkLayout, planBuildRoot } from '@omnitron-dev/omnitron/source-layout';

const layout = readLinkLayout(lockfileText);
if ('refusal' in layout) throw new Error(layout.refusal);
const plan = planBuildRoot(buildRoot, projectRoot, layout);
if ('refusal' in plan) throw new Error(plan.refusal);
```

Planer odrzuca wiele zewnętrznych katalogów głównych źródeł, cele niebędące częścią obszaru roboczego oraz układy wychodzące na zewnątrz odizolowanego katalogu kompilacji. Narzędzia muszą również sprawdzać, czy zainstalowane dowiązania i manifesty pakietów istnieją. Opublikowane zależności nie wymagają układu z sąsiednią kopią źródeł. Nie zastępuj tej walidacji dopuszczalną liczbą dowiązań: dodanie modułu frameworka nie zmienia tego, czy układ jest odtwarzalny.

## Zweryfikuj wdrożony system {#verify-the-deployed-system}

Atestacja rejestruje wyniki pomiarów sond dla danego wydania na wskazanym stosie.
Sama poprawna kompilacja nie dowodzi, że wdrożona aplikacja działa prawidłowo.

```bash
omnitron release attest <release-id> --stack test --on-node
```

Flaga `--on-node` przygotowuje na węźle stosu własne sondy wydania i uruchamia je
w ramach jego dzierżawy wdrożeniowej. Projekt dostarcza własną implementację sond.
Demon zapisuje wyniki oraz pochodzenie źródeł sond.

Aby zamiast tego przesłać wcześniej zebrany wynik:

```bash
omnitron release attest <release-id> --stack test --from result.json
```

Użyj jednego trybu wejścia: `--on-node` lub `--from`. Demon sprawdza aktualność
atestacji względem historii wdrożeń. Zarejestrowane niepowodzenie sondy pozostaje
niepowodzeniem; zapisanie wyniku nie zmienia go w zaliczoną bramkę.

## Przenieś wydanie między maszynami {#move-a-release-between-machines}

Skonfiguruj opcję `releaseStore` w konfiguracji demona, a jej dane uwierzytelniające
przechowuj w skarbcu. Polecenia transferu korzystają z magazynu artefaktów:

```bash
omnitron release push <release-id>
omnitron release pull <release-id>
```

Pobranie sprawdza otrzymane wydanie przed udostępnieniem go lokalnie.
Parametr `--root <dir>` zmienia lokalny katalog główny wydań. Polecenie `push --repair`
zapisuje obiekty na nowo w przypadku wykrycia uszkodzenia magazynu; jest to jawna
operacja naprawcza.

### Prywatne S3 na węźle budowania {#private-s3-on-a-build-node}

Jeden zasobnik S3 może obsługiwać węzły budowania na różnych maszynach. Jeśli węzły budowania mogą łączyć się z nim bezpośrednio, użyj jego punktu końcowego HTTPS. W przypadku usługi MinIO powiązanej z interfejsem pętli zwrotnej skonfiguruj węzeł budowania na hoście magazynu z użyciem jej lokalnego punktu końcowego. Na pozostałych węzłach budowania dodaj w konfiguracji demona trasę SSH do tego samego zasobnika. Omnitron używa Xec do otwierania prywatnego gniazda przekierowania dla każdego transferu. Interfejs CLI, zadania budowania oraz Console korzystają z tej samej konfiguracji.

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

Konto usługowe SSH potrzebuje wyłącznie przekierowania lokalnego do zadeklarowanego numerycznego adresu pętli zwrotnej i portu. Ogranicz jego klucz do tego miejsca docelowego. Pozostaw wyłączone sesje powłoki, przekierowanie agenta, terminale PTY oraz przekierowanie zdalne. Zaszyfrowany klucz prywatny może wskazywać wpis w skarbcu za pomocą pola `ssh.passphrase`. Przed włączeniem trasy zweryfikuj odcisk palca serwera SSH podczas rejestracji węzła lub innym zaufanym kanałem. Klucz S3 kontroluje dostęp niezależnie. Ogranicz uprawnienia konta z prawem zapisu do obiektów jego projektu, a kontom z prawem odczytu przyznaj wyłącznie dostęp potrzebny do pobierania zweryfikowanych wydań.

Uruchom `omnitron release preflight` lub otwórz **Releases → Build a release**, aby zobaczyć skonfigurowane miejsce docelowe. Ta kontrola odczytuje konfigurację. Potwierdź faktyczne dostarczenie, publikując sprawdzone wydanie, pobierając je na innym hoście i porównując sumę SHA-256 indeksu. Zamknięta trasa SSH przerywa transfer. Powtórzenie operacji sprawdza indeks S3. Punkty końcowe pętli zwrotnej na różnych maszynach wskazują odrębne usługi, chyba że skonfigurowano trasę. Zaktualizuj wszystkich uczestniczących klientów przed wprowadzeniem opcjonalnej konfiguracji SSH lub zapisywaniem indeksów formatu 2 we współdzielonym zasobniku.

Dla współdzielonego magazynu wydaj niezależne dane uwierzytelniające z prawem zapisu dla prefiksu każdego projektu oraz dane uwierzytelniające tylko do odczytu dla jego odbiorców. Przyznaj kontom z prawem zapisu warunkowe operacje PUT i GET na obiektach ich projektu. Tożsamość administracyjną przechowuj na hoście magazynu. Zweryfikuj dostęp przy użyciu syntetycznego wydania przed przypisaniem profilu roboczego. Konto tylko do odczytu nie może mieć możliwości zapisu, węzeł budowania nie może zapisać danych w prefiksie innego projektu, a anonimowe żądanie GET dla znanego indeksu musi się nie powieść. Porównaj rzeczywisty skrót indeksu oraz bajty archiwum po pobraniu na każdym uczestniczącym hoście i po przerwanym transferze.

Konto OpenSSH przeznaczone wyłącznie do przekierowania może używać ustawień `AuthenticationMethods publickey`, `AllowTcpForwarding local`, `PermitOpen 127.0.0.1:<s3-port>` oraz `MaxSessions 0`. Wyłącz dla tego konta przekierowanie gniazd Unix i przekierowanie zwrotne, przekierowanie agenta, X11 oraz alokację PTY. Wydaj osobny klucz dla każdego węzła i spraw, aby autoryzowane klucze publiczne były możliwe do odczytania przez to konto. Potwierdź efektywną politykę `sshd -T -C` i przetestuj zarówno dozwolone, jak i odrzucane miejsce docelowe. Przechowuj dane uwierzytelniające SSH i S3 w skarbcach odpowiednich węzłów.

Sprawdź wsparcie bezpieczeństwa serwera S3 oraz jego zgodność z zapisami warunkowymi. Zarchiwizowany obraz MinIO Community z września 2025 r. akceptuje sfałszowane zapisy z niepodpisanymi stopkami (unsigned-trailer) w warunkach opisanych w komunikacie dostawcy. Izolowany zasobnik i sieć prywatna nie weryfikują podpisu żądania. [Biuletyn bezpieczeństwa MinIO](https://github.com/minio/minio/security/advisories/GHSA-hv4r-mvr4-25vw)

## Zachowaj artefakty do odzyskiwania {#retain-recoverable-artifacts}

```bash
omnitron release prune --keep 5
```

Bez flagi `--yes` operacja prune raportuje, co zostałoby usunięte.
Zastosowane czyszczenie chroni wydania wskazane w najnowszych rekordach wdrożeń.
Jeśli ta historia jest niedostępna lub zarejestrowane wydanie nie ma tożsamości,
standardowe czyszczenie w trybie stosowania zmian odmawia wykonania. Ta ochrona nie
atestuje bieżącej tożsamości procesu; jawnie zachowuj artefakty odzyskiwania i
zbadaj wdrożenia wykonane poza standardowym kanałem przed ich usunięciem.

Zachowanie artefaktu to tylko jedna część odzyskiwania. Poprzednia wersja aplikacji
musi nadal być zgodna z bieżącym schematem. Zobacz
[Gotowość produkcyjna](../deployment/production-readiness.md).

## Integracja z narzędziami projektu {#project-tool-integration}

Sondy specyficzne dla aplikacji oraz narzędzia do obsługi kont należą do
repozytorium aplikacji. Omnitron zapewnia transport do węzłów, koordynację
wdrożeń oraz adresy kontenerów.

Środowisko kontenerów korzysta ze zmiennych `<PROJECT>_PG_CONTAINER`,
`<PROJECT>_REDIS_CONTAINER` oraz `<PROJECT>_GATEWAY_CONTAINER`. Przestrzeń nazw
pochodzi od zarejestrowanej nazwy projektu, zapisanej wielkimi literami, ze znakami
interpunkcyjnymi zastąpionymi podkreśleniami. Wartości używają rzeczywistego
prefiksu kontenerów stosu. Projekt o nazwie `sample` otrzymuje zatem zmienną
`SAMPLE_PG_CONTAINER`, nawet jeśli jego kontenery korzystają z niestandardowego
prefiksu.

Ten kontrakt pozwala zachować prywatną aplikację jako środowisko testów
integracyjnych bez włączania jej tożsamości do samego frameworka.

Narzędzia TypeScript po stronie operatora mogą importować `createDaemonClient`,
`ExecutionService`, `RemoteDeployer`, `buildBundle`, `archiveBundle` oraz
`StackInfrastructureManager` z modułu `@omnitron-dev/omnitron/operations`.
Jest to punkt wejścia dla serwera i CLI: nie dołączaj go do pakietów
przeglądarkowych i pozwól demonowi przechowywać dane uwierzytelniające transportu
w swoim skarbcu. Standardowe potoki CLI i Console pozostają interfejsem do
uruchamiania i śledzenia wdrożeń.

### Zweryfikuj potwierdzenie wdrożenia {#deployment-target}

Pipeline może zakończyć się powodzeniem już po przygotowaniu kompilacji. Aby ustalić,
czy aktywował również docelową aplikację, sprawdź osobno zapisany cel oraz
potwierdzenie wykonania. Funkcje pomocnicze z modułu
`@omnitron-dev/omnitron/deployment-target` odpowiadają na trzy pytania.

| Pytanie | Sprawdzenie |
| --- | --- |
| Czy to zamierzona trasa? | `registeredDeploymentTarget` odczytuje `OMNITRON_DEPLOYMENT_TARGET` z jednego bezwarunkowego kroku Xec bez ponowień i zależności. Cel wiąże projekt, stos, identyfikator węzła, commit operatora, rewizję oraz skrót artefaktu. Węzeł musi odpowiadać temu krokowi. |
| Czy było to przejrzane żądanie? | `matchesDeploymentRequest` porównuje identyfikatory uruchomienia i obiektu Pipeline, oczekiwaną rewizję definicji, cel oraz opcjonalny skrót przeglądu. Uruchomienie sparametryzowane nie może zostać zakwalifikowane. |
| Czy zgłoszono aktywację? | `deploymentConfirmed` wymaga powodzenia uruchomienia i pojedynczego kroku Xec, kodu wyjścia zero oraz końcowej linii JSON zawierającej wyłącznie `status: "confirmed"` i pasujące pole `deployment`. |

Użyj `checkedDeploymentCatalog` dla dwóch pierwszych wyników wyszukiwania w
określonym zakresie. Odrzuca niepowiązane wiersze ze starszych kontrolerów, które
ignorują zakres. Zapisana trasa nie nadaje żadnych uprawnień. Aby sprawdzić
bieżący stan procesu, zapoznaj się z opisem
[działającego wydania](#understand-what-is-built-and-what-is-running).

## Wykaz poleceń {#command-reference}

| Polecenie | Przeznaczenie |
| --- | --- |
| `omnitron release build <project>` | Budowanie przypiętych commitów projektu i środowiska uruchomieniowego |
| `omnitron release list` | Wyświetlanie listy artefaktów kontrolera i zarejestrowanej historii wdrożeń |
| `omnitron release status <project>` | Obserwowanie rozmieszczenia stosu, stanu procesu oraz osobnej historii wdrożeń |
| `omnitron release show <id>` | Inspekcja commitów, bramek i artefaktów |
| `omnitron release attest <id>` | Rejestrowanie wyników sond dla stosu |
| `omnitron release push <id>` | Wysyłanie do skonfigurowanego magazynu artefaktów |
| `omnitron release pull <id>` | Pobieranie i weryfikacja zapisanego wydania |
| `omnitron release prune` | Podgląd lub zastosowanie zasad retencji |

Użyj flagi `--help` przy dowolnym poleceniu, aby zobaczyć pełny zestaw jego opcji.

## Przygotowanie bez uszkadzania działającego wydania {#prepare-without-damaging-the-running-release}

Zdalna instalacja aplikacji korzysta z osobnego katalogu identyfikowanego przez
wersję pakietu i skrót artefaktu. Ponowna instalacja danej wersji pakietu nie
czyści aktualnie działającego katalogu. Nieudany transfer, weryfikacja archiwum
lub kontrola środowiska docelowego pozostawiają istniejące pliki aplikacji na
miejscu. Zweryfikowane wydania nigdy nie instalują pakietów po dostarczeniu.
Jawna, starsza ścieżka paczki deweloperskiej ma osobne kontrole instalacji
i silnika; nie stanowi rozwiązania awaryjnego dla odrzuconego zweryfikowanego
wydania.

Potwierdzenie instalacji zapisuje niezmienione SDK i ładunek aplikacji,
tożsamości producenta i odbiorcy, dokładny cel wykonania oraz powiązanie
z fizycznym właścicielem. Ponowne użycie potwierdzenia innego właściciela
jest odrzucane nawet wtedy, gdy bajty jego SDK są zgodne. Etap przygotowania
nie ewaluuje modułu aplikacji. Zainstalowany wpis musi przejść weryfikację
potwierdzenia przed inspekcją startową lub wykonaniem skryptu; brakujące albo
zmodyfikowane potwierdzenie nie może po cichu przekształcić go w aplikację
deweloperską.

Na każdym węźle wszystkie wybrane artefakty muszą zostać pomyślnie zainstalowane i zmigrowane przed opublikowaniem nowych definicji startowych. Jeśli choć jedno przygotowanie zakończy się niepowodzeniem, żaden kandydat na tym węźle nie zostanie aktywowany. Wcześniejsze udane migracje mogą już być zatwierdzone: nie jest to transakcja obejmująca bazy danych aplikacji. Stosuj wstecznie kompatybilne zmiany schematu oraz zweryfikowane kopie zapasowe baz danych.

Publikacja zachowuje definicje aplikacji spoza wybranego wdrożenia, aktualizuje ścieżki wydań w jawnym kontrakcie aktualizacji hosta, zachowując jego hooki, i zapisuje prywatne pliki startowe przez atomową podmianę plików. Prywatna migawka rejestracji na węźle pozwala przywrócić poprzednią konfigurację po błędzie publikacji lub rejestracji. Publikacja obejmująca wiele plików może zostać przerwana; kontrola wstępna aktualizacji hosta odrzuca niespójną konfigurację. Samo przywrócenie konfiguracji nie dowodzi jeszcze wycofania działających procesów — sprawdź stan działania aplikacji i wynik wdrożenia.

### Budowanie z wyprzedzeniem względem działającej kopii roboczej {#published-source}

Załóżmy, że czysta zarejestrowana kopia robocza musi pozostać na rewizji A,
podczas gdy jej opublikowana gałąź jest już gotowa na rewizję B. Dla pojedynczej
operacji `xec update stack-auto` umieść obiekt `publishedSource` w sekcji
`builder` w osobnej prywatnej polityce. Przyjmuje on dokładnie trzy pola.

| Pole | Wymagany dowód |
| --- | --- |
| `localCommit` | Pełny skrót SHA rewizji A. Aktywna gałąź, jej lokalna referencja gałęzi oraz HEAD muszą być zgodne. |
| `commit` | Pełny skrót SHA rewizji B — innego commita będącego potomkiem A. Lokalna referencja śledząca gałąź zdalną oraz gałąź ogłaszana przez repozytorium zdalne muszą wskazywać na B. |
| `remoteSha256` | Zapisany małymi literami skrót SHA-256 zatwierdzonego adresu URL pobierania, bez końcowego znaku nowej linii. Repozytorium zdalne musi mieć jeden adres URL pobierania i jeden identyczny adres URL wypychania. |

Wydawca buduje czystą migawkę ze zweryfikowanej referencji śledzącej,
pozostawiając zarejestrowaną kopię roboczą i jej zależności bez zmian. Zmiana
którejkolwiek z rewizji lub repozytorium zdalnego przed wysłaniem blokuje
aktualizację. Zachowaj tę samą politykę podczas przeglądu, przygotowania,
aktywacji i uzgadniania po utraconej odpowiedzi. Późniejsza zmiana gałęzi nie
pozwala stwierdzić, czy wysłana operacja została wykonana. Przed podjęciem
kolejnej decyzji sprawdź jej potwierdzenie.

Ten tryb wyklucza `--watch`. Pomiń `publishedSource`, aby śledzić lokalną
gałąź. W przypadku przekazania backendu osobno zweryfikuj wszelkie
[historyczne potwierdzenia montowania](./backend-handoff.md#historical-mounts).

### Przygotowanie bramy, gdy stara witryna obsługuje ruch {#prepare-gateway}

W przypadku bramy bezpośredniej zażądaj stagingu podczas **pierwszego**
dostarczenia Files. Ze zbudowanej kopii roboczej kontrolera z przejrzaną
polityką aplikacji zatrzymaj proces na etapie przygotowania, aby sprawdzić
wynik przed przełączeniem.

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --stage-direct-gateway
```

Etap przygotowania weryfikuje drzewo kandydujące, podczas gdy pierwotna witryna
nadal działa. Istniejące przygotowanie zachowuje swoje pierwotne dane wejściowe.
Podczas aktywacji przejście `preserve` sprawdza działającą infrastrukturę oraz
przejrzane drzewa źródłowe i docelowe. Powrót sprawdza także wybraną generację.

Jeśli wydanie zmienia jeden istniejący moduł OpenResty, obie strony muszą
obsługiwać flagę `--stage-gateway-lua`. Dołącz ją obok `--stage-direct-gateway`
przy pierwszym przygotowaniu. W zamontowanym drzewie może się zmienić tylko
jeden zwykły plik `lua/<name>.lua` o uprawnieniach `0644`. Katalog musi
pozostać zamontowany tylko do odczytu w tym samym kontenerze bramy.

Podczas utrzymywanego zatrzymania odbiorca weryfikuje zamontowane bajty, testuje
konfigurację i po udanej walidacji zezwala na jedno przeładowanie. Musi
zaobserwować stabilne nowe procesy robocze pod tym samym procesem głównym.
Jeśli brakuje odpowiedzi lub procesy robocze odbiegają od oczekiwanego stanu,
zachowaj obie kompilacje, zapis zatrzymania oraz dziennik odbiorcy. Uzgodnij
operację przed podjęciem kolejnego działania. Nie powtarzaj przeładowania.

Jeśli przesłanie danych dla bramy bezpośredniej zostanie odrzucone przed
publikacją, odbierające CLI kończy działanie kodem `GATEWAY_UPLOAD_REFUSED`
i zachowuje dziennik odbiorcy bez modyfikowania aktywnego selektora ani
działających aplikacji. Kontroler i odbierające CLI mogą przejrzeć pojedynczą
ponowną próbę obejmującą wyłącznie pliki statyczne:

```bash
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --review-installation <attempt-id>
pnpm exec xec update stack-auto /private/operator/policy.json --until prepare --retry-installation <review-digest>
```

Pomiń `--stage-direct-gateway` oraz `--stage-gateway-lua` podczas przeglądu
i ponownej próby; Xec odzyskuje pierwotne dane wejściowe stagingu z dziennika
przygotowania. Przegląd weryfikuje pierwotne żądanie, oba zainstalowane drzewa
aplikacji u odbiorcy, aktywny selektor oraz dowód odrzucenia (protokół 1
sprawdza pojedyncze, nienaruszone, odrzucone przesłanie o zgodnym rozmiarze
archiwum i skrócie SHA-256; protokół 2 weryfikuje typowaną pieczęć
odrzucenia). Ponowna próba umieszcza w stagingu wyłącznie drzewo statyczne bez
ponownej instalacji aplikacji, przełączania selektora ani przeładowywania bramy.

Dla stosu z lokalnego drzewa roboczego z zachowanymi kontenerami zobacz
[`omnitron stack reload-gateway`](./cli.md#reload-local-gateway), aby przejrzeć
i poświadczyć jedną lokalną zmianę `lua/*.lua` względem commitów Git oraz plików
zamontowanych w działającym kontenerze.

Polecenie `omnitron fleet publish-assets` osobno zachowuje niezmienne zasoby
publiczne. Wybierz jeden identyfikator węzła lub `--local` i podaj `--request`
z właścicielem oraz przypiętymi wykazami źródeł. Potwierdzenie informuje
o plikach dodanych i ponownie wykorzystanych. Dzięki temu starsze chunki
z hashem mogą pozostać dostępne dla przeglądarek podczas przełączenia.

Protokół wdrożeniowy używa ukrytych poleceń odbiorcy uruchamianych na
przypisanym koncie usługi z prywatnymi deskryptorami archiwów o uprawnieniach
`0600` (`O_CREAT|O_EXCL|O_NOFOLLOW`, limit 512 MiB) oraz kontrolami tożsamości
deskryptora przed publikacją: `omnitron fleet verify-published` weryfikuje oba
zainstalowane drzewa aplikacji i dowód właściciela, `omnitron fleet probe-static`
sprawdza konto usługi i prywatny katalog blokad, `omnitron fleet receive-static`
strumieniowo odbiera i waliduje archiwum przez stdin,
`omnitron fleet review-static` sprawdza dowód odrzucenia w trybie tylko do
odczytu, `omnitron fleet select-static` sprawdza lub przełącza selektor
bezpośredni, a `omnitron fleet gateway-operation` obsługuje zatwierdzoną
publikację. Zamiast wywoływać te polecenia robocze ręcznie, uruchamiaj
przejrzany przepływ wdrożeniowy. Zobacz
[przewodnik aktualizacji hosta](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/HOST-UPGRADES.md).

### Weryfikacja następnego uruchomienia demona {#verify-daemon-startup}

Przed kontrolowaną aktualizacją demona Omnitron porównuje bieżący wykaz obsługiwanych usług z konfiguracją, którą nowo uruchomiony demon wczytałby z dysku. Brakujące aplikacje lub nieaktualne ścieżki wydań powodują niepowodzenie kontroli wstępnej jeszcze przed zatrzymaniem demona. Rzeczywisty plik wykonywalny Node forkowanego demona jest przechwytywany i ponownie używany podczas kontrolowanego restartu bez zmiany globalnego dowiązania Node na hoście. Aktualizacje systemd zachowują przechwycone powiązanie środowiska uruchomieniowego jednostki. Po przywróceniu muszą zakończyć się powodzeniem kontrole stanu działania poszczególnych aplikacji.

Nowe węzły bez środowiska uruchomieniowego domyślnie używają Node 22.23.4. Istniejące środowiska uruchomieniowe nie są globalnie zastępowane przez wdrożenie. Sprawdź kompatybilność silnika aplikacji i użyj jawnie zawężonej konfiguracji środowiska uruchomieniowego lub nadzorcy procesów podczas aktualizacji hosta, na którym działa inne oprogramowanie.
