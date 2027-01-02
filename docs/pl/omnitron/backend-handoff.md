---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymiana płaszczyzny sterowania przy zachowaniu procesów aplikacji przez rezydentnego właściciela."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "9c5fa5ebfbad2af8"
---

# Wymiana backendu {#backend-replacement}

Wykonanie rezydentne oddziela backend od procesu, który jest właścicielem aplikacji. `omnitron backend upgrade` wymienia backend, podczas gdy rezydentny właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory oraz zapis logów na dysku. Żądania CLI i Console są wstrzymywane na czas wymiany, a po jej zakończeniu nawiązują połączenie ponownie; nie jest to nieprzerwana dostępność płaszczyzny sterowania.

Wykonanie rezydentne jest opcjonalne na systemach POSIX. Obsługuje tryb nienadzorowany oraz osobne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ z pojedynczą usługą jest odrzucany: odłączenie procesu potomnego nie zapewnia niezależnego posiadania usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Aby zapoznać się z wizualnym wprowadzeniem do pojęć właściciela, strażnika,
topologii węzłów oraz Console, zacznij od
[przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Przeznaczenie | Punkt wejścia | Zakres |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zapisanych stosów | `runtime update prepare` / `apply` | Poddaje przeglądowi pełny plan lokalny i może zrestartować wymienione w nim aplikacje; zob. [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego backendu rezydentnego | `backend upgrade <sealed-dist>` za pośrednictwem lokalnego nadzorcy | Zachowuje właściciela i procesy aplikacji. Flota nie może zaktualizować kontrolera, który zainicjował operację. |
| Wymiana zdalnych nadzorowanych backendów | `fleet rollout` lub w Console **Węzły → Nadzorowane aktualizacje backendu** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe pokwitowanie dla CLI i Console. |
| Inicjalizacja starszego niezależnego strażnika | Natywne `backend guardian prepare` i zweryfikowane `apply` | Osobne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu obszaru roboczego na sprzężonym hoście | `fleet upgrade` lub w Console **Zaawansowane · aktualizacje pakietu źródłowego obszaru roboczego** | Wykorzystuje starszy kontrakt host/aplikacja i może restartować aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki nadzorowanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga
okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie
przenoszą własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej
aplikacji zapisany przez `prepare` pozostaje progiem akceptacji podczas `apply`
oraz końcowej akceptacji. Wykrycie gorszego stanu zdrowia przy ponownym
sprawdzeniu odrzuca aktualizację przed dopuszczeniem operacji lub zmianą procesów
i pozostawia zweryfikowany plan bez zmian. Sama poprawa stanu zdrowia nie zmienia
skrótu przeglądu. Kontrole generacji, konfiguracji, ról środowiska uruchomieniowego
oraz infrastruktury nadal obowiązują; rotacja workera może nadal unieważnić
zweryfikowaną generację lub inwentarz.

Końcowa akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwatory źródeł,
zachowane uruchomienia, Console oraz natywną infrastrukturę w ramach jednego limitu
czasu obserwacji. Przejściowa gotowość podczas uruchamiania różni się od
konfliktującej własności i nieznanego wyniku. Przekroczenie czasu lub utrata
obserwacji zachowuje niepotwierdzone pokwitowanie; użyj
`runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego,
działającego kandydata bez kolejnego restartu. Zob.
[lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates),
aby poznać decyzje dotyczące odzyskiwania i polecenia.

Instalacja usługi natywnej kończy działanie, zanim RPC backendu będzie gotowe.
Podczas zweryfikowanej obserwacji uruchamiania polecenie `status` w formacie JSON
zgłasza `DAEMON_UNAVAILABLE` oraz ustrukturyzowany powód braku dostępności
(`stopped`, `stale`, `silent` lub `unknown`). Trzy pierwsze stany pozostają w
oczekiwaniu w ramach wspólnego limitu czasu; nieznane błędy transportu oraz
konfliktujące tożsamości przerywają akceptację. Brak RPC nigdy nie jest traktowany
jako sukces ani jako zgoda na uruchomienie kolejnego właściciela.

W bieżącej gałęzi `main` zimny start odpowiada za tworzenie Console za
pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Zweryfikowany
plan wybiera docelową instancję Console dla aktualizacji oraz dokładnie poprzednią
instancję Console dla przywracania, także wtedy, gdy tymczasowy backend
odzyskiwania ma inną wersję. Wcześniej wyłączona Console pozostaje wyłączona.
Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać
konkurencyjne `webapp start`. Przekazania backendu na ciepło zachowują działającą
Console. Gdy odzyskiwanie wymaga zasobów Console z innego wydania, komponent
zimnego startu musi ogłaszać `coldConsoleProtocol: 1`. Odzyskiwanie weryfikuje tę
możliwość oraz zachowany artefakt Console przed zatrzymaniem kandydata; starszy,
nieobsługiwany komponent pozostawia pokwitowanie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości.
`xec update local-stage` buduje i instaluje zapieczętowane naprawcze CLI bez jego
wybierania i bez wymogu działającego backendu. To CLI może odzyskać starsze dokładne
pokwitowanie bez aktywowania własnego środowiska uruchomieniowego. Na macOS wąska
ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego
właściciela kandydata, jego strażnika, wybrany artefakt oraz dowody natywnych
procesów. Zapisuje tego wycofywanego właściciela przed zatrzymaniem jego usług,
a następnie używa przywracania z pierwotnego planu. Działający backend, aplikacja,
worker, oczekująca operacja lub nieznana tożsamość procesu powodują odrzucenie tej
ścieżki. Pokwitowanie nigdy nie jest edytowane ręcznie, a zwykłe kontrole
odzyskiwania działającego backendu pozostają aktywne.

Dopuszczenie kopii zapasowych w ramach lokalnej aktualizacji podąża za trwałym
natywnym pokwitowaniem przez wymianę i przywracanie backendu. Harmonogramy są
wznawiane po zapisaniu końcowego pokwitowania bez osobnego powiadomienia o
zwolnieniu. Nieznane operacje kopii zapasowych zachowują swoje roszczenia do
zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Sprawdź, czy wykonywane narzędzie aktualizacji implementuje ten kontrakt, oraz
zweryfikuj niezależnie obserwowane role środowiska uruchomieniowego;
samo przygotowanie lub zainstalowanie artefaktu nie aktywuje go.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany
backend deklaruje kontrakty właściciela, których wymaga; właściciel ogłasza
kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą
intencję stosu, blokady dopuszczania oraz potwierdzone zakończenie procesów.
Zatrzymywanie stosu i dopuszczanie uruchomień obejmują ten sam pełny prefiks stosu,
w tym zachowane aplikacje ze starszymi nazwami zagnieżdżonymi. Obserwowanie i
odzyskiwanie nie mogą zrestartować takiej aplikacji, dopóki jej nadrzędny stos jest
zablokowany.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten
trwały mechanizm dla `{ project, stack, application? }`. Prywatne operacje Netron
`inspectExecution`, `stopExecution` i `enableExecution` wiążą zatrzymanie aplikacji
z jej generacją uruchomienia i rewizją nadrzędnego stosu. Blokada podrzędna
przetrwa restart właściciela; włączenie stosu nadrzędnego nie może jej usunąć.
Wznowienie aplikacji podrzędnej wymaga zaobserwowanej rewizji jej intencji.
Odzyskiwanie zainstalowanego stosu odrzuca oddzielnie zablokowaną aplikację
podrzędną przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są
odrzucani przed wywołaniem RPC lub zmianami stanu odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal
steruje bieżącym wykonaniem bez zapisywania tej trwałej blokady podrzędnej; nie
wolno jej używać do obiecywania wykluczenia po odzyskiwaniu podczas uruchamiania.
Nie ma też selektora Console ani CLI służącego do przełączania pojedynczej aplikacji
między jej drzewem roboczym a wydaniem. Jego aktywacja wymaga przejścia właściciela,
niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela jawnie
uzgodnij blokady podrzędne: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu
uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie
od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja
deweloperska. Właściciel weryfikuje bieżącą rewizję nadrzędną, każdą zachowaną
generację oraz brak aktywnych uchwytów procesów. Unieważnia przestarzałe obserwatory
źródeł i wycofuje wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa
wydań, infrastruktura i inne stosy pozostają nienaruszone. Zatrzymanie i
uzgadnianie współdzielą jedną granicę wykonania w locie; równoległe uruchomienie
nie może ponownie otworzyć stosu.

Kontroler zatwierdza istniejący wybór wydania SQLite za trwałą blokadą
zatrzymania. Nieudany zapis, utracona odpowiedź lub błąd obserwatora pozostawiają
stos zablokowany do inspekcji oraz jawnej ponownej próby lub wycofania. Automatyczny
start/wznowienie nigdy nie wycofuje zachowanych rejestracji. Ten kontrakt jest
opcjonalny dla przekazania backendu; starsi właściciele nadal obsługują niezmieniony
skład stosu i odrzucają zmianę grafu, zanim kontroler zmieni wybór. Aktualizacja
samego właściciela nadal wymaga okna serwisowego dla aplikacji. Zob.
[zmiana aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Przed planowaniem aktywacji uruchom **CLI kandydata** z poleceniem
`backend upgrade <sealed-dist> --check`. Weryfikuje ono tożsamość i kontrakty
właściciela wybranej instancji przed delegowaniem do strażnika lub opróżnieniem
backendu. Kontrola uruchamia się ponownie przed przygotowaniem przekazania, a
kandydat niezależnie weryfikuje swojego właściciela przed przejęciem kontroli.
Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania.
Niezgodność wersji również jest odrzucana; nie zakłada się, że wyższy numer wersji
jest wstecznie kompatybilny.

`backend status --json` zwraca `execution.ownerCapabilities`. Brak tego pola
oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego
właściciel nie ogłosił żadnego. `handoffSupported: true` opisuje mechanizm
przekazywania, a nie zgodność z każdym przyszłym backendem. Jeśli brakuje
wymaganego kontraktu, utrzymaj bieżący backend i przygotuj kontrolowane przejście
właściciela wraz z inwentarzem aplikacji, budżetami gotowości i planem wycofania.
Nigdy nie omijaj odrzucenia przez podmienianie aktywnych plików ani zmianę
ogłaszanej możliwości.

Kontrola wstępna kandydata ma 30-sekundowy limit czasu. Błędy zachowują
ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska
uruchomieniowego, identyfikatorem PID procesu potomnego, czasem trwania, ostatnią
zgłoszoną fazą ładowania, kodem wyjścia oraz ograniczonym stderr. Wyjście JSON z
CLI zachowuje te same szczegóły błędu przekazywane przez Netron. Komunikat o
postępie ładowania ma wyłącznie charakter diagnostyczny: dopuszczenie nadal wymaga
pomyślnej odpowiedzi protokołu. Przekroczenie czasu z fazą `not-reported` oznacza,
że nie otrzymano żadnego prawidłowego postępu; nie dowodzi konkretnej przyczyny
ani nie uzasadnia aktywacji kandydata.

Aktualizacja na ciepło wymaga `backendHandoffReviewProtocol: 1` po stronie
działającego backendu i jego strażnika. `--check --json` zwraca dopuszczenie tylko
do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz
dokładne próby kopii zapasowych. Może ono sprawdzić znaną własną kopię zapasową,
gdy odzyskiwanie ma stan `pending`; nie publikuje certyfikatu gotowości, nie
anuluje prac ani nie autoryzuje wycofania. Nieznane wyniki, operacje przywracania
oraz obce operacje nadal blokują przegląd.

Samodzielne `backend upgrade` jest operacją natychmiastową: uzyskuje świeże
dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy inspekcji, a nie
zapisaniu zatwierdzenia. Plany floty oraz local-sync zachowują zweryfikowane
dopuszczenie między wywołaniami.

Zastosowanie dopuszczenia wykorzystuje kontrole rewizji compare-and-set dziennika
operacji kopii zapasowych. Ukończona zweryfikowana próba jest obserwowana bez
ponownego wykonania. Nowa próba lub zmieniona aktywna rewizja wymaga świeżego
planu. Po opróżnieniu kontroler zamraża swój punkt kontrolny i porównuje z
przeglądem rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury i
natywne identyfikatory, środowisko wykonania, uprawnienie właściciela oraz
inwentarz aplikacji.
Kandydat sprawdza natywną infrastrukturę względem tego dokładnie zamrożonego
punktu kontrolnego przed wycofaniem. Utracone potwierdzenie przygotowania nie jest
ponawiane: przed kontynuacją sprawdź pierwotny bilet i punkt kontrolny.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend jest bezpośrednim właścicielem swoich procesów roboczych. Takich działających procesów potomnych (fork) i wątków nie da się przenieść do innego procesu nadrzędnego bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona, zanim rozpocznie wygaszanie lub zatrzymywanie czegokolwiek.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz działających zasobów oraz poprzednią kompilację. Scal poniższy fragment z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` i wystarczająco krótką ścieżkę dla gniazd Unix (najdłuższa wygenerowana ścieżka gniazda musi mieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach rozruchowych aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia oraz gotowość aplikacji, identyfikatory PID procesów potomnych, przynależność do puli i integralność zarejestrowanego środowiska uruchomieniowego. Procesy robocze rozruchu aplikacji korzystają z adaptera Omnitron oraz instancji Titan zainstalowanych w danej aplikacji, zachowując tożsamość DI niezależnie od drzewa zależności backendu (wpisy modułów klasowych otrzymują również dokładnie ten załadowany konstruktor `RootModule` w wywołaniu `afterCreate(app, RootModule)`, a zaufani właściciele podłączają dedykowanych wykonawców magazynu danych z pojedynczym przejęciem (single-claim) za pośrednictwem `@omnitron-dev/omnitron/storage-bootstrap`). Niezgodny lub brakujący adapter zostaje odrzucony z jawnym błędem.

## Budowanie i zapieczętowanie {#build-and-seal}

Buduj i testuj w osobnej kopii roboczej lub katalogu przejściowym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać prawidłowy plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie pieczętujące (freezer) kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji (kopiując ponumerowane pakiety ze współbieżnością równą 4, zachowując plik binarny Node 22 i odmawiając scalenia z istniejącym katalogiem głównym), przepisuje dowiązania pakietów wewnątrz artefaktu oraz zapisuje skróty (hashe) plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, aktualizacji pakietów ani operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety obszaru roboczego (workspace); ich wersje muszą być zgodne z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania (rollback). Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; niekompletny katalog `webapp` zostaje odrzucony. Pakiety bez interfejsu (headless) pomijają ten katalog. Dołącz frontend przed zapieczętowaniem zamiast modyfikować zainstalowany artefakt.

Podczas uruchamiania tego wydania używaj pliku wykonywalnego Node oraz CLI z tego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie do wycofania (rollback) w stałym magazynie instancji przed wygaszeniem backendu. Każdy katalog jest adresowany przez swój pełny skrót SHA-256 w lokalizacji `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie weryfikowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości zostaje odrzucony.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db` z wykorzystaniem istniejącego magazynu stanu demona i pełnej trwałości SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego (launcher). Wyłączna dzierżawa instalacyjna (lease) zapobiega równoczesnemu działaniu procesów aktualizujących lub wybierających wydanie; dzierżawę martwego instalatora można odzyskać. Zimny start współdzieli tę dzierżawę do czasu zakończenia inicjalizacji demona, co eliminuje wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego katalogu `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża on za wybranym wydaniem i używa pliku wykonywalnego Node pochodzącego z tego wydania. Standardowe ścieżki uruchamiania w tle (detached) oraz na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niezgodny wybrany artefakt powoduje błąd — nigdy niejawny powrót (fallback) do kopii roboczej źródeł.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po zakończeniu inicjalizacji, pozostawiając proces demona aktywnym. Program uruchamiający przekazujący wykonanie do wybranego środowiska uruchomieniowego oczekuje na ten proces i zachowuje jego kod zakończenia. Natywna kwalifikacja CLI obejmuje uruchamianie w tle, zainstalowane uruchamianie na pierwszym planie oraz przekazywanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC oraz ponowne wywołanie wobec już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

Polecenie `install` wyłącznie kopiuje i weryfikuje pliki. Polecenie `select` odrzuca działający backend lub właściciela, niedokończoną aktywację oraz niezgodne przejście migracyjne. Dla działającej instalacji rezydującej użyj polecenia `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania (handoff): zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Aktywny właściciel z istniejącymi aplikacjami nadal wymaga zweryfikowanego odzyskiwania zamiast uzgadniania przy starcie.

Zamiar aktywacji jest trwale zapisywany przed wycofaniem poprzedniego procesu; selektor jest zatwierdzany dopiero po sprawdzeniu publicznej gotowości i tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie do wycofania (rollback) po udowodnieniu, że backend nie działa, a wykaz zasobów właściciela nie uległ zmianie. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne przez stabilny program uruchamiający. Po pomyślnej aktywacji sprawdzone wydanie administracyjne staje się bazą rozruchową odzyskiwania (recovery bootstrap); nieudane wydanie kandydujące nie może go zastąpić. Późniejsze wycofanie do starszej wersji zachowuje to sprawne wydanie administracyjne.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem startowym jest baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowaj wydanie wybrane, wydanie do wycofania (rollback), wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela z jego pierwotnego artefaktu.

## Zastąpienie backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` weryfikuje zarówno artefakt kandydata, jak i artefakt wycofania
(rollback), bez opróżniania kolejki żądań. Gdy obecna jest zachowana
infrastruktura (w tym utrzymywane generacje bramy z checkoutu projektu),
operacja zastąpienia weryfikuje przejęcie **zarówno** przez kandydata, jak i
przez wersję wycofania — najpierw przed delegacją do istniejącego guardiana, a
następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem
starej wersji. Odmowy dotyczące kontenerów oraz węzłów równorzędnych (peer) są
rozróżniane za pomocą typowanych kodów problemów (`inspection-unavailable`,
`ownership-unverified`, `unhealthy`, `probe-unverified`, `probe-pending`,
`peer-unverified`, `peer-unhealthy`). Podczas akceptacji po uruchomieniu dla
niezmienionej, w pełni dopasowanej działającej alokacji kod `probe-pending`
(nieaktualna lub nieudana natywna sonda na nadal zdrowej generacji) odracza
akceptację w ramach okna obserwacji, zamiast kończyć się natychmiastowym błędem.
Polecenie `omnitron backend select <sha256> --check` obsługuje dodatkowo
opcję `--check-return <selected-sha256>` (niezgodną z `--schema-plan`), która
w jednej inspekcji tylko do odczytu (`returnCheck`) sprawdza środowiska
uruchomieniowe wdrożenia i powrotu, dwukierunkowe migracje oraz podglądy
infrastruktury na żywo dla zimnego startu. Raportuje ono również
`directPairRestartProtocol: 1`, gdy obsługiwane jest bezpośrednie zimne
zastąpienie A→C, oraz `infrastructure.ownerActions` (`redeliver` /
`inspect-receipt`) dla aplikacji nadzorowanych przez kontroler usług
użytkownika, które wymagają ponownego dostarczenia albo inspekcji potwierdzenia
przed zmianą właściciela. Polecenie `omnitron --json backend install` raportuje
`receiverRetentionProtocol: 1` podczas administracyjnych instalacji odbiorcy
i emituje zdarzenie `RuntimeCopyRefused` (`kind: 'runtime-copy-refused'`), gdy
wstępne kontrole rezerwy odrzucą operację przed rozpoczęciem kopiowania.
Aktywacja powtarza walidację przed wycofaniem poprzedniej instancji. Zmienione
pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie schematu
głównego wymaga osobnego, ścisłego planu opisanego poniżej. Przed otwarciem
publicznego ruchu przychodzącego zastąpienie sprawdza również istniejący
dziennik migracji za pośrednictwem współdzielonego runnera Kysera w Omnitronie.
Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują zgłoszenie
gotowości; ta kontrola nigdy nie tworzy historii ani nie wykonuje migracji.
Starsze wpisy bez sum kontrolnych pozostają jawnie oznaczone jako
niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne uruchomienie
migracji nie omija kontroli zgodności artefaktów.

Zastąpienie przechodzi przez następujące granice:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki (pipelines) oraz budowania wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron i uzgadnianie infrastruktury aż do wysłania ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydata oraz wycofania; sprawdź natywną tożsamość kontenerów i ich specyfikacje. Zapisz w prywatnym punkcie kontrolnym własność projektów, opóźnienia ponowień (retry backoff), konfigurację monitorowania oraz tożsamości aplikacji.
3. Wstrzymaj odpytywanie metryk i ewaluację alertów. Dokończ zbieranie wszystkich żądanych próbek potomnych i utrwal przyjętą partię danych. Poczekaj na zakończenie już rozpoczętej obsługi alertów. Po pomyślnym wykonaniu tych kroków zapisz nowe uprawnienie kontrolera, zanim pozwolisz mu na pierwszą mutację. Właściciel weryfikuje epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel dalej utrzymuje działające aplikacje i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat będzie gotowy.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczniki restartów. Dopiero wtedy dokończ wycofywanie poprzedniej instancji.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem starej wersji.** Obsługujący backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation`, aby wykryć niedokończoną aktywację, oraz
`omnitron --json status`, aby sprawdzić generacje właściciela i aplikacji.
Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, próbki w kolejce oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z commita `0f4b697b` lub jego potomka raportuje, na co
czekał w chwili upływu 30-sekundowego terminu. Na przykład `child metric sampling` oznacza
zaległe pobranie próbek, `metric storage flush` oznacza utrwalanie danych, a
`writing the firing delivery receipt` oznacza zapis do bazy danych po wysłaniu alertu.
Pola `pendingSamples` i `writing` pokazują stan kolejki metryk w tym momencie.
Utrwalanie metryk może się zakończyć, gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały jeden wspólny błąd przekroczenia limitu czasu metryk dla wszystkich tych oczekiwań.

Pula może zastąpić workera po przekazaniu zgodnie ze swoją zwykłą polityką recyklingu. Najpierw porównaj inwentarz zarejestrowany w momencie transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela do przyczyny recyklingu (na przykład `max_lifetime`) oraz jego kodu wyjścia.

Nieudany kandydat zostaje zatrzymany, a poprzedni artefakt jest uruchamiany w nowej epoce. Wycofanie nie używa ponownie starego uprawnienia. Brak możliwości udowodnienia tożsamości lub zachowania inwentarza zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub ponownie uruchomić.

Usługa, która zawiodła przed utworzeniem kontenera, może przenieść swój stan błędu, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od żądanej usługi i jej błędu; kandydat weryfikuje go ponownie i zachowuje stan błędu. Niedostępny demon Docker nie jest dowodem nieobecności. Brak wcześniej zaobserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny bez tego dowodu nadal blokują transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu uszkodzonej usługi na zdrowy.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwracanej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener raz. Jeśli
porównanie kanoniczne daje inny wynik, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich oryginalnej kolejności.
Nie wolno mu mieszać formatów porównywania między usługami ani próbować innych kolejności.

Po dopasowaniu monitor stosuje porównania kanoniczne. Zachowuje oryginalne
zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby przy powrocie.
Jeśli brakuje wymaganego dowodu, przekazanie zostaje zatrzymane. Zmieniony plik
bramy wymaga osobnej [przejrzanej aktualizacji konfiguracji](./releases.md#prepare-gateway).
Sam działający kontener nie dowodzi, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany rezydujący backend utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Wykorzystuje ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis blokuje mutację. Ostatnia migawka pozostaje prywatnie dostępna do diagnostyki, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje dane właściciela, rejestr projektów oraz ewidencję infrastruktury bez opróżniania ruchu przychodzącego, udostępniania kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonej mutacji wykonawczej ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki oraz budowania blokują certyfikację. Niezmienione migawki nie są przepisywane. Pole `execution.recovery` raportuje stan `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie oznacza problemu ze stanem zdrowia aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie bieżącego certyfikatu. Polecenie odmawia działania, gdy wykryje działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zewnętrznie zmodyfikowany rejestr projektów, zmienione uprawnienie właściciela/kontrolera albo dowolną różnicę w zarejestrowanym inwentarzu aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed zgłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje świeże, odseparowane (fenced) uprawnienie i korzysta z tej samej zwalidowanej ścieżki zastąpienia co planowana aktualizacja; nigdy nie powtarza uruchamiania aplikacji ani migracji.

Awaria podczas mutacji może pozostawić odzyskiwanie bez certyfikatu. Zmieniony inwentarz procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Wykorzystaj zgłoszoną przyczynę oraz prywatny dziennik do diagnostyki; nie zatrzymuj działającego właściciela, aby kontrola przeszła pomyślnie. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla polecenia `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli kandydat backendu opublikował już
  własny certyfikat odzyskiwania, zanim końcowa kontrola inwentarza zakończyła
  się niepowodzeniem, podejrzyj i zastosuj wycofanie poleceniami
  `omnitron backend recover <checkpoint> --certified-candidate --check` oraz
  `--review <sha256>`.
- **Zimne odzyskiwanie bieżącego stanu:** po zakończeniu działania przejrzanego
  procesu zapisującego w stanie wstrzymania `unconfirmed` sprawdź
  `omnitron backend installation --recovery` (`userServiceBinding`) i przejrzyj
  plan odzyskiwania za pomocą `omnitron backend recover --current-state --check`,
  a następnie zatwierdź go przez `--review <digest>`.
- **Punkt kontrolny guardiana i wstępnie sprawdzona aktualizacja:** przygotuj
  zastąpienie guardiana na podstawie istniejącego punktu kontrolnego
  odzyskiwania poleceniem
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>`
  albo wykonaj aktualizację powiązaną z zapisanym plikiem kontroli poleceniem
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu, ponowna walidacja i zautomatyzowana synchronizacja lokalna:**
  ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować na stderr zdarzenia
  postępu rozdzielone znakami nowej linii podczas `omnitron --json runtime update`.
  Dla niezmienionego lokalnego zakresu deweloperskiego użyj
  `pnpm exec xec update local-auto --status` oraz
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (czeka do 60 s
  z każdej strony na przejściowe certyfikaty odzyskiwania w stanie `pending` z
  kodem `code: 'execution-busy'` podczas zatrzymywania i uruchamiania; ponownie
  wykorzystuje zweryfikowane zainstalowane środowisko uruchomieniowe i pasujący
  przygotowany plan z poprzedniego `--dry-run`, buduje kontroler przyrostowo
  przez Turbo, rozwiązując weryfikator kontrolera z jego własnego pakietu,
  respektuje `OMNITRON_DEV_BUILD_ENV` dla jawnie dopuszczonych zmiennych
  środowiskowych kompilatora, a po akceptacji przekazuje czyszczenie do
  odłączonego workera w tle zapisanego w `runtime/accepted-cleanup.json`,
  zwalniając przestarzałe referencje ról w `runtime/local-updates/` wyłącznie w
  ciągłym łańcuchu zaakceptowanych przekazań właściciela),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) podczas łączenia z wcześniejszym
  lokalnym backendem sprzed wprowadzenia odzyskiwania po restarcie bramy z
  checkoutu, lub `pnpm exec xec update deploy` /
  `pnpm exec xec host-update --direct` dla aktualizacji hosta (w tym
  rezydujących przekazań `kind: 'user'` menedżera użytkownika w systemie Linux
  przygotowanych przez `xec host-operator --user-pair`, gdzie `verifyManagedBoot`
  ponownie weryfikuje zainstalowane potwierdzenia, pliki wykonywalne,
  infrastrukturę i drzewa wydań między restartami procesu rezydującego).
- **Zgodność wycofania dla Studio i Flows:** przed wycofaniem kontrolera do
  starszego zapieczętowanego wydania sprawdź plik
  `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz opróżnij
  lub odseparuj (fence) aktywne tury zespołów Studio, równoczesne sesje adapterów
  i transfery przepływów między węzłami równorzędnymi; starszy kontroler sprzed
  danego formatu dziennika nie może bezpiecznie ponownie otwierać nowszych
  rekordów pokoi ani transferów przepływów.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie obiecuje odzyskiwania po awarii właściciela lub hosta. Tryb bez zewnętrznego nadzoru nadal wymaga, aby operator lub zewnętrzny kontroler wywołał odzyskiwanie po potwierdzeniu, że backend nie działa.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Gdy włączone jest `executionHost.enabled`, polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w ścieżce `runtime/supervision-plan`, nie zatrzymując procesów ani nie ładując usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz definicje obu usług. W przypadku działającego backendu przygotowanie wymaga jego aktualnego certyfikatu odzyskiwania i pobiera zmienne środowiskowe z tego procesu. Operacja czeka do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby publikujący proces mógł dokończyć pracę. Każda próba powtarza kontrole dopuszczenia; certyfikat musi pasować zarówno do bieżącego PID backendu, jak i do wybranego środowiska uruchomieniowego. Przekroczenie czasu oczekiwania zgłasza konkretną odmowę i nie publikuje częściowego planu. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Instalacja zachowuje przygotowane środowisko przez cały czas przerwy, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny, nieobjęty nadzorem właściciel nie może w miejscu zmienić przynależności do usługi systemu operacyjnego: przed uruchomieniem `omnitron service install` należy przeprowadzić kontrolowane wstępne zatrzymanie. Instalacja odrzuca działający backend lub działającego właściciela, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj polecenia `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego zapieczętowane bajty, natywną kompatybilność oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje każdą rolę na podstawie jej własnego pliku wykonywalnego; instalacja wymaga identycznych skrótów właściciela i wybranego backendu oraz tego samego zakresu usług. Pozwala to na jawnie zakwalifikowaną kombinację odzyskiwania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak kompatybilności aplikacji ani schematu danych: należy je zakwalifikować osobno, z uwzględnieniem ewentualnych ograniczeń obserwacji źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie weryfikuje strukturę zapisanego planu, instancję, katalog wykonania, zakres usług oraz natywne tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko wraz z sekretami, nawet jeśli powłoka przygotowująca plan nie ma odpowiadających im zmiennych. Nieprawidłowy zapisany rekord jest odrzucany; przygotowanie nie zastępuje go wartościami domyślnymi powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odrzuca zmieniony wybór właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga ponadto, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne i nie miały żadnych zadań w kolejce, oraz ponownie sprawdza dowody dotyczące procesów przed zapisaniem aktywnych plików. Nieznane wyniki zapytań do systemu operacyjnego powodują odmowę instalacji. W przypadku planowanego okna właściciela najpierw wymagaj gotowego certyfikatu odzyskiwania, gotowego guardiana bez oczekującej operacji oraz ustabilizowanego wyboru środowiska uruchomieniowego; certyfikat może osiągnąć gotowość jeszcze przed zakończeniem przekazania.

Na czas okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji poleceniem `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem przeglądu. Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, przynależność oraz wybrane wydania, jednocześnie trwale wyłączając wznawianie aplikacji i blokując uruchamianie obserwatorów oraz mechanizmów odzyskiwania. Przed wyłączeniem natywnych usług właściciela zweryfikuj zakończenie procesów oraz każde potwierdzenie dla poszczególnych węzłów. Nie zastępuj tej operacji pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych; dokładne wydania i odzyskiwanie domenowe należy zakwalifikować osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom zweryfikowane wydania i sprawdź ich kondycję. Restart backendu lub właściciela nie może po cichu cofać zatrzymania serwisowego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia guardiana, do którego należą wszystkie generacje backendu. Wykorzystuje on te same funkcje zastępowania i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie z poziomu CLI są delegowane przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu określa katalog główny jego instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej polecenie. Odzyskiwanie pobiera instancję ze zweryfikowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonania. Guardian odrzuca aktualizację lub odzyskiwanie innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa kontrola kondycji wykonywana przez guardiana nie jest operacją operatorską. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej kontroli tylko do odczytu, maksymalnie przez dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamykanie jest odrzucane. Dopuszczenie powtarza kontrole izolacji przed rozpoczęciem pracy. Polecenie, którego limit czasu upłynął, nigdy nie zostaje wykonane później, a pole `operationPending` obejmuje także zarezerwowane polecenie. Poprawka znajduje się w guardianie: wymiana samego backendu nie zaktualizuje zachowania dopuszczania w starszym guardianie.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne PID usług launchd/systemd, swojego rodzica (guardiana) oraz — w systemie Linux — oddzielne grupy cgroup właściciela i backendu. Sama konfiguracja lub flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują swój przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci backendu pozostają w grupie procesów guardiana; właściciel oraz procesy aplikacji pozostają w swojej oddzielnej usłudze.

Jeśli backend zakończy działanie, guardian przywraca go wyłącznie na podstawie certyfikowanego punktu kontrolnego lub zapisanej przerwanej aktywacji. Jeśli zakończy działanie guardian, system operacyjny uruchamia go ponownie i stosowane są te same kontrole przynależności. Ponawiane próby odzyskiwania stosują ograniczone wydłużanie przerw (backoff) i zachowują przyczynę, gdy stanu nie da się udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; źródłowych dowodów dostarczają prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log`. Działający niezweryfikowany backend nigdy nie jest automatycznie duplikowany ani zabijany.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego rozruchu hosta. Niektóre klasyczne aplikacje korzystają z oddzielnych grup procesów, więc nowy właściciel nie może założyć, że wszystkie procesy jego poprzednika zniknęły. Trwałe potwierdzenie rozróżnia czyste zamknięcie, nowy rozruch hosta oraz niepewny stan przynależności procesów. Przed odzyskaniem właściciela należy uzgodnić pozostałe działające procesy; sama zmiana potwierdzenia nie jest uzgodnieniem. Zwykłe polecenie `omnitron down` zatrzymuje obie usługi i aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu inicjowane przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

W zakresie systemowym wykonaj przygotowanie jako niebędący rootem właściciel instancji poleceniem `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek w zgłoszonych ścieżkach. Jednostki systemowe wskazują to konto jawnie. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostki. Prywatny rekord nadzoru przechowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne wymiany **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Wymiana samego właściciela nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię przy użyciu pliku wykonywalnego Node i zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki inicjalizacji (bootstrap) aplikacji, kondycję operacyjną, uprawnienia prywatnego gniazda, tożsamość natywnego nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite w trybie online; przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania zmian (rollback) obok działającej instalacji.

Wymiana właściciela wymaga również sprawdzeń odzyskiwania aplikacji na zimno w obu kierunkach. Uruchom standardowe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów zarówno dla kandydata, jak i dla wersji wycofania (rollback). Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel zdoła załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania backendu nie kwalifikują takiego odzyskiwania. Rozbieżności deklaracji usuń przed rozpoczęciem okna; nie omijaj weryfikacji skrótów podczas odzyskiwania.

Procesy potomne i pule uruchamiane podczas inicjalizacji (bootstrap) używają zadeklarowanego dla aplikacji katalogu `cwd`, a w razie jego braku przechodzą na katalog projektu. Pliki trwałe powinny trafiać tam lub do jawnie skonfigurowanego katalogu danych, nigdy do zapieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę granicę za pomocą rzeczywistych procesów potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w drzewie zainstalowanego środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do konta root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przebieg `service install --prepare` nadal wymaga konta innego niż root dla nowych instalacji systemowych. Zatwierdzona przez administratora migracja istniejącej instancji należącej do konta root musi jawnie zachować tę tożsamość i prywatne ścieżki sterujące; nie uprawnia to do uruchomienia drugiego demona ani współdzielenia gniazd.

W trakcie zatwierdzonego okna wyłącz obserwowanie plików, zatrzymaj aplikacje w kontrolowany sposób, zweryfikuj zakończenie ich procesów, a następnie wycofaj starego demona. Włącz wykonywanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny zestaw aplikacji, kondycję operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów.

Planuj uruchamianie procesów i gotowość domenową osobno. Procesor strumieniowy może być aktywny podczas odbudowywania pełnego okna obserwacji; zdrowe połączenie lub działający PID nie dowodzą, że jego wyniki są użyteczne. Ustal budżet czasowy akceptacji na podstawie rzeczywistych wymagań obciążenia dotyczących danych, opóźnienia rozruchu oraz częstotliwości próbkowania. Na przykład pięciominutowe okno wejściowe może wymagać dodatkowej pełnej minuty na granicy przedziału. Ogólny czterominutowy limit czasu kontroli kondycji wymusiłby zbędne wycofanie zmian i spowodował drugą lukę w tych danych wejściowych.

Zapisuj najnowsze oczekujące sprawdzenie, jego przyczynę oraz czas, jaki upłynął od rozpoczęcia oczekiwania. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest kondycja domenowa. Zachowaj pierwotny wynik kontroli kondycji i wstrzymaj zależne wyniki do czasu jej pozytywnego przejścia. Nigdy nie fabrykuj kompletności danych, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie zdrowego kolektora, aby usunąć ostrzeżenie dotyczące okna danych. Uwzględnij te same wymagania gotowości podczas weryfikacji wycofania zmian (rollback). Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych wciąż oczekuje, raportuj te stany osobno i zweryfikuj odzyskanie przed zamknięciem wpisu z prac serwisowych.

Wycofanie zmian (rollback) przywraca przynależność do usług, konfigurację oraz zachowane środowisko uruchomieniowe. Najpierw musi jednak dowieść, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich migawką SQLite sprzed przejścia. Pozostaw środowisko uruchomieniowe i dzienniki wykonania z nieudanego przejścia do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustabilizowany, zapieczętowany, nadzorowany backend na podstawie wybranego środowiska uruchomieniowego, natywnego procesu nadrzędnego (guardiana) oraz oddzielnych grup cgroup właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostają odrzucone. Sprzężony przebieg `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Użyj polecenia `fleet rollout` dla zarejestrowanych zdalnych nadzorowanych backendów oraz `backend upgrade <sealed-runtime>/packages/0/dist` dla lokalnego nadzorcy. Zachowaj pakiety frameworka, do których wciąż odwołują się aplikacje.

## Metadane sum kontrolnych w istniejących migracjach {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie
zmienia jej operacji na schemacie. Wspólna kontrola zgodności używana podczas
wyboru na zimno oraz wymiany backendu dopuszcza taką zmianę wyłącznie wtedy, gdy
wszystkie pliki i katalogi migracji pozostają bez zmian, a składnia wykonywalna
rejestru jest identyczna po usunięciu tych właściwości sum kontrolnych
zapisanych jako literały. Nazwy, kolejność, zaimportowane powiązania `up`/`down`
oraz odwołania do migracji SQL muszą pozostać niezmienione. Dynamiczne wpisy,
zmienione ciała funkcji, hooki, dodatkowe instrukcje oraz zastąpienie już
zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich
importowania i bez wykonywania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. Kandydackie CLI
wyjaśnia to ograniczenie, zanim rozpocznie drenowanie czegokolwiek. Użyj
[istniejącej procedury aktualizacji guardiana](#updating-the-guardian), aby
zainstalować guardiana z obsługą `migrationChecksumMetadata: 1`, zachowując
wybrany backend, właściciela wykonania oraz procesy aplikacji. Następnie powtórz
`backend upgrade --check` oraz zweryfikowane przejście backendu. Nie wymaga to
wymiany właściciela; pozostałe zmiany możliwości właściciela pozostają osobną
operacją konserwacyjną.

Ta kontrola zgodności nie przepisuje ani nie adoptuje żadnych wierszy historii
migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, wraz z
ich oryginalnymi czasami wykonania. Wycofanie do starszego rejestru może usunąć
deklaracje sum kontrolnych, ale nigdy nie usuwa sum zapisanych w bazie danych.
Taki starszy runtime może nie być w stanie zweryfikować tych deklaracji; nie
wolno zgłaszać go jako nowego dowodu integralności. Zmieniony SQL lub schemat
nadal wymaga osobnego planu schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu są osobnymi operacjami. `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny launcher jest starszy niż te polecenia, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie powoduje jego wyboru ani aktualizacji działającego launchera. Po pomyślnej aktywacji backendu stabilny launcher używa wybranego wydania.

Przed przygotowaniem planu aktywuj most zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując dotychczasowy rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania rozumiejącego plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu zgodności jest odrzucany.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 stosuje ono ten sam świeży przegląd własności co przekazanie backendu: znana, lokalnie posiadana kopia zapasowa może działać dalej podczas inspekcji bazy danych. Ten przegląd nie anuluje kopii zapasowej ani nie poświadcza możliwości odtwarzania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu odtwarzania w stanie bezczynności; samo przygotowanie nie autoryzuje żadnych operacji DDL. Plan identyfikuje oba pełne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione treści migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie zgodne rozszerzenia w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka dla wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjęć do potoku. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje addytywne kolumny oraz ich dane. Nie może ono uruchamiać destrukcyjnej migracji wstecznej (down) w celu usunięcia zweryfikowanych żądań ani historii odtwarzania. Zakwalifikuj zachowane środowisko uruchomieniowe do wycofania pod kątem rozszerzonego schematu oraz jego publicznej projekcji DTO.

Zastosowanie planu ponownie weryfikuje działającą instancję oraz wybór wersji. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Uzyskanie blokady bazy danych jest ograniczone do pięciu sekund na każdą blokadę, a pojedyncze instrukcje — do sześćdziesięciu sekund; zablokowana baza danych zwraca błąd zamiast nieograniczonego oczekiwania na zmianę schematu. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany w historii, dryf, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne treści w kolumnie sumy kontrolnej Kysera dopuszczającej wartość null. Istniejące nazwy, znaczniki czasu oraz nieznane historyczne sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją dotychczasową blokadę. Wdrożony dziennik oraz tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe zgodności akceptuje przyszłą historię migracji wyłącznie wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, oryginalnym treściom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno w sytuacji, gdy migracja zostanie zatwierdzona, ale koordynator ulegnie awarii przed oznaczeniem planu jako ukończonego. Nieznane przyszłe wiersze lub wiersze bez sumy kontrolnej są odrzucane. Środowisko uruchomieniowe zgodności nie może wycofać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje
migrację PostgreSQL `018_host_storage_alert` na węźle master oraz migrację
`002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny
backend, który potrafi odróżnić alerty wygenerowane lokalnie od zdarzeń
otrzymanych z uwierzytelnionego węzła. Omnitron weryfikuje zachowany moduł
zapisujący oraz dokładną treść migracji. Poprzednie zdarzenie, którego
pochodzenia nie można ustalić, pozostaje w historii jako niezweryfikowane. Węzeł
master wiąże nowy schemat z oboma zapieczętowanymi środowiskami uruchomieniowymi
w swoim lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją migrację podczas
uruchamiania i może wrócić do tego zgodnego backendu z nienaruszoną lokalną
historią.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostu zgodności, użyj `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie walidują zastosowany plan i bazę danych; `--schema-plan` nie jest ogólnym obejściem zgodności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak wymagana jest możliwość wycofania.

Od wersji Omnitron 0.4.13 zatrzymana instancja administrowana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest badana przez prywatne środowisko administrowane. Oryginalny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować kompletne drzewo migracji węzła master oraz węzłów z wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne oraz historia są ponownie walidowane. Inspekcja korzysta z sesji PostgreSQL tylko do odczytu. Nie wiąże się to z żadnymi operacjami DDL ani nowym zatwierdzeniem. Nadal obowiązują standardowe wymaganie zatrzymania usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie zablokować starszy backend, nawet jeśli jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji addytywny schemat może być już zatwierdzony.
Dla poprawionego kandydata o **identycznych definicjach migracji** przygotuj nowe
powiązanie z zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje oryginalne zapieczętowane środowiska uruchomieniowe,
tożsamość bazy danych, kolejność w rejestrze, treści migracji, sumy kontrolne
oraz pełną historię wykonania. Zachowuje ono pierwotny punkt odniesienia;
historyczne nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego
powiązania uzyskuje tę samą blokadę migracji i nie wykonuje żadnych operacji DDL,
gdy zweryfikowane rozszerzenie jest już ukończone. Niedokończony plan trzeba
najpierw wznowić; nowa migracja, zmieniona historia lub obce środowisko
uruchomieniowe wycofania są odrzucane. Oryginalny plan oraz potwierdzenie
pozostają dostępne na potrzeby audytu i wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle master. Przejścia lokalnych baz SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz edycje wdrożonych treści migracji wymagają osobnego wdrożenia. Żaden publiczny endpoint Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

`omnitron backend guardian` obsługuje guardiana niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikowanych usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go wykonuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do polecenia `guardian prepare` przekaż katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana odnajduje własne pliki na podstawie manifestu środowiska uruchomieniowego. Zatwierdzone wycofanie zmian wykorzystuje zapisany artefakt każdej roli, gdy wersje te różnią się od siebie.

Użyj uruchomieniowego środowiska administracyjnego udostępniającego opcję `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania systemu Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź pola `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze potwierdzenie z `checked: false`, co nie stanowi świeżej kontroli gotowości. Zastosowanie planu wykonuje te kontrole ponownie w ramach dzierżawy instalacji.

Po zapoznaniu się z aktualnymi dowodami zastosuj ten sam plan oddzielnie.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi z wersji sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` wersji kandydującej oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane środowisko administracyjne, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także utrwala prywatny plan. Nie zatrzymuje ono usług. Zapis ten zawiera oryginalną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Działający backend udostępnia ścieżkę swojego publicznego gniazda poprzez uwierzytelnioną prywatną usługę sterującą. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładne lokalne próby utworzenia kopii zapasowych, które przejście może anulować. Przygotowanie i `--check` jedynie dokonują inspekcji tych operacji. Przywracania, operacje o nieznanym wyniku oraz operacje bez potwierdzonej lokalnej własności pozostają blokerami.

Polecenie zastosowania przekazuje sprawdzone referencje do standardowego przekazania backendu. Przed przygotowaniem, a następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starego guardiana, przejście ponownie waliduje wybrany artefakt backendu i kontrakt przejęcia. Próba, która została już zakończona, jest obserwowana bez ponownego wykonania; nowa lub zmieniona aktywna próba wymaga utworzenia nowego planu. Po opróżnieniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie guardiana w systemie operacyjnym, podmienia jego jednostkę i prywatną konfigurację oraz uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania CLI i Console zostają wstrzymane na czas przywracania sterowania backendem.

W razie utraty odpowiedzi z etapu przygotowania plan pozostaje w stanie `preparing` z utrwalonym skrótem SHA-256 `prepareBinding`, który wiąże identyfikator planu, skrót środowiska uruchomieniowego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczonym przy przerwaniu). Kontynuacja tego samego planu musi zaobserwować jego oryginalny bilet kontrolera i pasujące powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu na podstawie brakującej odpowiedzi.

Pula może poddać proces roboczy recyklingowi, gdy plan oczekuje na weryfikację. Jeśli kontrola tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem starego guardiana, przygotuj nowy plan i sprawdź jego nowy PID oraz dowody dotyczące inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga inspekcji jego oryginalnej fazy i punktu kontrolnego.

Plan można wznawiać: po przerwaniu pracy koordynatora uruchom to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub kolidującą aktywację. Ukończony plan zwraca swoje oryginalne potwierdzenie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby powrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a kontrole zgodności wersji kandydującej backendu pozostają w mocy.

Podmiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną, niezależnie zatrzymywalną jednostką. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Zastosowanie planu ponownie weryfikuje te właściwości i zachowuje konto, środowisko oraz katalog roboczy jednostki. Dla instalacji starszych niż przekazanie floty objęte barierą przygotuj i sprawdź osobny plan guardiana. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux kompletna grupa cgroup guardiana musi zawierać wyłącznie zapisanego guardiana i backend, bez żadnych niepustych potomnych grup. Odmowa zgłasza względną grupę oraz oczekiwane i zaobserwowane PID-y oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Kontrola stanu zdrowia może na krótko uruchomić inny proces w grupie głównej. Podczas przygotowania oraz przy kontroli granicy zatrzymania po opróżnieniu w `applySupervisorTransition` Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy obecne są oba oryginalne procesy (`observeServiceFence` z wywołaniem zwrotnym `revalidate`). Weryfikuje wtedy te same okresy życia procesów i ponownie waliduje inwentarz właściciela, rekord rozruchu, plan przejścia, wybór oraz aktywację po zakończeniu przejściowego procesu potomnego, zanim zatrzyma jednostkę guardiana (nigdy nie powtarzając przygotowania, aktywacji ani wycofania). Jeśli odmowa się utrzymuje, sprawdź zgłoszone PID-y. Brakujący proces, niepusta grupa potomna lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Przegląd i zastosowanie sprawdzają bieżący zakres natychmiast, włącznie z kontrolą przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako zbiór procesów bez ustalonej kolejności i może powtórzyć PID podczas odczytu. Czytnik normalizuje kolejność oraz powtórzone wpisy, zachowując przy tym ścisłe odrzucanie dodatkowych lub brakujących procesów. Okresy życia procesów, tożsamości plików wykonywalnych oraz przynależność do cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie zwalnia z tych kontroli. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę odczytu zajętej migawki raz po 250 ms. Pozwala to uniknąć wielokrotnego próbkowania krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego cyklu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku i rewizja własności muszą nadal się zgadzać. Trwale zajęty stan pozostaje jako `pending`, a zatrzymanie monitora anuluje zaplanowane ponowienie.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela to operacja serwisowa odrębna od przekazania backendu. Opróżnij aplikacje poprzez prywatną usługę sterującą właściciela, zweryfikuj, czy ich PID-y zostały zakończone, zażądaj łagodnego zamknięcia właściciela i poczekaj na jego trwałe czyste potwierdzenie przed wyładowaniem lub podmianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd właściciela używają `SendSIGKILL=no`, zachowując jednocześnie swoją cgroup oraz `Restart=no`. Przekroczenie limitu czasu zatrzymania pozostawia nierozwiązane procesy do jawnego odzyskania; nie upoważnia to do wymuszonego zabicia. Istniejące zainstalowane jednostki zachowują swoje stare ustawienia do czasu zatwierdzonej aktualizacji jednostki. launchd zachowuje swój skończony limit czasu systemu operacyjnego: zakończ prywatne łagodne zamknięcie przed wyładowaniem jego zadania, zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel rejestruje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia pracy menedżera procesów. Dowolny nieudany krok zatrzymania aplikacji, opróżnienia menedżera, zakończenia lub utrwalenia stanu uniemożliwia wydanie czystego potwierdzenia; kolejne wywołania zamknięcia zachowują ten nieudany wynik. Natywne okresy życia PID-ów oraz puste grupy procesów muszą być nadal weryfikowane niezależnie. Publiczna operacja aplikacji `stopAll` pozostawia menedżera w stanie zdatnym do dalszego użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj nieczyste potwierdzenie i natywny dziennik. Odzyskiwanie wymaga dowodów dotyczących zapisanego okresu życia właściciela, zatrzymanego inwentarza aplikacji oraz pustych grup procesów w systemie operacyjnym; sama zmiana potwierdzenia nigdy nie jest dowodem. Zachowaj te dowody oraz oryginalne potwierdzenie podczas zapisywania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI zapieczętowuje natywną obserwację przed oddzielnie zatwierdzonym opróżnieniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane poprzednie tożsamości właściciela przestały istnieć oraz że nie ma aktywnego gniazda właściciela. Przetrwały backend/guardian i jego gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do przeglądu. Muszą one zostać zatrzymane wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami przed wydaniem potwierdzenia. Przygotowanie nigdy nie autoryzuje opróżnienia ani nie uruchamia nowego właściciela. Zastępczy właściciel sprawdza te same dowody pod blokadą jądra na dziedziczonym deskryptorze (`lockf` w macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez konieczności usuwania nieaktualnego pliku blokady. Oryginalne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis zużycia zapobiega ponownemu użyciu w przypadku przerwanej publikacji potwierdzenia.

Dowody dla macOS wiążą domenę launchd i UUID sesji rozruchu, identyfikatory czasu utworzenia PID-ów, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda Unix katalogu wykonawczego. Obejmują one także procesy robocze inne niż Node. Bariery hosta oraz okresu życia procesu współdzielą stabilny `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie jest dowodem ponownego uruchomienia. Nieczyste starsze potwierdzenie zostaje zachowane i można je powiązać z bieżącym UUID wyłącznie poprzez jawne zapieczętowane uzgodnienie. Czyste starsze potwierdzenia zamknięcia pozostają ważne dla zwykłego uruchomienia; składanie logów zachowuje nieporównywalne aktywne starsze procesy zapisujące. Czasy utworzenia procesów są zbierane w UTC za pośrednictwem jednego wspólnego kontraktu tożsamości dla odzyskiwania logów, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość oparta na czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może udowodnić zakończenia procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania dla macOS używają protokołu 2, więc wcześniejsze narzędzia odzyskiwania je odrzucają, zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj bieżącego narzędzia odzyskiwania oraz właściciela; starszy właściciel wymaga oddzielnie zatwierdzonej zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują starsze pole czasu utworzenia o wartości null obok kanonicznego okresu życia, aby starsze backendy ostrożnościowo zachowywały aktywny proces zapisujący podczas wycofania zmian. W przeciwieństwie do grup cgroup systemu Linux, grupy procesów nie są w stanie ujawnić niezapisanego procesu, który odłączył się i został przepięty do innego rodzica przed obserwacją. Dostarcz kompletną zapisaną kohortę i niezależnie skontroluj opróżnienie; niekompletne natywne obserwacje powodują odrzucenie odzyskiwania. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana kierowania logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez aktualną wersję Omnitron zachowuje strukturalny strumień stdout wraz z stderr; systemd korzysta z natywnego dziennika. Ścieżki i granice retencji opisano w dokumencie [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładnie to samo środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę restartu. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie miejsce docelowe stdout. Przygotuj wycofanie zmian przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawi stdout działającego właściciela. Zatrzymaj backend i właściciela w sposób łagodny, zweryfikuj czyste potwierdzenie zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend i dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON i stderr trafiają do miejsca docelowego. Jeśli uruchomienie lub stan zdrowia aplikacji zawiedzie, zatrzymaj łagodnie zadania kandydujące i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych oraz dane eksperymentów; nie nadpisuj nowych zapisów nieaktualną migawką bazy danych. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchomienia drugiego właściciela.

## Długotrwałe klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydentnym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza właściciela i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela wykonania przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu na żądanie; wolne żądanie monitorowania nie może gromadzić porzuconych odpytań ani przerwać długotrwałej operacji aplikacji. Błąd potwierdzenia zgłasza odrębną diagnostykę niż błąd obserwacji. Obie zostają rozwiązane po pomyślnym zakończeniu odpowiadającej im operacji.

Równoległe żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja odtwarzania czeka na jej zakończenie, wraz z utrwaleniem i potwierdzeniem, zamiast kończyć się przedwcześnie tylko dlatego, że okresowe odpytywanie jest już w toku. Nieudany zapis lub brak potwierdzenia nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie łączą się przy następnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie usług, serializację, zdalne właściwości i transport strumieniowy.

Powtarzające się lub równoległe wywołania `Netron.connect(address)` współdzielą w tej instancji jedno trwałe połączenie z węzłem równorzędnym (peer). Jawna podmiana anuluje nieaktualną zaplanowaną próbę ponownego połączenia. Oddzielne podmioty uwierzytelniania lub niezależnie utrzymywane połączenia wymagają osobnych instancji Netron o unikalnych identyfikatorach.

Uzgadnianie połączenia (handshake) w transporcie binarnym ma ograniczony czas życia. Rozłączenie natychmiast odrzuca niedokończone połączenie; zatrzymanie instancji Netron anuluje oczekujące uzgodnienia połączeń oraz timery ponownego łączenia. Opóźnione rozłączenie pochodzące z poprzedniego połączenia nie może usunąć nowego węzła równorzędnego o tej samej tożsamości.

Wywołanie wysłane przed awarią połączenia jest natychmiast odrzucane z błędem `TransportLostError`, zawierającym jego `pendingPacketId`. Oznacza to nieznany wynik operacji, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono automatycznie ponawiane:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Strumienie na żywo i referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęta praca jest dokańczana. Wymuszone rozłączenie może mimo to sprawić, że odpowiedź stanie się niedostępna. Dostarczanie utrwalonych logów i metryk odbywa się w ramach osobnego protokołu: dzienniki i kolejki wychodzące zachowują oryginalne identyfikatory do momentu potwierdzenia zatwierdzenia w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć. Zobacz [przechwytywanie, utrwalanie i odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo oraz dowolne procedury obsługi zdarzeń nie zyskują gwarancji trwałego dostarczania wyłącznie dzięki ponownemu połączeniu transportu.

Zaktualizuj długotrwałych konsumentów do tego klienta, zanim zaczniesz polegać na wymianie backendu. Aktualizacja backendu nie może podmienić kodu klienta załadowanego już w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają osobnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij tę zależność niezależnie od backendu, zwłaszcza w przypadku aplikacji z zarejestrowanymi kontrolami integralności środowiska uruchomieniowego.

## Krótkotrwałe próby połączenia z gniazdem {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do momentu otrzymania pierwszego powitania od serwera, sygnału EOF albo upływu ograniczonego limitu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej ścieżce bez właściciela zezwala na usunięcie. Zapobiega to natychmiastowemu zamknięciu połączenia tuż przed tym, jak zachowana aplikacja wyśle swoje powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie po zamknięciu połączenia i obserwuje wynik operacji zapisu. Oczekiwane zamknięcie przed uzgodnieniem połączenia jest zdarzeniem poziomu debug; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu transportu: nieudane wywołanie RPC aplikacji wymaga osobnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację oraz zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Potrzebny jest status tylko do odczytu, gdy publiczne RPC jest niedostępne | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` zwraca fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Stan przygotowania, oryginalny backend się nie wycofał | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia jego działanie |
| Backend się wycofał lub kandydat zakończył się niepowodzeniem; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, lecz publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie `prepared` w instalacji użytkownika macOS objętej nadzorem po tym, jak przywrócone źródło opublikowało `ready` i zakończyło działanie | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację tego samego wydania |
| Znacznik backendu należy do niepowiązanego aktywnego procesu lub do pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; zbadaj proces lub przerwij przygotowanie, które nie doprowadziło jeszcze do wycofania |
| Właściciel uległ awarii, inwentarz uległ zmianie lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie jest odrzucane; przed zaplanowaniem prac serwisowych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwały przydział przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną wymianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać po niepowiązanych zmianach w konfiguracji lub aplikacjach.

W przypadku objętych nadzorem instalacji użytkownika w systemie macOS, w których
poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie
`prepared`, odzyskiwanie przygotowanego źródła wymaga zastępczego procesu
nadzorującego (guardian) ogłaszającego `preparedSourceRecoveryProtocol: 1`.
Wymiana procesu nadzorującego weryfikuje zarówno zakończony PID, jak i wyładowany
nadzór launchd między poleceniami `bootout` i `bootstrap`, oraz zapisuje stan
`started` przed `bootstrap`, aby wznowienie przerwanego kroku nigdy nie
wywoływało zduplikowanych poleceń `bootout` ani `bootstrap`. Podczas trwałego
wstrzymania guardian anuluje wyłącznie dokładnie pierwotny niezatwierdzony bilet
i żąda jednego biletu zastępczego ze swoim utrwalonym `controllerId`, zamiast
ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu `preparedSource`
zawieszona sonda stanu Dockera z przekroczonym limitem czasu (`exitCode: -1`)
może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie dla
identycznego identyfikatora kontenera, wartości `startedAt`, stanu
running/healthy oraz ściśle rosnących znaczników czasu. Polecenie
`omnitron backend installation --recovery` oddziela kontrole środowiska od
kontroli procesu zapisującego i raportuje dokładne kategorie `stateMismatch`
(`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas
kontynuacji z opcją `--certified-source` rotacja puli workerów jest dozwolona
tylko wtedy, gdy przynależność aplikacji, generacje, obserwowane zasoby
(watches) i liczba workerów są zgodne, a przejęcie natywnej infrastruktury
pomyślnie przejdzie ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` raportuje PID/tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokery. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Backend nie wnioskuje na podstawie awarii kanału sterującego, że aplikacje się zatrzymały. Pole `execution.connection` raportuje `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest uznawana za niedostępną jeszcze przed zwróceniem błędu przez nieudane żądanie. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego statusu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Settings → General w Console wyświetla te same informacje o połączeniu oraz PID procesu nadzorującego (guardian) dla niezależnego nadzoru; jego pasek stanu oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają zmianę `df0cf685`, rutynowe
odpytania statusu i kontrole przekazania wymieniają tożsamości procesów, stan
działania oraz kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji
odczytuje ich końcówkę na żądanie. Podczas aktualizacji kroczącej starszy węzeł
równorzędny nadal korzysta z pełnego inwentarza. Standardowe polecenie
`omnitron logs` nadal odczytuje przechwycone rekordy, w tym zachowaną historię.

Ograniczony bufor bieżących obserwacji właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend zapisują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i zawartość dopiero po zatwierdzeniu w bazie danych oraz projekcji do pliku. Wartość `capture: legacy-owner` identyfikuje starszą, ulotną ścieżkę, w której bieżące komunikaty logów mogą być obcinane do 4096 znaków; sama aktualizacja backendu nie może tego naprawić. Niepotwierdzone bieżące obserwacje mogą zostać odtworzone po wymianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Skorzystaj ze [statusu przyjmowania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji, aby ocenić trwałe dostarczanie niezależnie od bufora bieżącego.

Role przeglądającego, operatora i administratora przypisane ludziom oraz jawna tożsamość obserwatora sieci mesh mogą odczytywać status backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać dostępu do tego prywatnego adresu sterującego. Netron egzekwuje politykę wywoływania metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny na gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki do artefaktów wykonywalnych są akceptowane wyłącznie przez lokalny interfejs administracyjny.

Lokalna topologia aplikacji pozostaje po stronie właściciela. Publiczne transporty backendu ponownie nawiązują połączenie podczas aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych wcześniej przez transport Netron demona nie są automatycznie przekierowywani do właściciela; przed włączeniem rezydentnego wykonania zweryfikuj te integracje.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub osobno skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności specyficzną dla instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi wykazać własność za pośrednictwem swojego montowania konfiguracji, zanim będzie mógł zostać zastąpiony lub zatrzymany. Zamknięcie instancji bez włączonej aplikacji Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji oraz infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne adresy nasłuchiwania oraz osobna konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty administrowanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na
maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem
systemd. Wszystkie hosty docelowe muszą mieć przypięty klucz hosta SSH,
prawidłowo działającego właściciela wykonania oraz strażnika ogłaszającego
`kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej kolejności i
weryfikuje każde przekazanie przed skontaktowaniem się z kolejnym serwerem w celu
aktywacji. Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie
kandydata `backend upgrade --check`. Dzięki temu CLI, Console i lokalna
aktualizacja korzystają z tych samych kontraktów właściciela, poświadczonego
zakresu bazy danych oraz reguł zgodności migracji. Samodzielny węzeł roboczy
sprawdza swój rejestr SQLite; kontroler lub dołączony węzeł roboczy sprawdza
również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają strażnika,
który potrafi je zweryfikować. Faktyczne zmiany schematu nadal wymagają osobnej
procedury przejścia bazy danych; aktualizacja floty nie stosuje migracji ani
nie omija odmowy strażnika. Nadzorca ponownie weryfikuje tożsamości kandydata
oraz działającej instancji podczas stosowania przejrzanego planu.

W przypadku starszego strażnika zakwalifikuj jego przejście na natywnym
systemie Linux przed oknem serwisowym. Uruchom środowisko testowe z repozytorium
na odizolowanym natywnym hoście albo użyj przepływu pracy
**Kwalifikacja przekazania administrowanego backendu**, podając pełne commity
wersji obsługującej i kandydującej oraz dokładną docelową wersję Node.
Publikacja w serwisach GitHub i npm nie jest wymagana do kwalifikacji ze
zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne artefakty
oraz testowane role środowiska uruchomieniowego; test wyłącznie w kontenerze
nie kwalifikuje natywnego nadzoru nad usługami. Test uruchamia aplikację,
wymienia strażnika, weryfikuje tożsamość właściciela oraz sprawdza aktualizację
i wycofanie backendu, kontrolując przy tym żądania i logi aplikacji.
Pełny natywny scenariusz najpierw aktualizuje strażnika, a następnie weryfikuje
pod jego nadzorem wymianę i wycofanie backendu, odzyskiwanie po awarii oraz
wycofanie strażnika przy przerwanym działaniu koordynatora. Osobny scenariusz
`--backend-only` celowo zachowuje pierwotnego strażnika i kwalifikuje wyłącznie
tę węższą operację.

To samo natywne środowisko testowe kwalifikuje również wymianę właściciela
wykonania za pomocą flagi `--owner-roundtrip`. Weryfikuje ono, że przejrzany
zakres zasobów obejmuje wyłącznie jego prywatną aplikację licznika oraz żadnych
posiadanych kontenerów, po czym wykonuje standardowe zatrzymanie stosu
powiązane ze skrótem (digest). Ta sama operacja działa zarówno z zachowanym
starym backendem, jak i z kandydatem; to środowisko testowe nie kwalifikuje
osobnego rozszerzenia zachowywania infrastruktury. Potwierdza ono czyste
zamknięcie starego właściciela, wybiera kandydata przez publiczne CLI i ponownie
uruchamia unikalne testowe usługi systemu operacyjnego. Stos musi pozostać
zatrzymany do momentu jawnego uruchomienia. Środowisko testowe powtarza całą
sekwencję dla wycofania, dokładnie porównuje istniejący dziennik migracji i
sprawdza, czy każdy zarejestrowany proces testowy zakończył działanie. Dziennik
producenta jest porównywany z trwałymi wierszami logów SQLite podczas obu zmian
właściciela: znaczniki czasu i wielowierszowy tekst muszą się zgadzać, bez strat
ani duplikatów. Każda prywatna usługa właściciela/strażnika w systemie Linux ma
limity 2 GiB pamięci, jednego CPU i 128 zadań, włącznie z procesami potomnymi.
Ten scenariusz wymaga wstrzymania aplikacji w rzeczywistej instalacji; udane
przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, strażnik i obsługujący backend mogą korzystać z trzech
różnych środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i
zakwalifikuj dokładną kombinację za pomocą flag `--initial-guardian` oraz
`--initial-backend`; obie domyślnie wskazują artefakt właściciela, jeśli zostaną
pominięte. Wycofanie przywraca każdą pierwotną rolę. Na przykład z katalogu
głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski i przypięte wydanie aplikacji w ramach tej
samej wymiany właściciela, dodaj do polecenia flagi
`--application-sdk <installed-package>` oraz
`--application-sdk-commit <full-sha>`. Pobierz wartość SHA z przejrzanego
wydania aplikacji. Przed utworzeniem usług środowisko testowe weryfikuje nazwę
zainstalowanego pakietu, czysty znacznik kompilacji oraz commit. Wynik zapisuje
commit frameworka aplikacji obok commita właściciela wykonania i skrótu
artefaktu. Umożliwia to obsługę SDK aplikacji wydawanego niezależnie od
kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla danego hosta
i jego dokładnej wersji Node. Środowisko testowe korzysta z prywatnych danych
aplikacji oraz unikalnych zadań launchd/systemd. System Linux wymaga uprawnień
do tworzenia odizolowanych usług systemowych. Natywna kwalifikacja w serwisie
GitHub obejmuje wymianę i wycofanie właściciela z wybraną poprzednią i
kandydującą wersją; działający właściciel w osobnej wersji nadal wymaga
sprawdzenia dokładnej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego środowiska
testowego z flagami
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` oraz `--backend-only`. Plik JSON musi należeć do bieżącego
użytkownika, być zwykłym plikiem o uprawnieniach 0600 i zawierać jawne wartości
`port` oraz `httpPort`. Przygotuj osobną bazę danych PostgreSQL na interfejsie
loopback i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`. Scenariusz
eksportuje `managedMasterScenario(context)`, korzysta z `context.createClient()`
do wywoływania usług publicznych, rejestruje identyfikatory PID swoich procesów
potomnych za pomocą `context.track(...)` i zwraca `{ success: true }` dopiero po
przejściu wszystkich asercji. Wspólne środowisko testowe odpowiada za natywny
cykl życia właściciela/strażnika oraz sprzątanie; scenariusz nie może uruchamiać
kolejnego anonimowego demona ani powielać migracji. Zewnętrzne środowiska
testowe bazy danych/magazynu pozostają po stronie wywołującego. Jawna zmienna
`DOCKER_HOST` dla gniazda Unix jest przekazywana do natywnego środowiska
uruchomieniowego po wyczyszczeniu kolidujących selektorów kontekstu Docker i TLS.

Pliki jednostek systemu operacyjnego dla środowiska testowego są tworzone w
trybie wyłącznym (exclusive) i śledzone na podstawie tożsamości, zawartości oraz
uprawnień. Zweryfikowany plan strażnika autoryzuje wyłącznie jego dokładną
wymianę; operacja czyszczenia odmawia działania na podmienionym pliku. Chroni to
niepowiązane usługi nawet wtedy, gdy konfiguracja lub przejście zostaną
przerwane. Są to odizolowane narzędzia kwalifikacyjne, a nie alternatywna
produkcyjna ścieżka aktywacji.

Nieudana sonda dostępności zapisuje fazę przejścia, osobne wyniki i czasy
trwania sond HTTP oraz RPC właściciela, zwrócone tożsamości procesów, a także
opóźnienie pętli zdarzeń obserwatora. Sprawdź wpis `availability-probe-failed`
w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu
środowiska testowego. Aplikacja zgłasza również powolne zapisy danych
potwierdzających oczekiwane logi środowiska testowego. Wpis `availability-final`
oraz zachowany plik `availability-summary.json` przechowują liczby sond nawet
wtedy, gdy późniejsza faza zakończy się błędem. Przerwany koordynator zapisuje
swoje strumienie stdout, stderr oraz błąd końcowy w pliku
`coordinator-result.json`; jego 180-sekundowy limit czasu na punkt kontrolny
obejmuje pełną weryfikację artefaktu. Błąd procesu potomnego jest zgłaszany
natychmiast, zamiast być ponawianym w ramach oczekiwania na gotowość. Limity
czasowe sond HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca
kwalifikację nawet wtedy, gdy przejścia cyklu życia zakończą się powodzeniem;
kompletność zachowania logów jest osobnym sprawdzeniem.
Użyj [procedury przejścia strażnika](#updating-the-guardian) do
jednorazowej instalacji. Przekazanie na poziomie floty rozpoczyna się dopiero
wtedy, gdy strażnik obsługuje ten protokół. Pierwsze środowisko uruchomieniowe
warstwy administracyjnej musi zostać zainstalowane za pośrednictwem osobno
zakwalifikowanej natywnej ścieżki, zamiast żądać od starszego strażnika
wykonania nieobsługiwanego przekazania na poziomie floty.

### Opublikuj partię na kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Gita dla każdej odrębnej architektury
Linuksa oraz dokładnej wersji Node we flocie. Zaimportuj zapieczętowane katalogi
na koncie demona kontrolera. Potok wydaniowy może wykonać ten krok raz na każdy
wariant. Jedną kompilację może współdzielić kilka serwerów.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, platformę docelową i wersję Node,
skrót SHA-256 środowiska uruchomieniowego, skrót SHA-256 skompresowanego archiwum
oraz liczbę bajtów. Ponowny import tej samej kompilacji jest bezpieczny. Inne
środowisko uruchomieniowe dla tego samego commita i celu wymaga wyjaśnienia
rozbieżności w kompilacji. Publikator może przyjąć obce architektury bez
uruchamiania zawartego w nich pliku binarnego Node. Ścieżki w systemie plików może
przekazywać wyłącznie lokalny publikator.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zweryfikowanego zwykłego pliku przed sprawdzeniem skrótu zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa korzysta z `umask 077`; odbiorca nie zmienia maski na poziomie całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy lub pozostałych użytkowników, dowiązania wykraczające poza zweryfikowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Rozprowadź, sprawdź i aktywuj {#distribute-review-and-activate}

W przypadku wdrożenia kanarkowego, a następnie produkcyjnego, podstaw rzeczywisty
40-znakowy identyfikator commita i nazwy zarejestrowanych węzłów. Gdy nie podasz
argumentów węzłów, kontroler wybiera wszystkie zarejestrowane węzły zdalne
w kolejności alfabetycznej ich nazw. Lokalny kontroler ma własną procedurę
przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję,
kwalifikację i aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde działające środowisko uruchomieniowe
do dokładnego wariantu w katalogu, przesyła go przez zarejestrowane połączenie SSH
i prosi instalację docelową o jego zweryfikowanie oraz zapisanie. Staging
zachowuje aktywny wybór. Pomiń `--stage`, aby sprawdzić kompilacje już
zainstalowane za pomocą `omnitron backend install <runtime>`. Nawet jeden
zablokowany cel uniemożliwia aktywację całego planu. Pomyślnie utworzony plan
zapisuje dokładny artefakt wycofania, kandydata, bieżącą rewizję wyboru
(`preflightSelectionRevision`, wypisywaną przez `fleet rollout status` i pokazywaną
w Console w sekcji **Szczegóły właściciela i wycofania**), PID backendu,
właściciela oraz inwentarz aplikacji.
Wiąże on także skrót efektywnej konfiguracji oraz dokładne identyfikatory
i rewizje operacji kopii zapasowych. CLI i Console pokazują te uprawnienia do
anulowania przed zastosowaniem planu; ukończone archiwa kopii zapasowych są
zachowywane. Jeśli niepodejmowane wcześniej przejście systemowe Linuksa schematu
5 zostało ukończone niezależnie przez bezpośrednią instalację, uzgodnij je za
pomocą `fleet rollout system-transition observe-external <inboxId> --review <sha256>`
i unieważnij nieaktualny wpis dziennika `pending: 'prepare'` poleceniem
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

W Console otwórz **Węzły → Nadzorowane aktualizacje backendu → Zaplanuj aktualizację**.
Wybierz commit z katalogu i zaznacz serwery w kolejności wdrożenia kanarkowego
albo jawnie wybierz **Wszystkie zarejestrowane węzły zdalne**. Pusty wybór nie
autoryzuje całej floty. Jeśli wymagana jest dystrybucja, włącz opcję **Przygotuj
z katalogu kontrolera**. Sprawdź wyniki dla poszczególnych serwerów i wybierz
**Zastosuj sprawdzony plan**. Parametr `?rollout=<plan-id>` w adresie URL widoku
Węzły oraz `fleet rollout status <plan-id>` odnoszą się do tej samej utrwalonej
operacji. CLI i Console pokazują ogólny stan partii oraz wynik dla każdego celu.
Jeśli przygotowanie jest zablokowane, sprawdź dany cel w Console lub jego pole
`data.targets[].reason` w wyniku `omnitron --json fleet rollout status <plan-id>`.
Wartość ta opisuje niespełniony warunek. Na przykład jeśli strażnik zgłasza
operację w toku, sprawdź ją przed przygotowaniem nowego planu. Oryginalne
potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej
zgłasza osobną, starszą operację.
Po każdym pomyślnym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli Twoja procedura
akceptacyjna wymaga ponadto przesunięcia znacznika replikacji, powodzenia
publicznej transakcji albo weryfikacji wyniku przez operatora, użyj jednego planu
dla wdrożenia kanarkowego. Zakończ tę kontrolę przed wysłaniem drugiego planu dla
pozostałych serwerów. Sesje administracyjne mogą przygotowywać, uruchamiać
i uzgadniać wdrożenia. Dostęp do odczytu pozwala operatorom i obserwatorom
śledzić postęp. Każda operacja na serwerze ponownie weryfikuje uprawnienia
administratora inicjującego działanie.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po kwalifikacji.
Jeśli wysyłka nie została jeszcze rozpoczęta, utwórz nowy plan i sprawdź jego
aktualne identyfikatory. Zachowaj oryginalne potwierdzenie do celów audytowych.
Odrzucenie z powodu nieaktualnych danych nie dowodzi, że doszło do aktywacji ani
że wykonano wycofanie. Po rozpoczęciu wysyłki sprawdź oryginalny identyfikator.
Monitoruj nadal działającą operację i uzgodnij niepewny wynik przed utworzeniem
kolejnego planu.

Automatyczne odzyskiwanie działa na podstawie potwierdzonego nadania kontrolera
dla następcy i zachowuje sprawdzoną konfigurację. Jego lista anulowań jest pusta:
wycofanie nie może anulować kopii zapasowych rozpoczętych po pierwotnej weryfikacji.
Nowa aktywna próba musi się zakończyć, zanim wycofanie będzie mogło przejść do
wygaszania. Historyczne plany bez zweryfikowanego dopuszczenia kopii
zapasowych pozostają czytelne, ale nie można ich aktywować; przygotuj nowy plan
zgodny z bieżącym protokołem.

### Wycofaj zaakceptowany węzeł {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, zdrowy cel, używając nowego identyfikatora planu.
Wskaż dokładnie jeden węzeł i podaj jego poprzedni pełny commit źródłowy.
Zachowane środowisko uruchomieniowe jest już zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź wyjście JSON przed zastosowaniem planu. Potwierdź, że istnieje dokładnie
jeden gotowy cel oraz że tożsamość właściciela i PID nie uległy zmianie. Pole
`previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole
`candidate` musi odpowiadać pełnemu skrótowi SHA-256 zapisanemu dla tego węzła
w potwierdzeniu wdrożenia w przód. JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, wstrzymaj dalsze aktualizacje i sprawdź wybór,
właściciela oraz inwentarz. Najpierw uzgodnij niepewne potwierdzenie. Uzgodnienie
odczytuje faktyczny stan bez jego odwracania. Odrzucony plan wycofania wymaga
osobno sprawdzonej procedury odzyskiwania z izolacją (fencing).

### Śledź partię lub odzyskaj przerwane przekazanie {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa dalej. Z flagą
`--apply` narzędzie CLI czeka na zakończenie kwalifikacji przed wysłaniem
sprawdzonej tożsamości. Użyj `--json` do automatyzacji oraz `--request-id <uuid>`,
gdy wywołujący wymaga idempotentnego planowania. Ten sam identyfikator wiąże
żądany commit, wybór węzłów i opcję stagingu. Zamknięcie klienta po wysłaniu
pozostawia przyjęte zadania na kontrolerze.

W przypadku niepowodzenia aktywacji kontroler przestaje wysyłać operacje do
kolejnych węzłów i zapisuje zaobserwowany wynik. Przed wysyłką odmowa pozostawia
dotychczasowe środowisko bez zmian. Cel ze stanem `failed` może oznaczać
niezmienione pierwotne środowisko uruchomieniowe, PID i rewizję wyboru. Cel ze
stanem `rolled-back` wymaga dowodu aktywacji, a następnie powrotu do przypiętego
poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego artefaktu
nie dowodzi wycofania.

Potwierdzony kandydat z nieudanym sprawdzeniem gotowości może zostać oddany z powrotem,
gdy strażnik wciąż weryfikuje własność. Wcześniej zaktualizowane węzły zachowują
zaakceptowane wersje. Partia może więc mieć stan `failed`, podczas gdy wcześniejszy
cel ma stan `succeeded`, a późniejsze cele nigdy nie zostały wysłane. CLI i Console
zachowują te wyniki dla poszczególnych celów, w tym autorytatywny wynik
uzgodnienia, gdy kolejny odczyt jest niedostępny.

Potwierdzenie ze stanem `uncertain` po wysyłce blokuje nowe wdrożenie do czasu,
aż uzgodnienie sprawdzi bieżące dowody z działającego systemu. Uzgodnienie obserwuje
węzeł bez ponownego odtwarzania przekazania ani naprawiania niesprawnej aplikacji.
Jeśli tożsamości nie da się udowodnić, operacja pozostaje niepewna. Po sprawdzeniu
wyniku końcowego utwórz nowy plan dla pozostałych węzłów.

Klastry wielokontrolerowe z wyborem lidera wymagają izolacji (fencingu) po stronie
odbiorcy między liderami; ten przepływ pracy odmawia wysyłki w takiej konfiguracji.
Aktualizacja właściciela wykonania, zmiana wersji Node lub wprowadzenie zmian
schematu wymagają osobno zakwalifikowanego przejścia. Lokalny kontener Console
podlega procedurze publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela i bity uprawnień sprawdzonego pliku
usługi, także przy restrykcyjnej masce umask procesu. Zapisuje ono tymczasowy
zwykły plik na wyłączność, zrzuca jego zawartość na dysk, ponownie sprawdza
pierwotną tożsamość i zawartość, a następnie atomowo podmienia plik i synchronizuje
jego katalog. Dowiązanie symboliczne pod którąkolwiek ze ścieżek albo równoległa
zmiana powoduje odrzucenie podmiany zamiast podążania za dowiązaniem.
