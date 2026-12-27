---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "aa95c78e64c88352"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady i sygnały kondycji za pośrednictwem systemów Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Działający demon nie oznacza automatycznie pełnej instrumentacji. Konfiguracja bazowa nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, dzięki czemu wiesz,
który parametr zmienić i który magazyn danych sprawdzić, gdy coś
pójdzie nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn danych | Udostępnianie |
| ------ | ---------- | -------------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki dla poszczególnych aplikacji; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i kolejka outbox na workerach | CLI i Console odpytują `OmnitronMetrics` |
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

Titan PM instaluje przechwytywanie wyjścia jeszcze przed osiągnięciem gotowości, również w przypadku workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, aby wyjście trafiło do magazynu. Strumienie stdout i stderr z różnych instancji procesów są składane osobno. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu magazynu Omnitron. Korzystają one z trybu SQLite WAL z ustawieniem `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Wobec niepotwierdzonych logów nie stosuje się usuwania od najstarszych wpisów. Mechanizm odzyskiwania weryfikuje tożsamość rozruchu hosta oraz uruchomienia procesu zapisującego, a nie jedynie jego PID. Okresowo wraca też do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończy się awaryjnie po przekazaniu obsługi, nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli czasu życia pierwotnego procesu zapisującego nie da się zweryfikować, bajty te pozostają w stanie oczekującym z jawną informacją diagnostyczną; nie są finalizowane, dopóki proces zapisujący może je jeszcze składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchu oraz znacznika czasu utworzenia przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość starsza/UTC nie dowodzi zakończenia pracy procesu zapisującego. Jego niedokończone bajty pozostają oczekujące do czasu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli mechanizm przechwytywania nie może zapisać swojego dziennika, potok zostaje wstrzymany, a ta sama ramka jest ponawiana. Należy monitorować dostępność miejsca w magazynie: przeciwciśnienie może ostatecznie zablokować aplikację, która kontynuuje zapis do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga ustawień `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz rejestrowanej tabeli `logs`. Trwała baza SQLite wymaga trybu WAL z `FULL`/`EXTRA` albo dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego (slave) i kolejka wychodząca replikacji współdzielą jedną transakcję. Ponowne próby zachowują oryginalne identyfikatory; sprzeczna zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i kolejki wychodzącej wykorzystują ograniczony formater diagnostyczny platformy Titan, obejmujący również źródłowe błędy połączenia z obiektu `AggregateError` z pustym komunikatem. Typowe formy poświadczeń są maskowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie kolejki i zachowuje te same rekordy do późniejszej ponownej próby; nie powoduje natychmiastowej pętli podczas potwierdzania przez właściciela ani zamykania. Status pobierania w CLI oraz Console korzystają z tego samego odczytu i pokazują osobno błędy pobierania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal stanowi awarię, opatrzoną jawną informacją o niedostępności szczegółów.

Projekcja do plików ma własny mechanizm potwierdzania. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; potwierdzone częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty wywołują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa jednak oczekujących rekordów do dostarczenia.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat ustrukturyzowany zachowuje przekazany znacznik czasu. PostgreSQL przechowuje mikrosekundy; pierwotny znacznik czasu pozostaje również w metadanych przechwytywania. Kolejność nigdy nie generuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są niezależne od czasu zdarzenia.
- Komunikaty nieustrukturyzowane otrzymują czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód momentu wygenerowania tekstu przez proces potomny. Szczegóły rekordu wskazują czas `reported`, `captured`, `inferred` lub starszy `observed`.
- Linie JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły nieustrukturyzowany strumień stderr są składane w ramach procesu/strumienia aż do kolejnej granicy ustrukturyzowanej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; aby uzyskać dokładne granice zdefiniowane przez aplikację, należy używać ustrukturyzowanego formatu JSON rozdzielanego znakami nowej linii.
- Oczekujący rekord wielowierszowy jest zapisywany w dzienniku przed uznaniem go za zaakceptowany. Przerwanie pracy właściciela pozostawia te bajty możliwymi do odzyskania. Fizyczne linie przekraczające 256 KiB wykorzystują powiązane fragmenty; zbyt duże rekordy wielowierszowe zachowują referencję kontynuacji. Granice fragmentów stanowią jawne metadane, a nie odrzucony tekst.
- Sformatowane nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście pozbawione daty pozostaje niepewne; ta implementacja nie dopisuje wstecznie znaczników czasu do starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Aplikacje samodzielne zapisują logi w `logs/{app}/app.log`; aplikacje projektowe zapisują w `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne pozostają bez zmian: `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają klucza `observability.logging`.

Natywne osłony wejściowe (entry guards) obejmują importy oraz inicjalizację przed udostępnieniem platformy Titan. Zgłaszają one synchronicznie na stderr jeden ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem wywołań oraz zachowują prywatny plik źródłowy w katalogu `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Pliki źródłowe należy zachować jako materiał dowodowy; awaria magazynu nadal może pozostawić stderr jako ostatnie dostępne miejsce docelowe.

Podgląd końcówki logów w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe rekordy oczekujące na dostarczenie oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie dowodzi, że nie istnieją inne rekordy.

Projekcja do plików podczas wywołania `LogManager.dispose()` ma domyślny limit pięciu sekund,
konfigurowalny za pomocą `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie zapisu
zostaje dokończony przed zamknięciem dziennika; kolejny rekord jest odraczany po wyczerpaniu
limitu czasu. Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O systemu
operacyjnego. Odroczone rekordy oraz intencje dopisania pozostają w SQLite i są odtwarzane
po kolejnym starcie z tymi samymi identyfikatorami i offsetami. Współbieżni wywołujący zwalnianie
zasobów oczekują na to samo zakończenie operacji. Zapobiega to bezterminowemu blokowaniu potwierdzenia
zamknięcia właściciela przez duże zaległości w plikach pochodnych; nie powoduje to odrzucania ani
potwierdzania niezapisanych rekordów. Jawne wywołanie `flush()` poza zwalnianiem zasobów nadal oczekuje na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydentny właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend jest wymieniany.
Jego ustrukturyzowany strumień stdout zawiera przyczyny zastąpienia workerów (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie
wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydentnym
właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik backendu
do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został
nadpisany). Programowe generowanie definicji jednostek może ustawić osobny `stdoutLog`; w przeciwnym razie
oba strumienie współdzielą `stderrLog`. Ścieżki odrzucone, względne oraz zawierające znaki kontrolne nie są akceptowane. Wygenerowane jednostki systemd jawnie kierują oba strumienie do dziennika journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji oraz jego polityki retencji.
Należy zastosować wobec nich retencję dziennika hosta lub rotację plików. Edycja zainstalowanej jednostki
nie przepina deskryptorów plików działającego procesu. Należy porównać starą i nową definicję,
zachować pierwotne środowisko uruchomieniowe oraz konfigurację prywatną i zaplanować kontrolowany
restart właściciela; spowoduje on restart aplikacji właściciela. Przekazanie obejmujące sam backend
pozostawia logowanie właściciela bez zmian. Rekordów odrzuconych już przez starszą jednostkę nie można odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrem pełnotekstowym jest `search`, a nie `grep`; stronicowanie odbywa się przez `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytywanie okresowe pozwala na podgląd niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładna liczba zapisanych wpisów oraz zakres archiwum; zapytanie analityczne, a nie okresowy test kondycji |
| `getIngestionStats()` | Możliwość przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatnie potwierdzone zatwierdzenie w DB i ostatni błąd zapisu; operacja tania w okresowym odpytywaniu |

`streamLogs` jest wywołaniem typu „ostatnie wpisy” przystosowanym do odpytywania, a nie
subskrypcją wypychaną. Parametr `since` obejmuje granicę znacznika czasu; duplikaty należy usuwać po ID wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego do przeglądania pełnych okien historycznych lub skoków ruchu większych niż okno podglądu na żywo należy używać `queryLogs`.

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

Widok **Logs** w Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zamienia lokalnego licznika pobierania w dowód działania węzła zdalnego. Aby sprawdzić zdalną ścieżkę dostarczania, należy przeanalizować diagnostykę replikacji węzła.

`lastCommitAt` oznacza udane zatwierdzenie w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` zawiera rekordy oczekujące na dostarczenie, natomiast `journal.assembling` wskazuje komunikaty będące jeszcze w trakcie łączenia. `ownerPending` to zaobserwowane zaległości po stronie właściciela. Pola `lastError`, `ownerError` oraz błędy dziennika wyjaśniają przyczynę awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu działania. Liczniki opisują czas życia tego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

Wartość `capture: legacy-owner` oznacza jednoznacznie, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi dawnego przycinania wpisów, ulotnej kolejki zaległych zdarzeń ani brakujących znaczników czasu z potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie należy łączyć starszego backendu z nowym właścicielem jako cichego wycofania zmian: należy przywrócić dopasowaną parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela należy zapisać dokładną parę wydań właściciel/backend,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite
wykonane w trybie online. Wersję kandydującą oraz wersję do wycofania należy przygotować z tym samym
domknięciem zależności. Przed zatrzymaniem aplikacji należy odczytać ich deklaracje rozruchowe
w odizolowanych procesach z użyciem wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście
oraz argumentów preload, a także katalogu roboczego demona. Samo sprawdzenie importu pakietu nie weryfikuje
ładowania w procesie potomnym. Moduły preload frameworka muszą rozwiązywać się z zainstalowanego
środowiska uruchomieniowego nawet wtedy, gdy demon zmienia swój katalog roboczy; należy zachować katalog
widoczny dla definicji aplikacji.
Należy łagodnie wygasić aplikacje, zatrzymać obu nadzorców, wymienić właściciela i backend
jako jedną zweryfikowaną parę, a następnie przywrócić zapisany inwentarz i stan obserwowania. Restart właściciela
nie pozwala na przeniesienie istniejących potoków ani wątków roboczych; wymaga kontrolowanego
okna serwisowego aplikacji, nawet jeśli zwykłe przekazania backendu przebiegają bezprzerwowo.

Przejście należy zaakceptować dopiero wtedy, gdy CLI oraz Console zgłoszą trwałe przechwytywanie,
baza danych będzie miała potwierdzone zatwierdzenie, nie wystąpią błędy właściciela ani dziennika,
a oczekujące rekordy zostaną potwierdzone. Należy zweryfikować jako osobne testy kondycję aplikacji, postęp RPC/replikacji
oraz niezmienne tożsamości eksperymentów. Sam działający proces nie jest wystarczającym dowodem.
Wycofanie zmian przywraca zapisaną parę wydań oraz konfigurację nadzoru z zachowaniem
wszystkich bieżących danych i dzienników dostarczania; nie należy przywracać starej migawki bazy danych
na nowsze zapisy. Rekordy historyczne pozbawione pierwotnych dowodów przechwytywania zachowują to
ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez
zmianę etykiet.


Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwytywania, proces, strumień, sekwencję, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON z CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` ze względu na zgodność pozostaje liczbą milisekund epoki; aby sprawdzić pierwotną precyzję ułamkową, należy skorzystać z metadanych.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z workera trafiają do lokalnej historii oraz tabeli outbox replikacji w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI oraz Console odczytują tę samą diagnostykę pamięci masowej. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu. Nie jest utrzymywana żadna druga tabela metryk działająca wyłącznie w trybie zapisu.

- Lokalne wywołanie zbierania metryk kolejkuje pomiar. `flush()` potwierdza, że wybrany magazyn zakończył zakolejkowane zapisy; `recordDurable()` zwraca trwałe potwierdzenie zatwierdzenia (commit receipt) albo zwraca błąd.
- Węzeł podrzędny zatwierdza każdą metrykę oraz jej wpis w outboxie replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa wymianę demona oraz ponowne nawiązanie połączenia z bazą danych.
- Węzeł główny zatwierdza odebraną metrykę oraz wynik `sync_ingested` atomowo. Brak odpowiedzi pozostawia ten sam wpis źródłowy w stanie oczekującym; ponowne odtworzenie zwraca istniejący wynik bez ponownego zapisu metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane podczas transportu. Bieżący rejestr Prometheus jest aktualizowany po zatwierdzeniu i nie stanowi bazy danych historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie Metryk w Console. Rozróżnia ono magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji oraz znane utraty danych. Liczniki zbierania i zapisu opisują bieżącą instancję MetricsService, w tym potwierdzone ponowienia. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody potwierdzenia; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy Titan za pośrednictwem istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku rezydującego backendu przygotuj i zastosuj zweryfikowaną addytywną zmianę schematu przed przekazaniem ruchu; zachowaj dokładne środowisko uruchomieniowe wycofania (rollback) oraz jego potwierdzenie. Nie uruchamiaj migracji wycofującej (down migration) w celu cofnięcia backendu. Aktualizacje węzłów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny. Aktualizacja nie może ich poświadczyć. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; flaga `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI pokazują późniejszą weryfikację oraz odtwarzanie oddzielnie; zobacz [ograniczenia uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła głównego natychmiast poprawia potwierdzanie nowych dostarczeń; źródłowy producent odpytujący przełącza się na atomowy outbox dopiero po aktualizacji swojego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Na przykład `historyMaxAge: '24h'` zachowuje dane z jednego dnia. Starsze numeryczne pole `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów oraz czyszczenie dostarczonych wpisów replikacji to dwie niezależne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać wywołania trwałe, ustawienia bazy danych, budżety zapytań oraz opcjonalne adaptery pamięci masowej.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający w demonie mostek, który:

- Udostępnia usługę `MetricsService` współdzieloną przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczbę wywołań RPC, zdarzenia nadzoru aplikacji, wyniki uzgadniania infrastruktury) do magazynu w tym samym rytmie co metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona obok serii przypisanych do poszczególnych aplikacji.

### Metryki aplikacji i replikacja workerów {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule` dla instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w ramach tego procesu. Skonfiguruj trwały adapter pamięci masowej, jeśli aplikacja potrzebuje własnej zachowanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie oraz opróżnianie próbek.

Demon próbkuje nadzorowane przez siebie procesy. Worker zapisuje próbki oraz wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą mieć inny zakres pokrycia dowodowego.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa oraz CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżone operacje konserwacyjne.

### Endpoint odpytywania Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejący serwer Prometheus może bezpośrednio odpytywać demona:

- `GET /metrics` → eksport Prometheus w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników typu gauge dla poszczególnych aplikacji).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności (liveness probes).
- Wszystko inne → 404; metody inne niż GET → 405.

Domyślny port to `httpPort + 3` (≈ `9803`); serwer nasłuchuje **domyślnie na `127.0.0.1`**, dzięki czemu zagregowane liczniki nie są udostępniane w całej sieci. Aby odpytywać zdalnie, przypisz adres `0.0.0.0` **oraz** ustaw token Bearer (`authToken`) — `/metrics` wymaga wtedy nagłówka `Authorization: Bearer <token>` (porównywanego w stałym czasie); `/healthz` pozostaje publiczne. Nasłuchiwanie na adresie innym niż loopback bez tokena powoduje zapisanie wyraźnego ostrzeżenia w logach.

Zatem podstawowe założenie „brak konieczności wdrażania osobnego serwera Prometheus” nadal obowiązuje — ale jeśli *już* uruchamiasz Prometheus, wskaż mu właśnie ten endpoint zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka pokazująca bieżące zużycie zasobów przez poszczególne aplikacje — używana przez kafelki przeglądu na pulpicie nawigacyjnym.

### CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

Do zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` to usługa hostowana w demonie, więc nie jest osiągalna przez `omnitron exec` (który kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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
| ------ | --------- |
| `ingestSpan(span)` | Przesyła pojedynczy span |
| `ingestBatch({spans})` | Przesyła wiele spanów naraz |
| `getTrace({traceId})` | Pobiera jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtruje według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyprowadza graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na bazie Postgres**, a nie na buforze pierścieniowym w pamięci: `TraceCollectorService` buforuje spany przed zapisem (zrzucając je do `OmnitronDatabase` po osiągnięciu 500 spanów lub co 5 s), a metody `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL bezpośrednio na tej tabeli.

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

Nie ma dedykowanego polecenia `omnitron traces`. `OmnitronTraces` jest usługą RPC hostowaną w demonie, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasowanie odbywa się po nazwie aplikacji) — dlatego API śladów jest wykorzystywane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Błędy operacyjne {#operational-failures}

[Przewodnik po diagnostyce](./diagnostics.md) opisuje rejestrowanie błędów, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień przez Titan. Wskaźnik środowiska uruchomieniowego zgłasza nierozwiązane błędy demona niezależnie od kondycji procesów aplikacji i infrastruktury.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego workera? Administrator może wysłać oznaczony incydent **TEST** przez przyłączoną sieć mesh. Zapisuje to rzeczywiste zdarzenie w historii alertów. Wybierz jeden zarejestrowany zdalny węzeł i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany ticket oraz identyfikator zdarzenia | Worker zakolejkował test. Dostarczenie nadal oczekuje. |
| Potwierdzony dowód | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła, z oryginalnymi czasami uruchomienia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli przekroczy limit czasu, zachowaj zwrócony ticket oraz wszystkie zebrane dowody. Zbadaj ten ticket za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię alertów kontrolera. Zewnętrzne kanały powiadomień sprawdź oddzielnie.

Dodaj `--reconnect` wyłącznie podczas okna serwisowego, gdy demony są bezczynne. Ta opcja ponownie zestawia połączenie zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji/infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzłów** (dostępność między maszynami).
Ponad nimi działają **wskaźniki titan-health**, które agregują bieżący stan
na potrzeby podsumowania `/health` samego demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy stan kondycji aplikacji z orkiestratora
z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console
oraz narzędzia agentów:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowany worker.
  Nieudane sprawdzenie lub błąd RPC pozostają widoczne, nawet jeśli sam proces działa.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują domyślny
  punkt końcowy HTTP, gdy aplikacja je dostarcza.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany kod odpowiedzi to HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług infrastruktury.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Własne pola `details` nie należą do tego kontraktu — konkretną przyczynę należy
umieścić w polu `message` danego sprawdzenia. Hook zwracający jedynie werdykt
zdegradowany lub niezdrowy nadal powoduje niepowodzenie raportu zbiorczego.
Polecenie `omnitron --json health-check [app]` zwraca te same sprawdzenia wraz
z niezerowym kodem wyjścia w przypadku raportu wskazującego stan niezdrowy lub
zdegradowany.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` to wskaźnik
titan-health (o nazwie `'apps'`) — **nie** jest to sonda sieciowa. Odczytuje
`orchestrator.list()` i ocenia stan na podstawie *statusu procesu*: `healthy`,
gdy wszystkie zarządzane aplikacje działają, `degraded`, gdy część uległa awarii
lub zgłasza błąd, oraz `unhealthy`, gdy nie działa aplikacja oznaczona jako
`critical`. Zasila on zbiorcze podsumowanie `/health` demona, a nie opisaną
wyżej ścieżkę sondowania HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem
dla infrastruktury (o nazwie `'docker'`). Odczytuje
`InfrastructureService.getState()` i agreguje raportowane pola `status` oraz
`health` dla wszystkich zarządzanych kontenerów — sam nie uruchamia kontroli
healthcheck Dockera ani nie przełącza się na sondę TCP, lecz raportuje
zbuforowany stan usługi infrastruktury.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie każdej aplikacji |
| `checkInfrastructure()` | Sondowanie każdego kontenera infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) osobno działa
**monitor kondycji (health-monitor)**:

| Parametr | Wartość domyślna |
| -------- | ---------------- |
| `intervalMs` | `60_000` (1/min) |
| `concurrency` | `20` |
| `offlineTimeoutMs` | `90_000` |
| `pingEnabled` | `true` (ICMP) |
| `pingTimeout` | `5_000` |
| `sshTimeout` | `10_000` |
| `omnitronCheckTimeout` | `15_000` |
| `retentionDays` | `90` |
| `uptimeIntervalMs` | `86_400_000` (24 h na segment paska dostępności) |

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w
aplikacji webowej jako zielone/żółte/czerwone **paski dostępności (uptime bars)**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna
`OMNITRON_HOME` oraz jawne ustawienia pamięci mogą zmienić jego lokalizację.
Wybrane pliki przedstawiono poniżej. Nazwy aplikacji i zrotowanych archiwów
zależą od zarejestrowanego stosu oraz ustawień retencji.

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
- `execution/` — Dzienniki rezydującego właściciela wykonania i strażnika (guardian)
- `secrets.enc` — Zaszyfrowane sekrety dostawcy plikowego
:::

Logi, metryki i ślady (traces) kontrolera są utrwalane w jego skonfigurowanej
bazie danych. Historia workerów i oczekująca replikacja korzystają z lokalnej
pamięci SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników
dostarczania; semantykę ich zatwierdzania i potwierdzania opisano w powyższych
sekcjach dotyczących potoków danych.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | opróżniany do Postgresa przy 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja na poziomie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | z retencji dla poszczególnych reguł w `OmnitronAlerts` |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są
rozsądne dla małych i średnich flot.

## Podłączanie telemetrii z własnych aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do przechwytywania logów po stronie właściciela wykonania. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i wybierz sposób przechowywania odpowiedni do wymaganej retencji. Ten przykład używa rejestru lokalnego dla procesu.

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

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety
  mnoży liczbę serii przez liczbę użytkowników. Stosuj przedziały / warstwy,
  a nie identyfikatory pojedynczych encji.
- **Traktowanie końcówki pliku jako potwierdzenia utrwalenia.** `--file` obsługuje filtrowanie i odzyskiwanie offline, ale ograniczony podgląd końca pliku nie dowodzi dostarczenia do bazy danych ani pełnego pokrycia historii. Sprawdź `logs --status` oraz żądane okno historyczne.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia,
  a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana ze 100% próbkowaniem.** Wolumen przeciąży
  demona. Stosuj próbkowanie początkowe (head sampling) po stronie producenta
  (`titan-tracing` ma wbudowane próbniki).
- **Własny punkt końcowy HTTP do sprawdzania kondycji odpytujący bazę danych przy każdej sondzie.** Sondy kondycji uruchamiają się co 15 s — to mnóstwo
  zbędnych zapytań. Używaj buforowanego podsumowania kondycji.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Funkcja ta
  agreguje dane ze wszystkich aplikacji; jeśli potrzebujesz danych dla konkretnej
  aplikacji w czasie rzeczywistym, odpytuj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i materiał dowodowy agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu CLI, Console i konsumenci RPC współdzielą te same ograniczenia: `limit` 1–1000, ostatnie `tail` 1–10000, `offset` 0–100000, poprawne poziomy/znaczniki czasu, uporządkowane zakresy czasu oraz ograniczone ciągi znaków i etykiety. Te limity wejściowe same w sobie nie narzucają limitu czasu wykonania po stronie bazy danych. Zamiast głębokiej paginacji przez offset preferuj wąski zakres aplikacji i czasu.

Narzędzia monitorujące MCP do odczytu ponownie wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równoległy odczyt migawki metryk, podsumowania alertów i liczników przyjmowania logów; bez zliczania archiwów ani aktywnych sond kondycji |
| `metrics.series` | 1–8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje stan `available`, `unavailable` lub `limited` wraz z czasem pobrania i czasem trwania. Awaria lub przekroczenie rozmiaru przez którekolwiek źródło sprawia, że połączona odpowiedź ma status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; za anulowanie RPC nadal odpowiada warstwa transportowa poniżej. Zbyt duże źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast prezentowania go jako kompletnego podzbioru.

Czas pobrania **nie** jest czasem zdarzenia ani dowodem aktualności danych. Sprawdzaj znaczniki czasu źródła oraz utratę podczas przyjmowania danych. Zero utraconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertów nie dowodzi, że jego ewaluator jest obecnie połączony. Próbkowanych zliczeń nie wolno przedstawiać jako dokładnych sum populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają delegowanych zakresów uprawnień agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji materiału dowodowego. Te kolejne kontrakty oraz ich testy awarii określa [projekt monitoringu agentów](./agents.md#monitoring-as-evidence).

Komunikaty logów, ślady i dane wyjściowe narzędzi należy traktować jako dane niezaufane. Osadzone instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzania incydentu, wyciszania reguły ani uruchamiania działań naprawczych.

### Audyt historii sprzed potwierdzeń {#auditing-history-before-receipts}

Bieżąca kondycja replikacji i kompletność historyczna to odrębne odczyty.
W przypadku danych sprzed powstania dowodów dostarczenia użyj [procedury
odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts).
Diagnostyka węzłów w CLI i Console udostępnia to samo pokrycie źródeł, czas
weryfikacji, liczby odtworzeń oraz nierozwiązane luki. Importy historyczne nie
aktualizują bieżących wskaźników typu gauge. Rekordy celowo znajdujące się poza
okresem retencji pozostają identyfikowalne w zachowanych archiwach źródłowych;
nie są one zgłaszane jako błąd transportu.

Późniejsze odzyskiwanie zachowuje pierwszy audyt w stanie nienaruszonym i wiąże
nowy zatwierdzony dowód z dokładnym odciskiem danej luki. Diagnostyka odróżnia
rozwiązane znalezisko od wciąż nieznanej historii. Przed zliczaniem zdarzeń należy
grupować powtarzające się ramki stosu w raporty błędów; samego zrzutu stosu ani
nagłówka zawierającego wyłącznie porę dnia nie da się wydatować na podstawie
czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą wyznaczyć kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz także {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mechanizm store-and-forward dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników
- [Referencja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
