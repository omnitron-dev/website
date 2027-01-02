---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "e94d594f06535bdf"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady i sygnały kondycji za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanej pamięci masowej. Działający demon nie oznacza kompletnej instrumentacji. Podstawowa konfiguracja nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, abyś wiedział,
które ustawienie zmienić i jaką pamięć masową zbadać, gdy coś pójdzie
nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Przechowywanie | Ekspozycja |
| ------ | ---------- | -------------- | ---------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki per aplikacja; tabela `logs` w PostgreSQL/SQLite | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, pamięć masowa Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i outbox na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowanie zapisu | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
| **Kondycja** | `OmnitronHealth` (sondy aplikacji/infrastruktury) + monitor kondycji `OmnitronNodes` (flota) | okno kroczące w magazynie stanu / historii węzłów | RPC: `OmnitronHealth.checkApp` / `checkAll`; `OmnitronNodes.getCheckHistory` / `getUptimeBar` |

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

Titan PM instaluje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia obiektu `WorkerHandle`, zanim wyjście trafi do pamięci masowej. Strumienie stdout i stderr z różnych instancji procesów są składane osobno. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` i `data/backend-logs.sqlite` w skonfigurowanym katalogu pamięci masowej Omnitron. Korzystają one z trybu SQLite WAL z ustawieniem `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Wobec niepotwierdzonych logów nie jest stosowane usuwanie najstarszych wpisów w pierwszej kolejności. Odzyskiwanie sprawdza tożsamość rozruchu hosta i uruchomienia procesu piszącego, a nie wyłącznie jego PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który zakończył działanie po przekazaniu kontroli, nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli nie można zweryfikować czasu życia pierwotnego procesu piszącego, te bajty pozostają oczekujące z jawnym komunikatem diagnostycznym; nie są finalizowane, dopóki proces piszący może wciąż je składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia przechwyconego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość legacy/UTC nie dowodzi, że proces piszący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do momentu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli mechanizm przechwytywania nie może zapisać do swojego dziennika, potok jest wstrzymywany, a ta sama ramka jest ponawiana. Monitoruj dostępność miejsca na dysku: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu obejmującej ją transakcji. Potwierdzenie w PostgreSQL wymaga ustawień `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz logowanej tabeli `logs`. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` albo dyskowego dziennika wycofywania (rollback journal) z `EXTRA`. Lokalne wiersze węzła podrzędnego i tabela outbox replikacji współdzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca treść pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i mechanizmu outbox korzystają z ograniczonego formatera diagnostycznego Titan, uwzględniającego bazowe błędy połączenia z obiektu `AggregateError` z pustym komunikatem. Powszechne formy danych uwierzytelniających są redagowane. Nieudane potwierdzenie odrzuca bieżące opróżnianie bufora i zachowuje te same rekordy do późniejszego ponowienia; nie wpada od razu w pętlę podczas potwierdzania przez właściciela ani zamykania. Status pozyskiwania w CLI oraz Console korzystają z tego samego odczytu i pokazują osobno błędy pozyskiwania, dziennika lokalnego oraz dziennika właściciela. Pusty błąd zgłoszony przez starszy backend nadal jest traktowany jako awaria, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własne potwierdzanie. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednokrotnie; udowodnione częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują zgłoszenie diagnostyczne i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa oczekujących rekordów dostarczenia.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat strukturalny zachowuje przekazany znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu przetrwa również w metadanych przechwytywania. Porządkowanie nigdy nie fabrykuje ułamków sekund. Sekwencja przechwytywania i stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Komunikaty niestrukturalne zawierają czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu określają czas jako `reported`, `captured`, `inferred` lub starszy `observed`.
- Wiersze JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły niestrukturalny strumień stderr są składane per proces/strumień do następnej granicy strukturalnej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; używaj strukturalnego JSON rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wielowierszowy jest zapisywany w dzienniku, zanim zostanie uznany za zaakceptowany. Przerwanie działania właściciela pozostawia te bajty możliwymi do odzyskania. Fizyczne wiersze powyżej 256 KiB używają połączonych fragmentów; zbyt duże rekordy wielowierszowe zachowują referencję kontynuacji. Granice fragmentów to jawne metadane, a nie odrzucony tekst.
- Sformatowane nagłówki zawierające wyłącznie porę dnia wymagają wnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Samodzielne aplikacje zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy poziomu error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne to nadal `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania per aplikacja używają `observability.logging`.

Natywne osłony wejściowe obejmują importy i inicjalizację przed udostępnieniem Titan. Synchronicznie zgłaszają one na stderr jeden strukturalny błąd z czasem UTC, identyfikatorem, komponentem i stosem oraz zachowują prywatny plik źródłowy w `$OMNITRON_HOME/data/startup-failures`. Następny działający backend importuje te pliki przez swój trwały dziennik z atomowym punktem kontrolnym importu. Wielokrotne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako dowód; awaria pamięci masowej nadal może sprawić, że stderr pozostanie ostatnim dostępnym miejscem docelowym.

Ogon w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczanie i zrotowane pliki mają odrębną retencję oraz dostępność; pełne okno na żywo nie dowodzi, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet,
konfigurowalny za pomocą `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący w trakcie
przetwarzania kończy się przed zamknięciem dziennika; kolejny rekord zostaje odroczony po
wygaśnięciu budżetu. Ogranicza to opróżnianie zaległości, a nie zablokowane wywołanie I/O systemu
operacyjnego. Odroczone rekordy oraz intencje dopisywania pozostają w SQLite i są odtwarzane po
kolejnym uruchomieniu z tymi samymi identyfikatorami i offsetami. Współbieżne wywołania zwalniania
czekają na to samo zakończenie. Zapobiega to sytuacji, w której duża kolejka plików pochodnych
w nieskończoność wstrzymuje potwierdzenie zamknięcia właściciela; nie odrzuca ani nie potwierdza
niezapisanych rekordów. Jawne wywołanie `flush()` poza zwalnianiem nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydujący właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend zostaje zastąpiony.
Jego ustrukturyzowany strumień stdout zawiera przyczyny wymiany workerów (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) oraz wyjścia procesów. Zachowywanie
wyłącznie stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydującym
właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a guardian backendu
do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym katalogu wykonania,
jeśli został nadpisany). Programowe generowanie jednostek może ustawić osobny
`stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki odrzucające dane,
względne oraz zawierające znaki sterujące nie są akceptowane. Wygenerowane jednostki systemd
jawnie kierują oba strumienie do dziennika journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są oddzielone od archiwum logów aplikacji
i jego polityki retencji. Zastosuj wobec nich retencję dziennika hosta lub rotację plików.
Edycja zainstalowanej jednostki nie podłącza ponownie deskryptorów plików działającego procesu.
Przejrzyj starą i nową definicję, zachowaj oryginalne środowisko uruchomieniowe oraz prywatną
konfigurację i zaplanuj kontrolowany restart właściciela; spowoduje on restart aplikacji
zarządzanych przez właściciela. Przekazanie samego backendu pozostawia logowanie właściciela
bez zmian. Rekordów odrzuconych wcześniej przez starszą jednostkę nie można odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtr pełnotekstowy to `search`, nie `grep`; stronicowanie za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w porządku chronologicznym — do odpytywania (polling) w celu śledzenia niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładna liczba zapisanych wpisów i zakres archiwum; zapytanie analityczne, a nie okresowe sprawdzenie kondycji |
| `getIngestionStats()` | Możliwości przechwytywania, trwałe rekordy/bajty oczekujące, błędy właściciela, ostatni potwierdzony zapis do bazy danych i ostatni błąd zapisu; tanie w odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do odpytywania (polling), a nie
subskrypcja push. Parametr `since` obejmuje swoją granicę znacznika czasu; deduplikuj po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, dlatego używaj `queryLogs` do przeglądania pełnych okien historycznych lub skoków ruchu większych niż bieżący ogon (tail).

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

Widok **Logs** w Console oraz `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Na potrzeby zdalnej weryfikacji uruchomienia metoda RPC `OmnitronLogs.readLocalLaunchLogs(...)`, dostępna wyłącznie dla `service_role`, stronicuje lokalne dla odbiorcy wiersze z bazy danych `logs` (`nodeId IS NULL`), zawężone do potwierdzonych uchwytów aplikacji i okna czasowego uruchomienia (nie odczytuje ona surowych lokalnych plików stdout/stderr). Status opisuje połączony backend; wybranie zdalnego węzła w tabeli logów nie zamienia lokalnego licznika ingestii w dowód zdalny. Aby sprawdzić zdalną ścieżkę dostarczania, przeanalizuj diagnostykę replikacji węzła.

`lastCommitAt` to czas udanego zatwierdzenia w bazie danych, a nie najnowszy znacznik czasu zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, a `journal.assembling` wskazuje komunikaty, które są wciąż scalane. `ownerPending` to zaobserwowana kolejka zaległości właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają przyczynę awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują cykl życia tego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi dawnego przycinania wpisów, ulotnej kolejki zdarzeń ani brakujących znaczników czasu potoków. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian (rollback): przywróć pasującą parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wydań właściciel/backend,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe
SQLite online. Przygotuj wersję kandydującą i wersję wycofania (rollback) z tym samym
domknięciem zależności. Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe
(bootstrap) w odizolowanych procesach, używając wersji kandydującej, rzeczywistego pliku
wykonywalnego Node na hoście, argumentów preload oraz katalogu roboczego demona. Samo
sprawdzenie importu pakietu nie testuje ładowania procesów potomnych. Mechanizmy preload
frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego nawet wtedy,
gdy demon zmienia swój katalog roboczy; zachowaj katalog widoczny dla definicji aplikacji.
Łagodnie opróżnij (drain) aplikacje, zatrzymaj obu nadzorców, zastąp właściciela i backend
jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwacji (watch).
Restart właściciela nie potrafi przenieść istniejących potoków ani wątków roboczych (worker threads);
wymaga on kontrolowanego okna serwisowego aplikacji, nawet jeśli zwykłe przekazania backendu
odbywają się bezproblemowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI i Console zgłoszą trwałe przechwytywanie,
baza danych będzie miała potwierdzone zatwierdzenie (commit), nie wystąpią błędy
właściciela ani dziennika, a oczekujące rekordy zostaną potwierdzone. Zweryfikuj
kondycję aplikacji, postęp RPC/replikacji oraz niezmienne identyfikatory eksperymentów
jako osobne kontrole. Sam działający proces nie jest wystarczający.
Wycofanie (rollback) przywraca zapisaną parę wydań oraz konfigurację nadzoru,
zachowując wszystkie bieżące dane i dzienniki dostarczania; nie przywracaj starej
migawki bazy danych na nowsze zapisy. Rekordy historyczne pozbawione pierwotnych
dowodów przechwytywania zachowują to ograniczenie po aktualizacji; ich oryginalnych
znaczników czasu nie można odtworzyć przez zmianę etykiet.

Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwytywania, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Format JSON w CLI zawiera te same metadane. `LogEntryDto.timestamp` pozostaje w milisekundach epoki ze względu na kompatybilność; użyj metadanych, aby sprawdzić pierwotną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z workerów trafiają do lokalnej historii oraz kolejki wyjściowej replikacji (outbox) w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI oraz Console odczytują tę samą diagnostykę magazynu. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL Titan: PostgreSQL na węzłach master oraz SQLite na zaktualizowanych demonach slave. Zapytania o historię w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odnoszą się do tego samego magazynu. Nie jest utrzymywana żadna druga tabela metryk działająca wyłącznie w trybie zapisu.

- Lokalne wywołanie zbierania umieszcza pomiar w kolejce. `flush()` potwierdza, że wybrany magazyn zakończył zakolejkowane zapisy; `recordDurable()` zwraca potwierdzenie trwałego zapisu (commit receipt) lub odrzuca obietnicę.
- Węzeł slave zatwierdza każdą metrykę oraz jej wpis w kolejce wyjściowej replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa podmianę demona i ponowne połączenie z bazą danych.
- Węzeł master zatwierdza otrzymaną metrykę oraz wynik `sync_ingested` atomowo. Brak odpowiedzi pozostawia ten sam wpis źródłowy w stanie oczekującym; ponowne odtworzenie (replay) zwraca istniejący wynik bez dwukrotnego zapisywania metryki.
- Oryginalne znaczniki czasu próbek i etykiety węzła źródłowego są zachowywane podczas transportu. Każdy cykl odpytywania uruchamia jeden sampler procesu (zapobiegając zduplikowanym równoległym samplerom), a rejestr Prometheus na żywo udostępnia dokładnie te próbki, które zostały zatwierdzone przez replikację, zamiast niepotwierdzonych wartości tymczasowych; nie jest on bazą historii. Gdy retencja w PostgreSQL jest odraczana z powodu wolnych zapisów, zaległe czyszczenie sonduje lokalne okresy spokoju zapisującego/kolejki między zatwierdzeniami replik przed ponowną próbą.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie/szczegóły wyświetlane na stronie Metrics w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą `metricsStorageReading(status, now?)` z `@omnitron-dev/omnitron/metrics-storage-reading`, zwracając `{ severity, summary, detail }`. Rozróżnia ono magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, zakończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/budżetu czasowego w PostgreSQL), celowe próbkowanie archiwalne (`sampledOut` dopisuje `"<N> periodic readings kept live only by archive policy"` do `detail` bez zgłaszania ostrzeżenia w `issues`) oraz znane straty (`droppedSamples`). Liczniki zbierania/zapisu opisują bieżącą instancję MetricsService, wliczając potwierdzone ponowienia. Zaimportowana historia i przychodzące zatwierdzenia replikacji mają własne dowody; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

#### Ochrona rezerwy hosta wirtualnego i adaptacyjny rytm archiwizacji {#virtual-host-reserve-protection}

Na zarządzanym demonie master ze skonfigurowanymi wirtualnymi `storageRoots` (zobacz [Katalogi magazynu i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations)) kontener DI wstrzykuje `ControllerMetricsStorage` zamiast zwykłego `PostgresMetricsStorage`:

- **Strażnik rezerwy hosta przed zapisem**: przed otwarciem transakcji zapisu metryk lub potwierdzeń w PostgreSQL kontroler ponownie sprawdza oba katalogi magazynu `vm` i `backing` (wymagając niezmienionego skrótu polityki oraz świeżych obserwacji `< 30_000 ms`), odejmuje nierozliczone wsadowe rezerwacje magazynu (`reservedHostBytes`) i wymaga, aby pozostały zapas przekraczał **`1/16` rezerwy każdego wolumenu** na obu wolumenach. Jeśli którykolwiek wolumen spadnie poniżej tego progu albo jego odczyt jest brakujący lub wygasły, zapis jest odraczany bez otwierania transakcji PostgreSQL; automatyczne opróżnianie po przekroczeniu progu wycofuje się do zaplanowanego `flushInterval`, podczas gdy przebiegi retencji (`cleanup`) działają nadal. Przepełnienie bufora zwiększa `droppedSamples`.
- **Adaptacyjny rytm archiwizacji z histerezą**: uruchamia się zachowawczo w trybie presji (`60_000 ms` rytm archiwizacji dla powtarzających się wskaźników typu gauge demona, aplikacji, stanu oraz odczytów Prometheus), przełącza się na pełną częstotliwość (`0 ms` dla wskaźników demona/aplikacji/stanu, `5_000 ms` dla wskaźników odczytów Prometheus), gdy minimalny zapas na `vm` i `backing` osiągnie **`3×` rezerwy**, i wraca do trybu presji poniżej **`2×` rezerwy**.
- **Sygnały zawsze archiwizowane i świeżość na żywo**: zmiany stanu (`app_status`, `app_restarts`, `app_instances`, liczniki żądań/błędów), resety czasu pracy, próbki z identyfikatorami wywołujących, `recordTyped` oraz `recordDurable` zawsze omijają próbkowanie. Pominięte obserwacje okresowe zwiększają `sampledOut` (nigdy `droppedSamples`), jednocześnie odświeżając pamięć podręczną na żywo (ograniczoną do `10_000` wpisów, czyszczoną przy `evictApp`), dzięki czemu `getLatest()` i `getSnapshot()` pozostają aktualne nawet wtedy, gdy bufor zapisu jest pełny.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy Titan poprzez istniejący cykl życia migracji Omnitron oparty na Kysera. W przypadku rezydującego backendu przygotuj i zastosuj przejrzane addytywne przejście schematu przed przekazaniem ruchu; zachowaj dokładnie jego środowisko uruchomieniowe wycofania i potwierdzenie. Nie uruchamiaj migracji w dół (down migration) w celu wycofania backendu. Aktualizacje slave korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie potrzebują bezpośredniej zależności Kysera.

Stare niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny. Aktualizacja nie może ich certyfikować. `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; `--restore` jawnie naprawia brakujące próbki i zapisuje nowe dowody zatwierdzenia. Pierwotne deklaracje pozostają niezmienione. Console i CLI pokazują późniejszą weryfikację/odtwarzanie osobno; zobacz [limity uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła master natychmiast poprawia potwierdzanie dla nowych dostaw; źródłowy producent odpytujący przechodzi na atomową kolejkę wyjściową dopiero po aktualizacji swojego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako utrwalone. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Na przykład `historyMaxAge: '24h'` zachowuje jeden dzień. Starsze numeryczne pole `monitoring.metrics.retention` nie steruje historią SQL. Przycinanie historii wykresów i przycinanie dostarczonych wpisów replikacji to osobne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać wywołania trwałe, ustawienia bazy danych, budżety zapytań i opcjonalne adaptery magazynu.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz demona mostek, który:

- Hostuje `MetricsService` współdzielony przez usługi demona.
- Wypycha wewnętrzne metryki demona (liczby wywołań RPC, zdarzenia nadzoru aplikacji, wyniki uzgadniacza infrastruktury) do magazynu w tym samym rytmie co metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona obok serii dla poszczególnych aplikacji, publikując wskaźniki odczytów Prometheus poszczególnych aplikacji w jednym wywołaniu `recordBatch()` ze znacznikiem czasu wewnątrz `refreshAppGauges()`, dzięki czemu wskaźniki na żywo pozostają aktualne, a zapisy do archiwum są ograniczone przez politykę magazynu.

### Metryki aplikacji i replikacja workerów {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule` dla instrumentów specyficznych dla aplikacji. Rejestr aplikacji w pamięci przechowuje próbki w tym procesie. Skonfiguruj adapter trwałego magazynu, gdy aplikacja potrzebuje własnej zachowanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) omawia rejestrowanie, odpytywanie i opróżnianie próbek.

Demon próbkuje nadzorowane przez siebie procesy. Worker zapisuje próbki i wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i potwierdza źródłu. Użyj `omnitron --json metrics` oraz diagnostyki węzłów, aby sprawdzić trwałość i zaległości replikacji. Starsze źródła mogą mieć inny zakres dowodów.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa i CLI używają tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz ograniczone operacje utrzymaniowe.

### Punkt końcowy odczytu Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki samodzielny serwer HTTP *obok* warstwy RPC, dzięki czemu istniejący Prometheus może odpytywać demona bezpośrednio:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników poszczególnych aplikacji w jednej partii). W `ControllerMetricsStorage` równoległe odpytywania `/metrics` utrzymują świeżą ekspozycję na żywo, ograniczając jednocześnie trwałe archiwizowanie wskaźników `omnitron_app_*` do najwyżej jednego razu na `5 s` przy dużym zapasie miejsca lub `60 s` pod presją dyskową (natychmiastowo rejestrując przejścia statusu, zmiany restartów i resety czasu pracy). Te serie eksportera są również wykluczone z `acceptsSnapshotMetric`, więc odpytywanie `/metrics` nie może sfabrykować ani odświeżyć żywotności procesu w `getLatest()` / `getSnapshot()`.
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności.
- Wszystko inne → 404; żądania inne niż GET → 405.

Demon Omnitron wiąże `MetricsServer` z adresem **`127.0.0.1`** na porcie `httpPort + 3` (≈ `9803`) bez ujawniania pól `host` ani `authToken` w pliku `config.json` demona — aby odpytywać demona zdalnie, użyj odwrotnego proxy lub tunelu SSH do `127.0.0.1:<httpPort + 3>`. Podczas programowego tworzenia instancji `MetricsServer` (`MetricsServerOptions`) możesz ustawić `host` (np. `0.0.0.0`) wraz z tokenem bearer (`authToken`, porównywanym w czasie stałym na `/metrics`, podczas gdy `/healthz` pozostaje publiczne; adres nieloopbackowy bez tokena loguje wyraźne ostrzeżenie).

Zatem założenie bazowe „brak osobnego Prometheusa do wdrożenia” nadal obowiązuje — ale jeśli *uruchamiasz* Prometheusa, to jest punkt końcowy, na który należy go skierować, zamiast ścieżki odczytu RPC.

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

Jest to kanoniczna migawka „czego wszyscy używają” — wykorzystywana przez kafelki przeglądu w panelu.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mierzy rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary i liczby skanowań poszczególnych indeksów `metrics_samples` przed obliczeniem `databaseBytes` całej bazy danych, dzięki czemu przekroczenie czasu dla całej bazy nigdy nie odrzuca pomiarów poszczególnych tabel ani indeksów.

W przypadku zapytań o szeregi czasowe (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` to usługa hostowana przez demona, więc nie jest osiągalna przez `omnitron exec` (który kieruje zapytania do usług działających wewnątrz zarządzanej aplikacji).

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
| `ingestSpan(span)` | Wypchnij jeden span |
| `ingestBatch({spans})` | Wypchnij wiele |
| `getTrace({traceId})` | Jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtruj według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyprowadzony graf wywołań `service_a → service_b` |

Magazyn jest **oparty na Postgres**, a nie na buforze pierścieniowym w pamięci: `TraceCollectorService` buforuje zapis spanów (opróżniając bufor do `OmnitronDatabase`, gdy osiągnie 500 spanów lub co 5 s), a `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL względem tej tabeli.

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

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` to usługa RPC hostowana przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje według nazwy aplikacji) — dlatego API śladów jest konsumowane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Awarie operacyjne {#operational-failures}

[Przewodnik diagnostyczny](./diagnostics.md) opisuje rejestrowanie awarii, stan
odzyskiwania w CLI i Console oraz opcjonalne powiadomienia przez Titan.
Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane awarie demona
niezależnie od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluacja po stronie demona, formularze reguł w Console oraz `omnitron doctor`
współdzielą jeden pozbawiony zewnętrznych zależności moduł
`@omnitron-dev/omnitron/alerts`, dzięki czemu reguły, których ewaluator nie
potrafi sparsować, są odrzucane przed utworzeniem zamiast pozostawać po cichu
zielone.

Pięć akceptowanych postaci wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w
`ALERT_EXPRESSION_HELP`) to:

| Postać wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Kontrola statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg użycia CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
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

Przekaż `partial = true` do `readAlertRuleFields(input, true)` podczas
walidacji częściowej aktualizacji (`OmnitronAlerts.updateRule`), aby pominięte
pola pozostały nieobecne. `@omnitron-dev/omnitron/alerts` eksportuje również
`ALERT_QUERY_LIMIT` — wspólny limit używany przez zapytania listujące alerty w
demonie i Console. Aktualizacje oraz usunięcia reguł przyjmują opcjonalne pole
`expectedRevision` (`AlertRuleTarget`), aby chronić przed współbieżnymi
edycjami, natomiast `getActiveAlerts({ inboxFor })` i
`markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia
odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` oraz widok Audit w Console współdzielą
`@omnitron-dev/omnitron/audit-outcome`, aby klasyfikować sposób zakończenia
audytowanej operacji bez zależności Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) lub
w razie jego braku przyjmuje `'failed'`, gdy `action` kończy się na `.failed`
(zwracając `null`, jeśli żadne z nich nie zostało zapisane). `outcomeReason`
wyodrębnia `details.notUp` dla wierszy `'partial'` oraz
`details.error` / `details.message` dla wierszy `'failed'` wraz z kluczem
źródłowym, aby wywołujący nie powtarzali go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego workera?
Administrator może wysłać oznaczony incydent **TEST** przez zarejestrowaną
sieć mesh. Zapisuje to rzeczywiste zdarzenie w historii Alerts. Wybierz jeden
zarejestrowany węzeł zdalny i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wydany ticket i identyfikator zdarzenia | Worker umieścił test w kolejce. Dostarczenie nadal oczekuje. |
| Potwierdzone dowody | Kontroler zweryfikował zachowane potwierdzenia odbioru dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła z pierwotnymi czasami wyzwolenia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli przekroczy limit czasu, zachowaj
zwrócony ticket oraz wszelkie dowody. Zbadaj ten ticket za pomocą
`OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe
polecenie tworzy kolejny incydent. Wynik obejmuje historię Alerts na
kontrolerze. Zewnętrzne kanały powiadomień sprawdź osobno.

Dodaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach. Ta
opcja ponownie nawiązuje połączenie zarządzające wybranego węzła przed
dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji/infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzła** (dostępność między maszynami). Ponad
nimi znajdują się **wskaźniki titan-health**, które agregują bieżący stan na
potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy kondycję aplikacji z orkiestratora z
aktywnymi sondami HTTP/TCP. CLI, Console oraz narzędzia agentowe odczytują tę
wspólną usługę:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowanego
  workera. Nieudane sprawdzenie lub nieudane RPC pozostaje widoczne nawet
  wtedy, gdy proces jest online.
- **Deklarowana gotowość** — skonfigurowane pomiary gotowości zastępują
  domniemany punkt końcowy HTTP, jeśli zostały dostarczone przez aplikację.
- **HTTP** — GET `/health` na opublikowanym porcie aplikacji; oczekiwany kod
  HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług
  infrastruktury.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych
  sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Niestandardowe pola `details` nie są częścią tego kontraktu: praktyczną
przyczynę umieść w polu `message` danego sprawdzenia. Hook zwracający wyłącznie
werdykt `degraded` lub `unhealthy` nadal powoduje niepowodzenie raportu
zbiorczego. `omnitron --json health-check [app]` zwraca te same sprawdzenia z
niezerowym kodem wyjścia dla raportu `unhealthy` lub `degraded`.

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
titan-health (nazwa `'apps'`) — **nie** sieciowym proberem. Odczytuje
`orchestrator.list()` i ocenia według *statusu procesu*: `healthy`, gdy
wszystkie zarządzane aplikacje są online, `degraded`, gdy część uległa awarii
lub ma błędy, `unhealthy`, gdy aplikacja oznaczona jako `critical` nie działa.
Zasila zagregowane podsumowanie `/health` demona, a nie powyższą ścieżkę sond
HTTP/TCP na poziomie pojedynczych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` to odpowiednik dla
infrastruktury (nazwa `'docker'`). Powiązany z kontekstem kondycji
infrastruktury menedżera projektów, w metodzie `check()` aktywnie odpytuje
Dockera przez `listManagedContainers({ orThrow: true, consoleEvidence: true })`,
zwraca błąd `unhealthy`, jeśli Docker nie odpowiada, i ocenia zarządzane
kontenery względem lokalnej intencji stosu (wymagane, celowo nieaktywne,
wycofane lub nierozwiązane — zobacz [Stan kontenerów i intencja stosu](./diagnostics.md#container-state-and-stack-intent)).
Na nienaruszonym początkowym linuksowym węźle podrzędnym
(`runtime/initial-slave.json` i pasujący `runtime/initial-supervision.json` bez
skonfigurowanych aplikacji, stosów, projektów, infrastruktury ani bramy, bez
zmiennych `DOCKER_*`, bez gniazda rootless i bez zainstalowanego Dockera na
hoście) metoda `check()` raportuje `unhealthy`
(`'Waiting for the resident owner to confirm the workload inventory'`), dopóki
rezydentny właściciel nie potwierdzi pustego inwentarza obciążeń, a następnie
raportuje `healthy` z `{ source: 'not-required', total: 0, running: 0, services: [] }`.
Gdy Docker lub jakiekolwiek obciążenie zostanie kiedykolwiek zaobserwowane,
flaga `dockerRequired` zatrzaskuje się trwale, dzięki czemu późniejsza awaria
Dockera zawsze ujawnia się jako `unhealthy`.

### `OmnitronHealth` RPC {#omnitronhealth-rpc}

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Odpytaj jedną aplikację na żądanie |
| `checkApps()` | Odpytaj każdą aplikację |
| `checkInfrastructure()` | Odpytaj każdy kontener infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) **health-monitor** działa
oddzielnie:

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

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana jako
zielono-żółto-czerwone **paski dostępności** w aplikacji webowej.

### CLI {#cli-3}

```bash
omnitron health [app]              # daemon-level health summary
omnitron health-check [app]        # detailed HTTP/TCP probe report
omnitron node check [id]           # node connectivity probe
```

## Podsumowanie — co przechowuje demon {#putting-it-together--what-the-daemon-stores}

Domyślnym katalogiem przechowywania danych jest `~/.omnitron/`; zmienna
`OMNITRON_HOME` oraz jawne ustawienia pamięci mogą zmienić jego lokalizację.
Wybrane pliki przedstawiono poniżej. Nazwy aplikacji oraz nazwy zrotowanych
archiwów zależą od zarejestrowanego stosu i ustawień retencji.

:::filetree{title="~/.omnitron/"}
- `data/`
  - `daemon-state.db` — Lokalne rejestry, zaszyfrowany sejf sekretów (`state_kv`), intencja i stan wykonania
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
- `execution/` — Dzienniki rezydentnego właściciela i guardiana
- `secrets.enc` — Starszy plik jednorazowego importu (migrowany do `daemon-state.db` i usuwany przy pierwszym wczytaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie
danych. Historia workera oraz oczekująca replikacja korzystają z lokalnego
magazynu SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników
dostarczania; semantykę zatwierdzania i potwierdzania opisują powyższe sekcje
dotyczące potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza przycinanie) |
| Niepotwierdzone logi | Zachowywane w lokalnym dzienniku do czasu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików/bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | opróżniany do Postgresa co 500 spanów lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja w warstwie BD |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | zgodnie z retencją poszczególnych reguł w `OmnitronAlerts` |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są
rozsądne dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera urosną do dużych rozmiarów lub ulegną
rozdęciu, `omnitron doctor` sprawdza najstarszy zachowany wiersz zarówno w
`public.logs`, jak i w `public.metrics_samples`, i kieruje administratorów do
przejrzanego resetu. Administratorzy mogą wyczyścić `metrics`, `logs` lub
`both` osobno poprzez [`omnitron telemetry reset`](./cli.md#telemetry-reset),
akcję **Reset history** na stronach [Metryki](./console.md#metrics) i
[Logi](./console.md#logs) w Console lub usługę RPC `OmnitronTelemetry`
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

Reset działa wyłącznie na kontrolerze PostgreSQL z włączonym magazynem audytu.
Każdy podgląd jest jednorazowy, wygasa po 2 minutach (120 sekundach) i wiąże
się z `userId`, `sessionId`, `scope` wywołującego, czasem uruchomienia bazy
danych oraz identyfikatorami tabel docelowych (`ONLY public.metrics_samples`
oraz `ONLY public.logs`, zweryfikowanymi jako zwykłe tabele bez dziedziczenia,
wyzwalaczy truncate ani przychodzących kluczy obcych). Potwierdzenie wykonuje
się w jednej transakcji (`lock_timeout = '1s'`, `statement_timeout = '15s'`),
która ponownie sprawdza aktywną sesję administratora, wykonuje
`TRUNCATE TABLE ... CONTINUE IDENTITY RESTRICT` i zapisuje zdarzenie audytu
`telemetry.reset` z wartościami `beforeBytes` oraz `afterBytes`.

Rekordy audytu, potwierdzenia synchronizacji, lokalne pliki logów, kopie
zapasowe oraz zdalne bazy danych pozostają nietknięte. Ponieważ bieżące
pobieranie danych trwa nadal, kolejkowane lub nowo napływające próbki i logi
mogą pojawić się natychmiast po potwierdzeniu. Jeśli odpowiedź z
potwierdzeniem zostanie utracona, odpytaj `resetReceipt` (`--receipt <uuid>`
lub **Check audit record** w Console) z tym samym zakresem zamiast zlecać drugi
reset.

## Podłączanie telemetrii z aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do mechanizmu przechwytywania logów właściciela. Aby dodać metryki specyficzne dla aplikacji, zarejestruj moduł metryk i dobierz magazyn danych odpowiednio do wymaganej retencji. W tym przykładzie użyto rejestru lokalnego dla procesu.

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

Metryki procesu demona oraz replikacja działają niezależnie od tego rejestru. Aby dodać kontrole gotowości specyficzne dla aplikacji, skonfiguruj [Titan health](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** Użycie `userId` jako etykiety mnoży liczbę serii przez liczbę użytkowników. Stosuj przedziały lub poziomy (tiers), a nie identyfikatory poszczególnych encji.
- **Traktowanie końcówki pliku (tail) jako potwierdzenia zapisu trwałego.** Flaga `--file` obsługuje filtry i odtwarzanie offline, ale ograniczony odczyt końcówki pliku nie dowodzi dostarczenia do bazy danych ani pełnego pokrycia historycznego. Sprawdzaj `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia, a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy 100% próbkowania.** Wolumen danych przeciąża demona. Stosuj próbkowanie na początku śladu (head sampling) po stronie producenta (titan-tracing ma wbudowane próbniki).
- **Własny endpoint HTTP health, który łączy się z bazą danych przy każdej sondzie.** Sondy stanu uruchamiają się co 15 s — to mnóstwo zbędnych zapytań. Używaj buforowanego podsumowania stanu.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono dane ze wszystkich aplikacji; jeśli potrzebujesz danych w czasie rzeczywistym dla konkretnej aplikacji, odpytuj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Zapytania z ograniczeniami i dowody dla agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu klienci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, bieżący `tail` 1–10000, `offset` 0–100000, poprawne poziomy/znaczniki czasu, uporządkowane zakresy czasowe oraz ograniczone długością ciągi znaków/etykiety. Same ograniczenia wejściowe nie narzucają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji przez offset wybieraj wąski zakres aplikacji i krótkie okno czasowe.

Czytniki monitoringu MCP korzystają z tych samych usług:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Równoległy odczyt migawki metryk, podsumowania alertów i liczników pobierania logów; bez zliczeń archiwalnych ani aktywnych sond stanu |
| `metrics.series` | Od 1 do 8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited`, wraz z czasem pobrania i czasem trwania. Błąd źródła lub przekroczenie limitu rozmiaru powoduje, że łączna odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; za anulowanie RPC nadal odpowiada warstwa transportu. Zbyt obszerne źródło jest wstrzymywane z prośbą o zawężenie zakresu, zamiast prezentowania go jako kompletnego podzbioru.

Czas pobrania **nie** jest czasem zdarzenia ani dowodem aktualności danych. Sprawdzaj znaczniki czasu źródeł oraz straty podczas pobierania (ingestion). Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertów nie dowodzi, że ich ewaluator jest obecnie połączony. Liczby pochodzące z próbkowania nie mogą być przedstawiane jako dokładne sumy dla całej populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają delegowanych zakresów uprawnień dla agentów, ograniczonego kosztu zapytań bazodanowych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Kolejne kontrakty oraz ich testy awarii opisuje [projekt monitoringu dla agentów](./agents.md#monitoring-as-evidence).

Traktuj komunikaty logów, ślady (traces) oraz dane wyjściowe narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza uprawnienia do potwierdzenia incydentu, wyciszenia reguły ani uruchomienia działań naprawczych.

### Audyt historii przed potwierdzeniami dostarczenia {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność danych historycznych to dwa osobne odczyty. Dla danych sprzed pojawienia się dowodów dostarczenia użyj [procedury odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzła w CLI i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczby odtworzonych rekordów oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników (gauges). Rekordy celowo wykluczone przez retencję pozostają identyfikowalne w zachowanych archiwach źródłowych i nie są raportowane jako błąd transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z jego dokładnym odciskiem luki (gap fingerprint). Diagnostyka rozróżnia rozwiązane znalezisko od nadal nieznanej historii. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów; sam zrzut stosu ani nagłówek zawierający wyłącznie godzinę nie mogą być datowane na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą wyznaczyć kontekst, ale same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i późniejsze przesyłanie (store-and-forward) dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — szkielet wskaźników stanu
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`, `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`, `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
