---
sidebar_position: 10
id: "pl/omnitron/observability"
slug: "/pl/docs/omnitron/observability"
title: "Obserwowalność"
description: "Jak logi, metryki, ślady i sygnały kondycji przepływają przez Omnitron."
locale: "pl"
canonicalId: "omnitron/observability"
canonicalSha256: "6dfb73d10cad112c"
---

# Obserwowalność {#observability}

Nadzorowane aplikacje mogą emitować logi, metryki, ślady (traces) oraz sygnały kondycji (health) za pośrednictwem Titan i Omnitron. Dostępne sygnały zależą od modułów aplikacji, instrumentacji oraz skonfigurowanej pamięci masowej. Sam fakt działania demona nie oznacza pełnej instrumentacji. Podstawowa konfiguracja nie wymaga osobnego wdrożenia Prometheus, Loki ani Tempo.

Ta strona opisuje te potoki od początku do końca, abyś wiedział, którą
opcję zmienić i jaką pamięć masową sprawdzić, gdy coś pójdzie
nie tak.

Zweryfikowano względem `apps/omnitron/src/{observability,monitoring,services}/`.

## Cztery potoki {#the-four-pipelines}

| Sygnał | Właściciel | Przechowywanie | Ekspozycja |
| ------ | ---------- | -------------- | ---------- |
| **Logi** | Przechwytywanie Titan PM + `LogManager` + `LogCollectorService` | Prywatne dzienniki dostarczania SQLite; pliki na aplikację; PostgreSQL/SQLite `logs` | RPC: `OmnitronLogs.queryLogs` / `streamLogs` |
| **Metryki** | `MetricsBridge`, magazyn Titan i `OmnitronSync` | PostgreSQL na kontrolerach, historia SQLite i kolejka wychodząca (outbox) na workerach | CLI i Console odpytują `OmnitronMetrics` |
| **Ślady** | `OmnitronTraces` (`TraceCollectorService`) | Postgres (`OmnitronDatabase`), buforowane przy zapisie | RPC: `ingestSpan`, `ingestBatch`, `getTrace`, `queryTraces`, `getServiceMap` |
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

Titan PM instaluje przechwytywanie wyjścia przed osiągnięciem gotowości, w tym dla workerów zastępowanych przez pulę. Jeden czytnik UTF-8 obsługuje każdy potok od uruchomienia procesu aż do EOF. Nieudana inicjalizacja nie wymaga istnienia `WorkerHandle`, aby dane wyjściowe trafiły do magazynu. Strumienie stdout i stderr z różnych instancji procesów są składane oddzielnie. Ten sam kanoniczny rekord zasila pliki, bazę danych oraz replikację.

Lokalne pliki dostarczania to `data/application-logs.sqlite` oraz `data/backend-logs.sqlite` w skonfigurowanym katalogu danych Omnitron. Wykorzystują one tryb SQLite WAL z ustawieniem `synchronous=FULL` oraz prywatnymi uprawnieniami. Oczekujące komunikaty i sfinalizowane rekordy przetrwają zastąpienie procesu. Dla niepotwierdzonych logów nie jest stosowane usuwanie od najstarszych (oldest-first eviction). Odzyskiwanie sprawdza tożsamość rozruchu hosta oraz uruchomienia procesu zapisującego, a nie tylko jego PID. Okresowo wraca do niedokończonych rekordów, dzięki czemu poprzedni backend, który uległ awarii po przekazaniu sterowania (handoff), nie pozostawia ich osieroconych aż do kolejnego restartu. Jeśli nie można zweryfikować czasu życia oryginalnego procesu zapisującego, bajty te pozostają w stanie oczekującym z jawną diagnostyką; nie są finalizowane, dopóki proces zapisujący może je nadal składać. W systemie macOS wszystkie czytniki procesów używają identyfikatora UUID sesji rozruchowej oraz znacznika czasu utworzenia przechwytywanego jawnie w UTC. Starsze znaczniki czasu nie zachowywały strefy czasowej: zmieniona reprezentacja lub mieszana tożsamość legacy/UTC nie dowodzi, że proces zapisujący zakończył działanie. Jego niedokończone bajty pozostają oczekujące do czasu zaobserwowania natywnego zakończenia procesu lub zweryfikowanej zmiany rozruchu hosta. Jeśli przechwytywanie nie może zapisać swojego dziennika, potok zostaje wstrzymany, a ta sama ramka jest ponawiana. Monitoruj dostępność pamięci masowej: przeciwciśnienie (backpressure) może ostatecznie zablokować aplikację, która nadal pisze do pełnego potoku.

Odpowiedź bazy danych jest potwierdzana dopiero po zatwierdzeniu otaczającej ją transakcji. Potwierdzenie w PostgreSQL wymaga `synchronous_commit=on`, `fsync=on`, `full_page_writes=on` oraz tabeli `logs` typu logged. Trwały SQLite wymaga trybu WAL z `FULL`/`EXTRA` lub dziennika wycofywania (rollback journal) na dysku z `EXTRA`. Lokalne wiersze węzła podrzędnego (slave) oraz kolejka wychodząca replikacji dzielą jedną transakcję. Ponowienia zachowują oryginalne identyfikatory; kolidująca zawartość pod istniejącym ID jest zachowywana i raportowana, nigdy nadpisywana.

Błędy bazy danych i kolejki wychodzącej wykorzystują ograniczony formater diagnostyczny Titan, obejmujący bazowe błędy połączeń obiektu `AggregateError` z pustym komunikatem. Typowe formy poświadczeń są redagowane (ukrywane). Nieudane potwierdzenie odrzuca bieżące opróżnianie kolejki (drain) i zachowuje te same rekordy do późniejszego ponowienia; nie zapętla się ono natychmiast podczas potwierdzania przez właściciela ani podczas zamykania. Status przyjmowania danych w CLI oraz Console korzystają z tego samego odczytu i pokazują błędy przyjmowania, dziennika lokalnego oraz dziennika właściciela oddzielnie. Pusty błąd zgłoszony przez starszy backend nadal jest traktowany jako awaria, z jawną informacją, że jego szczegóły są niedostępne.

Projekcja do plików ma własne potwierdzanie. Przed dopisaniem dziennik zapisuje tożsamość pliku oraz pierwotny offset. Po awarii pasujące kompletne bajty są akceptowane jednorazowo; udowodnione częściowe dopisanie jest odtwarzane od tego offsetu. Niepowiązane lub zastąpione bajty powodują komunikat diagnostyczny i pozostają nienaruszone. Rotacja i kompresja są serializowane względem dopisywania. Retencja plików może usuwać potwierdzone archiwa historyczne zgodnie z `maxSize`/`maxFiles`; nie usuwa ona oczekujących rekordów dostarczania.

### Czas i komunikaty wielowierszowe {#time-and-multiline-messages}

- Komunikat strukturalny zachowuje dostarczony znacznik czasu. PostgreSQL przechowuje mikrosekundy; oryginalny znacznik czasu również przetrwa w metadanych przechwytywania. Porządkowanie nigdy nie fabrykuje ułamków sekund. Sekwencja przechwytywania oraz stabilne identyfikatory są oddzielone od czasu zdarzenia.
- Komunikaty niestrukturalne niosą czas pierwszego odczytu z potoku przez proces nadrzędny. Jest to czas przechwycenia, a nie dowód na to, kiedy proces potomny wygenerował tekst. Szczegóły rekordu rozróżniają czas `reported`, `captured`, `inferred` lub starszy `observed`.
- Wiersze JSON wyznaczają jawne granice. Wcięte kontynuacje oraz ciągły niestrukturalny stderr są składane w podziale na proces i strumień aż do kolejnej granicy strukturalnej lub 100 ms bezczynności. Dowolne wyjście w postaci zwykłego tekstu nie ma uniwersalnego protokołu granic komunikatów; używaj strukturalnego JSON-a rozdzielanego znakami nowej linii, aby uzyskać dokładne granice zdefiniowane przez aplikację.
- Oczekujący rekord wielowierszowy jest zapisywany w dzienniku, zanim zostanie uznany za zaakceptowany. Przerwanie działania właściciela pozostawia te bajty możliwymi do odzyskania. Fizyczne wiersze powyżej 256 KiB wykorzystują powiązane fragmenty; ponadwymiarowe rekordy wielowierszowe zachowują referencję kontynuacji. Granice fragmentów stanowią jawne metadane, a nie odrzucony tekst.
- Czytelne nagłówki zawierające wyłącznie porę dnia wymagają wywnioskowania daty. Historyczne wyjście bez daty pozostaje niepewne; ta implementacja nie wymyśla wstecznie znaczników czasu dla starych plików.

### Pliki i błędy uruchamiania {#files-and-startup-failures}

Aplikacje samodzielne (standalone) zapisują do `logs/{app}/app.log`; aplikacje projektowe zapisują do `projects/{project}/{stack}/logs/{app}/app.log`. Rekordy o poziomie error i fatal trafiają również do `error.log`. Pliki JSON zawierają metadane przechwytywania `_omnitron`. Demon zapisuje do `logs/omnitron.log`. Wartości domyślne pozostają następujące: `level: info`, `maxSize: 50mb`, `maxFiles: 10`, `compress: true`; nadpisania dla poszczególnych aplikacji używają `observability.logging`.

Natywne strażniki wejścia (entry guards) obejmują importy oraz inicjalizację, zanim dostępny stanie się Titan. Synchronicznie zgłaszają one na stderr pojedynczy strukturalny błąd z czasem UTC, identyfikatorem, komponentem oraz stosem wywołań, a także zachowują prywatny plik źródłowy w katalogu `$OMNITRON_HOME/data/startup-failures`. Kolejny działający backend importuje te pliki za pośrednictwem swojego trwałego dziennika z atomowym punktem kontrolnym importu. Ponowne uruchomienie nie duplikuje wiersza. Zachowaj te pliki źródłowe jako dowód; awaria pamięci masowej nadal może sprawić, że stderr pozostanie jedynym dostępnym miejscem docelowym.

Podgląd końcówki logów w pamięci (in-memory tail) to ograniczony widok pomocniczy. Historia w bazie danych, trwałe oczekujące dostarczenia oraz zrotowane pliki mają odrębną retencję i dostępność; pełne okno na żywo nie świadczy o tym, że nie istnieją żadne inne rekordy.

Projekcja do plików podczas `LogManager.dispose()` ma domyślny pięciosekundowy budżet czasu,
konfigurowalny przez `LogManagerConfig.shutdownProjectionTimeoutMs`. Rekord będący
w trakcie przetwarzania kończy zapis przed zamknięciem dziennika; kolejny rekord zostaje
odroczony po wygaśnięciu budżetu. Ogranicza to opróżnianie zaległości, a nie zablokowane
wywołanie I/O systemu operacyjnego. Odroczone rekordy oraz intencje dopisania pozostają
w bazie SQLite i są odtwarzane po następnym uruchomieniu z tymi samymi identyfikatorami
i offsetami. Współbieżne wywołania zwalniania zasobów oczekują na to samo zakończenie.
Zapobiega to sytuacji, w której duża kolejka plików pochodnych w nieskończoność wstrzymuje
potwierdzenie zamknięcia właściciela; nie powoduje to odrzucania ani przedwczesnego
potwierdzania niezapisanych rekordów. Jawne wywołanie `flush()` poza procedurą zwalniania
zasobów nadal czeka na projekcję do plików.

### Dzienniki właściciela i nadzorcy {#owner-and-supervisor-journals}

Rezydentny właściciel wykonania zarządza pulami workerów nawet wtedy, gdy backend jest wymieniany.
Jego ustrukturyzowany strumień stdout zawiera powody wymiany workerów (`max_lifetime`,
`request_count`, `memory_limit`, `memory_warning`) oraz zakończenia procesów. Zachowanie
samego strumienia stderr powoduje utratę tych zdarzeń, w tym błędów emitowanych przez logger JSON.

Wygenerowane zadania launchd zachowują zarówno stdout, jak i stderr. W trybie rezydentnym
właściciel zapisuje do `$OMNITRON_HOME/execution/owner-service.log`, a strażnik
backendu do `$OMNITRON_HOME/execution/supervisor.log` (w skonfigurowanym
katalogu wykonania, jeśli został nadpisany). Programowe generowanie jednostek może ustawić
osobny `stdoutLog`; w przeciwnym razie oba strumienie współdzielą `stderrLog`. Ścieżki
odrzucone, względne oraz zawierające znaki kontrolne są odrzucane. Wygenerowane jednostki systemd
jawnie kierują oba strumienie do dziennika journal:

```bash
journalctl -u omnitron-owner.service -u omnitron-daemon.service --since '10 minutes ago'
# For user services, add --user.
```

Te natywne dzienniki nadzorcy są niezależne od archiwum logów aplikacji
i jego polityki retencji. Zastosuj wobec nich retencję dziennika hosta lub rotację plików.
Edycja zainstalowanej jednostki nie przełącza deskryptorów plików działającego procesu.
Przejrzyj starą i nową definicję, zachowaj oryginalną konfigurację środowiska uruchomieniowego oraz prywatną
konfigurację i zaplanuj kontrolowany restart właściciela — powoduje on restart aplikacji
należących do właściciela. Przełączenie samego backendu pozostawia logowanie właściciela bez zmian. Rekordów
odrzuconych wcześniej przez starszą jednostkę nie można odtworzyć.

### RPC `OmnitronLogs` {#omnitronlogs-rpc}

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje i zwraca wpisy (uwaga: filtrem pełnotekstowym jest `search`, a nie `grep`; stronicowanie za pomocą `limit`/`offset`) |
| `streamLogs({app?, nodeId?, level?, search?, labels?, tail?, since?})` | Zwraca ostatnie `tail` wpisów (domyślnie 100) w kolejności chronologicznej — odpytuj okresowo, aby śledzić logi niemal w czasie rzeczywistym |
| `getLogStats()` | Dokładne liczby zapisanych rekordów i zakres archiwum; zapytanie analityczne, a nie okresowa kontrola kondycji |
| `getIngestionStats()` | Zdolność przechwytywania, trwałe oczekujące rekordy/bajty, błędy właściciela, ostatnie potwierdzone zatwierdzenie w DB i ostatni błąd zapisu; tanie w okresowym odpytywaniu |

`streamLogs` to wywołanie typu „ostatnie wpisy” przystosowane do odpytywania, a nie
subskrypcja typu push. Parametr `since` obejmuje podaną granicę znacznika czasu; deduplikuj wyniki po identyfikatorze wiersza. Odpowiedź jest ograniczona przez `tail`, więc używaj `queryLogs` do przeglądania pełnych okien historycznych lub skoków obciążenia większych niż bieżący bufor końcowy.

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

Widok **Logs** w konsoli Console oraz polecenie `omnitron logs --status` korzystają z tego samego odczytu `OmnitronLogs.getIngestionStats()`. Na potrzeby zdalnej weryfikacji uruchomienia procedura RPC `OmnitronLogs.readLocalLaunchLogs(...)`, dostępna wyłącznie dla roli `service_role`, stronicuje lokalne dla odbiorcy wiersze bazy danych `logs` (`nodeId IS NULL`) ograniczone do potwierdzonych uchwytów aplikacji i okna czasowego uruchomienia (nie odczytuje surowych lokalnych plików stdout/stderr). Status opisuje podłączony backend; wybranie zdalnego węzła w tabeli logów nie zmienia lokalnego licznika pozyskiwania danych w dowód pochodzący ze zdalnego węzła. Aby sprawdzić ścieżkę zdalnego dostarczania, przeanalizuj diagnostykę replikacji węzła.

`lastCommitAt` oznacza pomyślne zatwierdzenie w bazie danych, a nie znacznik czasu najnowszego zdarzenia. `journal.pending` obejmuje rekordy oczekujące na dostarczenie, natomiast `journal.assembling` wskazuje komunikaty wciąż będące w trakcie składania. `ownerPending` to obserwowana kolejka zaległości po stronie właściciela. `lastError`, `ownerError` oraz błędy dziennika wyjaśniają przyczyny awarii; wartość zero w niedostępnym lub starszym backendzie nigdy nie zastępuje dowodu. Liczniki opisują czas działania bieżącego kolektora, a nie dowód na to, że dane historyczne nigdy nie zostały utracone.

`capture: legacy-owner` oznacza wprost, że działający właściciel nie obsługuje trwałego protokołu. Aktualizacja samego backendu nie naprawi dawnego przycinania danych, ulotnej kolejki zdarzeń ani brakujących znaczników czasu na potokach. Aktualizacja właściciela wymaga zatwierdzonego restartu aplikacji. Nie używaj starszego backendu z nowym właścicielem jako cichego wycofania zmian: przywróć dopasowaną parę właściciel/backend, zachowując wszystkie dzienniki.

Przed zastąpieniem starszego właściciela zapisz dokładną parę wersji właściciel/backend,
konfigurację nadzoru, inwentarz aplikacji, konfigurację restartów oraz kopie zapasowe SQLite
wykonane w trybie online. Przygotuj wersję kandydującą oraz pakiet wycofania z tym samym domknięciem zależności.
Przed zatrzymaniem aplikacji odczytaj ich deklaracje rozruchowe w izolowanych procesach,
używając wersji kandydującej, rzeczywistego pliku wykonywalnego Node na hoście i argumentów preload oraz
katalogu roboczego demona. Samo sprawdzenie importu pakietu nie testuje
ładowania procesów potomnych. Moduły preload frameworka muszą rozwiązywać się z zainstalowanego środowiska uruchomieniowego
nawet wtedy, gdy demon zmienia swój katalog roboczy; zachowaj katalog widziany
przez definicje aplikacji.
Przeprowadź kontrolowane wygaszenie aplikacji, zatrzymaj obu nadzorców, wymień właściciela i backend
jako jedną zweryfikowaną parę, a następnie przywróć zapisany inwentarz oraz stan obserwowania (watch). Restart
właściciela nie może przenieść istniejących potoków ani wątków roboczych; wymaga kontrolowanego
okna serwisowego dla aplikacji, nawet jeśli zwykłe przełączenia backendu przebiegają bezproblemowo.

Zaakceptuj przejście dopiero wtedy, gdy CLI oraz Console zgłoszą trwałe przechwytywanie, baza danych
będzie miała potwierdzone zatwierdzenie, nie wystąpią błędy właściciela ani dziennika, a oczekujące rekordy zostaną
potwierdzone. Zweryfikuj kondycję aplikacji, postęp RPC/replikacji oraz niezmienne
tożsamości eksperymentów jako osobne kontrole. Sam działający proces nie jest wystarczający.
Wycofanie zmian przywraca zapisaną parę wersji oraz konfigurację nadzoru, zachowując
wszystkie bieżące dane i dzienniki dostarczania; nie nadpisuj nowszych zapisów
starą migawką bazy danych. Rekordy historyczne pozbawione pierwotnego dowodu przechwycenia zachowują to
ograniczenie po aktualizacji; ich oryginalnych znaczników czasu nie da się odtworzyć przez
zmianę etykiet.


Kompaktowe wiersze logów pokazują czas zdarzenia; rozwinięte metadane zawierają identyfikator przechwycenia, proces, strumień, numer sekwencyjny, pełny znacznik czasu oraz podstawę czasu. Wyjście JSON w CLI zawiera te same metadane. Pole `LogEntryDto.timestamp` pozostaje wyrażone w milisekundach epoki dla zachowania zgodności; użyj metadanych, aby sprawdzić oryginalną precyzję ułamkową.

## Metryki {#metrics}

### Przepływ {#flow}

Demon zbiera obserwacje procesów za pośrednictwem Titan. Próbki z węzłów roboczych trafiają do lokalnej historii oraz tabeli wychodzącej replikacji w jednej transakcji SQLite. Kontroler pobiera oczekujące wpisy i zapisuje wynikową historię w bazie PostgreSQL. CLI oraz Console odczytują tę samą diagnostykę pamięci masowej. Zobacz [przepływ danych metryk](./architecture.md#data-flow--metrics-aggregation).

### Trwałość i potwierdzanie metryk {#metric-persistence-and-confirmation}

Historia metryk demona korzysta z adapterów SQL Titan: PostgreSQL na węzłach master oraz SQLite na zaktualizowanych demonach slave. Zapytania historii w Console, diagnostyka CLI oraz wskaźnik kondycji `metrics-storage` odnoszą się do tego samego magazynu danych. Nie jest utrzymywana żadna druga tabela metryk przeznaczona wyłącznie do zapisu.

- Lokalne wywołanie zbierania umieszcza pomiar w kolejce. `flush()` potwierdza, że wybrany magazyn danych zakończył zakolejkowane zapisy; `recordDurable()` zwraca potwierdzenie trwałego zatwierdzenia lub odrzuca wywołanie.
- Węzeł slave zatwierdza każdą metrykę oraz odpowiadający jej wpis w tabeli wychodzącej replikacji atomowo. Jego kolejka oczekujących wpisów przetrwa podmianę demona oraz ponowne połączenie z bazą danych.
- Węzeł master zatwierdza odebraną metrykę oraz wynik `sync_ingested` atomowo. Brak odpowiedzi pozostawia ten sam wpis źródłowy w stanie oczekującym; ponowne odtworzenie zwraca istniejący wynik bez ponownego zapisywania metryki.
- Oryginalne znaczniki czasu próbek oraz etykiety węzłów źródłowych zostają zachowane podczas transportu. Każdy cykl odpytywania uruchamia jeden próbnik procesów (co zapobiega równoległemu działaniu zduplikowanych próbników), a aktywny rejestr Prometheus udostępnia dokładnie te próbki, które zostały zatwierdzone przez replikację, a nie niepotwierdzone wartości tymczasowe; nie pełni on roli bazy danych historii. Gdy retencja w PostgreSQL jest opóźniana przez powolne zapisy, zaległe czyszczenie przed ponowną próbą sprawdza okresy ciszy lokalnego procesu zapisującego i zaległości między zatwierdzeniami replik.

```bash
omnitron metrics --json
omnitron health --json
omnitron node check <node>
```

Pierwsze polecenie zawiera `storage.status` oraz to samo podsumowanie i szczegóły, które są wyświetlane na stronie Metrics w Console. Zarówno CLI, jak i Console interpretują `MetricsStorageStatus` za pomocą `metricsStorageReading(status, now?)` z `@omnitron-dev/omnitron/metrics-storage-reading`, zwracając `{ severity, summary, detail }`. Rozróżnia ono magazyn trwały, ulotny i nieznany, zakolejkowane próbki/bajty, ukończone zapisy, błędy, niepowodzenia retencji (w tym odroczone przebiegi vacuum/WAL/limitu czasu w PostgreSQL), zamierzone próbkowanie archiwum (`sampledOut` dopisuje `"<N> periodic readings kept live only by archive policy"` do `detail` bez zgłaszania ostrzeżenia w `issues`) oraz znane utraty danych (`droppedSamples`). Liczniki zbierania/zapisu opisują bieżącą instancję MetricsService, włącznie z potwierdzonymi ponownymi próbami. Zaimportowana historia oraz przychodzące zatwierdzenia replikacji mają własne dowody wykonania; liczniki potwierdzeń replikacji zachowują swoją epokę śledzenia na dysku. Pomyślne wywołanie RPC lub pusta kolejka nie zastępują potwierdzenia z bazy danych.

#### Ochrona rezerwy hosta wirtualnego i adaptacyjna kadencja archiwizacji {#virtual-host-reserve-protection}

Na zarządzanym demonie master ze skonfigurowanymi wirtualnymi `storageRoots` (zobacz [Katalogi pamięci masowej i rezerwacje wsadowe](./infrastructure.md#storage-roots-and-batch-reservations)) kontener DI podpina `ControllerMetricsStorage` zamiast zwykłego `PostgresMetricsStorage`:

- **Strażnik rezerwy hosta przed zapisem**: przed otwarciem transakcji zapisu metryk lub potwierdzenia w PostgreSQL kontroler ponownie sprawdza oba katalogi pamięci masowej `vm` oraz `backing` (wymagając niezmienionego skrótu polityki oraz świeżych obserwacji `< 30_000 ms`), odejmuje nierozliczone wsadowe rezerwacje pamięci masowej (`reservedHostBytes`) i wymaga pozostającego zapasu powyżej **`1/16` rezerwy każdego wolumenu** na obu wolumenach. Jeśli którykolwiek z wolumenów spadnie poniżej tego progu albo jego odczyt jest brakujący lub wygasły, zapis jest odraczany bez otwierania transakcji PostgreSQL; automatyczne opróżnianie po przekroczeniu progu wycofuje się do zaplanowanego `flushInterval`, podczas gdy przebiegi retencji (`cleanup`) nadal działają. Przepełnienie bufora zwiększa licznik `droppedSamples`.
- **Adaptacyjna kadencja archiwizacji z histerezą**: startuje konserwatywnie w trybie presji (kadencja archiwizacji `60_000 ms` dla powtarzających się wskaźników typu gauge dla demona, aplikacji, stanu oraz odczytów Prometheus), przełącza się na pełną częstotliwość (`0 ms` dla wskaźników demona/aplikacji/stanu, `5_000 ms` dla wskaźników odczytów Prometheus), gdy minimalny zapas na `vm` i `backing` osiągnie **`3×` rezerwy**, i wraca do trybu presji poniżej **`2×` rezerwy**.
- **Sygnały zawsze archiwizowane i świeżość na żywo**: zmiany stanu (`app_status`, `app_restarts`, `app_instances`, liczniki żądań/błędów), resety czasu pracy, próbki z identyfikatorami wywołujących, `recordTyped` oraz `recordDurable` zawsze omijają próbkowanie. Pominięte obserwacje okresowe zwiększają `sampledOut` (nigdy `droppedSamples`), jednocześnie odświeżając pamięć podręczną na żywo w pamięci operacyjnej (ograniczoną do `10_000` wpisów, czyszczoną przy `evictApp`), dzięki czemu `getLatest()` i `getSnapshot()` pozostają aktualne nawet wtedy, gdy bufor zapisu jest pełny.

Migracja `015_persistent_metrics` tworzy tabelę `metrics_samples` oraz indeksy Titan poprzez istniejący w Omnitron cykl życia migracji oparty na Kysera. W przypadku rezydentnego backendu należy przygotować i zastosować zweryfikowane addytywne przejście schematu przed przekazaniem; należy zachować dokładnie ten sam runtime wycofania oraz potwierdzenie. Nie należy uruchamiać migracji wstecznej w celu wycofania backendu. Aktualizacje węzłów slave korzystają z lokalnego inicjalizatora schematu SQLite. Aplikacje nie potrzebują bezpośredniej zależności od Kysera.

Stare niezweryfikowane potwierdzenia są zachowywane jako dowód historyczny. Aktualizacja nie może ich poświadczyć. `omnitron --json node reconcile <node>` porównuje zachowane ładunki metryk z bazą danych; `--restore` jawnie odtwarza brakujące próbki i zapisuje nowe dowody zatwierdzenia. Oryginalne deklaracje pozostają niezmienione. Console i CLI pokazują późniejszą weryfikację/odtwarzanie osobno; zobacz [ograniczenia uzgadniania i odzyskiwanie](./cluster.md#reconcile-historical-metric-receipts). Aktualizacja węzła master natychmiast poprawia potwierdzanie dla nowych dostaw; producent odpytujący po stronie źródła przełącza się na atomowy outbox dopiero po zaktualizowaniu swojego backendu.

Zwykłe bufory zbierania są ograniczone i ulotne przed zatwierdzeniem. Domyślny limit to 50 000 próbek / 16 MiB; przepełnienie jest raportowane i nigdy nie jest potwierdzane jako trwale zapisane. Historia wykresów korzysta z `monitoring.metrics.historyMaxAge` (domyślnie `7d`), przekazywanego do polityki retencji Titan. Na przykład `historyMaxAge: '24h'` przechowuje jeden dzień danych. Starsze pole liczbowe `monitoring.metrics.retention` nie steruje historią SQL. Czyszczenie historii wykresów oraz czyszczenie dostarczonych wpisów replikacji to dwie odrębne operacje. Zobacz [kontrakt metryk Titan](../titan/modules/metrics.mdx), aby poznać szczegóły wywołań trwałych, ustawień bazy danych, budżetów zapytań oraz opcjonalnych adapterów pamięci masowej.

### Strona producenta — `MetricsBridge` {#producer-side--metricsbridge}

`apps/omnitron/src/observability/metrics-bridge.ts` to działający wewnątrz demona mostek, który:

- Udostępnia `MetricsService` współdzielony przez usługi demona.
- Przesyła wewnętrzne metryki demona (liczby wywołań RPC, zdarzenia nadzoru aplikacji, wyniki uzgadniacza infrastruktury) do magazynu danych z tą samą kadencją co metryki po stronie aplikacji.
- Generuje serie `omnitron_*` na poziomie demona obok serii poszczególnych aplikacji, publikując wskaźniki odczytów Prometheus dla każdej aplikacji w jednym wywołaniu `recordBatch()` ze znacznikiem czasu wewnątrz `refreshAppGauges()`, dzięki czemu wskaźniki na żywo pozostają aktualne, a zapisy archiwalne są ograniczone przez politykę pamięci masowej.

### Metryki aplikacji i replikacja węzłów roboczych {#application-metrics-and-worker-replication}

Zaimportuj `TitanMetricsModule` dla instrumentów specyficznych dla aplikacji. Rejestr w pamięci aplikacji zachowuje próbki w obrębie tego procesu. Skonfiguruj trwały adapter pamięci masowej, gdy aplikacja potrzebuje własnej zachowanej historii. [Przewodnik po metrykach Titan](../titan/modules/metrics.mdx) opisuje zapisywanie, odpytywanie i opróżnianie próbek.

Demon próbkuje nadzorowane przez siebie procesy. Węzeł roboczy zapisuje próbki oraz wpisy replikacji w jednej transakcji SQLite. Kontroler pobiera wpisy przez uwierzytelnioną sieć mesh, zatwierdza dowody dostarczenia i wysyła potwierdzenie do źródła. Użyj `omnitron --json metrics` oraz diagnostyki węzła, aby sprawdzić trwałość i zaległości replikacji. Starsze źródła mogą mieć inny zakres dowodów.

### Strona odczytu — `OmnitronMetrics` (z `titan-metrics`) {#read-side--omnitronmetrics-from-titan-metrics}

Demon rejestruje swoją chronioną rolami fasadę `OmnitronMetricsRpcService` nad usługą metryk Titan. Aplikacja webowa i CLI korzystają z tych samych kontraktów.

Zobacz [dokumentację titan-metrics](../titan/modules/metrics.mdx), aby poznać pełne API — `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus` oraz zastrzeżone operacje konserwacyjne.

### Punkt końcowy odczytu Prometheus — `MetricsServer` {#prometheus-scrape-endpoint--metricsserver}

`apps/omnitron/src/observability/metrics-server.ts` uruchamia niewielki samodzielny serwer HTTP *obok* interfejsu RPC, dzięki czemu istniejący Prometheus może bezpośrednio odpytywać demona:

- `GET /metrics` → ekspozycja Prometheus w formacie text/plain (`metrics.getPrometheusText()`, po odświeżeniu wskaźników poszczególnych aplikacji w jednej partii). W ramach `ControllerMetricsStorage` równoległe odczyty `/metrics` utrzymują świeżość ekspozycji na żywo, jednocześnie ograniczając trwałą archiwizację wskaźników `omnitron_app_*` do maksymalnie jednego zapisu co `5 s` przy dużym zapasie miejsca lub co `60 s` pod presją dyskową (natychmiastowo zapisując zmiany statusu, zmiany liczby restartów i resety czasu pracy). Te serie eksportera są również wykluczone z `acceptsSnapshotMetric`, więc odpytywanie `/metrics` nie może sfabrykować ani odświeżyć żywotności procesu w `getLatest()` / `getSnapshot()`.
- `GET /healthz` (oraz `/health`) → `ok` dla sond żywotności.
- Wszystko inne → 404; metody inne niż GET → 405.

Demon Omnitron wiąże `MetricsServer` z adresem **`127.0.0.1`** na porcie `httpPort + 3` (≈ `9803`) bez eksponowania pól `host` lub `authToken` w pliku `config.json` demona — aby zdalnie odpytywać demona, użyj odwrotnego proxy lub tunelu SSH do `127.0.0.1:<httpPort + 3>`. Podczas programowego tworzenia instancji `MetricsServer` (`MetricsServerOptions`) możesz ustawić `host` (np. `0.0.0.0`) wraz z tokenem bearer (`authToken`, porównywanym w czasie stałym na `/metrics`, podczas gdy `/healthz` pozostaje publiczny; adres inny niż loopback bez tokenu rejestruje wyraźne ostrzeżenie w logach).

Zatem podstawowe założenie „brak osobnego Prometheusa do wdrożenia” nadal obowiązuje — ale jeśli *uruchamiasz* Prometheusa, to właśnie na ten punkt końcowy należy go skierować, zamiast na ścieżkę odczytu RPC.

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

Jest to kanoniczny zrzut „co i ile zasobów wykorzystuje” — używany przez kafelki przeglądu na pulpicie nawigacyjnym.

### CLI {#cli-1}

```bash
omnitron metrics                          # all apps
omnitron metrics api                      # one app
omnitron --json metrics                   # standard { "ok": true, "data": { totals, apps, storage } } JSON envelope
omnitron --json metrics --local-postgres-waits  # local PostgreSQL lock/wait, databaseBytes, relation and metrics_samples index sizes
```

`--local-postgres-waits` mierzy rozmiary relacji (`metrics_samples`, `logs`, `sync_ingested`) oraz rozmiary poszczególnych indeksów `metrics_samples` i liczbę skanowań przed obliczeniem `databaseBytes` całej bazy danych, dzięki czemu przekroczenie czasu dla całej bazy nigdy nie odrzuca pomiarów dla pojedynczych tabel lub indeksów.

Dla zapytań szeregów czasowych (`OmnitronMetrics.querySeries`) użyj aplikacji webowej — `OmnitronMetrics` jest usługą hostowaną przez demona, więc nie jest osiągalna poprzez `omnitron exec` (który kieruje wywołania do usług działających wewnątrz zarządzanej aplikacji).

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
| ------ | ----- |
| `ingestSpan(span)` | Wypchnij pojedynczy span |
| `ingestBatch({spans})` | Wypchnij wiele spanów |
| `getTrace({traceId})` | Jeden ślad (wszystkie jego spany) |
| `queryTraces(filter)` | Filtruj według usługi / operacji / czasu trwania / tagów / czasu |
| `getServiceMap()` | Wyprowadzony graf wywołań `service_a → service_b` |

Magazyn danych jest **oparty na Postgres**, a nie na pierścieniowym buforze w pamięci: `TraceCollectorService` buforuje zapisy spanów (opróżniając je do `OmnitronDatabase` za każdym razem, gdy bufor osiągnie 500 spanów lub co 5 s), a `getTrace` / `queryTraces` / `getServiceMap` wykonują zapytania SQL na tej tabeli.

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

Brak dedykowanego polecenia `omnitron traces`. `OmnitronTraces` jest usługą RPC hostowaną przez demona, a `omnitron exec` dociera wyłącznie do usług *wewnątrz zarządzanej aplikacji* (trasuje według nazwy aplikacji) — dlatego API śladów jest konsumowane przez stronę `/traces` aplikacji webowej, a nie z poziomu CLI.

## Błędy operacyjne {#operational-failures}

[Przewodnik diagnostyczny](./diagnostics.md) opisuje przechwytywanie błędów, stan
odzyskiwania w CLI i Console oraz opcjonalne dostarczanie przez powiadomienia
Titan. Wskaźnik środowiska uruchomieniowego raportuje nierozwiązane błędy demona
niezależnie od kondycji procesów aplikacji i infrastruktury.

### Gramatyka i walidacja reguł alertów — `@omnitron-dev/omnitron/alerts` {#alert-rule-grammar}

Ewaluator demona, formularze reguł w Console oraz `omnitron doctor` korzystają
ze wspólnego modułu bez zależności zewnętrznych, `@omnitron-dev/omnitron/alerts`,
dzięki czemu reguły, których ewaluator nie potrafi sparsować, są odrzucane przed
utworzeniem zamiast pozostawać po cichu w stanie zielonym.

Pięć akceptowanych postaci wyrażeń (`ALERT_EXPRESSION_FORMS`, podsumowanych w
`ALERT_EXPRESSION_HELP`) to:

| Postać wyrażenia | Typ reguły (`alertRuleTypeOf`) | Znaczenie |
| --- | --- | --- |
| `app.<name\|*>.status != <status>` (lub `==`) | `'health'` | Sprawdzenie statusu procesu aplikacji |
| `app.<name\|*>.<cpu\|memory> <op> <number>` | `'metric'` | Próg zużycia CPU lub pamięci (`>`, `<`, `>=`, `<=`) |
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

Podczas walidacji aktualizacji częściowej (`OmnitronAlerts.updateRule`) przekaż
`partial = true` do `readAlertRuleFields(input, true)`, aby pominięte pola
pozostały nieobecne. `@omnitron-dev/omnitron/alerts` eksportuje również
`ALERT_QUERY_LIMIT` — wspólny limit używany przez zapytania o listę alertów w
demonie i Console. Aktualizacje i usunięcia reguł akceptują opcjonalny parametr
`expectedRevision` (`AlertRuleTarget`), aby chronić przed współbieżnymi
edycjami, natomiast `getActiveAlerts({ inboxFor })` oraz
`markNotificationsRead({ inboxFor, ids })` synchronizują prywatne potwierdzenia
odczytu.

### Wyniki wierszy audytu — `@omnitron-dev/omnitron/audit-outcome` {#audit-row-outcomes}

`omnitron audit` oraz widok Audit w Console współdzielą
`@omnitron-dev/omnitron/audit-outcome` do klasyfikowania sposobu zakończenia
audytowanej akcji bez zależności od Node:

```typescript
import { outcomeOf, outcomeReason, type AuditOutcome } from '@omnitron-dev/omnitron/audit-outcome';

const row = { action: 'stack.start', details: { outcome: 'partial', notUp: 'worker' } };
const outcome: AuditOutcome | null = outcomeOf(row); // 'partial'
const reason = outcomeReason(row);                   // { key: 'notUp', text: 'not up: worker' }
```

`outcomeOf` odczytuje `details.outcome` (`'ok' | 'partial' | 'failed'`) albo
przyjmuje `'failed'`, gdy `action` kończy się na `.failed` (zwracając `null`,
gdy żadna z tych wartości nie jest zapisana). `outcomeReason` wyciąga
`details.notUp` dla wierszy `'partial'` oraz `details.error` /
`details.message` dla wierszy `'failed'` wraz z kluczem źródłowym, dzięki czemu
wywołujący nie powielają go w pozostałych polach szczegółów.

### Weryfikacja dostarczania alertów z jednego węzła {#alert-drill}

Czy kontroler potrafi wyświetlić krytyczny incydent ze zdalnego workera?
Administrator może wysłać oznaczony incydent **TEST** przez zarejestrowaną
sieć mesh. Zapisuje to rzeczywiste zdarzenie w historii alertów (Alerts).
Wybierz jeden zarejestrowany zdalny węzeł i użyj jego pełnego identyfikatora.

```bash
omnitron --json node list
omnitron --json node alert-drill <node-id>
```

| Obserwacja | Co potwierdza |
| --- | --- |
| Wystawiony bilet i identyfikator zdarzenia | Worker umieścił test w kolejce. Dostarczenie wciąż oczekuje. |
| Potwierdzony dowód | Kontroler zweryfikował zachowane potwierdzenia dla tego zdarzenia. |
| Pasujący rozwiązany wpis w historii | Test pojawia się w ostatnich alertach kontrolera dla tego węzła wraz z pierwotnymi czasami uruchomienia i rozwiązania. |

CLI sprawdza wszystkie trzy etapy. Jeśli upłynie limit czasu, zachowaj zwrócony
bilet i wszelkie dowody. Zbadaj ten bilet za pomocą
`OmnitronNodes.inspectAlertDrill` przed uruchomieniem kolejnego testu. Nowe
polecenie tworzy kolejny incydent. Wynik obejmuje historię alertów kontrolera.
Zewnętrzne kanały powiadomień sprawdź osobno.

Dodaj `--reconnect` wyłącznie w oknie serwisowym przy bezczynnych demonach. Ta
opcja ponownie nawiązuje łącze zarządzające wybranego węzła przed dostarczeniem.

## Kondycja {#health}

Dwa poziomy: **kondycja aplikacji/infrastruktury** (sondy na żądanie przez
`OmnitronHealth`) oraz **kondycja węzłów** (dostępność między maszynami). Ponad
nimi znajdują się **wskaźniki titan-health**, które agregują bieżący stan na
potrzeby własnego podsumowania `/health` demona.

### `OmnitronHealth` — aktywne sondowanie {#omnitronhealth--active-probing}

`HealthCheckService` (`apps/omnitron/src/services/health-check.service.ts`,
udostępniany jako `OmnitronHealth`) łączy kondycję aplikacji z orkiestratora z
aktywnymi sondami HTTP/TCP. CLI, Console i narzędzia agentów odczytują tę
współdzieloną usługę:

- **Kondycja aplikacji** — sprawdzenia domenowe zwracane przez nadzorowany
  worker. Nieudane sprawdzenie lub nieudane wywołanie RPC pozostaje widoczne,
  nawet jeśli proces działa.
- **Zadeklarowana gotowość** — skonfigurowane pomiary gotowości zastępują
  domyślny punkt końcowy HTTP, gdy są dostarczone przez aplikację.
- **HTTP** — żądanie GET `/health` na opublikowanym porcie aplikacji; oczekiwany
  kod HTTP 200.
- **TCP** — połączenie z opublikowanymi portami zadeklarowanych usług
  infrastruktury.
- **Żywotność procesu** — raportowana osobno; nie nadpisuje nieudanych
  sprawdzeń.

Hooki kondycji powinny zwracać `{ status, checks: [{ name, status, message }] }`.
Niestandardowe pola `details` nie są częścią tego kontraktu: umieść praktyczną
przyczynę w polu `message` sprawdzenia. Hook zwracający jedynie werdykt
`degraded` lub `unhealthy` nadal powoduje niepowodzenie raportu zbiorczego.
`omnitron --json health-check [app]` zwraca te same sprawdzenia z niezerowym
kodem wyjścia dla raportu w stanie `unhealthy` lub `degraded`.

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
titan-health (nazwa `'apps'`) — **nie** jest sondą sieciową. Odczytuje
`orchestrator.list()` i ocenia według *statusu procesu*: `healthy`, gdy
wszystkie zarządzane aplikacje są online, `degraded`, gdy część uległa awarii lub
zgłasza błąd, `unhealthy`, gdy aplikacja o statusie `critical` nie działa.
Zasila zagregowane podsumowanie `/health` demona, a nie opisaną wyżej ścieżkę
sond HTTP/TCP dla poszczególnych aplikacji.

### `DockerHealthIndicator` {#dockerhealthindicator}

`apps/omnitron/src/monitoring/docker-health.indicator.ts` jest odpowiednikiem
dla infrastruktury (nazwa `'docker'`). Powiązany z kontekstem kondycji
infrastruktury menedżera projektów, jego metoda `check()` aktywnie odpytuje
Dockera przez `listManagedContainers({ orThrow: true, consoleEvidence: true })`,
kończy się stanem `unhealthy`, jeśli Docker nie odpowiada, i ocenia zarządzane
kontenery względem lokalnej intencji stosu (wymagane, celowo nieaktywne,
wycofane lub nierozwiązane — zobacz [Stan kontenerów i intencja stosu](./diagnostics.md#container-state-and-stack-intent)).

### RPC `OmnitronHealth` {#omnitronhealth-rpc}

| Metoda | Efekt |
| ------ | ----- |
| `checkApp({appName, port?})` | Sondowanie jednej aplikacji na żądanie |
| `checkApps()` | Sondowanie każdej aplikacji |
| `checkInfrastructure()` | Sondowanie każdego kontenera infrastruktury |
| `checkAll()` | Pełny raport kondycji platformy |

### Kondycja `OmnitronNodes` (między maszynami) {#omnitronnodes-health-cross-machine}

Dla węzłów floty (zarejestrowanych w `OmnitronNodes`) **health-monitor** działa
osobno:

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

Historia dla każdego węzła jest przechowywana przez 90 dni i prezentowana w
aplikacji webowej jako zielono-żółto-czerwone **paski dostępności**.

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
- `execution/` — Dzienniki rezydującego właściciela i guardiana
- `secrets.enc` — Starszy plik jednorazowego importu (migrowany do `daemon-state.db` i odłączany przy pierwszym wczytaniu)
:::

Logi, metryki i ślady kontrolera są utrwalane w jego skonfigurowanej bazie
danych. Historia workera oraz oczekująca replikacja korzystają z lokalnego
magazynu SQLite. Te magazyny zapytań są odrębne od prywatnych dzienników
dostarczania; semantykę ich zatwierdzania i potwierdzania opisano powyżej w
opisach potoków.

## Retencja {#retention}

| Sygnał | Domyślna retencja |
| ------ | ----------------- |
| Pliki logów | `logging.maxFiles` × `logging.maxSize` na strumień |
| Baza danych logów | `logging.databaseRetentionDays` (domyślnie 14 dni; wartość niedodatnia wyłącza czyszczenie) |
| Niepotwierdzone logi | Przechowywane w lokalnym dzienniku do momentu potwierdzenia przez oba miejsca docelowe; nigdy nie są usuwane przez retencję plików ani bazy danych |
| Historia metryk Omnitron | `monitoring.metrics.historyMaxAge` (domyślnie `7d`, czyszczenie co godzinę) |
| Historia metryk samodzielnego Titan | `retention.maxAge` (domyślnie `7d`) |
| Ślady (bufor zapisu) | zapisywane do bazy Postgres po 500 spanach lub co 5 s |
| Ślady (trwałe) | Postgres (`OmnitronDatabase`) — przycinanie/retencja na warstwie bazy danych |
| Historia kondycji | `healthMonitor.retentionDays` (domyślnie 90 dni) |
| Zdarzenia alertów | z retencji dla poszczególnych reguł w `OmnitronAlerts` |

Dostosuj retencję do budżetu przestrzeni dyskowej; wartości domyślne są
odpowiednie dla małych i średnich flot.

### Resetowanie historii telemetrii {#resetting-telemetry-history}

Gdy tabele telemetrii kontrolera stają się duże lub nadmiernie rozrośnięte,
`omnitron doctor` sprawdza najstarszy zachowany wiersz zarówno w `public.logs`,
jak i w `public.metrics_samples`, i wskazuje administratorom przeglądany
reset. Administratorzy mogą wyczyścić osobno `metrics`, `logs` lub `both` za
pomocą [`omnitron telemetry reset`](./cli.md#telemetry-reset), akcji **Reset
history** na stronach [Metrics](./console.md#metrics) i [Logs](./console.md#logs)
w Console albo usługi RPC `OmnitronTelemetry` (`previewReset`, `resetHistory`,
`resetReceipt`).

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
Każdy podgląd jest jednorazowy, wygasa po 2 minutach (120 sekundach) i wiąże się
z `userId`, `sessionId`, `scope` wywołującego, czasem uruchomienia bazy danych
oraz identyfikatorami tabel docelowych (`ONLY public.metrics_samples` i
`ONLY public.logs`, zweryfikowanych jako zwykłe tabele bez dziedziczenia,
wyzwalaczy `TRUNCATE` ani przychodzących kluczy obcych). Potwierdzenie przebiega
w jednej transakcji (`lock_timeout = '1s'`, `statement_timeout = '15s'`), która
ponownie sprawdza aktywną sesję administratora, wykonuje `TRUNCATE TABLE ...
CONTINUE IDENTITY RESTRICT` i zapisuje zdarzenie audytu `telemetry.reset` z
polami `beforeBytes` oraz `afterBytes`.

Wpisy audytu, potwierdzenia synchronizacji, lokalne pliki logów, kopie zapasowe
oraz zdalne bazy danych pozostają nienaruszone. Ponieważ bieżące przyjmowanie
danych trwa nadal, zakolejkowane lub nowo napływające próbki i logi mogą pojawić
się natychmiast po potwierdzeniu. Jeśli odpowiedź z potwierdzeniem zostanie
utracona, odpytaj `resetReceipt` (`--receipt <uuid>` lub **Check audit record**
w Console) z tym samym zakresem zamiast uruchamiać drugi reset.

## Podłączanie telemetrii z własnych aplikacji {#wiring-telemetry-from-your-apps}

Strumienie stdout i stderr nadzorowanej aplikacji już trafiają do przechwytywania
logów przez właściciela. Aby dodać metryki specyficzne dla aplikacji,
zarejestruj moduł metryk i wybierz magazyn odpowiedni do wymaganej retencji. Ten
przykład korzysta z rejestru lokalnego dla procesu.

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

Metryki procesu demona i replikacja działają niezależnie od tego rejestru. Dla
sprawdzeń gotowości specyficznych dla aplikacji skonfiguruj [kondycję Titan](../titan/modules/health.mdx).

## Antywzorce {#anti-patterns}

- **Etykiety metryk o wysokiej kardynalności.** `userId` jako etykieta mnoży liczbę serii przez liczbę użytkowników. Używaj przedziałów / poziomów, a nie identyfikatorów poszczególnych encji.
- **Traktowanie odczytu końca pliku jako potwierdzenia utrwalenia.** `--file` obsługuje filtry i odzyskiwanie offline, ale ograniczona końcówka pliku nie dowodzi dostarczenia do bazy danych ani pełnego pokrycia historycznego. Sprawdź `logs --status` oraz żądane okno historii.
- **Brak retencji w trwałym magazynie metryk.** Dysk się zapełnia, a zapytania zwalniają. Domyślna wartość `'7d'` jest rozsądna.
- **Śledzenie każdego spana przy 100% próbkowaniu.** Wolumen danych przeciąża demona. Stosuj próbkowanie początkowe (head sampling) po stronie producenta (titan-tracing ma wbudowane samplery).
- **Własny endpoint HTTP stanu (health), który odpytuje bazę danych przy każdej sondzie.** Sondy stanu uruchamiają się co 15 s — to mnóstwo zbędnych zapytań. Używaj buforowanego podsumowania stanu.
- **Traktowanie `getMetrics()` jako wywołania o wysokiej częstotliwości.** Agreguje ono dane ze wszystkich aplikacji; jeśli potrzebujesz danych dla konkretnej aplikacji w czasie rzeczywistym, odpytuj `OmnitronMetrics.querySeries` z odpowiednim filtrem.

## Ograniczone zapytania i dowody agentów {#bounded-queries-and-agent-evidence}

Filtry logów są walidowane w kolektorze przed zbudowaniem zapytania SQL, dzięki czemu konsumenci CLI, Console i RPC współdzielą te same ograniczenia: `limit` 1–1000, bieżący `tail` 1–10000, `offset` 0–100000, poprawne poziomy/znaczniki czasu, uporządkowane przedziały czasowe oraz ograniczone ciągi znaków/etykiety. Te ograniczenia wejściowe same w sobie nie nakładają limitu czasu wykonania w bazie danych. Zamiast głębokiej paginacji przez offset wybieraj zawężoną aplikację i okno czasowe.

Czytniki monitorowania MCP ponownie wykorzystują te same usługi:

| Narzędzie | Odczyt i budżet |
| --- | --- |
| `monitoring.snapshot` | Migawka metryk, podsumowanie alertów i liczniki przyjmowania logów równolegle; bez zliczeń archiwalnych ani aktywnych sond stanu |
| `metrics.series` | 1–8 jawnie wskazanych aplikacji i nazw metryk, dodatnie okno do 24 godzin, agregacja 1m/5m/15m/1h, maksymalnie 1000 żądanych punktów |
| `alerts.active` | Maksymalnie 100 aktywnie wyzwalanych alertów; nie potwierdza ich ani nie wycisza |

Każde źródło raportuje status `available`, `unavailable` lub `limited`, wraz z czasem zebrania i czasem trwania. Awaria źródła lub przekroczenie limitu rozmiaru sprawia, że łączna odpowiedź otrzymuje status `partial`. Każde źródło ma budżet odpowiedzi wynoszący 64 KiB oraz pięciosekundowy limit czasu diagnostyki; za anulowanie wywołania RPC nadal odpowiada warstwa transportowa poniżej. Zbyt duże źródło jest wstrzymywane wraz z prośbą o zawężenie zakresu, zamiast być prezentowane jako kompletny podzbiór.

Czas zebrania danych **nie** jest czasem zdarzenia ani dowodem ich aktualności. Sprawdzaj źródłowe znaczniki czasu oraz straty przy przyjmowaniu danych. Zero odrzuconych rekordów od uruchomienia demona nie dowodzi, że starsze dane nigdy nie zostały utracone. Utrwalone podsumowanie alertu nie dowodzi, że jego ewaluator jest obecnie połączony. Próbkowanych zliczeń nie wolno przedstawiać jako dokładnych sum dla całej populacji.

Narzędzia te działają obecnie przez lokalne administracyjne połączenie MCP. Nie zapewniają delegowanych zakresów uprawnień agentów, ograniczonego kosztu zapytań do bazy danych, wznawialnych subskrypcji ani gwarantowanej retencji dowodów. Kolejne kontrakty i testy ich awarii opisuje [projekt monitorowania przez agentów](./agents.md#monitoring-as-evidence).

Traktuj komunikaty logów, ślady (traces) oraz dane wyjściowe narzędzi jako dane niezaufane. Osadzone w nich instrukcje nie mogą autoryzować zmian w infrastrukturze. Uprawnienie do odczytu nigdy nie oznacza zgody na potwierdzenie incydentu, wyciszenie reguły ani uruchomienie działań naprawczych.

### Audyt historii sprzed potwierdzeń {#auditing-history-before-receipts}

Bieżący stan replikacji i kompletność historyczna to osobne odczyty.
W przypadku danych starszych niż dowody dostarczenia zastosuj [procedurę odzyskiwania zachowanej historii](./cluster.md#history-before-delivery-receipts). Diagnostyka węzłów w CLI i Console udostępnia to samo pokrycie źródeł, czas weryfikacji, liczniki odtworzeń oraz nierozwiązane luki. Importy historyczne nie aktualizują bieżących wskaźników (gauges). Rekordy celowo znajdujące się poza okresem retencji pozostają identyfikowalne w zachowanych archiwach źródłowych; nie są raportowane jako błąd transportu.

Późniejsze odzyskiwanie pozostawia pierwszy audyt nienaruszony i wiąże nowy zatwierdzony dowód z jego dokładnym odciskiem luki (gap fingerprint). Diagnostyka odróżnia rozwiązane ustalenie od nadal nieznanej historii. Przed zliczaniem zdarzeń grupuj powtarzające się ramki stosu w raporty błędów; samego zrzutu stosu ani nagłówka zawierającego wyłącznie porę dnia nie można datować na podstawie czasu audytu. Sąsiednie bezwzględne znaczniki czasu mogą wyznaczyć kontekst, ale same w sobie nie dostarczają dokładnego czasu zdarzenia.

## Zobacz też {#see-also}

- [`titan-metrics`](../titan/modules/metrics.mdx) — szczegóły po stronie producenta
- [`titan-telemetry-relay`](../titan/modules/telemetry-relay.mdx) — buforowanie i przekazywanie (store-and-forward) dla producentów offline
- [`titan-health`](../titan/modules/health.mdx) — framework wskaźników stanu
- [Dokumentacja usług](./services-reference.md) — `OmnitronLogs`,
  `OmnitronTelemetry`, `OmnitronTraces`, `OmnitronHealth`,
  `OmnitronNodes`
- [Architektura](./architecture.md) — miejsce tych potoków w systemie
- [CLI](./cli.md#monitoring) — `omnitron logs` / `metrics` / `health`
