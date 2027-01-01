---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "f2cdccdbfe8b4c4f"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady oraz sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Działający demon nie oznacza pełnej instrumentacji. Konfiguracja bazowa nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, abyś wiedział, które ustawienie zmienić i który magazyn sprawdzić, gdy coś pójdzie nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn | Ekspozycja |
| ------ | ----- | ------- | -------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i outbox na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowany zapis | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | okno kroczące w state-store / historii węzłów | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logi {#logs}

### Przechwytywanie, trwałość i odtwarzanie {#capture-persistence-and-replay}

```mermaid
sequenceDiagram
  participant App as Fork or worker thread
  participant PM as Titan PM capture
  participant Journal as Private SQLite journal
  participant Backend as Omnitron backend
  participant DB as PostgreSQL or node SQLite
  participant Files as Application files
  App->>PM: stdout / stderr, including startup failures
  PM->>Journal: ID + source + capture time + message bytes
  Note over Journal: WAL + synchronous=FULL<br/>unfinished multiline records persist too
  Journal->>Files: Append with a durable file offset<br/>fsync
  Files-->>Journal: File projection confirmed
  Backend->>Journal: Read a bounded page
  Backend->>DB: Commit logs and node replication outbox together
  DB-->>Backend: Transaction committed
  Backend->>Journal: Confirm exact IDs and payload digests
  Note over Journal: Release only after both destinations confirm
```

Titan PM instaluje przechwytywanie wyjścia jeszcze przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż po EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, zanim dane wyjściowe trafią do magazynu. Strumienie stdout i stderr z różnych instancji procesów są składane osobno. Ten sam rekord kanoniczny zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu magazynu Omnitron. Korzystają one z trybu SQLite WAL z ustawieniem `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące wiadomości i sfinalizowane rekordy przetrwają podmianę procesu. Niepotwierdzone logi nie podlegają usuwaniu według kolejności od najstarszych. Mechanizm odzyskiwania weryfikuje tożsamość rozruchu hosta i uruchomienia procesu zapisującego, a nie tylko jego PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który ulegnie awarii po przekazaniu (handoff), nie pozostawi ich osieroconych aż do kolejnego restartu. Jeśli nie można zweryfikować czasu życia oryginalnego procesu zapisującego, bajty te pozostają w stanie oczekującym z jawną informacją diagnostyczną; nie są finalizowane, dopóki proces zapisujący może je jeszcze składać. W systemie macOS wszystkie czytniki procesów używają UUID sesji rozruchowej oraz znacznika czasu utworzenia procesu przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość legacy/UTC nie dowodzi, że proces zapisujący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do momentu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli moduł przechwytujący nie może zapisać swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź z bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga ustawień `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz tabeli `logs` z rejestrowaniem WAL (logged). Trwały magazyn SQLite wymaga trybu WAL z `FULL`/`EXTRA` albo dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego (slave) oraz tabela outbox replikacji współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i mechanizmu outbox korzystają z ograniczonego formatera diagnostycznego Titan, obejmującego również bazowe błędy połączenia z obiektu `AggregateError` o pustym komunikacie. Powszechne formy danych uwierzytelniających są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie bufora i zachowuje te same rekordy do późniejszego ponowienia; nie wpada w natychmiastową pętlę podczas potwierdzania przez właściciela ani podczas zamykania. Status pobierania w CLI oraz Console korzystają z tego samego odczytu i pokazują osobno błędy pobierania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal jest traktowany jako błąd, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własny mechanizm potwierdzania. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz oryginalny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; potwierdzone częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub podmienione bajty wywołują komunikat diagnostyczny i pozostają nienaruszone. Rotacja oraz kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa jednak oczekujących rekordów dostarczania.

### Czas i wiadomości wieloliniowe {#time-and-multiline-messages}

- Wiadomość strukturalna zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu zachowuje się również w metadanych przechwytywania. Porządkowanie nigdy nie fabrykuje ułamków sekund. Sekwencja przechwytywania oraz stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Wiadomości niestrukturalne zawierają czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwytywania, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu oznaczają czas jako `reported`, `captured`, `inferred` lub starszy `observed`.
- Linie JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły niestrukturalny strumień stderr są składane osobno dla procesu/strumienia aż do następnej granicy strukturalnej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic wiadomości; używaj strukturalnego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wieloliniowy trafia do dziennika, zanim zostanie uznany za zaakceptowany. Przerwanie działania właściciela pozostawia te bajty możliwymi do odzyskania. Fizyczne linie powyżej 256 KiB wykorzystują powiązane fragmenty; zbyt duże rekordy wieloliniowe zachowują referencję kontynuacji. Granice fragmentów to jawne metadane, a nie odrzucony tekst.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Samodzielne aplikacje zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne to `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają klucza `observability.logging`.

Natywne strażniki wejścia obejmują importy i inicjalizację przed osiągnięciem dostępności przez Titan. Synchronicznie raportują one pojedynczy ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem na stderr oraz zachowują prywatny plik źródłowy w katalogu `$OMNITRON_HOME/data/startup-failures`. Następny działający backend importuje te pliki poprzez swój trwały dziennik z atomowym punktem kontrolnym importu. Wielokrotne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako materiał dowodowy; awaria magazynu może sprawić, że stderr pozostanie jedynym dostępnym miejscem docelowym.

Podgląd końcówki w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczenia oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie świadczy o braku innych rekordów.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet czasu, konfigurowalny za pomocą `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord w trakcie zapisu kończy się przed zamknięciem dziennika; kolejny rekord zostaje odroczony po wyczerpaniu budżetu. Ogranicza to opróżnianie zaległej kolejki, a nie zablokowane wywołanie I/O systemu operacyjnego. Odroczone rekordy oraz intencje dopisania pozostają w SQLite i są odtwarzane po kolejnym uruchomieniu z tymi samymi identyfikatorami i offsetami. Równoległe wywołania zamykania oczekują na to samo zakończenie. Zapobiega to sytuacji, w której duża kolejka plików pochodnych wstrzymywałaby w nieskończoność potwierdzenie zamknięcia właściciela; nie odrzuca to ani nie potwierdza niezapisanych rekordów. Jawne wywołanie `flush()` poza zamykaniem nadal oczekuje na projekcję do plików.

### Dzienniki ownera i nadzorcy {#owner-and-supervisor-journals}

Rezydujący owner wykonania zarządza pulami workerów nawet wtedy, gdy backend jest wymieniany. Jego ustrukturyzowane wyjście stdout zawiera powody zastąpienia workera (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowanie wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym owner zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a guardian backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został nadpisany). Programowe renderowanie jednostki może ustawić osobny `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucające dane, względne oraz zawierające znaki sterujące nie są akceptowane. Wygenerowane jednostki systemd jawnie kierują oba strumienie do journala:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji i jego polityki retencji. Zastosuj do nich retencję journala hosta lub rotację plików. Edycja zainstalowanej jednostki nie przełącza deskryptorów plików działającego procesu. Przejrzyj starą i nową definicję, zachowaj oryginalną konfigurację środowiska uruchomieniowego oraz konfigurację prywatną i zaplanuj kontrolowany restart ownera; restartuje on aplikacje tego ownera. Przełączenie samego backendu pozostawia logowanie ownera bez zmian. Zapisów już odrzuconych przez starszą jednostkę nie da się odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrem pełnotekstowym jest `search`, nie `grep`; stronicowanie przez `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytywanie (polling) w celu uzyskania podglądu na bieżąco zbliżonego do czasu rzeczywistego |
| `getLogStats()` | Dokładne liczby zapisanych wpisów oraz zakres archiwum; zapytanie analityczne, a nie odpytywanie stanu zdrowia (health check) |
| `getIngestionStats()` | Możliwość przechwytywania, trwałe rekordy/bajty oczekujące, błędy ownera, ostatni potwierdzony zapis do DB oraz ostatni błąd zapisu; niskokosztowe przy cyklicznym odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do cyklicznego odpytywania, a nie subskrypcja push. Parametr `since` zawiera swoją granicę znacznika czasu; deduplikuj wyniki po ID wiersza. Odpowiedź jest ograniczona przez `tail`, więc użyj `queryLogs` do przeglądania pełnych okien historycznych lub skoków natężenia większych niż bieżący bufor `tail`.

### CLI {#cli}

```bash
omnitron logs --status              # same persistence verdict as Console Logs
omnitron --json logs --status       # structured queue, capability and commit evidence
omnitron logs                       # daemon log
omnitron logs api                   # one app
omnitron logs api -f -l warn -g err # follow + level filter + regex
omnitron logs api --file            # read directly from files (bypass daemon)
omnitron --json logs api            # JSON envelope with source and entries
omnitron logs sample/production/mail --node worker-1 -n 100
```

### Interpretacja diagnostyki {#interpreting-diagnostics}

Widok **Logs** w Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Lokalne pliki stdout/stderr uruchomienia można również odczytać przez `OmnitronLogs.readLocalLaunchLogs(...)`. Status opisuje połączony backend; wybranie zdalnego węzła w tabeli logów nie zamienia lokalnego licznika przyjmowania danych w dowód pochodzący ze zdalnego węzła. Aby sprawdzić zdalną ścieżkę dostarczania, przeanalizuj diagnostykę replikacji węzła.

`lastCommitAt` oznacza udany commit w bazie danych, a nie znacznik czasu najnowszego zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty wciąż będące w trakcie scalania. `ownerPending` to zaobserwowana kolejka zaległych wpisów ownera. `lastError`, `ownerError` oraz błędy journala wyjaśniają przyczynę awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego konkretnego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający owner nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego dawnego przycinania wpisów, ulotnej kolejki zdarzeń ani brakujących znaczników czasu na potokach (pipes). Aktualizacja ownera wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym ownerem jako cichego wycofania zmian (rollback): przywróć pasującą parę owner/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego ownera zapisz dokładną parę wydań owner/backend,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie
zapasowe SQLite wykonane w trybie online. Przygotuj wersję kandydującą oraz wersję
do wycofania (rollback) z tym samym domknięciem zależności. Przed zatrzymaniem
aplikacji odczytaj ich deklaracje rozruchowe (bootstrap) w izolowanych procesach,
używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście
i argumentów preload oraz katalogu roboczego demona. Samo sprawdzenie importu
pakietu nie weryfikuje ładowania procesów potomnych. Preloady frameworka muszą
rozwiązywać się z zainstalowanego środowiska uruchomieniowego nawet wtedy, gdy
demon zmienia swój katalog roboczy; zachowaj katalog widoczny dla definicji aplikacji.
Przeprowadź płynne wygaszanie aplikacji (graceful drain), zatrzymaj obu nadzorców,
wymień ownera i backend jako jedną zweryfikowaną parę, a następnie przywróć
zapisany inwentarz oraz stan obserwacji (watch state). Restart ownera nie jest
w stanie przenieść istniejących potoków ani wątków workerów; wymaga kontrolowanego
okna serwisowego dla aplikacji, nawet jeśli zwykłe przełączenia backendu przebiegają
bezproblemowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI oraz Console zaraportują trwałe
przechwytywanie, baza danych będzie miała potwierdzony commit, nie wystąpią
błędy ownera ani journala, a oczekujące rekordy zostaną potwierdzone. Zweryfikuj
stan zdrowia aplikacji, postęp RPC/replikacji oraz niezmienne tożsamości eksperymentów
jako osobne sprawdzenia. Sam działający proces nie jest wystarczający. Wycofanie
zmian (rollback) przywraca zapisaną parę wydań oraz konfigurację nadzoru,
zachowując wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych
zapisów starym zrzutem bazy danych. Rekordy historyczne bez oryginalnych dowodów
przechwytywania zachowują to ograniczenie po aktualizacji; ich oryginalnych
znaczników czasu nie da się odtworzyć przez zmianę etykiet.


Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwytywania (capture ID), proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON w CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` ze względów kompatybilności pozostaje liczbą milisekund od początku epoki; użyj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z workerów trafiają do lokalnej historii oraz tabeli outbox replikacji w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w PostgreSQL. CLI i Konsola odczytują tę samą diagnostykę magazynu danych. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL dostarczanych przez Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Konsoli, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu. Nie jest utrzymywana żadna druga tabela metryk wyłącznie do zapisu.

- Lokalne wywołanie zbierania kolejkuje pomiar. Metoda `flush()` potwierdza, że
  wybrany magazyn zakończył zakolejkowane zapisy; `recordDurable()` zwraca
  trwałe potwierdzenie zatwierdzenia lub kończy się odrzuceniem.
- Węzeł podrzędny (slave) atomowo zatwierdza każdą metrykę wraz z jej wpisem w tabeli outbox replikacji.
  Jego kolejka oczekujących wpisów przetrwa wymianę demona oraz ponowne nawiązanie połączenia z bazą danych.
- Węzeł główny (master) atomowo zatwierdza odebraną metrykę oraz wynik `sync_ingested`.
  Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie (replay)
  zwraca istniejący wynik bez podwójnego zapisu metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane podczas transportu.
  Każdy cykl odpytywania uruchamia jeden sampler procesów (co zapobiega równoległemu dublowaniu samplerów),
  a aktywny rejestr Prometheus udostępnia dokładnie te próbki, które zostały zatwierdzone przez
  replikację, a nie niepotwierdzone wartości przejściowe; nie stanowi on jednak bazy danych historii.
  Gdy retencja w PostgreSQL jest odkładana przez wolne zapisy, zaległe czyszczenie przed ponowieniem próby
  sonduje lokalne okresy spokoju zapisu/kolejki między zatwierdzeniami replik.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane
na stronie Metryki w Konsoli. Zarówno CLI, jak i Konsola interpretują `MetricsStorageStatus`
za pomocą `metricsStorageReading(status, now?)` z
`@omnitron-dev/omnitron/metrics-storage-reading`, zwracając `{ severity, summary, detail }`.
Rozróżnia ono magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty,
zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi
vacuum/WAL/limitu czasu w PostgreSQL), celowe próbkowanie archiwum (`sampledOut`
dopisuje `"<N> periodic readings kept live only by archive policy"` do `detail`
bez zgłaszania ostrzeżenia w `issues`) oraz znane straty (`droppedSamples`).
Liczniki zbierania i zapisu opisują bieżącą instancję MetricsService, wliczając
potwierdzone ponowienia. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji
mają własne dowody potwierdzenia; liczniki potwierdzeń replikacji zachowują swoją epokę
śledzenia na dysku. Pomyślne wywołanie RPC ani pusta kolejka nie zastępują potwierdzenia z bazy danych.

#### Ochrona rezerwy hosta wirtualnego i adaptacyjny rytm archiwizacji {#virtual-host-reserve-protection}

Na zarządzanym demonie głównym (master) ze skonfigurowanymi wirtualnymi `storageRoots` (zobacz
[Katalogi główne magazynu i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations))
kontener DI łączy `ControllerMetricsStorage` zamiast zwykłego
`PostgresMetricsStorage`:

- **Strażnik rezerwy hosta przed zapisem**: przed otwarciem transakcji zapisu metryk lub
  potwierdzeń w PostgreSQL kontroler ponownie sprawdza oba katalogi główne magazynu `vm` i `backing`
  (wymagając niezmienionego skrótu polityki oraz aktualnych obserwacji `< 30_000 ms`),
  odejmuje nierozliczone rezerwacje wsadowe magazynu (`reservedHostBytes`) i wymaga na obu wolumenach
  pozostałego zapasu powyżej **`1/16` rezerwy każdego wolumenu**. Jeśli którykolwiek z wolumenów
  spadnie poniżej tego progu albo jego odczyt jest nieobecny lub wygasł, zapis jest odraczany
  bez otwierania transakcji PostgreSQL; automatyczne opróżnianie progowe wycofuje się do
  zaplanowanego interwału `flushInterval`, podczas gdy czyszczenie retencyjne (`cleanup`)
  nadal działa. Przepełnienie bufora zwiększa licznik `droppedSamples`.
- **Adaptacyjny rytm archiwizacji z histerezą**: uruchamia się zachowawczo w trybie presji
  (rytm archiwizacji `60_000 ms` dla powtarzających się wskaźników gauge demona, aplikacji, stanu oraz
  odczytów Prometheus), przełącza się na pełną częstotliwość (`0 ms` dla wskaźników gauge
  demona/aplikacji/stanu, `5_000 ms` dla wskaźników scrape Prometheus), gdy minimalny zapas na `vm`
  i `backing` osiągnie **`3×` rezerwy**, oraz wraca do trybu presji poniżej **`2×` rezerwy**.
- **Sygnały zawsze archiwizowane i świeżość danych bieżących**: zmiany stanu (`app_status`,
  `app_restarts`, `app_instances`, liczniki żądań/błędów), resety czasu pracy (uptime),
  próbki z identyfikatorami wywołującego, `recordTyped` oraz `recordDurable` zawsze omijają
  próbkowanie. Pominięte obserwacje okresowe zwiększają `sampledOut` (nigdy
  `droppedSamples`), jednocześnie nadal odświeżając pamięć podręczną danych bieżących w RAM (ograniczoną do
  `10_000` wpisów, czyszczoną w `evictApp`), dzięki czemu `getLatest()` i `getSnapshot()`
  pozostają aktualne nawet wtedy, gdy bufor zapisu jest pełny.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy należące do Titan
za pośrednictwem istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku
rezydentnego backendu należy przygotować i zastosować przejrzane addytywne przejście schematu przed
przekazaniem ruchu; należy zachować jego dokładne środowisko wykonawcze wycofania oraz potwierdzenie.
Nie należy uruchamiać migracji wstecznej w celu wycofania backendu. Aktualizacje węzłów podrzędnych (slave)
korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare niezweryfikowane potwierdzenia są zachowywane jako dowody historyczne. Aktualizacja nie może
ich certyfikować. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki
metryk z bazą danych; `--restore` jawnie naprawia brakujące próbki i zapisuje nowe dowody zatwierdzenia.
Pierwotne deklaracje pozostają niezmienione. Konsola i CLI pokazują późniejszą weryfikację lub odtwarzanie
oddzielnie; zobacz [limity uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts).
Aktualizacja węzła głównego (master) natychmiast usprawnia potwierdzanie nowych dostaw; źródłowy
producent odpytujący przechodzi na atomową tabelę outbox dopiero po zaktualizowaniu własnego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit
to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako utrwalone.
Historia wykresów używa `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do
polityki retencji Titan. Przykładowo `historyMaxAge: '24h'` przechowuje dane przez jeden dzień.
Przestarzałe pole liczbowe `monitoring.metrics.retention` nie steruje historią SQL.
Przycinanie historii wykresów oraz przycinanie dostarczonych wpisów replikacji to odrębne operacje.
Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać wywołania trwałe,
ustawienia bazy danych, budżety zapytań i opcjonalne adaptery magazynu.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający w demonie mostek, który:

- Udostępnia `MetricsService` współdzielony przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczby wywołań RPC, zdarzenia nadzoru aplikacji,
  wyniki uzgadniacza infrastruktury) do magazynu w tym samym rytmie co metryki po stronie aplikacji.
- Generuje serie na poziomie demona `omnitron_*` obok serii dla poszczególnych aplikacji,
  publikując wskaźniki gauge Prometheus dla każdej aplikacji w jednym opatrzonym znacznikiem czasu
  wywołaniu `recordBatch()` wewnątrz `refreshAppGauges()`, dzięki czemu bieżące wskaźniki pozostają
  aktualne, a zapisy archiwalne są ograniczane polityką magazynu.

### Metryki aplikacji i replikacja workerów {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule`, aby korzystać z instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w obrębie tego procesu. Skonfiguruj trwały adapter magazynu, gdy aplikacja potrzebuje własnej zachowanej historii. [Przewodnik metryk Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie i opróżnianie próbek.

Demon próbkuje nadzorowane przez siebie procesy. Worker zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowód dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzłów, aby zbadać trwałość i zaległości replikacji. Starsze źródła mogą mieć inny zakres dowodów potwierdzenia.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje chronioną rolami fasadę `OmnitronMetricsRpcService`
nad usługą metryk Titan. Aplikacja webowa i CLI używają tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać
pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` oraz zastrzeżone operacje konserwacyjne.

### Punkt końcowy scrape Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki
samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejąca
instancja Prometheus może pobierać metryki bezpośrednio z demona:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain
  (`metrics.getPrometheusText()`, po odświeżeniu wskaźników gauge dla poszczególnych aplikacji w jednej
  partii). W ramach `ControllerMetricsStorage` współbieżne odczyty `/metrics` utrzymują
  bieżącą ekspozycję świeżą, ograniczając jednocześnie trwały zapis archiwalny wskaźników `omnitron_app_*`
  do maksymalnie jednego razu na `5 s` przy dużym zapasie miejsca lub `60 s` przy presji dyskowej
  (natychmiast rejestrując zmiany statusu, liczby restartów i resety czasu pracy). Te serie eksportera
  są również wykluczone z `acceptsSnapshotMetric`, więc odpytywanie `/metrics` nie może sfabrykować
  ani odświeżyć żywotności procesu w `getLatest()` / `getSnapshot()`.
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności.
- Wszystko inne → 404; metody inne niż GET → 405.

Port domyślnie wynosi `httpPort + 3` (≈ `9803`); serwer nasłuchuje
**domyślnie na `127.0.0.1`**, aby zagregowane liczniki nie były
wystawione na całą sieć. Aby pobierać metryki zdalnie, ustaw nasłuch na `0.0.0.0` **oraz**
skonfiguruj token bearer (`authToken`) — endpoint `/metrics` wymaga wtedy nagłówka
`Authorization: Bearer <token>` (porównywanego w czasie stałym);
`/healthz` pozostaje publiczny. Bindowanie do adresu innego niż loopback bez tokenu
zapisuje wyraźne ostrzeżenie w logach.

Podstawowe założenie „brak konieczności wdrażania osobnego Prometheusa” nadal obowiązuje —
jeśli jednak *używasz* Prometheusa, to jest właśnie punkt końcowy, na który należy go skierować,
zamiast ścieżki odczytu RPC.

### Zagregowane metryki — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` zwraca:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:           number;
    memory:        number;
    traffic:       'measured' | 'not-reported';
    requests?:     number;
    errors?:       number;
    clientErrors?: number;
    probes?:       number;
    held?:         number;
    latency?: {
      p50: number; p95: number; p99: number;
      mean: number; max: number; count: number; windowMs: number;
    } | null;
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Jest to kanoniczny zrzut pokazujący „co ile zasobów zużywa” — używany przez
kafelki podsumowania na panelu głównym.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

Flaga `--local-postgres-waits` mierzy rozmiary relacji (`metrics_samples`, `logs`,
`sync_ingested`) oraz rozmiary i liczby skanowań poszczególnych indeksów `metrics_samples` przed
obliczeniem rozmiaru całej bazy danych `databaseBytes`, dzięki czemu przekroczenie czasu dla całej bazy
nigdy nie odrzuca pomiarów dla pojedynczych tabel lub indeksów.

Do zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj
aplikacji webowej — `OmnitronMetrics` jest usługą hostowaną przez demona, więc
nie jest osiągalna przez `omnitron exec` (który kieruje wywołania do usług
działających wewnątrz zarządzanej aplikacji).

## Ślady (Traces) {#traces}

### Przepływ {#flow-1}

```mermaid
sequenceDiagram
  participant App as App process
  participant Producer as Authorized trace producer
  participant TC as OmnitronTraces service
  participant Store as Postgres (OmnitronDatabase)
  participant UI as Webapp / CLI

  App->>Producer: Finished application span
  Producer->>TC: ingestSpan or ingestBatch
  TC->>TC: buffer span (flush at 500 or every 5s)
  TC->>Store: flush batch (INSERT)
  UI->>TC: getTrace({traceId}) | queryTraces(filter) | getServiceMap()
  TC->>Store: SQL query
  Store-->>UI: trace(s) / service map
```

### RPC `OmnitronTraces` {#omnitrontraces-rpc}

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Prześlij jeden span |
| `ingestBatch({spans})` | Prześlij wiele spanów |
| `getTrace({traceId})` | Jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtruj według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyprowadzony graf wywołań `service_a → service_b` |

Magazyn jest **oparty na Postgres**, a nie na buforze pierścieniowym w pamięci:
`TraceCollectorService` buforuje zapisy spanów (opróżniając bufor do
`OmnitronDatabase`, gdy osiągnie 500 spanów lub co
5 s), a `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL
na tej tabeli.

### `TraceFilter` {#tracefilter}

```typescript
interface TraceFilter {
  service?:    string;
  operation?:  string;
  minDuration?: number;        // ms
  maxDuration?: number;
  from?:       string;         // ISO timestamp
  to?:         string;
  tags?:       Record<string, string>;
  limit?:      number;
}
```

### CLI {#cli-2}

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` to
usługa RPC hostowana przez demona, a `omnitron exec` dociera wyłącznie do usług
*wewnątrz zarządzanej aplikacji* (trasuje według nazwy aplikacji) — dlatego
API śladów jest wykorzystywane przez stronę `/traces` w aplikacji webowej, a nie
z poziomu CLI.

## Błędy operacyjne {#operational-failures}

[Przewodnik diagnostyki](./diagnostics.md) opisuje przechwytywanie błędów, stan
odzyskiwania w CLI i Console oraz opcjonalne dostarczanie przez powiadomienia Titan.
Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane błędy daemona niezależnie
od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja w daemonie, formularze reguł w Console oraz `omnitron doctor` współdzielą
jeden moduł bez zewnętrznych zależności, `@omnitron-dev/omnitron/alerts` — dzięki temu
reguły, których ewaluator nie potrafi sparsować, są odrzucane jeszcze przed utworzeniem
zamiast po cichu pozostawać zielone.

Pięć akceptowanych form wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w
`ALERT_EXPRESSION_HELP`) to:

| Forma wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg użycia CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Sprawdzenie kondycji kontenera infrastruktury |
| `host.disk.free <op> <bytes>` | `'metric'` | Dostępne bajty w systemie plików hosta (`>`, `<`, `>=`, `<=`) |
| `host.storage.health == degraded` | `'health'` | Degradacja pamięci masowej Linux RAID / NVMe |

```typescript
import {
  ALERT_RULE_LIMITS,
  ALERT_SEVERITIES,
  alertRuleTypeOf,
  isAlertExpressionParseable,
  readAlertRuleFields,
  severityRank,
} from '@omnitron-dev/omnitron/alerts';

isAlertExpressionParseable('app.api.cpu > 85'); // true
alertRuleTypeOf('app.api.cpu > 85');            // 'metric'
severityRank('warning');                        // 1 (info=0, warning=1, critical=2)

const { fields, problems } = readAlertRuleFields(
  {
    name: 'High API CPU',
    expression: 'app.api.cpu > 85',
    severity: 'warning',
    forDuration: 60,
    summary: 'API CPU exceeded 85%',
  },
  false,
);
// problems is [] when valid; limits are enforced from ALERT_RULE_LIMITS
// ({ name: 100, expression: 200, summary: 500, forDuration: 86_400 }).
// ALERT_SEVERITIES is ['info', 'warning', 'critical'].
```

Podczas walidacji częściowej aktualizacji (`OmnitronAlerts.updateRule`) przekaż
`partial = true` do `readAlertRuleFields(input, true)`, aby pominięte pola
pozostały nieobecne. Moduł `@omnitron-dev/omnitron/alerts` eksportuje również
`ALERT_QUERY_LIMIT` — wspólny limit używany przez zapytania o listę alertów
w daemonie i Console. Aktualizacje i usunięcia reguł przyjmują opcjonalny
parametr `expectedRevision` (`AlertRuleTarget`), który chroni przed współbieżnymi
edycjami, natomiast `getActiveAlerts({ inboxFor })` oraz
`markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

Polecenie `omnitron audit` oraz widok Audit w Console współdzielą
`@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia
audytowanej akcji bez zależności od środowiska Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

Funkcja `outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`)
lub przyjmuje wartość zapasową `'failed'`, gdy `action` kończy się na `.failed`
(zwracając `null`, jeśli żadna z tych wartości nie została zapisana). Funkcja
`outcomeReason` wyodrębnia `details.notUp` dla wierszy `'partial'` oraz
`details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem
źródłowym, dzięki czemu wywołujący nie powielają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić incydent krytyczny ze zdalnego workera?
Administrator może wysłać incydent oznaczony jako **TEST** przez zarejestrowaną
sieć mesh. Zapisuje to prawdziwe zdarzenie w historii alertów. Wybierz jeden
zarejestrowany węzeł zdalny i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany bilet (ticket) i identyfikator zdarzenia | Worker zakolejkował test. Dostarczenie jest wciąż w toku. |
| Potwierdzony dowód (evidence) | Kontroler zweryfikował zachowane potwierdzenia odbioru dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła wraz z oryginalnym czasem wyzwolenia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj zwrócony
bilet i wszelkie dowody. Zbadaj ten bilet za pomocą `OmnitronNodes.inspectAlertDrill`
przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent.
Wynik obejmuje historię alertów kontrolera. Zewnętrzne kanały powiadomień
należy sprawdzić osobno.

Dodawaj flagę `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych
daemonach. Opcja ta ponownie łączy łącze zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji/infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzłów** (dostępność między maszynami).
Ponad nimi działają **wskaźniki titan-health**, które agregują bieżący stan
na potrzeby własnego podsumowania `/health` daemona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy kondycję aplikacji z orkiestratora z
aktywnymi sondami HTTP/TCP. CLI, Console i narzędzia agentów odczytują tę
współdzieloną usługę:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowanego
  workera. Nieudane sprawdzenie lub nieudane RPC pozostaje widoczne nawet
  wtedy, gdy proces jest online.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują
  domyślny punkt końcowy HTTP, jeśli zostaną dostarczone przez aplikację.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany
  kod odpowiedzi to HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług infrastruktury.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Niestandardowe pola `details` nie są częścią tego kontraktu: konkretną przyczynę
problemu umieść w polu `message` sprawdzenia. Hook zwracający wyłącznie werdykt
degraded lub unhealthy nadal powoduje niepowodzenie raportu zbiorczego. Polecenie
`omnitron --json health-check [app]` zwraca te same sprawdzenia z niezerowym
kodem wyjścia dla raportu w stanie unhealthy lub degraded.

```mermaid
sequenceDiagram
  participant Caller as CLI / webapp
  participant HC as OmnitronHealth (HealthCheckService)
  participant App as App process / container

  Caller->>HC: checkApp / checkApps / checkInfrastructure / checkAll
  HC->>App: HTTP GET health endpoint / TCP connect
  App-->>HC: 2xx / socket accepted
  HC-->>Caller: HealthReport { overall, checks[] }
```

### `AppHealthIndicator` {#apphealthindicator}

`apps/omnitron/src/monitoring/app-health.indicator.ts` to wskaźnik titan-health
(nazwa `'apps'`) — **nie** jest to sonda sieciowa. Odczytuje `orchestrator.list()`
i ocenia według *statusu procesu*: `healthy`, gdy wszystkie zarządzane aplikacje
są online, `degraded`, gdy niektóre uległy awarii lub zgłosiły błąd, `unhealthy`,
gdy aplikacja oznaczona jako `critical` nie działa. Zasila on zagregowane
podsumowanie `/health` daemona, a nie opisaną wyżej ścieżkę sond HTTP/TCP dla
poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` to odpowiednik dla
infrastruktury (nazwa `'docker'`). Połączony z kontekstem kondycji infrastruktury
menedżera projektów, jego metoda `check()` aktywnie odpytuje Dockera przez
`listManagedContainers({ orThrow: true, consoleEvidence: true })`, zwraca błąd
`unhealthy`, jeśli Docker nie odpowiada, oraz ocenia zarządzane kontenery względem
lokalnej intencji stosu (wymagany, celowo nieaktywny, wycofany lub nierozwiązany —
zobacz [Stan kontenera a intencja stosu](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metoda | Efekt |
| ------ | ----- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie każdej aplikacji |
| `checkInfrastructure()` | Sondowanie każdego kontenera infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) osobno działa
**health-monitor**:

| Parametr | Wartość domyślna |
| --------- | ------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h na segment paska dostępności) |

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w
aplikacji webowej jako zielono-żółto-czerwone **paski dostępności (uptime bars)**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje daemon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna
`OMNITRON_HOME` oraz jawne ustawienia przechowywania mogą go przenieść. Wybrane
pliki przedstawiono poniżej. Nazwy aplikacji oraz nazwy rotowanych archiwów
zależą od zarejestrowanego stosu i ustawień retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, zaszyfrowany magazyn sekretów (`state_kv`), intencja wykonania i stan
  - `application-logs.sqlite` — Trwały dziennik wyjścia aplikacji
  - `backend-logs.sqlite` — Trwały dziennik wyjścia backendu
- `logs/`
  - `omnitron.log` — Log backendu
  - `omnitron.error.log` — Błędy backendu
  - `api/` — Przykładowa samodzielna aplikacja
    - `app.log` — Połączone wyjście aplikacji
    - `error.log` — Wyjście błędów
    - `app.log.1.gz` — Przykładowe zachowane archiwum
- `projects/`
  - `{project}/`
    - `{stack}/`
      - `logs/`
        - `{app}/` — Logi aplikacji projektu i rotowane archiwa
- `execution/` — Dzienniki rezydentnego właściciela i guardiana
- `secrets.enc` — Starszy jednorazowy plik importu (migrowany do `daemon-state.db` i odłączany przy pierwszym wczytaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie danych.
Historia workera oraz oczekująca replikacja korzystają z lokalnego magazynu SQLite.
Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania; semantykę
ich zatwierdzania i potwierdzania opisano w powyższych sekcjach o potokach.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zrzucane do Postgresa przy 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja na poziomie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | zgodnie z retencją poszczególnych reguł w `OmnitronAlerts` |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są
rozsądne dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera nadmiernie urosną lub ulegną rozrostowi,
`omnitron doctor` sprawdza najstarszy zachowany wiersz zarówno w `public.logs`,
jak i w `public.metrics_samples`, i wskazuje administratorom zweryfikowany reset.
Administratorzy mogą wyczyścić `metrics`, `logs` lub `both` osobno za pomocą
[`omnitron telemetry reset`](./cli.md#telemetry-reset), akcji **Reset history**
na stronach [Metryki](./console.md#metrics) i [Logi](./console.md#logs) w Console
albo usługi RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

```typescript
import {
  isTelemetryResetScope,
  isTelemetryResetPreview,
  telemetryResetKinds,
  type ITelemetryResetService,
  type TelemetryResetScope,
  type TelemetryResetPreview,
  type TelemetryResetResult,
} from '@omnitron-dev/omnitron/dto/services';

const scope: TelemetryResetScope = 'metrics';
if (isTelemetryResetScope(scope)) {
  const kinds = telemetryResetKinds(scope); // ['metrics']
  console.log(kinds);
}
```

Reset działa wyłącznie na kontrolerze PostgreSQL z włączonym magazynem audytu.
Każdy podgląd jest jednorazowy, wygasa po 2 minutach (120 sekundach) i jest
powiązany z `userId`, `sessionId`, `scope`, czasem uruchomienia bazy danych oraz
identyfikatorami tabel docelowych wywołującego (`ONLY public.metrics_samples` i
`ONLY public.logs`, zweryfikowanymi jako zwykłe tabele bez dziedziczenia,
wyzwalaczy truncate ani przychodzących kluczy obcych). Zatwierdzenie wykonuje się
w jednej transakcji (`lock_timeout = '1s'`, `statement_timeout = '15s'`), która
ponownie sprawdza aktywną sesję administratora, wykonuje
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` i zapisuje zdarzenie audytu
`telemetry.reset` z polami `beforeBytes` i `afterBytes`.

Rekordy audytu, potwierdzenia synchronizacji, lokalne pliki logów, kopie zapasowe
oraz zdalne bazy danych pozostają nienaruszone. Ponieważ zbieranie danych na żywo
trwa nadal, zakolejkowane lub nowo napływające próbki i logi mogą pojawić się
natychmiast po zatwierdzeniu. Jeśli odpowiedź potwierdzająca zostanie utracona,
odpytaj `resetReceipt` (`--receipt <uuid>` lub **Check audit record** w Console)
z tym samym zakresem zamiast uruchamiać drugi reset.

## Podłączanie telemetrii z aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do przechwytywania
logów przez właściciela. Aby dodać metryki specyficzne dla aplikacji, zarejestruj
moduł metryk i wybierz magazyn odpowiedni do wymaganej retencji. Ten przykład
korzysta z rejestru lokalnego dla procesu.

```typescript
import { Module } from '@omnitron-dev/titan/decorators';
import { TitanMetricsModule } from '@omnitron-dev/titan-metrics';

@Module({
  imports: [
    TitanMetricsModule.forRoot({
      appName: 'api',
      collection: { enabled: true },
      storage: { type: 'memory' },
    }),
  ],
})
class AppModule {}
```

Metryki procesu daemona oraz replikacja działają niezależnie od tego rejestru.
Aby skonfigurować sprawdzenia gotowości specyficzne dla aplikacji, użyj
[Titan health](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** `userId` jako etykieta
  mnoży liczbę serii przez liczbę użytkowników. Używaj przedziałów lub poziomów,
  a nie identyfikatorów poszczególnych encji.
- **Traktowanie końcówki pliku jako potwierdzenia zapisu.** Flaga `--file` obsługuje filtry i odzyskiwanie offline, ale ograniczona końcówka (tail) nie potwierdza dostarczenia do bazy danych ani pełnego pokrycia historii. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia,
  a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy próbkowaniu 100%.** Wolumen danych przeciąża
  demona. Stosuj próbkowanie początkowe (head sampling) po stronie producenta (pakiet titan-tracing ma
  wbudowane samplery).
- **Niestandardowy endpoint HTTP stanu zdrowia odpytujący bazę danych przy
  każdej sondzie.** Sondy stanu zdrowia wykonują się co 15 s — to mnóstwo
  zbędnych zapytań. Użyj buforowanego podsumowania stanu.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono
  dane między aplikacjami; jeśli potrzebujesz danych w czasie rzeczywistym dla konkretnej aplikacji,
  odpytaj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu klienci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, bieżący `tail` 1–10000, `offset` 0–100000, poprawne poziomy i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone ciągi znaków i etykiety. Te limity wejściowe same w sobie nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji przez offset wybieraj wąski zakres aplikacji i okna czasowego.

Czytniki monitorowania MCP ponownie wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Migawka metryk, podsumowanie alertów oraz liczniki przyjmowania logów równolegle; bez zliczeń archiwum ani aktywnych sond stanu zdrowia |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnie wyzwalanych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited` wraz z czasem zebrania i czasem trwania. Awaria lub przekroczenie rozmiaru przez dowolne źródło sprawia, że połączona odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostycznego; za anulowanie wywołania RPC nadal odpowiada warstwa transportowa. Zbyt obszerne źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast prezentowania go jako kompletnego podzbioru.

Czas zebrania danych **nie** jest czasem zdarzenia ani dowodem ich aktualności. Sprawdzaj źródłowe znaczniki czasu oraz straty podczas przyjmowania danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Zapisane podsumowanie alertów nie dowodzi, że jego ewaluator jest obecnie połączony. Zliczeń próbkowanych nie wolno przedstawiać jako dokładnych sum populacji.

Narzędzia te działają obecnie za pośrednictwem lokalnego połączenia administracyjnego MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Dokument [projekt monitorowania agentów](./agents.md#monitoring-as-evidence) definiuje te kolejne kontrakty oraz testy ich awarii.

Traktuj komunikaty logów, ślady i dane wyjściowe narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza zgody na potwierdzenie incydentu, wyciszenie reguły ani uruchomienie działań naprawczych.

### Audyt historii przed potwierdzeniami dostarczenia {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność historyczna to dwa odrębne odczyty.
W przypadku danych starszych niż dowody dostarczenia zastosuj [procedurę
odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzłów w CLI
i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczby odtworzeń
oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników (gauges).
Rekordy celowo wykraczające poza okres retencji pozostają identyfikowalne w zachowanych
archiwach źródłowych; nie są raportowane jako błąd transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód
z dokładnym odciskiem luki. Diagnostyka rozróżnia rozwiązane ustalenia od
historii wciąż nieznanej. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów;
samego śladu stosu ani nagłówka zawierającego wyłącznie porę dnia nie można datować
na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą określić kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i przesyłanie (store-and-forward) dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — szkielet wskaźników stanu
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
