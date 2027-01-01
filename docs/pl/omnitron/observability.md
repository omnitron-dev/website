---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "a427b6977d7e6e9b"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady oraz sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanej pamięci masowej. Działający demon nie oznacza pełnej instrumentacji. Podstawowa konfiguracja nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od końca do końca, dzięki czemu wiesz,
który parametr zmienić i którą pamięć masową sprawdzić, gdy coś
pójdzie nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Przechowywanie | Udostępnianie |
| ------ | ---------- | -------------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, pamięć masowa Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i skrzynka nadawcza (outbox) na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowane zapisy | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | okno kroczące w state-store / historii węzła | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM konfiguruje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, aby wyjście trafiło do pamięci masowej. Stdout i stderr z różnych instancji procesów są składane oddzielnie. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalnymi plikami dostarczania są `data/application-logs.sqlite` i `data/backend-logs.sqlite` w skonfigurowanym katalogu pamięci masowej Omnitron. Wykorzystują one SQLite WAL z `synchronous=FULL` i prywatnymi uprawnieniami. Oczekujące komunikaty oraz sfinalizowane rekordy przetrwają podmianę procesu. Dla niepotwierdzonych logów nie jest stosowane usuwanie od najstarszych. Mechanizm odzyskiwania sprawdza rozruch hosta oraz tożsamość startową procesu piszącego, a nie tylko jego PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który ulegnie awarii po przekazaniu (handoff), nie pozostawia ich osieroconych do kolejnego restartu. Jeśli czasu życia pierwotnego procesu piszącego nie da się zweryfikować, bajty te pozostają w stanie oczekiwania z jawnym komunikatem diagnostycznym; nie są finalizowane, dopóki proces piszący może nadal je składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość starszego typu i UTC nie dowodzi, że proces piszący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do momentu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli mechanizm przechwytywania nie może zapisać danych do swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: ciśnienie wsteczne (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź z bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz rejestrowanej (logged) tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` albo dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego i skrzynka nadawcza replikacji współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych oraz skrzynki nadawczej korzystają z ograniczonego formatera diagnostycznego Titan, uwzględniając bazowe błędy połączenia z obiektu `AggregateError` o pustym komunikacie. Typowe formy poświadczeń są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie bufora (drain) i zachowuje te same rekordy do późniejszego ponowienia; nie wpada w natychmiastową pętlę podczas potwierdzania przez właściciela ani przy zamykaniu systemu. Status przyjmowania danych (ingestion) w CLI oraz Console korzystają z tego samego odczytu i pokazują osobno błędy przyjmowania, lokalnego dziennika oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal jest traktowany jako awaria, z jawną informacją o braku dostępnych szczegółów.

Projekcja do plików ma własne potwierdzanie. Przed dopisaniem danych dziennik rejestruje tożsamość pliku i pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; potwierdzone częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują zapis diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa jednak oczekujących rekordów dostarczania.

### Czas i komunikaty wieloliniowe {#time-and-multiline-messages}

- Komunikat strukturalny zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; pierwotny znacznik czasu również jest zachowywany w metadanych przechwytywania. Porządkowanie nigdy nie generuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są oddzielne od czasu zdarzenia.
- Komunikaty niestrukturalne noszą czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu określają czas jako `reported`, `captured`, `inferred` lub starszy `observed`.
- Linie JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły niestrukturalny stderr są składane per proces/strumień aż do kolejnej granicy strukturalnej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu wyznaczania granic komunikatów; używaj strukturalnego JSON-a rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wieloliniowy trafia do dziennika, zanim zostanie uznany za zaakceptowany. Przerwanie pracy właściciela pozostawia te bajty w stanie umożliwiającym odzyskanie. Fizyczne linie powyżej 256 KiB wykorzystują powiązane fragmenty; zbyt duże rekordy wieloliniowe zachowują referencję kontynuacji. Granice fragmentów są jawnymi metadanymi, a nie odrzucanym tekstem.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Samodzielne aplikacje zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Domyślne wartości pozostają: `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania per aplikacja wykorzystują `observability.logging`.

Natywne strażniki wejściowe obejmują importy oraz inicjalizację zanim Titan stanie się dostępny. Synchronicznie raportują one pojedynczą awarię strukturalną z czasem UTC, identyfikatorem, komponentem i stosem na stderr oraz zachowują prywatny plik źródłowy w `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Zachowuj te pliki źródłowe jako materiał dowodowy; awaria pamięci masowej wciąż może sprawić, że stderr pozostanie jedynym dostępnym miejscem zapisu.

Bufor końcowych wpisów w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczanie oraz rotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie świadczy o tym, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet,
konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie zapisu
kończy się przed zamknięciem dziennika; kolejny rekord zostaje odroczony po wygaśnięciu
budżetu. Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O
systemu operacyjnego. Odroczone rekordy oraz intencje dopisania pozostają w SQLite i są odtwarzane po
kolejnym starcie z tymi samymi identyfikatorami i offsetami. Współbieżne wywołania zamykania oczekują na to
samo zakończenie. Zapobiega to sytuacji, w której duża kolejka plików pochodnych w nieskończoność
wstrzymuje potwierdzenie zamknięcia właściciela; nie odrzuca to ani nie potwierdza niezapisanych
rekordów. Jawne wywołanie `flush()` poza zamykaniem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydujący właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend zostaje zastąpiony. Jego ustrukturyzowany strumień stdout zawiera powody wymiany workerów (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowanie wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Generowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a opiekun backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został nadpisany). Programowe generowanie jednostek może ustawić osobny `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucane, względne oraz zawierające znaki sterujące są odrzucane. Generowane jednostki systemd jawnie kierują oba strumienie do dziennika:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji i jego polityki retencji. Zastosuj do nich retencję dziennika hosta lub rotację plików. Edycja zainstalowanej jednostki nie podłącza na nowo deskryptorów plików działającego procesu. Przejrzyj starą i nową definicję, zachowaj oryginalną konfigurację środowiska uruchomieniowego oraz prywatną, a następnie zaplanuj kontrolowany restart właściciela — spowoduje on restart jego aplikacji. Przekazanie dotyczące wyłącznie backendu pozostawia logowanie właściciela bez zmian. Rekordów odrzuconych już przez starszą jednostkę nie da się odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtr pełnotekstowy to `search`, nie `grep`; stronicowanie przez `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w porządku chronologicznym — odpytuj okresowo, aby śledzić logi niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładne liczby zapisanych wpisów i zakres archiwum; zapytanie analityczne, a nie okresowy test kondycji |
| `getIngestionStats()` | Możliwości przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatnie potwierdzone zatwierdzenie w DB i ostatni błąd zapisu; tanie w odpytywaniu |

`streamLogs` jest wywołaniem „ostatnich wpisów” przyjaznym dla odpytywania (polling), a nie subskrypcją push. Parametr `since` obejmuje granicę swojego znacznika czasu; deduplikuj wyniki po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego używaj `queryLogs` do przeglądania pełnych okien historycznych lub skoków ruchu większych niż bieżący ogon logów.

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

Widok **Logs** w Console oraz `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Lokalne pliki stdout/stderr uruchomienia można również odczytać za pomocą `OmnitronLogs.readLocalLaunchLogs(...)`. Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zmienia lokalnego licznika pozyskiwania (ingestion) w dowód dotyczący zdalnego węzła. Aby zbadać zdalną ścieżkę dostarczania, sprawdź diagnostykę replikacji węzła.

`lastCommitAt` oznacza udane zatwierdzenie w bazie danych, a nie znacznik czasu najnowszego zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty będące w trakcie scalania. `ownerPending` to zaobserwowana kolejka zaległości właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają przyczynę awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego dawnego obcinania danych, ulotnej kolejki zdarzeń ani brakujących znaczników czasu potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania (rollback): przywróć pasującą parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciela i backendu, konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite online. Przygotuj wersję kandydującą i wersję do wycofania z tym samym domknięciem zależności. Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe w izolowanych procesach, używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście i argumentów preload oraz katalogu roboczego demona. Samo sprawdzenie importu pakietu nie testuje ładowania procesów potomnych. Preloady frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widziany przez definicje aplikacji.
Łagodnie opróżnij ruch aplikacji, zatrzymaj obu nadzorców, zastąp właściciela i backend jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwacji (watch state). Restart właściciela nie potrafi przenieść istniejących potoków i wątków workerów; wymaga kontrolowanego okna serwisowego dla aplikacji nawet wtedy, gdy zwykłe przekazania backendu przebiegają bezprzerwowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI oraz Console zgłoszą trwałe przechwytywanie, baza danych będzie miała potwierdzone zatwierdzenie, nie wystąpią błędy właściciela ani dziennika, a oczekujące rekordy zostaną potwierdzone. Zweryfikuj kondycję aplikacji, postęp RPC/replikacji oraz niezmienne tożsamości eksperymentów jako osobne kontrole. Sam działający proces nie wystarcza. Wycofanie zmian (rollback) przywraca zapisaną parę wydań i konfigurację nadzoru, zachowując wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych zapisów starym migawkowym obrazem bazy danych. Rekordy historyczne pozbawione pierwotnych dowodów przechwytywania zachowują to ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez zmianę etykiet.

Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwycenia, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON w CLI zawiera te same metadane. `LogEntryDto.timestamp` ze względu na kompatybilność pozostaje liczbą milisekund od początku epoki; użyj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z węzłów roboczych (workerów) trafiają do lokalnej historii oraz bufora wychodzącego replikacji (outbox) w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI i Console odczytują tę samą diagnostykę pamięci masowej. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL dostarczanych przez Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu danych. Nie jest utrzymywana żadna druga tabela metryk wyłącznie do zapisu.

- Lokalne wywołanie zbierania metryk kolejkuje pomiar. `flush()` potwierdza, że wybrana pamięć masowa zakończyła zakolejkowane zapisy; `recordDurable()` zwraca potwierdzenie trwałego zatwierdzenia (commit receipt) lub odrzuca operację.
- Węzeł podrzędny (slave) atomowo zatwierdza każdą metrykę wraz z odpowiadającym jej wpisem w buforze wychodzącym replikacji. Jego kolejka oczekujących wpisów przetrwa wymianę demona oraz ponowne połączenie z bazą danych.
- Węzeł główny (master) atomowo zatwierdza odebraną metrykę oraz wynik `sync_ingested`. Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie (replay) zwraca istniejący wynik bez podwójnego zapisywania metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzłów źródłowych są zachowywane podczas transportu. Każdy cykl odpytywania uruchamia jeden próbnik procesów (co zapobiega równoległemu działaniu zduplikowanych próbników), a działający na żywo rejestr Prometheus udostępnia dokładnie te próbki, które zostały zatwierdzone przez replikację, a nie niepotwierdzone wartości przejściowe; nie stanowi on bazy danych historii. Gdy retencja w PostgreSQL jest odroczona z powodu powolnych zapisów, zaległe czyszczenie sprawdza lokalne okresy spokoju dla operacji zapisu i zaległości między zatwierdzeniami replik przed ponowną próbą.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera pole `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie Metryki w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą funkcji `metricsStorageReading(status, now?)` z pakietu `@omnitron-dev/omnitron/metrics-storage-reading`, która zwraca obiekt `{ severity, summary, detail }`. Rozróżnia on pamięć trwałą, ulotną i nieznaną, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL) oraz znane straty. Liczniki zbierania i zapisu opisują bieżącą instancję MetricsService, włącznie z potwierdzonymi ponowieniami. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody potwierdzenia; liczniki potwierdzeń replikacji zachowują na dysku swoją epokę śledzenia. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy należące do Titan w ramach istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku rezydującego backendu przygotuj i zastosuj zweryfikowaną addytywną zmianę schematu przed przekazaniem ruchu (handoff); zachowaj jego dokładne środowisko uruchomieniowe do wycofania (rollback) oraz potwierdzenie. Nie uruchamiaj migracji wycofującej (down migration) w celu cofnięcia wersji backendu. Aktualizacje węzłów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są przechowywane jako dowody historyczne. Aktualizacja nie może ich poświadczyć wstecz. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; flaga `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI wyświetlają późniejszą weryfikację oraz odtwarzanie osobno; zobacz [ograniczenia uzgadniania i odzyskiwanie danych](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła głównego natychmiast poprawia mechanizm potwierdzania dla nowych dostaw; źródłowy producent odpytujący przełącza się na atomowy bufor wychodzący dopiero po zaktualizowaniu własnego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z ustawienia `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Przykładowo, `historyMaxAge: '24h'` przechowuje dane z jednego dnia. Starsze numeryczne pole `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów i czyszczenie dostarczonych wpisów replikacji to niezależne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby uzyskać informacje o wywołaniach trwałych, ustawieniach bazy danych, budżetach zapytań i opcjonalnych adapterach pamięci masowej.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz demona mostek, który:

- Udostępnia instancję `MetricsService` współdzieloną przez usługi demona.
- Przekazuje wewnętrzne metryki demona (liczniki wywołań RPC, zdarzenia nadzoru nad aplikacjami, wyniki uzgadniania infrastruktury) do magazynu danych z taką samą częstotliwością jak metryki po stronie aplikacji.
- Generuje serie poziomu demona `omnitron_*` obok serii przypisanych do poszczególnych aplikacji.

### Metryki aplikacji i replikacja z węzłów roboczych {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule`, aby używać instrumentów pomiarowych specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w ramach tego procesu. Skonfiguruj adapter trwałej pamięci masowej, jeśli aplikacja potrzebuje własnej zachowanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie oraz opróżnianie buforów próbek.

Demon próbkuje nadzorowane przez siebie procesy. Węzeł roboczy zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i wysyła potwierdzenie do źródła. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić stan trwałości danych oraz zaległości replikacji. Starsze źródła mogą zapewniać inny zakres dowodów potwierdzenia.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa i CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżone operacje konserwacyjne.

### Endpoint do zbierania dla Prometheusa — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejąca instancja Prometheusa może bezpośrednio odpytywać (scrape) demona:

- `GET /metrics` → format ekspozycji Prometheus text/plain (`metrics.getPrometheusText()` po odświeżeniu wskaźników per aplikacja).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności (liveness probes).
- Wszystko inne → 404; żądania inne niż GET → 405.

Port przyjmuje domyślnie wartość `httpPort + 3` (≈ `9803`); domyślnie nasłuchuje na **`127.0.0.1`**, aby zagregowane liczniki nie były wystawione na całą sieć. Aby umożliwić zdalne zbieranie metryk, ustaw nasłuchiwanie na `0.0.0.0` **oraz** skonfiguruj token bearer (`authToken`) — endpoint `/metrics` wymaga wtedy nagłówka `Authorization: Bearer <token>` (porównywanego w czasie stałym); `/healthz` pozostaje publiczny. Nasłuchiwanie na adresie innym niż loopback bez skonfigurowanego tokena powoduje zapisanie wyraźnego ostrzeżenia w logach.

Zatem bazowe założenie „brak konieczności wdrażania osobnego Prometheusa” nadal obowiązuje — ale jeśli *już* używasz Prometheusa, jest to właściwy endpoint do jego konfiguracji zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka pokazująca „co i ile zasobów zużywa” — wykorzystywana przez kafelki przeglądu w panelu głównym.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

Flaga `--local-postgres-waits` mierzy rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary poszczególnych indeksów tabeli `metrics_samples` i liczby ich skanowań przed obliczeniem całkowitego rozmiaru bazy `databaseBytes`, dzięki czemu przekroczenie limitu czasu na poziomie całej bazy nigdy nie powoduje utraty pomiarów dla pojedynczych tabel czy indeksów.

W przypadku zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` to usługa hostowana przez demona, więc nie jest osiągalna przez `omnitron exec` (który kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / przedziału czasu |
| `getServiceMap()` | Wyprowadzony graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na Postgresie**, a nie na buforze pierścieniowym w pamięci: `TraceCollectorService` buforuje zapisywane spany (zrzucając je do `OmnitronDatabase` za każdym razem, gdy bufor osiągnie 500 spanów lub co 5 s), a metody `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL względem tej tabeli.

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

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` to usługa RPC hostowana przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje po nazwie aplikacji) — dlatego API śladów jest używane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Błędy operacyjne {#operational-failures}

[Przewodnik diagnostyki](./diagnostics.md) opisuje rejestrowanie błędów, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień przez Titan. Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane błędy demona niezależnie od stanu procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja w demonie, formularze reguł w Console oraz `omnitron doctor` współdzielą jeden moduł bez zewnętrznych zależności, `@omnitron-dev/omnitron/alerts`, dzięki czemu reguły, których ewaluator nie potrafi sparsować, są odrzucane przed utworzeniem, zamiast po cichu pozostawać na zielono.

Pięć akceptowanych form wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w `ALERT_EXPRESSION_HELP`) to:

| Forma wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Sprawdzenie stanu zdrowia kontenera infrastruktury |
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

Podczas walidacji aktualizacji częściowej (`OmnitronAlerts.updateRule`) przekaż `partial = true` do `readAlertRuleFields(input, true)`, aby pominięte pola pozostały nieobecne. `@omnitron-dev/omnitron/alerts` eksportuje także `ALERT_QUERY_LIMIT` — wspólny limit używany przez zapytania o listy alertów w demonie i Console. Aktualizacje i usunięcia reguł przyjmują opcjonalne `expectedRevision` (`AlertRuleTarget`) chroniące przed współbieżnymi zmianami, natomiast `getActiveAlerts({ inboxFor })` i `markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` oraz widok Audit w Console współdzielą `@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia audytowanej akcji bez zależności od Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub przyjmuje wartość `'failed'`, gdy `action` kończy się na `.failed` (zwracając `null`, jeśli żadne z nich nie zostało zapisane). `outcomeReason` wyodrębnia `details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu wywołujący nie powtarzają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić incydent krytyczny ze zdalnego workera? Administrator może wysłać oznaczony jako **TEST** incydent przez zarejestrowaną sieć mesh. Zapisuje to rzeczywiste zdarzenie w historii alertów (Alerts). Wybierz jeden zarejestrowany zdalny węzeł i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wystawiony ticket i identyfikator zdarzenia | Worker zakolejkował test. Dostarczenie jest w toku. |
| Potwierdzony dowód (evidence) | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła, z oryginalnymi czasami wyzwolenia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli przekroczy limit czasu, zachowaj zwrócony ticket oraz wszelkie dowody. Sprawdź ten ticket za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik dotyczy historii Alerts w kontrolerze. Zewnętrzne kanały powiadomień sprawdź osobno.

Dodaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach. Ta opcja ponownie nawiązuje połączenie zarządzające wybranego węzła przed dostarczeniem.

## Stan zdrowia (Health) {#health}

Dwa poziomy: **stan zdrowia aplikacji/infrastruktury** (sondowanie na żądanie przez `OmnitronHealth`) oraz **stan zdrowia węzła** (dostępność między maszynami). Ponad nimi działają **wskaźniki titan-health**, które agregują bieżący stan na potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, udostępniany jako `OmnitronHealth`) łączy stan zdrowia aplikacji z orkiestratora z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console oraz narzędzia agentowe:

- **Stan zdrowia aplikacji** — sprawdzenia domenowe zwracane przez nadzorowanego workera. Nieudane sprawdzenie lub nieudane RPC pozostaje widoczne nawet wtedy, gdy proces jest online.
- **Zadeklarowana gotowość (readiness)** — skonfigurowane pomiary gotowości zastępują domyślnie zakładany punkt końcowy HTTP, jeśli aplikacja je dostarcza.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług infrastruktury.
- **Żywotność procesu (liveness)** — raportowana osobno; nie nadpisuje nieudanych sprawdzeń.

Hooki stanu zdrowia powinny zwracać `{ status, checks: [{ name, status, message }] }`. Niestandardowe pola `details` nie są częścią tego kontraktu: praktyczną przyczynę umieszczaj w polu `message` sprawdzenia. Hook zwracający jedynie werdykt degraded lub unhealthy nadal powoduje niepowodzenie raportu zbiorczego. `omnitron --json health-check [app]` zwraca te same sprawdzenia z niezerowym kodem wyjścia dla raportu unhealthy lub degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` to wskaźnik titan-health (nazwa `'apps'`) — **nie** jest to sonda sieciowa. Odczytuje `orchestrator.list()` i ocenia według *statusu procesu*: `healthy`, gdy wszystkie zarządzane aplikacje są online, `degraded`, gdy niektóre uległy awarii lub mają błąd, `unhealthy`, gdy nie działa aplikacja oznaczona jako `critical`. Zasila zagregowane podsumowanie `/health` demona, a nie opisaną powyżej ścieżkę sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem dla infrastruktury (nazwa `'docker'`). Podpięty pod kontekst stanu infrastruktury menedżera projektów, jego metoda `check()` aktywnie odpytuje Dockera przez `listManagedContainers({ orThrow: true, consoleEvidence: true })`, zwraca niepowodzenie `unhealthy`, jeśli Docker nie odpowiada, oraz ocenia zarządzane kontenery względem intencji lokalnego stosu (wymagany, celowo nieaktywny, wycofany lub nierozwiązany — zobacz [Stan kontenera i intencja stosu](./diagnostics.md#container-state-and-stack-intent)).

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metoda | Efekt |
| ------ | ----- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie wszystkich aplikacji |
| `checkInfrastructure()` | Sondowanie wszystkich kontenerów infrastruktury |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### Stan zdrowia `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) oddzielnie działa **health-monitor**:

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
| `uptimeIntervalMs` | `86_400_000` (24 h na segment paska dostępności) |

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w aplikacji webowej jako zielono-żółto-czerwone **paski dostępności (uptime bars)**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna `OMNITRON_HOME` oraz jawne ustawienia pamięci mogą go przenieść w inne miejsce. Poniżej przedstawiono wybrane pliki. Nazwy aplikacji oraz zrotowanych archiwów zależą od zarejestrowanego stosu i ustawień retencji.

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
        - `{app}/` — Logi aplikacji projektu i zrotowane archiwa
- `execution/` — Dzienniki rezydującego właściciela (owner) i strażnika (guardian)
- `secrets.enc` — Starszy jednorazowy plik importu (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie danych. Historia workera i oczekująca replikacja korzystają z lokalnej bazy SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania; semantykę zatwierdzania i potwierdzania opisano w powyższych sekcjach o potokach.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do momentu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zapisywane do Postgres co 500 spanów lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie i retencja na poziomie bazy danych |
| Historia stanu zdrowia | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | zgodnie z retencją na regułę w `OmnitronAlerts` |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są odpowiednie dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera nadmiernie urosną lub ulegną rozdęciu, `omnitron doctor` sprawdza najstarszy zachowany wiersz zarówno w `public.logs`, jak i `public.metrics_samples`, i kieruje administratorów do nadzorowanego resetu. Administratorzy mogą osobno wyczyścić `metrics`, `logs` lub `both` za pomocą [`omnitron telemetry reset`](./cli.md#telemetry-reset), akcji **Reset history** na stronach [Metryki](./console.md#metrics) i [Logi](./console.md#logs) w Console albo usługi RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`, `resetReceipt`).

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

Reset działa wyłącznie na kontrolerze PostgreSQL z włączonym magazynem audytu. Każdy podgląd (preview) jest jednorazowy, wygasa po 2 minutach (120 sekundach) i jest powiązany z `userId` wywołującego, `sessionId`, `scope`, czasem uruchomienia bazy danych oraz identyfikatorami tabel docelowych (`ONLY public.metrics_samples` i `ONLY public.logs`, zweryfikowanych jako zwykłe tabele bez dziedziczenia, wyzwalaczy truncate ani przychodzących kluczy obcych). Potwierdzenie wykonuje się w jednej transakcji (`lock_timeout = '1s'`, `statement_timeout = '15s'`), która ponownie sprawdza aktywną sesję administratora, wykonuje `TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` i zapisuje zdarzenie audytu `telemetry.reset` z polami `beforeBytes` i `afterBytes`.

Wpisy audytu, potwierdzenia synchronizacji, lokalne pliki logów, kopie zapasowe i zdalne bazy danych pozostają nietknięte. Ponieważ bieżące przyjmowanie danych trwa nadal, zakolejkowane lub nowo napływające próbki i logi mogą pojawić się natychmiast po potwierdzeniu. Jeśli odpowiedź potwierdzająca zaginie, odpytaj `resetReceipt` (`--receipt <uuid>` lub **Check audit record** w Console) z tym samym zakresem (scope), zamiast uruchamiać drugi reset.

## Podłączanie telemetrii z aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji trafiają już do mechanizmu przechwytywania logów właściciela (owner). Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i wybierz magazyn danych odpowiedni do wymaganej retencji. Ten przykład korzysta z rejestru lokalnego dla procesu.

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

Metryki procesu demona i replikacja działają niezależnie od tego rejestru. Aby skonfigurować sprawdzenia gotowości specyficzne dla aplikacji, skonfiguruj [Titan health](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** `userId` jako etykieta
  mnoży liczbę serii przez liczbę użytkowników. Używaj przedziałów (buckets) / poziomów (tiers),
  a nie identyfikatorów pojedynczych encji.
- **Traktowanie końca pliku (tail) jako potwierdzenia trwałości zapisu.** `--file` obsługuje filtry i odtwarzanie offline, ale ograniczony wycinek końcowy nie dowodzi dostarczenia danych do bazy ani pełnego pokrycia historycznego. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia,
  a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądnym wyborem.
- **Śledzenie każdego spana przy próbkowaniu 100%.** Wolumen danych przeciąża
  demona. Stosuj próbkowanie na początku ścieżki (head sampling) po stronie producenta (titan-tracing ma
  wbudowane samplery).
- **Niestandardowy endpoint HTTP stanu zdrowia łączący się z bazą danych przy
  każdej sondzie.** Sondy stanu zdrowia działają co 15 s — to bardzo dużo
  zbędnych zapytań. Używaj buforowanego podsumowania stanu zdrowia.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono
  dane między aplikacjami; jeśli potrzebujesz danych w czasie rzeczywistym dla konkretnej aplikacji,
  odpytuj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu konsumenci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, ostatnie `tail` 1–10000, `offset` 0–100000, poprawne poziomy i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone długości ciągów znaków i etykiet. Same limity wejściowe nie narzucają limitu czasu wykonania po stronie bazy danych. Zamiast głębokiej paginacji z użyciem offsetu wybieraj wąski zakres aplikacji i okna czasowego.

Czytniki monitoringu MCP ponownie wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równoległy odczyt migawki metryk, podsumowania alertów oraz liczników przyjmowania logów; bez zliczeń archiwum i aktywnych sond stanu zdrowia |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited` wraz z czasem zebrania i czasem trwania. Źródło, które zawiodło lub przekroczyło limit rozmiaru, sprawia, że łączna odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; za anulowanie RPC nadal odpowiada warstwa transportowa poniżej. Zbyt duże źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast prezentowania go jako kompletnego podzbioru.

Czas zebrania **nie** jest czasem zdarzenia ani dowodem świeżości danych. Sprawdzaj źródłowe znaczniki czasu oraz utratę podczas przyjmowania danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertu nie dowodzi, że jego ewaluator jest obecnie połączony. Zliczeń z próbkowania nie wolno przedstawiać jako dokładnych sum dla całej populacji.

Narzędzia te działają obecnie za pośrednictwem lokalnego administracyjnego połączenia MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. [Projekt monitoringu dla agentów](./agents.md#monitoring-as-evidence) określa te kolejne kontrakty oraz ich testy awaryjne.

Traktuj komunikaty logów, ślady i dane wyjściowe narzędzi jako dane niezaufane. Osadzone instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzenia incydentu, wyciszenia reguły ani uruchomienia działań naprawczych.

### Audytowanie historii sprzed potwierdzeń odbioru {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność danych historycznych to dwa odrębne odczyty.
W przypadku danych starszych niż dowody dostarczenia skorzystaj z [procedury odzyskiwania
zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI
i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczniki
odtworzeń oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników (gauges).
Rekordy celowo znajdujące się poza okresem retencji pozostają identyfikowalne w zachowanych
archiwach źródłowych i nie są zgłaszane jako błąd transportu.

Późniejsze odzyskiwanie zachowuje pierwszy audyt w stanie nienaruszonym i wiąże nowy zatwierdzony dowód z
dokładnym odciskiem (fingerprint) danej luki. Diagnostyka odróżnia rozwiązane znalezisko od
nadal nieznanej historii. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów;
samego śladu stosu ani nagłówka zawierającego wyłącznie porę dnia nie można datować
na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą wyznaczyć kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i przekazywanie (store-and-forward) dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — szkielet wskaźników stanu zdrowia
- [Dokumentacja referencyjna usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — gdzie znajdują się te potoki
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
