---
sidebar_position: 4
id: "pl/omnitron/daemon"
slug: "/pl/docs/omnitron/daemon"
title: "Demon"
description: "Długo działający proces nadzorujący — jego cykl życia, stan oraz interfejs RPC."
locale: "pl"
canonicalId: "omnitron/daemon"
canonicalSha256: "3668e8ff6a657443"
---

# Demon {#daemon}

Backend obsługuje interfejs CLI, usługę Console oraz sieć mesh. W domyślnym
trybie sprzężonym (coupled) jest on również właścicielem procesów aplikacji.
Opcjonalny tryb rezydentny (resident) utrzymuje te procesy w osobnym procesie
właściciela, dzięki czemu backend można wymienić bez ich restartowania.
Zobacz [wymianę backendu](./backend-handoff.md), aby zapoznać się z początkowym
oknem serwisowym, obsługiwanymi środowiskami, walidacją artefaktów oraz
odzyskiwaniem po awarii.

Poniższy opis cyklu życia dotyczy trybu sprzężonego. W trybie rezydentnym
wycofanie backendu zachowuje proces właściciela; jawne zamknięcie systemu nadal
zatrzymuje aplikacje.

Zweryfikowano na podstawie `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — główna klasa demona
- `daemon.rpc-service.ts` — usługa udostępniana dla Netron
- `daemon.module.ts` — konfiguracja modułu Titan
- `daemon-client.ts` — typowany klient RPC (używany przez CLI)
- `daemon-entry.ts` — samodzielny punkt wejścia
- `daemon-scheduler.ts` — harmonogram zadań okresowych
- `pid-manager.ts` — blokada pliku PID + czyszczenie nieaktywnych procesów
- `daemon-state-store.service.ts` — transakcyjny magazyn stanu SQLite
- `state-store.ts` — migawki aplikacji i intencje wykonania
- `execution-owner.ts` — niezależny właściciel aplikacji
- `backend-supervisor.ts` — nadzorca backendu (guardian)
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

Węzeł główny (master) przygotowuje bazę danych płaszczyzny sterowania, zanim
Titan przystąpi do natychmiastowej (eager) inicjalizacji providerów. CLI na
pierwszym planie, CLI w tle (detached) oraz natywny nadzór korzystają z tej
samej ścieżki. Skonfigurowana zmienna `OMNITRON_DATABASE_URL` wykorzystuje
wskazaną bazę danych bez tworzenia lokalnego kontenera PostgreSQL. Flaga
`--no-infra` pomija udostępnianie kontenerów Docker, ale nadal inicjalizuje
schemat węzła głównego za pomocą współdzielonego narzędzia migracji Kysera.
Węzeł podrzędny (slave) zachowuje własny cykl życia oparty na SQLite i nie łączy
się z PostgreSQL.

Podczas przekazania backendu ten etap jedynie weryfikuje zgodność schematu; nie
uruchamia infrastruktury ani nie wykonuje migracji. Błędy bazy danych lub
migracji przerywają uruchamianie przed przejęciem rezydentnego właściciela lub
opublikowaniem nasłuchiwaczy (listeners), zachowując konkretną przyczynę w
diagnostyce startowej. Zmiany schematu należy przygotować przed wymianą
backendu.

Polecenie `omnitron up` uruchamia odłączonego (detached) demona i zwalnia
zarówno referencje do procesu potomnego, jak i do pętli zdarzeń IPC. CLI kończy
działanie po przejściu kontroli gotowości, podczas gdy demon działa dalej.
Strumień stderr z uruchamiania jest dopisywany do dziennika rozruchu
raportowanego przez polecenie, w tym w przypadku błędów występujących przed
udostępnieniem RPC.

Dla każdego z zarejestrowanych węzłów interfejs Nodes API udostępnia metody
`getNodeDaemonStatus`, `getNodeDaemonHealth` oraz `getNodeDaemonMetrics`.
Żądania lokalne korzystają z tych samych odczytów aktywnego demona co CLI;
żądania zdalne przechodzą przez uwierzytelnioną sieć mesh. Wynik
`reachable: false` zawiera przyczynę błędu i brak odpowiedzi. Nie jest to ocena
kondycji (health verdict), a błąd zdalny nigdy nie powoduje przełączenia
awaryjnego na dane węzła lokalnego.

### Zamykanie podczas uruchamiania {#shutdown-during-startup}

Demon rejestruje procedury czyszczące, zanim Titan zainstaluje własne
procedury obsługi sygnałów. Jeśli podczas uruchamiania nadejdzie sygnał
`SIGTERM` lub `SIGINT`, demon przestaje rozpoczynać nowe fazy startu oraz
włączone stosy. Pierwsze zadanie zamykania w Titan oczekuje na zakończenie
bieżącej operacji startowej oraz ewentualnego trwającego uruchamiania lub
restartu monitora kondycji, zanim procedury czyszczące zamkną ich zasoby. Nadal
obowiązuje istniejący limit czasu zamykania Titan: operacja, której nie można
ukończyć, jest raportowana jako błąd zamykania, a nie pomyślne czyszczenie.

Przerwane uruchamianie nie ogłasza zdarzenia `daemon.started` ani gotowości
zastępczego backendu. Diagnostyka startowa pozostaje w stanie błędu, jeśli w
trakcie oczekiwania na zamknięcie faktycznie zawiodła jakaś operacja. Aplikacje
rezydentnego właściciela działają nadal, gdy kończy się wyłącznie sam backend;
jawne wywołanie `omnitron down` nadal wysyła żądanie zatrzymania aplikacji.
Monitorowanie pętli zdarzeń oraz procedura obsługi sygnału przeładowania są
zwalniane wraz z backendem.

## Menedżer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Zarządza plikiem blokady demona `~/.omnitron/daemon.pid`. Obowiązki:

- **Przejęcie blokady** podczas rozruchu: zapisuje `process.pid` do pliku przy
  wyłącznym otwarciu (exclusive open). Jeśli plik istnieje, a zapisany w nim PID
  nadal żyje, przerywa działanie.
- **Weryfikacja sygnatury.** Plik PID zapisuje `${process.pid}\n${process.argv[1]}\n`
  (PID oraz ścieżkę skryptu punktu wejścia, `PidManager.currentSignature()`).
  Przed wysłaniem sygnału do działającego procesu (`SIGTERM`/`SIGKILL`),
  `PidManager` weryfikuje jego czas życia w systemie operacyjnym
  (`readProcessLifetime(pid)`), aby przez pomyłkę nigdy nie wysłać sygnału do
  ponownie użytego (recycled) identyfikatora PID.
- **Czyszczenie nieaktualnych blokad na żądanie.** `cleanupStale(socketPath)`
  sprawdza aktywność procesu i osiągalność gniazda na żądanie (na przykład
  podczas `omnitron up` i `awaitExit`) oraz odzyskuje blokadę, jeśli poprzedni
  posiadacz uległ awarii bez jej zwolnienia.
- **Zwolnienie** przy `SIGTERM` / `SIGINT` / normalnym wyjściu.

Gdy `omnitron up` zgłasza „daemon already running”, zadziałał właśnie ten
mechanizm kontrolny.

## Magazyn stanu — `state-store.ts` {#state-store--state-storets}

Utrwala intencje demona w wierszu klucz/wartość **opartym na SQLite**
(`DaemonStateStore`, klucz `state_kv` o nazwie `orchestrator:persisted-state`),
zlokalizowanym razem z pozostałymi strukturami stanu demona (blokada PID,
rejestr projektów, rejestr węzłów, indeks kopii zapasowych). Transakcje SQLite w
trybie WAL eliminują ryzyko częściowego zapisu (torn-write), przed którym
chroniła dawna metoda JSON oparta na `fsync` + atomowej zmianie nazwy. Zapisy
są serializowane przez wewnętrzny łańcuch obietnic (promise chain), dzięki czemu
kolejne wywołania `save()` nigdy się nie przeplatają; wywołujący korzystają z
synchronicznego API, a właściwy zapis jest oczekiwany w tle.

Każdy utrwalony wpis aplikacji przechowuje pola `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` oraz `port`:

| Tryb        | Kiedy                                                   | Układ                                                  |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic`   | Aplikacja została uruchomiona przez klasyczny launcher (pojedynczy fork) | Jeden PID + status na aplikację                        |
| `bootstrap` | Aplikacja została uruchomiona przez nadzorcę PM (na proces) | PID + status na proces, aplikacja nadrzędna agreguje   |

**Migracja starszej wersji.** Przy pierwszym uruchomieniu kodu opartego na
SQLite, jeśli istnieje stary plik `~/.omnitron/state.json`, jest on jednokrotnie
odczytywany, migrowany do wiersza SQLite i usuwany (unlink). Po tym plik JSON
już się nie pojawia.

Stan jest utrwalany przy każdej zmianie statusu (uruchomienie, zatrzymanie,
awaria, restart). Awaria samego demona pozostawia wiersz w spójnym stanie —
podczas kolejnego rozruchu demon odtwarza stan (rehydrate) i ponownie uruchamia
wszystko, co wcześniej działało.

### Uprawnienia plików i blokady SQLite {#file-permissions-and-sqlite-locks}

Stan, certyfikaty odzyskiwania oraz dziennik logów używają katalogów
dostępnych wyłącznie dla właściciela (`0700`) i plików (`0600`) w systemach
POSIX. Kontrole uprawnień otwartej bazy danych SQLite sprawdzają metadane bez
otwierania ani zamykania kolejnego deskryptora. Zamknięcie dowolnego deskryptora
dla tego samego i-węzła (inode) może anulować blokady SQLite procesu, nawet gdy
deskryptor został otwarty wyłącznie w celu zaostrzenia uprawnień
([wytyczne dotyczące blokowania w SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jeśli istniejące uprawnienia wymagają naprawy, Omnitron wykonuje operację bez
podążania za dowiązaniami (no-follow) i ze sprawdzeniem właściciela w osobnym,
krótko działającym procesie Node, a następnie weryfikuje wynik. Bazy danych,
które są już prywatne, nie wymagają podprocesu. Dowiązania symboliczne oraz
dodatkowe dowiązania twarde (hard links) są odrzucane. Równoważna ochrona w
systemie Windows zależy od list ACL systemu OS; tryby POSIX nie ustanawiają
kontroli dostępu w Windows.

Dla aktywnych baz danych należy używać interfejsu kopii zapasowych online w
SQLite. Nie należy kopiować, zastępować ani usuwać plików WAL/SHM aktywnej bazy
danych. Status odzyskiwania przechowywany w pamięci nie jest wystarczającym
dowodem do aktywacji: przejścia schematu wymagają aktualnego, trwale
odczytywalnego certyfikatu identyfikującego działający backend i właściciela.
Polecenie `pnpm --filter @omnitron-dev/omnitron test:private-storage` sprawdza
wykluczanie pisarzy między procesami, powtarzane odczyty, widoczność
zatwierdzonych danych oraz uprawnienia plików względem skompilowanego środowiska
uruchomieniowego; kompilacja CI uruchamia je przed zaakceptowaniem zmian.

## Harmonogram demona — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Niewielki zestaw zadań okresowych rejestrowanych w `titan-scheduler` i
powiązanych z cyklem życia demona. Funkcja `registerDaemonJobs()` konfiguruje:

| Zadanie              | Częstotliwość                                | Uwagi                                        |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (domyślnie 5 s) | Odpytuje stan aplikacji, zapisuje przez `titan-metrics` |
| `log-rotation`       | 60 s                                         | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                        | Tylko węzeł główny (wymaga usługi uwierzytelniania / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (domyślnie 15 s) | Węzeł główny i podrzędny (uruchamiane od razu przy przyjęciu, a następnie co `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko węzeł główny (wymaga PG)           |

Zadania przeznaczone wyłącznie dla węzła głównego są pomijane w samodzielnej
konfiguracji jednowęzłowej, w której usługi uwierzytelniania, alertów ani floty
nie są podłączone.

## Konfiguracja daemona {#daemon-configuration}

Własna konfiguracja daemona (niebędąca konfiguracją projektu ani ekosystemu) znajduje się
w obiekcie `DEFAULT_DAEMON_CONFIG` — większość operatorów nigdy jej nie modyfikuje.
Wartości:

| Pole                                 | Domyślna wartość                                |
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
| `secrets.provider`                   | `file` (aktywny sejf w bazie SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (starsza ścieżka importu) |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (historia czasu działania)                 |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h na segment paska)            |

Możesz je nadpisać flagami CLI w poleceniu `omnitron up` lub w pliku
konfiguracyjnym daemona (opcja zaawansowana — nie jest częścią
konfiguracji ekosystemu projektu).

### Limity żądań Console {#console-request-limits}

Daemon współdzieli jeden limiter Netron między protokołami HTTP i WebSocket. Opcję `requestRateLimit` konfiguruje się w ustawieniach daemona. Domyślne limity to 3 000 żądań na klienta oraz 6 000 łącznie w 60-sekundowym oknie. Zmiana transportu lub otwarcie kolejnej karty wykorzystuje tę samą pulę. Starsze ustawienie `httpRateLimit` obejmuje oba nasłuchujące punkty. Jeśli obecne są oba ustawienia, pierwszeństwo ma `requestRateLimit`.

Bramka Console nadpisuje nagłówki `X-Forwarded-For` oraz `X-Real-IP` w ruchu HTTP i WebSocket. Przy domyślnym ustawieniu `trustProxy: false` klienci za tym samym serwerem proxy współdzielą limit przypisany do jego adresu gniazda. Ustaw `trustProxy: true` tylko wtedy, gdy dostęp do nasłuchujących punktów upstream jest ograniczony wyłącznie do tego zaufanego proxy. Lokalne administracyjne gniazdo Unix ma własną granicę dostępu na poziomie systemu operacyjnego. [Budżety żądań Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Interfejs RPC — usługa `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Daemon rejestruje `@Service({ name: 'OmnitronDaemon' })` na
szynie Netron. Zweryfikowano w
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.45/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Daemon weryfikuje poniższe role dla każdego żądania.

| Rola         | Członkowie                           | Metody                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Odczyt płaszczyzny sterowania | `viewer`, `operator`, `admin`, uwierzytelniona `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operacje płaszczyzny sterowania | `operator`, `admin`, uwierzytelniona `service_role` | `getEnv` (wartości zanonimizowane), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`      | wyłącznie `admin`                    | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonimowy    | każdy z dostępem do gniazda          | `ping` (allowAnonymous) |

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
Zwraca istniejący obiekt `ProcessInfoDto`; sprawdź pole `processes`, aby odczytać
obserwowane `instances` wybranej puli oraz niezmienione `declaredInstances`. Zmiana rozmiaru obowiązuje do
restartu i pozostawia automatyczne skalowanie włączone. Właściciel egzekwuje skonfigurowane
limity puli i musi ogłaszać możliwość `processPoolResize@1`; starszy właściciel
odrzuci operację przed wprowadzeniem zmian. Ta opcjonalna możliwość nie blokuje aktualizacji
backendu, gdy właściciel pozostaje bez zmian.

`restartAfterChange` to operacja automatycznego odświeżania źródeł używana przez tryb
watch w SDK. Podaj kanoniczną nazwę aplikacji, generację oraz rewizję deklaracji
zaobserwowane w `getWatchStatus()`. Właściciel wykonania musi ogłaszać
`sourceRefresh@1`; przed restartem odrzuca nieaktualne powiązania, wyłączone śledzenie oraz aplikacje
z przypiętym wydaniem. Odpowiedzią jest dokładne potwierdzenie
`SourceRefreshReceipt` od właściciela: `{ process, source }`. Pole `process` potwierdza nową aktywną
generację; `source` zawiera tę samą generację wraz z `name`, `directory` i
`definitionRevision`. Późniejszy odczyt stanu zasobów nie może zastępować tego
potwierdzenia. Samo pomyślne zbudowanie nie dowodzi jeszcze, że aplikacja
załadowała nową wersję. Sondy kondycji aplikacji pozostają oddzielone od potwierdzenia odświeżenia.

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
| `inspectInstalledArtifacts({ names })`                          | Dane o zainstalowanych artefaktach dla każdej aplikacji |
| `getDependencyGraph({ name })`                                  | Obiekt grafu                     |
| `inspectSourceWatch({ name })` | Bieżąca obserwacja źródeł aplikacji oraz ostatnie potwierdzenie od właściciela |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspekcja właściciela i środowiska {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` zwraca
znacznik czystego buildu obserwowanego właściciela. Węzeł sprawdza swoją aktywną dzierżawę
kontrolera. W przypadku starszego właściciela weryfikuje nadzorowany proces i zapieczętowane środowisko uruchomieniowe
przed ponownym sprawdzeniem dzierżawy. Zwykłe odpytywanie o status nie skanuje dysku.
Zobacz [dopuszczanie wydań aplikacji](./releases.md#build-and-inspect).

`getEnv({ name })` zwraca zanonimizowane wartości zmiennych środowiskowych. `revealEnv({ name })`
wymaga uprawnień administratora i ujawnia jawne wartości dopiero po potwierdzeniu zapisu
przez bazę audytu. Węzeł bez magazynu audytu nadal może zwracać wartości zanonimizowane.

#### Sterowanie trybem watch (`operator`) {#watch-control-operator}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Wstrzymuje obserwację dla jednej aplikacji i zwraca jej potwierdzenie |
| `resumeSourceWatch` | Przywraca rejestrację wskazaną przez to potwierdzenie |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administracja (`admin`) {#admin-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Sygnał życia (anonimowy) {#heartbeat-anonymous}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Warstwa techniczna RPC (`admin`) {#rpc-plumbing-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (dowolna wartość zwrócona przez wywołaną metodę) |

`exec` to metoda, przez którą przechodzi polecenie `omnitron exec api users findById u_42`.
Jest **zastrzeżona dla administratora** — wywoływanie dowolnych metod w
nadzorowanej aplikacji jest operacją uprzywilejowaną.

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

Pominięcie uwierzytelniania dla gniazda Unix jest **zamierzone**: uprawnienia pliku `0o600`
oznaczają, że otworzyć je może wyłącznie UID daemona. Jeśli system operacyjny ufa Ci na tyle,
by pozwolić na zapis do gniazda, daemon ufa żądaniu. Połączenia TCP i HTTP
zawsze wymagają tokenu JWT.

## Klient demona — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operatora udostępnia typowanego klienta lokalnego przez
`@omnitron-dev/omnitron/operations`. Łączy się on z gniazdem Unix właściciela
demona i ma takie same uprawnienia jak lokalne CLI. Używaj go na hoście
operatora, a nie w kodzie przeglądarkowym.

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

Klienci lokalni oraz klienci TCP floty współdzielą obsługę cyklu życia
połączenia. Równoległe wywołania współdzielą jedną próbę nawiązania połączenia;
zachowane uchwyty usług wznawiają połączenie po podmianie backendu. Nawiązywanie
połączenia, osiągalność i zamykanie mają osobne limity czasowe. Utracona
odpowiedź w trakcie przesyłu odrzuca wywołanie bez jego ponawiania.
`@omnitron-dev/omnitron/operations` eksportuje również `LONG_REQUEST_TIMEOUT`,
`assertExecutionCapabilities`, `PLATFORM_PROBE`, `parsePlatformProbe`,
`planProvisioning`, `summariseProvisioning`, `compileCustomRoutes` oraz
`verifyLocalAssets` (`LocalAssetProof`) na potrzeby automatyzacji hosta,
weryfikacji zasobów statycznych i sprawdzania możliwości środowiska. Zobacz
[długotrwałych klientów RPC](./backend-handoff.md#long-lived-rpc-clients) przed
aktualizacją aplikacji, która utrzymuje klienta pomiędzy podmianami backendu.

## Automatyczny restart i wycofywanie wykładnicze {#auto-restart-and-backoff}

Aplikacje dziedziczą ustawienia `supervision` z ekosystemu. Możesz je nadpisać
dla pojedynczej aplikacji za pomocą `apps[].restartPolicy`. Domyślnie w
przesuwnym oknie 60 sekund może rozpocząć się maksymalnie pięć automatycznych
restartów. Pierwsza ponowna próba czeka 1 s. Kolejne próby w tym samym oknie
stosują wycofywanie wykładnicze (exponential backoff) do 30 s.
Ustaw `maxRestarts: 0` lub `enabled: false` w polityce restartów aplikacji,
aby wyłączyć automatyczne ponawianie.

Jeśli klasyczny skrypt wyczerpie limit prób i ponownie ulegnie awarii,
właściciel oznacza go jako `crashed`, emituje zdarzenie `app:escalated` i
czeka dziesięć minut przed kolejną próbą z nowym limitem. W przypadku procesów
potomnych nadzorowanych przez Titan wyczerpanie limitu kończy automatyczne
odzyskiwanie tego procesu potomnego. Krytyczna awaria procesu potomnego jest
eskalowana do jego nadzorcy.

Użyj `omnitron stop <app>` podczas wycofywania lub okresu wyciszenia, aby
anulować oczekujące uruchomienie. Aplikacja pozostaje zatrzymana do momentu
żądania ponownego startu. Gdy wszystko będzie gotowe, uruchom
`omnitron start <app>`. Dla zatrzymanego stosu użyj
`omnitron stack start <project> <stack>`, aby przywrócić wszystkie jego
aplikacje jednocześnie.

## Scenariusze awarii {#failure-scenarios}

| Scenariusz                                                    | Działanie demona                                                                                                                          |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Klasyczna aplikacja kończy pracę podczas żądanego zatrzymania | Oznacza aplikację jako zatrzymaną                                                                                                         |
| Klasyczna aplikacja kończy pracę nieoczekiwanie               | Rejestruje zakończenie i stosuje skonfigurowaną politykę restartów                                                                        |
| Proces potomny zawiesza się (brak sygnału heartbeat)          | Sonda kondycji kończy się niepowodzeniem; restart po okresie karencji                                                                     |
| Sam demon ulega awarii                                        | systemd / launchd uruchamia go ponownie; utrwalony stan SQLite jest odtwarzany                                                            |
| PID z pliku blokady żyje, ale demon się zawiesił              | `omnitron kill` wymusza usunięcie blokady                                                                                                 |
| Wyścig dwóch poleceń `omnitron up`                            | Drugie przegrywa rywalizację o blokadę PID i kończy się błędem                                                                            |
| Błąd pamięci masowej podczas utrwalania stanu                 | Loguje błąd na poziomie error; stan w pamięci działa dalej; kolejny zapis ponawia próbę                                                   |
| Zapełniony dysk                                               | Utrwalanie stanu i logi zgłaszają błędy w sposób jawny                                                                                    |
| Podział klastra (cluster.enabled)                             | Odseparowany kontroler traci dzierżawę PostgreSQL i zostaje zdegradowany do roli follower; workery odrzucają operacje bez izolacji (fencing) lub z nieaktualną epoką (zobacz [Przełączenie awaryjne klastra](./cluster.md#connectivity-loss-and-database-failover)) |

## Przewodnik operacyjny {#operating-runbook}

| Cel                                            | Polecenie                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------- |
| Czy demon działa?                              | `omnitron ping`                                                                       |
| Co jest obecnie uruchomione?                   | `omnitron status` / `omnitron --json status`                                          |
| Wymuszenie zamknięcia                          | `omnitron down` (łagodne) lub `omnitron kill` (siłowe)                                |
| Zastosowanie zmienionej polityki startu demona | Przygotuj i zweryfikuj [podmianę backendu](./backend-handoff.md) lub zaplanuj restart |
| Sprawdzenie właściciela blokady                | `cat ~/.omnitron/daemon.pid`                                                          |
| Inspekcja stanu podmiany/odzyskiwania          | `omnitron backend status`                                                             |

Nie usuwaj pliku `daemon-state.db` w celu zresetowania procesu: zawiera on
rejestracje projektów i węzłów, zaszyfrowany magazyn sekretów (`state_kv`),
intencję wykonania oraz indeks kopii zapasowych (każdy starszy plik `secrets.enc`
jest importowany do `daemon-state.db` i usuwany przy pierwszym wczytaniu).
Odtwarzaj te magazyny wyłącznie ze zweryfikowanej kopii zapasowej wraz z
przejrzanym planem dotyczącym utraty danych i wycofania zmian. Do zmian stanów
procesów używaj standardowych poleceń cyklu życia aplikacji i stosów.

## Antywzorce {#anti-patterns}

- **Ręczna edycja bazy stanu demona.** Utrwalony stan znajduje się
  w bazie SQLite (`~/.omnitron/data/daemon-state.db`), a nie w
  ręcznie edytowanym pliku JSON. Schemat może ewoluować; bezpośrednia
  ingerencja grozi uszkodzeniem kolejnego restartu. Do wprowadzania
  zmian stanu używaj CLI.
- **Uruchamianie dwóch demonów na tym samym katalogu `~/.omnitron/`.**
  Będą rywalizować o blokadę. Wiele demonów wymaga osobnych katalogów
  domowych.
- **Wystawienie portu TCP bez sekretu JWT.** Każdy, kto połączy się z
  tym portem, może co najmniej odczytywać stan, a z domyślnymi rolami
  również operować i administrować. Skonfiguruj uwierzytelnianie przed
  otwarciem portu `9700`.
- **Traktowanie `kill` jako rutynowego działania.** Siłowe zamknięcie
  pomija łagodne wyłączanie — oczekujące logi mogą zostać utracone, a
  procesy potomne mogą zostać przejęte przez proces init. Najpierw użyj
  `down`.
- **Usuwanie pliku blokady podczas pracy demona.** Powoduje to
  niespójny stan, w którym w kolejnym kroku mogą uruchomić się dwa
  demony jednocześnie.

## Aktualizacja środowiska uruchomieniowego ze źródeł {#updating-a-source-runtime}

W trybie sprzężonym demon bezpośrednio nadzoruje procesy aplikacji. Jego
zastąpienie wymaga kontrolowanego okna serwisowego. Właściciel rezydentny
potrafi utrzymać działające aplikacje podczas aktualizacji backendu. Sprawdź
zgłaszany tryb wykonania przed wyborem [procedury przekazania](./backend-handoff.md).

1. Zapisz aktywną kompilację, włączone stosy, stany aplikacji oraz identyfikatory
   procesów na zdalnych węzłach. Zachowaj konfigurację demona, bazę kont, rejestr
   projektów, zależności uruchomieniowe i kompilacje potrzebne do wycofania zmian.
   Zachowaj wolumeny trwałych danych oraz istniejące rejestracje eksperymentów.
2. Zbuduj i zweryfikuj docelową rewizję osobno. Użyj dokładnej wersji
   `packageManager` z repozytorium i przetestuj natywne zależności za pomocą
   pliku wykonywalnego Node używanego przez zainstalowaną usługę. Utrzymuj
   menedżer pakietów w stałej ścieżce dostępnej dla tej usługi.
3. Wyładuj nadzorcę systemu operacyjnego przed podmianą monitorowanej kopii
   roboczej. Zaczekaj na zatrzymanie procesów aplikacji należących do tego
   właściciela. Zaktualizuj czyste kopie robocze metodą fast-forward i zainstaluj
   zależności ze zweryfikowanych plików lockfile; zachowaj pozostałe gałęzie
   oraz lokalną konfigurację.
4. Zainstaluj adapter każdej aplikacji źródłowej oraz Titan z jej zamrożonego
   pliku lockfile. Muszą one rozwiązywać się do jednego fizycznego pakietu
   Titan. Demon może korzystać z własnego SDK. Podczas aktualizacji starszej
   instalacji sprawdź możliwości aktywnego właściciela. Opublikowane wdrożenia
   korzystają ze swoich przypiętych artefaktów frameworka.
5. Zbuduj demona i Console z tej samej rewizji, a następnie przywróć nadzór
   systemu operacyjnego. Porównaj każdy włączony stos i jego procesy potomne z
   zapisanym stanem bazowym. Odpowiadający demon nie oznacza jeszcze, że jego
   aplikacje zakończyły uruchamianie.
6. Przeładuj Console i zweryfikuj [kontrolę dostępu](./access.md),
   [tożsamość hosta SSH oraz sesje](./terminal.md), kondycję aplikacji i
   zapisy audytu. Potwierdź, że w przypadku lokalnej aktualizacji procesy na
   zdalnych węzłach pozostały niezmienione.

Zachowaj niezmienne manifesty eksperymentów w nienaruszonym stanie, gdy zapisane
w nich drzewa pakietów są niedostępne. Odtwórz oryginalne środowisko albo utwórz
nowy eksperyment z osobną rejestracją; zmiana starych skrótów unieważniłaby jego
powtarzalność.


### Przekazanie wykonania: granica architektoniczna {#execution-handoff-architecture-boundary}

W trybie sprzężonym demon sterujący jest właścicielem nadzorców Titan PM,
kanałów IPC dla procesów fork, wątków roboczych oraz routingu aplikacji. Workery
typu fork kończą działanie po rozłączeniu procesu nadrzędnego; mechanizm watchdog
wykrywający śmierć procesu nadrzędnego oraz proces czyszczący przy zimnym
starcie (cold-start janitor) egzekwują tę własność. Samo wyłączenie `stopAll`
lub ponowne użycie identyfikatorów PID spowodowałoby utratę workerów
wewnątrzprocesowych albo utworzenie niezarządzanych procesów.

W trybie rezydentnym osobno nadzorowany właściciel wykonania używa Titan PM,
aby zarządzać procesami aplikacji, wątkami, polityką restartów, przechwytywaniem
logów, metrykami oraz rejestrem procesów potomnych pomiędzy podmianami backendu.
Omnitron zachowuje orkiestrację projektów oraz RBAC, komunikując się przez
uwierzytelnione, lokalne wywołania Netron RPC. Przed podłączeniem kontrolera
należy zweryfikować prywatne gniazdo oraz trwałą tożsamość hosta; samo istnienie
numeru PID nie stanowi dowodu tożsamości.

Przekazanie własności wymaga monotonicznej epoki fencingu oraz jednego aktywnego
piszącego. Przygotuj nowy kontroler, uzgodnij jego docelową konfigurację z
rzeczywistym rejestrem hosta, a następnie atomowo przekaż dzierżawę piszącego.
Polecenia przenoszą epokę oraz identyfikator operacji; host odrzuca starych
piszących i deduplikuje ponowne próby. Awaria kontrolera pozostawia trwające
zadania pod nadzorem, podczas gdy nowe mutacje są wstrzymywane do czasu
zweryfikowania autoryzacji i własności. Telemetria ma ograniczony, obserwowalny
bufor i wznawia działanie z potwierdzeniami zamiast cichej utraty danych.

Skorzystaj z [procedury podmiany backendu](./backend-handoff.md), aby sprawdzić
możliwości, przygotować kandydata, przełączyć kontrolery i zweryfikować
wycofanie zmian. Migracja istniejących workerów działających w trybie sprzężonym
wymaga jednego kontrolowanego restartu; tylko workery będące już własnością
hosta wykonania mogą przetrwać późniejsze aktualizacje demona sterującego.
Niezmienne środowiska uruchomieniowe aplikacji oraz rejestracje eksperymentów
muszą pozostać odseparowane od aktualizacji kontrolera.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — miejsce demona w szerszym ujęciu
- [Orkiestrator](./orchestrator.md) — do czego demon przekazuje aplikacje
- [Dokumentacja usług](./services-reference.md) — wszystkie 35 usług RPC demona (36 wraz z zaimportowaną `Health`, plus lokalna dla hosta `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — wszystkie polecenia komunikujące się z tym demonem
