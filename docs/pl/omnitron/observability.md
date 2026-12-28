---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały stanu zdrowia przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "8f9a6feac3bbbfa7"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady i sygnały stanu zdrowia za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Działający demon nie oznacza pełnej instrumentacji. Konfiguracja bazowa nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki end-to-end, dzięki czemu wiesz, który parametr zmienić i który magazyn sprawdzić, gdy coś pójdzie nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn danych | Udostępnianie |
| ------ | ---------- | -------------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i outbox na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowany zapis | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stan zdrowia** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor stanu `OmnitronNodes` (flota) | okno kroczące w state-store / historia węzła | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instaluje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, zanim wyjście trafi do magazynu. Stdout i stderr z różnych instancji procesów są składane osobno. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu magazynu Omnitron. Wykorzystują one tryb SQLite WAL z `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Do niepotwierdzonych logów nie jest stosowane usuwanie od najstarszych (oldest-first eviction). Odzyskiwanie sprawdza tożsamość rozruchu hosta i uruchomienia procesu zapisującego, a nie tylko sam PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończy pracę po przekazaniu sterowania, nie pozostawi ich porzuconych aż do kolejnego restartu. Jeśli nie można zweryfikować czasu życia pierwotnego procesu zapisującego, bajty te pozostają oczekujące z jawną informacją diagnostyczną; nie są finalizowane, dopóki proces zapisujący może je jeszcze składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia procesu przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość starszego typu i UTC nie dowodzi, że proces zapisujący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do czasu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli przechwytywanie nie może zapisać swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która kontynuuje zapis do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu otaczającej transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz logowanej tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` lub dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego i outbox replikacji współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; sprzeczna zawartość pod istniejącym identyfikatorem jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i outboxa używają ograniczonego formatera diagnostycznego Titan, uwzględniającego bazowe błędy połączenia w `AggregateError` z pustym komunikatem. Powszechne formy danych uwierzytelniających są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie bufora i zachowuje te same rekordy do późniejszego ponowienia; nie zapętla się natychmiast podczas potwierdzania przez właściciela ani podczas zamykania. Status przyjmowania w CLI oraz Console korzystają z tego samego odczytu i pokazują osobno błędy przyjmowania, lokalnego dziennika oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal stanowi awarię, wraz z jawnym komunikatem o braku jego szczegółów.

Projekcja do plików ma własne potwierdzenie. Przed dopisaniem dziennik zapisuje tożsamość pliku i pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; udowodnione częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane z operacjami dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa oczekujących rekordów dostarczania.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat ustrukturyzowany zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu przetrwa również w metadanych przechwytywania. Porządkowanie nigdy nie fabrykuje ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Komunikaty nieustrukturyzowane noszą czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu identyfikują czas `reported`, `captured`, `inferred` lub starszy `observed`.
- Wiersze JSON definiują jawne granice. Wcięte kontynuacje oraz ciągły nieustrukturyzowany stderr są składane per proces/strumień aż do kolejnej granicy ustrukturyzowanej lub 100 ms bezczynności. Dowolne wyjście czystego tekstu nie ma uniwersalnego protokołu granic komunikatów; używaj ustrukturyzowanego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wielowierszowy jest zapisywany w dzienniku przed uznaniem go za zaakceptowany. Przerwanie pracy właściciela pozostawia te bajty możliwe do odzyskania. Linie fizyczne powyżej 256 KiB używają powiązanych fragmentów; zbyt duże rekordy wielowierszowe zachowują referencję kontynuacji. Granice fragmentów są jawnymi metadanymi, a nie odrzucanym tekstem.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Samodzielne aplikacje zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają także do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne pozostają następujące: `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają `observability.logging`.

Natywne strażniki wejścia obejmują importy i inicjalizację przed udostępnieniem Titan. Synchronicznie zgłaszają na stderr jeden ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem oraz zachowują prywatny plik źródłowy w `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Wielokrotne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako dowód; awaria magazynu może nadal pozostawić stderr jako ostatnie dostępne miejsce docelowe.

Bufor końcówki logów w pamięci (in-memory tail) jest ograniczonym widokiem pomocniczym. Historia w bazie danych, trwałe oczekujące dostarczanie oraz rotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie dowodzi, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet czasu,
konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie zapisu
kończy się przed zamknięciem dziennika; kolejny rekord jest odraczany po wygaśnięciu budżetu.
Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O systemu operacyjnego.
Odroczone rekordy oraz intencje dopisania pozostają w SQLite i są odtwarzane po kolejnym
uruchomieniu z tymi samymi identyfikatorami i offsetami. Współbieżne wywołania `dispose`
oczekują na to samo zakończenie. Zapobiega to bezterminowemu wstrzymywaniu potwierdzenia
zamknięcia właściciela przez duże zaległości plików pochodnych; nie odrzuca ani nie potwierdza
niezapisanych rekordów. Jawne wywołanie `flush()` poza zamykaniem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydujący właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend zostaje zastąpiony.
Jego ustrukturyzowany strumień stdout zawiera przyczyny zastąpienia workerów (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie
wyłącznie strumienia stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym
właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik backendu
do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonywania,
jeśli został nadpisany). Programowe generowanie jednostek może ustawić osobny
`stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucane,
względne oraz zawierające znaki sterujące są odrzucane. Wygenerowane jednostki systemd
jawnie kierują oba strumienie do dziennika:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji
i jego polityki retencji. Zastosuj do nich retencję dziennika hosta lub rotację plików.
Edycja zainstalowanej jednostki nie podłącza ponownie deskryptorów plików uruchomionego procesu.
Przejrzyj starą i nową definicję, zachowaj oryginalne środowisko uruchomieniowe oraz konfigurację prywatną
i zaplanuj kontrolowany restart właściciela; spowoduje to restart aplikacji obsługiwanych przez właściciela.
Przekazanie samego backendu pozostawia logowanie właściciela bez zmian. Rekordy
odrzucone już przez starszą jednostkę nie mogą zostać odtworzone.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrem pełnotekstowym jest `search`, a nie `grep`; stronicowanie za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytuj okresowo w celu śledzenia zbliżonego do czasu rzeczywistego |
| `getLogStats()` | Dokładne liczby zapisanych wpisów oraz zakres archiwum; zapytanie analityczne, a nie okresowa kontrola stanu |
| `getIngestionStats()` | Możliwości przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatnie potwierdzone zatwierdzenie w bazie danych oraz ostatni błąd zapisu; tanie w okresowym odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do odpytywania, a nie
subskrypcja wypychana (push). Parametr `since` obejmuje swoją granicę znacznika czasu; deduplikuj po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego używaj `queryLogs` do inspekcji pełnych okien historycznych lub skoków ruchu większych niż bieżący ogon.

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

Widok **Logs** w konsoli oraz `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Lokalne pliki stdout/stderr uruchomienia można również odczytać za pomocą `OmnitronLogs.readLocalLaunchLogs(...)`. Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zmienia lokalnego licznika pozyskiwania danych w dowód ze zdalnego węzła. Aby zbadać zdalną ścieżkę dostarczania, sprawdź diagnostykę replikacji węzła.

`lastCommitAt` oznacza udane zatwierdzenie w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` identyfikuje komunikaty wciąż będące w trakcie łączenia. `ownerPending` to zaobserwowana kolejka zaległości właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają awarię; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego dawnego obcinania, ulotnej kolejki zdarzeń ani brakujących znaczników czasu potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć pasującą parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciela i backendu,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe
SQLite wykonywane online. Przygotuj wersję kandydującą oraz wersję do wycofania z tym samym domknięciem zależności.
Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe w izolowanych procesach,
używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście i argumentów preload oraz
katalogu roboczego demona. Samo sprawdzenie importu pakietu nie weryfikuje
ładowania procesów potomnych. Preloady frameworka muszą rozwiązywać się względem zainstalowanego środowiska uruchomieniowego
nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widoczny
dla definicji aplikacji.
Wygaś aplikacje w kontrolowany sposób, zatrzymaj obu nadzorców, podmień właściciela i backend
jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwowania. Restart właściciela
nie potrafi przenieść istniejących potoków ani wątków roboczych; wymaga kontrolowanego
okna serwisowego aplikacji, nawet gdy zwykłe przekazania backendu przebiegają bezprzerwowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI oraz konsola zgłoszą trwałe przechwytywanie, baza danych
ma potwierdzone zatwierdzenie, nie występują błędy właściciela ani dziennika, a oczekujące rekordy zostały
potwierdzone. Zweryfikuj stan aplikacji, postęp RPC/replikacji oraz niezmienne
tożsamości eksperymentów w ramach osobnych kontroli. Sam działający proces nie wystarcza.
Wycofanie zmian przywraca zapisaną parę wydań oraz konfigurację nadzoru, zachowując
wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych zapisów starą migawką bazy danych.
Rekordy historyczne pozbawione pierwotnego dowodu przechwytywania zachowują to
ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez
ponowne przypisanie etykiet.


Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwycenia, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON z CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` ze względów kompatybilności pozostaje liczbą milisekund od początku epoki; użyj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z workera trafiają do lokalnej historii oraz do skrzynki nadawczej replikacji (outbox) w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI i Console odczytują tę samą diagnostykę magazynu danych. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość metryk i potwierdzenia {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL dostarczanych przez Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu danych. Nie jest utrzymywana żadna druga tabela metryk wyłącznie do zapisu.

- Lokalne wywołanie zbierania metryk kolejkuje pomiar. `flush()` potwierdza, że
  wybrany magazyn danych zakończył zakolejkowane zapisy; `recordDurable()` zwraca
  trwałe potwierdzenie zatwierdzenia (commit receipt) lub odrzuca operację.
- Węzeł podrzędny (slave) zatwierdza atomowo każdą metrykę wraz z jej wpisem w
  skrzynce nadawczej replikacji. Jego kolejka oczekujących wpisów przetrwa podmianę
  demona oraz ponowne połączenie z bazą danych.
- Węzeł główny (master) zatwierdza atomowo odebraną metrykę oraz wynik `sync_ingested`.
  Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie
  (replay) zwraca istniejący wynik bez dwukrotnego zapisywania metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane
  podczas transportu. Bieżący rejestr Prometheus jest aktualizowany po zatwierdzeniu
  zapisu i nie pełni roli bazy historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły,
które są wyświetlane na stronie Metrics w Console. Zarówno CLI, jak i Console interpretują
`MetricsStorageStatus` za pomocą `metricsStorageReading(status, now?)` z
`@omnitron-dev/omnitron/metrics-storage-reading`, zwracającej `{ severity, summary, detail }`.
Rozróżnia ona magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty,
zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi
vacuum/WAL/budżetu czasowego PostgreSQL) oraz znane straty. Liczniki zbierania i zapisu
opisują bieżącą instancję MetricsService, w tym potwierdzone ponowienia. Zaimportowana
historia oraz przychodzące zatwierdzenia replikacji mają własne dowody; liczniki
potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie
RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy
dla Titan w ramach istniejącego cyklu życia migracji Omnitron opartego na Kysera.
W przypadku rezydentnego backendu należy przygotować i zastosować zweryfikowane
addytywne przejście schematu przed przekazaniem ruchu (handoff); należy zachować
jego dokładne środowisko uruchomieniowe wycofania (rollback) oraz potwierdzenie.
Nie należy uruchamiać migracji wstecznej (down migration) w celu wycofania backendu.
Aktualizacje węzłów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite.
Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny.
Aktualizacja nie może ich poświadczyć. `omnitron --json node reconcile <node>`
porównuje zachowane ładunki metryk z bazą danych; `--restore` jawnie naprawia
brakujące próbki i zapisuje nowe dowody zatwierdzenia. Oryginalne deklaracje
pozostają niezmienione. Console i CLI prezentują późniejszą weryfikację oraz
odtwarzanie oddzielnie; zobacz [ograniczenia uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts).
Aktualizacja węzła głównego natychmiast poprawia potwierdzanie nowych dostarczeń;
producent odpytujący źródło przechodzi na atomową skrzynkę nadawczą dopiero po
aktualizacji swojego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem zapisu.
Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest zgłaszane i nigdy
nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z
`monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki
retencji Titan. Przykładowo, `historyMaxAge: '24h'` zachowuje dane z jednego dnia.
Starsze pole numeryczne `monitoring.metrics.retention` nie steruje historią SQL.
Czyszczenie historii wykresów oraz czyszczenie dostarczonych wpisów replikacji to
odrębne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx),
aby poznać szczegóły trwałych wywołań, ustawień bazy danych, budżetów zapytań i
opcjonalnych adapterów magazynu danych.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to wewnętrzny
most w demonie, który:

- Hostuje usługę `MetricsService` współdzieloną przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczby wywołań RPC, zdarzenia
  nadzoru aplikacji, wyniki uzgadniania infrastruktury) do magazynu
  danych z tą samą częstotliwością co metryki po stronie aplikacji.
- Generuje serie na poziomie demona `omnitron_*` obok serii dla
  poszczególnych aplikacji.

### Metryki aplikacji i replikacja workerów {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule`, aby korzystać z instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w tym procesie. Skonfiguruj trwały adapter magazynu danych, jeśli aplikacja potrzebuje własnej zachowanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie oraz opróżnianie bufora próbek.

Demon próbkuje nadzorowane przez siebie procesy. Worker zapisuje próbki oraz wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą mieć inne pokrycie dowodami.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService`
ponad usługą metryk Titan. Aplikacja webowa i CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby
zapoznać się z pełnym API — `getSnapshot`, `querySeries`, `getPrometheusText`,
`getStorageStatus` oraz zastrzeżonymi operacjami konserwacyjnymi.

### Endpoint scrapowania Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki
samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejący
Prometheus może bezpośrednio scrapować demona:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain
  (`metrics.getPrometheusText()`, po odświeżeniu wskaźników gauge dla poszczególnych aplikacji).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności (liveness probes).
- Wszystko inne → 404; metody inne niż GET → 405.

Port domyślnie przyjmuje wartość `httpPort + 3` (≈ `9803`); serwer
nasłuchuje **domyślnie na `127.0.0.1`**, aby zagregowane liczniki nie były
wystawione w całej sieci. Aby scrapować zdalnie, ustaw bindowanie `0.0.0.0`
**oraz** token Bearer (`authToken`) — `/metrics` wymaga wtedy nagłówka
`Authorization: Bearer <token>` (porównywanego w czasie stałym);
`/healthz` pozostaje publiczny. Bindowanie do adresu innego niż loopback
bez tokena powoduje zapisanie wyraźnego ostrzeżenia w logach.

Podstawowe założenie „brak konieczności wdrażania osobnego Prometheusa” nadal
obowiązuje — ale jeśli *uruchamiasz* Prometheusa, jest to właściwy endpoint,
na który należy go wskazać zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka „kto ile zużywa” — wykorzystywana przez
kafelki przeglądu na pulpicie.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

Do zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) używaj
aplikacji webowej — `OmnitronMetrics` jest usługą hostowaną przez demona,
więc nie jest osiągalna przez `omnitron exec` (które kieruje wywołania
do usług działających wewnątrz zarządzanej aplikacji).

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
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyliczony graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na Postgresie**, a nie na buforze pierścieniowym
w pamięci: `TraceCollectorService` buforuje zapisy spanów (zrzucając je do
`OmnitronDatabase`, gdy bufor osiągnie 500 spanów lub co 5 s), a metody
`getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL względem tej tabeli.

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

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` jest
usługą RPC hostowaną przez demona, a `omnitron exec` dociera wyłącznie
do usług *wewnątrz zarządzanej aplikacji* (trasuje według nazwy aplikacji) —
dlatego API śladów jest wykorzystywane przez stronę `/traces` aplikacji webowej,
a nie z poziomu CLI.

## Awarie operacyjne {#operational-failures}

[Przewodnik po diagnostyce](./diagnostics.md) opisuje przechwytywanie awarii,
stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień
przez Titan. Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane awarie
demona niezależnie od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja w demonie, formularze reguł w Console oraz `omnitron doctor`
współdzielą jeden moduł bez zewnętrznych zależności, `@omnitron-dev/omnitron/alerts`,
dzięki czemu reguły, których ewaluator nie potrafi sparsować, są odrzucane
przed utworzeniem, zamiast po cichu pozostawać zielone.

Pięć akceptowanych form wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w
`ALERT_EXPRESSION_HELP`) to:

| Forma wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas walidacji
aktualizacji częściowej (`OmnitronAlerts.updateRule`), aby pominięte pola
pozostały nieobecne. `@omnitron-dev/omnitron/alerts` eksportuje również
`ALERT_QUERY_LIMIT`, wspólny limit używany przez zapytania o listy alertów w
demonie i Console. Aktualizacje i usunięcia reguł akceptują opcjonalne
`expectedRevision` (`AlertRuleTarget`), aby chronić przed współbieżnymi
modyfikacjami, podczas gdy `getActiveAlerts({ inboxFor })` i
`markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` oraz widok Audit w Console współdzielą
`@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia
audytowanej akcji bez zależności od Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub
awaryjnie przyjmuje `'failed'`, gdy `action` kończy się na `.failed` (zwracając
`null`, gdy żadne z nich nie jest zapisane). `outcomeReason` wyodrębnia
`details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message`
dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu wywołujący nie
powtarzają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego workera?
Administrator może wysłać oznaczony incydent **TEST** przez zarejestrowaną sieć
mesh. Powoduje to zapisanie rzeczywistego zdarzenia w historii Alerts. Wybierz
jeden zarejestrowany zdalny węzeł i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany ticket i identyfikator zdarzenia | Worker zakolejkował test. Dostarczenie nadal oczekuje. |
| Potwierdzone dowody | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach (Alerts) kontrolera dla tego węzła, z oryginalnymi czasami wywołania i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj
zwrócony ticket oraz wszelkie dowody. Zbadaj ten ticket za pomocą
`OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu.
Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię Alerts
kontrolera. Zewnętrzne kanały powiadomień sprawdź osobno.

Dodawaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach.
Ta opcja ponownie nawiązuje łącze zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji i infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzłów** (dostępność między
maszynami). Ponad nimi działają **wskaźniki titan-health**,
które agregują bieżący stan na potrzeby własnego podsumowania
`/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy stan kondycji aplikacji z orkiestratora z
aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console oraz narzędzia agentów:

- **Kondycja aplikacji** — kontrole domenowe zwracane przez nadzorowanego workera.
  Nieudana kontrola lub nieudane wywołanie RPC pozostaje widoczne, nawet jeśli proces jest online.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują domyślny
  endpoint HTTP, jeśli zostały dostarczone przez aplikację.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany kod HTTP 200.
- **TCP** — nawiązanie połączenia z opublikowanymi portami zadeklarowanych usług infrastrukturalnych.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych kontroli.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Własne pola `details` nie należą do tego kontraktu: konkretną przyczynę problemu należy umieścić
w polu `message` danej kontroli. Hook zwracający wyłącznie werdykt degraded lub unhealthy
nadal powoduje błąd całego zagregowanego raportu. Polecenie `omnitron --json health-check [app]`
zwraca te same kontrole z niezerowym kodem wyjścia dla raportu o statusie unhealthy
lub degraded.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` jest
wskaźnikiem titan-health (o nazwie `'apps'`) — **nie** jest sondą
sieciową. Odczytuje `orchestrator.list()` i ocenia na podstawie *statusu
procesu*: `healthy`, gdy wszystkie zarządzane aplikacje są online, `degraded`,
gdy część z nich uległa awarii lub zgłosiła błąd, oraz `unhealthy`, gdy aplikacja
oznaczona jako `critical` jest wyłączona. Zasila zagregowane podsumowanie `/health`
demona, a nie opisaną wyżej ścieżkę sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest
odpowiednikiem dla infrastruktury (o nazwie `'docker'`). Odczytuje
`InfrastructureService.getState()` i agreguje raportowane przez
zarządzane kontenery pola `status` / `health` — sam nie
uruchamia healthchecków Dockera ani nie przełącza się awaryjnie na sondę TCP;
raportuje buforowany stan usługi infrastruktury.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metoda | Efekt |
| ------ | ------ |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie wszystkich aplikacji |
| `checkInfrastructure()` | Sondowanie wszystkich kontenerów infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) oddzielnie działa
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
| `uptimeIntervalMs` | `86_400_000` (24 h na segment paska dostępności) |

Historia każdego węzła jest przechowywana przez 90 dni i prezentowana w aplikacji webowej jako
zielono-żółto-czerwone **paski dostępności**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna `OMNITRON_HOME` oraz jawne
ustawienia pamięci mogą zmienić tę lokalizację. Poniżej przedstawiono wybrane pliki. Nazwy
aplikacji oraz nazwy rotowanych archiwów zależą od zarejestrowanego stosu i ustawień
retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, zaszyfrowany magazyn sekretów (`state_kv`), intencja wykonania oraz stan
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
        - `{app}/` — Logi aplikacji projektowych i rotowane archiwa
- `execution/` — Dzienniki rezydującego właściciela i strażnika
- `secrets.enc` — Starszy jednorazowy plik importu (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie danych. Historia
workerów oraz oczekująca replikacja korzystają z lokalnego magazynu SQLite. Te magazyny zapytań
są odrębne od prywatnych dzienników dostarczania; semantykę ich zatwierdzania i potwierdzania
opisano powyżej przy poszczególnych potokach.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Zatrzymywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zrzucane do Postgresa co 500 spanów lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie i retencja na poziomie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | z `OmnitronAlerts` zgodnie z retencją dla reguły |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są rozsądne
dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera nadmiernie urosną lub ulegną rozrostowi, `omnitron doctor`
sprawdza najstarszy zachowany wiersz zarówno w `public.logs`, jak i w
`public.metrics_samples`, i kieruje administratorów do kontrolowanego resetu.
Administratorzy mogą osobno wyczyścić `metrics`, `logs` lub `both` za pomocą polecenia
[`omnitron telemetry reset`](./cli.md#telemetry-reset), akcji **Reset history**
na stronach [Metryki](./console.md#metrics) i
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

Reset działa wyłącznie na kontrolerze PostgreSQL z włączonym magazynem audytu. Każdy
podgląd jest jednorazowy, wygasa po 2 minutach (120 sekundach) i jest powiązany z
`userId`, `sessionId`, `scope` wywołującego, czasem uruchomienia bazy danych oraz identyfikatorami
tabel docelowych (`ONLY public.metrics_samples` i `ONLY public.logs`, zweryfikowanymi jako
zwykłe tabele bez dziedziczenia, wyzwalaczy `TRUNCATE` ani przychodzących kluczy
obcych). Potwierdzenie wykonuje się w jednej transakcji (`lock_timeout = '1s'`,
`statement_timeout = '15s'`), która ponownie sprawdza aktywną sesję administratora, wykonuje
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` oraz zapisuje zdarzenie audytowe
`telemetry.reset` z wartościami `beforeBytes` i `afterBytes`.

Wpisy audytowe, potwierdzenia synchronizacji, lokalne pliki logów, kopie zapasowe oraz zdalne bazy
danych pozostają nienaruszone. Ponieważ zbieranie danych na żywo trwa nieprzerwanie, zakolejkowane lub nowo
napływające próbki i logi mogą pojawić się natychmiast po potwierdzeniu. W razie utraty odpowiedzi
potwierdzającej należy odpytać `resetReceipt` (`--receipt <uuid>` lub **Check audit
record** w Console) z tym samym zakresem zamiast uruchamiać drugi reset.

## Podłączanie telemetrii z aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do mechanizmu przechwytywania logów po stronie właściciela. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i dobierz magazyn danych odpowiednio do wymaganej retencji. Ten przykład wykorzystuje rejestr lokalny dla procesu.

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

Metryki procesu demona oraz replikacja działają niezależnie od tego rejestru. Dla kontroli gotowości specyficznych dla aplikacji skonfiguruj [moduł kondycji Titan](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Wysoka kardynalność etykiet metryk.** Użycie `userId` jako etykiety
  mnoży liczbę szeregów przez liczbę użytkowników. Stosuj przedziały lub warstwy
  zamiast identyfikatorów poszczególnych encji.
- **Traktowanie podglądu końca pliku jako potwierdzenia trwałości.** `--file` obsługuje filtry i odzyskiwanie offline, ale ograniczony podgląd końca pliku nie dowodzi dostarczenia do bazy danych ani pełnego pokrycia historycznego. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia,
  a zapytania zwalniają. Domyślne `'7d'` to rozsądna wartość.
- **Śledzenie każdego spana przy próbkowaniu 100%.** Wolumen danych zabija
  demona. Stosuj próbkowanie początkowe (head sampling) po stronie producenta (`titan-tracing` ma
  wbudowane samplery).
- **Własny endpoint HTTP kondycji odpytujący bazę danych przy
  każdej sondzie.** Sondy kondycji wykonują się co 15 s — to bardzo dużo
  zbędnych zapytań. Używaj buforowanego podsumowania kondycji.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono
  dane ze wszystkich aplikacji; jeśli potrzebujesz danych w czasie rzeczywistym dla konkretnej aplikacji,
  odpytaj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu CLI, Console i klienci RPC współdzielą te same ograniczenia: `limit` 1–1000, bieżący `tail` 1–10000, `offset` 0–100000, poprawne poziomy i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone długości napisów i etykiet. Same limity parametrów wejściowych nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej stronicowanej nawigacji przez `offset` wybieraj wąski zakres aplikacji i czasu.

Czytniki monitorowania MCP wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równoległy odczyt migawki metryk, podsumowania alertów i liczników pozyskiwania logów; bez zliczania archiwów ani aktywnych sond kondycji |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited` wraz z czasem zebrania i czasem trwania. Awaria lub przekroczenie rozmiaru w jednym ze źródeł nadaje połączonej odpowiedzi status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; za anulowanie wywołania RPC nadal odpowiada warstwa transportowa poniżej. Zbyt duże źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast być prezentowane jako kompletny podzbiór.

Czas zebrania **nie** jest czasem zdarzenia ani dowodem świeżości danych. Sprawdzaj źródłowe znaczniki czasu oraz straty podczas pozyskiwania. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertu nie dowodzi, że jego ewaluator jest obecnie połączony. Liczności pochodzących z próbkowania nie wolno przedstawiać jako dokładnych sum całej populacji.

Narzędzia te działają obecnie przez lokalne połączenie administracyjne MCP. Nie zapewniają delegowanych zakresów uprawnień agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Kolejne kontrakty oraz testy ich błędów określa [projekt monitorowania dla agentów](./agents.md#monitoring-as-evidence).

Traktuj komunikaty logów, ślady i wyniki narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza zgody na potwierdzenie incydentu, wyciszenie reguły ani uruchomienie działań naprawczych.

### Audytowanie historii sprzed potwierdzeń {#auditing-history-before-receipts}

Bieżąca kondycja replikacji i kompletność historyczna to dwa osobne odczyty.
Dla danych starszych niż dowody dostarczenia zastosuj [procedurę odzyskiwania zachowanej
historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI
oraz w Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczniki
odtworzeń oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników typu gauge.
Rekordy celowo wykraczające poza okres retencji pozostają identyfikowalne w swoich zachowanych
archiwach źródłowych; nie są raportowane jako błąd transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z
jego dokładnym odciskiem luki. Diagnostyka odróżnia rozwiązane znalezisko od
nadal nieznanej historii. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów;
sam zrzut stosu lub nagłówek zawierający wyłącznie godzinę dnia nie może zostać wydatowany
na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą zbudować kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz także {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mechanizm store-and-forward dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — umiejscowienie tych potoków
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
