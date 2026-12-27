---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "1ee6f375fafaf858"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady (traces) oraz sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępność poszczególnych sygnałów zależy od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Działający demon nie oznacza automatycznie pełnej instrumentacji. Podstawowa konfiguracja nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, aby było wiadomo, które
ustawienie zmienić i który magazyn zbadać, gdy coś przestanie działać
poprawnie.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn danych | Udostępnianie |
| ------ | ---------- | -------------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan oraz `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i outbox na workerach | CLI i Konsola odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowany zapis | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | okno kroczące w magazynie stanu / historii węzłów | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instaluje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, zanim dane wyjściowe trafią do magazynu. Strumienie stdout i stderr z różnych instancji procesów są składane osobno. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu pamięci masowej Omnitron. Korzystają one z SQLite WAL z ustawieniem `synchronous=FULL` i prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Do niepotwierdzonych logów nie stosuje się usuwania od najstarszych (oldest-first eviction). Odzyskiwanie weryfikuje uruchomienie hosta oraz tożsamość startową procesu zapisującego, a nie tylko jego PID. Okresowo wraca do niedokończonych rekordów, więc poprzedni backend, który ulegnie awarii po przekazaniu (handoff), nie pozostawi ich osieroconych aż do kolejnego restartu. Jeśli czasu życia pierwotnego procesu zapisującego nie da się zweryfikować, bajty te pozostają w stanie oczekującym z jawnym komunikatem diagnostycznym; nie są finalizowane, dopóki proces zapisujący może je nadal składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia procesu przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość starsza/UTC nie dowodzi zakończenia procesu zapisującego. Jego niedokończone bajty pozostają oczekujące do momentu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli przechwytywanie nie może zapisać danych do swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu otaczającej transakcji. Potwierdzenie PostgreSQL wymaga ustawień `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz logowanej tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` lub dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego i skrzynka nadawcza replikacji (outbox) współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca treść pod istniejącym identyfikatorem jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i skrzynki nadawczej korzystają z ograniczonego formatera diagnostycznego Titan, w tym z bazowych błędów połączenia obiektu `AggregateError` z pustym komunikatem. Powszechne formy danych uwierzytelniających są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie i zachowuje te same rekordy do późniejszego ponowienia; nie zapętla się natychmiast podczas potwierdzania przez właściciela ani zamykania. Status pozyskiwania w CLI i Console korzystają z tego samego odczytu i pokazują osobno błędy pozyskiwania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal jest błędem, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własne potwierdzenie. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz oryginalny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; potwierdzone częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem operacji dopisywania. Retencja plików może usuwać potwierdzone historyczne archiwa zgodnie z `maxSize`/`maxFiles`; nie usuwa oczekujących rekordów dostarczania.

### Czas i komunikaty wieloliniowe {#time-and-multiline-messages}

- Komunikat ustrukturyzowany zachowuje przekazany znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu przetrwa również w metadanych przechwytywania. Porządkowanie nigdy nie generuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są niezależne od czasu zdarzenia.
- Komunikaty nieustrukturyzowane zawierają czas pierwszego odczytu z potoku po stronie procesu nadrzędnego. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu wskazują czas `reported`, `captured`, `inferred` lub starszy `observed`.
- Linie JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły nieustrukturyzowany strumień stderr są składane dla każdego procesu/strumienia aż do następnej ustrukturyzowanej granicy lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; używaj ustrukturyzowanego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wieloliniowy trafia do dziennika, zanim zostanie uznany za zaakceptowany. Przerwane działanie właściciela pozostawia te bajty gotowe do odzyskania. Fizyczne linie powyżej 256 KiB wykorzystują powiązane fragmenty; zbyt duże rekordy wieloliniowe zachowują referencję kontynuacji. Granice fragmentów są jawnymi metadanymi, a nie odrzuconym tekstem.
- Sformatowane nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne dane wyjściowe bez daty pozostają niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Samodzielne aplikacje zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy błędów (`error`) i błędów krytycznych (`fatal`) trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne pozostają następujące: `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają `observability.logging`.

Natywne strażniki wejściowe obejmują importy oraz inicjalizację przed udostępnieniem Titan. Synchronicznie zgłaszają jeden ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem na stderr oraz zachowują prywatny plik źródłowy w katalogu `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako dowód; awaria pamięci masowej nadal może pozostawić stderr jako jedyne dostępne miejsce docelowe.

Ogon w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczenie oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie dowodzi, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy limit czasu, konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie przetwarzania kończy się przed zamknięciem dziennika; kolejny rekord jest odraczany po wygaśnięciu limitu. Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O systemu operacyjnego. Odroczone rekordy oraz intencje dopisywania pozostają w SQLite i są odtwarzane po kolejnym uruchomieniu z tymi samymi identyfikatorami i offsetami. Współbieżni wywołujący zwalniania zasobów oczekują na to samo zakończenie. Zapobiega to sytuacji, w której duża kolejka plików pochodnych bezterminowo wstrzymuje potwierdzenie zamknięcia właściciela; nie odrzuca to ani nie potwierdza niezapisanych rekordów. Jawne wywołanie `flush()` poza zamykaniem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydujący właściciel wykonania jest właścicielem pul workerów nawet wtedy, gdy backend jest zastępowany. Jego ustrukturyzowany stdout zawiera przyczyny zastąpienia workerów (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania w przypadku nadpisania). Programowe generowanie jednostek może ustawić osobny `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucające dane, ścieżki względne oraz zawierające znaki sterujące są odrzucane. Wygenerowane jednostki systemd jawnie kierują oba strumienie do dziennika:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji i jego polityki retencji. Zastosuj do nich retencję dziennika hosta lub rotację plików. Edycja zainstalowanej jednostki nie podłącza ponownie deskryptorów plików uruchomionego procesu. Przejrzyj starą i nową definicję, zachowaj oryginalne środowisko uruchomieniowe oraz prywatną konfigurację i zaplanuj kontrolowany restart właściciela; powoduje on restart aplikacji właściciela. Przekazanie samego backendu pozostawia logowanie właściciela bez zmian. Rekordów odrzuconych już przez starszą jednostkę nie można odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie i zwracanie wpisów (uwaga: filtr pełnotekstowy to `search`, a nie `grep`; stronicowanie za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w porządku chronologicznym — odpytuj okresowo w celu śledzenia w czasie zbliżonym do rzeczywistego |
| `getLogStats()` | Dokładna liczba zapisanych wpisów oraz zakres archiwum; zapytanie analityczne, a nie cykliczne sprawdzanie kondycji |
| `getIngestionStats()` | Możliwości przechwytywania, trwałe oczekujące rekordy/bajty, błędy właściciela, ostatnie potwierdzone zatwierdzenie w DB i ostatni błąd zapisu; tanie w odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do odpytywania (polling), a nie subskrypcja push. Parametr `since` uwzględnia granicę swojego znacznika czasu; deduplikuj według identyfikatora wiersza. Odpowiedź jest ograniczona przez `tail`, więc użyj `queryLogs`, aby przejrzeć pełne okna historyczne lub skoki ruchu większe niż bieżący ogon.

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

Widok **Logs** w Console oraz `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zmienia lokalnego licznika pozyskiwania w dowód ze zdalnego węzła. Sprawdź diagnostykę replikacji węzła dla zdalnej ścieżki dostarczania.

`lastCommitAt` to udane zatwierdzenie w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty wciąż w trakcie łączenia. `ownerPending` to zaobserwowana kolejka zaległości właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają awarię; zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego kolektora, a nie dowód, że historyczne dane nigdy nie zostały utracone.

`capture: legacy-owner` jawnie oznacza, że uruchomiony właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego starego przycinania, ulotnej kolejki zdarzeń ani brakujących znaczników czasu z potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć pasującą parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciela i backendu, konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite wykonywane na żywo (online backups). Przygotuj kandydata i wersję do wycofania z tym samym domknięciem zależności. Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe (bootstrap) w izolowanych procesach za pomocą kandydata, rzeczywistego pliku wykonywalnego Node na hoście i argumentów preload oraz katalogu roboczego demona. Samo sprawdzenie importu pakietu nie weryfikuje ładowania w procesie potomnym. Mechanizmy preload frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widziany przez definicje aplikacji. Opróżnij aplikacje w sposób kontrolowany (gracefully), zatrzymaj obu nadzorców, zastąp właściciela i backend jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz i stan obserwowania (watch state). Restart właściciela nie może przenieść istniejących potoków ani wątków roboczych; wymaga kontrolowanego okna serwisowego aplikacji, nawet jeśli zwykłe przekazania backendu przebiegają bezprzerwowo.

Zaakceptuj przejście dopiero po tym, gdy CLI i Console zgłoszą trwałe przechwytywanie, baza danych ma potwierdzone zatwierdzenie, brak błędów właściciela/dziennika, a oczekujące rekordy są potwierdzone. Zweryfikuj stan działania aplikacji, postęp RPC i replikacji oraz niezmienne tożsamości eksperymentów jako osobne sprawdzenia. Sam działający proces nie jest wystarczający. Wycofanie zmian przywraca zapisaną parę wydań oraz konfigurację nadzoru, zachowując wszystkie bieżące dane i dzienniki dostarczania; nie przywracaj starej migawki bazy danych na nowsze zapisy. Historyczne rekordy pozbawione pierwotnego dowodu przechwytywania zachowują to ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez zmianę etykiet.

Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwytywania, proces, strumień, sekwencję, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON z CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` pozostaje liczbą milisekund od początku epoki dla zachowania zgodności; użyj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z węzłów roboczych trafiają do lokalnej historii oraz skrzynki nadawczej replikacji w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI i Console odczytują tę samą diagnostykę magazynu danych. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL dostarczanych przez Titan: PostgreSQL na węzłach głównych oraz SQLite na zaktualizowanych demonach podrzędnych. Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik stanu `metrics-storage` odnoszą się do tego samego magazynu danych. Nie utrzymuje się drugiej tabeli metryk przeznaczonej wyłącznie do zapisu.

- Lokalne wywołanie zbierania danych kolejkuje pomiar. `flush()` potwierdza, że wybrany magazyn danych zakończył zakolejkowane zapisy; `recordDurable()` zwraca potwierdzenie trwałego zatwierdzenia lub odrzuca operację.
- Węzeł podrzędny zatwierdza każdą metrykę oraz odpowiadający jej wpis w skrzynce nadawczej replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa podmianę demona oraz ponowne nawiązanie połączenia z bazą danych.
- Węzeł główny atomowo zatwierdza odebraną metrykę i wynik `sync_ingested`. Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie zwraca istniejący wynik bez podwójnego zapisu metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane podczas transportu. Bieżący rejestr Prometheus jest aktualizowany po zatwierdzeniu i nie pełni roli bazy danych historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie Metrics w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą `metricsStorageReading(status, now?)` z pakietu `@omnitron-dev/omnitron/metrics-storage-reading`, zwracając `{ severity, summary, detail }`. Funkcja ta rozróżnia magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL) oraz znane utraty danych. Liczniki zbierania i zapisu opisują bieżącą instancję MetricsService, włączając potwierdzone ponowienia. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody realizacji; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC ani pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy Titan za pośrednictwem istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku rezydującego backendu przygotuj i zastosuj zweryfikowaną addytywną zmianę schematu przed przekazaniem ruchu; zachowaj jego dokładne środowisko wykonawcze wycofania i potwierdzenie. Nie uruchamiaj migracji w dół, aby wycofać backend. Aktualizacje węzłów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny. Aktualizacja nie może ich poświadczyć. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; flaga `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI wyświetlają późniejszą weryfikację lub odtworzenie oddzielnie; zobacz [ograniczenia uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła głównego natychmiast poprawia potwierdzanie dla nowych dostaw; źródłowy producent odpytujący przechodzi na atomową skrzynkę nadawczą dopiero po zaktualizowaniu własnego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako utrwalone. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Przykładowo, `historyMaxAge: '24h'` przechowuje dane z jednego dnia. Starsze numeryczne pole `monitoring.metrics.retention` nie steruje historią w SQL. Czyszczenie historii wykresów oraz czyszczenie dostarczonych wpisów replikacji to oddzielne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać szczegóły trwałych wywołań, ustawień bazy danych, budżetów zapytań i opcjonalnych adapterów magazynu danych.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz demona mostek, który:

- Udostępnia usługę `MetricsService` współdzieloną przez usługi demona.
- Wysyła wewnętrzne metryki demona (liczbę wywołań RPC, zdarzenia nadzoru nad aplikacjami, wyniki uzgadniania infrastruktury) do magazynu danych z tą samą częstotliwością co metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona obok serii przypisanych do poszczególnych aplikacji.

### Metryki aplikacji i replikacja z węzłów roboczych {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule` dla instrumentów specyficznych dla aplikacji. Rejestr aplikacji działający w pamięci przechowuje próbki w ramach tego procesu. Skonfiguruj trwały adapter magazynu danych, gdy aplikacja wymaga własnej zachowywanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie oraz opróżnianie buforów próbek.

Demon próbkuje nadzorowane przez siebie procesy. Węzeł roboczy zapisuje próbki oraz wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą mieć inny zakres rejestrowanych dowodów.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa oraz CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżone operacje konserwacyjne.

### Punkt końcowy scrapowania dla Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki, samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejący Prometheus może bezpośrednio pobierać metryki z demona:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników typu gauge dla poszczególnych aplikacji).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności.
- Wszystkie pozostałe żądania → 404; metody inne niż GET → 405.

Port domyślnie przyjmuje wartość `httpPort + 3` (≈ `9803`); serwer domyślnie nasłuchuje na **`127.0.0.1`**, aby zagregowane liczniki nie były wystawione w całej sieci. Aby pobierać metryki zdalnie, przypisz adres `0.0.0.0` **oraz** ustaw token typu bearer (`authToken`) — punkt `/metrics` wymaga wtedy nagłówka `Authorization: Bearer <token>` (porównywanego w czasie stałym); `/healthz` pozostaje publiczny. Nasłuchiwanie na interfejsie innym niż loopback bez tokenu zapisuje wyraźne ostrzeżenie w logach.

Podstawowe założenie „brak konieczności wdrażania osobnego serwera Prometheus” nadal obowiązuje — jeśli jednak *uruchamiasz* Prometheus, jest to punkt końcowy, na który należy go skierować zamiast ścieżki odczytu RPC.

### Zagregowane metryki — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

`OmnitronDaemon.getMetrics({name?})` zwraca:

```typescript
interface AggregatedMetricsDto {
  timestamp: number;
  apps: Record<string, {
    cpu:        number;
    memory:     number;
    requests?:  number;
    errors?:    number;
    latency?:   { p50, p95, p99, mean };
  }>;
  totals: {
    cpu:    number;
    memory: number;
  };
}
```

Jest to kanoniczna migawka „kto ile zużywa” — wykorzystywana przez kafelki przeglądu na pulpicie.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Do zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) używaj aplikacji webowej — `OmnitronMetrics` to usługa hostowana przez demona, więc nie jest osiągalna przez `omnitron exec` (które kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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

| Metoda | Działanie |
| ------ | ------ |
| `ingestSpan(span)` | Wysłanie jednego spana |
| `ingestBatch({spans})` | Wysłanie wielu spanów naraz |
| `getTrace({traceId})` | Pobranie jednego śladu (wszystkich jego spanów) |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyznaczony graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na PostgreSQL**, a nie na buforze pierścieniowym w pamięci: `TraceCollectorService` buforuje zapisy spanów (zrzucając je do `OmnitronDatabase` po osiągnięciu 500 spanów lub co 5 s), a `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL na tej tabeli.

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

Nie ma dedykowanego polecenia `omnitron traces`. `OmnitronTraces` jest usługą RPC hostowaną przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje po nazwie aplikacji) — dlatego API śladów jest wykorzystywane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Błędy operacyjne {#operational-failures}

[Przewodnik po diagnostyce](./diagnostics.md) opisuje przechwytywanie błędów, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień za pośrednictwem Titan. Wskaźnik środowiska wykonawczego zgłasza nierozwiązane błędy demona niezależnie od stanu procesów aplikacji oraz infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja po stronie demona, formularze reguł w Console oraz `omnitron doctor` współdzielą jeden pozbawiony zależności moduł `@omnitron-dev/omnitron/alerts`, dzięki czemu reguły, których ewaluator nie potrafi sparsować, są odrzucane jeszcze przed utworzeniem, zamiast po cichu pozostawać w stanie pozytywnym.

Pięć akceptowanych postaci wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w `ALERT_EXPRESSION_HELP`) to:

| Postać wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzanie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg użycia CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Sprawdzanie stanu kontenera infrastruktury |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas walidacji aktualizacji częściowej (`OmnitronAlerts.updateRule`), aby pominięte pola pozostały nieobecne.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

Polecenie `omnitron audit` oraz widok Audit w Console współdzielą pakiet `@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia audytowanej operacji bez zależności od środowiska Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub awaryjnie przyjmuje `'failed'`, gdy `action` kończy się na `.failed` (zwracając `null`, gdy żadne z nich nie zostało zapisane). `outcomeReason` wyodrębnia `details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu wywołujący nie powtarzają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego węzła roboczego? Administrator może wysłać incydent oznaczony jako **TEST** przez zarejestrowaną sieć mesh. Zapisuje to rzeczywiste zdarzenie w historii Alerts. Wybierz jeden zarejestrowany zdalny węzeł i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany bilet i identyfikator zdarzenia | Węzeł roboczy zakolejkował test. Dostarczanie nadal oczekuje na realizację. |
| Potwierdzone dowody realizacji | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis historii | Test pojawia się w ostatnich wpisach Alerts kontrolera dla tego węzła, z oryginalnymi czasami uruchomienia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli przekroczy limit czasu, zachowaj zwrócony bilet oraz wszelkie dowody. Sprawdź ten bilet za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię Alerts kontrolera. Zewnętrzne kanały powiadomień sprawdź oddzielnie.

Dodawaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach. Ta opcja ponownie zestawia łącze zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji i infrastruktury** (sondy na żądanie przez `OmnitronHealth`) oraz **kondycja węzłów** (dostępność między maszynami). Ponad nimi działają **wskaźniki titan-health**, które agregują bieżący stan na potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, udostępniany jako `OmnitronHealth`) łączy kondycję aplikacji z orkiestratora z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console oraz narzędzia agentowe:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowanego workera. Nieudane sprawdzenie lub nieudane wywołanie RPC pozostaje widoczne nawet wtedy, gdy proces jest online.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują domyślny punkt końcowy HTTP, jeśli aplikacja je dostarcza.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany jest kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług infrastruktury.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`. Niestandardowe pola `details` nie należą do tego kontraktu: konkretną przyczynę należy umieścić w polu `message` danego sprawdzenia. Hook zwracający wyłącznie werdykt `degraded` lub `unhealthy` nadal powoduje niepowodzenie zbiorczego raportu. Polecenie `omnitron --json health-check [app]` zwraca te same sprawdzenia z niezerowym kodem wyjścia dla raportu w stanie `unhealthy` lub `degraded`.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` to wskaźnik titan-health (o nazwie `'apps'`) — **nie** sonda sieciowa. Odczytuje `orchestrator.list()` i ocenia kondycję według *statusu procesu*: `healthy`, gdy wszystkie zarządzane aplikacje są online, `degraded`, gdy część uległa awarii lub zgłosiła błąd, oraz `unhealthy`, gdy aplikacja oznaczona jako `critical` nie działa. Zasila zagregowane podsumowanie `/health` demona, a nie opisaną wyżej ścieżkę sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem dla infrastruktury (o nazwie `'docker'`). Odczytuje `InfrastructureService.getState()` i agreguje raportowane dla nadzorowanych kontenerów pola `status` oraz `health` — sam nie wykonuje sprawdzeń Docker healthcheck ani nie przełącza się na sondę TCP, lecz zwraca buforowany stan usługi infrastruktury.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie wszystkich aplikacji |
| `checkInfrastructure()` | Sondowanie wszystkich kontenerów infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) osobno działa **health-monitor**:

| Parametr | Wartość domyślna |
| --------- | ---------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h na segment paska dostępności) |

Historia poszczególnych węzłów jest przechowywana przez 90 dni i prezentowana w aplikacji webowej jako zielono-żółto-czerwone **paski dostępności**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania jest `~/.omnitron/`; zmienna `OMNITRON_HOME` oraz jawne ustawienia magazynu mogą zmienić tę lokalizację. Wybrane pliki pokazano poniżej. Nazwy aplikacji i nazwy zrotowanych archiwów zależą od zarejestrowanego stosu oraz ustawień retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, intencje wykonania i stan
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
- `execution/` — Dzienniki rezydującego właściciela wykonania i guardiana
- `secrets.enc` — Zaszyfrowane sekrety dostawcy plikowego
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie danych. Historia workera oraz oczekująca replikacja korzystają z lokalnej bazy SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania; semantykę ich zatwierdzania i potwierdzania opisano we wcześniejszych sekcjach dotyczących potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | Zapisywane do Postgresa przy 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja na poziomie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | Z `OmnitronAlerts` zgodnie z retencją dla poszczególnych reguł |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są rozsądne dla małych i średnich flot.

## Podłączanie telemetrii z własnych aplikacji {#wiring-telemetry-from-your-apps}

Wyjścia `stdout` i `stderr` nadzorowanej aplikacji trafiają już do mechanizmu przechwytywania logów właściciela wykonania. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i wybierz magazyn odpowiedni do wymaganej retencji. Poniższy przykład używa lokalnego rejestru w ramach procesu.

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

Metryki procesu demona oraz replikacja działają niezależnie od tego rejestru. Aby skonfigurować sprawdzenia gotowości specyficzne dla aplikacji, zobacz konfigurację [kondycji w Titan](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety mnoży liczbę szeregów czasowych przez liczbę użytkowników. Stosuj przedziały lub poziomy zamiast identyfikatorów poszczególnych encji.
- **Traktowanie podglądu końca pliku jako potwierdzenia utrwalenia.** Flaga `--file` obsługuje filtry i odzyskiwanie w trybie offline, ale ograniczony wycinek końca pliku nie dowodzi dostarczenia do bazy danych ani kompletności historii. Sprawdź `logs --status` oraz żądane okno czasowe historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia, a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądnym punktem wyjścia.
- **Śledzenie każdego spana ze 100% próbkowaniem.** Wolumen danych przeciąża demona. Stosuj próbkowanie na początku ścieżki po stronie producenta (`titan-tracing` ma wbudowane próbniki).
- **Własny punkt końcowy HTTP sprawdzający kondycję, który odpytuje bazę danych przy każdej sondzie.** Sondy kondycji działają co 15 s — to bardzo dużo zbędnych zapytań. Używaj buforowanego podsumowania kondycji.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono dane między aplikacjami; jeśli potrzebujesz danych dla pojedynczej aplikacji w czasie rzeczywistym, odpytuj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu konsumenci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, bieżący `tail` 1–10000, `offset` 0–100000, poprawne poziomy logowania i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone ciągi znaków i etykiety. Te ograniczenia wejściowe same w sobie nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji z użyciem `offset` preferuj wąski wybór aplikacji i okna czasowego.

Czytniki monitoringu MCP ponownie wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Migawka metryk, podsumowanie alertów i liczniki przyjmowania logów równolegle; bez zliczania archiwów ani aktywnych sond kondycji |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnie wyzwalanych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited`, wraz z czasem zebrania i czasem trwania. Zakończone błędem lub przekraczające rozmiar źródło sprawia, że połączona odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB i pięciosekundowy limit czasu diagnostycznego; za anulowanie RPC nadal odpowiada warstwa transportowa. Źródło przekraczające rozmiar jest wstrzymywane wraz z prośbą o zawężenie zakresu, zamiast prezentowania go jako kompletnego podzbioru.

Czas zebrania danych **nie jest** czasem zdarzenia ani dowodem aktualności. Sprawdzaj znaczniki czasu źródeł oraz straty przy przyjmowaniu danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertów nie dowodzi, że jego ewaluator jest obecnie połączony. Próbkowanych zliczeń nie wolno przedstawiać jako dokładnych sum populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Te kolejne kontrakty i ich testy awarii określa [projekt monitoringu agentowego](./agents.md#monitoring-as-evidence).

Traktuj komunikaty logów, ślady oraz wyjście narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzenia incydentu, wyciszenia reguły ani uruchomienia działań naprawczych.

### Audyt historii sprzed potwierdzeń dostarczenia {#auditing-history-before-receipts}

Bieżąca kondycja replikacji i kompletność historii to dwa osobne odczyty. Dla danych sprzed powstania dowodów dostarczenia użyj [procedury odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczby odtworzeń oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników typu gauge. Rekordy znajdujące się celowo poza okresem retencji pozostają identyfikowalne w swoich zachowanych archiwach źródłowych; nie są raportowane jako awaria transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z dokładnym odciskiem danej luki. Diagnostyka odróżnia rozwiązane ustalenie od historii nadal nieznanej. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów; zwykłego zrzutu stosu ani nagłówka zawierającego wyłącznie godzinę nie da się wydatować na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą określić kontekst, ale same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i przekazywanie dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — gdzie znajdują się te potoki
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
