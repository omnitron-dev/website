---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Zastąp płaszczyznę sterowania, podczas gdy rezydujący właściciel utrzymuje procesy aplikacji."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "729a057e8c859993"
---

# Wymiana backendu {#backend-replacement}

Wykonanie rezydujące oddziela backend od procesu będącego właścicielem aplikacji. Polecenie `omnitron backend upgrade` wymienia backend, podczas gdy rezydujący właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, mechanizmy obserwujące oraz przechwytywanie logów na dysk. Żądania z CLI oraz Console są wstrzymywane na czas wymiany i nawiązują połączenie ponownie po jej zakończeniu; nie oznacza to nieprzerwanej dostępności płaszczyzny sterowania.

Wykonanie rezydujące wymaga jawnego włączenia w systemach POSIX. Obsługuje ono tryb niezarządzany oraz oddzielne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ jednousługowy jest odrzucany: odłączenie procesu potomnego nie ustanawia niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego dla aplikacji.

Aby zapoznać się z wizualnym wprowadzeniem do pojęć właściciela, strażnika, topologii węzłów oraz Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console i zapisanych stosów | `runtime update prepare` / `apply` | Analizuje kompletny plan lokalny i może zrestartować wymienione w nim aplikacje; zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego rezydującego backendu | `backend upgrade <sealed-dist>` przez lokalnego nadzorcę | Zachowuje właściciela i procesy aplikacji. Flota nie może zaktualizować swojego kontrolera inicjującego. |
| Wymiana zdalnych zarządzanych backendów | `fleet rollout` lub Console **Węzły → Zarządzane aktualizacje backendu** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe potwierdzenie w CLI i Console. |
| Uruchomienie wstępne starszego niezależnego strażnika | Natywne `backend guardian prepare` i zweryfikowane `apply` | Osobne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu przestrzeni roboczej sprzężonego hosta | `fleet upgrade` lub Console **Zaawansowane · aktualizacje pakietów źródeł przestrzeni roboczej** | Wykorzystuje starszy kontrakt host/aplikacja i może restartować aplikacje. Niezależnie nadzorowane hosty wymagają ścieżki zarządzanego backendu. |

Pierwsze przejście ze sprzężonego demona do niezależnego właściciela nadal wymaga okna serwisowego dla aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenosi własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zarejestrowany przez `prepare` pozostaje minimalnym progiem akceptacji w trakcie `apply` oraz finalnej akceptacji. Ponowna weryfikacja wykazująca gorszy stan zdrowia odrzuca aktualizację przed dopuszczeniem lub zmianami procesów i pozostawia zweryfikowany plan nienaruszony. Sama poprawa stanu zdrowia nie zmienia skrótu weryfikacji. Kontrole generacji, konfiguracji, ról uruchomieniowych oraz infrastruktury nadal obowiązują; rotacja workera wciąż może unieważnić zweryfikowaną generację lub inwentarz.

Finalna akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwacje źródeł, zachowane uruchomienia, Console oraz infrastrukturę natywną w ramach jednego terminu obserwacji. Przejściowa gotowość startowa różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzony kwit odbioru; użyj `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego kandydata obsługującego ruch bez kolejnego restartu. Zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates), aby zapoznać się z decyzją dotyczącą odzyskiwania i poleceniami.

Instalacja usługi natywnej kończy działanie, zanim interfejs RPC backendu osiągnie gotowość. Podczas zweryfikowanej obserwacji startu polecenie `status` w formacie JSON zwraca `DAEMON_UNAVAILABLE` oraz ustrukturyzowaną przyczynę niedostępności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy stany pozostają w toku w ramach wspólnego limitu czasu; nieznane błędy transportu oraz sprzeczne tożsamości przerywają akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

Na bieżącej gałęzi `main` zimny start odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia, z której korzystają jawne polecenia CLI. Zweryfikowany plan wybiera docelową instancję Console dla aktualizacji oraz dokładnie poprzednią instancję Console dla przywrócenia, również wtedy, gdy tymczasowy backend odzyskiwania ma inną wersję. Poprzednio wyłączona instancja Console pozostaje wyłączona. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne `webapp start`. Ciepłe przekazania backendu zachowują działającą instancję Console. Gdy odzyskiwanie wymaga zasobów Console z innego wydania, mechanizm zimnego startu musi ogłaszać `coldConsoleProtocol: 1`. Procedura odzyskiwania weryfikuje tę zdolność oraz zachowany artefakt Console przed zatrzymaniem kandydata; starszy nieobsługiwany starter pozostawia potwierdzenie oraz procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. Polecenie `xec update local-stage` buduje i instaluje zapieczętowane CLI naprawcze bez wybierania go ani wymagania działającego backendu. Takie CLI potrafi odzyskać starsze dokładne potwierdzenie bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego właściciela kandydata, jego strażnika, wybrany artefakt oraz dowody natywnych procesów. Zapisuje ona wycofywanego właściciela przed zatrzymaniem jego usług, a następnie korzysta z przywracania z pierwotnego planu. Żywy backend, aplikacja, worker, oczekująca operacja lub nieznana tożsamość procesu powodują odrzucenie tej ścieżki. Potwierdzenie nigdy nie jest edytowane ręcznie, a standardowe kontrole odzyskiwania dla działającego backendu pozostają aktywne.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji podąża za trwałym natywnym potwierdzeniem przez wymianę i przywracanie backendu. Harmonogramy są wznawiane po utrwaleniu końcowego potwierdzenia, bez osobnego powiadomienia o zwolnieniu. Nieznane operacje kopii zapasowych zachowują swoje roszczenia do zasobów; zakończona aktualizacja środowiska uruchomieniowego ich nie rozstrzyga.

Zweryfikuj, czy wykonujące aktualizację narzędzie implementuje ten kontrakt, oraz sprawdź niezależnie zaobserwowane role uruchomieniowe; samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Zgodność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje wymagane kontrakty właściciela; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia oraz potwierdzone zakończenie procesów. Zatrzymanie stosu i dopuszczenie uruchomienia obejmują ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Mechanizm obserwacji oraz odzyskiwania nie może ponownie uruchomić takiej aplikacji, dopóki jej stos nadrzędny jest odgrodzony barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` oraz `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia oraz rewizją stosu nadrzędnego. Bariera elementu podrzędnego przetrwa restart właściciela; włączenie elementu nadrzędnego nie może jej wyczyścić. Wznowienie elementu podrzędnego wymaga jego zaobserwowanej rewizji intencji. Odzyskiwanie zainstalowanego stosu odrzuca osobno odgrodzony barierą element podrzędny przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed zmianami RPC lub stanu odzyskiwania.

Ten kontrakt jest prymitywem właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez utrwalania tej trwałej bariery elementu podrzędnego; nie wolno jej używać do obiecywania wykluczenia po odzyskiwaniu rozruchowym. Nie istnieje również żaden selektor w Console ani CLI pozwalający przełączać pojedynczą aplikację między jej drzewem roboczym a wydaniem. Jego aktywacja wymaga przejścia właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela należy jawnie uzgodnić bariery elementów podrzędnych: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić kompletny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję nadrzędną, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Cofane są nieaktualne obserwacje źródeł i wycofywane są wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura oraz inne stosy pozostają nienaruszone. Zatrzymanie oraz uzgadnianie współdzielą jedną granicę trwającego wykonania; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza swój istniejący wybór wydania w SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub awaria mechanizmu obserwującego pozostawia stos odgrodzony barierą do inspekcji oraz jawnego ponowienia próby lub wycofania zmian. Automatyczny rozruch lub wznowienie nigdy nie wycofuje zachowanych rejestracji. Ten kontrakt jest opcjonalny przy przekazaniu backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu, zanim kontroler zmieni wybór. Sama aktualizacja właściciela wciąż wymaga okna serwisowego dla aplikacji. Zobacz [zmianę aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check` przed zaplanowaniem aktywacji. Sprawdza ono tożsamość i kontrakty właściciela wybranej instancji przed przekazaniem sterowania do strażnika lub opróżnieniem backendu. Kontrola jest uruchamiana ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje swojego właściciela przed przejęciem kontroli. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji jest również odrzucana; nie zakłada się, że wyższy numer wersji jest wstecznie kompatybilny.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego z nich. Flaga `handoffSupported: true` opisuje mechanizm transferu, a nie zgodność z każdym przyszłym backendem. Jeśli wymaganego kontraktu brakuje, utrzymuj uruchomiony bieżący backend i przygotuj kontrolowane przejście właściciela wraz z inwentarzem aplikacji, budżetami gotowości oraz planem wycofania zmian. Nigdy nie omijaj odrzucenia poprzez podmianę aktywnych plików lub zmianę ogłaszanej zdolności.

Wstępna weryfikacja kandydata ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` wraz ze skrótem środowiska uruchomieniowego, PID procesu potomnego, czasem trwania, ostatnią zgłoszoną fazą ładowania, kodem wyjścia oraz ograniczonym wyjściem stderr. Dane JSON w CLI zachowują te same szczegóły błędu przesłane przez Netron. Komunikat o postępie ładowania ma charakter wyłącznie diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie otrzymano żadnego prawidłowego postępu; nie wskazuje ono konkretnej przyczyny ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga protokołu `backendHandoffReviewProtocol: 1` na obsługującym backendzie oraz jego strażniku. Flagi `--check --json` zwracają dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót efektywnej konfiguracji oraz dokładne próby kopii zapasowych. Może ono sprawdzić znaną własną kopię zapasową, gdy odzyskiwanie ma status `pending`; nie publikuje ono certyfikatu gotowości, nie anuluje prac ani nie autoryzuje wycofania. Nieznane wyniki, przywracania oraz obce operacje nadal blokują weryfikację.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje świeże dopuszczenie w ramach tego samego wywołania. Osobne `--check` służy do inspekcji, a nie do zapisania zatwierdzenia. Plany floty oraz local-sync zachowują swoje zweryfikowane dopuszczenie pomiędzy wywołaniami.

Zastosowanie dopuszczenia wykorzystuje sprawdzenia rewizji compare-and-set dziennika operacji kopii zapasowych. Ukończona zweryfikowana próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmieniona aktywna rewizja wymaga świeżego planu. Po opróżnieniu kontroler zamraża swój punkt kontrolny i porównuje rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury i natywne identyfikatory, środowisko wykonania, uprawnienie właściciela oraz inwentarz aplikacji ze zweryfikowanym planem.
Kandydat sprawdza natywną infrastrukturę względem dokładnie tego zamrożonego punktu kontrolnego przed wycofaniem. Utracone potwierdzenie przygotowania nie jest ponawiane: sprawdź pierwotny bilet oraz punkt kontrolny przed kontynuacją.

## Pierwsze przejście {#first-transition}

Przed zaplanowaniem aktualizacji uruchom `omnitron backend status --json`. Wartość `mode: coupled` oznacza, że backend bezpośrednio posiada swoje procesy robocze (workery). Tych aktywnych procesów potomnych (forków) i wątków nie można przekazać innemu procesowi nadrzędnemu bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona przed opróżnieniem kolejki lub zatrzymaniem czegokolwiek.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, stan uruchomionych zasobów oraz poprzednią kompilację. Scal poniższe ustawienia z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz być wystarczająco krótki dla ścieżek gniazd Unix (najdłuższe wygenerowane gniazdo musi zmieścić się w 100 bajtach). Punkty kontrolne (checkpointy) i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach rozruchowych aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj kondycję aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanego środowiska uruchomieniowego. Procesy robocze uruchamiane podczas rozruchu aplikacji korzystają z zainstalowanego w aplikacji adaptera Omnitron oraz instancji Titan, zachowując tożsamość wstrzykiwania zależności (DI) niezależnie od drzewa zależności backendu. Niekompatybilny lub brakujący adapter jest odrzucany z jawnym błędem.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnym katalogu roboczym lub katalogu przejściowym (staging). Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać prawidłowy plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające (freezer) kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa należącego do konta instancji, przepisuje dowiązania pakietów wewnątrz artefaktu i zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, nie aktualizuje pakietów ani nie wykonuje operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety przestrzeni roboczej; ich wersje muszą być zgodne z zainstalowanym grafem zależności. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania zmian (rollbacku). Jeśli pakiet zawiera Console, jego kompletne dane wyjściowe muszą znajdować się pod ścieżką `webapp/dist/index.html`; częściowy katalog `webapp` zostanie odrzucony. Pakiety bez interfejsu webowego (headless) pomijają ten katalog. Dołącz frontend przed zapieczętowaniem, zamiast modyfikować zainstalowany artefakt.

Podczas uruchamiania tego wydania używaj pliku wykonywalnego Node oraz interfejsu CLI należących do artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

Polecenie `backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie do wycofania zmian w trwałym magazynie instancji przed opróżnieniem kolejki backendu. Każdy katalog jest adresowany przez swój pełny skrót SHA-256 w lokalizacji `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie walidowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor startowy jest przechowywany transakcyjnie w pliku `runtime/state.db`, wykorzystując istniejący magazyn stanu demona z pełną trwałością bazy SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego (launchera). Wyłączna dzierżawa instalacyjna zapobiega równoległemu działaniu procesów aktualizujących lub selektorów; dzierżawę martwego instalatora można odzyskać. Zimny start współdzieli tę dzierżawę aż do zakończenia inicjalizacji demona, eliminując wyścig między wyborem wersji a plikiem PID.

Po pierwszej pomyślnej aktualizacji używaj stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innej wartości `OMNITRON_HOME` program uruchamiający znajduje się w katalogu `runtime/bin` tej instancji i zachowuje jej ścieżkę. Podąża on za wybranym wydaniem i korzysta z przypisanego do tego wydania pliku wykonywalnego Node. Zwykłe ścieżki uruchamiania w tle oraz na pierwszym planie również respektują selektor. Brakujący, zmodyfikowany lub niekompatybilny wybrany artefakt powoduje błąd i nigdy nie skutkuje niejawnym powrotem do katalogu źródłowego.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po inicjalizacji, utrzymując jednocześnie działanie procesu demona. Program uruchamiający, który przekierowuje wykonanie do wybranego środowiska uruchomieniowego, czeka na zakończenie tego procesu i zachowuje jego kod wyjścia. Kwalifikacja natywnego CLI obejmuje uruchamianie w tle, zainstalowane uruchamianie na pierwszym planie oraz przekierowanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC oraz ponowne wywołanie względem już działającego demona.

Aby przygotować instalację, gdy backend oraz właściciel wykonania są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

Polecenie `install` jedynie kopiuje i weryfikuje. Polecenie `select` odrzuca działający backend lub właściciela wykonania, niedokończoną aktywację oraz niekompatybilne przejście migracji. W przypadku działającej instalacji rezydującej w pamięci użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania: zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Aktywny właściciel wykonania z istniejącymi aplikacjami nadal wymaga zwalidowanego odzyskiwania zamiast uzgadniania podczas rozruchu.

Intencja aktywacji jest trwale zapisywana przed wycofaniem starego procesu; selektor zatwierdza zmianę dopiero po sprawdzeniu gotowości publicznej oraz tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. Polecenie `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie zapasowe po udowodnieniu, że backend nie działa, a stan zasobów właściciela wykonania pozostał niezmieniony. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne przez stabilny program uruchamiający. Po pomyślnej aktywacji sprawdzone wydanie administracyjne staje się bazą startową do odzyskiwania; nieudany kandydat nie może go zastąpić. Późniejszy powrót do starszej wersji zachowuje to sprawne wydanie administracyjne.

Plik `execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Rolę selektora startowego pełni baza danych instalacji. Wydania nie są usuwane automatycznie: zachowuj wybrane wydanie, wydanie do wycofania zmian, wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela wykonania lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela wykonania z jego oryginalnego artefaktu.

## Zastąpienie backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

Flaga `--check` waliduje zarówno artefakt kandydujący, jak i artefakt do wycofania zmian bez opróżniania kolejki żądań. Aktywacja powtarza walidację przed wycofaniem starego procesu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Kompatybilne rozszerzenie schematu głównego wymaga osobnego, dokładnego planu opisanego poniżej. Przed otwarciem publicznego ruchu przychodzącego wymiana sprawdza również istniejący dziennik migracji za pośrednictwem współdzielonego mechanizmu Kysera z platformy Omnitron. Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują osiągnięcie gotowości; kontrola ta nigdy nie tworzy historii ani nie aplikuje migracji. Starsze rekordy pozbawione sum kontrolnych pozostają jawnie niezweryfikowane przez `omnitron migrate verify --daemon`. Osobne wykonanie migracji nie omija sprawdzenia kompatybilności artefaktu.

Wymiana przebiega przez następujące etapy:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki (pipelines) oraz budowanie wydań. Opróżnij przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury aż do wysłania ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty kandydata i wycofania zmian; zwaliduj natywną tożsamość i specyfikacje kontenerów. Zapisz własność projektów, czasy ponowień (backoff), konfigurację monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk oraz ewaluację alertów. Dokończ zbieranie wszystkich zleconych próbek z procesów potomnych i zapisz zaakceptowaną partię. Zaczekaj na zakończenie trwających już prac związanych z alertami. Gdy te kroki zakończą się powodzeniem, zapisz nowe uprawnienie kontrolera przed zezwoleniem mu na pierwszą mutację. Właściciel wykonania sprawdza epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel wykonania nadal utrzymuje działanie aplikacji i przechwytuje logi.
5. Uruchom kandydata i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat osiągnie gotowość.
6. Zweryfikuj gotowość publiczną, tożsamość właściciela wykonania, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczby restartów. Dopiero wtedy dokończ wycofywanie poprzedniego procesu.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem.** Obsługujący backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status` w celu weryfikacji generacji właściciela wykonania i aplikacji.
Polecenie `omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, zakolejkowane próbki oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący backend zbudowany z rewizji `0f4b697b` lub jej potomka raportuje, na co
czekał w chwili upływu 30-sekundowego limitu czasu. Przykładowo `child metric sampling` wskazuje na
niezakończone pobieranie danych, `metric storage flush` oznacza utrwalanie w magazynie, a
`writing the firing delivery receipt` identyfikuje zapis do bazy danych po wysłaniu
alertu. Pola `pendingSamples` oraz `writing` pokazują stan kolejki metryk w danej chwili.
Utrwalanie metryk może się zakończyć, gdy powiadomienie jest jeszcze dostarczane.
Starsze kompilacje zgłaszały dla wszystkich tych oczekiwań jeden wspólny timeout metryk.

Pula może zastąpić proces roboczy po przekazaniu zgodnie ze swoją zwykłą polityką recyklingu. Najpierw porównaj stan zasobów zarejestrowany w momencie transferu. W przypadku późniejszej zmiany identyfikatora PID dopasuj identyfikator workera w logu właściciela wykonania do przyczyny recyklingu (na przykład `max_lifetime`) oraz jego kodu wyjścia.

Nieudany kandydat zostaje zatrzymany, a poprzedni artefakt jest uruchamiany w nowej epoce. Wycofanie zmian nie używa ponownie starego uprawnienia. Niepowodzenie w udowodnieniu tożsamości lub zachowania stanu zasobów zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która uległa awarii przed utworzeniem kontenera, może przekazać swój stan błędu, gdy natywna inspekcja Dockera potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak niezależnie od docelowej usługi oraz jej błędu; kandydat weryfikuje go ponownie i zachowuje informację o awarii. Niedostępny demon Dockera nie stanowi dowodu braku kontenera. Brak wcześniej zaobserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny pozbawiony tego dowodu nadal skutkują odrzuceniem transferu. Przekazanie nie naprawia infrastruktury ani nie przywraca uszkodzonej usługi do stanu sprawności.

### Weryfikacja wcześniejszego potwierdzenia montowania {#historical-mounts}

Niektóre starsze backendy zapisywały punkty montowania w kolejności zwracanej przez Dockera.
Podczas przekazania kandydat sprawdza każdy zachowany kontener jednokrotnie. Jeśli
porównanie kanoniczne wykaże różnicę, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich pierwotnej kolejności.
Nie może przy tym mieszać formatów porównania między usługami ani próbować alternatywnych kolejności.

Po dopasowaniu monitor przechodzi na porównania kanoniczne. Zachowuje pierwotne
zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby po powrocie. Jeśli brakuje
wymaganego dowodu, przekazanie zostaje zatrzymane. Zmieniony plik bramy wymaga osobnej
[przejrzanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie jest w stanie udowodnić, jaką konfigurację wczytały jego procesy robocze.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Opieczętowany rezydujący backend utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w `execution/recovery.db`. Wykorzystuje on ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis powoduje odrzucenie mutacji. Ostatnia migawka pozostaje dostępna prywatnie do celów diagnostycznych, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund spokojny backend odczytuje stan swojego właściciela, rejestru projektów oraz ewidencji infrastruktury bez wygaszania ruchu przychodzącego, przygotowywania kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonych mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki oraz budowania uniemożliwiają certyfikację. Niezmienione migawki nie są nadpisywane. `execution.recovery` raportuje `pending`, `ready` lub `unavailable` wraz z przyczyną; oczekująca operacja nie oznacza awarii kondycji aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie jego bieżącego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zmieniony z zewnątrz rejestr projektów, zmienione uprawnienie właściciela/kontrolera lub jakąkolwiek różnicę w zarejestrowanym inwentarzu aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed zgłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje nowe odgrodzone uprawnienie i korzysta z tej samej zwalidowanej ścieżki zastąpienia co planowana aktualizacja; nigdy nie odtwarza ponownie uruchamiania aplikacji ani migracji.

Awaria podczas mutacji może pozostawić stan odzyskiwania bez certyfikacji. Zmieniony inwentarz procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Skorzystaj ze zgłoszonej przyczyny i prywatnego dziennika, aby zbadać problem; nie zatrzymuj działającego właściciela, aby wymusić przejście weryfikacji. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja uruchomieniowa zapisuje jawny punkt kontrolny przekazania dla `omnitron backend recover /absolute/private/handoff-ID.json`.

Sam dziennik nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskania po awarii właściciela lub hosta. Tryb nienadzorowany nadal wymaga od operatora lub zewnętrznego kontrolera wywołania odzyskiwania po potwierdzeniu, że backend nie żyje.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonym `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w ścieżce `runtime/supervision-plan` bez zatrzymywania procesów ani ładowania usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz definicje obu usług. W przypadku działającego backendu przygotowanie wymaga jego bieżącego certyfikatu odzyskiwania i pobiera środowisko z tego procesu. Proces oczekuje do 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji pomiędzy próbami, aby proces publikujący mógł poczynić postępy. Każda próba powtarza weryfikację dopuszczenia; certyfikat musi być zgodny zarówno z bieżącym PID backendu, jak i z wybranym środowiskiem uruchomieniowym. Wygaśnięcie czasu oczekiwania zgłasza konkretną odmowę i nie publikuje żadnego częściowego planu. Oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odzyskiwania. Instalacja zachowuje przygotowane środowisko przez cały czas przerwy, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny, nienadzorowany właściciel nie może zmienić własności usługi systemu operacyjnego w miejscu: przed uruchomieniem `omnitron service install` wykonaj kontrolowane wstępne zamknięcie. Instalacja odrzuca działający backend lub właściciela, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego właściciela, użyj `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego opieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje każdą rolę z jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów właściciela i wybranego backendu oraz tego samego zakresu usługi. Pozwala to na jawnie zakwalifikowaną kombinację odzyskiwania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematu danych: należy je zakwalifikować osobno, uwzględniając wszelkie ograniczenia obserwacji źródeł.

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego właściciela lub nowo wybrany backend. Przygotowanie waliduje strukturę zapisanego planu, instancję, katalog wykonania, zakres usługi oraz natywne tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko wraz z jego sekretami, nawet gdy powłoka przygotowująca nie ma odpowiadających zmiennych. Nieprawidłowy zapisany rekord zostaje odrzucony; przygotowanie nie zastępuje go wartościami domyślnymi z powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odmawia przyjęcia zmienionych wyborów właściciela lub backendu, dopóki jawne przygotowanie nie zapisze tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga również, aby zadania launchd były wyładowane lub jednostki systemd były nieaktywne bez żadnego zadania w kolejce, a przed zapisaniem aktywnych plików ponownie sprawdza dowody procesów. Nieznane wyniki zapytań do systemu operacyjnego powodują odmowę instalacji. W przypadku planowanego okna serwisowego właściciela należy najpierw wymagać gotowego certyfikatu odzyskiwania, gotowego strażnika bez oczekujących operacji oraz ustalonego wyboru środowiska uruchomieniowego; certyfikat może stać się gotowy przed zakończeniem przekazania.

Na czas okna serwisowego właściciela przejrzyj i zatrzymaj każdy stos aplikacji za pomocą `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie uruchom ten sam tryb z jego skrótem przeglądu. Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, własność oraz wybrane wydania, trwale wyłączając wznawianie aplikacji i blokując uruchomienia obserwatorów oraz odzyskiwania. Potwierdź zakończenie procesów oraz każde potwierdzenie na węźle przed wyłączeniem natywnych usług właściciela. Nie zastępuj tego pełnym zatrzymaniem stosu, gdy plan wymaga utrzymania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odzyskiwania aplikacji ani schematu danych; zakwalifikuj konkretne wydania oraz odzyskiwanie domenowe osobno. Po zweryfikowaniu nowego właściciela jawnie uruchom przejrzane wydania i sprawdź ich kondycję. Restart backendu lub właściciela nie może po cichu cofnąć zatrzymania serwisowego.

Właściciel działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia strażnika, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji podmiany i certyfikowanego odzyskiwania co CLI. Aktualizacje i odzyskiwanie z poziomu CLI delegowane są przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wymknąć się spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu wyznacza katalog domowy instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Odzyskiwanie pobiera instancję ze zwalidowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonania. Strażnik odmawia aktualizacji lub odzyskiwania innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa inspekcja kondycji strażnika nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej inspekcji tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odzyskiwanie lub zamknięcie zostają odrzucone. Dopuszczenie powtarza testy izolacji przed rozpoczęciem pracy. Polecenie, którego limit czasu upłynął, nigdy nie jest wykonywane później, a `operationPending` obejmuje zarezerwowane polecenie. Poprawka znajduje się w strażniku: wymiana samego backendu nie zaktualizuje zachowania dopuszczania starszego strażnika.

Przed zaakceptowaniem nadzorowanego właściciela backend weryfikuje natywne główne identyfikatory PID w launchd/systemd, swojego procesu nadrzędnego strażnika oraz — w systemie Linux — oddzielne grupy cgroup właściciela i backendu. Sama konfiguracja lub flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usługi weryfikują swój przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci backendu pozostają w grupie procesów strażnika; procesy właściciela i aplikacji pozostają w swojej osobnej usłudze.

Jeśli backend ulegnie awarii, strażnik przywraca go wyłącznie z certyfikowanego punktu kontrolnego lub z zarejestrowanej przerwanej aktywacji. Jeśli awarii ulegnie strażnik, system operacyjny uruchamia go ponownie i obowiązują te same testy własności. Ponowne próby odzyskiwania stosują ograniczone wycofywanie wykładnicze i zachowują przyczynę, gdy stanu nie można udowodnić. Polecenie `omnitron service status` odczytuje diagnostykę strażnika nawet wtedy, gdy backend jest niedostępny; podstawowe dowody zapewniają prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log`. Działający, niezweryfikowany backend nigdy nie jest duplikowany ani automatycznie ubijany.

Usługa właściciela celowo nie uruchamia się ponownie po awarii w trakcie tego samego rozruchu hosta. Niektóre klasyczne aplikacje używają oddzielnych grup procesów, więc nowy właściciel nie może założyć, że wszystkie procesy jego poprzednika zniknęły. Trwałe potwierdzenie odróżnia czyste zamknięcie, nowy rozruch hosta oraz niepewną własność. Uzgodnij ocalałe procesy przed odzyskiwaniem właściciela; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe `omnitron down` zatrzymuje zarówno usługi, jak i aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

Dla zakresu systemowego przeprowadź przygotowanie jako właściciel instancji niebędący użytkownikiem root za pomocą `omnitron service install --scope system --prepare`, a następnie zleć administratorowi zainstalowanie przejrzanych plików jednostek w zgłoszonych ścieżkach. Jednostki systemowe wskazują to konto jawnie. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostek. Prywatny rekord nadzoru zachowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek przekazują jedynie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem swoich procesów aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne wymiany **backendu** zachowują właściciela, identyfikatory PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Wymiana samego właściciela nadal wymaga okna serwisowego.

Przygotuj opieczętowaną kopię, używając pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchu aplikacji, kondycję operacyjną, uprawnienia prywatnych gniazd, tożsamość natywnego nadzorcy oraz zapisane środowisko. Zapisz starą konfigurację, definicje jednostek, rejestracje projektów oraz kopie zapasowe SQLite online; przygotuj nowe jednostki właściciela i backendu oraz konkretną procedurę wycofania zmian równolegle z działającą instalacją.

Wymiana właściciela wymaga również testów odzyskiwania aplikacji na zimno w obu kierunkach. Uruchom standardowe dopuszczenie wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów dla kandydata i wersji do wycofania. Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy właściciel zdoła załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania backendu nie kwalifikują takiego odzyskiwania. Rozwiąż rozbieżności deklaracji przed oknem serwisowym; nie omijaj weryfikacji skrótów podczas odzyskiwania.

Procesy potomne rozruchu i pule używają zadeklarowanego przez aplikację `cwd`, a w razie jego braku — jej katalogu projektu. Pliki trwałe powinny trafiać tam lub do jawnie skonfigurowanego katalogu danych, nigdy do opieczętowanego środowiska uruchomieniowego właściciela. Zweryfikuj tę granicę na rzeczywistych procesach potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów do zainstalowanego drzewa środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może wpływać na pliki aplikacji, poświadczenia oraz dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga dla nowych instalacji systemowych konta niebędącego użytkownikiem root. Przejrzana przez administratora migracja istniejącej instancji należącej do roota musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie upoważnia ona do uruchomienia drugiego demona ani współdzielenia gniazd.

Podczas zatwierdzonego okna serwisowego wyłącz obserwowanie plików, zatrzymaj aplikacje w sposób kontrolowany, upewnij się, że ich procesy zakończyły działanie, a następnie wycofaj starego demona. Włącz wykonanie rezydentne, wybierz opieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom właściciela przed backendem. Potwierdź pierwotny spis aplikacji, kondycję operacyjną, gotowy certyfikat odzyskiwania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów przed przejściem do kolejnego węzła.

Zaplanuj uruchomienie procesu oraz gotowość domenową osobno. Procesor strumieni może być już online podczas odtwarzania pełnego okna obserwacji; sprawne połączenie lub działający PID nie świadczą o tym, że jego wyniki nadają się do użycia. Ustal budżet akceptacji na podstawie rzeczywistych wymagań dotyczących danych obciążenia, opóźnienia rozruchu i rytmu próbkowania. Przykładowo pięciominutowe okno wejściowe może wymagać kolejnej pełnej minuty na granicy przedziału. Ogólny czterominutowy limit czasu sprawdzania kondycji wymusiłby zbędne wycofanie zmian i stworzyłby drugą lukę w tych danych wejściowych.

Rejestruj najnowszy oczekujący test, jego przyczynę oraz czas oczekiwania, który upłynął. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie raportuj nieaktualnego błędu, gdy faktyczną blokadą jest kondycja domenowa. Zachowaj pierwotny wynik kondycji i wstrzymaj zależne dane wyjściowe, dopóki test nie zakończy się pomyślnie. Nigdy nie fabrykuj kompletności, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora, aby usunąć ostrzeżenie o oknie danych. Uwzględnij te same wymagania gotowości w weryfikacji wycofania zmian. Jeśli przywrócenie środowiska uruchomieniowego powiodło się, ale gotowość danych jest w toku, zgłoś te stany osobno i zweryfikuj odzyskiwanie przed zamknięciem wpisu serwisowego.

Wycofanie zmian przywraca własność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Musi najpierw wykazać, że nowy właściciel i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie przywracaj na nie migawki SQLite sprzed migracji. Zachowaj środowisko uruchomieniowe oraz dzienniki wykonania z nieudanej migracji do celów diagnostycznych.

Zdalne wdrażanie aplikacji rozpoznaje ustalony, opieczętowany, nadzorowany backend po wybranym środowisku uruchomieniowym, natywnym procesie nadrzędnym strażnika oraz oddzielnych grupach cgroup właściciela i backendu. Nieaktualny wybór lub niedopasowany proces zostaje odrzucony. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł jeszcze przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Użyj `fleet rollout` dla zarejestrowanych zdalnych nadzorowanych backendów oraz `backend upgrade <sealed-runtime>/packages/0/dist` dla lokalnego nadzorcy. Zachowaj pakiety frameworka nadal wskazywane przez aplikacje.

## Metadane sum kontrolnych w istniejących migracjach {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie zmienia jej operacji na schemacie. Wspólna kontrola zgodności używana przez wybór na zimno (cold selection) oraz wymianę backendu dopuszcza taką zmianę wyłącznie wtedy, gdy wszystkie pliki i katalogi migracji pozostają niezmienione, a składnia wykonywalna rejestru po usunięciu tych literałowych właściwości sumy kontrolnej jest identyczna. Nazwy, kolejność, zaimportowane powiązania `up`/`down` oraz odniesienia do migracji SQL muszą pozostać niezmienione. Wpisy dynamiczne, zmienione ciała funkcji, hooki, dodatkowe instrukcje oraz podmiana już zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja parsuje rejestry bez ich importowania ani wykonywania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. Kandydujące CLI wyjaśnia to ograniczenie przed rozpoczęciem jakiegokolwiek opróżniania. Użyj [dotychczasowej procedury przejścia guardiana](#updating-the-guardian), aby zainstalować guardiana z opcją `migrationChecksumMetadata: 1`, zachowując wybrany backend, właściciela wykonania oraz procesy aplikacji. Następnie powtórz `backend upgrade --check` oraz zweryfikowane przejście backendu. Nie wymaga to wymiany właściciela; inne zmiany możliwości właściciela pozostają odrębną operacją serwisową.

Ta kontrola zgodności nie przepisuje ani nie przejmuje żadnych wierszy historii migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, podobnie jak ich pierwotne czasy wykonania. Wycofanie do starszego rejestru może usunąć deklaracje sum kontrolnych, ale nigdy nie usuwa sum kontrolnych zapisanych w bazie danych. Starsze środowisko uruchomieniowe może nie być w stanie zweryfikować tych deklaracji; nie wolno tego zgłaszać jako nowego dowodu integralności. Zmieniony kod SQL lub schemat nadal wymaga osobnego planu schematu opisanego poniżej.

## Zgodne rozszerzanie schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to odrębne operacje. Polecenie `omnitron backend schema prepare` odczytuje bazę danych działającego węzła master i zapisuje prywatny plan; polecenie `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co standardowe migracje Omnitron.

Jeśli aktywny launcher jest starszy niż te polecenia, wywołaj zweryfikowanego kandydata bezpośrednio: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Sama instalacja artefaktu nie wybiera go ani nie aktualizuje działającego launchera. Po pomyślnej aktywacji backendu stabilny launcher zaczyna korzystać z wybranego wydania.

Przed przygotowaniem aktywuj mostek zgodności obsługujący protokół rozszerzania schematu w wersji 1, zachowując istniejący rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania rozumiejącego plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu zgodności zostanie odrzucony.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 korzysta ono z tego samego świeżego przeglądu własności co przekazanie backendu: znana, lokalnie posiadana kopia zapasowa może być kontynuowana podczas inspekcji bazy danych. Przegląd ten nie przerywa kopii zapasowej ani nie poświadcza odzyskiwania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu odzyskiwania w stanie bezczynności; samo przygotowanie nie autoryzuje żadnych operacji DDL. Plan identyfikuje oba kompletne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione ciała migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako rozszerzenia wstecznie kompatybilne w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz dopuszczające wartość null rekordy przyjęcia potoku. Każdy kandydat deklaruje obsługiwane rozszerzenia w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje kolumny addytywne wraz z ich danymi. Nie wolno uruchamiać destrukcyjnej migracji down, aby usunąć zweryfikowane żądania lub historię odzyskiwania. Zachowane środowisko uruchomieniowe do wycofania należy zweryfikować względem rozszerzonego schematu i jego publicznej projekcji DTO.

Operacja zastosowania ponownie weryfikuje działającą instancję oraz wybór wydania. Trwale publikuje dokładne potwierdzenie zgodności **przed** wykonaniem instrukcji DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Pozyskiwanie blokady bazodanowej jest ograniczone do pięciu sekund na blokadę, a pojedyncze instrukcje do sześćdziesięciu sekund; zablokowana baza danych powoduje błąd, a nie nieograniczone oczekiwanie na schemat. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom wtedy ponownie to samo polecenie `apply`. Zatwierdzone rozszerzenia są rozpoznawane po zapisanych sumach kontrolnych i nie są odtwarzane ponownie. Niepowiązane zmiany w historii, dryf schematu, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne zawartości w dopuszczającej wartość null kolumnie sumy kontrolnej w Kysera. Istniejące nazwy, znaczniki czasu i nieznane starsze sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją dotychczasową blokadę. Wdrożony dziennik i tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe z obsługą zgodności akceptuje przyszłą historię migracji tylko wtedy, gdy prywatne potwierdzenie odpowiada jego własnemu niezmiennemu artefaktowi, pierwotnym ciałom migracji, tożsamości bazy danych oraz każdej zaobserwowanej przyszłej sumie kontrolnej. Obsługuje to również restart na zimno po zatwierdzeniu migracji, jeśli koordynator zakończy działanie przed oznaczeniem planu jako ukończony. Nieznane lub pozbawione sumy kontrolnej przyszłe wiersze są odrzucane. Środowisko uruchomieniowe z obsługą zgodności nie może wycofać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Linux storage degraded** dodaje migrację PostgreSQL `018_host_storage_alert` na węźle master oraz migrację `002_host_storage_alert` na węzłach SQLite. Przed rozszerzeniem uruchom zgodny backend, który potrafi odróżnić alerty wygenerowane lokalnie od zdarzeń odebranych z uwierzytelnionego węzła. Omnitron weryfikuje zachowany proces zapisujący oraz dokładne ciało migracji. Wcześniejsze zdarzenie, którego pochodzenia nie da się ustalić, pozostaje w historii jako niezweryfikowane. Węzeł master wiąże nowy schemat z oboma zapieczętowanymi środowiskami uruchomieniowymi w swoim lokalnym potwierdzeniu. Węzeł SQLite stosuje swoją migrację podczas uruchamiania i może wrócić do tego zgodnego backendu z nienaruszoną lokalną historią.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostka, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozszerzony. Zarówno aktualizacja, jak i wycofanie ponownie walidują zastosowany plan oraz bazę danych; flaga `--schema-plan` nie jest ogólnym obejściem kontroli zgodności. Zachowaj jego plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak wycofanie pozostaje wymagane.

Od wersji Omnitron 0.4.13 zatrzymana nadzorowana instancja może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Inspekcja bazy danych odbywa się w wydzielonym, nadzorowanym środowisku uruchomieniowym. Pierwotny plik binarny wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji węzła master i węzłów podrzędnych wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność rejestru, sumy kontrolne oraz historia podlegają ponownej walidacji. Inspekcja wykorzystuje sesje PostgreSQL tylko do odczytu. Nie wiąże się to z żadnymi operacjami DDL ani nowym zatwierdzeniem. Nadal obowiązują standardowy wymóg zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie zablokować starszy backend, nawet jeśli jego schemat SQL jest zgodny.

Po wycofaniu na poziomie aplikacji schemat addytywny może być już zatwierdzony. Dla poprawionego kandydata o **identycznych definicjach migracji** przygotuj nowe powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje pierwotne zapieczętowane środowiska uruchomieniowe, tożsamość bazy danych, kolejność rejestru, ciała migracji, sumy kontrolne oraz pełną historię wykonania. Zachowuje ono pierwotny punkt odniesienia; starsze nieznane sumy kontrolne pozostają nieznane. Zastosowanie nowego powiązania przejmuje tę samą blokadę migracji i nie wykonuje żadnych operacji DDL, gdy zweryfikowane rozszerzenie jest już ukończone. Nieukończony plan musi zostać najpierw wznowiony; nowa migracja, zmieniona historia lub obce środowisko uruchomieniowe wycofania są odrzucane. Pierwotny plan i potwierdzenie pozostają dostępne do audytu oraz wycofania.

Ten przepływ pracy obejmuje obecnie rozszerzenia bazy PostgreSQL na węźle master. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz modyfikacje ciał wdrożonych migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja guardiana {#updating-the-guardian}

`omnitron backend guardian` obsługuje guardiana niezależnie od wyboru backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikowanych usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do `guardian prepare` przekaż katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog stanowi dane wejściowe dla `backend upgrade`; instalator guardiana sam odnajduje własne pliki na podstawie manifestu środowiska uruchomieniowego. Przejrzane wycofanie zmian korzysta z artefaktu zapisanego dla każdej roli, gdy wydania te się różnią.

Użyj środowiska administracyjnego, które udostępnia opcję `--check`. Odczytuje ono przygotowany plan i ponownie weryfikuje wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux bez rozpoczynania przejścia. Przed zatwierdzeniem sprawdź pola `phase: prepared` oraz `checked: true`. Ukończony plan zwraca swoje wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi świeżej weryfikacji gotowości. Zastosowanie planu wykonuje te sprawdzenia ponownie w ramach dzierżawy instalacyjnej.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan w osobnym kroku.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający pochodzi sprzed wprowadzenia tych poleceń, wywołaj bezpośrednio plik wykonywalny `node` kandydata oraz `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane środowisko administracyjne, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także zapisuje prywatny plan. Nie zatrzymuje ono usług. Zapis zawiera oryginalną konfigurację nadzoru oraz jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Obsługujący backend udostępnia ścieżkę swojego publicznego gniazda poprzez uwierzytelnioną prywatną usługę sterującą. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy ustawieniu `backupHandoffProtocol: 1` plan zapisuje również dokładne próby kopii zapasowych o lokalnej własności, które przejście może anulować. Przygotowanie i `--check` jedynie badają te operacje. Przywracania, nieznane wyniki oraz operacje bez potwierdzonej lokalnej własności pozostają blokerami.

Zastosowanie planu przekazuje przejrzane odniesienia do zwykłego przekazania backendu. Próba, która już się zakończyła, jest obserwowana bez ponownego odtwarzania; nowa lub zmieniona aktywna próba wymaga nowego planu. Po opróżnieniu zatwierdzonych kopii zapasowych backend uzyskuje swój ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie systemowe guardiana, podmienia jego jednostkę i prywatną konfigurację, a następnie uruchamia nowego guardiana. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Procesy właściciela i aplikacji pozostają w swoim osobnym zadaniu. Żądania CLI i Console zostają wstrzymane na czas przywracania kontroli nad backendem.

Jeśli odpowiedź z przygotowania zostanie utracona, plan pozostaje w stanie `preparing`. Kontynuacja tego samego planu musi obserwować jego oryginalny bilet kontrolera; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu na podstawie braku odpowiedzi.

Pula może zrecyklować proces roboczy, gdy plan oczekuje na przegląd. Jeśli kontrola tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem, przygotuj świeży plan i przejrzyj nowe dowody dotyczące PID i inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga zbadania jego pierwotnej fazy oraz punktu kontrolnego.

Plan można wznowić: po przerwaniu pracy koordynatora uruchom ponownie to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub sprzeczną aktywację. Ukończony plan zwraca swoje pierwotne potwierdzenie bez uruchamiania kolejnego procesu; do sprawdzenia bieżącego stanu użyj `omnitron backend status`. Aby powrócić do poprzedniego guardiana, przygotuj nowy plan dla jego zachowanego zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a sprawdzenia zgodności kandydata backendu pozostają w mocy.

Wymiana guardiana obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną jednostką, którą można niezależnie zatrzymać. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, hooki oraz pliki drop-in. Zastosowanie planu ponownie weryfikuje te właściwości i zachowuje konto jednostki, środowisko oraz katalog roboczy. Przygotuj i przejrzyj osobny plan guardiana dla instalacji pochodzących sprzed wprowadzenia odgrodzonego przekazania floty. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna serwisowego aplikacji.

W systemie Linux cała grupa cgroup guardiana musi zawierać wyłącznie zapisanego guardiana i backend, bez żadnych zajętych potomków. Odmowa zgłasza grupę względną oraz oczekiwane i zaobserwowane numery PID oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Inspekcja kondycji może na krótko uruchomić inny proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba oryginalne procesy są obecne. Weryfikuje te same czasy życia procesów i akceptuje plan dopiero po opuszczeniu grupy przez dodatkowy proces. Jeśli odmowa się utrzymuje, zbadaj zgłoszone numery PID. Brakujący proces, zajęty potomek lub niejednoznaczny stan grupy powodują niepowodzenie inspekcji. Przegląd i zastosowanie planu sprawdzają bieżący zakres natychmiast, wliczając w to kontrolę przed zatrzymaniem jednostki.

Jądro definiuje `cgroup.procs` jako nieuporządkowany zbiór procesów i podczas odczytu może powtórzyć PID. Czytnik normalizuje kolejność oraz powtórzone wpisy, zachowując jednocześnie ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych i przynależność do cgroup są sprawdzane niezależnie dwukrotnie; normalizacja nie zwalnia z tych kontroli. Zobacz [interfejs cgroup v2 w systemie Linux](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę dla zajętej migawki jednokrotnie po 250 ms. Zapobiega to wielokrotnemu próbkowaniu krótkiego opróżniania metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku oraz rewizja własności nadal muszą się zgadzać. Trwale zajęty stan pozostaje jako `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją serwisową odrębną od przekazania backendu. Opróżnij aplikacje za pośrednictwem prywatnej usługi sterującej właściciela, zweryfikuj, że ich numery PID zakończyły działanie, zażądaj łagodnego zamknięcia właściciela i zaczekaj na jego trwałe czyste potwierdzenie przed wyładowaniem lub podmianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki systemd właściciela używają `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie czasu zatrzymania pozostawia nierozwiązane procesy do jawnego odzyskania; nie uprawnia do wymuszonego zabicia procesów. Istniejące zainstalowane jednostki zachowują swoje stare ustawienia do czasu przejrzanej aktualizacji jednostki. launchd zachowuje swój skończony limit czasu systemu OS: zakończ prywatne łagodne zamknięcie przed wyładowaniem zadania, zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel rejestruje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia pracy menedżera procesów. Jakikolwiek nieudany krok zatrzymania aplikacji, opróżnienia menedżera, zakończenia lub utrwalenia stanu uniemożliwia uzyskanie czystego potwierdzenia; kolejne wywołania zamknięcia zachowują ten nieudany wynik. Natywne czasy życia PID oraz puste grupy procesów nadal muszą być weryfikowane niezależnie. Publiczne wywołanie aplikacji `stopAll` pozostawia menedżer zdatnym do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj nieczyste potwierdzenie oraz natywny dziennik. Odzyskiwanie wymaga dowodu dotyczącego zapisanego czasu życia właściciela, zatrzymanego inwentarza aplikacji oraz pustych systemowych grup procesów; sama zmiana potwierdzenia nigdy nie stanowi dowodu. Zachowaj te dowody oraz oryginalne potwierdzenie podczas rejestrowania jawnego uzgodnienia.

Jawne uzgadnianie po awarii obsługuje launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym opróżnieniem, a następnie weryfikuje ją ponownie przed wystawieniem jednorazowego potwierdzenia przyjęcia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane wcześniejsze tożsamości właściciela przestały istnieć, oraz braku aktywnego gniazda właściciela. Przetrwały backend/guardian i jego gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do przeglądu. Muszą one zostać zatrzymane, wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami, przed wystawieniem potwierdzenia przyjęcia. Przygotowanie nigdy nie autoryzuje opróżnienia ani nie uruchamia nowego właściciela. Zastępujący właściciel sprawdza te same dowody pod blokadą jądra na odziedziczonym deskryptorze (`lockf` w macOS, `flock` w Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez proces Node; śmierć procesu zwalnia ją bez usuwania nieaktualnych plików blokady. Oryginalne nieczyste potwierdzenie pozostaje nienaruszone, a trwały zapis zużycia zapobiega ponownemu użyciu podczas przerwanej publikacji potwierdzenia przyjęcia.

Dowody w systemie macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości czasu narodzin PID, zaobserwowanych potomków, zachowane grupy procesów oraz gniazda Unix w katalogu wykonania. Obejmują one także procesy robocze niebędące procesami Node. Bariery hosta i czasu życia procesów współdzielą stabilne `kern.bootsessionuuid`; zmieniający się tekst starszego `kern.boottime` nigdy nie stanowi dowodu ponownego uruchomienia. Nieczyste starsze potwierdzenie jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie poprzez jawne zapieczętowane uzgodnienie. Czyste starsze potwierdzenia zamknięcia pozostają ważne przy zwykłym uruchomieniu; składanie logów zachowuje nieporównywalnych aktywnych starszych pisarzy. Czasy narodzin procesów są zbierane w UTC za pomocą jednego wspólnego kontraktu tożsamości dla odzyskiwania logów, natywnych dowodów właściciela i koordynacji wdrożenia. Starsza tożsamość w czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może udowodnić śmierci procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania macOS używają protokołu 2, więc wcześniejsze narzędzia odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj bieżącego narzędzia odzyskiwania i właściciela; starszy właściciel wymaga osobno przejrzanej, zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują puste pole starszego czasu narodzin o wartości null obok kanonicznego czasu życia, dzięki czemu starsze backendy zachowawczo utrzymują aktywnego pisarza podczas wycofywania zmian. W przeciwieństwie do grup cgroup w systemie Linux, grupy procesów nie są w stanie ujawnić niezapisanego procesu, który odłączył się i zmienił rodzica przed obserwacją. Dostarcz kompletną zapisaną kohortę i niezależnie przeprowadź audyt opróżnienia; niekompletne natywne obserwacje odrzucają odzyskiwanie. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana routingu logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez obecny Omnitron zachowuje ustrukturyzowany strumień stdout wraz z stderr; systemd korzysta z natywnego dziennika. Zobacz [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals), aby poznać ścieżki i granice retencji. Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładne środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę ponownego uruchamiania. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie miejsce docelowe jej strumienia stdout. Przygotuj wycofanie zmian przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia strumienia stdout działającego właściciela. Zatrzymaj backend i właściciela w sposób łagodny, zweryfikuj czyste potwierdzenie zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend oraz dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON i stderr docierają do miejsca docelowego. Jeśli uruchomienie lub kondycja aplikacji zawiedzie, zatrzymaj łagodnie zadania kandydujące i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych i dane eksperymentów; nie nadpisuj nowych zapisów nieaktualną migawką bazy danych. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchamiania drugiego właściciela.

## Długotrwałe klienty RPC {#long-lived-rpc-clients}

Backend ponownie łączy się również z rezydującym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie obserwacji korzysta z własnego transportu z czterosekundowym limitem czasu żądania; powolne żądanie monitorujące nie może gromadzić porzuconych zapytań ani przerywać długotrwałej operacji aplikacji. Błąd potwierdzenia zgłasza odrębną diagnostykę niż błąd obserwacji. Obie ulegają wygaszeniu po pomyślnym zakończeniu odpowiedniej operacji.

Równoległe żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja ponownego odtwarzania czeka na tę operację — włącznie z utrwaleniem i potwierdzeniem — zamiast przedwczesnego powrotu z powodu trwającego już okresowego odpytywania. Nieudany zapis lub brak potwierdzenia nadal pozostawia rekordy w dzienniku właściciela i zgłasza diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty ponownie nawiązują połączenie przy kolejnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane przez `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie, serializację, zdalne właściwości oraz transport strumieniowy.

Wielokrotne lub równoległe wywołania `Netron.connect(address)` współdzielą jeden trwały punkt równorzędny (peer) w ramach tej instancji. Jawne zastąpienie anuluje nieaktualne zaplanowane ponowne połączenie. Odrębne podmioty lub niezależnie utrzymywane połączenia wymagają osobnych instancji Netron z unikalnymi identyfikatorami.

Uzgadnianie transportu binarnego ma ograniczony czas życia. Rozłączenie natychmiast odrzuca niedokończone połączenie; zatrzymanie Netron anuluje oczekujące uzgadniania i liczniki ponownych połączeń. Opóźnione rozłączenie poprzedniego połączenia nie może usunąć zastępczego punktu równorzędnego o tej samej tożsamości.

Wywołanie już wysłane w chwili awarii połączenia jest natychmiast odrzucane z błędem `TransportLostError` wraz z jego `pendingPacketId`. Oznacza to nieznany wynik, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono automatycznie ponawiane:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Strumienie na żywo oraz referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęte prace są opróżniane. Wymuszone rozłączenie nadal może pozostawić odpowiedź niedostępną. Dostarczanie utrwalonych logów i metryk to odrębny protokół: dzienniki i skrzynki nadawcze zachowują pierwotne identyfikatory do momentu potwierdzenia zatwierdzenia w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć ponownie. Zobacz [przechwytywanie, utrwalanie i ponowne odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo ani dowolne procedury obsługi zdarzeń nie zyskują gwarancji trwałego dostarczenia wskutek ponownego połączenia transportu.

Zaktualizuj długotrwałych konsumentów do tego klienta, zanim zaczniesz polegać na podmianie backendu. Aktualizacja backendu nie może zastąpić kodu klienta załadowanego już w innym procesie; starsi konsumenci przechowujący surowe proxy usługi wymagają osobnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij tę zależność niezależnie od backendu, szczególnie w aplikacjach z zarejestrowanymi kontrolami integralności w czasie wykonywania.

## Krótkotrwałe sondowania gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, znacznika EOF lub ograniczonego limitu 250 ms; jedynie jawny błąd `ECONNREFUSED` na starej, nienależącej do nikogo ścieżce zezwala na usunięcie. Pozwala to uniknąć natychmiastowego zamknięcia tuż przed tym, jak zachowana aplikacja wyśle powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem jest zdarzeniem debugowania; błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu transportu: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonawczy. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację oraz zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Potrzebny status tylko do odczytu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` zwraca fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Przygotowany, pierwotny backend nie zakończył jeszcze pracy | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia jego działanie |
| Backend zakończył pracę lub kandydat zawiódł; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt ze świeżą epoką |
| Następca jest gotowy, lecz publikacja wyboru została przerwana | `backend recover` weryfikuje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Nadzorowane wstrzymanie `prepared` użytkownika macOS po opublikowaniu `ready` przez przywrócone źródło i jego zakończeniu | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację w ramach tego samego wydania |
| Znacznik backendu należy do niepowiązanego działającego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; zbadaj go lub przerwij przygotowanie, które jeszcze nie wycofało się z pracy |
| Właściciel przestał działać, inwentarz uległ zmianie lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie zostaje odrzucone; uzgodnij rzeczywisty stan aplikacji przed zaplanowaniem prac konserwacyjnych |
| Zatwierdzenie dziennika jest niepewne | Odzyskiwanie odczytuje trwałe zezwolenie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretne zastąpienie, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać ponownie po niepowiązanych zmianach konfiguracji lub aplikacji.

W przypadku nadzorowanych instalacji użytkownika systemu macOS, w których poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie `prepared`, odzyskiwanie ze stanu przygotowanego źródła wymaga zastępczego strażnika ogłaszającego `preparedSourceRecoveryProtocol: 1`. Wymiana strażnika weryfikuje zarówno zakończony PID, jak i wyładowany nadzór launchd między `bootout` a `bootstrap`, oraz rejestruje stan `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wywołuje duplikatów `bootout` ani `bootstrap`. W stanie trwałego wstrzymania strażnik anuluje wyłącznie dokładny pierwotny niezatwierdzony bilet i żąda jednego biletu zastępczego ze swoim utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu `preparedSource` zawieszona sonda kondycji Dockera z przekroczonym limitem czasu (`exitCode: -1`) może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie przy identycznym identyfikatorze kontenera, wartości `startedAt`, stanie działania i kondycji (running/healthy) oraz ściśle rosnących znacznikach czasu. Polecenie `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli podmiotu zapisującego i zgłasza dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy przynależność aplikacji, generacje, obserwatory i liczby workerów są zgodne, a przejęcie natywnej infrastruktury przechodzi ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera sekcję `execution`; `omnitron backend status --json` raportuje PID i tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokady. Brak połączenia z właścicielem sprawia, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterującego. Pole `execution.connection` zwraca `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej udanej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund staje się niedostępna jeszcze przed powrotem nieudanego żądania. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego statusu sterowania, jeśli nie można odczytać inwentarza aplikacji. Widok Console Settings → General wyświetla te same informacje o połączeniu oraz PID strażnika niezależnego nadzoru; jego pasek stanu oznacza zachowane liczniki aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytywania statusu oraz kontrole przekazania wymieniają tożsamości procesów, stan kondycji i kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje jej końcówkę na żądanie. Podczas stopniowej aktualizacji starszy partner nadal korzysta z pełnego inwentarza. Zwykłe polecenie `omnitron logs` wciąż odczytuje przechwycone rekordy, w tym zachowaną historię.

Ograniczony bufor obserwacji na żywo po stronie właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu w bazie danych oraz projekcji do pliku. Znacznik `capture: legacy-owner` identyfikuje starszą, nietrwałą ścieżkę, w której komunikaty logów na żywo mogą być obcinane do 4096 znaków; sama aktualizacja backendu nie jest w stanie tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone ponownie po podmianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Skorzystaj ze [statusu pozyskiwania](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji, aby ocenić trwałe dostarczanie niezależnie od bufora na żywo.

Role ludzkie obserwatora, operatora i administratora, a także jawna tożsamość obserwatora siatki (mesh), mogą odczytywać status backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterującego. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny na gnieździe Unix. Console korzysta z zalogowanego konta po HTTP i WebSocket. Ścieżki wykonywalnych artefaktów są akceptowane wyłącznie przez lokalny interfejs administracyjny.

Lokalna topologia aplikacji pozostaje u właściciela. Publiczne transporty backendu nawiązują ponowne połączenie podczas aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem wykonania rezydującego.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub oddzielnie skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności właściwą dla danej instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi potwierdzić własność poprzez swoje podmontowanie konfiguracji, zanim zostanie zastąpiony lub zatrzymany. Zamknięcie instancji bez włączonej usługi Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji oraz infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne nasłuchiwacze i konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty nadzorowanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem systemd. Wszystkie maszyny docelowe muszą mieć przypięty klucz hosta SSH, sprawnego właściciela wykonania oraz proces guardian rozgłaszający `kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej kolejności i weryfikuje każde przekazanie przed nawiązaniem połączenia z kolejnym serwerem w celu aktywacji. Procesy aplikacji pozostają przy swoim dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie `backend upgrade --check` kandydata. Dzięki temu CLI, Console oraz aktualizacja lokalna korzystają z tych samych kontraktów właściciela, poświadczonego zakresu bazy danych oraz reguł zgodności migracji. Samodzielny worker sprawdza swój rejestr SQLite; kontroler lub przyłączony worker sprawdza również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają procesu guardian zdolnego do ich weryfikacji. Rzeczywiste zmiany schematu nadal wymagają osobnej procedury przejścia bazy danych; aktualizacja floty nie aplikuje migracji ani nie omija odmowy procesu guardian. Nadzorca (supervisor) ponownie weryfikuje tożsamość kandydata oraz działającej instancji podczas stosowania zweryfikowanego planu.

W przypadku starszego procesu guardian należy zakwalifikować jego przejście na natywnym systemie Linux przed oknem serwisowym. Uruchom zestaw testowy z repozytorium na odizolowanym hoście natywnym albo użyj przepływu pracy **Qualify a managed backend handoff**, podając pełne commity wersji obsługującej i kandydującej oraz dokładną docelową wersję Node. Publikacja na GitHubie i w npm nie jest wymagana do kwalifikacji ze zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne artefakty i role uruchomieniowe poddane testom; test przeprowadzony wyłącznie w kontenerze nie kwalifikuje natywnego nadzoru usług. Test uruchamia aplikację, podmienia proces guardian, weryfikuje tożsamość właściciela oraz przeprowadza aktualizację i wycofanie backendu, kontrolując jednocześnie żądania aplikacji i logi.
Pełny scenariusz natywny najpierw aktualizuje proces guardian, a następnie weryfikuje podmianę i wycofanie backendu pod tym procesem guardian, odzyskiwanie po awarii oraz wycofanie procesu guardian przy przerwanym działaniu koordynatora. Osobny scenariusz `--backend-only` celowo zachowuje pierwotny proces guardian i kwalifikuje wyłącznie tę węższą operację.

Ten sam natywny zestaw testowy kwalifikuje również wymianę właściciela wykonania za pomocą flagi `--owner-roundtrip`. Weryfikuje on, że przeglądany zakres zasobów zawiera dokładnie jego prywatną aplikację licznikową i żadnych powiązanych kontenerów, a następnie wykonuje zwykłe zatrzymanie stosu powiązane ze skrótem (digest). Ta sama operacja działa z zachowanym starym backendem oraz z kandydatem; ten zestaw testowy nie kwalifikuje osobnego rozszerzenia zachowania infrastruktury. Potwierdza czyste zamknięcie starego właściciela, wybiera kandydata przez publiczne CLI i ponownie uruchamia unikalne testowe usługi systemowe. Stos musi pozostać zatrzymany aż do jawnego uruchomienia. Zestaw testowy powtarza tę sekwencję dla wycofania, dokładnie porównuje istniejący dziennik migracji oraz sprawdza, czy każdy zarejestrowany proces testowy zakończył działanie. Dziennik producenta jest porównywany z trwałymi wierszami logów w bazie SQLite w trakcie obu zmian właściciela: znaczniki czasu i wielowierszowy tekst muszą się zgadzać, bez żadnych strat ani duplikatów. Każda prywatna usługa systemowa Linux dla właściciela/procesu guardian jest ograniczona do 2 GiB pamięci, jednego CPU i 128 zadań, wliczając procesy potomne.
W rzeczywistej instalacji ten scenariusz wymaga wstrzymania aplikacji; pomyślne przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, proces guardian oraz obsługujący backend mogą korzystać z trzech różnych środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i zakwalifikuj dokładną kombinację za pomocą `--initial-guardian` oraz `--initial-backend`; obie opcje domyślnie wskazują na artefakt właściciela, jeśli zostaną pominięte. Wycofanie przywraca każdą pierwotną rolę. Na przykład z poziomu katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski oraz przypięte wydanie aplikacji podczas tej samej wymiany właściciela, dodaj do polecenia flagi `--application-sdk <installed-package>` oraz `--application-sdk-commit <full-sha>`. Pobierz skrót SHA ze zweryfikowanego wydania aplikacji. Przed utworzeniem usług zestaw testowy weryfikuje nazwę zainstalowanego pakietu, znacznik czystej kompilacji oraz commit. Wynik zapisuje commit frameworka aplikacji obok commita i skrótu artefaktu właściciela wykonania. Umożliwia to obsługę pakietu SDK aplikacji wydawanego niezależnie od kontrolera.

Używaj jednorazowych, zapieczętowanych artefaktów zbudowanych dla danego hosta i jego dokładnej wersji Node. Zestaw testowy korzysta z prywatnych danych aplikacji oraz unikalnych zadań launchd/systemd. System Linux wymaga uprawnień do tworzenia swoich odizolowanych usług systemowych. Natywna kwalifikacja na GitHubie obejmuje wymianę i wycofanie właściciela dla wybranych wersji poprzedniej i kandydującej; oddzielnie wersjonowany obsługujący właściciel nadal wymaga sprawdzenia dokładnej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego zestawu testowego z flagami `--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root --master-config /absolute/private-config.json`. Jest to osobny tryb względem `--owner-roundtrip` i `--backend-only`. Plik JSON musi należeć do użytkownika, być zwykłym plikiem o uprawnieniach 0600 oraz zawierać jawne wartości `port` i `httpPort`. Przygotuj osobną lokalną bazę danych PostgreSQL na interfejsie loopback i przekaż jej adres URL jako `OMNITRON_DATABASE_URL`. Scenariusz eksportuje funkcję `managedMasterScenario(context)`, używa `context.createClient()` dla usług publicznych, rejestruje swoje potomne identyfikatory PID przez `context.track(...)` i zwraca `{ success: true }` dopiero po pomyślnym przejściu wszystkich asercji. Wspólny zestaw testowy odpowiada za natywny cykl życia właściciela/procesu guardian oraz sprzątanie; scenariusz nie może uruchamiać kolejnego anonimowego demona ani powielać migracji. Zewnętrzne zasoby baz danych i magazynów pozostają po stronie wywołującego. Jawnie ustawiona zmienna Unix `DOCKER_HOST` jest przekazywana do natywnego środowiska uruchomieniowego po wyczyszczeniu kolidujących selektorów kontekstu i TLS dla Dockera.

Pliki jednostek systemowych zestawu testowego są tworzone na wyłączność i śledzone pod kątem tożsamości, zawartości oraz uprawnień. Sprawdzony plan procesu guardian autoryzuje wyłącznie jego dokładną podmianę; procedura czyszczenia odmawia usunięcia podmienionego pliku. Chroni to niepowiązane usługi nawet w sytuacji, gdy konfiguracja lub przejście zostanie przerwane. Są to odizolowane narzędzia kwalifikacyjne, a nie alternatywna ścieżka aktywacji produkcyjnej.

Nieudana sonda dostępności rejestruje fazę przejścia, osobne wyniki i czasy trwania zapytań HTTP oraz owner-RPC, zwrócone tożsamości procesów, a także opóźnienie pętli zdarzeń obserwatora. Sprawdź wpis `availability-probe-failed` w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu zestawu testowego. Aplikacja zgłasza również wolne zapisy oczekiwanego dowodu w logach zestawu testowego. Zdarzenie `availability-final` oraz zachowany plik `availability-summary.json` przechowują liczniki sond nawet wtedy, gdy późniejsza faza zakończy się niepowodzeniem. Przerwany koordynator zapisuje swoje strumienie stdout, stderr oraz błąd końcowy w pliku `coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego obejmuje pełną weryfikację artefaktu. Awaria procesu potomnego jest zgłaszana natychmiast, zamiast ponawiania prób w ramach sprawdzania gotowości. Limity czasu sond HTTP i RPC pozostają niezmienione. Błąd dostępności nadal odrzuca kwalifikację, nawet jeśli przejścia cyklu życia zakończą się sukcesem; pełne zachowanie logów stanowi osobne sprawdzenie.
Do jednorazowej instalacji użyj [procedury przejścia procesu guardian](#updating-the-guardian). Przekazanie we flocie może rozpocząć się dopiero wtedy, gdy proces guardian obsługuje ten protokół. Pierwsze środowisko uruchomieniowe nadzoru musi zostać zainstalowane za pomocą osobno zakwalifikowanej ścieżki natywnej, zamiast nakazywać starszemu procesowi guardian wykonanie nieobsługiwanego przekazania we flocie.

### Publikacja partii w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Git dla każdej odrębnej architektury Linux oraz dokładnej wersji Node występującej we flocie. Zaimportuj zapieczętowane katalogi w ramach konta demona kontrolera. Potok wydawniczy może wykonać ten krok raz na wariant. Wiele serwerów może ponownie wykorzystać jedną kompilację.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, platformę docelową i wersję Node, sumę SHA-256 środowiska uruchomieniowego, sumę SHA-256 skompresowanego archiwum oraz rozmiar w bajtach. Ponowny import tej samej kompilacji jest bezpieczny. Inne środowisko uruchomieniowe dla tego samego commita i celu wymaga wyjaśnienia rozbieżności kompilacji. Wydawca (publisher) może przyjmować obce architektury bez uruchamiania zawartego w nich pliku binarnego Node. Tylko lokalny wydawca może przekazywać ścieżki systemu plików.

Węzeł odbierający waliduje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zwalidowanego zwykłego pliku przed weryfikacją skrótu zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski dla całego procesu. Specjalne bity trybu, wpisy z prawem zapisu dla grupy lub pozostałych użytkowników, dowiązania wykraczające poza zwalidowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, weryfikacja i aktywacja {#distribute-review-and-activate}

W przypadku wdrożenia kanarkowego przed produkcyjnym podstaw rzeczywisty 40-znakowy commit oraz zarejestrowane nazwy węzłów. Bez podania argumentów węzłów kontroler wybiera wszystkie zarejestrowane węzły zdalne w kolejności nazw. Lokalny kontroler ma własną procedurę przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję, kwalifikację oraz aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z opcją `--stage` kontroler dopasowuje każde obsługujące środowisko uruchomieniowe do dokładnego wariantu z katalogu, przesyła je przez przyłączone połączenie SSH i prosi instalację docelową o jego weryfikację oraz zapisanie. Etap przygotowania (staging) zachowuje aktywny wybór. Pomiń `--stage`, aby sprawdzić kompilacje już zainstalowane za pomocą `omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia aktywację całego planu. Pomyślny plan rejestruje dokładny artefakt wycofania, kandydata, bieżącą rewizję wyboru, PID backendu, właściciela oraz inwentarz aplikacji. Wiąże także efektywny skrót konfiguracji oraz dokładne identyfikatory i rewizje operacji kopii zapasowych. CLI i Console wyświetlają te uprawnienia anulowania przed zastosowaniem; ukończone archiwa kopii zapasowych są zachowywane.

W konsoli Console otwórz **Węzły → Aktualizacje nadzorowanych backendów → Zaplanuj aktualizację**. Wybierz commit z katalogu i wskaż serwery w kolejności wdrożenia kanarkowego lub jawnie wybierz **Wszystkie zarejestrowane węzły zdalne**. Pusty wybór nie autoryzuje całej floty. Włącz opcję **Przygotuj z katalogu kontrolera**, jeśli wymagana jest dystrybucja. Przejrzyj wyniki dla poszczególnych serwerów i wybierz **Zastosuj zweryfikowany plan**. Parametr `?rollout=<plan-id>` w adresie URL sekcji Węzły oraz polecenie `fleet rollout status <plan-id>` odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują ogólny stan partii oraz wynik każdego celu. Jeśli przygotowanie jest zablokowane, sprawdź dany cel w konsoli Console lub jego pole `data.targets[].reason` w wyniku polecenia `omnitron --json fleet rollout status <plan-id>`. Powód opisuje test, który zakończył się niepowodzeniem. Na przykład, jeśli proces guardian zgłasza operację w toku, zbadaj tę operację przed przygotowaniem nowego planu. Pierwotne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego przestrzeni roboczej raportuje osobną starszą operację. Po każdym pomyślnym przekazaniu kontroler sprawdza gotowość aplikacji oraz tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli procedura akceptacji wymaga również przesunięcia znacznika postępu replikacji, pomyślnej transakcji publicznej lub inspekcji wyniku przez operatora, użyj osobnego planu dla etapu kanarkowego. Zakończ tę kontrolę przed wysłaniem drugiego planu dla pozostałych serwerów. Sesje administracyjne mogą przygotowywać, uruchamiać oraz uzgadniać wdrożenie. Dostęp do odczytu pozwala operatorom i obserwatorom śledzić postęp. Każda operacja na serwerze ponownie sprawdza uprawnienia administratora inicjującego operację.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po zakończeniu kwalifikacji. Jeśli rozsyłanie jeszcze się nie rozpoczęło, utwórz nowy plan i zweryfikuj jego świeże tożsamości. Zachowaj pierwotne potwierdzenie do celów audytu. Odrzucenie z powodu nieaktualnych danych nie stanowi dowodu na to, że doszło do aktywacji ani że uruchomiono wycofanie. Po rozpoczęciu rozsyłania sprawdź pierwotny identyfikator. Monitoruj operację, która nadal trwa, i uzgodnij niepewny wynik przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie podąża za potwierdzonym nadaniem uprawnień kontrolera następcy i zachowuje zweryfikowaną konfigurację. Jego lista anulowań jest pusta: wycofanie nie może anulować kopii zapasowych rozpoczętych po pierwotnym przeglądzie. Nowa aktywna próba musi zostać ukończona, zanim wycofanie będzie mogło dokonać opróżnienia (drain). Historyczne plany bez zweryfikowanego dopuszczenia kopii zapasowych pozostają czytelne, ale nie można ich aktywować; przygotuj nowy plan zgodny z bieżącym protokołem.

### Wycofanie zaakceptowanego węzła {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, sprawny cel za pomocą nowego identyfikatora planu. Wskaż dokładnie
jeden węzeł i użyj jego poprzedniego pełnego commita źródłowego. Jego zachowane środowisko uruchomieniowe jest już
zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Sprawdź dane JSON przed zastosowaniem zmian. Potwierdź obecność dokładnie jednego gotowego celu oraz niezmienioną
tożsamość właściciela i numer PID. Pole `previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole
`candidate` musi być zgodne z pełnym skrótem SHA-256 zapisanym dla tego węzła w potwierdzeniu operacji w przód.
Format JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, zatrzymaj dalsze aktualizacje i sprawdź wybór, właściciela oraz
inwentarz. Najpierw uzgodnij niepewne potwierdzenie. Uzgodnienie obserwuje
wynik bez jego wycofywania. Odrzucony plan wycofania wymaga oddzielnie
zweryfikowanej procedury odzyskiwania z mechanizmem fencing.

### Śledzenie partii lub odzyskiwanie przerwanego przekazania {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa dalej. Z flagą `--apply` CLI
czeka na zakończenie kwalifikacji przed przesłaniem zweryfikowanej tożsamości. Użyj `--json`
do automatyzacji oraz `--request-id <uuid>`, gdy wywołujący potrzebuje idempotentnego planowania.
Ten sam identyfikator wiąże żądany commit, wybór węzłów oraz opcję stagingu.
Zamknięcie klienta po przesłaniu pozostawia zaakceptowane zadania po stronie kontrolera.

W przypadku błędu aktywacji kontroler przestaje wysyłać zlecenia do kolejnych węzłów i zapisuje
zaobserwowany wynik. Przed wysłaniem zlecenia odmowa pozostawia dotychczasową instancję na miejscu.
Cel o statusie `failed` może opisywać niezmienione pierwotne środowisko uruchomieniowe, PID oraz rewizję
wyboru. Cel o statusie `rolled-back` wymaga dowodu aktywacji, po której nastąpił powrót
do przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego artefaktu nie
dowodzi wycofania zmian.

Potwierdzony kandydat, którego sprawdzenie gotowości zakończyło się niepowodzeniem, może zostać przekazany z powrotem, gdy guardian
nadal weryfikuje własność. Wcześniejsze węzły zakończone powodzeniem zachowują swoje zaakceptowane
wersje. Partia może więc mieć status `failed`, podczas gdy wcześniejszy cel ma status
`succeeded`, a późniejsze cele nigdy nie zostały uruchomione. CLI oraz Console zachowują te
wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgodnienia, gdy
kolejny odczyt jest niedostępny.

Potwierdzenie o statusie `uncertain` po wysłaniu zlecenia blokuje nowe wdrożenie do czasu, aż uzgodnienie
zweryfikuje bieżące dowody działania. Uzgodnienie obserwuje węzeł bez ponownego odtwarzania
przekazania ani naprawiania niesprawnej aplikacji. Jeśli nie można udowodnić tożsamości,
operacja pozostaje w stanie niepewnym. Po sprawdzeniu wyniku końcowego utwórz nowy plan
dla wszystkich pozostałych węzłów.

Klastry z wieloma kontrolerami wybieranymi w drodze elekcji wymagają mechanizmu fencingu po stronie odbiorcy między liderami;
ten przepływ pracy odmawia wysyłania zleceń w takiej konfiguracji. Aktualizacja właściciela
wykonania, zmiana wersji Node lub wprowadzenie zmian schematu wymaga za każdym razem
oddzielnie zakwalifikowanego przejścia. Lokalny kontener Console postępuje zgodnie z procedurą
publikacji swojego kontrolera.

### Zachowanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela oraz bity uprawnień zweryfikowanego pliku usługi,
również przy restrykcyjnej masce umask procesu. Zapisuje zwykły plik tymczasowy na wyłączność,
opróżnia jego bufory na dysk, ponownie sprawdza pierwotną tożsamość i zawartość, a następnie
atomowo zastępuje plik i synchronizuje jego katalog. Dowiązanie symboliczne pod którąkolwiek ze ścieżek
lub równoczesna zmiana powoduje odrzucenie zastąpienia zamiast podążania za dowiązaniem.
