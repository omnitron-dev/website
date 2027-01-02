---
sidebar_position: 4
id: "pl/omnitron/daemon"
slug: "/pl/docs/omnitron/daemon"
title: "Demon"
description: "Długo działający proces nadzorczy — jego cykl życia, stan oraz interfejs RPC."
locale: "pl"
canonicalId: "omnitron/daemon"
canonicalSha256: "a21a76ec61fea635"
---

# Demon {#daemon}

Backend obsługuje CLI, Console oraz sieć mesh. W domyślnym trybie sprzężonym jest on również właścicielem procesów aplikacji. Opcjonalne wykonanie rezydentne utrzymuje te procesy w osobnym właścicielu, dzięki czemu backend można wymienić bez ich ponownego uruchamiania. Informacje o początkowym oknie serwisowym, obsługiwanych środowiskach, walidacji artefaktów oraz odzyskiwaniu zawiera opis [wymiany backendu](./backend-handoff.md).

Poniższy cykl życia opisuje tryb sprzężony. W trybie rezydentnym wycofanie backendu zachowuje właściciela; jawne zamknięcie nadal zatrzymuje aplikacje.

Zweryfikowano względem `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — główna klasa demona
- `daemon.rpc-service.ts` — usługa udostępniana przez Netron
- `daemon.module.ts` — konfiguracja modułu Titan
- `daemon-client.ts` — typowany klient RPC (używany przez CLI)
- `daemon-entry.ts` — samodzielny punkt wejścia
- `daemon-scheduler.ts` — harmonogram zadań okresowych
- `pid-manager.ts` — blokada pliku PID i kontrola aktywności
- `daemon-state-store.service.ts` — transakcyjny magazyn stanu w SQLite
- `state-store.ts` — migawki aplikacji i intencja wykonania
- `execution-owner.ts` — niezależny właściciel aplikacji
- `backend-supervisor.ts` — nadzorca backendu
- `backend-upgrade.ts` — walidowane przekazanie backendu
:::

## Cykl życia {#lifecycle}

```mermaid
sequenceDiagram
  participant Init as omnitron up
  participant PM as PID manager
  participant SS as State store
  participant N as Netron bus
  participant SVC as RPC services
  participant Orch as Orchestrator
  participant Apps

  Init->>PM: acquire ~/.omnitron/daemon.pid
  alt lock held by live process
    PM-->>Init: error — already running
    Init->>Init: exit 1
  end
  Init->>SS: open durable state and project registry
  Init->>Init: register cleanup before signal handlers
  Init->>N: bind Unix socket + [TCP / HTTP]
  Init->>SVC: register all services
  Init->>Orch: read registered projects and enabled stacks
  loop per enabled stack
    Orch->>Apps: resume selected release or development configuration
  end
  Init-->>Init: ready
  Note over Init: serve indefinitely
  Note over Init: SIGTERM
  Init->>Init: cancel remaining startup steps, join in-flight work
  Init->>Orch: stopAll (coupled mode)
  Init->>SS: persist final state
  Init->>PM: release lock
  Init->>Init: exit 0
```

## Uruchamianie i diagnostyka węzłów {#startup-and-node-diagnostics}

Węzeł główny (master) przygotowuje swoją bazę danych płaszczyzny sterowania, zanim Titan zachłannie zainicjalizuje dostawców. CLI na pierwszym planie, odłączone CLI oraz natywny nadzór współdzielą tę ścieżkę. Skonfigurowana zmienna `OMNITRON_DATABASE_URL` wykorzystuje wskazaną bazę danych bez tworzenia lokalnego kontenera PostgreSQL. Flaga `--no-infra` pomija udostępnianie przez Dockera, ale nadal inicjalizuje schemat węzła głównego za pomocą współdzielonego mechanizmu migracji Kysera. Węzeł podrzędny (slave) zachowuje swój cykl życia SQLite i nie łączy się z PostgreSQL.

Podczas przekazania backendu etap ten jedynie weryfikuje zgodność schematu; nie wykonuje udostępniania ani migracji. Błędy bazy danych lub migracji zatrzymują uruchamianie przed przejęciem rezydentnego właściciela i opublikowaniem nasłuchiwaczy, zachowując konkretną przyczynę w diagnostyce startowej. Zmiany schematu należy przygotować przed wymianą backendu.

Polecenie `omnitron up` uruchamia odłączonego demona i zwalnia referencje pętli zdarzeń zarówno procesu potomnego, jak i IPC. CLI kończy działanie po sprawdzeniu gotowości, podczas gdy demon nadal działa. Strumień stderr z uruchamiania jest dopisywany do dziennika startowego zgłaszanego przez polecenie, w tym błędy występujące przed udostępnieniem RPC.

Dla wszystkich zarejestrowanych węzłów API Nodes udostępnia metody `getNodeDaemonStatus`, `getNodeDaemonHealth` oraz `getNodeDaemonMetrics`. Żądania lokalne korzystają z tych samych czytników działającego demona co CLI, natomiast żądania zdalne przechodzą przez uwierzytelnioną sieć mesh. Wartość `reachable: false` zawiera przyczynę błędu i brak odpowiedzi. Nie stanowi ona oceny kondycji, a błąd zdalny nigdy nie przełącza się awaryjnie na dane węzła lokalnego.

### Zamykanie podczas uruchamiania {#shutdown-during-startup}

Demon rejestruje procedury czyszczenia, zanim Titan zainstaluje własne procedury obsługi sygnałów. Jeśli podczas uruchamiania dotrze sygnał `SIGTERM` lub `SIGINT`, demon przestaje rozpoczynać nowe fazy startowe oraz włączone stosy. Pierwsze zadanie zamykania w Titan oczekuje na zakończenie bieżącej operacji startowej oraz każdego będącego w toku uruchomienia lub restartu monitora kondycji, zanim czyszczenie zamknie ich zasoby. Nadal obowiązuje dotychczasowy limit czasu zamykania Titan: operacja, która nie może się zakończyć, jest zgłaszana jako błąd zamykania, a nie pomyślne czyszczenie.

Przerwane uruchamianie nie ogłasza zdarzenia `daemon.started` ani gotowości backendu zastępczego. Diagnostyka startowa pozostaje błędem, jeśli w czasie oczekiwania na zamknięcie faktyczna operacja zakończyła się niepowodzeniem. Aplikacje rezydentnego właściciela działają dalej, gdy kończy się wyłącznie jego backend; jawne `omnitron down` nadal zleca zamknięcie aplikacji. Monitorowanie pętli zdarzeń oraz procedura obsługi sygnału przeładowania są zwalniane wraz z backendem.

## Menedżer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Zarządza plikiem blokady demona `~/.omnitron/daemon.pid`. Zakres odpowiedzialności:

- **Przejęcie** przy starcie: zapis `process.pid` do pliku w trybie wyłącznego otwarcia. Jeśli plik istnieje, a zapisany w nim PID nadal działa, działanie jest przerywane.
- **Weryfikacja sygnatury.** Plik PID zapisuje `${process.pid}\n${process.argv[1]}\n` (PID oraz ścieżkę skryptu punktu wejścia, `PidManager.currentSignature()`). Przed wysłaniem sygnału do działającego procesu (`SIGTERM`/`SIGKILL`) `PidManager` weryfikuje jego bieżący czas życia w systemie operacyjnym (`readProcessLifetime(pid)`), dzięki czemu sygnał nigdy nie zostanie omyłkowo wysłany do ponownie wykorzystanego PID.
- **Czyszczenie na żądanie.** `cleanupStale(socketPath)` sprawdza na żądanie aktywność procesu i osiągalność gniazda (na przykład podczas `omnitron up` i `awaitExit`) oraz odzyskuje blokadę, jeśli poprzedni właściciel uległ awarii bez jej zwolnienia.
- **Zwolnienie** przy `SIGTERM` / `SIGINT` / normalnym zakończeniu.

Gdy `omnitron up` zgłasza „daemon already running”, zadziałało właśnie to sprawdzenie.

## Magazyn stanu — `state-store.ts` {#state-store--state-storets}

Utrwala intencję demona w wierszu klucz/wartość **opartym na SQLite** (`DaemonStateStore`, klucz `state_kv` o nazwie `orchestrator:persisted-state`), współlokowanym z pozostałymi warstwami stanu demona (blokada PID, rejestr projektów, rejestr węzłów, indeks kopii zapasowych). Transakcje SQLite w trybie WAL eliminują ryzyko częściowego zapisu, przed którym chroniła starsza technika oparta na `fsync` i atomowej zmianie nazwy pliku JSON. Zapisy są szeregowane przez wewnętrzny łańcuch obietnic, więc kolejne wywołania `save()` nigdy się nie przeplatają; wywołujący korzystają z synchronicznego API, a właściwy zapis jest oczekiwany w tle.

Każdy utrwalony wpis aplikacji rejestruje `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` oraz `port`:

| Tryb        | Kiedy                                                                    | Układ                                                          |
| ----------- | ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `classic`   | Aplikacja została uruchomiona przez klasyczny launcher (pojedynczy fork) | Jeden PID + status na aplikację                                |
| `bootstrap` | Aplikację uruchomiono za pośrednictwem nadzorcy PM (na każdy proces)     | PID + status na każdy proces, aplikacja nadrzędna agreguje     |

**Starsza migracja.** Przy pierwszym uruchomieniu kodu opartego na SQLite, jeśli istnieje stary plik `~/.omnitron/state.json`, jest on jednorazowo odczytywany, migrowany do wiersza SQLite i usuwany. Później plik JSON nigdy już się nie pojawia.

Stan jest utrwalany przy każdym przejściu statusu (uruchomienie, zatrzymanie, awaria, restart). Awaria samego demona pozostawia wiersz w spójnym stanie — przy kolejnym uruchomieniu demon odtwarza stan i ponownie uruchamia wszystko, co wcześniej działało.

### Uprawnienia plików i blokady SQLite {#file-permissions-and-sqlite-locks}

Stan, certyfikaty odzyskiwania oraz dziennik logów używają w systemach POSIX katalogów dostępnych wyłącznie dla właściciela (`0700`) i takich samych plików (`0600`). Sprawdzenia uprawnień na otwartej bazie SQLite odczytują metadane bez otwierania ani zamykania kolejnego deskryptora. Zamknięcie dowolnego deskryptora dla tego samego i-węzła może anulować blokady SQLite procesu, także wtedy, gdy deskryptor został otwarty wyłącznie w celu zaostrzenia uprawnień ([wytyczne dotyczące blokad SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jeśli istniejące uprawnienia wymagają naprawy, Omnitron wykonuje operację bez podążania za dowiązaniami i z kontrolą właściciela w osobnym, krótkotrwałym procesie Node, a następnie weryfikuje wynik. Bazy danych, które już są prywatne, nie wymagają procesu potomnego. Dowiązania symboliczne oraz dodatkowe dowiązania twarde są odrzucane. Równoważna ochrona w systemie Windows zależy od list ACL systemu operacyjnego; tryby POSIX nie ustanawiają kontroli dostępu w Windows.

Dla działających baz danych należy używać interfejsu API kopii zapasowych online w SQLite. Nie należy kopiować, zastępować ani usuwać plików WAL/SHM działającej bazy danych. Status odzyskiwania utrzymywany w pamięci nie jest wystarczającym dowodem do aktywacji: przejścia schematu wymagają aktualnego, trwale odczytywalnego certyfikatu identyfikującego działający backend oraz właściciela. Polecenie `pnpm --filter @omnitron-dev/omnitron test:private-storage` sprawdza wykluczanie zapisujących między procesami, wielokrotnych czytelników, widoczność zatwierdzonych zmian oraz uprawnienia plików względem skompilowanego środowiska uruchomieniowego; kompilacja CI uruchamia je przed zaakceptowaniem zmian. Zaufane harmonogramy wsadowe korzystające z [`openStorageJournal`](./infrastructure.md#trusted-storage-jobs) stosują te same niezmienniki pojedynczego dowiązania `0700`/`0600` oraz tryb defensywny SQLite (`enableDefensive`).

## Harmonogram demona — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Niewielki zestaw zadań okresowych rejestrowanych w `titan-scheduler` i powiązanych z cyklem życia demona. Funkcja `registerDaemonJobs()` podłącza:

| Zadanie              | Częstotliwość                                      | Uwagi                                        |
| -------------------- | -------------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (domyślnie 5 s)      | Odpytuje stan aplikacji i zapisuje przez `titan-metrics` (na zarządzanych węzłach głównych z wirtualnymi `storageRoots`, bramkowane przez [`ControllerMetricsStorage`](./observability.md#virtual-host-reserve-protection)) |
| `log-rotation`       | 60 s                                               | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                              | Tylko węzeł główny (wymaga usługi uwierzytelniania / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (domyślnie 15 s) | Węzeł główny i podrzędny (uruchamia się natychmiast przy przyjęciu, a następnie co `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko węzeł główny (wymaga PG)               |

Zadania przeznaczone wyłącznie dla węzła głównego są pomijane w samodzielnej konfiguracji jednowęzłowej, gdzie usługi uwierzytelniania, alertów ani floty nie są podłączone.

## Konfiguracja demona {#daemon-configuration}

Własna konfiguracja demona (nie konfiguracja projektu ani ekosystemu) znajduje się w obiekcie `DEFAULT_DAEMON_CONFIG` — większość operatorów nigdy jej nie modyfikuje. Wartości:

| Pole                                 | Wartość domyślna                                |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                       |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                         |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (aktywny magazyn sekretów w bazie SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (starsza ścieżka importu)  |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (historia czasu działania)                 |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h na segment paska)            |

Możesz je nadpisać flagami CLI polecenia `omnitron up` lub w pliku konfiguracyjnym demona (opcja zaawansowana — nie jest częścią konfiguracji ekosystemu projektu).

### Limity żądań konsoli {#console-request-limits}

Demon współdzieli jeden limiter Netron dla HTTP i WebSocket. Skonfiguruj `requestRateLimit` w ustawieniach demona. Domyślne wartości to 3000 żądań na klienta oraz 6000 łącznie w 60-sekundowym oknie. Zmiana transportu lub otwarcie kolejnej karty zużywa ten sam przydział. Starsze ustawienie `httpRateLimit` obejmuje oba punkty nasłuchu. Jeśli zdefiniowano oba ustawienia, pierwszeństwo ma `requestRateLimit`.

Brama konsoli nadpisuje nagłówki `X-Forwarded-For` i `X-Real-IP` w protokołach HTTP i WebSocket. Przy domyślnym ustawieniu `trustProxy: false` klienci za tym samym serwerem proxy współdzielą przydział przypisany do jego adresu gniazda. Ustaw `trustProxy: true` tylko wtedy, gdy dostęp do nadrzędnych punktów nasłuchu jest ograniczony wyłącznie do tego zaufanego proxy. Lokalne administracyjne gniazdo Unix ma własną granicę dostępu na poziomie systemu operacyjnego. [Budżety żądań Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Interfejs RPC — usługa `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Demon rejestruje `@Service({ name: 'OmnitronDaemon' })` na magistrali Netron. Zweryfikowano w [`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.47/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Demon sprawdza następujące role dla każdego żądania.

| Rola         | Uprawnieni                           | Metody                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Odczyt płaszczyzny sterowania | `viewer`, `operator`, `admin`, uwierzytelniona rola `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operacje płaszczyzny sterowania | `operator`, `admin`, uwierzytelniona rola `service_role` | `getEnv` (zamaskowane wartości), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | tylko `admin`                        | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonymous    | każdy z dostępem do gniazda          | `ping` (allowAnonymous) |

### Metody według przeznaczenia {#methods-by-intent}

#### Cykl życia aplikacji (`operator`) {#app-lifecycle-operator}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `startApp({ name })`                                            | `ProcessInfoDto`                 |
| `startAll()`                                                    | `ProcessInfoDto[]`               |
| `stopApp({ name, force?, timeout? })`                           | `{ success: boolean }`           |
| `stopAll({ force? })`                                           | `{ count: number }`              |
| `restartApp({ name })`                                          | `ProcessInfoDto`                 |
| `restartAfterChange({ name, generation, definitionRevision })`   | `SourceRefreshReceipt`           |
| `restartAll()`                                                  | `ProcessInfoDto[]`               |
| `reloadApp({ name })`                                           | `ProcessInfoDto`                 |
| `scale({ name, process, instances })`                           | `ProcessInfoDto`                 |

`scale` wymaga jawnie zadeklarowanego procesu puli oraz dodatniej bezpiecznej liczby całkowitej.
Zwraca istniejący obiekt `ProcessInfoDto`; odczytaj `processes`, aby sprawdzić
zaobserwowane `instances` wybranej puli oraz niezmienione `declaredInstances`. Zmiana rozmiaru
obowiązuje do czasu restartu i pozostawia włączone automatyczne skalowanie. Właściciel egzekwuje
skonfigurowane granice puli i musi ogłaszać `processPoolResize@1`; starszy właściciel
odrzuca żądanie przed wprowadzeniem zmian. Ta opcjonalna funkcja nie blokuje aktualizacji
backendu, gdy właściciel pozostaje bez zmian.

`restartAfterChange` to automatyczna operacja odświeżania źródeł używana przez tryb
obserwacji SDK. Podaj kanoniczną nazwę aplikacji, generację oraz rewizję deklaracji
zaobserwowane w `getWatchStatus()`. Właściciel wykonania musi ogłaszać
`sourceRefresh@1`; przed restartem odrzuca nieaktualne powiązania, wyłączoną obserwację
oraz aplikacje przypięte do wydania. Odpowiedzią jest dokładne potwierdzenie
`SourceRefreshReceipt` właściciela: `{ process, source }`. Pole `process` potwierdza
nową generację w stanie online; pole `source` zawiera tę samą generację wraz z `name`,
`directory` i `definitionRevision`. Późniejszy odczyt inwentarza nie może zastępować
tego potwierdzenia. Samo udane zbudowanie nie dowodzi, że aplikacja załadowała nową
wersję. Sondy stanu aplikacji pozostają oddzielone od potwierdzenia odświeżenia.

#### Inspekcja (`viewer`) {#inspection-viewer}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto` (wpisy dla poszczególnych aplikacji zawierają opcjonalne pole `observedAt`) |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Dowody zainstalowanych artefaktów dla każdej aplikacji |
| `getDependencyGraph({ name })`                                  | Obiekt grafu                     |
| `inspectSourceWatch({ name })` | Bieżąca obserwacja źródeł aplikacji i ostatnie potwierdzenie właściciela |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspekcja właściciela i środowiska {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` zwraca
czysty znacznik kompilacji zaobserwowanego właściciela. Węzeł sprawdza aktywną dzierżawę
kontrolera. W przypadku starszego właściciela weryfikuje nadzorowany proces oraz
zapieczętowane środowisko uruchomieniowe przed ponownym sprawdzeniem dzierżawy. Zwykłe
odpytywanie o status nie wykonuje skanowania dysku.
Zobacz [dopuszczanie wydań aplikacji](./releases.md#build-and-inspect).

`getEnv({ name })` zwraca zamaskowane wartości zmiennych środowiskowych. `revealEnv({ name })`
wymaga uprawnień administratora i ujawnia jawne wartości dopiero po potwierdzeniu zapisu
przez bazę audytową. Węzeł bez magazynu audytu nadal może zwracać zamaskowane wartości.

#### Sterowanie obserwacją (`operator`) {#watch-control-operator}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Wstrzymuje obserwację jednej aplikacji i zwraca jej potwierdzenie |
| `resumeSourceWatch` | Przywraca rejestrację wskazaną przez to potwierdzenie |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administracja (`admin`) {#admin-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Sygnał życia (anonymous) {#heartbeat-anonymous}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Mechanika RPC (`admin`) {#rpc-plumbing-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (cokolwiek zwróci wywołana metoda) |

`exec` to metoda, przez którą przechodzi polecenie `omnitron exec api users findById u_42`.
Wymaga ona **uprawnień administratora** — wywoływanie dowolnych metod w zarządzanej
aplikacji jest operacją uprzywilejowaną.

## Przepływ uwierzytelniania {#auth-flow}

Uwierzytelnianie jest celowo rozdzielone między transporty:

```mermaid
flowchart LR
  CLI[CLI command]
  Webapp[Webapp]
  Remote[Remote daemon]

  CLI -- Unix socket<br/>OS-level identity --> AuthBypass[implicit admin]
  Webapp -- HTTP + JWT --> JWT
  Remote -- TCP + JWT --> JWT

  JWT[Verify JWT<br/>read roles]
  JWT --> RoleCheck{Role enough<br/>for method?}
  RoleCheck -- yes --> Invoke[Run method]
  RoleCheck -- no --> Reject[403 / FORBIDDEN]
```

Pominięcie uwierzytelniania dla gniazda Unix jest **celowe**: tryb pliku `0o600`
oznacza, że otworzyć je może wyłącznie UID demona. Jeśli system operacyjny ufa Ci na tyle,
by pozwolić na zapis do gniazda, demon ufa żądaniu. TCP i HTTP zawsze wymagają tokenu JWT.

## Klient demona — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operatora udostępnia typowanego klienta lokalnego poprzez
`@omnitron-dev/omnitron/operations`. Łączy się on z gniazdem Unix właściciela
demona i ma takie same uprawnienia jak lokalne CLI. Używaj go wyłącznie na hoście
operatora, nigdy w kodzie przeglądarkowym.

```typescript
import { createDaemonClient } from '@omnitron-dev/omnitron/operations';

const client = createDaemonClient();
try {
  await client.ping();
  await client.startApp({ name: 'api' });
  const metrics = await client.getMetrics({ name: 'api' });
  console.log(metrics);
} finally {
  await client.disconnect();
}
```

Lokalni klienci oraz klienci TCP dla floty współdzielą obsługę cyklu życia połączenia.
Równoległe wywołania dzielą jedną próbę nawiązania połączenia; zachowane uchwyty usług
ponownie łączą się po wymianie backendu. Nawiązywanie połączenia, osiągalność oraz
zrywanie mają osobne limity czasowe. Utracona odpowiedź w trakcie przesyłania odrzuca
wywołanie bez jego ponawiania.
`@omnitron-dev/omnitron/operations` eksportuje również `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` oraz
`verifyLocalAssets` (`LocalAssetProof`) na potrzeby automatyzacji hosta,
weryfikacji zasobów statycznych i sprawdzania możliwości środowiska. Zapoznaj się z sekcją
[długo działający klienci RPC](./backend-handoff.md#long-lived-rpc-clients) przed
aktualizacją aplikacji, która utrzymuje klienta pomiędzy wymianami backendu.

## Automatyczny restart i backoff {#auto-restart-and-backoff}

Aplikacje dziedziczą ustawienia `supervision` ekosystemu. Dla pojedynczej aplikacji
możesz je nadpisać za pomocą `apps[].restartPolicy`. Domyślnie w przesuwnym oknie
60-sekundowym może rozpocząć się maksymalnie pięć automatycznych restartów. Pierwsza
ponowna próba czeka 1 s. Kolejne próby w tym samym oknie stosują wykładniczy backoff
do 30 s.
Ustaw `maxRestarts: 0` lub `enabled: false` w polityce restartów aplikacji, aby
wyłączyć automatyczne ponawianie.

Jeśli klasyczny skrypt wyczerpie limit ponownych prób i ponownie ulegnie awarii,
właściciel oznacza go jako `crashed`, emituje zdarzenie `app:escalated` i czeka
dziesięć minut przed kolejną próbą z nowym budżetem. W przypadku procesów potomnych
nadzorowanych przez Titan wyczerpanie budżetu kończy automatyczne przywracanie danego
procesu potomnego. Awaria krytycznego procesu potomnego jest eskalowana do jego nadzorcy.

Użyj `omnitron stop <app>` podczas backoffu lub okresu wyciszenia, aby anulować
oczekujące uruchomienie. Aplikacja pozostaje zatrzymana do czasu zgłoszenia nowego
uruchomienia. Gdy wszystko będzie gotowe, wykonaj `omnitron start <app>`. Dla
zatrzymanego stosu użyj `omnitron stack start <project> <stack>`, aby przywrócić
wszystkie jego aplikacje jednocześnie.

## Scenariusze awarii {#failure-scenarios}

| Scenariusz                                                        | Zachowanie demona                                                                 |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Klasyczna aplikacja kończy działanie podczas żądanego zatrzymania | Oznacza aplikację jako zatrzymaną                                                 |
| Klasyczna aplikacja kończy działanie nieoczekiwanie               | Rejestruje zakończenie i stosuje skonfigurowaną politykę restartów                |
| Proces potomny zawiesza się (brak sygnału heartbeat)              | Sonda kondycji zawodzi; restart po upływie okresu karencji                        |
| Sam demon ulega awarii                                            | systemd / launchd uruchamia go ponownie; utrwalony stan SQLite zostaje odtworzony |
| PID z pliku blokady żyje, ale demon się zawiesił                  | `omnitron kill` wymusza usunięcie blokady                                         |
| Wyścig dwóch wywołań `omnitron up`                                | Drugie przegrywa rywalizację o blokadę PID i kończy działanie z błędem            |
| Błąd pamięci masowej podczas utrwalania stanu                     | Loguje na poziomie error; stan w pamięci działa dalej; kolejny zapis ponawia próbę |
| Pełny dysk                                                        | Utrwalanie stanu i logi kończą się jawnym błędem                                  |
| Podział klastra (cluster.enabled)                                 | Odseparowany kontroler traci uprawnienia dzierżawy PostgreSQL i degraduje się do roli obserwatora (follower); workery odrzucają operacje bez izolacji (unfenced) lub ze starą epoką (zobacz [Przełączanie awaryjne klastra](./cluster.md#connectivity-loss-and-database-failover)) |

## Podręcznik operacyjny {#operating-runbook}

| Cel                                                 | Polecenie                                                                               |
| --------------------------------------------------- | --------------------------------------------------------------------------------------- |
| Czy demon działa?                                   | `omnitron ping`                                                                         |
| Co działa w tej chwili?                             | `omnitron status` / `omnitron --json status`                                            |
| Wymuszenie wyłączenia                               | `omnitron down` (łagodne) lub `omnitron kill` (wymuszone)                               |
| Zastosowanie zmienionej polityki uruchamiania demona | Przygotuj i zweryfikuj [wymianę backendu](./backend-handoff.md) albo zaplanuj restart |
| Sprawdzenie właściciela blokady                     | `cat ~/.omnitron/daemon.pid`                                                            |
| Inspekcja stanu wymiany i odtwarzania               | `omnitron backend status`                                                               |

Nie usuwaj pliku `daemon-state.db`, aby zresetować proces: przechowuje on rejestracje
projektów i węzłów, zaszyfrowany magazyn sekretów (`state_kv`), intencję wykonania oraz
indeks kopii zapasowych (starszy plik `secrets.enc` jest importowany do `daemon-state.db`
i usuwany przy pierwszym załadowaniu). Odtwarzaj te magazyny wyłącznie ze zweryfikowanej
kopii zapasowej wraz z zatwierdzonym planem utraty danych i wycofania zmian. Do zmian
w procesach używaj standardowych poleceń cyklu życia aplikacji i stosów.

## Antywzorce {#anti-patterns}

- **Ręczne edytowanie bazy danych stanu demona.** Utrwalony stan znajduje się
  w bazie SQLite (`~/.omnitron/data/daemon-state.db`), a nie w pliku JSON
  przeznaczonym do ręcznej edycji. Schemat może ewoluować; bezpośrednia ingerencja
  grozi uszkodzeniem kolejnego restartu. Do wprowadzania zmian stanu używaj CLI.
- **Uruchamianie dwóch demonów względem tego samego katalogu `~/.omnitron/`.** Będą
  one rywalizować o blokadę. Wiele demonów wymaga osobnych katalogów domowych.
- **Wystawianie portu TCP bez sekretu JWT.** Każdy, kto połączy się z tym portem,
  może co najmniej przeglądać stan, a przy domyślnych rolach także wykonywać operacje
  i administrować. Skonfiguruj uwierzytelnianie przed otwarciem portu `9700`.
- **Traktowanie `kill` jako rutynowego działania.** Wymuszone zabicie pomija
  łagodne zamykanie — oczekujące logi mogą zostać utracone, a procesy potomne mogą
  zostać przepięte pod `init`. Najpierw używaj `down`.
- **Usuwanie pliku blokady, gdy demon działa.** Powoduje niespójny stan, w którym
  następnie mogą uruchomić się dwa demony równocześnie.

## Aktualizacja środowiska uruchomieniowego ze źródeł {#updating-a-source-runtime}

W trybie sprzężonym demon bezpośrednio nadzoruje procesy aplikacji. Jego wymiana
wymaga kontrolowanego okna serwisowego. Rezydentny właściciel potrafi utrzymać
działające aplikacje pomiędzy aktualizacjami backendu. Sprawdź zgłaszany tryb
wykonania przed wyborem [procedury przekazania](./backend-handoff.md).

1. Zapisz aktywną kompilację, włączone stosy, stany aplikacji oraz identyfikatory
   procesów na węzłach zdalnych. Zachowaj konfigurację demona, bazę kont, rejestr
   projektów, zależności uruchomieniowe oraz kompilacje potrzebne do wycofania zmian.
   Zachowaj wolumeny danych trwałych oraz dotychczasowe rejestracje eksperymentów.
2. Zbuduj i zweryfikuj docelową rewizję osobno. Użyj dokładnej wersji
   `packageManager` z repozytorium i przetestuj zależności natywne za pomocą pliku
   wykonywalnego Node używanego przez zainstalowaną usługę. Utrzymuj menedżer pakietów
   w trwałej ścieżce dostępnej dla tej usługi.
3. Wyładuj nadzorcę systemu operacyjnego przed podmianą obserwowanego katalogu
   roboczego. Poczekaj na zatrzymanie posiadanych procesów aplikacji. Wykonaj
   fast-forward czystych kopii roboczych i zainstaluj zależności ze zweryfikowanych
   plików blokady; zachowaj inne gałęzie oraz lokalną konfigurację.
4. Zainstaluj adapter każdej aplikacji źródłowej oraz Titan z jej zamrożonego pliku
   blokady. Muszą one rozwiązywać ten sam fizyczny pakiet Titan. Demon może korzystać
   z własnego SDK. Podczas aktualizacji starszej instalacji sprawdź możliwości
   aktywnego właściciela. Opublikowane wdrożenia używają swoich przypiętych artefaktów
   frameworka.
5. Zbuduj demona i Console z tej samej rewizji, a następnie przywróć nadzór systemu
   operacyjnego. Porównaj każdy włączony stos i jego procesy potomne z zapisanym
   stanem bazowym. Fakt, że demon odpowiada, nie oznacza jeszcze, że jego aplikacje
   zakończyły uruchamianie.
6. Przeładuj Console i zweryfikuj [kontrolę dostępu](./access.md),
   [tożsamość hosta SSH i sesje](./terminal.md), kondycję aplikacji oraz wpisy
   audytowe. Potwierdź, że procesy na węzłach zdalnych pozostały niezmienione w przypadku
   aktualizacji lokalnej.

Pozostaw niezmienne manifesty eksperymentów nienaruszone, gdy zapisane w nich drzewa
pakietów są niedostępne. Odtwórz pierwotne środowisko albo utwórz odrębną rejestrację
eksperymentu; zmiana dawnych skrótów unieważniłaby jego powtarzalność.


### Przekazanie wykonania: granica architektoniczna {#execution-handoff-architecture-boundary}

W trybie sprzężonym demon sterujący jest właścicielem nadzorców Titan PM, kanałów
IPC typu fork, wątków roboczych oraz routingu aplikacji. Workery typu fork kończą
działanie po rozłączeniu procesu nadrzędnego; mechanizm parent-death watchdog oraz
cold-start janitor egzekwują tę własność. Samo wyłączenie `stopAll` lub ponowne
użycie numerów PID spowodowałoby utratę workerów działających w procesie albo powstanie
niezarządzanych procesów.

W trybie rezydentnym osobno nadzorowany właściciel wykonania wykorzystuje Titan PM,
aby obsługiwać procesy aplikacji, wątki, politykę restartów, przechwytywanie logów,
metryki oraz rejestr procesów potomnych pomiędzy wymianami backendu. Omnitron
zachowuje orkiestrację projektów oraz RBAC, komunikując się przez uwierzytelnione,
lokalne wywołania Netron RPC. Przed podłączeniem kontrolera należy zweryfikować prywatne
gniazdo oraz trwałą tożsamość hosta; samo istnienie PID nie stanowi dowodu tożsamości.

Przekazanie własności wymaga monotonicznej epoki izolującej (fencing epoch) oraz
jednego aktywnego zapisującego. Przygotuj nowy kontroler, uzgodnij jego pożądaną
konfigurację z rzeczywistym rejestrem hosta, a następnie atomowo przekaż dzierżawę
zapisującego. Polecenia przenoszą epokę oraz tożsamość operacji; host odrzuca starych
zapisujących i deduplikuje ponowne próby. Awaria kontrolera pozostawia trwające zadania
pod nadzorem, podczas gdy nowe mutacje zostają wstrzymane do czasu ponownej weryfikacji
autoryzacji i własności. Telemetria dysponuje ograniczonym, obserwowalnym buforem
i wznawia przesyłanie z potwierdzeniami zamiast cichej utraty danych.

Skorzystaj z [procedury przekazania backendu](./backend-handoff.md), aby sprawdzić
możliwości, przygotować kandydata, przełączyć kontrolery i zweryfikować wycofanie
zmian. Migracja istniejących workerów sprzężonych wymaga jednego kontrolowanego
restartu; wyłącznie workery należące już do hosta wykonania mogą przetrwać późniejsze
aktualizacje demona sterującego. Niezmienne środowiska uruchomieniowe aplikacji oraz
rejestracje eksperymentów muszą pozostać oddzielone od aktualizacji kontrolera.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — gdzie demon wpisuje się w
  szerszy obraz systemu
- [Orkiestrator](./orchestrator.md) — komponent, któremu demon przekazuje aplikacje
- [Dokumentacja usług](./services-reference.md) — wszystkie 35 usług RPC demona (36 wliczając zaimportowane `Health`, plus lokalne dla hosta `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — każde polecenie komunikujące się z tym demonem
