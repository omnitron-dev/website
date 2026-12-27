---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady oraz sygnały stanu przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "ceb9b6c089655e9e"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady i sygnały stanu przez platformy Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanego magazynu danych. Działający demon nie oznacza pełnej instrumentacji. Podstawowa konfiguracja nie wymaga osobnego wdrożenia systemów Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, aby było wiadomo, który
parametr dostosować i który magazyn danych sprawdzić, gdy coś pójdzie
nie tak.

Zweryfikowano na podstawie `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Magazyn | Udostępnianie |
| ------ | ----- | ------- | -------- |
| **Logi** | przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | prywatne dzienniki dostarczania SQLite; pliki dla każdej aplikacji; tabela `logs` w PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia i kolejka wychodząca (outbox) SQLite na węzłach roboczych | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowany zapis | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Stan** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor stanu `OmnitronNodes` (flota) | okno przesuwne w magazynie stanu (state-store) / historii węzłów | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instaluje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym również dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Niepowodzenie inicjalizacji nie wymaga istnienia obiektu `WorkerHandle`, aby wyjście trafiło do magazynu danych. Strumienie stdout i stderr z różnych instancji procesów są składane osobno. Ten sam kanoniczny rekord zasila pliki, bazę danych i replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu danych Omnitron. Korzystają one z SQLite WAL z ustawieniem `synchronous=FULL` i prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Wobec niepotwierdzonych logów nie stosuje się usuwania od najstarszych. Mechanizm odzyskiwania weryfikuje tożsamość uruchomienia hosta oraz tożsamość startu procesu zapisującego, a nie sam jego identyfikator PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończył działanie awaryjnie po przekazaniu obsługi (handoff), nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli nie da się zweryfikować cyklu życia pierwotnego procesu zapisującego, bajty te pozostają w stanie oczekiwania z jawnym komunikatem diagnostycznym; nie są finalizowane, dopóki proces zapisujący może je jeszcze składać. W systemie macOS wszystkie czytniki procesów używają UUID sesji rozruchu oraz znacznika czasu uruchomienia procesu jawnie zapisanego w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja tekstowa albo mieszana tożsamość starszego typu i UTC nie dowodzą, że proces zapisujący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do czasu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany uruchomienia hosta. Jeśli mechanizm przechwytywania nie może zapisać swojego dziennika, potok zostaje wstrzymany i ta sama ramka jest ponawiana. Monitoruj dostępność przestrzeni dyskowej: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz tabeli `logs` typu logged. Trwała baza SQLite wymaga trybu WAL z `FULL`/`EXTRA` albo dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego oraz outbox replikacji współdzielą jedną transakcję. Ponowienia zachowują pierwotne identyfikatory; sprzeczna zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Awarie bazy danych i mechanizmu outbox wykorzystują formater diagnostyczny Titan o ograniczonym rozmiarze wyjścia, w tym bazowe błędy połączenia z obiektu `AggregateError` o pustym komunikacie. Popularne formaty poświadczeń są maskowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie kolejki i zachowuje te same rekordy do późniejszego ponowienia; nie wchodzi w natychmiastową pętlę podczas potwierdzania przez właściciela ani podczas zamykania. Status przyjmowania logów w CLI oraz w Console korzysta z tego samego odczytu i prezentuje osobno błędy przyjmowania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal stanowi awarię, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własne potwierdzenie. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotne przesunięcie (offset). Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; udowodnione częściowe dopisanie jest odtwarzane od tego przesunięcia. Niepowiązane lub zastąpione bajty wywołują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z ustawieniami `maxSize`/`maxFiles`; nie usuwa oczekujących rekordów dostarczania.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat strukturalny zachowuje przekazany znacznik czasu. PostgreSQL przechowuje mikrosekundy; pierwotny znacznik czasu zachowywany jest również w metadanych przechwytywania. Porządkowanie nigdy nie generuje sztucznych ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są niezależne od czasu zdarzenia.
- Komunikaty niestrukturalne otrzymują czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu oznaczają czas jako `reported`, `captured`, `inferred` albo starszy `observed`.
- Wiersze JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągłe niestrukturalne wyjście stderr są składane w obrębie procesu/strumienia aż do następnej granicy strukturalnej albo 100 ms bezczynności. Dowolne wyjście zwykłego tekstu nie ma uniwersalnego protokołu wyznaczania granic komunikatów; używaj strukturalnego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice definiowane przez aplikację.
- Oczekujący komunikat wielowierszowy trafia do dziennika, zanim zostanie uznany za przyjęty. Przerwanie działania właściciela pozostawia te bajty gotowe do odzyskania. Fizyczne wiersze powyżej 256 KiB wykorzystują powiązane fragmenty; ponadwymiarowe rekordy wielowierszowe zachowują odwołanie do kontynuacji. Granice fragmentów są jawnymi metadanymi, a nie odrzuconym tekstem.
- Czytelne nagłówki (pretty) zawierające wyłącznie godzinę wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i awarie uruchamiania {#files-and-startup-failures}

Aplikacje samodzielne zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy poziomu error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Domyślne wartości to nadal `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają `observability.logging`.

Natywne strażniki wejściowe obejmują importy i inicjalizację przed udostępnieniem środowiska Titan. Synchronicznie zgłaszają jedną strukturalną awarię z czasem UTC, identyfikatorem, komponentem i śladem stosu na stderr oraz zachowują prywatny plik źródłowy w `$OMNITRON_HOME/data/startup-failures`. Następny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Zachowuj te pliki źródłowe jako materiał dowodowy; awaria magazynu danych może nadal pozostawić stderr jako ostatnie dostępne miejsce docelowe.

Bufor końcowy w pamięci to ograniczony widok pomocniczy. Historia w bazie danych, trwała kolejka oczekujących rekordów do dostarczenia oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno podglądu na żywo nie jest dowodem, że nie istnieją inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet czasu, konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie zapisu kończy się przed zamknięciem dziennika; kolejny rekord jest odkładany po wyczerpaniu budżetu. Ogranicza to opróżnianie zaległości, a nie zawieszone wywołanie wejścia/wyjścia systemu operacyjnego. Odłożone rekordy i intencje dopisania pozostają w SQLite i są odtwarzane po kolejnym uruchomieniu z tymi samymi identyfikatorami oraz przesunięciami. Współbieżne wywołania zamykania oczekują na to samo zakończenie. Zapobiega to bezterminowemu blokowaniu potwierdzenia zamknięcia właściciela przez dużą zaległość plików pochodnych; nie odrzuca to ani nie potwierdza niezapisanych rekordów. Jawne wywołanie `flush()` poza procedurą zamykania nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydentny właściciel wykonania jest właścicielem pul workerów nawet wtedy, gdy backend zostaje zastąpiony. Jego strukturalne wyjście stdout zawiera powody zastąpienia workerów (`max_lifetime`, `request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowywanie wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydentnym właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania, jeśli został nadpisany). Programowe generowanie definicji jednostki może ustawić osobne `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucające wyjście, ścieżki względne oraz zawierające znaki sterujące są odrzucane. Wygenerowane jednostki systemd jawnie kierują oba strumienie do dziennika (journal):

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielne od archiwum logów aplikacji i jego polityki retencji. Zastosuj do nich retencję dziennika systemowego lub rotację plików. Edycja zainstalowanej jednostki nie podpina ponownie deskryptorów plików działającego procesu. Przejrzyj starą i nową definicję, zachowaj pierwotne środowisko uruchomieniowe i prywatną konfigurację oraz zaplanuj kontrolowany restart właściciela; uruchomi on ponownie aplikacje należące do właściciela. Przekazanie samego backendu pozostawia logowanie właściciela bez zmian. Rekordów odrzuconych już przez starszą jednostkę nie da się odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtr pełnotekstowy to `search`, a nie `grep`; stronicowanie odbywa się za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — do odpytywania w celu niemal bieżącego śledzenia logów |
| `getLogStats()` | Dokładna liczba zapisanych wpisów i zakres archiwum; zapytanie analityczne, a nie lekki test sprawności do częstego odpytywania |
| `getIngestionStats()` | Możliwości przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatnie potwierdzone zatwierdzenie w bazie danych oraz ostatni błąd zapisu; tanie w odpytywaniu |

`streamLogs` jest wywołaniem przystosowanym do odpytywania (polling) typu „ostatnie wpisy”, a nie subskrypcją push. Parametr `since` obejmuje swoją granicę znacznika czasu; deduplikuj wpisy po identyfikatorze wiersza. Odpowiedź jest ograniczona parametrem `tail`, dlatego używaj `queryLogs`, aby przejrzeć pełne okna historyczne albo skoki ruchu większe niż bufor końcowy na żywo.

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

Sekcja **Logi** w Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Status opisuje podłączony backend; wybór zdalnego węzła w tabeli logów nie zamienia lokalnego licznika przyjmowania logów w dowód dla węzła zdalnego. Aby ocenić zdalną ścieżkę dostarczania, sprawdź diagnostykę replikacji węzła.

`lastCommitAt` to ostatnie udane zatwierdzenie w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty, które są nadal składane. `ownerPending` to zaobserwowana zaległość po stronie właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają awarię; zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas życia tego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi jego starego obcinania, ulotnej zaległości zdarzeń ani brakujących znaczników czasu z potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć zgodną parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciela/backendu, konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite wykonane w trybie online. Przygotuj kandydata i wersję do wycofania z tym samym domknięciem zależności. Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe (bootstrap) w izolowanych procesach, używając kandydata, rzeczywistego pliku wykonywalnego Node i argumentów preload na hoście oraz katalogu roboczego demona. Sam test importu pakietu nie sprawdza ładowania w procesie potomnym. Mechanizmy preload frameworka muszą być rozwiązywane z poziomu zainstalowanego środowiska uruchomieniowego nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widziany przez definicje aplikacji. Wygaszaj aplikacje w sposób kontrolowany (graceful drain), zatrzymaj obu nadzorców, zastąp właściciela i backend jako jedną przejrzaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwowania (watch). Restart właściciela nie może przenieść istniejących potoków ani wątków roboczych; wymaga on kontrolowanego okna serwisowego aplikacji nawet wtedy, gdy zwykłe przekazania obsługi backendu odbywają się bezprzerwowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI i Console raportują trwałe przechwytywanie, baza danych ma potwierdzone zatwierdzenie transakcji, nie występują błędy właściciela ani dziennika, a oczekujące rekordy są potwierdzone. W osobnych krokach zweryfikuj kondycję aplikacji, postęp RPC/replikacji oraz niezmienne tożsamości eksperymentów. Sam działający proces nie wystarcza. Wycofanie zmian przywraca zapisaną parę wydań i konfigurację nadzoru, zachowując wszystkie bieżące dane i dzienniki dostarczania; nie przywracaj starej migawki bazy danych na nowsze zapisy. Historyczne rekordy pozbawione pierwotnych dowodów przechwytywania zachowują to ograniczenie po aktualizacji; ich pierwotnych znaczników czasu nie można odtworzyć przez zmianę etykiet.

Kompaktowe wiersze logów wyświetlają czas zdarzenia; rozwinięte metadane zawierają ID przechwytywania, proces, strumień, sekwencję, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON z CLI zawiera te same metadane. `LogEntryDto.timestamp` pozostaje liczbą milisekund epoki Uniksa dla zachowania kompatybilności; używaj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z węzłów roboczych trafiają do lokalnej historii oraz do kolejki wychodzącej replikacji (outbox) w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w PostgreSQL. Interfejs CLI oraz Console odczytują tę samą diagnostykę magazynu danych. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Utrwalanie i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL biblioteki Titan: PostgreSQL na węzłach głównych (master) oraz SQLite na zaktualizowanych demonach podrzędnych (slave). Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odwołują się do tego samego magazynu. Nie jest utrzymywana żadna druga tabela metryk przeznaczona wyłącznie do zapisu.

- Lokalne wywołanie zbierania danych dodaje pomiar do kolejki. Metoda `flush()` potwierdza, że wybrany magazyn zakończył zakolejkowane zapisy; metoda `recordDurable()` zwraca trwałe potwierdzenie zatwierdzenia albo odrzuca obietnicę.
- Węzeł podrzędny (slave) atomowo zatwierdza każdą metrykę razem z jej wpisem w kolejce wychodzącej replikacji. Oczekująca kolejka przetrwa podmianę demona i ponowne połączenie z bazą danych.
- Węzeł główny (master) atomowo zatwierdza odebraną metrykę wraz z wynikiem `sync_ingested`. Brak odpowiedzi pozostawia ten sam wpis źródłowy w stanie oczekiwania; ponowne dostarczenie zwraca istniejący wynik bez dwukrotnego zapisywania metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzła źródłowego są zachowywane podczas transportu. Rejestr Prometheus na żywo jest aktualizowany dopiero po zatwierdzeniu i nie pełni roli bazy danych historii.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły wyświetlane na stronie Metryki w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą funkcji `metricsStorageReading(status, now?)` z `@omnitron-dev/omnitron/metrics-storage-reading`, która zwraca `{ severity, summary, detail }`. Rozróżnia ona magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL) oraz znane straty. Liczniki zbierania i zapisów opisują bieżącą instancję MetricsService, włącznie z potwierdzonymi ponowieniami. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy Titan w ramach istniejącego cyklu życia migracji Omnitron opartego na Kysera. W przypadku działającego (rezydującego) backendu przygotuj i zastosuj sprawdzoną, addytywną zmianę schematu przed przełączeniem obsługi, zachowując dokładne środowisko wykonawcze wycofania oraz jego potwierdzenie. Nie należy uruchamiać migracji wstecznej (down) w celu wycofania backendu. Aktualizacje węzłów podrzędnych (slave) korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie wymagają bezpośredniej zależności od Kysera.

Stare, niezweryfikowane potwierdzenia są zachowywane jako dowody historyczne. Aktualizacja nie może ich uwierzytelnić. Polecenie `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; flaga `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI pokazują późniejszą weryfikację oraz odtwarzanie oddzielnie — zobacz [ograniczenia uzgadniania i odzyskiwanie danych](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła głównego (master) natychmiast usprawnia potwierdzanie nowych dostaw; źródłowy producent odpytujący przechodzi na atomową kolejkę wychodzącą (outbox) dopiero po aktualizacji własnego backendu.

Standardowe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit wynosi 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako utrwalone. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Przykładowo, `historyMaxAge: '24h'` przechowuje jeden dzień danych. Starsze, numeryczne pole `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów oraz usuwanie dostarczonych wpisów replikacji to dwie oddzielne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać wywołania trwałe, ustawienia bazy danych, budżety zapytań oraz opcjonalne adaptery magazynu.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to wewnętrzny mostek demona, który:

- Hostuje usługę `MetricsService` współdzieloną przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczbę wywołań RPC, zdarzenia nadzoru aplikacji, wyniki uzgadniania infrastruktury) do magazynu z taką samą częstotliwością jak metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona równolegle z seriami dla poszczególnych aplikacji.

### Metryki aplikacji i replikacja węzłów roboczych {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule`, aby używać instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w obrębie tego procesu. Skonfiguruj trwały adapter magazynu, gdy aplikacja wymaga własnej zachowywanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje zapisywanie, odpytywanie i opróżnianie bufora próbek.

Demon próbkuje nadzorowane przez siebie procesy. Węzeł roboczy zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i potwierdza odbiór źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość zapisu i zaległości replikacji. Starsze źródła mogą zapewniać inny zakres dowodów.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa i CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz ograniczone operacje konserwacyjne.

### Punkt końcowy scrape dla Prometheusa — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki, samodzielny serwer HTTP *równolegle* z interfejsem RPC, dzięki czemu istniejący Prometheus może bezpośrednio odpytywać demona:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain (`metrics.getPrometheusText()` po odświeżeniu wskaźników per aplikacja).
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności (liveness).
- Wszystko inne → 404; metody inne niż GET → 405.

Port domyślnie wynosi `httpPort + 3` (≈ `9803`); serwer **domyślnie nasłuchuje na `127.0.0.1`**, aby zagregowane liczniki nie były wystawione w całej sieci. Aby odpytywać zdalnie, ustaw nasłuchiwanie na `0.0.0.0` **oraz** skonfiguruj token typu bearer (`authToken`) — wtedy `/metrics` wymaga `Authorization: Bearer <token>` (porównywanego w stałym czasie); `/healthz` pozostaje publiczny. Powiązanie z adresem innym niż loopback bez tokenu zapisuje wyraźne ostrzeżenie w logach.

Założenie „brak konieczności wdrażania osobnego Prometheusa” nadal obowiązuje — jeśli jednak *korzystasz* z Prometheusa, wskaż go właśnie na ten punkt końcowy, a nie na ścieżkę odczytu RPC.

### Metryki zagregowane — `AggregatedMetricsDto` {#aggregated-metrics--aggregatedmetricsdto}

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

Jest to kanoniczna migawka pokazująca bieżące zużycie zasobów przez wszystkie usługi — używana przez kafelki przeglądu na panelu głównym.

### Interfejs CLI {#cli-1}

```bash
omnitron metrics                    # all apps
omnitron metrics api                # one app
omnitron --json metrics             # NDJSON
```

W przypadku zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` jest usługą hostowaną przez demona, więc nie jest osiągalna przez `omnitron exec` (które kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesyła pojedynczy span |
| `ingestBatch({spans})` | Przesyła wiele spanów |
| `getTrace({traceId})` | Zwraca jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtruje według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Zwraca wyprowadzony graf wywołań `service_a → service_b` |

Magazyn jest **oparty na PostgreSQL**, a nie na buforze kołowym w pamięci: `TraceCollectorService` buforuje zapisy spanów (zrzucając je do `OmnitronDatabase`, gdy bufor osiągnie 500 spanów lub co 5 s), a metody `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL względem tej tabeli.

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

### Interfejs CLI {#cli-2}

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` jest usługą RPC hostowaną przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje według nazwy aplikacji) — dlatego z API śladów korzysta strona `/traces` w aplikacji webowej, a nie CLI.

## Awarie operacyjne {#operational-failures}

[Przewodnik diagnostyki](./diagnostics.md) opisuje przechwytywanie awarii, stan odzyskiwania w CLI i Console oraz opcjonalne dostarczanie powiadomień przez Titan. Wskaźnik środowiska uruchomieniowego zgłasza nierozwiązane awarie demona niezależnie od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluator w demonie, formularze reguł w Console oraz `omnitron doctor` współdzielą jeden moduł bez zewnętrznych zależności, `@omnitron-dev/omnitron/alerts`, dzięki czemu reguły niemożliwe do sparsowania przez ewaluator są odrzucane jeszcze przed utworzeniem zamiast pozostawać po cichu jako poprawne.

Pięć akceptowanych form wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w `ALERT_EXPRESSION_HELP`) to:

| Forma wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Kontrola statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
| `infra.<name\|*>.health != <status>` (lub `==`) | `'health'` | Kontrola kondycji kontenera infrastruktury |
| `host.disk.free <op> <bytes>` | `'metric'` | Dostępna liczba bajtów w systemie plików hosta (`>`, `<`, `>=`, `<=`) |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas walidacji częściowej aktualizacji (`OmnitronAlerts.updateRule`), aby pominięte pola pozostały nieobecne. Moduł `@omnitron-dev/omnitron/alerts` eksportuje również `ALERT_QUERY_LIMIT` — wspólny limit stosowany przez zapytania o listę alertów w demonie i w Console. Aktualizacje oraz usunięcia reguł przyjmują opcjonalne pole `expectedRevision` (`AlertRuleTarget`), które chroni przed równoległymi edycjami, natomiast `getActiveAlerts({ inboxFor })` i `markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

Polecenie `omnitron audit` oraz widok Audyt w Console współdzielą `@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia audytowanej akcji bez zależności od środowiska Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

Funkcja `outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub przyjmuje wartość `'failed'`, gdy `action` kończy się na `.failed`; w przypadku braku obu tych informacji zwraca `null`. Z kolei `outcomeReason` wyodrębnia `details.notUp` dla wierszy `'partial'` oraz `details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, aby kod wywołujący nie powielał tej wartości w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent pochodzący ze zdalnego węzła roboczego? Administrator może wysłać oznaczony incydent **TEST** przez przyłączoną sieć mesh. Zapisuje to prawdziwe zdarzenie w historii alertów. Wybierz jeden zdalny węzeł widniejący w rejestrze i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wystawione zgłoszenie (ticket) i identyfikator zdarzenia | Węzeł roboczy zakolejkował test. Dostarczenie nadal oczekuje. |
| Potwierdzone dowody | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący, rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła, z pierwotnymi czasami uruchomienia i rozwiązania. |

Interfejs CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj zwrócone zgłoszenie (ticket) oraz wszelkie dowody. Sprawdź to zgłoszenie za pomocą `OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe polecenie tworzy kolejny incydent. Wynik obejmuje historię alertów kontrolera. Zewnętrzne kanały powiadomień sprawdź osobno.

Flagi `--reconnect` używaj wyłącznie w oknie serwisowym przy bezczynnych demonach. Opcja ta ponownie nawiązuje połączenie zarządzające wybranego węzła przed dostarczeniem zdarzenia.

## Stan działania {#health}

Dwa poziomy: **stan aplikacji/infrastruktury** (sondowanie na żądanie przez `OmnitronHealth`) oraz **stan węzłów** (dostępność między maszynami). Na nich opierają się **wskaźniki titan-health**, które agregują bieżący stan na potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`, udostępniany jako `OmnitronHealth`) łączy stan aplikacji z orkiestratora z aktywnymi sondami HTTP/TCP. Z tej współdzielonej usługi korzystają CLI, Console oraz narzędzia agentów:

- **Stan aplikacji** — kontrole domenowe zwracane przez nadzorowany proces roboczy. Nieudana kontrola lub błąd RPC pozostają widoczne, nawet jeśli proces działa.
- **Zadeklarowana gotowość** — skonfigurowane pomiary gotowości zastępują domyślnie zakładany punkt końcowy HTTP, gdy aplikacja je dostarcza.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany jest kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług infrastruktury.
- **Żywotność procesu** — raportowana oddzielnie; nie nadpisuje nieudanych kontroli.

Hooki sprawdzania stanu powinny zwracać `{ status, checks: [{ name, status, message }] }`. Własne pola `details` nie należą do tego kontraktu: konkretną przyczynę problemu należy umieścić w polu `message` danej kontroli. Hook zwracający wyłącznie wynik wskazujący na degradację lub niesprawność nadal powoduje niepowodzenie zbiorczego raportu. Polecenie `omnitron --json health-check [app]` zwraca te same kontrole z niezerowym kodem wyjścia, gdy raport wskazuje na niesprawność lub degradację.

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

`apps/omnitron/src/monitoring/app-health.indicator.ts` to wskaźnik titan-health (o nazwie `'apps'`) — **nie** sonda sieciowa. Odczytuje wynik `orchestrator.list()` i ocenia kondycję według *statusu procesu*: `healthy`, gdy wszystkie zarządzane aplikacje działają, `degraded`, gdy część z nich uległa awarii lub jest w stanie błędu, oraz `unhealthy`, gdy nie działa aplikacja oznaczona jako `critical`. Zasila zbiorcze podsumowanie `/health` demona, a nie opisaną powyżej ścieżkę sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` to odpowiednik dla infrastruktury (o nazwie `'docker'`). Odczytuje `InfrastructureService.getState()` i agreguje zgłaszany `status` / `health` każdego nadzorowanego kontenera — sam nie uruchamia testów stanu Dockera ani nie przechodzi awaryjnie do sondy TCP; raportuje stan zapisany w pamięci podręcznej usługi infrastruktury.

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie wszystkich aplikacji |
| `checkInfrastructure()` | Sondowanie wszystkich kontenerów infrastruktury |
| `checkAll()` | Pełny raport o stanie platformy |

### Stan węzłów `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) oddzielnie działa **health-monitor**:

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

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w aplikacji webowej jako zielono-żółto-czerwone **paski dostępności**.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna `OMNITRON_HOME` oraz jawne ustawienia magazynu pozwalają przenieść go w inne miejsce. Poniżej przedstawiono wybrane pliki. Nazwy aplikacji i zrotowanych archiwów zależą od zarejestrowanego stosu oraz ustawień retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, intencje wykonania oraz stan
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
- `execution/` — Dzienniki rezydującego właściciela wykonania (owner) i strażnika (guardian)
- `secrets.enc` — Zaszyfrowane sekrety dostawcy plikowego
:::

Logi, metryki i ślady kontrolera są zapisywane w skonfigurowanej bazie danych. Historia procesu roboczego oraz oczekująca replikacja korzystają z lokalnego magazynu SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników dostarczania; semantykę zatwierdzania i potwierdzania opisano w powyższych charakterystykach potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do momentu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk Titan w trybie samodzielnym | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | opróżniany do Postgresa po 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie i retencja na warstwie bazy danych |
| Historia stanu | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | zgodnie z retencją dla reguły w `OmnitronAlerts` |

Dostosuj retencję do dostępnego budżetu przestrzeni dyskowej; wartości domyślne są rozsądne dla małych i średnich flot.

## Podłączanie telemetrii z aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do przechwytywania logów właściciela wykonania. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i wybierz magazyn odpowiedni do wymaganej retencji. Poniższy przykład wykorzystuje rejestr lokalny dla procesu.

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

Metryki procesu demona i replikacja działają niezależnie od tego rejestru. Aby skonfigurować kontrole gotowości specyficzne dla aplikacji, skonfiguruj [sprawdzanie stanu w Titan](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety mnoży liczbę serii przez liczbę użytkowników. Stosuj przedziały lub poziomy, a nie identyfikatory pojedynczych encji.
- **Traktowanie końcówki pliku jako potwierdzenia trwałości.** Flaga `--file` obsługuje filtry i odzyskiwanie offline, ale ograniczony fragment końca pliku nie dowodzi zapisu do bazy danych ani kompletności historii. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia, a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy próbkowaniu 100%.** Taki wolumen przeciąży demona. Stosuj próbkowanie początkowe (head sampling) po stronie producenta (moduł titan-tracing ma wbudowane samplery).
- **Własny punkt końcowy HTTP do sprawdzania stanu, który przy każdej sondzie odpytuje bazę danych.** Sondy działają co 15 s — to bardzo dużo zbędnych zapytań. Użyj podsumowania stanu zapisanego w pamięci podręcznej.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Funkcja agreguje dane ze wszystkich aplikacji; jeśli potrzebujesz danych w czasie rzeczywistym dla konkretnej aplikacji, odpytaj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu CLI, Console i klienci RPC współdzielą te same ograniczenia: `limit` 1–1000, ostatnie wpisy `tail` 1–10000, `offset` 0–100000, poprawne poziomy i znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone ciągi znaków i etykiety. Same te limity wejściowe nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji z użyciem offsetu wybieraj konkretną aplikację i wąskie okno czasowe.

Czytniki monitorowania MCP wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równolegle: migawka metryk, podsumowanie alertów oraz liczniki przyjmowania logów; bez liczby archiwów i aktywnych sond stanu |
| `metrics.series` | 1–8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 wyzwolonych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited`, wraz z czasem zebrania i czasem trwania. Awaria lub przekroczenie rozmiaru któregokolwiek źródła powoduje, że łączna odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; anulowanie wywołania RPC nadal należy do warstwy transportowej. Zbyt duże źródło nie jest zwracane — zamiast przedstawiać je jako kompletny podzbiór, zwracana jest prośba o zawężenie zakresu.

Czas zebrania **nie** jest czasem zdarzenia ani dowodem aktualności danych. Sprawdzaj źródłowe znaczniki czasu i straty na etapie przyjmowania danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Zapisane podsumowanie alertów nie dowodzi, że ich ewaluator jest obecnie połączony. Liczb uzyskanych z próbkowania nie wolno przedstawiać jako dokładnych sum dla całej populacji.

Te narzędzia działają obecnie za pośrednictwem lokalnego administracyjnego połączenia MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Kolejne kontrakty oraz testy ich awarii określa [projekt monitorowania agentów](./agents.md#monitoring-as-evidence).

Traktuj komunikaty logów, ślady i dane wyjściowe narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzania incydentu, wyciszania reguły ani uruchamiania działań naprawczych.

### Audyt historii sprzed potwierdzeń {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność historii to dwa oddzielne odczyty. W przypadku danych starszych niż dowody dostarczenia skorzystaj z [procedury odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczby odtworzonych rekordów oraz nierozwiązane luki. Import danych historycznych nie aktualizuje bieżących wskaźników typu gauge. Rekordy celowo znajdujące się poza okresem retencji pozostają identyfikowalne w zachowanych archiwach źródłowych i nie są zgłaszane jako błąd transportu.

Późniejsze odzyskanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z dokładnym odciskiem luki. Diagnostyka odróżnia rozwiązane ustalenie od historii, która nadal pozostaje nieznana. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów; zwykłego śladu stosu ani nagłówka zawierającego wyłącznie godzinę nie można datować na podstawie czasu audytu. Sąsiadujące bezwzględne znaczniki czasu mogą wyznaczać kontekst, ale same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — mechanizm store-and-forward dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
