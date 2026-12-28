---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "607bba01059dd0bb"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady i sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanej pamięci masowej. Działający demon nie oznacza pełnej instrumentacji. Konfiguracja bazowa nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, aby było wiadomo, które ustawienie zmienić i jaką pamięć masową sprawdzić, gdy coś pójdzie nie tak.

Zweryfikowano na podstawie `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Pamięć masowa | Udostępnianie |
| ------ | ---------- | ------------- | ------------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, pamięć Titan oraz `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i skrzynka nadawcza na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowanie zapisu | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | Okno kroczące w magazynie stanu / historia węzłów | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

## Logi {#logs}

### Przechwytywanie, utrwalanie i ponowne odtwarzanie {#capture-persistence-and-replay}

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

Titan PM instaluje przechwytywanie wyjścia jeszcze przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, aby wyjście trafiło do pamięci masowej. Strumienie stdout i stderr z różnych instancji procesów są składane oddzielnie. Ten sam rekord kanoniczny zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu pamięci Omnitron. Wykorzystują one SQLite WAL z ustawieniem `synchronous=FULL` i prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Wobec niepotwierdzonych logów nie stosuje się usuwania od najstarszych. Odzyskiwanie sprawdza tożsamość rozruchu hosta oraz uruchomienia procesu piszącego, a nie tylko sam PID. Okresowo wraca ono do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończył działanie po przekazaniu obsługi, nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli czasu życia pierwotnego procesu piszącego nie można zweryfikować, bajty te pozostają w stanie oczekującym z jawną diagnostyką; nie są finalizowane, dopóki proces piszący może je nadal składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość starsza/UTC nie dowodzi zakończenia pracy procesu piszącego. Jego niedokończone bajty pozostają oczekujące do czasu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli przechwytywanie nie może zapisać do swojego dziennika, potok zostaje wstrzymany, a ta sama ramka jest ponawiana. Monitoruj dostępność miejsca w pamięci masowej: przeciwciśnienie może z czasem zablokować aplikację, która nadal zapisuje do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz logowanej tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` lub dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego i skrzynka nadawcza replikacji współdzielą jedną transakcję. Ponowne próby zachowują pierwotne identyfikatory; kolidująca zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i skrzynki nadawczej korzystają z ograniczonego formatera diagnostycznego Titan, uwzględniającego bazowe błędy połączenia w `AggregateError` z pustym komunikatem. Typowe formy danych uwierzytelniających są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie i zachowuje te same rekordy do późniejszej ponownej próby; nie zapętla się natychmiast podczas potwierdzania przez właściciela ani podczas zamykania. Status pozyskiwania w CLI i Console korzystają z tego samego odczytu i pokazują osobno błędy pozyskiwania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal stanowi błąd, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własne potwierdzanie. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; udowodnione częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane z operacjami dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa oczekujących rekordów dostarczania.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat ustrukturyzowany zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; pierwotny znacznik czasu przetrwa również w metadanych przechwytywania. Porządkowanie nigdy nie dopisuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Komunikaty nieustrukturyzowane zawierają czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu określają czas jako `reported`, `captured`, `inferred` lub starszy `observed`.
- Wiersze JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły nieustrukturyzowany strumień stderr są składane per proces/strumień do następnej granicy ustrukturyzowanej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; aby uzyskać dokładne granice zdefiniowane przez aplikację, używaj ustrukturyzowanego formatu JSON rozdzielanego znakami nowej linii.
- Oczekujący rekord wielowierszowy jest zapisywany w dzienniku, zanim zostanie uznany za zaakceptowany. Przerwanie działania właściciela pozostawia te bajty możliwe do odzyskania. Wiersze fizyczne powyżej 256 KiB wykorzystują powiązane fragmenty; zbyt duże rekordy wielowierszowe zachowują referencję kontynuacji. Granice fragmentów stanowią jawne metadane, a nie odrzucony tekst.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Aplikacje samodzielne zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy błędów i błędów krytycznych trafiają także do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne to nadal `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania per aplikacja wykorzystują `observability.logging`.

Natywne strażniki wejścia obejmują importy i inicjalizację przed udostępnieniem Titan. Zgłaszają one synchronicznie do stderr jeden ustrukturyzowany błąd z czasem UTC, identyfikatorem, komponentem i stosem oraz zachowują prywatny plik źródłowy w katalogu `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki poprzez swój trwały dziennik z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako dowód; awaria pamięci masowej nadal może sprawić, że stderr pozostanie jedynym dostępnym miejscem docelowym.

Ogon w pamięci jest ograniczonym widokiem pomocniczym. Historia bazy danych, trwałe oczekujące dostarczanie i rotowane pliki mają odrębną retencję i dostępność; zapełnione okno na żywo nie oznacza, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet,
konfigurowalny za pomocą `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord w trakcie
przetwarzania kończy się przed zamknięciem dziennika; kolejny rekord zostaje odroczony po
wygaśnięciu budżetu. Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O
systemu operacyjnego. Odroczone rekordy i intencje dopisania pozostają w SQLite i są
odtwarzane po następnym uruchomieniu z tymi samymi identyfikatorami i offsetami.
Równolegli wywołujący zamykanie oczekują na to samo zakończenie. Zapobiega to sytuacji,
w której duże zaległości w plikach pochodnych bezterminowo wstrzymują potwierdzenie
zamknięcia właściciela; nie powoduje to odrzucenia ani potwierdzenia niezapisanych rekordów.
Jawne wywołanie `flush()` poza zamykaniem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydentny właściciel wykonania utrzymuje pule workerów nawet podczas wymiany backendu.
Jego strukturalne wyjście stdout zawiera przyczyny wymiany workerów (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie
wyłącznie strumienia stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydentnym
właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik backendu
do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został nadpisany). Programowe generowanie jednostek może ustawić osobny
`stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki porzucające wyjście,
ścieżki względne oraz zawierające znaki sterujące są odrzucane. Wygenerowane jednostki systemd
jawnie kierują oba strumienie do dziennika:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki procesów nadzorujących są oddzielone od archiwum logów aplikacji
oraz jego polityki retencji. Zastosuj do nich retencję dziennika hosta lub rotację plików.
Edycja zainstalowanej jednostki nie przełącza deskryptorów plików działającego procesu.
Przejrzyj starą i nową definicję, zachowaj oryginalną konfigurację środowiska uruchomieniowego
oraz prywatną konfigurację, a następnie zaplanuj kontrolowany restart właściciela — spowoduje on
restart zarządzanych przez niego aplikacji. Przekazanie obejmujące wyłącznie backend pozostawia
logowanie właściciela bez zmian. Wpisów już odrzuconych przez starszą jednostkę nie można odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrowanie pełnotekstowe to `search`, a nie `grep`; stronicowanie za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytuj okresowo, aby śledzić logi niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładne liczby zapisanych wpisów oraz zakres archiwum; zapytanie analityczne, a nie okresowe sprawdzenie kondycji |
| `getIngestionStats()` | Możliwość przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatnie potwierdzone zatwierdzenie w DB i ostatni błąd zapisu; niskokosztowe przy odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do odpytywania (polling), a nie
subskrypcja wypychana (push). Parametr `since` obejmuje swoją granicę znacznika czasu; deduplikuj wyniki po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego używaj `queryLogs` do przeglądania pełnych okien historycznych lub skoków ruchu większych niż bieżący ogon.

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

Widok **Logs** w konsoli Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Lokalne pliki stdout/stderr uruchomienia można również odczytać za pomocą `OmnitronLogs.readLocalLaunchLogs(...)`. Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zmienia lokalnego licznika pozyskiwania danych w dowód pochodzący ze zdalnego węzła. Aby zbadać ścieżkę dostarczania zdalnego, sprawdź diagnostykę replikacji węzła.

`lastCommitAt` oznacza pomyślne zatwierdzenie w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty wciąż łączone w całość. `ownerPending` to zaobserwowana kolejka zaległości po stronie właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają przyczynę awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia bieżącego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza jednoznacznie, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi dawnego ucinania danych, ulotnej kolejki zdarzeń ani brakujących znaczników czasu na potokach. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć dopasowaną parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciel/backend,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite
wykonane w trybie online. Przygotuj wersję kandydującą oraz wersję do wycofania z tym samym domknięciem zależności.
Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe w izolowanych procesach,
używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście, argumentów preload oraz
katalogu roboczego demona. Samo sprawdzenie importu pakietu nie weryfikuje
ładowania w procesach potomnych. Mechanizmy preload frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego
nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widoczny
dla definicji aplikacji.
Łagodnie wygaś ruch aplikacji, zatrzymaj oba procesy nadzorujące, wymień właściciela i backend
jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwacji. Restart
właściciela nie może przenieść istniejących potoków i wątków roboczych; wymaga kontrolowanego
okna serwisowego dla aplikacji, nawet jeśli zwykłe przekazania backendu przebiegają bezprzerwowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI i Console raportują trwałe przechwytywanie, baza danych
ma potwierdzone zatwierdzenie, nie występują błędy właściciela ani dziennika, a oczekujące rekordy są
potwierdzane. Zweryfikuj kondycję aplikacji, postęp RPC/replikacji oraz niezmienne
identyfikatory eksperymentów w ramach oddzielnych kontroli. Sam działający proces nie jest wystarczający.
Wycofanie zmian przywraca zapisaną parę wydań oraz konfigurację nadzoru, zachowując
wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych zapisów starą migawką bazy danych. Historyczne rekordy pozbawione oryginalnego dowodu przechwycenia zachowują to
ograniczenie po aktualizacji; ich pierwotnych znaczników czasu nie da się odtworzyć przez
zmianę etykiet.

Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwycenia, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Format JSON w CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` pozostaje wyrażone w milisekundach epoki ze względu na kompatybilność; użyj metadanych, aby sprawdzić pierwotną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Daemon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z węzłów roboczych trafiają do lokalnej historii oraz skrzynki wychodzącej replikacji w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w PostgreSQL. CLI i Console odczytują tę samą diagnostykę pamięci masowej. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk daemona korzysta z adapterów SQL biblioteki Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych daemonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu danych. Nie jest utrzymywana żadna druga tabela metryk wyłącznie do zapisu.

- Lokalne wywołanie zbierania umieszcza pomiar w kolejce. `flush()` potwierdza, że wybrany magazyn zakończył zakolejkowane zapisy; `recordDurable()` zwraca potwierdzenie trwałego zatwierdzenia lub odrzuca wywołanie.
- Węzeł podrzędny zatwierdza każdą metrykę oraz odpowiadający jej wpis w skrzynce wychodzącej replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa podmianę daemona i ponowne połączenie z bazą danych.
- Węzeł główny zatwierdza otrzymaną metrykę oraz wynik `sync_ingested` atomowo. Brak odpowiedzi pozostawia ten sam wpis źródłowy jako oczekujący; ponowne odtworzenie zwraca istniejący wynik bez dwukrotnego zapisu metryki.
- Oryginalne znaczniki czasu próbek i etykiety węzła źródłowego są zachowywane podczas transportu. Rejestr Prometheus działający na żywo jest aktualizowany po zatwierdzeniu i nie pełni roli bazy danych historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie metryk w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą funkcji `metricsStorageReading(status, now?)` z `@omnitron-dev/omnitron/metrics-storage-reading`, zwracającej `{ severity, summary, detail }`. Rozróżnia ona pamięć trwałą, ulotną i nieznaną, zakolejkowane próbki/bajty, zakończone zapisy, błędy, błędy retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL) oraz znane straty. Liczniki zbierania/zapisu opisują bieżącą instancję MetricsService, w tym potwierdzone ponowienia. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody zapisu; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC ani pusta kolejka nie są traktowane jako zamiennik potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` biblioteki Titan oraz indeksy w ramach istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku rezydującego backendu przygotuj i zastosuj zweryfikowane addytywne przejście schematu przed przekazaniem ruchu; zachowaj jego dokładne środowisko wykonawcze wycofywania (rollback) oraz potwierdzenie. Nie uruchamiaj migracji wstecznej (down migration), aby wycofać backend. Aktualizacje węzłów podrzędnych korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowody historyczne. Aktualizacja nie może ich poświadczyć wstecznie. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; flaga `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI prezentują późniejszą weryfikację oraz odtwarzanie oddzielnie — zobacz [ograniczenia uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła głównego natychmiast poprawia potwierdzanie nowych dostarczeń; producent odpytujący po stronie źródłowej przełącza się na atomową skrzynkę wychodzącą dopiero po aktualizacji swojego backendu.

Zwykłe bufory zbierania są ograniczone rozmiarem i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Przykładowo, `historyMaxAge: '24h'` przechowuje dane z jednego dnia. Starsze pole numeryczne `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów i usuwanie dostarczonych wpisów replikacji to dwie oddzielne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać szczegóły trwałych wywołań, ustawień bazy danych, budżetów zapytań i opcjonalnych adapterów pamięci masowej.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz daemona mostek, który:

- Udostępnia `MetricsService` współdzielony przez usługi daemona.
- Przesyła wewnętrzne metryki daemona (liczbę wywołań RPC, zdarzenia nadzoru nad aplikacjami, wyniki uzgadniania infrastruktury) do magazynu danych z taką samą częstotliwością jak metryki aplikacji.
- Generuje serie na poziomie daemona o nazwach `omnitron_*` obok serii dla poszczególnych aplikacji.

### Metryki aplikacji i replikacja węzłów roboczych {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule`, aby używać instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w danym procesie. Skonfiguruj trwały adapter pamięci masowej, jeśli aplikacja potrzebuje własnej zachowywanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje rejestrowanie, odpytywanie i opróżnianie próbek.

Daemon próbkuje nadzorowane przez siebie procesy. Węzeł roboczy zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowód dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą mieć inne pokrycie dowodowe.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Daemon rejestruje chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk biblioteki Titan. Aplikacja webowa oraz CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżone operacje utrzymaniowe.

### Punkt końcowy odpytywania Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki, samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejąca instancja Prometheus może odpytywać daemona bezpośrednio:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników typu gauge dla poszczególnych aplikacji).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności (liveness probes).
- Wszystko inne → 404; żądania inne niż GET → 405.

Domyślny port to `httpPort + 3` (≈ `9803`); **domyślnie nasłuchuje na `127.0.0.1`**, aby zagregowane liczniki nie były wystawione na całą sieć. Aby umożliwić zdalne odpytywanie, powiąż serwer z `0.0.0.0` **oraz** ustaw token bearer (`authToken`) — `/metrics` wymaga wtedy nagłówka `Authorization: Bearer <token>` (porównywanego w czasie stałym); `/healthz` pozostaje publiczny. Powiązanie z adresem innym niż loopback bez tokena powoduje zapisanie wyraźnego ostrzeżenia w logach.

Podstawowe założenie „brak konieczności wdrażania osobnego Prometheus” nadal więc obowiązuje — ale jeśli *już* utrzymujesz Prometheus, wskaż mu właśnie ten punkt końcowy zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka przedstawiająca bieżące zużycie zasobów — wykorzystywana przez kafelki przeglądu na pulpicie.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # include local PostgreSQL lock/wait observations
```

W przypadku zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` to usługa hostowana przez daemona, dlatego nie jest osiągalna przez `omnitron exec` (które kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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
| `getServiceMap()` | Wyliczony graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na Postgresie**, a nie na buforze pierścieniowym w pamięci: `TraceCollectorService` buforuje zapis spanów (zapisując je do `OmnitronDatabase` po osiągnięciu 500 spanów lub co 5 s), natomiast `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL na tej tabeli.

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

Nie ma dedykowanego polecenia `omnitron traces`. `OmnitronTraces` to usługa RPC hostowana przez daemona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje po nazwie aplikacji) — dlatego API śladów jest wykorzystywane przez stronę `/traces` w aplikacji webowej, a nie z poziomu CLI.

## Awarie operacyjne {#operational-failures}

[Przewodnik diagnostyczny](./diagnostics.md) opisuje przechwytywanie awarii, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień przez Titan. Wskaźnik środowiska wykonawczego raportuje nierozwiązane awarie daemona niezależnie od stanu procesów aplikacji i kondycji infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja po stronie daemona, formularze reguł w Console oraz `omnitron doctor` współdzielą jeden moduł bez zależności zewnętrznych, `@omnitron-dev/omnitron/alerts`, dzięki czemu reguły niemożliwe do sparsowania przez ewaluator są odrzucane przed utworzeniem, zamiast pozostawać pozornie poprawne.

Pięć akceptowanych form wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w `ALERT_EXPRESSION_HELP`) to:

| Forma wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Kontrola kondycji kontenera infrastruktury |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas walidacji aktualizacji częściowej (`OmnitronAlerts.updateRule`), aby pominięte pola pozostały nieobecne. `@omnitron-dev/omnitron/alerts` eksportuje także `ALERT_QUERY_LIMIT`, wspólne ograniczenie stosowane przez zapytania o listę alertów w daemonie i Console. Aktualizacje oraz usunięcia reguł przyjmują opcjonalne pole `expectedRevision` (`AlertRuleTarget`), chroniące przed współbieżnymi zmianami, podczas gdy `getActiveAlerts({ inboxFor })` i `markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

Polecenie `omnitron audit` oraz widok Audit w Console współdzielą moduł `@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia audytowanego działania bez zależności od Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub przyjmuje `'failed'`, gdy `action` kończy się na `.failed` (zwracając `null`, jeśli żadna z tych wartości nie została zapisana). `outcomeReason` wyodrębnia `details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu wywołujący nie powielają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego węzła roboczego? Administrator może wysłać incydent oznaczony jako **TEST** przez zarejestrowaną sieć mesh. Powoduje to zapisanie rzeczywistego zdarzenia w historii alertów. Wybierz jeden zarejestrowany zdalny węzeł i podaj jego pełny identyfikator.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany ticket i identyfikator zdarzenia | Węzeł roboczy umieścił test w kolejce. Dostarczenie nadal oczekuje. |
| Potwierdzony dowód | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła, z pierwotnymi czasami wyzwolenia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj zwrócony ticket oraz wszelkie dowody. Sprawdź ten ticket za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię alertów kontrolera. Zewnętrzne kanały powiadomień sprawdź osobno.

Dodaj `--reconnect` wyłącznie podczas okna serwisowego z bezczynnymi daemonami. Ta opcja ponownie zestawia połączenie zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji i infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzłów** (dostępność między maszynami). Ponad
nimi działają **wskaźniki titan-health**, które agregują bieżący stan na
potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy stan kondycji aplikacji z orkiestratora
z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console
oraz narzędzia agentowe:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowanego
  workera. Nieudane sprawdzenie lub błąd RPC pozostają widoczne, nawet jeśli
  proces działa.
- **Zadeklarowana gotowość** — skonfigurowane pomiary gotowości zastępują
  domyślny endpoint HTTP, gdy zostaną dostarczone przez aplikację.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany
  jest kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług
  infrastrukturalnych.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Własne pola `details` nie należą do tego kontraktu — użyteczną przyczynę problemu
należy umieścić w polu `message` konkretnego sprawdzenia. Hook, który zwraca
wyłącznie werdykt o stanie zdegradowanym lub niezdrowym, nadal powoduje
niepowodzenie zbiorczego raportu. Polecenie `omnitron --json health-check [app]`
zwraca te same sprawdzenia z niezerowym kodem wyjścia w przypadku raportu
o stanie niezdrowym lub zdegradowanym.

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
titan-health (o nazwie `'apps'`), a **nie** sondą sieciową. Odczytuje listę
z `orchestrator.list()` i ocenia kondycję według *stanu procesu*: `healthy`, gdy
wszystkie zarządzane aplikacje działają, `degraded`, gdy część z nich uległa
awarii lub zgłasza błąd, oraz `unhealthy`, gdy aplikacja oznaczona jako
`critical` jest wyłączona. Zasila on zbiorcze podsumowanie `/health` demona,
a nie opisaną wyżej ścieżkę sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem dla
infrastruktury (o nazwie `'docker'`). Odczytuje wynik
`InfrastructureService.getState()` i agreguje raportowane przez zarządzane
kontenery wartości `status` oraz `health` — nie uruchamia samodzielnie
mechanizmów healthcheck Dockera ani nie przełącza się na sondy TCP, lecz
raportuje stan zapisany w pamięci podręcznej usługi infrastrukturalnej.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie wszystkich aplikacji |
| `checkInfrastructure()` | Sondowanie wszystkich kontenerów infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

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
| `uptimeIntervalMs` | `86_400_000` (24 godz. na segment paska dostępności) |

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana
w aplikacji webowej jako zielono-żółto-czerwone **paski dostępności**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna
`OMNITRON_HOME` oraz jawne ustawienia pamięci mogą zmienić tę lokalizację.
Wybrane pliki przedstawiono poniżej. Nazwy aplikacji oraz zrotowanych archiwów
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
        - `{app}/` — Logi aplikacji projektu i zrotowane archiwa
- `execution/` — Dzienniki rezydującego właściciela wykonania i guardiana
- `secrets.enc` — Starszy jednorazowy plik importu (migrowany do `daemon-state.db` i usuwany przy pierwszym załadowaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie
danych. Historia workera i oczekująca replikacja korzystają z lokalnej bazy
SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania;
semantykę zatwierdzania i potwierdzania odbioru opisano w powyższych sekcjach
dotyczących potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do momentu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zrzucane do Postgresa przy 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie i przechowywanie w warstwie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | zgodnie z retencją poszczególnych reguł w `OmnitronAlerts` |

Dostosuj retencję do dostępnego budżetu przestrzeni dyskowej; wartości domyślne
są rozsądne dla małych i średnich flot.

## Podłączanie telemetrii z własnych aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do mechanizmu
przechwytywania logów właściciela wykonania. Aby dodać metryki specyficzne dla
aplikacji, zarejestruj moduł metryk i wybierz magazyn danych odpowiedni do
wymaganej retencji. Poniższy przykład wykorzystuje rejestr lokalny dla procesu.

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

Metryki procesu demona i replikacja działają niezależnie od tego rejestru.
W przypadku sprawdzeń gotowości specyficznych dla aplikacji skonfiguruj
[moduł kondycji Titan](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety
  mnoży liczbę serii przez liczbę użytkowników. Stosuj przedziały lub poziomy,
  a nie identyfikatory pojedynczych encji.
- **Traktowanie ogona pliku jako potwierdzenia utrwalenia.** Flaga `--file` obsługuje filtrowanie i odzyskiwanie offline, ale ograniczony podgląd końcówki pliku nie dowodzi dostarczenia do bazy danych ani kompletności historii. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji dla trwałego magazynu metryk.** Dysk się zapełnia,
  a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy 100% próbkowaniu.** Wolumen danych przeciąży
  demona. Stosuj próbkowanie początkowe po stronie producenta (`titan-tracing`
  ma wbudowane samplery).
- **Własny endpoint HTTP kondycji odpytujący bazę danych przy każdej sondzie.**
  Sondy kondycji działają co 15 s — to mnóstwo zbędnych zapytań. Użyj
  buforowanego podsumowania kondycji.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje
  ono dane między aplikacjami; jeśli potrzebujesz danych w czasie rzeczywistym
  dla pojedynczej aplikacji, odpytaj `OmnitronMetrics.querySeries` z odpowiednim
  filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu klienci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, ostatnie `tail` 1–10000, `offset` 0–100000, poprawne poziomy i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone ciągi znaków i etykiety. Same ograniczenia wejściowe nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji przez `offset` wybieraj wąski zakres aplikacji i czasu.

Czytniki monitoringu MCP korzystają z tych samych usług:

| Narzędzie | Zakres odczytu i budżet |
| --- | --- |
| `monitoring.snapshot` | Migawka metryk, podsumowanie alertów i liczniki przyjmowania logów równolegle; bez zliczania archiwów i bez aktywnych sond kondycji |
| `metrics.series` | 1–8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje stan `available`, `unavailable` lub `limited` wraz z czasem pobrania i czasem trwania. Awaria źródła lub przekroczenie rozmiaru powodują oznaczenie łącznej odpowiedzi jako `partial`. Każde źródło ma budżet odpowiedzi 64 KiB oraz pięciosekundowy limit czasu diagnostyki; anulowanie RPC nadal należy do warstwy transportu. Zbyt obszerne źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast być prezentowane jako kompletny podzbiór.

Czas pobrania **nie** jest czasem zdarzenia ani dowodem aktualności danych. Sprawdzaj źródłowe znaczniki czasu oraz straty przy przyjmowaniu danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertów nie dowodzi, że ich ewaluator jest obecnie połączony. Próbkowanych zliczeń nie wolno przedstawiać jako dokładnych sum populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanego czasu przechowywania dowodów. Dokument [projekt monitoringu dla agentów](./agents.md#monitoring-as-evidence) definiuje te kolejne kontrakty oraz ich testy awarii.

Traktuj komunikaty logów, ślady oraz wyjście narzędzi jako niezaufane dane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzenia incydentu, wyciszenia reguły ani uruchomienia działań naprawczych.

### Audyt historii sprzed potwierdzeń odbioru {#auditing-history-before-receipts}

Bieżąca kondycja replikacji i kompletność historyczna to dwa oddzielne odczyty.
W przypadku danych sprzed wprowadzenia dowodów dostarczenia użyj [procedury
odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts).
Diagnostyka węzłów w CLI i Console udostępnia to samo pokrycie źródeł, czas
weryfikacji, liczniki odtworzeń oraz nierozwiązane luki. Importy historyczne nie
aktualizują bieżących wskaźników typu gauge. Wpisy wyłączone z bieżącego okna
przechowywania zgodnie z konfiguracją nadal można zidentyfikować w zachowanych
archiwach źródłowych; nie są one traktowane jako błąd transportu.

Późniejsze odzyskiwanie zachowuje pierwszy audyt w stanie nienaruszonym i wiąże
nowy zatwierdzony dowód z dokładnym odciskiem luki. Diagnostyka odróżnia
rozwiązane znaleziska od nadal nieznanej historii. Przed zliczeniem zdarzeń
zgrupuj powtarzające się ramki stosu w raporty błędów; sam zrzut stosu lub
nagłówek zawierający wyłącznie porę dnia nie pozwala na datowanie na podstawie
czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą nakreślić kontekst, ale
same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz także {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie typu store-and-forward dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
