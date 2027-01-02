---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Zastępowanie backendu"
description: "Zastąp płaszczyznę sterowania, podczas gdy rezydentny właściciel utrzymuje procesy aplikacji."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "f3384906f76d4bd8"
---

# Zastępowanie backendu {#backend-replacement}

Wykonanie rezydentne oddziela backend od procesu, który jest właścicielem aplikacji. `omnitron backend upgrade` zastępuje backend, podczas gdy rezydentny właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory i przechwytywanie logów na dysku. Żądania z CLI i Console są na czas zastępowania wstrzymywane, a po nim połączenie jest wznawiane; nie jest to nieprzerwana dostępność płaszczyzny sterowania.

Wykonanie rezydentne jest opcjonalne (opt-in) w systemach POSIX. Obsługuje tryb nienadzorowany oraz osobne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ z pojedynczą usługą jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Wizualne wprowadzenie do pojęć właściciela, strażnika, topologii węzłów oraz
terminologii Console znajdziesz w [przewodniku po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Granica działania |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zapisanych stosów | `runtime update prepare` / `apply` | Obejmuje przegląd pełnego planu lokalnego i może zrestartować wymienione w nim aplikacje; zobacz [lokalne aktualizacje środowiska wykonawczego](./cli.md#local-runtime-updates). |
| Zastąpienie lokalnego rezydentnego backendu | `backend upgrade <sealed-dist>` przez jego lokalnego nadzorcę | Zachowuje właściciela i procesy aplikacji. Flota nie może aktualizować własnego kontrolera inicjującego. |
| Zastąpienie zdalnych nadzorowanych backendów | `fleet rollout` lub w Console **Węzły → Aktualizacje nadzorowanych backendów** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe pokwitowanie dla CLI i Console. |
| Inicjalizacja starszego niezależnego strażnika | Natywne `backend guardian prepare` i poddane przeglądowi `apply` | Osobne, zweryfikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Zastąpienie pakietu obszaru roboczego sprzężonego hosta | `fleet upgrade` lub w Console **Zaawansowane · aktualizacje pakietów źródłowych obszaru roboczego** | Wykorzystuje starszy kontrakt host/aplikacja i może zrestartować aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki nadzorowanego backendu. |

Pierwsze przejście ze sprzężonego demona do niezależnego właściciela nadal wymaga
okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie
przenoszą własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska wykonawczego stan zdrowia każdej aplikacji zapisany przez `prepare` pozostaje
dolną granicą akceptacji podczas `apply` i końcowej akceptacji; weryfikacja artefaktów
środowiska wykonawczego do wycofania odbywa się równolegle z przeglądami SDK konsumenta i obserwatorów źródeł, dzięki czemu
zachowane artefakty pozostają zweryfikowane bez serializacji inspekcji. Ponowne sprawdzenie wykazujące gorszy stan zdrowia
odrzuca aktualizację przed dopuszczeniem lub zmianami procesów i pozostawia poddany przeglądowi
plan w stanie nienaruszonym. Sama poprawa stanu zdrowia nie zmienia skrótu przeglądu. Sprawdzenia generacji,
konfiguracji, ról środowiska wykonawczego i infrastruktury nadal obowiązują; rotacja
workera może nadal unieważnić poddaną przeglądowi generację lub inwentarz.

Końcowa akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwatory źródeł, zachowane
uruchomienia, Console oraz natywną infrastrukturę w ramach jednego limitu czasu obserwacji.
Przejściowy stan gotowości startowej różni się od konfliktu własności i nieznanego
wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzone pokwitowanie; użyj
`runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego obsługującego kandydata
bez kolejnego restartu. Decyzję dotyczącą odzyskiwania oraz polecenia opisano w sekcji
[lokalne aktualizacje środowiska wykonawczego](./cli.md#local-runtime-updates).

Instalacja natywnej usługi kończy się, zanim RPC backendu będzie gotowe. Podczas
poddanej przeglądowi obserwacji uruchamiania polecenie `status` w formacie JSON zgłasza `DAEMON_UNAVAILABLE` oraz
ustrukturyzowany stan nieobecności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy
pozostają w stanie oczekiwania w ramach wspólnego limitu czasu; nieznane błędy transportu i
konflikty tożsamości przerywają akceptację. Brak RPC nigdy nie jest traktowany jako sukces
ani zgoda na uruchomienie kolejnego właściciela.

Na bieżącej gałęzi `main` zimny start odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia
co jawne polecenia CLI. Poddany przeglądowi plan wybiera docelowe Console
dla aktualizacji oraz dokładnie poprzednie Console do przywrócenia, również wtedy, gdy
tymczasowy backend odzyskiwania ma inną wersję. Wcześniej wyłączone Console
pozostaje wyłączone. Aktualizacja środowiska wykonawczego obserwuje ten wynik zamiast uruchamiać
konkurencyjne polecenie `webapp start`. Ciepłe przekazania backendu zachowują działające Console.
Gdy odzyskiwanie wymaga zasobów Console z innego wydania, mechanizm zimnego startu
musi deklarować `coldConsoleProtocol: 1`. Odzyskiwanie weryfikuje tę możliwość oraz
zachowany artefakt Console przed zatrzymaniem kandydata; starszy, nieobsługiwany
mechanizm startowy pozostawia pokwitowanie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. `xec update local-stage`
buduje i instaluje zapieczętowane CLI naprawcze bez jego wybierania i bez wymagania działającego
backendu. To CLI może odzyskać starsze dokładne pokwitowanie bez aktywowania własnego środowiska wykonawczego. W systemie
macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego i nieprzejętego
właściciela kandydata, jego strażnika, wybrany artefakt oraz natywne dowody dotyczące procesów.
Zapisuje tego wycofywanego właściciela przed zatrzymaniem jego usług, a następnie wykonuje
przywracanie według pierwotnego planu. Działający backend, aplikacja, worker, oczekująca
operacja lub nieznana tożsamość procesu powodują odrzucenie tej ścieżki. Pokwitowanie nigdy nie jest
edytowane ręcznie, a standardowe kontrole odzyskiwania działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym pokwitowaniem przez cały proces
zastępowania i przywracania backendu. Harmonogramy są wznawiane po utrwaleniu końcowego
pokwitowania, bez osobnego powiadomienia o zwolnieniu. Nieznane operacje kopii zapasowych
zachowują swoje rezerwacje zasobów; zakończona aktualizacja środowiska wykonawczego ich nie rozwiązuje.

Zweryfikuj, czy używane narzędzie aktualizacji implementuje ten kontrakt, oraz sprawdź
niezależnie obserwowane role środowiska wykonawczego;
samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany
backend deklaruje wymagane kontrakty właściciela, a właściciel ogłasza
kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą
intencję stosu, bariery dopuszczenia i potwierdzone zakończenie procesów.
Zatrzymanie stosu i dopuszczenie uruchomienia obejmują ten sam pełny prefiks stosu, w tym
zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Mechanizm obserwacji i odzyskiwanie nie mogą zrestartować
takiej aplikacji, dopóki jej nadrzędny stos jest objęty barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla zakresu
`{ project, stack, application? }`. Prywatne operacje Netron
`inspectExecution`, `stopExecution` i `enableExecution` wiążą zatrzymanie aplikacji
z jej generacją uruchomienia oraz rewizją nadrzędnego stosu. Bariera podrzędna przetrwa
restart właściciela; ponowne włączenie elementu nadrzędnego nie może jej wyczyścić. Wznowienie elementu podrzędnego wymaga
podania jego zaobserwowanej rewizji intencji. Odzyskiwanie zainstalowanego stosu odrzuca osobno
objęty barierą element podrzędny przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed zmianami RPC
lub stanu odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal
kontroluje bieżące wykonanie bez zatwierdzania tej trwałej bariery podrzędnej; nie wolno
jej używać do gwarantowania wykluczenia po odzyskiwaniu podczas rozruchu. Nie istnieje również selektor w Console ani
CLI służący do przełączania pojedynczej aplikacji między jej drzewem roboczym a wydaniem.
Aktywacja tego kontraktu wymaga przejścia właściciela, niezależnie od aktualizacji backendu.
Przed obniżeniem wersji właściciela jawnie uzgodnij bariery podrzędne: starszy właściciel
ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu
uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy
jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska.
Właściciel weryfikuje bieżącą rewizję elementu nadrzędnego, każdą zachowaną generację oraz
brak aktywnych uchwytów procesów. Unieważnia nieaktualne obserwatory źródeł i wycofuje
wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań,
infrastruktura i inne stosy pozostają nienaruszone. Zatrzymanie i uzgodnienie współdzielą
jedną granicę aktywnego wykonania; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza swój istniejący wybór wydania w SQLite za trwałą
barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub awaria obserwatora pozostawiają stos objęty barierą
do inspekcji oraz jawnego ponowienia lub wycofania. Automatyczny rozruch/wznowienie nigdy nie
wycofuje zachowanych rejestracji. Ten kontrakt jest opcjonalny dla przekazania backendu;
starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę
grafu, zanim kontroler zmieni wybór. Aktualizacja samego właściciela
nadal wymaga okna serwisowego dla aplikacji. Zobacz
[zmianę aplikacji w lokalnym stosie](./releases.md#changing-a-local-stacks-applications).

Uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check` przed
zaplanowaniem aktywacji. Sprawdza ono tożsamość i kontrakty właściciela wybranej instancji
przed delegowaniem zadania do strażnika lub opróżnieniem backendu. Kontrola uruchamia się
ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego
właściciela przed przejęciem sterowania. Starszy właściciel bez deklaracji możliwości
nie może spełnić nowego wymagania. Niezgodność wersji również jest odrzucana; wyższy
numer wersji nie jest uznawany za zgodny wstecznie.

`backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola
oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego
właściciel nie ogłosił żadnego z nich. `handoffSupported: true` opisuje mechanizm przekazania,
a nie zgodność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu,
utrzymaj bieżący backend w działaniu i przygotuj kontrolowane przejście właściciela wraz z
inwentarzem aplikacji, budżetami gotowości i planem wycofania. Nigdy nie obchodź odrzucenia
poprzez podmienianie aktywnych plików ani zmianę ogłaszanej możliwości.

Kontrola wstępna kandydata ma 30-sekundowy limit czasu. Niepowodzenia zachowują ustrukturyzowany
kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska wykonawczego, PID procesu potomnego, czasem trwania, ostatnią
zgłoszoną fazą ładowania, kodem wyjścia i ograniczonym wyjściem stderr. Dane JSON z CLI zachowują te same
szczegóły błędów przekazywane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny:
dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą
`not-reported` oznacza, że nie otrzymano żadnej prawidłowej informacji o postępie; nie wskazuje ono konkretnej
przyczyny ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga obsługi `backendHandoffReviewProtocol: 1` po stronie działającego backendu
i jego strażnika. `--check --json` zwraca dopuszczenie tylko do odczytu zawierające
tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych.
Może ono sprawdzić znaną własną kopię zapasową, gdy odzyskiwanie ma status `pending`; nie
publikuje certyfikatu gotowości, nie anuluje zadań ani nie autoryzuje wycofania. Nieznane
wyniki, operacje przywracania oraz obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje świeże
dopuszczenie w ramach tego samego wywołania. Osobne `--check` to inspekcja, a nie zapisana
zgoda. Plany floty i local-sync zachowują poddane przeglądowi dopuszczenie między wywołaniami.

Zastosowanie dopuszczenia wykorzystuje sprawdzenia rewizji typu compare-and-set w dzienniku operacji
kopii zapasowych. Zakończona, poddana przeglądowi próba jest obserwowana bez ponawiania. Nowa
próba lub zmieniona aktywna rewizja wymaga nowego planu. Po opróżnieniu
kontroler zamraża swój punkt kontrolny i porównuje rejestr, efektywne definicje,
rozwiązane deklaracje infrastruktury i natywne identyfikatory, środowisko wykonania, uprawnienie
właściciela oraz inwentarz aplikacji z przeglądem.
Kandydat sprawdza natywną infrastrukturę względem dokładnie tego zamrożonego punktu kontrolnego
przed wycofaniem. Utracone potwierdzenie operacji prepare nie jest ponawiane: przed kontynuowaniem
sprawdź pierwotny bilet i punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom polecenie `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend jest bezpośrednim właścicielem swoich procesów roboczych. Takich działających procesów potomnych (fork) i wątków nie można przekazać innemu procesowi nadrzędnemu bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca demona starszego typu, zanim rozpocznie opróżnianie (drain) lub zatrzymywanie czegokolwiek.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz uruchomionych komponentów oraz poprzednią kompilację. Scal poniższy fragment z istniejącą konfiguracją demona; nie zastępuj jej ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz ścieżkę wystarczająco krótką dla gniazd Unix (najdłuższa wygenerowana ścieżka gniazda musi mieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach rozruchowych aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska wykonawczego. Rozruchowe procesy robocze aplikacji korzystają z zainstalowanego w niej adaptera Omnitron i jej instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu (punkty wejścia będące modułami klasowymi otrzymują również dokładnie ten załadowany konstruktor `RootModule` w wywołaniu `afterCreate(app, RootModule)`, a zaufani właściciele dołączają dedykowanych wykonawców pamięci masowej z jednorazowym przejęciem (single-claim) za pośrednictwem `@omnitron-dev/omnitron/storage-bootstrap`). Niekompatybilny lub brakujący adapter jest odrzucany z jawnym błędem.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnej kopii roboczej (checkout) lub katalogu przejściowym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające (freezer) kopiuje zainstalowane domknięcie zależności środowiska wykonawczego oraz bieżący plik wykonywalny Node do nowego drzewa katalogów należącego do konta instancji (kopiując numerowane pakiety z 4-krotną równoległością, zachowując przy tym plik binarny Node 22 i odmawiając scalenia z istniejącym katalogiem głównym), przepisuje dowiązania pakietów wewnątrz artefaktu oraz zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, nie aktualizuje pakietów ani nie wykonuje operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wybierają jawnie zbudowane pakiety przestrzeni roboczej (workspace); ich wersje muszą odpowiadać zainstalowanemu grafowi zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania zmian (rollback). Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w pliku `webapp/dist/index.html`; częściowy katalog `webapp` jest odrzucany. Pakiety bez interfejsu (headless) pomijają ten katalog. Dołącz frontend przed zapieczętowaniem, zamiast modyfikować już zainstalowany artefakt.

Podczas uruchamiania danego wydania używaj pliku wykonywalnego Node i interfejsu CLI pochodzących z tego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie do wycofania zmian (rollback) w stałym magazynie instancji przed opróżnieniem backendu. Każdy katalog jest adresowany pełnym skrótem SHA-256 w lokalizacji `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie weryfikowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db`, z wykorzystaniem istniejącego magazynu stanu demona i pełną trwałością SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego (launcher). Wyłączna dzierżawa instalacyjna (lease) zapobiega równoczesnemu działaniu procesów aktualizujących lub selektorów; dzierżawę po martwym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę aż do zakończenia inicjalizacji demona, eliminując wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji korzystaj ze stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego katalogu `OMNITRON_HOME` program uruchamiający (launcher) znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża on za wybranym wydaniem i używa własnego środowiska uruchomieniowego Node tego wydania. Zwykłe ścieżki uruchamiania w tle (detached) i na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niekompatybilny wybrany artefakt powoduje błąd — nigdy nie następuje niejawny powrót (fallback) do kopii roboczej źródeł.

Uruchamianie na pierwszym planie zwalnia dzierżawę instalacyjną po inicjalizacji, utrzymując działanie procesu demona. Program uruchamiający (launcher), który przekierowuje wykonanie do wybranego środowiska wykonawczego, czeka na zakończenie tego procesu i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchamianie w tle, uruchamianie zainstalowanego wydania na pierwszym planie oraz przekierowanie z innego środowiska wykonawczego, w tym zamykanie przez RPC i ponowne wywołanie wobec już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonawczy są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

Polecenie `install` wyłącznie kopiuje i weryfikuje. Polecenie `select` odrzuca działający backend lub działającego właściciela, niedokończoną aktywację oraz niekompatybilne przejście migracyjne. Dla działającej instalacji rezydentnej użyj polecenia `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania (handoff): zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Działający właściciel z istniejącymi aplikacjami nadal wymaga zwalidowanego odzyskiwania zamiast uzgadniania przy starcie.

Zamiar aktywacji jest trwale zapisywany przed wycofaniem starego backendu; selektor jest zatwierdzany dopiero po kontrolach publicznej gotowości i tożsamości aplikacji. Jeśli koordynator przestanie działać lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie powrotne (rollback) po potwierdzeniu nieobecności backendu i niezmienionego wykazu właściciela. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne za pośrednictwem stabilnego programu uruchamiającego (launcher). Po udanej aktywacji sprawdzone wydanie nadzorcze staje się punktem startowym odzyskiwania (recovery bootstrap); nieudane wydanie kandydujące nie może go zastąpić. Późniejsze wycofanie do starszej wersji zachowuje to sprawne wydanie nadzorcze.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem startowym jest baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowaj wydanie wybrane, powrotne (rollback) oraz wydanie programu uruchamiającego (launcher), a także każdy artefakt nadal używany przez właściciela lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela z jego oryginalnego artefaktu.

## Wymiana backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` weryfikuje zarówno artefakt kandydata, jak i artefakt wycofania bez opróżniania kolejki żądań.
Gdy obecna jest zachowana infrastruktura (w tym zachowane generacje bramek dla checkoutów projektów),
wymiana sprawdza przejęcie **zarówno** przez kandydata, jak i przez artefakt wycofania
jeszcze przed przekazaniem operacji istniejącemu procesowi guardian, a następnie ponownie względem zamrożonego
punktu kontrolnego przed wycofaniem starej instancji, rozróżniając odmowy dotyczące kontenerów i węzłów partnerskich za pomocą
typowanych kodów problemów (`inspection-unavailable`, `ownership-unverified`, `unhealthy`,
`probe-unverified`, `probe-pending`, `peer-unverified`, `peer-unhealthy`). Podczas
akceptacji po uruchomieniu dla niezmienionej, w pełni dopasowanej działającej alokacji
kod `probe-pending` (nieaktualna lub nieudana natywna sonda we wciąż sprawnej generacji)
odracza akceptację w ramach limitu czasu obserwacji zamiast powodować
natychmiastową awarię. Polecenie `omnitron backend select <sha256> --check`
obsługuje dodatkowo flagę `--check-return <selected-sha256>` (niekompatybilną z
`--schema-plan`), aby zweryfikować środowiska uruchomieniowe wdrożenia i powrotu, dwukierunkowe
migracje oraz podglądy infrastruktury na żywo przy zimnym starcie w jednej inspekcji tylko do odczytu
(`returnCheck`); zgłasza ono także `directPairRestartProtocol: 1`, gdy
obsługiwana jest bezpośrednia wymiana na zimno A→C, oraz `infrastructure.ownerActions`
(`redeliver` / `inspect-receipt`) dla aplikacji usług użytkownika obsługiwanych przez kontroler, które
wymagają ponownego dostarczenia lub inspekcji potwierdzenia przed przełączeniem właściciela.
Polecenie `omnitron --json backend install` zgłasza `receiverRetentionProtocol: 1` podczas
instalacji administracyjnego odbiornika oraz emituje `RuntimeCopyRefused`
(`kind: 'runtime-copy-refused'`), gdy kontrola rezerwy przed kopiowaniem odrzuci operację jeszcze przed
rozpoczęciem kopiowania. Aktywacja powtarza walidację przed wycofaniem starej instancji. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Kompatybilne rozszerzenie głównego schematu wymaga osobnego, dokładnego planu opisanego poniżej. Przed otwarciem publicznego ruchu wejściowego wymiana sprawdza również istniejący dziennik migracji za pośrednictwem współdzielonego runnera Kysera w Omnitron. Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują zgłoszenie gotowości; ta kontrola nigdy nie tworzy historii ani nie wykonuje migracji. Starsze rekordy bez sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne wykonanie migracji nie omija kontroli zgodności artefaktów.

Wymiana przebiega przez następujące etapy graniczne:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki (pipelines) i kompilacje wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury, czekając na ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydata oraz wycofania; sprawdź natywną tożsamość i specyfikacje kontenerów. Zapisz własność projektów, opóźnienia ponowień (retry backoff), konfigurację monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk i ewaluację alertów. Dokończ zbieranie zleconych próbek z procesów potomnych i zapisz zaakceptowaną partię. Poczekaj na zakończenie trwających już operacji alertowych. Po pomyślnym wykonaniu tych kroków zapisz nowe uprawnienie kontrolera (grant) przed zezwoleniem na jego pierwszą mutację. Właściciel sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel nadal utrzymuje działające aplikacje i rejestruje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat będzie gotowy.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela, epokę, identyfikatory PID aplikacji, czasy uruchomienia i liczby restartów. Dopiero wtedy zakończ wycofywanie poprzedniej instancji.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem.** Obsługujący backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status` dla właściciela i generacji aplikacji.
Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, próbki w kolejce oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z commita `0f4b697b` lub jego potomka zgłasza, na co
oczekiwał po upływie 30-sekundowego limitu czasu. Na przykład `child metric sampling` wskazuje
niezakończone pobieranie próbek, `metric storage flush` wskazuje utrwalanie danych, a
`writing the firing delivery receipt` wskazuje zapis do bazy danych po wysłaniu
alertu. Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w danej chwili.
Utrwalanie metryk może się zakończyć, gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały pojedynczy błąd przekroczenia limitu czasu metryk dla wszystkich tych oczekiwań.

Pula może zastąpić proces roboczy (worker) po przekazaniu zgodnie ze standardową polityką recyklingu. Najpierw porównaj inwentarz zarejestrowany w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela do przyczyny recyklingu (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat zostaje zatrzymany, a poprzedni artefakt jest uruchamiany w ramach nowej epoki. Wycofanie nie używa ponownie starego uprawnienia (grant). Brak możliwości udowodnienia tożsamości lub zachowania inwentarza zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która uległa awarii przed utworzeniem kontenera, może przenieść swój stan błędu, gdy natywna inspekcja Dockera potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od żądanej usługi i jej błędu; kandydat weryfikuje go ponownie i zachowuje stan awarii. Niedostępny demon Dockera nie stanowi dowodu braku kontenera. Brak wcześniej obserwowanego kontenera, zmieniona tożsamość/specyfikacja kontenera lub starszy punkt kontrolny bez tego dowodu nadal uniemożliwiają transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu uszkodzonej usługi na sprawny.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały punkty montowania w kolejności zwróconej przez Dockera.
Podczas przekazania kandydat sprawdza każdy zachowany kontener raz. Jeśli
porównanie kanoniczne się różni, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich pierwotnej kolejności.
Nie może mieszać formatów porównania między usługami ani próbować alternatywnych układów kolejności.

Po dopasowaniu monitor stosuje porównania kanoniczne. Zachowuje pierwotne
zatwierdzenie na potrzeby odzyskiwania i sprawdza zasoby ponownie przy powrocie. Jeśli brakuje
wymaganego dowodu, przekazanie zostaje zatrzymane. Zmieniony plik bramki wymaga osobnej
[zweryfikowanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie jest w stanie udowodnić, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany backend rezydujący utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela w pliku `execution/recovery.db`. Wykorzystuje on ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis blokuje mutację. Ostatnia migawka pozostaje prywatnie dostępna do diagnostyki, ale nigdy nie jest akceptowana jako aktualny certyfikat odzyskiwania.

Co pięć sekund bezczynny backend odczytuje stan swojego właściciela, rejestru projektów oraz ewidencji infrastruktury bez opróżniania ruchu wejściowego, udostępniania kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonych mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki i kompilacje uniemożliwiają certyfikację. Niezmienione migawki nie są przepisywane. Pole `execution.recovery` zgłasza stan `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie oznacza awarii stanu aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić uszkodzony backend na podstawie jego aktualnego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zewnętrznie zmieniony rejestr projektów, zmienione uprawnienie właściciela/kontrolera (grant) oraz dowolną różnicę w zarejestrowanym inwentarzu aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed zgłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje nowe, odgrodzone (fenced) uprawnienie i korzysta z tej samej zwalidowanej ścieżki wymiany co planowana aktualizacja; nigdy nie odtwarza uruchamiania aplikacji ani migracji.

Awaria podczas mutacji może pozostawić stan odzyskiwania bez certyfikacji. Zmieniony inwentarz procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia (reconciliation) zamiast automatycznego przejęcia. Wykorzystaj zgłoszoną przyczynę i prywatny dziennik do zbadania problemu; nie zatrzymuj działającego właściciela, aby wymusić przejście kontroli. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli backend kandydata opublikował już
  własny certyfikat odzyskiwania przed niepowodzeniem końcowego sprawdzenia inwentarza,
  podejrzyj i wykonaj wycofanie za pomocą poleceń
  `omnitron backend recover <checkpoint> --certified-candidate --check` oraz
  `--review <sha256>`.
- **Odzyskiwanie na zimno z bieżącego stanu:** po zakończeniu działania zweryfikowanego procesu zapisującego objętego blokadą
  `unconfirmed`, sprawdź `omnitron backend installation --recovery`
  (`userServiceBinding`) i zweryfikuj odzyskiwanie poleceniem
  `omnitron backend recover --current-state --check`, a następnie
  `--review <digest>`.
- **Punkt kontrolny procesu guardian i wstępnie sprawdzona aktualizacja:** przygotuj wymianę procesu guardian
  na podstawie istniejącego punktu kontrolnego odzyskiwania poleceniem
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`,
  lub wykonaj aktualizację powiązaną z zapisanym plikiem sprawdzenia za pomocą
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu, rewalidacja i automatyczna synchronizacja lokalna:** ustaw
  `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniowo przesyłać zdarzenia postępu rozdzielone znakami nowej linii na
  stderr podczas działania `omnitron --json runtime update`. W przypadku niezmienionego lokalnego
  zakresu deweloperskiego użyj `pnpm exec xec update local-auto --status` oraz
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (oczekuje do 60 s
  z każdej strony na przejściowe certyfikaty odzyskiwania w stanie `pending` z kodem
  `code: 'execution-busy'` podczas zamykania/uruchamiania; ponownie wykorzystuje zweryfikowane zainstalowane
  środowisko uruchomieniowe oraz pasujący przygotowany plan z poprzedzającego wywołania `--dry-run`, buduje
  kontroler przyrostowo za pomocą Turbo, wyszukując weryfikator kontrolera
  w jego własnym pakiecie, respektuje `OMNITRON_DEV_BUILD_ENV` dla jawnie
  dozwolonych zmiennych środowiskowych kompilatora, a po akceptacji przekazuje czyszczenie
  odłączonemu procesowi roboczemu w tle zapisanemu w `runtime/accepted-cleanup.json`,
  jednocześnie zwalniając nieaktualne referencje ról w `runtime/local-updates/` wyłącznie
  w ramach nieprzerwanego łańcucha zaakceptowanych przekazań właściciela, raportując ustrukturyzowane
  przyczyny retencji w polach `policy` / `reasons` i wycofując zastąpione referencje Console
  po weryfikacji),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) podczas łączenia z wcześniejszym lokalnym backendem
  sprzed obsługi odzyskiwania po restarcie bramki checkoutu, lub
  `pnpm exec xec update deploy` / `pnpm exec xec host-update --direct` na potrzeby aktualizacji
  hostów (w tym rezydujących przekazań w menedżerze użytkownika systemu Linux `kind: 'user'` przygotowanych
  za pomocą `xec host-operator --user-pair`, gdzie `verifyManagedBoot` ponownie weryfikuje
  zainstalowane potwierdzenia, pliki wykonywalne, infrastrukturę i drzewa wydań między
  restartami rezydujących procesów; po potwierdzonych aktualizacjach na zimno w zakresie systemowym lub użytkownika w systemie Linux
  kontroler automatycznie wysyła osobną dzierżawę retencji, aby wycofać
  zastąpione środowiska uruchomieniowe po zweryfikowaniu wszystkich czterech lokalnych magazynów SQLite i przeprowadzeniu audytu
  `node.runtime.retention`).
- **Zgodność wycofania dla Studio i Flows:** przed wycofaniem kontrolera
  do starszego zapieczętowanego wydania sprawdź `shared/controller-journal-formats.json`
  (`studioProviders: 1`) oraz opróżnij lub odgrodź aktywne tury zespołów Studio, współbieżne
  sesje adapterów i transfery przepływów peer-to-peer; starszy kontroler sprzed danego
  formatu dziennika nie może bezpiecznie otworzyć ponownie nowszych rekordów pokojów ani transferów przepływów.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskiwania po awarii właściciela lub hosta. Tryb nienadzorowany nadal wymaga interwencji operatora lub zewnętrznego kontrolera w celu wywołania odzyskiwania po udowodnieniu, że backend przestał działać.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonej opcji `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w katalogu `runtime/supervision-plan`, nie zatrzymując procesów ani nie ładując usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz definicje obu usług. W przypadku działającego backendu przygotowanie wymaga jego aktualnego certyfikatu odtwarzania i pobiera środowisko z tego procesu. Czeka do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby proces publikujący mógł poczynić postępy. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać bieżącemu identyfikatorowi PID backendu oraz wybranemu środowisku uruchomieniowemu. Po upływie czasu oczekiwania zgłaszana jest konkretna odmowa bez publikowania częściowego planu. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odtwarzania. Instalacja zachowuje przygotowane środowisko przez cały czas przerwy, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny właściciel nieobjęty nadzorem nie może w miejscu zmienić przynależności do usług systemu operacyjnego: przed uruchomieniem `omnitron service install` przeprowadź kontrolowane wstępne zatrzymanie. Instalacja odmawia działania przy uruchomionym backendzie lub właścicielu, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj polecenia `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego zapieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty (hash) i generuje definicję każdej roli na podstawie jej własnego pliku wykonywalnego; instalacja wymaga identycznych skrótów właściciela i wybranego backendu oraz tego samego zakresu usługi. Pozwala to uzyskać jawnie zakwalifikowaną kombinację odtwarzania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematu danych: należy je zakwalifikować osobno, z uwzględnieniem ewentualnych ograniczeń obserwacji źródeł (source watch).

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie sprawdza strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usługi oraz natywne tożsamości ról. Kopiuje dokładnie zapisane środowisko prywatne, w tym jego sekrety, nawet gdy powłoka wykonująca przygotowanie nie zawiera odpowiadających zmiennych. Nieprawidłowy zapisany rekord jest odrzucany; przygotowanie nie zastępuje go domyślnymi wartościami powłoki. Przed instalacją przejrzyj nowy plan. Instalacja nadal odrzuca zmienione wybory właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji na środowisku uruchomieniowym. Instalacja wymaga również wyładowania zadań launchd lub nieaktywności jednostek systemd bez zadań w kolejce i przed zapisaniem aktywnych plików ponownie weryfikuje dowody dotyczące procesów. Nieznane wyniki zapytań do systemu operacyjnego powodują odmowę instalacji. Przed planowanym oknem serwisowym właściciela najpierw wymagaj gotowego certyfikatu odtwarzania, gotowego guardiana bez oczekujących operacji oraz ustalonego wyboru środowiska uruchomieniowego; certyfikat może stać się gotowy przed zakończeniem przekazania.

W ramach okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji za pomocą `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem przeglądu (review digest). Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, własność oraz wybrane wydania, trwale wyłączając przy tym wznawianie aplikacji i blokując uruchamianie obserwatorów (watcher) oraz mechanizmów odtwarzania. Przed zatrzymaniem natywnych usług właściciela potwierdź zakończenie procesów oraz każde potwierdzenie z poszczególnych węzłów (per-node receipt). Nie zastępuj tej operacji pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odtwarzania aplikacji ani schematu danych; zakwalifikuj konkretne wydania oraz odtwarzanie domenowe osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom przejrzane wydania i sprawdź ich kondycję. Restart backendu lub właściciela nie może po cichu cofać zatrzymania serwisowego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia guardiana, który sprawuje kontrolę nad wszystkimi generacjami backendu. Wykorzystuje on te same funkcje wymiany i certyfikowanego odtwarzania co CLI. Aktualizacje i odtwarzanie z poziomu CLI delegują operacje przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wyjść spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu wyznacza katalog domowy jego instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odtwarzanie pobiera instancję ze zweryfikowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Guardian odrzuca aktualizację lub odtwarzanie innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa kontrola kondycji wykonywana przez guardiana nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej kontroli tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odtwarzanie lub zatrzymywanie zostaje odrzucone. Dopuszczenie powtarza kontrole izolacji przed rozpoczęciem pracy. Polecenie, którego czas oczekiwania upłynął, nigdy nie jest wykonywane później, a pole `operationPending` uwzględnia zarezerwowane polecenie. Poprawka znajduje się w guardianie: wymiana samego backendu nie zaktualizuje zachowania dopuszczania w starszym guardianie.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne identyfikatory PID w launchd/systemd, swojego nadrzędnego guardiana oraz, w systemie Linux, oddzielne grupy cgroup właściciela i backendu. Sama konfiguracja lub flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydujące procesy backendu pozostają w grupie procesów guardiana; właściciel i procesy aplikacji pozostają w swojej odrębnej usłudze.

Jeśli backend przestanie działać, guardian odtwarza go wyłącznie z certyfikowanego punktu kontrolnego lub zapisanej przerwanej aktywacji. Jeśli guardian przestanie działać, system operacyjny uruchamia go ponownie i obowiązują te same kontrole przynależności. Ponowne próby odtwarzania używają ograniczonego opóźnienia ponawiania (bounded backoff) i zachowują przyczynę, gdy nie można udowodnić stanu. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; podstawowych dowodów dostarczają prywatne pliki `execution/supervisor.log`, `supervisor-state.json` i `backend-startup.log`. Działający, niezweryfikowany backend nigdy nie jest duplikowany ani zabijany automatycznie.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego rozruchu hosta. Niektóre klasyczne aplikacje korzystają z odrębnych grup procesów, więc nowy właściciel nie może zakładać, że wszystkie procesy jego poprzednika zakończyły działanie. Trwałe potwierdzenie rozróżnia czyste zatrzymanie, nowy rozruch hosta oraz niepewną własność procesów. Przed odtworzeniem właściciela uzgodnij pozostałe przy życiu procesy; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe `omnitron down` zatrzymuje obie usługi oraz aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu wykonywane przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W przypadku zakresu systemowego wykonaj przygotowanie jako właściciel instancji niebędący użytkownikiem root za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek pod wskazanymi ścieżkami. Jednostki systemowe jawnie wskazują to konto. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostek. Prywatny rekord nadzoru zachowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne wymiany **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności uruchomieniowych. Wymiana samego właściciela nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię przy użyciu pliku wykonywalnego Node i zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchu aplikacji (bootstrap readers), kondycję operacyjną, uprawnienia prywatnego gniazda, tożsamość natywnego nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite utworzone w trybie online; obok działającej instalacji przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania zmian (rollback).

Wymiana właściciela wymaga również kontroli odtwarzania aplikacji na zimno w obu kierunkach. Uruchom standardową kontrolę dopuszczenia wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów dla kandydata i wersji wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel zdoła wczytać jej wydanie po zmianie tych danych wejściowych. Same pomyślne kontrole przekazania backendu nie kwalifikują tego odtwarzania. Rozwiąż rozbieżności deklaracji przed oknem serwisowym; nie omijaj weryfikacji skrótów podczas odtwarzania.

Procesy potomne i pule rozruchowe używają zadeklarowanego dla aplikacji katalogu `cwd`, a w razie jego braku — katalogu projektu. Trwałe pliki powinny znajdować się tam lub w jawnie skonfigurowanym katalogu danych, nigdy w zapieczętowanym środowisku uruchomieniowym właściciela. Zweryfikuj tę granicę przy użyciu rzeczywistych procesów potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w drzewie zainstalowanego środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, dane uwierzytelniające oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta niebędącego kontem root dla nowych instalacji systemowych. Przejrzana przez administratora migracja istniejącej instancji należącej do użytkownika root musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie uprawnia ona do uruchomienia drugiego demona ani współdzielenia gniazd.

W trakcie zatwierdzonego okna serwisowego wyłącz obserwację plików, zatrzymaj aplikacje w sposób kontrolowany (graceful), zweryfikuj zakończenie ich procesów, a następnie wycofaj z użycia starego demona. Włącz wykonanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotną listę aplikacji, kondycję operacyjną, gotowy certyfikat odtwarzania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów.

Planuj uruchomienie procesu oraz gotowość domenową osobno. Procesor strumieni może już działać online, odtwarzając dopiero pełne okno obserwacji; prawidłowe połączenie lub działający PID nie stanowią dowodu, że jego wyniki nadają się do użycia. Ustal budżet czasowy akceptacji na podstawie rzeczywistych wymagań dotyczących danych dla danego obciążenia, opóźnienia uruchomienia oraz częstotliwości próbkowania. Przykładowo pięciominutowe okno wejściowe może wymagać dodatkowej pełnej minuty na granicy okna. Ogólny czterominutowy limit czasu sprawdzania kondycji wymusiłby zbędne wycofanie zmian i utworzyłby drugą lukę w tych danych wejściowych.

Zapisuj ostatnią oczekującą kontrolę, jej przyczynę oraz dotychczasowy czas oczekiwania. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest kondycja domenowa. Zachowaj pierwotny wynik kontroli kondycji i wstrzymuj zależne wyniki, dopóki kontrola nie zakończy się pomyślnie. Nigdy nie fabrykuj kompletności danych, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora, aby usunąć ostrzeżenie dotyczące okna danych. Uwzględnij te same wymagania dotyczące gotowości w weryfikacji wycofania zmian. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych wciąż oczekuje, zgłaszaj te stany osobno i zweryfikuj odtworzenie przed zamknięciem wpisu dotyczącego prac serwisowych.

Wycofanie zmian przywraca przynależność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Musi najpierw dowieść, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Zachowaj środowisko uruchomieniowe i dzienniki wykonania z nieudanego przejścia do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustalony, zapieczętowany, nadzorowany backend na podstawie wybranego środowiska uruchomieniowego, natywnego nadrzędnego guardiana oraz oddzielnych grup cgroup właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostają odrzucone. Sprzężony przepływ `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Dla zarejestrowanych zdalnych, nadzorowanych backendów używaj `fleet rollout`, a dla lokalnego nadzorcy — `backend upgrade <sealed-runtime>/packages/0/dist`. Zachowaj pakiety frameworka (framework bundles), do których nadal odwołują się aplikacje.

## Metadane sum kontrolnych w istniejących migracjach {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie zmienia wykonywanej przez nią operacji na schemacie. Wspólny test zgodności używany przy wyborze na zimno i wymianie backendu dopuszcza taką zmianę tylko wtedy, gdy wszystkie pliki i katalogi migracji pozostają niezmienione, a składnia wykonywalna rejestru jest identyczna po usunięciu tych literałowych właściwości sumy kontrolnej. Nazwy, kolejność, zaimportowane powiązania `up`/`down` oraz odwołania do migracji SQL muszą pozostać bez zmian. Dynamiczne wpisy, zmienione ciała funkcji, hooki, dodatkowe instrukcje oraz podmiana już zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich importowania i bez wykonywania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. CLI kandydata wyjaśnia to ograniczenie, zanim rozpocznie jakiekolwiek wygaszanie. Użyj [istniejącej procedury przejścia guardiana](#updating-the-guardian), aby zainstalować guardiana obsługującego `migrationChecksumMetadata: 1`, zachowując wybrany backend, właściciela wykonania oraz procesy aplikacji. Następnie powtórz `backend upgrade --check` i zweryfikowane przejście backendu. Nie wymaga to wymiany właściciela; pozostałe zmiany możliwości właściciela pozostają osobną operacją serwisową.

Ten test zgodności nie przepisuje ani nie przejmuje żadnych wierszy z historii migracji. Historyczne puste sumy kontrolne (null) pozostają nieznane, wraz z ich pierwotnymi czasami wykonania. Wycofanie do starszego rejestru może usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa zapisanych sum kontrolnych z bazy danych. Takie starsze środowisko uruchomieniowe może nie być w stanie zweryfikować tych deklaracji; nie wolno tego zgłaszać jako nowego dowodu integralności. Zmiana kodu SQL lub schematu nadal wymaga osobnego planu schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to osobne operacje. `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie wybiera go ani nie aktualizuje działającego programu uruchamiającego. Po pomyślnej aktywacji backendu stabilny program uruchamiający korzysta z wybranego wydania.

Przed przygotowaniem aktywuj mostek zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując dotychczasowy rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania, które rozumie plany schematu. Oba kroki zachowują właściciela wykonania i procesy aplikacji. Starszy backend bez protokołu zgodności zostanie odrzucony.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 etap ten wykorzystuje ten sam aktualny przegląd własności co przekazanie backendu: znana kopia zapasowa o lokalnym właścicielu może być kontynuowana w trakcie inspekcji bazy danych. Ten przegląd ani nie przerywa kopii zapasowej, ani nie poświadcza możliwości odzyskiwania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu odzyskiwania w stanie spoczynku; samo przygotowanie nie uprawnia do wykonywania żadnych operacji DDL. Plan identyfikuje oba pełne hashe środowisk uruchomieniowych, instancję, rzeczywistą bazę danych PostgreSQL i tożsamość schematu, niezmienione ciała migracji, rejestr wraz z kolejnością wpisów, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera on hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie zgodne rozszerzenia w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka dla wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjęć potoku. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje dodane kolumny oraz ich dane. Nie wolno uruchamiać destrukcyjnej migracji wycofującej (down), aby usunąć zweryfikowane żądania lub historię odzyskiwania. Zweryfikuj zachowane środowisko uruchomieniowe przeznaczone do wycofania pod kątem rozszerzonego schematu oraz jego publicznej projekcji DTO.

Zastosowanie planu ponownie weryfikuje działającą instancję i aktywny wybór. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem operacji DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Czas oczekiwania na uzyskanie blokady w bazie danych jest ograniczony do pięciu sekund na blokadę, a dla pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych zwraca błąd zamiast nieograniczonego oczekiwania na schemat. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany w historii, rozbieżności, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne treści w dopuszczającej wartość null kolumnie sum kontrolnych Kysera. Istniejące nazwy, znaczniki czasu oraz nieznane starsze sumy kontrolne pozostają bez zmian; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja w trybie tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją istniejącą blokadę. Tożsamość wdrożonego dziennika i blokady zostaje zachowana.

Środowisko uruchomieniowe zgodności akceptuje przyszłą historię migracji tylko wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, pierwotnym ciałom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno w sytuacji, gdy migracja została już zatwierdzona, lecz koordynator zakończył działanie przed oznaczeniem planu jako ukończonego. Nieznane przyszłe wiersze oraz wiersze pozbawione sumy kontrolnej są odrzucane. Środowisko uruchomieniowe zgodności nie może wycofywać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje migrację PostgreSQL `018_host_storage_alert` na węźle master oraz migrację `002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny backend, który potrafi odróżnić alerty wygenerowane lokalnie od zdarzeń odebranych od uwierzytelnionego węzła. Omnitron weryfikuje zachowany składnik zapisujący oraz dokładne ciało migracji. Wcześniejsze zdarzenie, którego pochodzenia nie można ustalić, pozostaje w historii jako niezweryfikowane. Węzeł master wiąże nowy schemat z oboma zapieczętowanymi środowiskami uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją migrację podczas uruchamiania i może wrócić do tego zgodnego backendu z nienaruszoną historią lokalną. [Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostka, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie weryfikują zastosowany plan oraz bazę danych; `--schema-plan` nie jest ogólnym sposobem na obejście kontroli zgodności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak możliwość wycofania pozostaje wymagana.

Od wersji Omnitron 0.4.13 zatrzymana instancja objęta nadzorem może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest sprawdzana przez prywatne nadzorowane środowisko. Pierwotny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji celu dla mastera i węzłów. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne i historia podlegają ponownej weryfikacji. Inspekcja korzysta z sesji PostgreSQL w trybie tylko do odczytu. Nie oznacza to wykonywania żadnych operacji DDL ani udzielania nowego zatwierdzenia. Nadal obowiązują standardowy wymóg zatrzymania usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie zabronić użycia starszego backendu, nawet jeśli jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji addytywny schemat może być już zatwierdzony. W przypadku poprawionego kandydata o **identycznych definicjach migracji** przygotuj nowe powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe, tożsamość bazy danych, kolejność w rejestrze, ciała migracji, sumy kontrolne oraz pełną historię wykonania. Zachowuje pierwotny stan bazowy; starsze nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego powiązania przejmuje tę samą blokadę migracji i nie wykonuje żadnych operacji DDL, jeśli zweryfikowane rozszerzenie jest już ukończone. Nieukończony plan trzeba najpierw wznowić; nowa migracja, zmieniona historia lub obce środowisko uruchomieniowe wycofania zostaną odrzucone. Pierwotny plan i potwierdzenie pozostają dostępne do celów audytu i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia PostgreSQL na węźle master. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz modyfikacje wdrożonych ciał migracji wymagają osobnego wdrożenia. Żaden publiczny endpoint Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja strażnika {#updating-the-guardian}

`omnitron backend guardian` administruje strażnikiem niezależnie od wyboru backendu i właściciela wykonawczego. W przypadku obsługiwanych usług użytkownika oraz kwalifikowanych systemowych usług Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do `guardian prepare` przekazuj katalog główny zapieczętowanego środowiska wykonawczego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog służy jako dane wejściowe dla `backend upgrade`; instalator strażnika ustala lokalizację własnych plików na podstawie manifestu środowiska wykonawczego. Gdy wydania poszczególnych ról się różnią, zatwierdzone wycofanie (rollback) korzysta z artefaktu zapisanego dla każdej roli osobno.

Użyj administracyjnego środowiska wykonawczego, które udostępnia flagę `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, wykaz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź wartości `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi aktualnego sprawdzenia gotowości. Zastosowanie planu wykonuje te sprawdzenia ponownie pod dzierżawą instalacji.

Po sprawdzeniu bieżących dowodów zastosuj ten sam plan w osobnym kroku.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający jest starszy niż te polecenia, wywołaj bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Etap przygotowania weryfikuje i instaluje zapieczętowane administracyjne środowisko wykonawcze, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a następnie zapisuje prywatny plan. Nie zatrzymuje żadnych usług. Zapis zawiera oryginalną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Obsługujący ruch backend udostępnia ścieżkę do swojego publicznego gniazda za pośrednictwem uwierzytelnionej prywatnej usługi sterowania. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładne, lokalnie posiadane próby utworzenia kopii zapasowej, które przejście może anulować. Przygotowanie i `--check` jedynie sprawdzają te operacje. Odtwarzania, operacje o nieznanym wyniku oraz operacje bez potwierdzonej lokalnej własności pozostają czynnikami blokującymi.

Zastosowanie planu przekazuje zatwierdzone odniesienia do standardowego przekazania backendu. Przed rozpoczęciem przygotowania, a następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starego strażnika, przejście ponownie waliduje wybrany artefakt backendu oraz kontrakt przejęcia. Próba, która już się zakończyła, jest odnotowywana bez ponownego wykonania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po wygaszeniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie systemu operacyjnego strażnika, podmienia jego jednostkę oraz prywatną konfigurację i uruchamia nowego strażnika. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI i Console są wstrzymywane na czas przywracania sterowania backendem.

Jeśli odpowiedź z etapu przygotowania zostanie utracona, plan pozostaje w stanie `preparing` z trwale zapisanym skrótem SHA-256 `prepareBinding`, wiążącym identyfikator planu, skrót środowiska wykonawczego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczonym przy przerwaniu). Kontynuacja tego samego planu musi odnotować jego oryginalny bilet kontrolera i zgodne powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie zakłada powodzenia na podstawie brakującej odpowiedzi.

Pula może wymienić workera w ramach recyklingu, gdy plan oczekuje na przegląd. Jeśli kontrola tylko do odczytu odrzuci zmieniony wykaz przed wycofaniem starego strażnika, przygotuj nowy plan i sprawdź jego nowy PID oraz dowody dotyczące wykazu. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga inspekcji jego pierwotnej fazy oraz punktu kontrolnego.

Plan można wznowić: po przerwaniu pracy koordynatora uruchom to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony wykaz aplikacji oraz sprzeczną aktywację. Ukończony plan zwraca swoje pierwotne potwierdzenie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby powrócić do poprzedniego strażnika, przygotuj nowy plan dla jego zachowanego zapieczętowanego środowiska wykonawczego. Nie jest wykonywana żadna migracja bazy danych, a kontrole zgodności kandydata backendu pozostają aktywne.

Podmiana strażnika obsługuje usługi użytkownika launchd/systemd oraz systemowe usługi Linux należące do użytkownika root z załadowaną jednostką, którą można niezależnie zatrzymać. W zakresie systemowym etap przygotowania sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Etap zastosowania ponownie sprawdza te właściwości i zachowuje konto, środowisko oraz katalog roboczy jednostki. Dla instalacji starszych niż przekazanie floty z barierami (fencing) przygotuj i sprawdź osobny plan aktualizacji strażnika. Aktualizacja środowiska wykonawczego po stronie właściciela wykonawczego nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup strażnika musi zawierać wyłącznie zapisanego strażnika i backend, bez zajętych grup potomnych. Odrzucenie zgłasza względną nazwę grupy oraz oczekiwane i zaobserwowane identyfikatory PID oddzielnie od stanu zamrożonej lub niejednoznacznej grupy. Sprawdzenie stanu zdrowia może na chwilę uruchomić inny proces w grupie głównej. Podczas przygotowania oraz podczas sprawdzania granicy zatrzymania po wygaszeniu w funkcji `applySupervisorTransition`, Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba oryginalne procesy są obecne (`observeServiceFence` z wywołaniem zwrotnym `revalidate`). Po zakończeniu przejściowego procesu potomnego i przed zatrzymaniem jednostki strażnika weryfikuje te same czasy życia procesów oraz ponownie waliduje wykaz właściciela, rekord rozruchu, plan przejścia, wybór i aktywację (nigdy nie powtarzając przygotowania, aktywacji ani wycofania). Jeśli odrzucenie się utrzymuje, sprawdź zgłoszone identyfikatory PID. Brakujący proces, zajęta grupa potomna lub niejednoznaczny stan grupy kończą inspekcję niepowodzeniem. Przegląd i zastosowanie sprawdzają bieżący zakres natychmiast, w tym podczas kontroli przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i może powtórzyć PID podczas odczytu. Mechanizm odczytu normalizuje kolejność oraz powtórzone wpisy, zachowując ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do grup cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie znosi tych sprawdzeń. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę odczytu zajętej migawki raz po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie jest certyfikowany: generacja kontrolera, operacje w toku oraz rewizja własności muszą nadal być zgodne. Utrzymujący się stan zajętości pozostaje w stanie `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją serwisową odrębną od przekazania backendu. Wygaś aplikacje za pośrednictwem prywatnej usługi sterowania właściciela, zweryfikuj, że ich procesy o danych PID się zakończyły, wyślij żądanie łagodnego zamknięcia właściciela i zaczekaj na jego trwałe potwierdzenie czystego zamknięcia przed wyładowaniem lub podmianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd właściciela używają opcji `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymania pozostawia nierozwiązane procesy do jawnego odzyskiwania; nie uprawnia ono do wymuszonego zabicia procesów. Już zainstalowane jednostki zachowują swoje dotychczasowe ustawienia do czasu zatwierdzonej aktualizacji jednostki. launchd zachowuje swój skończony limit czasu systemu operacyjnego: zakończ prywatne łagodne zamykanie przed wyładowaniem jego zadania zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel rejestruje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia pracy menedżera procesów. Każdy nieudany krok zatrzymania aplikacji, wygaszenia menedżera, zakończenia lub utrwalenia stanu uniemożliwia wydanie potwierdzenia czystego zamknięcia; ponowne wywołania zamykania zachowują ten wynik niepowodzenia. Natywne czasy życia procesów (PID) oraz puste grupy procesów muszą nadal zostać zweryfikowane niezależnie. Publiczne wywołanie `stopAll` aplikacji pozostawia menedżer w stanie gotowym do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj potwierdzenie nieczystego zamknięcia oraz natywny dziennik. Odzyskiwanie wymaga dowodu dotyczącego zapisanego czasu życia właściciela, zatrzymanego wykazu aplikacji oraz pustych grup procesów systemu operacyjnego; sama zmiana potwierdzenia nigdy nie stanowi dowodu. Zachowaj te dowody oraz oryginalne potwierdzenie podczas zapisywania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym wygaszeniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego poświadczenia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela już nie istnieją oraz że nie ma aktywnego gniazda właściciela. Przetrwały backend/strażnik i jego gniazdo pozostają w zapieczętowanym wykazie; nie uniemożliwiają one przygotowania planu do weryfikacji. Muszą zostać zatrzymane — wraz ze wszystkimi zapisanymi procesami i gniazdami aplikacji — przed wydaniem poświadczenia. Przygotowanie nigdy nie uprawnia do wygaszenia ani nie uruchamia nowego właściciela. Zastępujący właściciel sprawdza te same dowody pod blokadą jądra na dziedziczonym deskryptorze (`lockf` w systemie macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Oryginalne potwierdzenie nieczystego zamknięcia pozostaje nienaruszone, a trwały rekord zużycia zapobiega ponownemu wykorzystaniu w przypadku przerwanej publikacji poświadczenia.

Dowody w systemie macOS wiążą domenę launchd oraz UUID sesji rozruchu, tożsamości chwili utworzenia procesów (PID), zaobserwowane procesy potomne, zachowane grupy procesów i gniazda Unix w katalogu wykonawczym. Obejmują również workery inne niż Node. Bariery hosta i czasu życia procesu współdzielą stabilną wartość `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie jest dowodem ponownego uruchomienia. Starsze potwierdzenie nieczystego zamknięcia jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie przez jawne zapieczętowane uzgodnienie. Starsze potwierdzenia czystego zamknięcia pozostają ważne dla zwykłego uruchamiania; składanie logów zachowuje nieporównywalne aktywne starsze procesy zapisujące. Czasy utworzenia procesów są zbierane w UTC za pośrednictwem jednego wspólnego kontraktu tożsamości dla odzyskiwania logów, natywnych dowodów właściciela i koordynacji wdrożeń. Starsza tożsamość oparta na czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może udowodnić zakończenia procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania w systemie macOS używają protokołu 2, dzięki czemu starsze narzędzia odzyskiwania odrzucają je zamiast błędnie zinterpretować tożsamość w UTC. Dla takiego planu użyj bieżącego narzędzia odzyskiwania i właściciela; starszy właściciel wymaga osobno zweryfikowanej, zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują starsze pole czasu utworzenia z wartością null obok kanonicznego czasu życia, dzięki czemu starsze backendy zachowawczo utrzymują aktywny proces zapisujący podczas wycofywania (rollbacku). W przeciwieństwie do grup cgroup w systemie Linux, grupy procesów nie są w stanie ujawnić niezarejestrowanego procesu, który odłączył się i zmienił proces nadrzędny przed obserwacją. Dostarcz pełną zarejestrowaną kohortę i przeprowadź niezależny audyt wygaszenia; niekompletne natywne obserwacje powodują odrzucenie odzyskiwania. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana kierowania logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez bieżącą wersję Omnitron zachowuje ustrukturyzowany strumień stdout wraz ze stderr; systemd korzysta z natywnego dziennika. Ścieżki i granice retencji znajdziesz w sekcji [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładnie to samo środowisko wykonawcze właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę ponownego uruchamiania. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie jej docelową lokalizację dla stdout. Przygotuj wycofanie przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia stdout działającego właściciela. Zatrzymaj łagodnie backend i właściciela, zweryfikuj potwierdzenie czystego zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend i dokładny wykaz aplikacji. Potwierdź, że nowe rekordy JSON i strumień stderr trafiają do miejsca docelowego. Jeśli uruchamianie lub kontrola kondycji aplikacji zakończy się niepowodzeniem, zatrzymaj łagodnie zadania kandydata i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem wykonawczym. Zachowaj bazy danych oraz dane eksperymentów; nie przywracaj nieaktualnej migawki bazy danych, nadpisując nowe zapisy. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchamiania drugiego właściciela.

## Długo działające klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonawczym po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacyjne korzysta z własnego transportu z czterosekundowym limitem czasu na żądanie; powolne żądanie monitorujące nie może gromadzić porzuconych odpytań ani przerywać długo działającej operacji aplikacji. Błąd potwierdzenia generuje odrębną diagnostykę niż błąd obserwacji. Obie zostają rozwiązane po pomyślnym zakończeniu odpowiadającej im operacji.

Równoczesne żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania (replay) czeka na tę operację, łącznie z utrwaleniem i potwierdzeniem, zamiast wracać wcześniej dlatego, że okresowe odpytywanie już działa. Nieudany zapis lub nieudane potwierdzenie nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie łączą się przy następnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane przez `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie, serializację, właściwości zdalne i transport strumieni.

Powtarzane lub równoczesne wywołania `Netron.connect(address)` współdzielą jednego trwałego peera w tej instancji. Jawne zastąpienie anuluje nieaktualne zaplanowane ponowne połączenie. Odrębne podmioty (principals) lub połączenia z niezależnymi właścicielami wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgodnienia połączenia (handshake) w transporcie binarnym mają ograniczony czas trwania. Rozłączenie natychmiast odrzuca niedokończone połączenie; zatrzymanie Netron anuluje oczekujące uzgodnienia i timery ponownego połączenia. Opóźnione rozłączenie z poprzedniego połączenia nie może usunąć zastępczego peera o tej samej tożsamości.

Wywołanie wysłane przed awarią połączenia jest natychmiast odrzucane z błędem `TransportLostError`, wraz z jego `pendingPacketId`. Oznacza to nieznany wynik operacji, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono automatycznie ponawiane:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Strumienie na żywo i referencje należące do starego połączenia muszą zostać ponownie otwarte przez swojego konsumenta.

Podczas uporządkowanego przekazania (handoff) nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęte prace są doprowadzane do końca. Wymuszone rozłączenie nadal może pozostawić odpowiedź niedostępną. Utrwalone dostarczanie logów i metryk to osobny protokół: dzienniki i skrzynki wyjściowe (outbox) zachowują oryginalne identyfikatory do czasu potwierdzenia zapisu (commit) w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtwarzać. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo i dowolne procedury obsługi zdarzeń nie zyskują trwałego dostarczania wyłącznie dzięki ponownemu połączeniu transportu.

Zaktualizuj długo działających konsumentów do tego klienta, zanim zaczniesz polegać na podmianie backendu. Aktualizacja backendu nie może zastąpić kodu klienta już załadowanego w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają osobnego kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij wersję tej zależności niezależnie od backendu, szczególnie w przypadku aplikacji z zarejestrowanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, EOF lub upływu ograniczonego limitu czasu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej, nieposiadającej właściciela ścieżce pozwala na usunięcie. Zapobiega to natychmiastowemu zamknięciu połączenia tuż przed wysłaniem powitania przez zachowaną aplikację podczas uruchamiania backendu.

Netron anuluje także niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem (handshake) jest zdarzeniem poziomu debug; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu w transporcie: nieudane wywołanie RPC aplikacji wymaga osobnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd oryginalnego polecenia oraz prywatny katalog wykonawczy. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację i zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Potrzeba uzyskania stanu tylko do odczytu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` zwraca fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikacji stanu |
| Przygotowano, oryginalny backend nie został wycofany | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia go |
| Backend został wycofany lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt ze świeżą epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie w stanie `prepared` dla administrowanej instalacji użytkownika macOS po tym, jak przywrócone źródło opublikowało `ready` i zakończyło działanie | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację tego samego wydania |
| Znacznik backendu należy do niepowiązanego działającego procesu lub oryginalnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; sprawdź ten proces lub przerwij przygotowanie, które nie zostało wycofane |
| Właściciel zakończył działanie, inwentarz się zmienił lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie jest odrzucane; uzgodnij rzeczywisty stan aplikacji przed zaplanowaniem prac konserwacyjnych |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwałe przyznanie (grant) przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną podmianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach konfiguracji lub aplikacji.

W przypadku administrowanych instalacji użytkownika macOS, w których poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie `prepared`, odzyskiwanie przygotowanego źródła wymaga zastępczego opiekuna (guardian) deklarującego `preparedSourceRecoveryProtocol: 1`. Podmiana opiekuna weryfikuje zarówno zakończony PID, jak i wyładowany nadzór launchd między `bootout` a `bootstrap` i zapisuje `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wysyła zduplikowanych wywołań `bootout` ani `bootstrap`. W ramach trwałego wstrzymania opiekun anuluje wyłącznie dokładny oryginalny niezatwierdzony bilet (ticket) i żąda jednego biletu zastępczego ze swoim utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu typu `preparedSource` zawieszona, przeterminowana sonda zdrowia Docker (`exitCode: -1`) może zostać zastąpiona późniejszą sondą zakończoną powodzeniem (`exitCode: 0`) wyłącznie dla identycznego identyfikatora kontenera, wartości `startedAt`, stanu uruchomienia/zdrowia (running/healthy) oraz ściśle rosnących znaczników czasu. `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli procesu zapisującego (writer) i zgłasza dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji z `--certified-source` rotacja puli workerów jest dozwolona tylko wtedy, gdy zgadzają się skład aplikacji, generacje, obserwatory (watches) oraz liczba workerów, a przejęcie natywnej infrastruktury zostanie ponownie zweryfikowane.

## Diagnostyka i dostęp {#diagnostics-and-access}

`omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` zwraca PID/tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokady. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Backend nie wnioskuje na podstawie awarii kanału sterującego, że aplikacje zostały zatrzymane. `execution.connection` zgłasza wartości `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest niedostępna jeszcze przed zwróceniem błędu przez nieudane żądanie. `omnitron backend status` korzysta z niezależnego punktu końcowego stanu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Settings → General w Console wyświetla te same informacje o połączeniu oraz PID opiekuna niezależnego nadzoru; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne (stale) i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytania stanu i kontrole przekazania wymieniają tożsamości procesów, stan zdrowia oraz kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje ich końcówkę (tail) na żądanie. Podczas aktualizacji kroczącej (rolling upgrade) starszy peer nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` nadal odczytuje przechwycone rekordy, łącznie z zachowaną historią.

Ograniczony bufor obserwacji na żywo po stronie właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu zapisu w bazie danych oraz projekcji do plików. `capture: legacy-owner` identyfikuje starszą, nietrwałą ścieżkę, w której komunikaty logów na żywo mogą być obcinane do 4096 znaków; aktualizacja samego backendu nie może tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone po podmianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Skorzystaj ze [stanu przyjmowania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji (receipts), aby ocenić trwałe dostarczanie niezależnie od bufora na żywo.

Ludzkie role viewer, operator i administrator oraz jawna tożsamość obserwatora mesh mogą odczytywać stan backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterującego. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny na gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki do wykonywalnych artefaktów są akceptowane wyłącznie przez lokalny interfejs administracyjny.

Lokalna topologia aplikacji pozostaje po stronie właściciela. Publiczne transporty backendu ponownie nawiązują połączenie po aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji wystawianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem wykonania rezydującego.

`OMNITRON_HOME=/absolute/instance` wybiera izolowany katalog stanu demona na potrzeby testów lub osobno skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności specyficzne dla instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi potwierdzić własność poprzez punkt montowania swojej konfiguracji, zanim będzie mógł zostać zastąpiony lub zatrzymany. Wyłączenie instancji bez włączonej usługi Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji i infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne punkty nasłuchu (listeners) oraz konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu izolacji demona.

## Aktualizacja floty administrowanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie serwery docelowe muszą mieć przypięty klucz hosta SSH, sprawnego właściciela wykonawczego oraz strażnika deklarującego `kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej kolejności i weryfikuje każde przekazanie przed skontaktowaniem się z kolejnym serwerem w celu aktywacji. Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie kandydata `backend upgrade --check`. Dzięki temu CLI, Console oraz lokalna aktualizacja korzystają z tych samych kontraktów właściciela, poświadczonego zakresu bazy danych i reguł zgodności migracji. Samodzielny worker sprawdza swój rejestr SQLite; kontroler lub dołączony worker sprawdza również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają strażnika, który potrafi je zweryfikować. Faktyczne zmiany schematu nadal wymagają odrębnej operacji przejścia bazy danych; aktualizacja floty nie stosuje migracji ani nie omija odmowy strażnika. Nadzorca ponownie weryfikuje tożsamości kandydata oraz działających instancji podczas stosowania przejrzanego planu.

W przypadku starszego strażnika zakwalifikuj jego przejście na natywnym systemie Linux przed oknem serwisowym. Uruchom zestaw testowy repozytorium na odizolowanym hoście natywnym albo użyj przepływu pracy **Kwalifikacja przekazania administrowanego backendu**, podając pełne commity wersji obsługującej i kandydata oraz dokładną docelową wersję Node. Do kwalifikacji ze zweryfikowanych źródeł lokalnych nie jest wymagana publikacja w GitHub ani npm. Wynik musi wskazywać dokładne testowane artefakty oraz role środowisk wykonawczych; test przeprowadzony wyłącznie w kontenerze nie kwalifikuje natywnego nadzoru nad usługami. Test uruchamia aplikację, zastępuje strażnika, weryfikuje tożsamość właściciela oraz przeprowadza aktualizację i wycofanie backendu, kontrolując przy tym żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje strażnika, a następnie weryfikuje zastąpienie i wycofanie backendu pod tym strażnikiem, odzyskiwanie po awarii oraz wycofanie strażnika w przypadku przerwania pracy koordynatora. Odrębny scenariusz `--backend-only` celowo zachowuje pierwotnego strażnika i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również zastąpienie właściciela wykonawczego za pomocą opcji `--owner-roundtrip`. Weryfikuje on, że przejrzany zakres zasobów obejmuje dokładnie prywatną aplikację licznika i żadnych posiadanych kontenerów, a następnie wykonuje standardowe zatrzymanie stosu powiązane z wartością digest. Ta sama operacja działa z zachowanym starym backendem oraz z kandydatem; ten zestaw testowy nie kwalifikuje odrębnego rozszerzenia zachowania infrastruktury. Zestaw potwierdza czyste zamknięcie starego właściciela, wybiera kandydata przez publiczne CLI i ponownie uruchamia unikalne testowe usługi systemu operacyjnego. Stos musi pozostać zatrzymany aż do jawnego uruchomienia. Zestaw powtarza tę sekwencję na potrzeby wycofania, dokładnie porównuje istniejący dziennik migracji i sprawdza, czy każdy zarejestrowany proces testowy został zakończony. Dziennik producenta jest porównywany z trwałymi wierszami logów SQLite dla obu zmian właściciela: znaczniki czasu i tekst wielowierszowy muszą być zgodne, bez utraty danych ani duplikatów. Każda prywatna usługa właściciela/strażnika w systemie Linux jest ograniczona do 2 GiB pamięci, jednego CPU i 128 zadań, łącznie z procesami potomnymi.
W rzeczywistej instalacji ten scenariusz wymaga wstrzymania aplikacji; pomyślne przekazanie backendu nie kwalifikuje zastąpienia właściciela.

Właściciel wykonawczy, strażnik oraz obsługujący backend mogą korzystać z trzech różnych środowisk wykonawczych. Obserwuj każdą rolę niezależnie i zakwalifikuj dokładnie tę kombinację za pomocą flag `--initial-guardian` oraz `--initial-backend`; po ich pominięciu obie domyślnie przyjmują artefakt właściciela. Wycofanie przywraca każdą pierwotną rolę. Na przykład z katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski oraz przypięte wydanie aplikacji w tym samym procesie zastąpienia właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>` oraz `--application-sdk-commit <full-sha>`. Pobierz wartość SHA z przejrzanego wydania aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje nazwę zainstalowanego pakietu, znacznik czystej kompilacji oraz commit. Wynik zapisuje commit frameworka aplikacji obok commita i skrótu artefaktu właściciela wykonawczego. Umożliwia to obsługę SDK aplikacji wydawanego niezależnie od kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla danego hosta i jego dokładnej wersji Node. Zestaw testowy korzysta z prywatnych danych aplikacji oraz unikalnych zadań launchd/systemd. System Linux wymaga uprawnień do tworzenia odizolowanych usług systemowych. Natywna kwalifikacja w GitHub obejmuje zastąpienie i wycofanie właściciela z wybraną wersją poprzednią oraz wersją kandydata; oddzielnie wersjonowany obsługujący właściciel nadal wymaga sprawdzenia dokładnie swojej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego z flagami `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od `--owner-roundtrip` i `--backend-only`. Plik JSON musi być zwykłym plikiem należącym do bieżącego użytkownika, mieć uprawnienia 0600 i zawierać jawne wartości `port` oraz `httpPort`. Przygotuj osobną bazę danych PostgreSQL na interfejsie pętli zwrotnej (loopback) i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`. Scenariusz eksportuje funkcję `managedMasterScenario(context)`, korzysta z `context.createClient()` dla usług publicznych, rejestruje identyfikatory PID swoich procesów potomnych przez `context.track(...)` i zwraca `{ success: true }` dopiero po przejściu wszystkich asercji. Wspólny zestaw testowy odpowiada za cykl życia i sprzątanie natywnego właściciela oraz strażnika; scenariusz nie może uruchamiać kolejnego anonimowego demona ani powielać migracji. Zewnętrzne środowiska testowe baz danych i magazynów pozostają po stronie wywołującego. Jawna wartość Unix `DOCKER_HOST` jest przekazywana do natywnego środowiska wykonawczego po wyczyszczeniu konkurencyjnych selektorów kontekstu Docker i TLS.

Pliki jednostek systemu operacyjnego zestawu testowego są tworzone na wyłączność i śledzone na podstawie tożsamości, zawartości oraz uprawnień. Sprawdzony plan strażnika autoryzuje wyłącznie dokładnie to zastąpienie; czyszczenie odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet wtedy, gdy konfiguracja lub przejście zostaną przerwane. Są to odizolowane narzędzia kwalifikacyjne, a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności zapisuje fazę przejścia, oddzielne wyniki oraz czasy trwania dla HTTP i RPC właściciela, zwrócone tożsamości procesów, a także opóźnienie pętli zdarzeń obserwatora. Sprawdź wpisy `availability-probe-failed` w danych wyjściowych uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja zgłasza również powolne zapisy dowodu oczekiwanych logów zestawu testowego. Wpis `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczniki sond nawet wtedy, gdy późniejsza faza zakończy się niepowodzeniem. Przerwany koordynator zachowuje swoje wyjścia stdout i stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktów. Awaria procesu potomnego jest zgłaszana natychmiast, a nie ponawiana w ramach sprawdzania gotowości. Limity czasu sond HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się pomyślnie; pełne zachowanie logów jest odrębnym sprawdzeniem.
Do jednorazowej instalacji użyj [procedury przejścia strażnika](#updating-the-guardian). Przekazanie floty rozpoczyna się dopiero wtedy, gdy strażnik obsługuje ten protokół. Pierwsze środowisko administracyjne musi zostać zainstalowane za pomocą oddzielnie zakwalifikowanej ścieżki natywnej, zamiast zlecać starszemu strażnikowi wykonanie nieobsługiwanego przekazania floty.

### Opublikuj partię w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury
Linuksa oraz dokładnej wersji Node we flocie. Zaimportuj zapieczętowane katalogi na
koncie demona kontrolera. Potok wydawniczy może wykonać ten krok raz dla każdego
wariantu. Wiele serwerów może ponownie użyć jednej kompilacji.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, platformę docelową i wersję Node,
sumę SHA-256 środowiska uruchomieniowego, sumę SHA-256 skompresowanego archiwum
oraz rozmiar w bajtach. Ponowny import tej samej kompilacji jest bezpieczny.
Inne środowisko uruchomieniowe dla tego samego commita i platformy docelowej
wymaga wyjaśnienia rozbieżności kompilacji. Publikator może przyjąć obce
architektury bez uruchamiania zawartego w nich pliku binarnego Node. Tylko
lokalny publikator może podawać ścieżki w systemie plików.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zwalidowanego zwykłego pliku przed weryfikacją sumy kontrolnej zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa korzysta z `umask 077`; odbiornik nie zmienia maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy lub pozostałych użytkowników, dowiązania prowadzące poza zwalidowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybuuj, sprawdź i aktywuj {#distribute-review-and-activate}

Aby przeprowadzić wdrożenie kanarkowe, a następnie produkcyjne, podstaw rzeczywisty
40-znakowy commit i nazwy zarejestrowanych węzłów. Bez argumentów określających
węzły kontroler wybiera wszystkie zarejestrowane zdalne węzły w kolejności nazw.
Lokalny kontroler ma własną procedurę przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

W przypadku zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję,
kwalifikację i aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z opcją `--stage` kontroler dopasowuje każde działające środowisko uruchomieniowe
do dokładnego wariantu w katalogu, przesyła go przez zarejestrowane połączenie
SSH i zwraca się do docelowej instalacji o jego zweryfikowanie i zapisanie.
Wstępne przygotowanie (staging) zachowuje aktywny wybór. Pomiń `--stage`, aby
sprawdzić kompilacje już zainstalowane za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia
aktywację całego planu. Pomyślnie przygotowany plan zapisuje dokładny artefakt
wycofania, kandydata, bieżącą rewizję wyboru (`preflightSelectionRevision`,
wypisywaną przez `fleet rollout status` i pokazywaną w Konsoli w sekcji
**Szczegóły właściciela i wycofania**), identyfikator PID backendu, właściciela
oraz wykaz aplikacji.
Wiąże on również skrót efektywnej konfiguracji oraz dokładne identyfikatory i
rewizje operacji kopii zapasowych. CLI i Konsola pokazują te uprawnienia do
anulowania przed zastosowaniem planu; ukończone archiwa kopii zapasowych są
zachowywane. Jeśli nierozpoczęte przejście systemowe Linuksa w schemacie 5
zostało ukończone niezależnie przez bezpośrednią instalację, uzgodnij je za
pomocą `fleet rollout system-transition observe-external <inboxId> --review <sha256>`
i zamknij nieaktualny wpis dziennika `pending: 'prepare'` poleceniem
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

W Konsoli otwórz **Węzły → Nadzorowane aktualizacje backendu → Zaplanuj aktualizację**.
Wybierz commit z katalogu i zaznacz serwery w kolejności wdrażania kanarkowego
lub jawnie wybierz **Wszystkie zarejestrowane zdalne węzły**. Pusty wybór nie
autoryzuje całej floty. Włącz opcję **Przygotuj z katalogu kontrolera**, jeśli
wymagana jest dystrybucja. Sprawdź wyniki dla poszczególnych serwerów i wybierz
**Zastosuj sprawdzony plan**. Parametr `?rollout=<plan-id>` w adresie URL widoku
Węzły oraz polecenie `fleet rollout status <plan-id>` odnoszą się do tej samej
utrwalonej operacji. CLI i Konsola pokazują ogólny stan partii oraz wynik dla
każdego celu. Jeśli przygotowanie zostało zablokowane, sprawdź dotknięty cel w
Konsoli lub pole `data.targets[].reason` w wyniku
`omnitron --json fleet rollout status <plan-id>`. Powód opisuje sprawdzenie,
które zakończyło się niepowodzeniem. Na przykład, jeśli strażnik zgłasza operację
w toku, sprawdź tę operację przed przygotowaniem nowego planu. Oryginalne
potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Panel zaawansowanego pakietu źródłowego przestrzeni roboczej zgłasza oddzielną
operację starszego typu.
Po każdym pomyślnym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do następnego serwera. Jeśli Twoja procedura
akceptacyjna wymaga również przesunięcia znacznika replikacji, powodzenia
publicznej transakcji lub weryfikacji wyniku przez operatora, użyj jednego
planu dla wdrożenia kanarkowego. Zakończ tę weryfikację przed wysłaniem
drugiego planu dla pozostałych serwerów. Sesje administracyjne mogą
przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu pozwala
operatorom i obserwatorom śledzić postęp. Każda operacja na serwerze ponownie
sprawdza uprawnienia administratora, który ją zainicjował.

Prawidłowa rotacja puli może zmienić PID lub skrót wykazu aplikacji po
kwalifikacji. Jeśli wysyłka jeszcze się nie rozpoczęła, utwórz nowy plan i
sprawdź jego aktualne identyfikatory. Zachowaj oryginalne potwierdzenie do celów
audytowych. Odrzucenie z powodu nieaktualnego stanu nie stanowi dowodu na to, że
doszło do aktywacji ani że wykonano wycofanie. Po rozpoczęciu wysyłki sprawdzaj
oryginalny identyfikator. Śledź nadal trwającą operację i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie podąża za potwierdzonym przyznaniem uprawnień przez
kontroler dla następcy i zachowuje sprawdzoną konfigurację. Jego lista anulowań
jest pusta: wycofanie nie może anulować kopii zapasowych uruchomionych po
pierwotnym przeglądzie. Nowa aktywna próba musi się zakończyć, zanim wycofanie
będzie mogło opróżnić kolejkę aktywnych operacji. Historyczne plany bez
sprawdzonego dopuszczenia kopii zapasowych pozostają czytelne, ale nie można ich
aktywować; przygotuj nowy plan dla bieżącego protokołu.

### Cofnij zaakceptowany węzeł {#reverse-an-accepted-node}

Cofnij pomyślnie zaakceptowany, prawidłowo działający cel przy użyciu nowego
identyfikatora planu. Wskaż dokładnie jeden węzeł i podaj jego poprzedni pełny
commit źródłowy. Zachowane środowisko uruchomieniowe jest już zainstalowane, więc
pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź wynik JSON przed zastosowaniem planu. Potwierdź, że gotowy jest dokładnie
jeden cel oraz że tożsamość właściciela i PID nie uległy zmianie. Pole `previous`
musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole `candidate`
musi odpowiadać pełnej sumie SHA-256 zapisanej dla tego węzła w potwierdzeniu
wdrożenia w przód. Format JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, zatrzymaj dalsze aktualizacje i sprawdź
bieżący wybór, właściciela oraz wykaz aplikacji. Najpierw uzgodnij niepewne
potwierdzenie. Uzgodnienie obserwuje wynik bez jego cofania. Odrzucony plan
cofnięcia wymaga osobno sprawdzonej procedury odzyskiwania z izolacją (fencing).

### Śledź partię lub odzyskaj przerwane przekazanie {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa nadal. Z opcją
`--apply` interfejs CLI czeka na zakończenie kwalifikacji przed wysłaniem
sprawdzonej tożsamości. Użyj `--json` do automatyzacji oraz `--request-id <uuid>`,
gdy wywołujący potrzebuje idempotentnego planowania. Ten sam identyfikator wiąże
żądany commit, wybór węzłów oraz opcję wstępnego przygotowania. Zamknięcie
klienta po wysłaniu żądania pozostawia zaakceptowane zadanie po stronie
kontrolera.

W przypadku błędu aktywacji kontroler przestaje wysyłać operacje do kolejnych
węzłów i zapisuje zaobserwowany wynik. Przed wysyłką odrzucenie pozostawia
dotychczas działające środowisko na miejscu. Cel ze stanem `failed` może
oznaczać niezmienione oryginalne środowisko uruchomieniowe, PID i rewizję wyboru.
Cel ze stanem `rolled-back` wymaga dowodu na to, że doszło do aktywacji, a
następnie powrotu do przypiętego poprzedniego środowiska uruchomieniowego. Sama
obecność poprzedniego artefaktu nie dowodzi wycofania.

Potwierdzony kandydat z nieudaną gotowością może zostać zwrócony, gdy strażnik
nadal weryfikuje własność. Wcześniej pomyślnie zaktualizowane węzły zachowują
swoje zaakceptowane wersje. Partia może zatem mieć stan `failed`, podczas gdy
wcześniejszy cel ma stan `succeeded`, a późniejsze cele nigdy nie zostały wysłane.
CLI i Konsola zachowują te wyniki dla poszczególnych celów, w tym wiążący wynik
uzgodnienia, gdy kolejny odczyt jest niedostępny.

Potwierdzenie ze stanem `uncertain` po wysyłce blokuje nowe wdrożenie do momentu,
aż uzgodnienie sprawdzi bieżące dowody działania węzła. Uzgodnienie obserwuje
węzeł bez ponownego odtwarzania przekazania ani naprawiania wadliwie działającej
aplikacji. Jeśli nie można udowodnić tożsamości, operacja pozostaje niepewna. Po
sprawdzeniu wyniku końcowego utwórz nowy plan dla ewentualnych pozostałych
węzłów.

Klastry wielokontrolerowe z wyborem lidera wymagają izolacji (fencing) po stronie
odbiorcy między liderami; ten przepływ pracy odmawia wysyłki w takiej
konfiguracji. Aktualizacja właściciela wykonawczego, zmiana wersji Node lub
zastosowanie zmian schematu wymagają za każdym razem osobno zakwalifikowanego
przejścia. Lokalny kontener Konsoli podlega procedurze publikacji swojego
kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie w systemd zachowuje właściciela oraz bity uprawnień sprawdzonego
pliku usługi, również przy restrykcyjnej masce umask procesu. Zapisuje zwykły
plik tymczasowy na wyłączność, wymusza zapis jego buforów, ponownie sprawdza
pierwotną tożsamość i zawartość, a następnie atomowo zastępuje plik i wymusza
zapis buforów jego katalogu. Dowiązanie symboliczne pod którąkolwiek ze ścieżek
lub równoczesna zmiana powoduje odrzucenie podmiany zamiast podążania za
dowiązaniem.
