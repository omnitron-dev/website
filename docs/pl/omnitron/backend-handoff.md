---
id: "pl/omnitron/backend-handoff"
slug: "/pl/docs/omnitron/backend-handoff"
title: "Wymiana backendu"
description: "Wymień płaszczyznę sterowania, podczas gdy rezydentny właściciel utrzymuje procesy aplikacji."
locale: "pl"
canonicalId: "omnitron/backend-handoff"
canonicalSha256: "3f7f3cc649e155fc"
---

# Wymiana backendu {#backend-replacement}

Wykonywanie rezydentne oddziela backend od procesu będącego właścicielem aplikacji. Polecenie `omnitron backend upgrade` wymienia backend, podczas gdy rezydentny właściciel zachowuje identyfikatory PID aplikacji, pule, lokalne trasy topologii, obserwatory oraz przechwytywanie logów na dysk. Żądania z CLI i Console są wstrzymywane na czas wymiany, a po jej zakończeniu nawiązują połączenie ponownie; nie oznacza to nieprzerwanej dostępności płaszczyzny sterowania.

Wykonywanie rezydentne w systemach POSIX wymaga jawnego włączenia (opt-in). Obsługuje zarówno pracę samodzielną (poza usługami systemowymi), jak i oddzielne usługi systemu operacyjnego dla właściciela wykonania i strażnika backendu. Starszy układ oparty na pojedynczej usłudze jest odrzucany: odłączenie procesu potomnego nie tworzy niezależnej własności usługi. Wymiana właściciela lub jego środowiska uruchomieniowego Node nadal wymaga okna serwisowego aplikacji.

Aby zapoznać się z wizualnym wprowadzeniem do pojęć właściciela, strażnika, topologii węzłów oraz terminologii Console, zacznij od [przewodnika po architekturze](./architecture.md).

## Wybór mechanizmu aktualizacji {#choose-the-update-mechanism}

| Cel | Punkt wejścia | Zakres i ograniczenia |
| --- | --- | --- |
| Aktualizacja lokalnego nadzoru, Console oraz zapisanych stosów | `runtime update prepare` / `apply` | Weryfikuje pełny plan lokalny i może zrestartować wymienione w nim aplikacje; zob. [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates). |
| Wymiana lokalnego backendu rezydentnego | `backend upgrade <sealed-dist>` przez lokalnego nadzorcę | Zachowuje właściciela i procesy aplikacji. Flota nie może zaktualizować własnego kontrolera inicjującego. |
| Wymiana zdalnych, administrowanych backendów | `fleet rollout` lub w Console **Węzły → Aktualizacje administrowanych backendów** | Wykorzystuje zapieczętowane kompilacje oraz jedno wspólne, trwałe pokwitowanie w CLI i Console. |
| Inicjalizacja starszego niezależnego strażnika | Natywne `backend guardian prepare` oraz zweryfikowane `apply` | Oddzielne, zakwalifikowane okno przed użyciem `kernelHandoff@1`. Zachowuje wybrany backend i właściciela. |
| Wymiana pakietu przestrzeni roboczej sprzężonego hosta | `fleet upgrade` lub w Console **Zaawansowane · aktualizacje pakietów źródłowych przestrzeni roboczej** | Korzysta ze starszego kontraktu hosta i aplikacji oraz może restartować aplikacje. Hosty objęte niezależnym nadzorem wymagają ścieżki aktualizacji administrowanego backendu. |

Pierwsze przejście ze sprzężonego demona na niezależnego właściciela nadal wymaga okna serwisowego aplikacji. Ani plan floty, ani aktualizacja strażnika nie przenoszą własności aplikacji do nowego procesu właściciela.

W przypadku lokalnej aktualizacji środowiska uruchomieniowego stan zdrowia każdej aplikacji zapisany przez `prepare` pozostaje minimalnym progiem akceptacji na etapie `apply` oraz podczas końcowej akceptacji. Wykrycie gorszego stanu zdrowia przy ponownej weryfikacji powoduje odrzucenie aktualizacji jeszcze przed dopuszczeniem do wykonania lub zmianami procesów i pozostawia zweryfikowany plan w nienaruszonym stanie. Sama poprawa stanu zdrowia nie zmienia skrótu (digest) przeglądu. Kontrole generacji, konfiguracji, ról środowiska uruchomieniowego oraz infrastruktury nadal obowiązują; rotacja procesu roboczego (worker) wciąż może unieważnić zweryfikowaną generację lub inwentarz.

Końcowa akceptacja obejmuje wszystkie role, gotowość aplikacji, obserwacje źródeł, zachowane uruchomienia, Console oraz natywną infrastrukturę w ramach jednego limitu czasu obserwacji. Przejściowy stan gotowości podczas uruchamiania różni się od konfliktu własności oraz nieznanego wyniku. Przekroczenie limitu czasu lub utrata obserwacji zachowuje niepotwierdzone pokwitowanie; użyj polecenia `runtime update reconcile <digest>`, aby zaakceptować w pełni zaobserwowanego, działającego kandydata bez kolejnego restartu. Zobacz [lokalne aktualizacje środowiska uruchomieniowego](./cli.md#local-runtime-updates), aby poznać kryteria decyzji o odzyskiwaniu i odpowiednie polecenia.

Instalacja usługi natywnej kończy się, zanim RPC backendu osiągnie gotowość. Podczas zweryfikowanej obserwacji uruchamiania polecenie `status` w formacie JSON zgłasza kod `DAEMON_UNAVAILABLE` oraz ustrukturyzowaną przyczynę niedostępności (`stopped`, `stale`, `silent` lub `unknown`). Pierwsze trzy stany pozostają w toku (pending) w ramach wspólnego limitu czasu; nieznane błędy transportu oraz konflikty tożsamości zatrzymują akceptację. Brak RPC nigdy nie jest traktowany jako sukces ani jako pozwolenie na uruchomienie kolejnego właściciela.

W bieżącej gałęzi `main` zimny start odpowiada za utworzenie Console za pośrednictwem tej samej usługi cyklu życia co jawne polecenia CLI. Zweryfikowany plan wskazuje docelowe Console dla aktualizacji oraz dokładnie poprzednie Console dla przywrócenia, również wtedy, gdy tymczasowy backend odzyskiwania ma inną wersję. Console, które wcześniej było wyłączone, pozostaje wyłączone. Aktualizacja środowiska uruchomieniowego obserwuje ten wynik zamiast uruchamiać konkurencyjne polecenie `webapp start`. Ciepłe przekazania backendu zachowują działające Console. Gdy odzyskiwanie wymaga zasobów Console z innego wydania, mechanizm zimnego startu musi ogłaszać obsługę `coldConsoleProtocol: 1`. Procedura odzyskiwania weryfikuje tę możliwość oraz zachowany artefakt Console przed zatrzymaniem kandydata; starszy, nieobsługiwany mechanizm startowy pozostawia pokwitowanie i procesy dostępne do inspekcji.

Odzyskiwanie musi działać również wtedy, gdy backend nigdy nie osiągnął gotowości. Polecenie `xec update local-stage` buduje i instaluje zapieczętowane CLI naprawcze bez wybierania go jako aktywnego i bez wymagania działającego backendu. To CLI może przeprowadzić odzyskiwanie na podstawie starszego, dokładnie wskazanego pokwitowania bez aktywowania własnego środowiska uruchomieniowego. W systemie macOS wąska ścieżka odzyskiwania niezależnie weryfikuje pustego, bezczynnego, nieprzypisanego właściciela kandydata, jego strażnika, wybrany artefakt oraz natywne dowody stanu procesów. Przed zatrzymaniem usług zapisuje ona tego wycofywanego właściciela, a następnie korzysta z przywrócenia zapisanego w pierwotnym planie. Aktywny backend, aplikacja, proces roboczy (worker), operacja w toku lub nieznana tożsamość procesu powodują odrzucenie tej ścieżki. Pokwitowania nigdy nie edytuje się ręcznie, a standardowe kontrole odzyskiwania dla działającego backendu pozostają w mocy.

Dopuszczenie kopii zapasowych podczas lokalnej aktualizacji śledzi trwałe natywne pokwitowanie podczas wymiany i przywracania backendu. Harmonogramy są wznawiane po trwałym zapisaniu końcowego pokwitowania, bez osobnego powiadomienia o zwolnieniu. Operacje kopii zapasowych o nieznanym wyniku zachowują rezerwacje zasobów; zakończenie aktualizacji środowiska uruchomieniowego ich nie rozstrzyga.

Upewnij się, że uruchamiane narzędzie aktualizacji implementuje ten kontrakt, oraz sprawdź niezależnie zaobserwowane role środowiska uruchomieniowego; samo przygotowanie lub zainstalowanie artefaktu nie powoduje jego aktywacji.

## Kompatybilność właściciela {#owner-compatibility}

Zgodna koperta RPC nie oznacza zgodnego zachowania cyklu życia. Zapieczętowany backend deklaruje wymagane kontrakty właściciela; właściciel ogłasza kontrakty, które implementuje. Bieżący kontrakt `stackControl@1` obejmuje trwałą intencję stosu, bariery dopuszczenia (admission fences) oraz potwierdzone zakończenie procesów. Dopuszczenie zatrzymania i uruchomienia stosu obejmuje ten sam pełny prefiks stosu, w tym zachowane aplikacje ze starszymi zagnieżdżonymi nazwami. Mechanizm obserwowania i odzyskiwania nie może ponownie uruchomić takiej aplikacji, dopóki jej nadrzędny stos jest odgrodzony barierą.

Opcjonalny kontrakt właściciela `executionScopes@1` ponownie wykorzystuje ten trwały mechanizm dla zakresu `{ project, stack, application? }`. Prywatne operacje Netron `inspectExecution`, `stopExecution` i `enableExecution` wiążą zatrzymanie aplikacji z jej generacją uruchomienia oraz rewizją nadrzędnego stosu. Bariera elementu potomnego przetrwa restart właściciela; włączenie elementu nadrzędnego nie może jej usunąć. Wznowienie elementu potomnego wymaga podania zaobserwowanej rewizji jego intencji. Odzyskiwanie zainstalowanego stosu odrzuca oddzielnie odgrodzony element potomny jeszcze przed uruchomieniem jakiegokolwiek procesu. Starsi właściciele są odrzucani przed wykonaniem zmian RPC lub stanu odzyskiwania.

Ten kontrakt stanowi prymityw właściciela. Publiczna nazwana operacja `stop` nadal steruje bieżącym wykonaniem bez zapisywania tej trwałej bariery elementu potomnego; nie wolno jej używać do gwarantowania wykluczenia po odzyskiwaniu podczas rozruchu. Nie ma również w Console ani CLI selektora pozwalającego przełączyć pojedynczą aplikację między drzewem roboczym a wydaniem. Aktywacja tego kontraktu wymaga zmiany właściciela, niezależnie od aktualizacji backendu. Przed obniżeniem wersji właściciela należy jawnie uzgodnić bariery elementów potomnych: starszy właściciel ich nie rozumie.

Opcjonalny kontrakt `stoppedStackReconciliation@1` pozwala jawnemu lokalnemu uruchomieniu stosu uzgodnić pełny graf aplikacji zatrzymanego stosu, niezależnie od tego, czy jego źródłem jest wybrane wydanie, czy zarejestrowana konfiguracja deweloperska. Właściciel weryfikuje bieżącą rewizję elementu nadrzędnego, każdą zachowaną generację oraz brak aktywnych uchwytów procesów. Unieważnia nieaktualne obserwacje źródeł i wycofuje wyłącznie rejestracje nieobecne w wybranym grafie. Logi, archiwa wydań, infrastruktura oraz pozostałe stosy pozostają nienaruszone. Zatrzymanie i uzgadnianie współdzielą jedną granicę wykonywania w toku; równoległe uruchomienie nie może ponownie otworzyć stosu.

Kontroler zatwierdza istniejący wybór wydania w bazie SQLite za trwałą barierą zatrzymania. Nieudany zapis, utracona odpowiedź lub błąd obserwatora pozostawiają stos odgrodzony barierą do inspekcji oraz jawnej ponownej próby albo wycofania zmian. Automatyczny rozruch lub wznowienie nigdy nie wycofuje zachowanych rejestracji. Ten kontrakt jest opcjonalny dla przekazania backendu; starsi właściciele nadal obsługują niezmieniony skład stosu i odrzucają zmianę grafu przed zmianą wyboru przez kontroler. Aktualizacja samego właściciela nadal wymaga okna serwisowego aplikacji. Zobacz [zmiana aplikacji lokalnego stosu](./releases.md#changing-a-local-stacks-applications).

Uruchom **CLI kandydata** z poleceniem `backend upgrade <sealed-dist> --check` przed zaplanowaniem aktywacji. Sprawdzenie to weryfikuje tożsamość i kontrakty właściciela wybranej instancji przed przekazaniem zadania strażnikowi lub opróżnieniem (drain) backendu. Kontrola uruchamia się ponownie przed przygotowaniem przekazania, a kandydat niezależnie weryfikuje właściciela przed przejęciem kontroli. Starszy właściciel bez deklaracji możliwości nie może spełnić nowego wymagania. Niezgodność wersji również powoduje odrzucenie; wyższy numer wersji nie jest uznawany za wstecznie kompatybilny.

Polecenie `backend status --json` udostępnia pole `execution.ownerCapabilities`. Brak tego pola oznacza, że backend nie raportuje tych kontraktów; pusty obiekt oznacza, że jego właściciel nie ogłosił żadnego z nich. Wartość `handoffSupported: true` opisuje mechanizm transferu, a nie zgodność z każdym przyszłym backendem. Jeśli brakuje wymaganego kontraktu, utrzymaj działanie bieżącego backendu i przygotuj kontrolowane przejście właściciela wraz z inwentarzem aplikacji, budżetami czasu gotowości oraz planem wycofania zmian. Nigdy nie omijaj odrzucenia poprzez podmianę aktywnych plików ani zmianę ogłaszanej możliwości.

Wstępna weryfikacja (preflight) kandydata ma 30-sekundowy limit czasu. Błędy zachowują ustrukturyzowany kod `BACKEND_PREFLIGHT_*` zawierający skrót (hash) środowiska uruchomieniowego, PID procesu potomnego, czas, który upłynął, ostatnią zgłoszoną fazę ładowania, kod zakończenia oraz ograniczony rozmiarowo strumień stderr. Dane wyjściowe JSON z CLI zachowują te same szczegóły błędu przekazywane przez Netron. Komunikat o postępie ładowania ma wyłącznie charakter diagnostyczny: dopuszczenie nadal wymaga pomyślnej odpowiedzi protokołu. Przekroczenie limitu czasu z fazą `not-reported` oznacza, że nie otrzymano żadnego prawidłowego komunikatu o postępie; nie przesądza to o konkretnej przyczynie ani nie uzasadnia aktywacji kandydata.

Ciepła aktualizacja wymaga obsługi `backendHandoffReviewProtocol: 1` przez działający backend oraz jego strażnika. Opcja `--check --json` zwraca dopuszczenie tylko do odczytu zawierające tożsamość kontrolera, skrót (digest) efektywnej konfiguracji oraz dokładne próby wykonania kopii zapasowej. Może ona zbadać znaną, własną kopię zapasową, gdy odzyskiwanie ma status `pending`; nie publikuje jednak certyfikatu gotowości, nie anuluje zadań ani nie autoryzuje wycofania. Nieznane wyniki, operacje przywracania oraz obce operacje nadal blokują przegląd.

Samodzielne polecenie `backend upgrade` jest operacją natychmiastową: uzyskuje nowe dopuszczenie w ramach tego samego wywołania. Osobne wywołanie `--check` stanowi inspekcję, a nie zapisaną zgodę. Plany floty oraz local-sync zachowują zweryfikowane dopuszczenie pomiędzy kolejnymi wywołaniami.

Zastosowanie dopuszczenia korzysta z kontroli rewizji typu compare-and-set w dzienniku operacji kopii zapasowych. Zakończona, zweryfikowana próba jest obserwowana bez ponownego odtwarzania. Nowa próba lub zmiana aktywnej rewizji wymaga nowego planu. Po opróżnieniu (drain) kontroler zamraża punkt kontrolny i porównuje rejestr, efektywne definicje, rozwiązane deklaracje infrastruktury oraz natywne identyfikatory, środowisko wykonania, uprawnienie właściciela (owner grant) i inwentarz aplikacji z wynikami przeglądu. Kandydat weryfikuje natywną infrastrukturę względem tego dokładnie zamrożonego punktu kontrolnego przed wycofaniem poprzedniego backendu. Utracone potwierdzenie fazy prepare nie jest ponawiane: przed kontynuacją sprawdź pierwotne zgłoszenie (ticket) oraz punkt kontrolny.

## Pierwsze przejście {#first-transition}

Uruchom `omnitron backend status --json` przed zaplanowaniem aktualizacji. `mode: coupled` oznacza, że podległe workery należą wprost do backendu. Tych działających forków i wątków nie można przenieść do innego procesu nadrzędnego bez zmiany ich cyklu życia. **Pierwsze przejście wymaga jednego kontrolowanego restartu aplikacji.** Polecenie aktualizacji odrzuca starszego demona przed rozpoczęciem wygaszania żądań lub zatrzymaniem czegokolwiek.

Podczas zatwierdzonego okna serwisowego zachowaj bieżącą konfigurację, rejestracje projektów, wykaz uruchomionych zasobów oraz poprzedni build. Scal poniższe ustawienia z istniejącą konfiguracją demona; nie zastępuj jego ustawień uwierzytelniania ani dostępu:

```json
{
  "executionHost": {
    "enabled": true,
    "directory": "/absolute/private/omni-execution"
  }
}
```

Katalog musi należeć do użytkownika demona, mieć uprawnienia `0700` oraz dostatecznie krótką ścieżkę dla gniazd Unix (najdłuższe wygenerowane gniazdo musi mieścić się w 100 bajtach). Punkty kontrolne i gniazda używają uprawnień `0600`. Konfiguracja musi być serializowalna; wykonywalne hooki powinny znajdować się w modułach startowych (bootstrap) aplikacji.

Uruchom system z zapieczętowanego artefaktu backendu i zweryfikuj stan zdrowia aplikacji, gotowość, identyfikatory PID procesów potomnych, przynależność do puli oraz integralność zarejestrowanych środowisk uruchomieniowych. Workery startowe (bootstrap) aplikacji korzystają z zainstalowanego w aplikacji adaptera Omnitron i jej instancji Titan, zachowując tożsamość DI niezależnie od drzewa zależności backendu. Niezgodny lub brakujący adapter jest odrzucany z jawnym komunikatem błędu.

## Budowanie i pieczętowanie {#build-and-seal}

Buduj i testuj w osobnym katalogu roboczym (checkout) lub katalogu staging. Nigdy nie przebudowuj zależności pod działającą aplikacją. Drzewo źródeł musi być czyste, a backend musi zawierać poprawny plik `BUILD.json`.

```sh
node apps/omnitron/scripts/freeze-backend.mjs \
  /absolute/staging/apps/omnitron \
  /absolute/releases/omnitron-next
```

Narzędzie zamrażające (freezer) kopiuje zainstalowane domknięcie zależności uruchomieniowych oraz bieżący plik wykonywalny Node do nowego drzewa katalogów należącego do konta instancji (kopiując ponumerowane pakiety równolegle po 4, przy jednoczesnym zachowaniu pliku binarnego Node 22 i odmowie scalania z istniejącym katalogiem głównym), przepisuje dowiązania pakietów wewnątrz artefaktu oraz zapisuje skróty plików w `RUNTIME.json`. Nie uruchamia żadnych skryptów instalacyjnych, aktualizacji pakietów ani operacji sieciowych. Opcjonalne argumenty `package=compiled-package-directory` wskazują jawnie zbudowane pakiety przestrzeni roboczej (workspace); ich wersje muszą zgadzać się z zainstalowanym grafem. Zachowaj bieżący zapieczętowany artefakt na potrzeby wycofania zmian (rollback). Jeśli pakiet zawiera Console, jego kompletny wynik budowania musi znajdować się w `webapp/dist/index.html`; częściowy katalog `webapp` jest odrzucany. Pakiety headless pomijają ten katalog. Dołącz frontend przed pieczętowaniem, zamiast modyfikować zainstalowany artefakt.

Podczas uruchamiania tego wydania korzystaj z pliku wykonywalnego Node i CLI pochodzących z tego artefaktu:

```sh
/absolute/releases/omnitron-current/node \
  /absolute/releases/omnitron-current/packages/0/dist/cli/omnitron.js up
```

## Stała instalacja i zimny start {#permanent-installation-and-cold-start}

`backend upgrade` instaluje zarówno wydanie kandydujące, jak i wydanie do wycofania (rollback) w stałym magazynie instancji przed rozpoczęciem wygaszania żądań w backendzie. Każdy katalog jest adresowany pełnym skrótem SHA-256 w `$OMNITRON_HOME/runtime/releases/`. Kopiowanie nigdy nie przenosi ani nie nadpisuje działającego wydania. Skopiowany plik wykonywalny Node, backend oraz domknięcie zależności są ponownie walidowane przed publikacją i uruchomieniem; istniejący katalog o innej zawartości jest odrzucany.

Selektor startowy jest przechowywany transakcyjnie w `runtime/state.db`, z wykorzystaniem istniejącego magazynu stanu demona o pełnej trwałości SQLite. Zapisuje on bieżące wydanie, poprzednie wydanie, rewizję selektora oraz osobno przypięte wydanie programu uruchamiającego (launcher). Wyłączna dzierżawa instalacyjna (lease) zapobiega równoczesnemu działaniu procesów aktualizujących lub selektorów; dzierżawę po martwym instalatorze można odzyskać. Zimny start współdzieli tę dzierżawę aż do zakończenia inicjalizacji demona, co eliminuje wyścig między wyborem wersji a plikiem PID.

Po pierwszej udanej aktualizacji korzystaj ze stabilnego punktu wejścia:

```sh
~/.omnitron/runtime/bin/omnitron backend installation --json
~/.omnitron/runtime/bin/omnitron up
```

Dla innego `OMNITRON_HOME` program uruchamiający (launcher) znajduje się w katalogu `runtime/bin` danej instancji i zachowuje jej ścieżkę. Podąża on za wybranym wydaniem i korzysta z dołączonego do niego środowiska Node. Standardowe ścieżki uruchamiania w tle (detached) oraz na pierwszym planie (foreground) również respektują selektor. Brakujący, zmodyfikowany lub niezgodny wybrany artefakt powoduje błąd — nigdy nie następuje niejawny powrót (fallback) do katalogu źródłowego.

Uruchomienie na pierwszym planie zwalnia dzierżawę instalacyjną po zakończeniu inicjalizacji, pozostawiając działający proces demona. Program uruchamiający, który przekierowuje wykonanie do wybranego środowiska uruchomieniowego, czeka na zakończenie tego procesu i zachowuje jego kod wyjścia. Natywna kwalifikacja CLI obejmuje uruchamianie w tle, uruchomienie zainstalowanego wydania na pierwszym planie oraz przekierowanie z innego środowiska uruchomieniowego, w tym zamykanie przez RPC oraz ponowne wywołanie dla już działającego demona.

Aby przygotować instalację, gdy backend i właściciel wykonania (execution owner) są zatrzymani:

```sh
omnitron backend install /absolute/sealed-runtime --json
omnitron backend select <complete-sha256> --json
```

`install` wykonuje wyłącznie kopiowanie i weryfikację. `select` odmawia działania, gdy działa backend lub właściciel wykonania, gdy trwa niedokończona aktywacja albo gdy przejście migracyjne jest niezgodne. Dla działającej instalacji rezydentnej użyj `upgrade`. Wybór wydania nie odtwarza starego punktu kontrolnego przekazania (handoff checkpoint): zwykły zimny start odczytuje bieżący rejestr projektów oraz konfigurację. Żywy właściciel wykonania z istniejącymi aplikacjami nadal wymaga zwalidowanego odzyskiwania zamiast uzgadniania przy starcie.

Intencja aktywacji jest trwale zapisywana przed wycofaniem poprzedniego procesu; selektor jest zatwierdzany dopiero po przejściu testów publicznej gotowości oraz weryfikacji tożsamości aplikacji. Jeśli koordynator ulegnie awarii lub publikacja się nie powiedzie, niedokończona aktywacja blokuje zimny start. `backend recover` może zweryfikować i potwierdzić już gotowego następcę bez uruchamiania drugiego kontrolera; w przeciwnym razie przywraca zweryfikowane wydanie do wycofania (rollback) po udowodnieniu, że backend nie działa, a wykaz zasobów właściciela pozostał niezmieniony. W tym stanie diagnostyka administracyjna i odzyskiwanie pozostają dostępne za pośrednictwem stabilnego programu uruchamiającego. Po udanej aktywacji sprawdzona wersja zarządzająca staje się środowiskiem rozruchowym odzyskiwania (recovery bootstrap); nieudany kandydat nie może jej zastąpić. Późniejsze wycofanie do starszej wersji zachowuje tę sprawną wersję zarządzającą.

`execution/active-backend.json` pozostaje potwierdzeniem diagnostycznym. Selektorem startowym jest baza danych instalacji. Nie ma automatycznego usuwania wydań: zachowaj wydanie wybrane, wydanie do wycofania (rollback), wydanie programu uruchamiającego oraz każdy artefakt wciąż używany przez właściciela wykonania lub aplikację. W szczególności instalacja stałego backendu nie przenosi już działającego właściciela wykonania z jego pierwotnego artefaktu.

## Wymiana backendu {#replace-the-backend}

```sh
omnitron backend status --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist
```

`--check` waliduje zarówno artefakt kandydujący, jak i artefakt do wycofania (rollback) bez wygaszania żądań.
Ilekroć obecna jest zachowana infrastruktura (w tym zachowane generacje bramy powiązane z katalogami projektów), wymiana weryfikuje przejęcie **zarówno** przez wydanie kandydujące, jak i wydanie do wycofania przed przekazaniem sterowania do istniejącego guardiana oraz ponownie względem zamrożonego punktu kontrolnego przed wycofaniem poprzedniego procesu, rozróżniając odmowy dotyczące kontenerów od odmów ze strony peerów za pomocą typowanych kodów problemów (`inspection-unavailable`, `ownership-unverified`, `unhealthy`, `probe-unverified`, `peer-unverified`, `peer-unhealthy`). Polecenie `omnitron backend select <sha256> --check` dodatkowo zwraca `directPairRestartProtocol: 1`, gdy obsługiwana jest bezpośrednia zimna wymiana A→C, oraz `infrastructure.ownerActions` (`redeliver` / `inspect-receipt`) dla aplikacji zarządzanych przez kontroler usług użytkownika, które wymagają ponownego dostarczenia lub inspekcji potwierdzenia przed przełączeniem właściciela. Aktywacja powtarza walidację przed wycofaniem poprzedniego backendu. Zmienione pliki migracji bazy danych są domyślnie odrzucane. Zgodne rozszerzenie schematu głównego (master) wymaga osobnego, dokładnego planu opisanego poniżej. Wymiana sprawdza również istniejący dziennik migracji za pomocą wspólnego mechanizmu uruchamiania Kysera w platformie Omnitron przed otwarciem publicznego ruchu przychodzącego. Oczekujące, zmienione lub niezatwierdzone nieznane migracje blokują zgłoszenie gotowości; ta kontrola nigdy nie tworzy historii ani nie wykonuje migracji. Starsze rekordy bez sum kontrolnych pozostają jawnie oznaczone jako niezweryfikowane przez `omnitron migrate verify --daemon`. Oddzielne wykonanie migracji nie omija kontroli zgodności artefaktu.

Wymiana przebiega przez następujące etapy:

1. Odrzuć aktywne sesje SSH, transfery plików, potoki (pipelines) oraz budowanie wydań. Obsłuż do końca przyjęte wywołania RPC, operacje na właściwościach, zadania Netron oraz uzgadnianie infrastruktury aż do odesłania ich odpowiedzi.
2. Zweryfikuj i zainstaluj artefakty wydania kandydującego oraz wydania do wycofania; zwaliduj natywną tożsamość i specyfikacje kontenerów. Zapisz własność projektów, opóźnienia ponowień (retry backoff), konfigurację monitorowania oraz tożsamości aplikacji w prywatnym punkcie kontrolnym.
3. Wstrzymaj odpytywanie metryk i ewaluację alertów. Dokończ zbieranie wszelkich zażądanych próbek z procesów potomnych i zapisz zaakceptowaną partię. Poczekaj na zakończenie trwających już operacji związanych z alertami. Gdy te kroki zakończą się powodzeniem, zapisz nowe uprawnienie kontrolera (grant) przed zezwoleniem na pierwszą mutację. Właściciel wykonania weryfikuje epokę przy zapisach i potwierdzeniach.
4. Wycofaj wyłącznie usługi backendu. Właściciel wykonania nadal utrzymuje działające aplikacje i przechwytuje logi.
5. Uruchom wydanie kandydujące i przejmij istniejącą infrastrukturę. Otwórz publiczne RPC i wznów odpytywanie metryk, gdy kandydat osiągnie gotowość.
6. Zweryfikuj publiczną gotowość, tożsamość właściciela, epokę, identyfikatory PID aplikacji, czasy uruchomienia oraz liczby restartów. Dopiero wtedy zakończ wycofywanie poprzedniego backendu.

**Jeśli przekazanie przekroczy limit czasu przed wycofaniem poprzedniego backendu.** Obsługujący ruch backend wznawia odpytywanie.
Sprawdź `omnitron --json backend installation` pod kątem niedokończonej aktywacji oraz
`omnitron --json status`, aby zobaczyć generacje właściciela i aplikacji.
`omnitron --json metrics` pokazuje ostatni zatwierdzony zapis, próbki w kolejce oraz
liczbę próbek odrzuconych w tym procesie.

Obsługujący ruch backend zbudowany z commita `0f4b697b` lub nowszego (jego potomka) zgłasza, na co
czekał w chwili upływu 30-sekundowego limitu czasu. Na przykład `child metric sampling` wskazuje na
niezakończone pobranie próbek, `metric storage flush` oznacza utrwalanie danych, a
`writing the firing delivery receipt` wskazuje zapis do bazy danych po wysłaniu alertu.
`pendingSamples` oraz `writing` pokazują stan kolejki metryk w tym momencie.
Utrwalanie metryk może się zakończyć, gdy powiadomienie jest jeszcze dostarczane.
Starsze buildy zgłaszały dla wszystkich tych oczekiwań jeden wspólny timeout metryk.

Pula może zastąpić workera po przekazaniu zgodnie ze swoją standardową polityką recyklingu. Najpierw porównaj wykaz zapisany w chwili transferu. W przypadku późniejszej zmiany PID dopasuj identyfikator workera w logu właściciela do przyczyny jego recyklingu (na przykład `max_lifetime`) oraz kodu wyjścia.

Nieudany kandydat jest zatrzymywany, a poprzedni artefakt zostaje uruchomiony w nowej epoce. Wycofanie (rollback) nie wykorzystuje ponownie starego uprawnienia (grant). Brak możliwości udowodnienia tożsamości lub zachowania wykazu zasobów zatrzymuje automatyczne odzyskiwanie zamiast zgadywania, które procesy zakończyć lub uruchomić ponownie.

Usługa, która zawiodła przed utworzeniem kontenera, może przenieść swój stan awarii, gdy natywna inspekcja Docker potwierdzi brak kontenera. Punkt kontrolny wiąże ten brak oddzielnie od docelowej usługi i jej błędu; kandydat weryfikuje go ponownie i zachowuje stan awarii. Niedostępny demon Docker nie jest dowodem nieobecności kontenera. Brak wcześniej zaobserwowanego kontenera, zmieniona tożsamość lub specyfikacja kontenera albo starszy punkt kontrolny pozbawiony tego dowodu nadal blokują transfer. Przekazanie nie naprawia infrastruktury ani nie zmienia stanu uszkodzonej usługi na zdrowy.

### Weryfikacja wcześniejszego potwierdzenia montowań {#historical-mounts}

Niektóre starsze backendy zapisywały montowania w kolejności zwracanej przez Docker.
Podczas przekazania kandydat sprawdza każdy zachowany kontener dokładnie raz. Jeśli
porównanie kanoniczne wykaże różnicę, kandydat może porównać kompletne
wcześniejsze potwierdzenie z tymi samymi obserwacjami w ich pierwotnej kolejności.
Nie wolno mu mieszać formatów porównywania między usługami ani próbować innych kolejności.

Po uzyskaniu zgodności monitor przechodzi na porównania kanoniczne. Zachowuje pierwotne
zatwierdzenie na potrzeby odzyskiwania i ponownie sprawdza zasoby po powrocie. Jeśli brakuje
wymaganego dowodu, przekazanie zostaje zatrzymane. Zmieniony plik bramy (gateway) wymaga osobnej
[zweryfikowanej aktualizacji konfiguracji](./releases.md#prepare-gateway). Sam działający
kontener nie jest w stanie udowodnić, jaką konfigurację załadowały jego workery.

## Odzyskiwanie po awarii backendu {#recovery-after-a-backend-crash}

Zapieczętowany backend rezydentny utrzymuje prywatny dziennik odzyskiwania obok gniazda właściciela, w pliku `execution/recovery.db`. Wykorzystuje ponownie magazyn SQLite demona z ustawieniem `synchronous=FULL`. Przed zmianą ewidencji własności trwale unieważnia poprzedni certyfikat; nieudany zapis powoduje odrzucenie mutacji. Ostatnia migawka pozostaje prywatnie dostępna do diagnostyki, ale nigdy nie jest akceptowana jako bieżący certyfikat odzyskiwania.

Co pięć sekund backend w stanie spoczynku odczytuje ewidencję właściciela, rejestr projektów oraz ewidencję infrastruktury bez wygaszania ruchu przychodzącego, tworzenia kontenerów ani wstrzymywania aplikacji. Publikuje wyłącznie stabilną generację bez niedokończonych mutacji wykonania ani operacji cyklu życia. Aktywne sesje SSH, transfery, potoki i kompilacje uniemożliwiają certyfikację. Niezmienione migawki nie są zapisywane ponownie. `execution.recovery` zgłasza stan `pending`, `ready` lub `unavailable` wraz z powodem; oczekująca operacja nie jest awarią kondycji aplikacji.

Uruchom `omnitron backend recover` bez punktu kontrolnego, aby przywrócić backend po awarii na podstawie bieżącego certyfikatu. Polecenie odrzuca działający kontroler, niedokończoną aktywację, niezweryfikowany lub inny wybrany artefakt, zmieniony z zewnątrz rejestr projektów, zmienione uprawnienie właściciela/kontrolera oraz wszelkie rozbieżności w zapisanym wykazie aplikacji. Przejęcie infrastruktury sprawdza rzeczywiste specyfikacje kontenerów przed ogłoszeniem publicznej gotowości. Odzyskiwanie uzyskuje nowe uprawnienie z mechanizmem fencing i korzysta z tej samej zweryfikowanej ścieżki podmiany co planowana aktualizacja; nigdy nie ponawia uruchamiania aplikacji ani migracji.

Awaria podczas mutacji może pozostawić odzyskiwanie bez certyfikatu. Zmieniony wykaz procesów, w tym restart aplikacji po wystawieniu certyfikatu, również wymaga uzgodnienia zamiast automatycznego przejęcia. Użyj zgłoszonego powodu i prywatnego dziennika do przeprowadzenia analizy; nie zatrzymuj działającego właściciela, aby sprawdzenie zakończyło się pomyślnie. Jeśli samo odzyskiwanie zostanie przerwane po przygotowaniu uprawnienia, instalacja środowiska uruchomieniowego zapisuje jawny punkt kontrolny przekazania dla `omnitron backend recover /absolute/private/handoff-ID.json`.

Dodatkowe ukierunkowane mechanizmy odzyskiwania i aktualizacji:

- **Wycofanie certyfikowanego kandydata:** jeśli kandydujący backend opublikował już
  własny certyfikat odzyskiwania przed niepowodzeniem końcowej weryfikacji wykazu,
  wyświetl podgląd i zastosuj wycofanie za pomocą
  `omnitron backend recover <checkpoint> --certified-candidate --check` oraz
  `--review <sha256>`.
- **Zimne odzyskiwanie bieżącego stanu:** po zakończeniu pracy zatwierdzonego
  procesu zapisującego w stanie wstrzymania `unconfirmed` sprawdź
  `omnitron backend installation --recovery` (`userServiceBinding`) i przejrzyj
  odzyskiwanie poleceniem `omnitron backend recover --current-state --check`, a
  następnie `--review <digest>`.
- **Punkt kontrolny guardiana i wstępnie sprawdzona aktualizacja:** przygotuj
  podmianę guardiana na podstawie istniejącego punktu kontrolnego odzyskiwania
  za pomocą
  `omnitron backend guardian prepare <runtime> --recovery-checkpoint <file>` lub
  wykonaj aktualizację powiązaną z zapisanym plikiem weryfikacji za pomocą
  `omnitron backend upgrade <dist> --from-check <file>`.
- **Raportowanie postępu, ponowna walidacja i zautomatyzowana synchronizacja
  lokalna:** ustaw `OMNITRON_UPDATE_PROGRESS=1`, aby strumieniować na stderr
  zdarzenia postępu rozdzielane znakami nowej linii podczas
  `omnitron --json runtime update`. Dla niezmienionego lokalnego zakresu
  deweloperskiego użyj `pnpm exec xec update local-auto --status` oraz
  `pnpm exec xec update local-auto --commit <SHA> [--dry-run]` (czeka do 60 s po
  każdej stronie na przejściowe certyfikaty odzyskiwania w stanie `pending` z
  `code: 'execution-busy'` podczas zamykania i uruchamiania; ponownie wykorzystuje
  zweryfikowane zainstalowane środowisko uruchomieniowe oraz dopasowany
  przygotowany plan z poprzedzającego `--dry-run`, kompiluje kontroler przyrostowo
  za pomocą Turbo, rozwiązując weryfikator kontrolera z jego własnego pakietu,
  oraz respektuje `OMNITRON_DEV_BUILD_ENV` dla zmiennych środowiskowych
  kompilatora z jawnej listy dozwolonych),
  `pnpm exec xec update revalidate <project> <stack> --reader-commit <sha>`
  (`stack revalidate --checkout-restart`) podczas obsługi przejściowej
  wcześniejszego lokalnego backendu sprzed wprowadzenia odzyskiwania po restarcie
  bramy checkoutu lub `pnpm exec xec update deploy` /
  `pnpm exec xec host-update --direct` do aktualizacji hosta (w tym przekazań
  rezydentnych `kind: 'user'` menedżera użytkownika systemu Linux przygotowanych
  za pomocą `xec host-operator --user-pair`, gdzie `verifyManagedBoot` ponownie
  weryfikuje zainstalowane pokwitowania, pliki wykonywalne, infrastrukturę i
  drzewa wydań po restartach backendu rezydentnego).
- **Zgodność wycofania dla Studio i Flows:** przed wycofaniem kontrolera do
  starszego zapieczętowanego wydania sprawdź
  `shared/controller-journal-formats.json` (`studioProviders: 1`) oraz wygaś lub
  odizoluj aktywne tury zespołowe Studio, współbieżne sesje adapterów i
  równorzędne transfery przepływów; starszy kontroler sprzed wprowadzenia danego
  formatu dziennika nie może bezpiecznie ponownie otworzyć nowszych rekordów
  pokojów ani transferów przepływów.

Dziennik sam w sobie nie instaluje nadzorcy systemu operacyjnego ani nie gwarantuje odzyskiwania po awarii właściciela lub hosta. Tryb bez nadzoru nadal wymaga od operatora lub zewnętrznego kontrolera wywołania odzyskiwania po potwierdzeniu, że backend przestał działać.

## Niezależny nadzór systemu operacyjnego {#independent-os-supervision}

Przy włączonej opcji `executionHost.enabled` polecenie `omnitron service install --prepare` zapisuje plan do przeglądu w katalogu `runtime/supervision-plan`, nie zatrzymując procesów ani nie ładując usług systemu operacyjnego. Plan zawiera prywatną konfigurację środowiska uruchomieniowego oraz definicje obu usług. W przypadku działającego backendu przygotowanie wymaga jego aktualnego certyfikatu odtwarzania i pobiera środowisko z tego procesu. Czeka ono maksymalnie 15 sekund na oczekujący certyfikat, zwalniając dzierżawę instalacji między próbami, aby publikujący proces mógł kontynuować pracę. Każda próba powtarza kontrole dopuszczenia; certyfikat musi odpowiadać zarówno aktualnemu PID backendu, jak i wybranemu środowisku uruchomieniowemu. Po przekroczeniu limitu czasu oczekiwania zgłaszana jest konkretna odmowa i nie jest publikowany żaden częściowy plan. To oczekiwanie nigdy nie zatrzymuje procesów ani nie omija walidacji odtwarzania. Instalacja zachowuje przygotowane środowisko przez czas przerwy, zamiast zastępować je wartościami z powłoki wykonującej instalację. Aktywny owner nieobjęty nadzorem nie może w miejscu zmienić właściciela w usługach systemu operacyjnego: przed uruchomieniem `omnitron service install` przeprowadź kontrolowane początkowe zatrzymanie. Instalacja odmawia działania przy uruchomionym backendzie lub ownerze, zamiast zatrzymywać je niejawnie.

Domyślny plan przypina obie role do wybranego środowiska uruchomieniowego. Aby przygotować innego zainstalowanego ownera, użyj `omnitron service install --prepare --owner-runtime <sha256>`. Standardowy weryfikator artefaktów sprawdza jego zapieczętowane bajty, zgodność natywną oraz możliwości wykonawcze względem wybranego backendu. Plan zapisuje oba skróty i generuje definicję każdej roli na podstawie jej własnego pliku wykonywalnego; instalacja wymaga tych samych skrótów ownera i wybranego backendu oraz tego samego zakresu usług. Pozwala to na jawnie zakwalifikowaną kombinację odtwarzania bez edytowania wygenerowanych plików usług. Nie potwierdza to jednak zgodności aplikacji ani schematów danych: należy je zakwalifikować osobno, włącznie z ewentualnymi ograniczeniami obserwowania źródeł (source-watch).

Po zatrzymaniu instancji powtórz `omnitron service install --prepare`, aby przejrzeć innego zainstalowanego ownera lub nowo wybrany backend. Etap przygotowania weryfikuje strukturę zapisanego planu, instancję, katalog wykonawczy, zakres usług oraz natywne tożsamości ról. Kopiuje dokładnie zapisane prywatne środowisko, włącznie z sekretami, nawet gdy powłoka wykonująca przygotowanie nie zawiera odpowiadających mu zmiennych. Nieprawidłowy zapisany rekord zostaje odrzucony; przygotowanie nie zastępuje go domyślnymi wartościami z powłoki. Przejrzyj nowy plan przed instalacją. Instalacja nadal odrzuca zmieniony wybór ownera lub backendu, dopóki jawne przygotowanie nie utrwali tych powiązań.

Przygotowanie i instalacja współdzielą blokadę operacji środowiska uruchomieniowego. Instalacja wymaga również, aby zadania launchd były wyładowane albo jednostki systemd były nieaktywne i nie miały żadnych zakolejkowanych zadań, oraz ponownie sprawdza dowody dotyczące procesów przed zapisaniem aktywnych plików. Nieznane wyniki zapytań do systemu operacyjnego powodują odrzucenie instalacji. Przed planowanym oknem serwisowym ownera najpierw wymagaj gotowego certyfikatu odtwarzania, gotowego guardiana bez oczekujących operacji oraz ustabilizowanego wyboru środowiska uruchomieniowego; certyfikat może osiągnąć gotowość, zanim zakończy się przekazanie (handoff).

Na potrzeby okna serwisowego ownera przejrzyj i zatrzymaj każdy stos aplikacji poleceniem `stack stop <project> <stack> --keep-infrastructure --dry-run`, a następnie wykonaj ten sam tryb z jego skrótem przeglądu (review digest). Zachowuje to bazy danych, pamięci podręczne, pozostałe kontenery stosu, przypisaną własność i wybrane wydania, jednocześnie trwale wyłączając wznawianie aplikacji oraz blokując (fencing) uruchamianie watcherów i mechanizmów odtwarzania. Potwierdź zakończenie procesów oraz każde potwierdzenie z poszczególnych węzłów (receipt) przed wyłączeniem natywnych usług ownera. Nie zastępuj tego pełnym zatrzymaniem stosu, gdy plan wymaga zachowania dostępności infrastruktury. Same zachowane kontenery nie dowodzą bezpieczeństwa odtwarzania aplikacji ani schematów danych; zakwalifikuj osobno konkretne wydania oraz odtwarzanie warstwy domenowej. Po zweryfikowaniu nowego ownera jawnie uruchom przejrzane wydania i sprawdź ich stan działania. Restart backendu lub ownera nie może po cichu cofnąć zatrzymania serwisowego.

Owner działa w usłudze `dev.omnitron.owner` w systemie macOS lub `omnitron-owner.service` w systemie Linux. Istniejąca usługa demona uruchamia guardiana, który jest właścicielem wszystkich generacji backendu. Korzysta on z tych samych funkcji podmiany oraz certyfikowanego odtwarzania co CLI. Aktualizacje i odtwarzanie z poziomu CLI delegowane są przez jego prywatne gniazdo Unix, dzięki czemu następca uruchomiony z powłoki nie może wyjść spod nadzoru systemu operacyjnego. Prywatna tożsamość sterująca wybranego backendu określa katalog domowy jego instancji przed wyszukaniem nadzorcy; niestandardowe gniazdo publiczne nigdy nie jest przekierowywane do domyślnej instancji powłoki wywołującej. Mechanizm odtwarzania pobiera instancję ze zweryfikowanego punktu kontrolnego lub certyfikowanego dziennika i sprawdza jej katalog wykonawczy. Guardian odrzuca aktualizację lub odtwarzanie należące do innej instancji. Żaden publiczny punkt końcowy HTTP nie udostępnia tego gniazda.

Okresowa kontrola stanu guardiana nie stanowi operacji operatora. Jedno polecenie może zarezerwować dopuszczenie na czas zakończenia tej kontroli tylko do odczytu, maksymalnie na dziesięć sekund. Drugie polecenie, aktywne odtwarzanie lub wyłączanie zostaje odrzucone. Procedura dopuszczenia powtarza sprawdzenia izolacji przed rozpoczęciem pracy. Polecenie, którego limit czasu upłynął, nigdy nie jest wykonywane później, a `operationPending` obejmuje również zarezerwowane polecenie. Poprawka znajduje się w guardianie: wymiana samego backendu nie zaktualizuje zachowania starszego guardiana w zakresie dopuszczania operacji.

Przed zaakceptowaniem nadzorowanego ownera backend weryfikuje główne identyfikatory PID w natywnym launchd/systemd, proces nadrzędny guardiana oraz — w systemie Linux — oddzielne grupy cgroup ownera i backendu. Sama konfiguracja ani flagi środowiskowe nie mogą ustanowić izolacji. Punkty wejścia usług weryfikują przypięty artefakt przed zaimportowaniem środowiska uruchomieniowego. Kandydaci backendu pozostają w grupie procesów guardiana; owner oraz procesy aplikacji pozostają w odrębnej usłudze.

Jeśli backend przestanie działać, guardian przywraca go wyłącznie na podstawie certyfikowanego punktu kontrolnego lub zarejestrowanej przerwanej aktywacji. Jeśli przestanie działać guardian, system operacyjny uruchamia go ponownie i obowiązują te same sprawdzenia własności. Ponowne próby odtwarzania stosują ograniczone opóźnienie ponawiania (bounded backoff) i zachowują powód błędu, gdy nie można udowodnić stanu. Polecenie `omnitron service status` odczytuje diagnostykę guardiana nawet wtedy, gdy backend jest niedostępny; źródłowych dowodów dostarczają prywatne pliki `execution/supervisor.log`, `supervisor-state.json` oraz `backend-startup.log`. Działający, niezweryfikowany backend nigdy nie jest automatycznie duplikowany ani kończony siłowo.

Usługa ownera celowo nie uruchamia się ponownie po awarii w ramach tego samego rozruchu hosta. Niektóre klasyczne aplikacje korzystają z osobnych grup procesów, dlatego nowy owner nie może zakładać, że wszystkie procesy poprzednika zniknęły. Trwałe potwierdzenie (receipt) rozróżnia czyste zamknięcie, nowy rozruch hosta oraz niepewny stan własności. Przed odtworzeniem ownera uzgodnij pozostałe działające procesy; sama zmiana potwierdzenia nie stanowi uzgodnienia. Standardowe `omnitron down` zatrzymuje obie usługi oraz aplikacje, a `omnitron up` uruchamia je ponownie. Restarty samego backendu inicjowane przez system operacyjny zachowują aplikacje, gdy dostępny jest certyfikowany punkt kontrolny.

Dla zakresu systemowego wykonaj przygotowanie jako właściciel instancji niebędący użytkownikiem root poleceniem `omnitron service install --scope system --prepare`, a następnie administrator powinien zainstalować przejrzane pliki jednostek we wskazanych ścieżkach. Jednostki systemowe jawnie wskazują to konto. Nie przygotowuj środowiska uruchomieniowego aplikacji jako root ani nie kopiuj sekretów do dyrektyw środowiskowych jednostki. Prywatny rekord nadzoru przechowuje wymagane wartości środowiska uruchomieniowego; definicje jednostek zawierają wyłącznie ścieżkę instancji.

### Migracja istniejącego węzła Linux {#migrating-an-existing-linux-node}

Sprzężony demon jest właścicielem procesów uruchamianych aplikacji. Jego pierwsze przejście na niezależne usługi systemowe wymaga kontrolowanego restartu aplikacji. Kolejne wymiany **backendu** zachowują ownera, identyfikatory PID aplikacji oraz powiązania zależności środowiska uruchomieniowego. Wymiana samego ownera nadal wymaga okna serwisowego.

Przygotuj zapieczętowaną kopię przy użyciu pliku wykonywalnego Node oraz zainstalowanych zależności tego węzła. Przed zatrzymaniem czegokolwiek zweryfikuj czytniki rozruchowe aplikacji (bootstrap readers), sprawność operacyjną, uprawnienia prywatnego gniazda, natywną tożsamość nadzorcy oraz zapisane środowisko. Zachowaj starą konfigurację, definicje jednostek, rejestracje projektów i kopie zapasowe SQLite wykonane w trybie online; przygotuj nowe jednostki ownera i backendu oraz konkretną procedurę wycofania (rollback) obok działającej instalacji.

Wymiana ownera wymaga również sprawdzeń odtwarzania aplikacji na zimno w obu kierunkach. Uruchom standardową procedurę dopuszczenia wydania względem rzeczywistych rejestracji projektów, danych wejściowych konfiguracji oraz wybranych archiwów — zarówno dla kandydata, jak i wersji wycofania (rollback). Zachowany uchwyt uruchomieniowy działającej aplikacji nie dowodzi, że nowy owner będzie w stanie załadować jej wydanie po zmianie tych danych wejściowych. Same pomyślne testy przekazania (handoff) backendu nie kwalifikują takiego odtwarzania. Rozwiąż rozbieżności deklaracji przed oknem serwisowym; podczas odtwarzania nie omijaj weryfikacji skrótów.

Procesy potomne oraz pule rozruchowe (bootstrap) korzystają z zadeklarowanego katalogu `cwd` aplikacji, a w przypadku jego braku — z katalogu projektu. Pliki trwałe powinny trafiać tam albo do jawnie skonfigurowanego katalogu danych, nigdy do zapieczętowanego środowiska uruchomieniowego ownera. Zweryfikuj tę granicę na rzeczywistych procesach potomnych; niezmieniony skrót pakietu nie usprawiedliwia nieoczekiwanych zapisów w drzewie zainstalowanego środowiska uruchomieniowego.

Zachowaj istniejące konto instancji, katalog domowy oraz powiązania zależności aplikacji. Przeniesienie starszej instalacji należącej do użytkownika root na inne konto stanowi osobną migrację: może wpłynąć na pliki aplikacji, dane uwierzytelniające i dostęp do kontenerów. Automatyczny przepływ `service install --prepare` nadal wymaga konta niebędącego użytkownikiem root dla nowych instalacji systemowych. Przejrzana przez administratora migracja istniejącej instancji należącej do użytkownika root musi jawnie zachować tę tożsamość oraz prywatne ścieżki sterujące; nie uprawnia ona do uruchamiania drugiego demona ani współdzielenia gniazd.

W trakcie zatwierdzonego okna serwisowego wyłącz obserwowanie plików, łagodnie zatrzymaj aplikacje, potwierdź zakończenie ich procesów, a następnie wycofaj z użycia starego demona. Włącz wykonanie rezydentne, wybierz zapieczętowane środowisko uruchomieniowe i zainstaluj dwie niezależnie nadzorowane usługi. Uruchom ownera przed backendem. Przed przejściem do kolejnego węzła potwierdź pierwotny wykaz aplikacji, sprawność operacyjną, gotowy certyfikat odtwarzania, oddzielne natywne grupy cgroup oraz trwałe dostarczanie logów.

Planuj uruchomienie procesu oraz gotowość domenową osobno. Procesor strumieniowy może działać online, podczas gdy odtwarza pełne okno obserwacji; sprawne połączenie ani działający PID nie są dowodem, że jego wyniki nadają się do użycia. Ustal budżet akceptacji na podstawie rzeczywistych wymagań danych obciążenia, opóźnienia rozruchu oraz częstotliwości próbkowania. Przykładowo, pięciominutowe okno wejściowe może wymagać dodatkowej pełnej minuty na granicy okna. Ogólny czterominutowy limit czasu kontroli stanu wymusiłby zbędne wycofanie zmian i spowodował drugą lukę w danych wejściowych.

Rejestruj ostatnie oczekujące sprawdzenie, jego powód oraz upływający czas oczekiwania. Późniejsze udane połączenie zastępuje w diagnozie wcześniejszy błąd gniazda; nie zgłaszaj tego nieaktualnego błędu, gdy rzeczywistą blokadą jest stan domenowy. Zachowaj pierwotny wynik kontroli stanu i wstrzymaj zależne wyniki wyjściowe do czasu jej pomyślnego przejścia. Nigdy nie fabrykuj kompletności danych, nie odtwarzaj pominiętej prognozy ani nie restartuj wielokrotnie sprawnego kolektora, aby usunąć ostrzeżenie o oknie danych. Uwzględnij te same wymagania gotowości w weryfikacji wycofania (rollback). Jeśli przywrócenie środowiska uruchomieniowego powiodło się, lecz gotowość danych nadal oczekuje, zgłoś te stany osobno i zweryfikuj odtworzenie przed zamknięciem wpisu serwisowego.

Wycofanie (rollback) przywraca własność usług, konfigurację oraz zachowane środowisko uruchomieniowe. Najpierw musi potwierdzić, że nowy owner i jego procesy aplikacji zostały zatrzymane. Zachowaj nowo zapisane logi, potwierdzenia replikacji oraz dane aplikacji: nie nadpisuj ich, przywracając migawkę SQLite sprzed przejścia. Zachowaj środowisko uruchomieniowe i dzienniki wykonania z nieudanego przejścia na potrzeby diagnostyki.

Zdalne wdrażanie aplikacji rozpoznaje ustabilizowany, zapieczętowany i nadzorowany backend po wybranym środowisku uruchomieniowym, natywnym procesie nadrzędnym guardiana oraz oddzielnych grupach cgroup ownera i backendu. Nieaktualny wybór lub niezgodny proces zostaje odrzucony. Sprzężony przepływ pracy `fleet upgrade` odrzuca niezależnie nadzorowany węzeł przed zatrzymaniem lub ponownym powiązaniem jakiejkolwiek aplikacji. Dla zarejestrowanych zdalnych nadzorowanych backendów użyj `fleet rollout`, a dla lokalnego nadzorcy — `backend upgrade <sealed-runtime>/packages/0/dist`. Zachowaj paczki (bundles) frameworka, do których wciąż odwołują się aplikacje.

## Metadane sum kontrolnych dla istniejących migracji {#checksum-metadata-on-existing-migrations}

Dodanie zadeklarowanej sumy kontrolnej do istniejącej migracji proceduralnej nie zmienia
wykonywanej przez nią operacji na schemacie. Wspólna kontrola kompatybilności używana
podczas wyboru na zimno oraz wymiany backendu dopuszcza tę zmianę wyłącznie wtedy, gdy
wszystkie pliki i katalogi migracji pozostają niezmienione, a składnia wykonywalna
rejestru jest identyczna po usunięciu tych literałowych właściwości sumy kontrolnej.
Nazwy, kolejność, zaimportowane powiązania `up`/`down` oraz odwołania do migracji SQL
muszą pozostać niezmienione. Wpisy dynamiczne, zmienione treści, hooki, dodatkowe
instrukcje oraz podmiana już zadeklarowanej sumy kontrolnej są odrzucane. Inspekcja
parsuje rejestry bez ich importowania ani uruchamiania kodu migracji.

Starszy guardian nadal porównuje cały rejestr bajt po bajcie. CLI kandydata wyjaśnia
to ograniczenie przed rozpoczęciem drenowania. Użyj
[istniejącej procedury przejścia guardiana](#updating-the-guardian), aby zainstalować
guardiana z opcją `migrationChecksumMetadata: 1`, zachowując wybrany backend, właściciela
wykonania oraz procesy aplikacji. Następnie powtórz `backend upgrade --check` oraz
zweryfikowane przejście backendu. Nie wymaga to wymiany właściciela; pozostałe zmiany
możliwości właściciela pozostają osobną operacją konserwacyjną.

Ta kontrola kompatybilności nie przepisuje ani nie przejmuje żadnych wierszy historii
migracji. Historyczne sumy kontrolne o wartości null pozostają nieznane, wraz z ich
pierwotnymi czasami wykonania. Wycofanie do starszego rejestru może usunąć deklaracje
sum kontrolnych, ale nigdy nie usuwa zapisanych sum kontrolnych z bazy danych. Starsze
środowisko uruchomieniowe może nie być w stanie zweryfikować tych deklaracji; nie wolno
go raportować jako świeżego dowodu integralności. Zmieniony kod SQL lub schemat nadal
wymaga osobnego planu schematu opisanego poniżej.

## Kompatybilna rozbudowa schematu {#compatible-schema-expansion}

Zmiany schematu i wymiana backendu to osobne operacje. `omnitron backend schema prepare` odczytuje bazę danych działającego mastera i zapisuje prywatny plan; `omnitron backend schema apply` stosuje lub wznawia ten plan pod tą samą blokadą doradczą Kysera co zwykłe migracje Omnitron.

Jeśli aktywny launcher jest starszy niż te polecenia, wywołaj wprost zweryfikowanego kandydata: `<candidate>/node <candidate>/packages/0/dist/cli/omnitron.js backend ...`. Samo zainstalowanie artefaktu nie wybiera go ani nie aktualizuje działającego launchera. Po pomyślnej aktywacji backendu stabilny launcher używa wybranego wydania.

Przed przygotowaniem planu aktywuj most kompatybilności obsługujący protokół rozbudowy schematu w wersji 1, zachowując istniejący rejestr migracji. W przypadku niezależnych usług zaktualizuj guardiana do wydania rozumiejącego plany schematu. Oba kroki zachowują właściciela wykonania oraz procesy aplikacji. Starszy backend bez protokołu kompatybilności zostaje odrzucony.

```bash
omnitron backend schema prepare /absolute/releases/omnitron-next --json
omnitron backend schema apply /absolute/instance/runtime/schema-transition-ID.json --json
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json --check
omnitron backend upgrade /absolute/releases/omnitron-next/packages/0/dist \
  --schema-plan /absolute/instance/runtime/schema-transition-ID.json
```

Przygotowanie instaluje zapieczętowanego kandydata bez wybierania go ani uruchamiania jako backendu. Od wersji Omnitron 0.4.13 używa tego samego świeżego przeglądu własności co przekazanie backendu: znana kopia zapasowa o lokalnym właścicielu może być kontynuowana podczas inspekcji bazy danych. Ten przegląd ani nie przerywa kopii zapasowej, ani nie poświadcza możliwości odtwarzania. Zastosowanie schematu nadal wymaga aktualnego certyfikatu odtwarzania w stanie bezczynności; samo przygotowanie nie autoryzuje żadnego DDL. Plan identyfikuje oba pełne skróty środowisk uruchomieniowych, instancję, rzeczywistą tożsamość bazy danych i schematu PostgreSQL, niezmienione treści migracji, uporządkowany rejestr, dokładne nowe sumy kontrolne, bieżącą historię oraz zachowanego właściciela. Nie zawiera hasła do bazy danych. Kwalifikują się wyłącznie migracje jawnie zadeklarowane jako wstecznie kompatybilne rozbudowy w zweryfikowanej polityce kandydata. Sama nowa nazwa pliku nie wystarcza. Opublikowana polityka wersji 0.4.13 obejmuje wyniki potwierdzeń replikacji, historię metryk, dzierżawy klastra oraz rekordy przyjęcia do potoku dopuszczające wartość NULL. Każdy kandydat deklaruje obsługiwane rozbudowy w pliku `schema-expansion-policy.ts`. Wycofanie środowiska uruchomieniowego zachowuje kolumny addytywne i ich dane. Nie wolno uruchamiać destrukcyjnej migracji wycofującej w celu usunięcia zweryfikowanych żądań ani historii odtwarzania. Zakwalifikuj zachowane środowisko uruchomieniowe do wycofania względem rozbudowanego schematu oraz jego publicznej projekcji DTO.

Polecenie apply ponownie weryfikuje działającą instancję i bieżący wybór. Trwale publikuje dokładne potwierdzenie kompatybilności **przed** wykonaniem DDL, a następnie ponownie sprawdza historię na zablokowanym połączeniu Kysera. Czas pozyskania blokady bazy danych jest ograniczony do pięciu sekund na blokadę, a pojedynczych instrukcji do sześćdziesięciu sekund; zablokowana baza danych zwraca błąd zamiast nieograniczonego oczekiwania na schemat. Przerwanie pracy koordynatora może pozostawić zatwierdzony plan: uruchom ponownie to samo polecenie `apply`. Zatwierdzone dodatki są rozpoznawane po zapisanych sumach kontrolnych i nie są wykonywane ponownie. Niepowiązane zmiany w historii, rozbieżności, brakujące definicje lub inna baza danych przerywają operację.

Dziennik demona zapisuje teraz nowe sumy kontrolne zawartości w kolumnie sumy kontrolnej Kysera dopuszczającej wartość NULL. Istniejące nazwy, znaczniki czasu i nieznane starsze sumy kontrolne pozostają niezmienione; nie poświadcza to wstecznie starego kodu źródłowego. Inspekcja tylko do odczytu nigdy nie tworzy tej kolumny. Podczas konfiguracji migracji Kysera dodaje ją, utrzymując swoją istniejącą blokadę. Wdrożony dziennik oraz tożsamość blokady zostają zachowane.

Środowisko uruchomieniowe kompatybilności akceptuje przyszłą historię migracji wyłącznie wtedy, gdy prywatne potwierdzenie zgadza się z jego własnym niezmiennym artefaktem, oryginalnymi treściami migracji, tożsamością bazy danych oraz każdą zaobserwowaną przyszłą sumą kontrolną. Obsługuje to również restart na zimno w sytuacji, gdy migracja zostanie zatwierdzona, ale koordynator zakończy działanie przed oznaczeniem planu jako ukończonego. Nieznane przyszłe wiersze lub wiersze bez sumy kontrolnej są odrzucane. Środowisko uruchomieniowe kompatybilności nie może wycofywać migracji, których nie jest właścicielem.

W kompilacjach zawierających `d52ccdde` alert **Zdegradowana pamięć masowa systemu Linux**
(„Linux storage degraded”) dodaje migrację PostgreSQL `018_host_storage_alert` na
masterze oraz migrację `002_host_storage_alert` na węzłach SQLite. Przed rozbudową
uruchom kompatybilny backend, który potrafi odróżnić alerty wygenerowane lokalnie od
zdarzeń odebranych z uwierzytelnionego węzła. Omnitron weryfikuje zachowany komponent
zapisujący oraz dokładną treść migracji. Wcześniejsze zdarzenie, którego pochodzenia
nie da się ustalić, pozostaje w historii jako niezweryfikowane. Master wiąże nowy
schemat z oboma zapieczętowanymi środowiskami uruchomieniowymi w swoim lokalnym
potwierdzeniu. Węzeł SQLite stosuje swoją migrację podczas uruchamiania i może
powrócić do tego kompatybilnego backendu z nienaruszoną historią lokalną.
[Diagnostyka pamięci masowej hosta](./diagnostics.md#host-storage-health)

Aby wrócić do zachowanego mostu, użyj polecenia `backend upgrade <bridge-dist> --schema-plan <same-plan>`. Schemat pozostaje rozbudowany. Zarówno aktualizacja, jak i wycofanie ponownie weryfikują zastosowany plan i bazę danych; `--schema-plan` nie jest ogólnym nadpisaniem kompatybilności. Zachowaj plan, potwierdzenie, indeks potwierdzeń oraz oba zapieczętowane wydania tak długo, jak długo może być wymagane wycofanie.

Od wersji Omnitron 0.4.13 zatrzymana instancja zarządzana może wybrać zainstalowane środowisko uruchomieniowe na podstawie tych samych zastosowanych dowodów:

```bash
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json --check
omnitron backend select <installed-sha256> --schema-plan /private/applied-plan.json
```

Baza danych jest poddawana inspekcji w prywatnym środowisku zarządzanym. Oryginalny plik binarny do wycofania pozostaje przypięty; poprawiony kandydat musi zachować pełne drzewo migracji mastera i węzłów wersji docelowej. Opublikowane zatwierdzenie, tożsamość bazy danych, kolejność w rejestrze, sumy kontrolne i historia są ponownie weryfikowane. Inspekcja wykorzystuje sesje PostgreSQL tylko do odczytu. Nie oznacza to wykonania DDL ani udzielenia nowego zatwierdzenia. Nadal obowiązują standardowy wymóg zatrzymanej usługi oraz przegląd infrastruktury. Inne utrwalone formaty, takie jak zweryfikowana nieznana kopia zapasowa, mogą niezależnie uniemożliwić użycie starszego backendu nawet wtedy, gdy jego schemat SQL jest kompatybilny.

Po wycofaniu na poziomie aplikacji addytywny schemat może być już zatwierdzony. Dla
poprawionego kandydata o **identycznych definicjach migracji** przygotuj nowe
powiązanie na podstawie zachowanego, zastosowanego planu:

```bash
omnitron backend schema prepare /sealed/corrected-runtime --from-plan /private/applied-plan.json
omnitron backend schema apply /private/new-plan.json
```

Przygotowanie weryfikuje oryginalne zapieczętowane środowiska uruchomieniowe,
tożsamość bazy danych, kolejność w rejestrze, treści migracji, sumy kontrolne oraz
pełną historię wykonania. Zachowuje oryginalny punkt bazowy; starsze nieznane sumy
kontrolne pozostają nieznane. Zastosowanie nowego powiązania zakłada tę samą blokadę
migracji i nie wykonuje żadnego DDL, gdy zweryfikowana rozbudowa jest już ukończona.
Niedokończony plan należy najpierw wznowić; nowa migracja, zmieniona historia lub obce
środowisko uruchomieniowe do wycofania zostają odrzucone. Oryginalny plan i
potwierdzenie pozostają dostępne do celów audytu i wycofania.

Ten przepływ pracy obejmuje obecnie rozbudowy PostgreSQL na masterze. Lokalne przejścia SQLite na węzłach, destrukcyjne zmiany schematu, zmiany kolejności oraz edycje wdrożonych treści migracji wymagają osobnego wdrożenia. Żaden publiczny punkt końcowy Console nie może wykonywać planów schematu ani lokalnych artefaktów.

## Aktualizacja usługi guardian {#updating-the-guardian}

Polecenie `omnitron backend guardian` zarządza usługą guardian niezależnie od wybranego backendu i właściciela wykonania. W przypadku obsługiwanych usług użytkownika oraz kwalifikujących się usług systemowych Linux należących do użytkownika root polecenie `omnitron backend guardian prepare` zapisuje plan, a `omnitron backend guardian apply` go stosuje lub wznawia:

```sh
omnitron --json backend guardian prepare /absolute/releases/omnitron-next
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json --check
```

Do polecenia `guardian prepare` przekaż katalog główny zapieczętowanego środowiska uruchomieniowego, a nie jego podkatalog `packages/0/dist`. Ten skompilowany katalog służy jako argument wejściowy dla `backend upgrade`; instalator usługi guardian pobiera własne pliki na podstawie manifestu środowiska uruchomieniowego. Jeśli te wydania się różnią, zatwierdzone wycofanie zmian wykorzystuje artefakt zapisany dla każdej z ról.

Użyj środowiska zarządzającego, które udostępnia flagę `--check`. Odczytuje ona przygotowany plan i bez uruchamiania przejścia ponownie sprawdza wybrany backend, właściciela, inwentarz, oczekujące operacje, natywną jednostkę oraz granicę zatrzymania w systemie Linux. Przed zatwierdzeniem zweryfikuj wartości `phase: prepared` i `checked: true`. Ukończony plan zwraca wcześniejsze potwierdzenie z wartością `checked: false`, co nie stanowi świeżej kontroli gotowości. Zastosowanie planu wykonuje te sprawdzenia ponownie w ramach dzierżawy instalacji.

Po przejrzeniu bieżących dowodów zastosuj ten sam plan w osobnym kroku.

```sh
omnitron --json backend guardian apply /absolute/instance/runtime/supervisor-transition-ID.json
```

Jeśli zainstalowany program uruchamiający jest starszy niż te polecenia, wywołaj bezpośrednio plik wykonywalny `node` wersji kandydującej oraz skrypt `packages/0/dist/cli/omnitron.js`. Przygotowanie weryfikuje i instaluje zapieczętowane środowisko nadzorujące, zapisuje załadowany plik jednostki oraz bieżące tożsamości właściciela i aplikacji, a także tworzy prywatny plan. Nie zatrzymuje ono usług. Zapis zawiera oryginalną konfigurację nadzoru i jednostkę na potrzeby odzyskiwania; nie publikuj jego zawartości.

Działający backend udostępnia ścieżkę swojego publicznego gniazda poprzez uwierzytelnioną, prywatną usługę sterowania. Odczyt tej konfiguracji nie wymaga certyfikatu odzyskiwania. Przy `backupHandoffProtocol: 1` plan zapisuje również dokładne próby tworzenia kopii zapasowych o lokalnej własności, które przejście może anulować. Przygotowanie oraz flaga `--check` wyłącznie sprawdzają te operacje. Odtwarzania, operacje o nieznanym wyniku oraz operacje bez potwierdzonej lokalnej własności nadal blokują przejście.

Polecenie zastosowania przekazuje zweryfikowane referencje do standardowego przekazania backendu. Przed przygotowaniem, a następnie ponownie względem zamrożonego punktu kontrolnego przed wycofaniem starej usługi guardian, przejście ponownie weryfikuje wybrany artefakt backendu i kontrakt przejęcia. Próba, która już się zakończyła, jest rejestrowana bez ponownego wykonania; nowa lub zmieniona aktywna próba wymaga utworzenia nowego planu. Po wygaszeniu zatwierdzonych kopii zapasowych backend uzyskuje ścisły punkt kontrolny i zapisuje intencję aktywacji. Dopiero wtedy Omnitron zatrzymuje natywne zadanie usługi guardian w systemie operacyjnym, podmienia jej jednostkę oraz prywatną konfigurację i uruchamia nową usługę guardian. Istniejące wydanie backendu zostaje przywrócone z nową epoką kontrolera. Właściciel oraz procesy aplikacji pozostają w swoim osobnym zadaniu. Żądania z CLI i Console są wstrzymywane na czas przywracania sterowania backendem.

Jeśli odpowiedź z etapu przygotowania zostanie utracona, plan pozostaje w stanie `preparing` z utrwalonym skrótem SHA-256 `prepareBinding` wiążącym identyfikator planu, skrót środowiska uruchomieniowego, PID, rewizję wyboru, uprawnienie kontrolera oraz skróty konfiguracji (czyszczonym przy przerwaniu). Kontynuacja tego samego planu musi zaobserwować jego oryginalny bilet kontrolera i zgodne powiązanie; nigdy nie powtarza niepotwierdzonego przygotowania ani nie wnioskuje o powodzeniu z powodu braku odpowiedzi.

Pula może zastąpić proces roboczy (worker) nowym w czasie, gdy plan oczekuje na weryfikację. Jeśli kontrola tylko do odczytu odrzuci zmieniony inwentarz przed wycofaniem starej usługi, przygotuj nowy plan i zweryfikuj nowe dowody dotyczące PID oraz inwentarza. Zachowaj stare potwierdzenie. Zmiana po rozpoczęciu przejścia wymaga inspekcji jego oryginalnej fazy i punktu kontrolnego.

Plan można wznowić: po przerwaniu pracy koordynatora uruchom ponownie to samo polecenie `apply`. Odrzuca ono zmienione jednostki, innego właściciela, zmieniony inwentarz aplikacji lub kolidującą aktywację. Ukończony plan zwraca oryginalne potwierdzenie bez uruchamiania kolejnego procesu; aby sprawdzić bieżący stan, użyj `omnitron backend status`. Aby wrócić do poprzedniej usługi guardian, przygotuj nowy plan dla jej zachowanego zapieczętowanego środowiska uruchomieniowego. Nie jest wykonywana żadna migracja bazy danych, a kontrole zgodności kandydata backendu pozostają w mocy.

Wymiana usługi guardian obsługuje usługi użytkownika launchd/systemd oraz usługi systemowe Linux należące do użytkownika root z załadowaną jednostką, którą można zatrzymać niezależnie. W zakresie systemowym przygotowanie sprawdza zainstalowaną jednostkę, jej plik wykonywalny, propagację zatrzymania, haki oraz pliki drop-in. Polecenie zastosowania ponownie weryfikuje te właściwości i zachowuje konto jednostki, jej środowisko oraz katalog roboczy. Dla instalacji starszych niż chronione barierą (fenced) przekazanie floty przygotuj i zweryfikuj osobny plan dla usługi guardian. Aktualizacja środowiska uruchomieniowego właściciela wykonania nadal wymaga okna konserwacyjnego aplikacji.

W systemie Linux cała grupa cgroup usługi guardian musi zawierać wyłącznie zapisane procesy guardian i backend, bez zajętych grup potomnych. Odmowa zgłasza względną ścieżkę grupy oraz oczekiwane i zaobserwowane identyfikatory PID oddzielnie od zamrożonego lub niejednoznacznego stanu grupy. Kontrola kondycji może na chwilę uruchomić dodatkowy proces w grupie głównej. Podczas przygotowania Omnitron może odczekać do 1,5 sekundy między pełnymi inspekcjami, gdy oba oryginalne procesy są obecne. Weryfikuje te same czasy życia procesów i akceptuje plan dopiero po zakończeniu dodatkowego procesu. Jeśli odmowa się utrzymuje, sprawdź zgłoszone identyfikatory PID. Brakujący proces, zajęta grupa potomna lub niejednoznaczny stan grupy kończą inspekcję niepowodzeniem. Przegląd i zastosowanie sprawdzają bieżący zakres natychmiast, w tym również przed zatrzymaniem jednostki.

Jądro definiuje plik `cgroup.procs` jako nieuporządkowany zbiór procesów i podczas odczytu może powtórzyć identyfikator PID. Czytnik normalizuje kolejność i powtarzające się wpisy, zachowując przy tym ścisłe odrzucanie dodatkowych lub brakujących procesów. Czasy życia procesów, tożsamości plików wykonywalnych oraz przynależność do cgroup są niezależnie sprawdzane dwukrotnie; normalizacja nie zwalnia z tych sprawdzeń. Zobacz [interfejs Linux cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html#core-interface-files).

Monitor punktu kontrolnego odzyskiwania ponawia próbę odczytu zajętej migawki jeden raz po 250 ms. Zapobiega to wielokrotnemu próbkowaniu krótkiego zrzutu metryk w tej samej fazie wspólnego pięciosekundowego okresu. Zajęty właściciel nigdy nie otrzymuje certyfikacji: generacja kontrolera, operacje w toku i rewizja własności muszą nadal być zgodne. Utrzymujący się stan zajętości pozostaje w stanie `pending`, a zatrzymanie monitora anuluje zaplanowaną ponowną próbę.

## Granice zamykania właściciela {#owner-shutdown-boundaries}

Aktualizacja właściciela jest operacją konserwacyjną odrębną od przekazania backendu. Wygaś aplikacje poprzez prywatną usługę sterowania właściciela, potwierdź zakończenie ich identyfikatorów PID, zażądaj łagodnego zamknięcia właściciela i zaczekaj na jego trwałe potwierdzenie czystego zamknięcia przed wyładowaniem lub podmianą natywnej usługi. Przekroczenie limitu czasu oznacza nieudane przejście; nie uruchamiaj drugiego właściciela ani nie przechodź do kolejnego hosta.

Nowe jednostki właściciela w systemd używają ustawienia `SendSIGKILL=no`, zachowując swoją grupę cgroup oraz `Restart=no`. Przekroczenie czasu zatrzymania pozostawia niezamknięte procesy do jawnego odzyskania; nie upoważnia to do wymuszonego zabicia procesów. Istniejące zainstalowane jednostki zachowują dotychczasowe ustawienia do czasu zweryfikowanej aktualizacji jednostki. System launchd zachowuje swój skończony limit czasu systemu operacyjnego: zakończ prywatne łagodne zamknięcie przed wyładowaniem jego zadania, zamiast ustawiać nieskończony systemowy limit czasu zamykania.

Właściciel loguje etapy zamykania (`watchers`, `applications`, `processes`, `state`, `logs`, `rpc`, `storage`, `complete`). Błędy zatrzymywania aplikacji nie pomijają końcowej próby zakończenia menedżera procesów. Dowolny nieudany krok zatrzymania aplikacji, opróżnienia menedżera, zakończenia lub utrwalenia stanu uniemożliwia wystawienie potwierdzenia czystego zamknięcia; powtórne wywołania zamykania zachowują ten nieudany wynik. Natywne czasy życia PID oraz puste grupy procesów nadal muszą być weryfikowane niezależnie. Publiczna metoda `stopAll` aplikacji pozostawia menedżer w stanie nadającym się do użycia; wyłącznie właściciel/cykl życia wykonuje jego końcowe zamknięcie. Zachowaj potwierdzenie nieczystego zamknięcia oraz natywny dziennik. Odzyskiwanie wymaga dowodów dotyczących zapisanego czasu życia właściciela, zatrzymanego inwentarza aplikacji i pustych grup procesów systemu operacyjnego; sama zmiana potwierdzenia nigdy nie jest dowodem. Zachowaj te dowody oraz oryginalne potwierdzenie podczas rejestrowania jawnego uzgodnienia.

Jawne uzgodnienie po awarii obsługuje usługę launchd w systemie macOS oraz usługi systemowe systemd w systemie Linux. CLI pieczętuje natywną obserwację przed osobno zatwierdzonym opróżnieniem, a następnie weryfikuje ją ponownie przed wydaniem jednorazowego potwierdzenia. Przygotowanie wymaga udowodnienia, że wszystkie zapisane wcześniejsze tożsamości właściciela przestały istnieć oraz że nie ma aktywnego gniazda właściciela. Przetrwałe procesy backend/guardian i ich gniazdo pozostają w zapieczętowanym inwentarzu; nie uniemożliwiają one przygotowania planu do weryfikacji. Muszą zostać zatrzymane — wraz ze wszystkimi zapisanymi procesami aplikacji i gniazdami — przed wydaniem potwierdzenia. Przygotowanie nigdy nie autoryzuje wygaszenia ani nie uruchamia nowego właściciela. Nowy właściciel sprawdza te same dowody pod blokadą jądra na dziedziczonym deskryptorze (`lockf` w macOS, `flock` w systemie Linux). Zakończenie procesu pomocniczego pozostawia blokadę utrzymywaną przez Node; śmierć procesu zwalnia ją bez usuwania nieaktualnego pliku blokady. Oryginalne potwierdzenie nieczystego zamknięcia pozostaje nienaruszone, a trwały rekord zużycia zapobiega ponownemu użyciu w przypadku przerwania publikacji potwierdzenia.

Dowody z systemu macOS wiążą domenę launchd oraz UUID sesji rozruchowej, tożsamości uruchomienia PID, zaobserwowane procesy potomne, zachowane grupy procesów oraz gniazda Unix w katalogu wykonania. Obejmują one także procesy robocze spoza Node. Bariery hosta i czasu życia procesu współdzielą stabilną wartość `kern.bootsessionuuid`; zmiana starszego tekstu `kern.boottime` nigdy nie jest dowodem ponownego uruchomienia systemu. Nieczyste starsze potwierdzenie jest zachowywane i może zostać powiązane z bieżącym UUID wyłącznie poprzez jawne, zapieczętowane uzgodnienie. Starsze potwierdzenia czystego zamknięcia pozostają ważne przy zwykłym uruchamianiu; składanie logów zachowuje nieporównywalne, działające starsze procesy zapisujące. Czasy uruchomienia procesów są zbierane w UTC za pośrednictwem jednego wspólnego kontraktu tożsamości na potrzeby odzyskiwania logów, natywnych dowodów właściciela oraz koordynacji wdrożeń. Starsza tożsamość w czasie lokalnym pozostaje niejednoznaczna, dopóki jej PID żyje; zmiana strefy czasowej obserwatora nie może dowieść śmierci procesu ani zwolnić bariery aktualizacji. Nowe plany odzyskiwania w systemie macOS używają protokołu 2, dzięki czemu starsze narzędzia do odzyskiwania odrzucają je zamiast błędnie interpretować tożsamość UTC. Dla takiego planu użyj aktualnego narzędzia do odzyskiwania i aktualnego właściciela; starszy właściciel wymaga osobno zweryfikowanej, zgodnej procedury odzyskiwania. Dzienniki wdrożeń zachowują puste (null) starsze pole czasu uruchomienia obok kanonicznego czasu życia, dzięki czemu starsze backendy podczas wycofywania zmian zachowawczo utrzymują działający proces zapisujący. W przeciwieństwie do grup cgroup w systemie Linux grupy procesów nie są w stanie ujawnić niezapisanego procesu, który odłączył się i został przepięty do innego procesu nadrzędnego przed obserwacją. Dostarcz kompletną zapisaną kohortę i niezależnie przeprowadź audyt wygaszania; niekompletne natywne obserwacje odrzucają odzyskiwanie. Odzyskiwanie nigdy nie wysyła sygnałów do procesów ani nie przejmuje ich uchwytów. Zobacz [procedurę odzyskiwania w CLI](./cli.md#recover-after-an-execution-owner-crash).

## Zmiana kierowania logów właściciela {#changing-owner-log-routing}

Jednostka launchd wygenerowana przez bieżącą wersję Omnitron zachowuje ustrukturyzowane wyjście stdout wraz z stderr; systemd używa natywnego dziennika. Ścieżki i granice retencji znajdziesz w sekcji [dzienniki właściciela i nadzorcy](./observability.md#owner-and-supervisor-journals). Wcześniej wygenerowane jednostki launchd mogą nadal zawierać `StandardOutPath=/dev/null`.

W przypadku poprawki dotyczącej wyłącznie logowania zachowaj dokładnie to samo środowisko uruchomieniowe właściciela, plik wykonywalny Node, argumenty, środowisko oraz politykę restartu. Wykonaj kopię zapasową zainstalowanej jednostki i zmień wyłącznie miejsce docelowe wyjścia stdout. Przygotuj plan wycofania zmian przed wyładowaniem zadania: sama zmiana pliku plist na dysku nie naprawia stdout działającego właściciela. Zatrzymaj łagodnie backend i właściciela, zweryfikuj potwierdzenie czystego zamknięcia właściciela, przeładuj poprawione zadanie, a następnie przywróć backend i dokładny inwentarz aplikacji. Potwierdź, że nowe rekordy JSON oraz stderr trafiają w miejsce docelowe. Jeśli uruchomienie lub kontrola kondycji aplikacji się nie powiedzie, zatrzymaj łagodnie kandydujące zadania i przeładuj zapisaną jednostkę z tym samym przypiętym środowiskiem uruchomieniowym. Zachowaj bazy danych i dane eksperymentów; nie nadpisuj nowych zapisów nieaktualną migawką bazy danych. Niepewne zamknięcie właściciela wymaga uzgodnienia, a nie automatycznego uruchomienia drugiego właściciela.

## Długotrwałe klienty RPC {#long-lived-rpc-clients}

Backend nawiązuje również ponowne połączenie z rezydentnym właścicielem wykonania po zerwaniu prywatnego gniazda. Każde połączenie ponownie sprawdza własność i uprawnienia gniazda, a następnie weryfikuje tożsamość właściciela przed wysłaniem zachowanych kursorów zdarzeń, potwierdzeń lub mutacji. Inny właściciel nigdy nie jest przejmowany automatycznie. Odpytywanie o obserwacje wykorzystuje własny transport z czterosekundowym limitem czasu żądania; powolne żądanie monitorujące nie może kumulować porzuconych zapytań ani przerywać długotrwałej operacji aplikacji. Błąd potwierdzenia zgłasza odrębną diagnostykę niż błąd obserwacji. Obie zostają rozwiązane po pomyślnym zakończeniu odpowiadającej im operacji.

Równoległe żądania obserwacji współdzielą tę samą oczekującą operację. Aktywacja ponownego odtwarzania czeka na zakończenie tej operacji — w tym na utrwalenie i potwierdzenie — zamiast zwracać wynik przedwcześnie dlatego, że cykliczne odpytywanie jest już w toku. Nieudany zapis lub nieudane potwierdzenie nadal pozostawiają rekordy w dzienniku właściciela i uruchamiają diagnostykę dostarczania; samo zakończenie obserwacji nie stanowi dowodu trwałego dostarczenia.

Klienty zwracane przez `createDaemonClient()` oraz klient TCP floty nawiązują ponowne połączenie przy kolejnym wywołaniu po rozłączeniu backendu. Uchwyty usług uzyskane za pomocą `client.service(name)` pozostają użyteczne: każde wywołanie rozwiązuje usługę względem bieżącego połączenia. Netron nadal odpowiada za wykrywanie usług, serializację, zdalne właściwości i transport strumieni.

Powtarzane lub równoległe wywołania `Netron.connect(address)` współdzielą jeden trwały węzeł równorzędny w ramach tej instancji. Jawne zastąpienie anuluje nieaktualne zaplanowane ponowne połączenie. Osobne podmioty lub połączenia należące do niezależnych właścicieli wymagają osobnych instancji Netron o unikalnych identyfikatorach.

Uzgadnianie połączenia (handshake) w transporcie binarnym ma ograniczony czas życia. Rozłączenie natychmiast odrzuca nieukończone połączenie; zatrzymanie instancji Netron anuluje oczekujące uzgadniania połączeń oraz timery ponownego łączenia. Spóźnione rozłączenie pochodzące z poprzedniego połączenia nie może usunąć zastępczego węzła równorzędnego o tej samej tożsamości.

Wywołanie, które zostało już wysłane w chwili awarii połączenia, jest natychmiast odrzucane z błędem `TransportLostError`, zawierającym jego `pendingPacketId`. Oznacza to nieznany wynik operacji, a nie przekroczenie limitu czasu żądania. **Nigdy nie jest ono odtwarzane automatycznie:** brak odpowiedzi nie dowodzi, że mutacja nie została zatwierdzona. Przed podjęciem decyzji o ponownym wysłaniu sprawdź identyfikator operacji lub bieżący stan. Strumienie na żywo oraz referencje należące do starego połączenia muszą zostać ponownie otwarte przez ich konsumenta.

Podczas uporządkowanego przekazania nowe żądania i zadania otrzymują jawną odmowę `SHUTTING_DOWN`, podczas gdy przyjęta praca jest kończona. Wymuszone rozłączenie nadal może spowodować, że odpowiedź będzie niedostępna. Dostarczanie utrwalonych logów i metryk odbywa się według odrębnego protokołu: dzienniki/bufory wychodzące zachowują oryginalne identyfikatory do momentu potwierdzenia zatwierdzenia transakcji w bazie danych, dzięki czemu utracone potwierdzenia można bezpiecznie odtworzyć ponownie. Zobacz [przechwytywanie, utrwalanie i ponowne odtwarzanie](./observability.md#capture-persistence-and-replay). Ogólne wywołania RPC, strumienie na żywo oraz dowolne procedury obsługi zdarzeń nie zyskują gwarancji trwałego dostarczania dzięki ponownemu połączeniu transportu.

Zaktualizuj długotrwałych konsumentów do tego klienta, zanim zaczniesz polegać na wymianie backendu. Aktualizacja backendu nie może zastąpić kodu klienta załadowanego już w innym procesie; starsi konsumenci utrzymujący surowe proxy usługi wymagają oddzielnego, kontrolowanego restartu ze zaktualizowaną zależnością. Przypnij wersję tej zależności niezależnie od backendu, zwłaszcza w przypadku aplikacji z zarejestrowanymi kontrolami integralności w czasie działania.

## Krótkotrwałe sondy gniazd {#short-lived-socket-probes}

Titan PM sprawdza stare pliki gniazd Unix przed rozważeniem ich usunięcia. Aktywne połączenie pozostaje otwarte do pierwszego powitania serwera, osiągnięcia końca strumienia (EOF) lub upłynięcia ograniczonego limitu czasu 250 ms; na usunięcie pozwala wyłącznie jawny błąd `ECONNREFUSED` dla starej ścieżki bez właściciela. Zapobiega to natychmiastowemu zamknięciu tuż przed tym, jak zachowana aplikacja wyśle swoje powitanie podczas uruchamiania backendu.

Netron anuluje również niewysłane powitanie przy zamknięciu połączenia i obserwuje wynik zapisu. Oczekiwane zamknięcie przed uzgodnieniem połączenia jest zdarzeniem diagnostycznym (debug); błąd zapisu na otwartym połączeniu jest błędem zawierającym `connectionId`, transport oraz `phase: handshake`. Nie tłum wszystkich błędów zapisu transportu: nieudane wywołanie RPC aplikacji wymaga własnej oceny dostarczenia.

## Przerwana operacja {#interrupted-operation}

Przed podjęciem działań sprawdź błąd pierwotnego polecenia oraz prywatny katalog wykonania. Nigdy nie wypisuj ani nie publikuj zawartości punktów kontrolnych: zawierają one rozwiązaną konfigurację i zmienne środowiskowe.

| Stan | Działanie |
| --- | --- |
| Wymagany jest status tylko do odczytu, gdy publiczne RPC nie działa | `omnitron --json backend recover /absolute/private/handoff-ID.json --check` zgłasza fazę, `previousAdoptionChecked` oraz `preparationOutcome` (`original-prepared`, `source-active`, `replacement-prepared` lub `unconfirmed`) bez modyfikowania stanu |
| Przygotowano, pierwotny backend się nie wycofał | `omnitron backend abort /absolute/private/handoff-ID.json` wznawia jego działanie |
| Backend się wycofał lub kandydat uległ awarii; żaden backend nie działa | `omnitron backend recover /absolute/private/handoff-ID.json` przywraca poprzedni artefakt z nową epoką |
| Następca jest gotowy, ale publikacja wyboru została przerwana | `backend recover` waliduje jego artefakt, właściciela, epokę i inwentarz, a następnie potwierdza ten istniejący proces |
| Wstrzymanie w stanie `prepared` w zarządzanej instalacji użytkownika macOS po tym, jak przywrócone źródło opublikowało `ready` i się zakończyło | `omnitron --json backend recover --certified-source --check`, a następnie `--review <sha256>`, aby zarchiwizować niepotwierdzone wstrzymanie i autoryzować kontynuację tego samego wydania |
| Znacznik backendu należy do niepowiązanego działającego procesu lub pierwotnego aktywnego backendu | Odzyskiwanie odmawia przejęcia; sprawdź ten proces lub przerwij przygotowanie, które się jeszcze nie wycofało |
| Właściciel przestał działać, inwentarz się zmienił lub punkt kontrolny jest nieaktualny | Automatyczne odzyskiwanie zostaje odrzucone; przed zaplanowaniem prac konserwacyjnych uzgodnij rzeczywisty stan aplikacji |
| Zatwierdzenie w dzienniku jest niepewne | Odzyskiwanie odczytuje trwałe przyznanie przed przygotowaniem kolejnej epoki |

Punkty kontrolne odzyskiwania opisują konkretną wymianę, a nie stale aktualizowaną kopię zapasową stanu projektu. Nie wolno ich odtwarzać ponownie po niepowiązanych zmianach konfiguracji lub aplikacji.

W zarządzanych instalacjach użytkownika macOS, w których poprzedni backend zakończył działanie, podczas gdy właściciel pozostał w stanie `prepared`, odzyskiwanie przygotowanego źródła wymaga zastępczego guardiana ogłaszającego `preparedSourceRecoveryProtocol: 1`. Wymiana guardiana weryfikuje zarówno zakończony PID, jak i wyładowany nadzór launchd między `bootout` a `bootstrap`, oraz zapisuje `started` przed `bootstrap`, dzięki czemu wznowienie przerwanego kroku nigdy nie wykonuje zduplikowanych wywołań `bootout` ani `bootstrap`. W przypadku trwałego wstrzymania guardian anuluje wyłącznie dokładny pierwotny niezatwierdzony bilet i żąda jednego biletu zastępczego ze swoim utrwalonym `controllerId`, zamiast ponawiać utracone potwierdzenie.

Podczas weryfikacji odzyskanej infrastruktury przy przekazaniu `preparedSource` zamrożona sonda kondycji Dockera, która przekroczyła limit czasu (`exitCode: -1`), może zostać zastąpiona późniejszą pozytywną sondą (`exitCode: 0`) wyłącznie przy identycznym identyfikatorze kontenera, tej samej wartości `startedAt`, stanie działania/zdrowia (running/healthy) oraz ściśle rosnących znacznikach czasu. Polecenie `omnitron backend installation --recovery` oddziela kontrole środowiska od kontroli procesu zapisującego i zgłasza dokładne kategorie `stateMismatch` (`readiness`, `probe-identity`, `probe-time`, `state` lub `missing`). Podczas kontynuacji `--certified-source` rotacja puli workerów jest dozwolona wyłącznie wtedy, gdy skład aplikacji, generacje, obserwatory i liczba workerów są zgodne, a przejęcie natywnej infrastruktury przejdzie ponowną weryfikację.

## Diagnostyka i dostęp {#diagnostics-and-access}

Polecenie `omnitron status --json` zawiera pole `execution`; `omnitron backend status --json` zgłasza PID i tożsamość właściciela, epokę kontrolera, fazę, wiek obserwacji oraz blokady. Brak połączenia z właścicielem oznacza, że stan aplikacji jest nieznany. Backend nie wnioskuje o zatrzymaniu aplikacji na podstawie awarii kanału sterującego. Pole `execution.connection` zgłasza `connected`, `unavailable` lub `owner-changed`, znacznik czasu ostatniej pomyślnej obserwacji oraz konkretny błąd. Obserwacja starsza niż pięć sekund jest traktowana jako niedostępna jeszcze przed zwrotem błędu z nieudanego żądania. Polecenie `omnitron backend status` korzysta z niezależnego punktu końcowego statusu sterowania, jeśli nie można odczytać inwentarza aplikacji. Sekcja Ustawienia → Ogólne w Console pokazuje te same informacje o połączeniu oraz PID guardiana niezależnego nadzoru; pasek stanu Console oznacza zachowane liczby aplikacji jako nieaktualne i niezależnie sprawdza osiągalność backendu.

Gdy zarówno właściciel, jak i backend zawierają `df0cf685`, rutynowe odpytywanie o status oraz sprawdzenia podczas przekazania wymieniają tożsamości procesów, stan kondycji i kursory zdarzeń. Żądanie ostatnich danych wyjściowych aplikacji odczytuje końcówkę jej logów na żądanie. Podczas aktualizacji stopniowej (rolling upgrade) starszy węzeł nadal korzysta z pełnego inwentarza. Standardowe polecenie `omnitron logs` wciąż odczytuje przechwycone rekordy, łącznie z zachowaną historią.

Ograniczony bufor obserwacji na żywo po stronie właściciela przechowuje 10 000 zdarzeń. Nie jest to trwałe archiwum logów. Zaktualizowane pary właściciel/backend przechwytują pełne rekordy aplikacji w prywatnym dzienniku SQLite, a następnie potwierdzają dokładne identyfikatory i treść dopiero po zatwierdzeniu w bazie danych oraz projekcji do pliku. Wartość `capture: legacy-owner` identyfikuje starszą, ulotną ścieżkę, w której komunikaty logów na żywo mogą być obcinane do 4096 znaków; aktualizacja samego backendu nie jest w stanie tego naprawić. Niepotwierdzone obserwacje na żywo mogą zostać odtworzone ponownie po wymianie, a przepełnienie bufora pozostaje widoczną diagnostyką. Aby ocenić trwałe dostarczanie niezależnie od bufora na żywo, skorzystaj ze [statusu przyjmowania danych](./observability.md#interpreting-diagnostics) oraz potwierdzeń replikacji.

Role użytkownika (przeglądający, operator i administrator) oraz jawna tożsamość obserwatora siatki mesh mogą odczytywać status backendu. Aktywacja artefaktu wymaga lokalnego gniazda Unix administratora. Administratorzy HTTP nie mogą uzyskać tego prywatnego adresu sterującego. Netron egzekwuje politykę metod dla tożsamości wywołującego. Lokalne CLI używa tożsamości administratora autoryzowanej przez system operacyjny na gnieździe Unix. Console korzysta z zalogowanego konta przez HTTP i WebSocket. Ścieżki do wykonywalnych artefaktów są akceptowane wyłącznie za pośrednictwem lokalnego interfejsu administracyjnego.

Lokalna topologia aplikacji pozostaje po stronie właściciela. Publiczne transporty backendu ponownie nawiązują połączenie po aktualizacji. Bezpośredni zewnętrzni konsumenci usług aplikacji udostępnianych w dawnym transporcie Netron demona nie są automatycznie przekierowywani do właściciela; zweryfikuj te integracje przed włączeniem rezydentnego wykonania.

Zmienna `OMNITRON_HOME=/absolute/instance` wybiera odizolowany katalog stanu demona na potrzeby testów lub oddzielnie skonfigurowanej instancji. Kontenery Console mają nazwę oraz etykietę własności specyficzną dla instancji; domyślna instancja zachowuje nazwę `omnitron-nginx`. Starszy kontener musi potwierdzić własność poprzez punkt montowania swojej konfiguracji, zanim będzie można go zastąpić lub zatrzymać. Zatrzymanie instancji bez włączonego Console nigdy nie usuwa kontenera Console. Ścieżki aplikacji oraz infrastruktura stosu nie są przemapowywane; nadal wymagane są odrębne punkty nasłuchu oraz oddzielna konfiguracja infrastruktury. Nie zmieniaj zmiennej `HOME` powłoki w celu odizolowania demona.

## Aktualizacja floty zarządzanych backendów {#upgrade-a-fleet-of-managed-backends}

Samodzielny kontroler może dystrybuować i aktywować backend Omnitron na
maksymalnie 128 zarejestrowanych zdalnych serwerach Linux z niezależnym nadzorem
systemd. Wszystkie maszyny docelowe muszą mieć przypięty klucz hosta SSH,
sprawnego właściciela wykonania oraz strażnika ogłaszającego obsługę
`kernelHandoff@1`. Kontroler aktualizuje serwery w żądanej kolejności i
weryfikuje każde przekazanie, zanim skontaktuje się z kolejnym serwerem w celu
aktywacji. Procesy aplikacji pozostają przy dotychczasowym właścicielu.

Planowanie aktualizacji floty uruchamia na każdym węźle standardowe polecenie
`backend upgrade --check` z wersji kandydującej. CLI, Console oraz aktualizacja
lokalna korzystają zatem z tych samych kontraktów właściciela, poświadczonego
zakresu bazy danych i reguł zgodności migracji. Samodzielny węzeł roboczy
sprawdza swój rejestr SQLite; kontroler lub przyłączony węzeł roboczy sprawdza
również rejestr PostgreSQL. Zgodne metadane sum kontrolnych wymagają strażnika,
który potrafi je zweryfikować. Rzeczywiste zmiany schematu nadal wymagają
odrębnego przejścia bazy danych; flota nie stosuje migracji ani nie omija
odmowy strażnika. Podczas stosowania przejrzanego planu nadzorca ponownie
weryfikuje tożsamość kandydata oraz działających komponentów.

W przypadku starszego strażnika przeprowadź kwalifikację jego przejścia na
natywnym systemie Linux przed oknem serwisowym. Uruchom środowisko testowe
repozytorium na odizolowanym natywnym hoście albo użyj przepływu pracy
**Kwalifikacja przekazania zarządzanego backendu**, podając pełne identyfikatory
commitów wersji obsługującej i kandydującej oraz dokładną docelową wersję Node.
Publikacja w serwisie GitHub i w npm nie jest wymagana do kwalifikacji ze
zweryfikowanych źródeł lokalnych. Wynik musi identyfikować dokładne testowane
artefakty i role uruchomieniowe; test wykonany wyłącznie w kontenerze nie
kwalifikuje natywnego nadzoru nad usługami. Test uruchamia aplikację, zastępuje
strażnika, weryfikuje tożsamość właściciela oraz sprawdza aktualizację i
wycofanie backendu, kontrolując żądania i logi aplikacji.
Pełny scenariusz natywny najpierw aktualizuje strażnika, a następnie weryfikuje
pod nim wymianę i wycofanie backendu, odzyskiwanie po awarii oraz wycofanie
strażnika w przypadku przerwania pracy koordynatora. Odrębny scenariusz
`--backend-only` celowo zachowuje pierwotnego strażnika i kwalifikuje wyłącznie
tę węższą operację.

To samo natywne środowisko testowe kwalifikuje również wymianę właściciela
wykonania za pomocą flagi `--owner-roundtrip`. Weryfikuje ono, że sprawdzony
zakres zasobów zawiera wyłącznie prywatną aplikację licznikową i żadnych
należących do niego kontenerów, a następnie wykonuje zwykłe zatrzymanie stosu
powiązane ze skrótem (digest). Ta sama operacja działa z zachowanym starym
backendem oraz z wersją kandydującą; środowisko to nie kwalifikuje odrębnego
rozszerzenia zachowywania infrastruktury. Potwierdza czyste zakończenie pracy
starego właściciela, wybiera kandydata za pomocą publicznego CLI i ponownie
uruchamia unikalne testowe usługi systemu operacyjnego. Stos musi pozostać
zatrzymany aż do jawnego uruchomienia. Środowisko powtarza tę sekwencję przy
wycofaniu, dokładnie porównuje istniejący dziennik migracji i sprawdza, czy
każdy zarejestrowany proces testowy zakończył działanie. Dziennik producenta
jest porównywany z trwałymi wierszami logów SQLite dla obu zmian właściciela:
znaczniki czasu oraz tekst wielowierszowy muszą być zgodne, bez utraty danych
ani duplikatów. Każda prywatna usługa właściciela/strażnika w systemie Linux
ma limity wynoszące 2 GiB pamięci, jeden rdzeń CPU oraz 128 zadań, łącznie z
procesami potomnymi.
W rzeczywistej instalacji ten scenariusz wymaga przerwy w działaniu aplikacji;
udane przekazanie backendu nie kwalifikuje wymiany właściciela.

Właściciel wykonania, strażnik i obsługujący backend mogą korzystać z trzech
różnych środowisk uruchomieniowych. Obserwuj każdą rolę niezależnie i
przeprowadź kwalifikację dokładnie tej kombinacji za pomocą flag
`--initial-guardian` i `--initial-backend`; w razie ich pominięcia obie
domyślnie przyjmują artefakt właściciela. Wycofanie przywraca każdą pierwotną
rolę. Na przykład z katalogu głównego repozytorium:

```sh
node apps/omnitron/test/runtime/managed-backend.mjs \
  /builds/omnitron-handoff-old-owner/packages/0/dist \
  /builds/omnitron-handoff-candidate/packages/0/dist \
  --owner-roundtrip \
  --initial-guardian /builds/omnitron-handoff-serving-guardian/packages/0/dist \
  --initial-backend /builds/omnitron-handoff-serving-backend/packages/0/dist
```

Aby przetestować stos deweloperski oraz przypięte wydanie aplikacji podczas tej
samej wymiany właściciela, dodaj do polecenia flagi
`--application-sdk <installed-package>` oraz
`--application-sdk-commit <full-sha>`. Pobierz wartość SHA z przejrzanego
wydania aplikacji. Przed utworzeniem usług środowisko testowe weryfikuje nazwę
zainstalowanego pakietu, czysty znacznik kompilacji oraz commit. Wynik zapisuje
commit frameworka aplikacji obok commita i skrótu artefaktu właściciela
wykonania. Umożliwia to obsługę SDK aplikacji wydawanego niezależnie od
kontrolera.

Używaj zapieczętowanych, jednorazowych artefaktów zbudowanych dla tego hosta i
jego dokładnej wersji Node. Środowisko testowe korzysta z prywatnych danych
aplikacji i unikalnych zadań launchd/systemd. System Linux wymaga uprawnień do
tworzenia odizolowanych usług systemowych. Natywna kwalifikacja w serwisie
GitHub obejmuje wymianę i wycofanie właściciela z użyciem wybranych wersji
poprzedniej i kandydującej; obsługujący właściciel o odrębnej wersji nadal
wymaga sprawdzenia dokładnie swojej kombinacji ról przed aktywacją.

W przypadku projektu wymagającego kontrolera MASTER użyj tego samego środowiska
testowego z flagami
`--master-scenario /absolute/scenario.mjs --fixture-root /absolute/new/root
--master-config /absolute/private-config.json`. Jest to tryb odrębny od
`--owner-roundtrip` i `--backend-only`. Plik JSON musi należeć do użytkownika
uruchamiającego proces, być zwykłym plikiem z uprawnieniami 0600 oraz zawierać
jawne wartości `port` i `httpPort`. Przygotuj osobną bazę danych PostgreSQL na
interfejsie pętli zwrotnej (loopback) i przekaż jej adres URL jako
`OMNITRON_DATABASE_URL`. Scenariusz eksportuje funkcję
`managedMasterScenario(context)`, używa `context.createClient()` do komunikacji
z usługami publicznymi, rejestruje identyfikatory PID swoich procesów potomnych
za pomocą `context.track(...)` i zwraca `{ success: true }` dopiero po
pomyślnym przejściu asercji. Wspólne środowisko testowe odpowiada za cykl życia
i sprzątanie natywnego właściciela oraz strażnika; scenariusz nie może uruchamiać
kolejnego anonimowego demona ani powielać migracji. Zewnętrzne zasoby testowe
bazy danych lub magazynu pozostają w gestii wywołującego. Jawnie ustawiony
uniksowy `DOCKER_HOST` jest przekazywany do natywnego środowiska
uruchomieniowego po wyczyszczeniu konkurencyjnych selektorów kontekstu i TLS
Dockera.

Pliki jednostek systemu operacyjnego środowiska testowego są tworzone na
wyłączność i śledzone według tożsamości, zawartości oraz uprawnień. Sprawdzony
plan strażnika autoryzuje wyłącznie jego dokładną wymianę; procedura sprzątania
odrzuca podmieniony plik. Chroni to niepowiązane usługi nawet w razie
przerwania konfiguracji lub przejścia. Są to odizolowane narzędzia
kwalifikacyjne, a nie alternatywna produkcyjna ścieżka aktywacji.

Nieudana sonda dostępności zapisuje fazę przejścia, osobne wyniki i czasy
trwania dla HTTP oraz RPC właściciela, zwrócone tożsamości procesów, a także
opóźnienie pętli zdarzeń obserwatora. Sprawdź wpis `availability-probe-failed`
w wyjściu uruchomienia oraz plik `probe-failures.jsonl` w zachowanym katalogu
środowiska testowego. Aplikacja zgłasza również powolne zapisy dowodów
oczekiwanych logów środowiska testowego. Wpis `availability-final` oraz
zachowany plik `availability-summary.json` przechowują liczniki sond nawet
wtedy, gdy późniejsza faza zakończy się błędem. Przerwany koordynator zapisuje
swoje strumienie stdout i stderr oraz błąd końcowy w pliku
`coordinator-result.json`; jego 180-sekundowy budżet punktu kontrolnego
obejmuje pełną weryfikację artefaktów. Awaria procesu potomnego jest zgłaszana
natychmiast zamiast ponawiania prób sprawdzania gotowości. Limity czasu sond
HTTP i RPC pozostają bez zmian. Błąd dostępności nadal odrzuca kwalifikację,
nawet jeśli przejścia cyklu życia zakończą się powodzeniem; pełne zachowanie
logów stanowi odrębną kontrolę.
Do jednorazowej instalacji użyj
[procedury przejścia strażnika](#updating-the-guardian). Przekazanie we flocie
rozpoczyna się dopiero wtedy, gdy strażnik obsługuje ten protokół. Pierwsze
środowisko uruchomieniowe administracji musi zostać zainstalowane za pomocą
odrębnie kwalifikowanej ścieżki natywnej, zamiast zlecać starszemu strażnikowi
nieobsługiwane przekazanie we flocie.

### Publikacja partii w kontrolerze {#publish-the-batch-to-the-controller}

Zbuduj i zakwalifikuj ten sam czysty commit Gita dla każdej odrębnej architektury Linux
oraz dokładnej wersji Node występującej we flocie. Zaimportuj zapieczętowane katalogi na koncie
demona kontrolera. Potok wydawniczy może wykonać ten krok raz dla każdego
wariantu. Kilka serwerów może współdzielić jedną kompilację.

```sh
omnitron fleet rollout import /builds/linux-x64-node22/runtime /builds/linux-x64-node24/runtime
omnitron --json fleet rollout builds
```

Prywatny katalog zapisuje commit źródłowy, platformę docelową i wersję Node,
skrót SHA-256 środowiska uruchomieniowego, skrót SHA-256 skompresowanego archiwum oraz liczbę bajtów. Ponowny import
tej samej kompilacji jest bezpieczny. Inne środowisko uruchomieniowe dla tego samego commita i konfiguracji docelowej
wymaga wyjaśnienia rozbieżności kompilacji. Publikator może przyjmować obce
architektury bez uruchamiania zawartego w nich pliku binarnego Node. Tylko lokalny
publikator może podawać ścieżki w systemie plików.

Węzeł odbierający weryfikuje wpisy archiwum przed rozpakowaniem i przywraca uprawnienia każdego zweryfikowanego zwykłego pliku przed sprawdzeniem skrótu zapieczętowanego środowiska uruchomieniowego. Bity wykonywalności pozostają identyczne nawet wtedy, gdy usługa używa `umask 077`; odbiorca nie zmienia maski dla całego procesu. Specjalne bity uprawnień, wpisy z prawem zapisu dla grupy lub pozostałych użytkowników, dowiązania wykraczające poza zweryfikowaną strukturę archiwum oraz zmiany właściciela są odrzucane. Dystrybucja nie zmienia wybranego środowiska uruchomieniowego ani nie uruchamia backendu.

### Dystrybucja, przegląd i aktywacja {#distribute-review-and-activate}

W przypadku wdrożenia kanarkowego (canary), po którym następuje produkcja, podstaw rzeczywisty 40-znakowy commit
oraz nazwy zarejestrowanych węzłów. Bez podania argumentów węzłów kontroler wybiera wszystkie
zarejestrowane zdalne węzły w kolejności alfabetycznej według nazwy. Lokalny kontroler ma własną procedurę
przekazania.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --wait
omnitron --json fleet rollout apply <plan-id> --wait
```

Dla zakwalifikowanej partii w zaplanowanym oknie serwisowym dystrybucję, kwalifikację oraz
aktywację można zlecić jednym poleceniem.

```sh
omnitron --json fleet rollout plan <commit> test-node production-node --stage --apply --wait
```

Z flagą `--stage` kontroler dopasowuje każde aktywnie działające środowisko uruchomieniowe do dokładnego wariantu
z katalogu, przesyła go przez zarejestrowane połączenie SSH i zleca instalacji odbierającej
jego weryfikację i zapisanie. Przygotowanie (staging) zachowuje aktywny wybór.
Pomiń `--stage`, aby sprawdzić kompilacje zainstalowane już za pomocą
`omnitron backend install <runtime>`. Pojedynczy zablokowany cel uniemożliwia aktywację
całego planu. Pomyślnie przygotowany plan zapisuje dokładny artefakt wycofania,
kandydata, bieżącą rewizję wyboru (`preflightSelectionRevision`, wypisywaną przez
`fleet rollout status` i pokazywaną w Console w sekcji **Szczegóły właściciela i wycofania**),
PID backendu, właściciela oraz inwentarz aplikacji.
Wiąże także skrót efektywnej konfiguracji oraz dokładne identyfikatory i rewizje
operacji kopii zapasowych. CLI i Console wyświetlają te uprawnienia do anulowania przed zastosowaniem;
ukończone archiwa kopii zapasowych zostają zachowane. Jeśli niepodjęte przejście systemowe Linux w schemacie 5
zostało ukończone niezależnie przez bezpośrednią instalację, uzgodnij je poleceniem
`fleet rollout system-transition observe-external <inboxId> --review <sha256>`
i wycofaj nieaktualny wpis dziennika `pending: 'prepare'` za pomocą
`pnpm exec xec update supersede-deploy <node-id> <request-id> --accepted <file>`.

W Console otwórz **Węzły → Zarządzane aktualizacje backendu → Zaplanuj aktualizację**. Wybierz commit
z katalogu i zaznacz serwery w kolejności kanarkowej albo jawnie wybierz **Wszystkie
zarejestrowane zdalne węzły**. Puste zaznaczenie nie autoryzuje całej floty.
Włącz **Przygotuj z katalogu kontrolera**, jeśli wymagana jest dystrybucja. Przejrzyj
wyniki dla poszczególnych serwerów i wybierz **Zastosuj zweryfikowany plan**. Parametr `?rollout=<plan-id>` w adresie URL widoku Węzły oraz `fleet rollout status <plan-id>`
odnoszą się do tej samej utrwalonej operacji. CLI i Console pokazują ogólny
stan partii oraz wynik każdego celu. Jeśli przygotowanie jest zablokowane, sprawdź odpowiedni cel w Console lub jego pole `data.targets[].reason` w wyniku `omnitron --json fleet rollout status <plan-id>`. Przyczyna opisuje nieudane sprawdzenie. Na przykład jeśli guardian zgłasza operację w toku, sprawdź tę operację przed przygotowaniem nowego planu. Oryginalne potwierdzenie pozostaje dostępne pod swoim identyfikatorem.

Zaawansowany panel pakietu źródłowego obszaru roboczego
raportuje osobną, starszą operację.
Po każdym udanym przekazaniu kontroler sprawdza gotowość aplikacji oraz
tożsamość właściciela i przechodzi do kolejnego serwera. Jeśli Twoja procedura akceptacyjna
wymaga również przesunięcia znacznika postępu replikacji, pomyślnego wykonania publicznej transakcji
lub sprawdzenia wyniku przez operatora, użyj jednego planu dla wdrożenia kanarkowego.
Zakończ tę weryfikację przed wysłaniem drugiego planu dla pozostałych serwerów.
Sesje administracyjne mogą przygotowywać, uruchamiać i uzgadniać wdrożenie. Dostęp do odczytu
pozwala operatorom i obserwatorom śledzić postęp. Każda operacja serwerowa ponownie sprawdza
uprawnienia administratora inicjującego operację.

Prawidłowa rotacja puli może zmienić PID lub skrót inwentarza po kwalifikacji.
Jeśli wysyłka jeszcze się nie rozpoczęła, utwórz nowy plan i zweryfikuj jego aktualne tożsamości.
Zachowaj oryginalne potwierdzenie do celów audytu. Odrzucenie z powodu nieaktualnego stanu nie jest dowodem na to, że
doszło do aktywacji ani że wykonano wycofanie. Po wysyłce sprawdź oryginalny
identyfikator. Śledź operację, która nadal trwa, i uzgodnij niepewny wynik
przed utworzeniem kolejnego planu.

Automatyczne odzyskiwanie podąża za potwierdzonym uprawnieniem kontrolera następcy i zachowuje
zweryfikowaną konfigurację. Jego lista anulowań jest pusta: wycofanie nie może anulować
kopii zapasowych rozpoczętych po pierwotnym przeglądzie. Nowa aktywna próba musi się zakończyć, zanim
wycofanie będzie mogło bezpiecznie wygasić bieżące operacje (drain). Historyczne plany bez zweryfikowanego dopuszczenia kopii zapasowych pozostają
czytelne, ale nie można ich aktywować; przygotuj nowy plan zgodny z bieżącym protokołem.

### Wycofanie zaakceptowanego węzła {#reverse-an-accepted-node}

Wycofaj pomyślnie zaakceptowany, zdrowy cel przy użyciu nowego identyfikatora planu. Wskaż dokładnie
jeden węzeł i użyj jego poprzedniego pełnego commita źródłowego. Jego zachowane środowisko uruchomieniowe jest już
zainstalowane, więc pomiń `--stage`.

```sh
omnitron --json fleet rollout plan <previous-full-commit> production-node --wait
```

Przed zastosowaniem sprawdź wynik JSON. Potwierdź obecność dokładnie jednego gotowego celu oraz niezmienioną
tożsamość właściciela i PID. Pole `previous` musi odpowiadać zaakceptowanemu środowisku uruchomieniowemu. Pole
`candidate` musi odpowiadać pełnemu skrótowi SHA-256 zapisanemu dla tego węzła w potwierdzeniu pierwotnego wdrożenia.
JSON udostępnia pełne skróty.

```sh
omnitron --json fleet rollout apply <new-plan-id> --wait
```

Jeśli gotowość uległa pogorszeniu, wstrzymaj dalsze aktualizacje oraz sprawdź wybór, właściciela i
inwentarz. Najpierw uzgodnij niepewne potwierdzenie. Uzgadnianie obserwuje
wynik bez jego cofania. Odrzucony plan wycofania wymaga osobno
zweryfikowanej procedury odzyskiwania z izolacją (fencing).

### Śledzenie partii lub odzyskiwanie przerwanego przekazania {#follow-a-batch-or-recover-an-interrupted-handoff}

```sh
omnitron --json fleet rollout status <plan-id> --wait
omnitron --json fleet rollout reconcile <plan-id>
```

Planowanie zwraca identyfikator, podczas gdy kwalifikacja trwa dalej. Z flagą `--apply` CLI
czeka na zakończenie kwalifikacji przed wysłaniem zweryfikowanej tożsamości. Użyj `--json`
w automatyzacji oraz `--request-id <uuid>`, gdy wywołujący potrzebuje idempotentnego planowania.
Ten sam identyfikator wiąże żądany commit, wybór węzłów i opcję przygotowania (staging).
Zamknięcie klienta po wysłaniu pozostawia zaakceptowaną pracę na kontrolerze.

W przypadku niepowodzenia aktywacji kontroler zatrzymuje wysyłkę do kolejnych węzłów i zapisuje
zaobserwowany wynik. Przed wysyłką odrzucenie pozostawia dotychczasowe środowisko bez zmian.
Cel w stanie `failed` może opisywać niezmienione oryginalne środowisko uruchomieniowe, PID oraz rewizję
wyboru. Cel w stanie `rolled-back` wymaga dowodu aktywacji, po której nastąpił powrót
do przypiętego poprzedniego środowiska uruchomieniowego. Sama obecność poprzedniego artefaktu nie
dowodzi wycofania.

Potwierdzony kandydat z nieudaną gotowością może zostać przekazany z powrotem, jeśli guardian
nadal weryfikuje własność. Wcześniej zaktualizowane węzły zachowują swoje zaakceptowane
wersje. Partia może więc mieć stan `failed`, podczas gdy wcześniejszy cel ma stan
`succeeded`, a późniejsze cele nigdy nie zostały wysłane. CLI i Console zachowują te
wyniki dla poszczególnych celów, w tym autorytatywny wynik uzgadniania, gdy
kolejny odczyt jest niedostępny.

Potwierdzenie o stanie `uncertain` po wysyłce blokuje nowe wdrożenie do czasu, aż uzgadnianie
sprawdzi bieżące dowody na żywo. Uzgadnianie obserwuje węzeł bez ponownego odtwarzania
przekazania ani naprawiania niesprawnej aplikacji. Jeśli nie można udowodnić tożsamości,
operacja pozostaje w stanie niepewnym. Po przejrzeniu wyniku końcowego utwórz nowy plan
dla wszystkich pozostałych węzłów.

Klastry wielokontrolerowe z elekcją wymagają izolacji (fencing) po stronie odbiorcy między liderami;
ten przepływ pracy odmawia wysyłki w takiej konfiguracji. Aktualizacja właściciela
wykonania, zmiana wersji Node lub wprowadzanie zmian schematu wymagają
osobno zakwalifikowanego przejścia. Lokalny kontener Console podlega
procedurze publikacji swojego kontrolera.

### Zachowywanie pliku jednostki usługi {#service-unit-file-preservation}

Odzyskiwanie systemd zachowuje właściciela i bity uprawnień zweryfikowanego pliku usługi,
także przy restrykcyjnej masce umask procesu. Zapisuje tymczasowy zwykły plik z wyłącznym dostępem,
wymusza zapis jego buforów, ponownie sprawdza oryginalną tożsamość i zawartość, a następnie
atomowo zastępuje plik i wymusza zapis buforów jego katalogu. Dowiązanie symboliczne pod którąkolwiek ze ścieżek
albo równoległa zmiana powoduje odrzucenie podmiany zamiast podążania za dowiązaniem.
