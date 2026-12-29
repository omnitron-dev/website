---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "6bce9a59e6581179"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady oraz sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Sam działający demon nie oznacza pełnej instrumentacji. Konfiguracja bazowa nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki przetwarzania od początku do końca, dzięki czemu wiesz, który
parametr zmienić i który magazyn sprawdzić, gdy coś pójdzie nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn | Udostępnianie |
| ------ | ---------- | ------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki na aplikację; tabela `logs` w PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i skrzynka wychodząca (outbox) na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), z buforowaniem zapisu | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | okno kroczące w magazynie stanu / historii węzła | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logi {#logs}

### Przechwytywanie, utrwalanie i odtwarzanie {#capture-persistence-and-replay}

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

Titan PM instaluje przechwytywanie wyjścia jeszcze przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, aby dane wyjściowe trafiły do magazynu. Strumienie stdout i stderr z różnych instancji procesów są składane oddzielnie. Ten sam rekord kanoniczny zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu magazynu Omnitron. Wykorzystują one tryb SQLite WAL z `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Wobec niepotwierdzonych logów nie jest stosowane usuwanie od najstarszych (oldest-first eviction). Mechanizm odzyskiwania sprawdza rozruch hosta oraz tożsamość startową procesu zapisującego, a nie tylko sam PID. Okresowo wraca też do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończył działanie po przekazaniu obsługi, nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli czasu życia pierwotnego procesu zapisującego nie można zweryfikować, bajty te pozostają oczekujące wraz z jawną informacją diagnostyczną; nie są finalizowane, dopóki proces zapisujący może je jeszcze składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia procesu przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość legacy/UTC nie dowodzi, że proces zapisujący się zakończył. Jego niedokończone bajty pozostają oczekujące do momentu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli mechanizm przechwytywania nie może zapisać do swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: ciśnienie wsteczne (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź z bazy danych jest potwierdzana dopiero po zatwierdzeniu otaczającej transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz logowanej tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` lub dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego (slave) oraz skrzynka wychodząca replikacji współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i skrzynki wychodzącej korzystają z ograniczonego formatera diagnostycznego Titan, uwzględniającego bazowe błędy połączenia z obiektu `AggregateError` o pustym komunikacie. Typowe formy poświadczeń są cenzurowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie bufora i zachowuje te same rekordy do późniejszego ponowienia; nie wpada w natychmiastową pętlę podczas potwierdzania przez właściciela ani podczas zamykania. Status pozyskiwania w CLI i Console korzystają z tego samego odczytu i wyświetlają osobno błędy pozyskiwania, lokalnego dziennika oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal jest traktowany jako awaria, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własny mechanizm potwierdzania. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; potwierdzone częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa jednak oczekujących rekordów dostarczania.

### Czas i komunikaty wieloliniowe {#time-and-multiline-messages}

- Komunikat ustrukturyzowany zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu pozostaje również w metadanych przechwytywania. Kolejność nigdy nie generuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Komunikaty nieustrukturyzowane zawierają czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu określają czas jako `reported`, `captured`, `inferred` lub starszy `observed`.
- Linie JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły nieustrukturyzowany strumień stderr są łączone dla każdego procesu/strumienia aż do następnej granicy ustrukturyzowanej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; używaj ustrukturyzowanego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wieloliniowy jest zapisywany w dzienniku, zanim zostanie uznany za zaakceptowany. Przerwanie pracy właściciela pozostawia te bajty możliwe do odzyskania. Fizyczne linie powyżej 256 KiB używają powiązanych fragmentów; zbyt duże rekordy wieloliniowe zachowują referencję kontynuacji. Granice fragmentów są jawnymi metadanymi, a nie odrzucanym tekstem.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wywnioskowania daty. Historyczne dane wyjściowe bez daty pozostają niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Aplikacje samodzielne zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne to niezmiennie `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji wykorzystują `observability.logging`.

Natywne strażniki wejścia (entry guards) obejmują importy oraz inicjalizację zanim dostępny będzie Titan. Synchronicznie zgłaszają one na stderr jeden ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem wywołań oraz zachowują prywatny plik źródłowy w `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki poprzez swój trwały dziennik z atomowym punktem kontrolnym importu. Wielokrotne uruchamianie nie duplikuje wiersza. Zachowuj te pliki źródłowe jako dowód; awaria magazynu może sprawić, że stderr pozostanie ostatnim dostępnym miejscem zapisu.

Podgląd końca logów w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczanie oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie dowodzi, że nie istnieją inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet,
konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący
w trakcie przetwarzania kończy się przed zamknięciem dziennika; kolejny rekord jest
odkładany po wyczerpaniu budżetu. Ogranicza to opróżnianie zaległości, a nie zablokowane
wywołanie I/O systemu operacyjnego. Odłożone rekordy oraz intencje dopisania pozostają
w SQLite i są odtwarzane po kolejnym uruchomieniu z tymi samymi identyfikatorami i offsetami.
Równolegli wywołujący zwalnianie zasobów oczekują na to samo zakończenie. Zapobiega to
sytuacji, w której duża kolejka plików pochodnych bezterminowo wstrzymuje potwierdzenie
zamknięcia właściciela; nie odrzuca to ani nie potwierdza niezapisanych rekordów. Jawne
wywołanie `flush()` poza zamykaniem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydujący właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend jest podmieniany. Jego ustrukturyzowane wyjście stdout zawiera przyczyny wymiany workerów (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a opiekun backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został nadpisany). Programowe generowanie definicji jednostki może ustawić osobny `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucane, względne oraz zawierające znaki kontrolne są odrzucane. Wygenerowane jednostki systemd jawnie kierują oba strumienie do dziennika journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji i jego polityki retencji. Zastosuj wobec nich retencję dziennika hosta lub rotację plików. Edycja zainstalowanej jednostki nie powoduje ponownego podpięcia deskryptorów plików działającego procesu. Przejrzyj starą i nową definicję, zachowaj oryginalną konfigurację środowiska uruchomieniowego i konfigurację prywatną oraz zaplanuj kontrolowany restart właściciela — powoduje on restart aplikacji właściciela. Przekazanie samego backendu pozostawia logowanie właściciela bez zmian. Wpisów już odrzuconych przez starszą jednostkę nie da się odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrem pełnotekstowym jest `search`, nie `grep`; stronicuj przez `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytuj okresowo, aby uzyskać śledzenie niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładna liczba zapisanych wpisów i zakres archiwum; zapytanie analityczne, a nie okresowy test kondycji |
| `getIngestionStats()` | Możliwość przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatni potwierdzony zapis do bazy danych i ostatni błąd zapisu; tanie przy okresowym odpytywaniu |

`streamLogs` to wywołanie „ostatnich wpisów” przyjazne odpytywaniu okresowemu, a nie subskrypcja push. Parametr `since` obejmuje swoją granicę znacznika czasu; deduplikuj po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego używaj `queryLogs` do przeglądania pełnych okien historycznych lub skoków ruchu większych niż bieżący ogon.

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

Widok **Logs** w Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Lokalne pliki stdout/stderr uruchomienia można także odczytać przez `OmnitronLogs.readLocalLaunchLogs(...)`. Status opisuje połączony backend; wybranie zdalnego węzła w tabeli logów nie zamienia lokalnego licznika pozyskiwania w dowód dotyczący węzła zdalnego. Aby sprawdzić zdalną ścieżkę dostarczania, przeanalizuj diagnostykę replikacji węzła.

`lastCommitAt` oznacza udany commit w bazie danych, a nie znacznik czasu najnowszego zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` identyfikuje komunikaty będące jeszcze w trakcie łączenia. `ownerPending` to zaobserwowana kolejka zaległości właściciela. Pola `lastError`, `ownerError` oraz błędy dziennika wyjaśniają awarie; zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego kolektora, a nie dowód, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` jawnie oznacza, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego starego przycinania, ulotnej kolejki zdarzeń ani brakujących znaczników czasu potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć pasującą parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciela i backendu, konfigurację nadzoru, inwentarz aplikacji, konfigurację restartu oraz kopie zapasowe SQLite wykonane w trybie online. Przygotuj wersję kandydującą i wersję do wycofania z tym samym domknięciem zależności. Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe w odizolowanych procesach, używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście, argumentów preload oraz katalogu roboczego demona. Samo sprawdzenie importu pakietu nie weryfikuje ładowania procesów potomnych. Preloady frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego nawet wtedy, gdy demon zmienia katalog roboczy; zachowaj katalog widziany przez definicje aplikacji.
Wycofaj aplikacje w sposób kontrolowany, zatrzymaj obu nadzorców, zastąp właściciela i backend jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwacji. Restart właściciela nie potrafi przenieść istniejących potoków i wątków workerów; wymaga kontrolowanego okna serwisowego aplikacji, nawet gdy zwykłe przekazania backendu przebiegają bezprzerwowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI i Console zaraportują trwałe przechwytywanie, baza danych ma potwierdzony commit, brakuje błędów właściciela/dziennika, a oczekujące rekordy są potwierdzone. Zweryfikuj stan aplikacji, postęp RPC/replikacji oraz niezmienne tożsamości eksperymentów w ramach osobnych sprawdzeń. Sam działający proces nie wystarcza. Wycofanie zmian przywraca zapisaną parę wydań i konfigurację nadzoru, zachowując wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych zapisów starą migawką bazy danych. Historyczne wpisy bez oryginalnego dowodu przechwycenia zachowują to ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez zmianę etykiet.


Wiersze kompaktowe logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwycenia, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Format JSON w CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` pozostaje liczbą milisekund od epoki dla zachowania kompatybilności; aby sprawdzić oryginalną precyzję ułamkową, użyj metadanych.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z workera trafiają do lokalnej historii oraz do kolejki wychodzącej (outbox) replikacji w ramach jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w PostgreSQL. CLI i Console odczytują tę samą diagnostykę magazynu danych. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL dostarczanych przez Titan: PostgreSQL na masterach oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu danych. Nie jest utrzymywana żadna druga tabela metryk wyłącznie do zapisu.

- Lokalne wywołanie zbierania danych kolejkuje pomiar. `flush()` potwierdza, że wybrane miejsce składowania zakończyło zakolejkowane zapisy; `recordDurable()` zwraca trwałe potwierdzenie zapisu lub odrzuca wywołanie.
- Demon podrzędny zatwierdza każdą metrykę oraz odpowiadający jej wpis w outboksie replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa zastąpienie demona oraz ponowne połączenie z bazą danych.
- Master zatwierdza odebraną metrykę oraz wynik `sync_ingested` atomowo. Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie zwraca istniejący wynik bez podwójnego zapisywania metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane podczas transportu. Rejestr Prometheusa działający na żywo jest aktualizowany po zatwierdzeniu i nie stanowi bazy danych historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie Metrics w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą funkcji `metricsStorageReading(status, now?)` z `@omnitron-dev/omnitron/metrics-storage-reading`, zwracając `{ severity, summary, detail }`. Rozróżnia ona magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL) oraz znane utraty danych. Liczniki zbierania i zapisu opisują bieżącą instancję MetricsService, włącznie z potwierdzonymi ponowieniami. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody; liczniki potwierdzeń replikacji zachowują na dysku swoją epokę śledzenia. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy dla Titan w ramach istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku rezydującego backendu należy przygotować i zastosować przejrzaną, addytywną zmianę schematu przed przekazaniem ruchu; należy zachować dokładnie to samo środowisko uruchomieniowe wycofania oraz potwierdzenie. Nie należy uruchamiać migracji wstecznej (down migration), aby wycofać backend. Aktualizacje demonów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny. Aktualizacja nie może ich certyfikować. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; `--restore` jawnie naprawia brakujące próbki i rejestruje nowe dowody zatwierdzenia. Oryginalne deklaracje pozostają niezmienione. Console i CLI pokazują późniejszą weryfikację oraz odtwarzanie oddzielnie; zobacz [limity uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja mastera natychmiast poprawia potwierdzanie nowych dostarczeń; producent odpytujący po stronie źródła przełącza się na atomowy outbox dopiero po zaktualizowaniu swojego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Przykładowo, `historyMaxAge: '24h'` przechowuje dane przez jeden dzień. Starsze numeryczne pole `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów oraz czyszczenie dostarczonych wpisów replikacji to oddzielne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać szczegóły trwałych wywołań, ustawień bazy danych, budżetów zapytań oraz opcjonalnych adapterów magazynu danych.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz demona mostek, który:

- Hostuje instancję `MetricsService` współdzieloną przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczniki wywołań RPC, zdarzenia nadzoru nad aplikacjami, wyniki uzgadniania infrastruktury) do magazynu danych z tą samą częstotliwością co metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona obok serii przypisanych do poszczególnych aplikacji.

### Metryki aplikacji i replikacja workerów {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule` na potrzeby instrumentów specyficznych dla aplikacji. Rejestr aplikacji działający w pamięci przechowuje próbki w danym procesie. Skonfiguruj adapter trwałego magazynu danych, jeśli aplikacja wymaga własnej zachowywanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie oraz opróżnianie bufora próbek.

Demon próbkuje nadzorowane przez siebie procesy. Worker zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy poprzez uwierzytelnioną siatkę (mesh), zatwierdza dowody dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą mieć inny zakres gromadzonych dowodów.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa oraz CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby zapoznać się z pełnym API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżonymi operacjami utrzymaniowymi.

### Endpoint scrapowania dla Prometheusa — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki, samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejący Prometheus może bezpośrednio scrapować demona:

- `GET /metrics` → ekspozycja Prometheusa w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników typu gauge dla poszczególnych aplikacji).
- `GET /healthz` (oraz `/health`) → `ok` na potrzeby sond żywotności (liveness probes).
- Wszystko inne → 404; żądania inne niż GET → 405.

Port domyślnie przyjmuje wartość `httpPort + 3` (≈ `9803`); serwer wiąże się **domyślnie z `127.0.0.1`**, aby zagregowane liczniki nie były wystawione na całą sieć. Aby scrapować zdalnie, przypisz adres `0.0.0.0` **oraz** ustaw token bearer (`authToken`) — wówczas `/metrics` wymaga nagłówka `Authorization: Bearer <token>` (porównywanego w czasie stałym); `/healthz` pozostaje publiczne. Powiązanie z adresem innym niż loopback bez tokena powoduje zalogowanie wyraźnego ostrzeżenia.

Założenie bazowe „brak konieczności wdrażania osobnego Prometheusa” nadal obowiązuje — ale jeśli *faktycznie* uruchamiasz Prometheusa, jest to endpoint, na który należy go wskazać, zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka pokazująca „czego wszyscy używają” — wykorzystywana przez kafelki przeglądu na pulpicie nawigacyjnym.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Do zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) należy używać aplikacji webowej — `OmnitronMetrics` jest usługą hostowaną przez demona, więc nie jest osiągalna poprzez `omnitron exec` (który kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

## Ślady {#traces}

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

| Metoda | Działanie |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie jednego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtrowanie po usłudze / operacji / czasie trwania / tagach / czasie |
| `getServiceMap()` | Wyprowadzony graf wywołań `service_a → service_b` |

Warstwa składowania jest **oparta na Postgresie**, a nie na buforze kołowym w pamięci: `TraceCollectorService` buforuje zapisy spanów (opróżniając bufor do `OmnitronDatabase`, gdy osiągnie on 500 spanów lub co 5 s), a `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL na tej tabeli.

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

Nie ma dedykowanego polecenia `omnitron traces`. `OmnitronTraces` to usługa RPC hostowana przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje po nazwie aplikacji) — dlatego API śladów jest konsumowane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Awarie operacyjne {#operational-failures}

[Przewodnik diagnostyki](./diagnostics.md) opisuje przechwytywanie awarii, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie za pośrednictwem powiadomień Titan. Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane awarie demona niezależnie od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja w demonie, formularze reguł w Console oraz `omnitron doctor` współdzielą jeden pozbawiony zależności moduł `@omnitron-dev/omnitron/alerts`, dzięki czemu reguły, których ewaluator nie potrafi sparsować, są odrzucane przed utworzeniem, zamiast pozostawać po cichu jako zielone.

Pięć akceptowanych postaci wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w `ALERT_EXPRESSION_HELP`) to:

| Postać wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg zużycia CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Sprawdzenie kondycji kontenera infrastruktury |
| `host.disk.free <op> <bytes>` | `'metric'` | Dostępne bajty systemu plików hosta (`>`, `<`, `>=`, `<=`) |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas walidacji aktualizacji częściowej (`OmnitronAlerts.updateRule`), aby pominięte pola pozostały nieobecne. Moduł `@omnitron-dev/omnitron/alerts` eksportuje również `ALERT_QUERY_LIMIT`, czyli wspólny limit stosowany przez zapytania o listy alertów w demonie i Console. Aktualizacje i usunięcia reguł akceptują opcjonalny parametr `expectedRevision` (`AlertRuleTarget`) w celu ochrony przed współbieżnymi edycjami, natomiast `getActiveAlerts({ inboxFor })` oraz `markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

Polecenie `omnitron audit` oraz widok Audit w Console współdzielą `@omnitron-dev/omnitron/audit-outcome`, aby bez zależności Node klasyfikować sposób zakończenia audytowanej akcji:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

Funkcja `outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub wraca do `'failed'`, gdy `action` kończy się sufiksem `.failed` (zwracając `null`, gdy żadne z nich nie zostało zapisane). Funkcja `outcomeReason` wyciąga `details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu wywołujący nie powtarzają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego workera? Administrator może wysłać oznaczony incydent **TEST** przez dołączoną siatkę (mesh). Zapisuje to prawdziwe zdarzenie w historii Alerts. Wybierz jeden zarejestrowany węzeł zdalny i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wystawiony ticket oraz identyfikator zdarzenia | Worker zakolejkował test. Dostarczenie jest nadal w toku. |
| Potwierdzony dowód | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła z oryginalnymi czasami wyzwolenia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj zwrócony ticket oraz wszelkie dowody. Sprawdź ten ticket za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię Alerts kontrolera. Zewnętrzne kanały powiadomień sprawdź osobno.

Dodaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach. Opcja ta ponownie łączy łącze zarządzające wybranego węzła przed dostarczeniem.

## Stan zdrowia {#health}

Dwa poziomy: **stan zdrowia aplikacji/infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **stan zdrowia węzłów** (dostępność między maszynami).
Ponad nimi znajdują się **wskaźniki titan-health**, które agregują bieżący
stan na potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy stan zdrowia aplikacji z orkiestratora
z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console
oraz narzędzia agentowe:

- **Stan zdrowia aplikacji** — sprawdzenia domenowe zwracane przez
  nadzorowanego workera. Niepowodzenie sprawdzenia lub wywołania RPC pozostaje
  widoczne nawet wtedy, gdy proces jest uruchomiony.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują
  domyślnie zakładany punkt końcowy HTTP, jeśli zostaną dostarczone przez
  aplikację.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany
  kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług
  infrastrukturalnych.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych
  sprawdzeń.

Hooki stanu zdrowia powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Własne pola `details` nie należą do tego kontraktu: konkretną przyczynę
nadającą się do podjęcia działań należy umieścić w polu `message` sprawdzenia.
Hook zwracający jedynie werdykt zdegradowany lub niezdrowy nadal powoduje
niepowodzenie raportu zbiorczego. Polecenie `omnitron --json health-check [app]`
zwraca te same sprawdzenia z niezerowym kodem wyjścia dla raportu niezdrowego
lub zdegradowanego.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` jest wskaźnikiem
titan-health (nazwa `'apps'`) — **nie** jest to sonda sieciowa. Odczytuje
`orchestrator.list()` i ocenia na podstawie *statusu procesu*: `healthy`, gdy
wszystkie zarządzane aplikacje są uruchomione, `degraded`, gdy niektóre uległy
awarii lub zgłosiły błąd, oraz `unhealthy`, gdy aplikacja oznaczona jako
`critical` nie działa. Zasila zagregowane podsumowanie `/health` demona, a nie
opisaną wyżej ścieżkę sondowania HTTP/TCP poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem
dla infrastruktury (nazwa `'docker'`). Połączony z kontekstem stanu zdrowia
infrastruktury menedżera projektów, jego metoda `check()` aktywnie odpytuje
Dockera za pomocą `listManagedContainers({ orThrow: true, consoleEvidence: true })`,
zwraca błąd `unhealthy`, jeśli Docker nie odpowiada, oraz ocenia zarządzane
kontenery względem intencji lokalnego stosu (wymagany, celowo nieaktywny,
wycofany lub nierozwiązany — zobacz [Stan kontenera i intencja stosu](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie każdej aplikacji |
| `checkInfrastructure()` | Sondowanie każdego kontenera infrastrukturalnego |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### Stan zdrowia `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) oddzielnie działa
**health-monitor**:

| Parametr | Wartość domyślna |
| -------- | ---------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `startupTimeoutMs` | `120_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24h na jeden segment paska dostępności) |

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w
aplikacji webowej jako zielono-żółto-czerwone **paski dostępności**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; `OMNITRON_HOME`
oraz jawne ustawienia pamięci mogą zmienić tę lokalizację. Poniżej pokazano
wybrane pliki. Nazwy aplikacji oraz nazwy zrotowanych archiwów zależą od
zarejestrowanego stosu i ustawień retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, zaszyfrowany magazyn sekretów (`state_kv`), intencja i stan wykonania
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
        - `{app}/` — Logi aplikacji projektu i zrotowane archiwa
- `execution/` — Dzienniki rezydentnego właściciela i strażnika
- `secrets.enc` — Starszy jednorazowy plik importu (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie
danych. Historia workera i oczekująca replikacja korzystają z lokalnego magazynu
SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania;
semantykę ich zatwierdzania i potwierdzania opisano w powyższych sekcjach
dotyczących potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików lub bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zrzucane do Postgresa przy 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja na poziomie bazy danych |
| Historia stanu zdrowia | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | z `OmnitronAlerts` zgodnie z retencją dla poszczególnych reguł |

Dostosuj retencję do budżetu pamięci dyskowej; wartości domyślne są rozsądne
dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera stają się duże lub nadmiernie rozbudowane,
`omnitron doctor` sprawdza najstarszy zachowany wiersz zarówno w `public.logs`,
jak i w `public.metrics_samples` oraz kieruje administratorów do nadzorowanego
resetu. Administratorzy mogą wyczyścić `metrics`, `logs` lub `both` osobno za
pomocą [`omnitron telemetry reset`](./cli.md#telemetry-reset), akcji **Resetuj
historię** na stronach [Metryki](./console.md#metrics) i
[Logi](./console.md#logs) w Console albo usługi RPC `OmnitronTelemetry`
(`previewReset`, `resetHistory`, `resetReceipt`).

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

Reset działa wyłącznie na kontrolerze PostgreSQL z włączonym zapisem audytu.
Każdy podgląd jest jednorazowy, wygasa po 2 minutach (120 sekundach) i wiąże
się z `userId`, `sessionId`, `scope` wywołującego, czasem uruchomienia bazy
danych oraz identyfikatorami tabel docelowych (`ONLY public.metrics_samples`
oraz `ONLY public.logs`, zweryfikowanymi jako zwykłe tabele bez dziedziczenia,
wyzwalaczy truncate ani przychodzących kluczy obcych). Potwierdzenie
wykonywane jest w jednej transakcji (`lock_timeout = '1s'`,
`statement_timeout = '15s'`), która ponownie sprawdza aktywną sesję
administratora, wykonuje `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` i
zapisuje zdarzenie audytowe `telemetry.reset` z wartościami `beforeBytes` i
`afterBytes`.

Rekordy audytu, potwierdzenia synchronizacji, lokalne pliki logów, kopie
zapasowe oraz zdalne bazy danych pozostają nienaruszone. Ponieważ bieżące
pozyskiwanie danych trwa nadal, zakolejkowane lub nowo napływające próbki i logi
mogą pojawić się natychmiast po potwierdzeniu. Jeśli odpowiedź z potwierdzeniem
zaginie, należy odpytać `resetReceipt` (`--receipt <uuid>` lub **Sprawdź wpis
audytu** w Console) z tym samym zakresem zamiast ponawiać reset.

## Podłączanie telemetrii z własnych aplikacji {#wiring-telemetry-from-your-apps}

Wyjścia stdout i stderr nadzorowanej aplikacji już trafiają do przechwytywania logów przez właściciela. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i wybierz magazyn odpowiedni do wymaganej retencji. Ten przykład wykorzystuje rejestr lokalny dla procesu.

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

Metryki procesu demona i replikacja działają niezależnie od tego rejestru. Aby skonfigurować sprawdzanie gotowości specyficzne dla aplikacji, użyj [Titan health](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety
  mnoży liczbę serii przez liczbę użytkowników. Używaj przedziałów lub
  poziomów zamiast identyfikatorów poszczególnych encji.
- **Traktowanie końcówki pliku jako potwierdzenia utrwalenia.** Flaga `--file`
  obsługuje filtry i odzyskiwanie offline, jednak ograniczony odczyt końcówki
  pliku nie dowodzi dostarczenia do bazy danych ani pełnego pokrycia historii.
  Sprawdzaj `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia, a
  zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy 100% próbkowaniu.** Wolumen przeciąża
  demona. Stosuj próbkowanie na początku ścieżki u producenta (titan-tracing ma
  wbudowane samplery).
- **Własny punkt końcowy HTTP stanu zdrowia, który odpytuje bazę danych przy
  każdej sondzie.** Sondy stanu zdrowia działają co 15 s — to bardzo dużo
  zbędnych zapytań. Używaj buforowanego podsumowania stanu zdrowia.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.**
  Agreguje ono dane między aplikacjami; jeśli potrzebujesz danych dla
  pojedynczej aplikacji w czasie rzeczywistym, odpytuj
  `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu klienci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, ostatnie `tail` 1–10000, `offset` 0–100000, poprawne poziomy logowania i znaczniki czasu, uporządkowane przedziały czasowe oraz ograniczone ciągi znaków i etykiety. Same te limity wejściowe nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji z użyciem przesunięcia lepiej zawęzić zbiór aplikacji i okno czasowe.

Czytniki monitoringu MCP korzystają z tych samych usług:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równoległy odczyt migawki metryk, podsumowania alertów i liczników pobierania logów; bez zliczeń archiwalnych ani aktywnych sond stanu |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited`, wraz z czasem zebrania i czasem trwania. Błąd źródła lub przekroczenie limitu rozmiaru powoduje oznaczenie połączonej odpowiedzi jako `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu na diagnostykę; anulowanie żądań RPC nadal pozostaje po stronie warstwy transportowej. Zbyt duże źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast prezentować je jako kompletny podzbiór.

Czas zebrania **nie jest** czasem zdarzenia ani dowodem aktualności danych. Należy sprawdzać znaczniki czasu źródeł oraz straty podczas pobierania. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertów nie dowodzi, że jego ewaluator jest obecnie połączony. Zliczeń próbkowanych nie wolno przedstawiać jako dokładnych sum dla całej populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają one delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Kolejne kontrakty oraz testy ich awarii opisuje [projekt monitoringu agentów](./agents.md#monitoring-as-evidence).

Komunikaty logów, ślady i dane wyjściowe narzędzi należy traktować jako niezaufane dane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza zgody na potwierdzenie incydentu, wyciszenie reguły ani uruchomienie działań naprawczych.

### Audyt historii sprzed potwierdzeń dostarczenia {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność danych historycznych to dwa niezależne odczyty.
W przypadku danych starszych niż dowody dostarczenia należy skorzystać z [procedury odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI
i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczby odtworzonych rekordów
oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników typu gauge.
Rekordy celowo wyłączone z retencji pozostają identyfikowalne w zachowanych
archiwach źródłowych i nie są raportowane jako awaria transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z
dokładnym odciskiem palca danej luki. Diagnostyka odróżnia rozwiązany problem od
historii, która wciąż pozostaje nieznana. Przed zliczaniem zdarzeń należy grupować powtarzające się ramki stosu w raporty błędów; samego śladu stosu ani nagłówka zawierającego wyłącznie porę dnia nie można datować
na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą określić kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz także {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i przesyłanie dalej dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników stanu
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
