---
sidebar_position: 4
id: "pl/omnitron/daemon"
slug: "/pl/docs/omnitron/daemon"
title: "Demon"
description: "Długo działający nadzorca — jego cykl życia, stan i interfejs RPC."
locale: "pl"
canonicalId: "omnitron/daemon"
canonicalSha256: "cfe593c26e9bbd78"
---

# Demon {#daemon}

Backend obsługuje CLI, Console i sieć mesh. W domyślnym trybie sprzężonym jest
także właścicielem procesów aplikacji. Opcjonalne wykonanie rezydentne utrzymuje
te procesy w osobnym właścicielu, dzięki czemu backend można wymienić bez ich
restartowania. Informacje o początkowym oknie serwisowym, obsługiwanych
środowiskach, walidacji artefaktów i odzyskiwaniu znajdziesz w dokumentacji
[wymiany backendu](./backend-handoff.md).

Poniższy cykl życia opisuje tryb sprzężony. W trybie rezydentnym wycofanie
backendu zachowuje właściciela; jawne zamknięcie nadal zatrzymuje aplikacje.

Zweryfikowano względem `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — główna klasa demona
- `daemon.rpc-service.ts` — usługa udostępniana przez Netron
- `daemon.module.ts` — konfiguracja modułu Titan
- `daemon-client.ts` — typowany klient RPC (używany przez CLI)
- `daemon-entry.ts` — samodzielny punkt wejścia
- `daemon-scheduler.ts` — harmonogram zadań okresowych
- `pid-manager.ts` — blokada pliku PID i kontrola aktywności
- `daemon-state-store.service.ts` — transakcyjny magazyn stanu SQLite
- `state-store.ts` — migawki aplikacji i intencja wykonania
- `execution-owner.ts` — niezależny właściciel aplikacji
- `backend-supervisor.ts` — strażnik backendu
- `backend-upgrade.ts` — zwalidowane przekazanie backendu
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

## Diagnostyka uruchamiania i węzłów {#startup-and-node-diagnostics}

Węzeł master przygotowuje swoją bazę danych płaszczyzny sterowania, zanim Titan
przeprowadzi natychmiastową inicjalizację dostawców. Tę samą ścieżkę współdzielą
CLI uruchamiane na pierwszym planie, odłączone CLI oraz natywny nadzór.
Skonfigurowana zmienna `OMNITRON_DATABASE_URL` używa wskazanej bazy danych bez
tworzenia lokalnego kontenera PostgreSQL. Flaga `--no-infra` pomija aprowizację
Dockera, ale nadal inicjalizuje schemat węzła master za pomocą współdzielonego
mechanizmu migracji Kysera. Węzeł slave zachowuje cykl życia oparty na SQLite
i nie łączy się z PostgreSQL.

Podczas przekazywania backendu ten etap jedynie weryfikuje zgodność schematu;
nie wykonuje aprowizacji ani migracji. Błędy bazy danych lub migracji
zatrzymują uruchamianie przed przejęciem rezydentnego właściciela i przed
udostępnieniem nasłuchiwaczy, zachowując konkretną przyczynę w diagnostyce
rozruchu. Zmiany schematu należy przygotować przed wymianą backendu.

Polecenie `omnitron up` uruchamia odłączonego demona i zwalnia referencje do
procesu potomnego oraz kanału IPC w pętli zdarzeń. CLI kończy działanie po
sprawdzeniu gotowości, podczas gdy demon nadal działa. Strumień stderr z etapu
uruchamiania jest dopisywany do dziennika rozruchu wskazanego przez polecenie,
łącznie z błędami występującymi zanim RPC stanie się dostępne.

API Nodes udostępnia metody `getNodeDaemonStatus`, `getNodeDaemonHealth` oraz
`getNodeDaemonMetrics` dla wszystkich zarejestrowanych węzłów. Żądania lokalne
korzystają z tych samych bieżących odczytów ze stanu demona co CLI; żądania
zdalne przechodzą przez uwierzytelnioną sieć mesh. Wynik `reachable: false`
zawiera przyczynę niepowodzenia i nie zawiera odpowiedzi. Nie jest to ocena
kondycji, a błąd zdalny nigdy nie przełącza się awaryjnie na dane węzła
lokalnego.

### Zamykanie podczas uruchamiania {#shutdown-during-startup}

Demon rejestruje procedurę sprzątania, zanim Titan zainstaluje własne procedury
obsługi sygnałów. Jeśli w trakcie uruchamiania nadejdzie sygnał `SIGTERM` lub
`SIGINT`, demon przestaje rozpoczynać nowe etapy uruchamiania i kolejne
włączone stosy. Pierwsze zadanie zamykania w Titan czeka na zakończenie
bieżącej operacji uruchamiania oraz wszelkich trwających uruchomień lub
restartów monitora kondycji, zanim sprzątanie zamknie ich zasoby. Nadal
obowiązuje istniejący limit czasu zamykania w Titan: operacja, która nie zdąży
się zakończyć, jest zgłaszana jako błąd zamykania, a nie poprawne sprzątanie.

Przerwane uruchamianie nie emituje zdarzenia `daemon.started` ani nie ogłasza
gotowości zastępczego backendu. Diagnostyka uruchamiania pozostaje błędem,
jeśli podczas oczekiwania na zamknięcie faktycznie nie powiodła się jakaś
operacja. Aplikacje rezydentnego właściciela nadal działają, gdy kończy się
wyłącznie jego backend; jawne wywołanie `omnitron down` nadal zleca zamknięcie
aplikacji. Monitorowanie pętli zdarzeń oraz procedura obsługi sygnału
przeładowania są zwalniane razem z backendem.

## Menedżer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Zarządza plikiem blokady demona `~/.omnitron/daemon.pid`. Obowiązki:

- **Przejęcie (acquire)** przy starcie: zapisuje `process.pid` do pliku przy
  użyciu otwarcia na wyłączność. Jeśli plik istnieje, a zapisany w nim PID
  nadal działa, operacja zostaje przerwana.
- **Weryfikacja sygnatury.** Plik PID przechowuje `${process.pid}\n${process.argv[1]}\n`
  (PID oraz ścieżkę skryptu punktu wejścia, `PidManager.currentSignature()`).
  Przed wysłaniem sygnału do działającego procesu (`SIGTERM`/`SIGKILL`)
  `PidManager` weryfikuje jego rzeczywisty czas życia w systemie operacyjnym
  (`readProcessLifetime(pid)`), aby nigdy nie wysłać sygnału przez pomyłkę do
  ponownie użytego PID.
- **Czyszczenie nieaktualnych blokad na żądanie.** `cleanupStale(socketPath)`
  sprawdza na żądanie żywotność procesu oraz osiągalność gniazda (np. podczas
  `omnitron up` i `awaitExit`) i odzyskuje blokadę, jeśli poprzedni właściciel
  uległ awarii bez jej zwolnienia.
- **Zwolnienie (release)** przy `SIGTERM` / `SIGINT` / normalnym zakończeniu.

Gdy `omnitron up` zgłasza komunikat „daemon already running”, zadziałało
właśnie to sprawdzenie.

## Magazyn stanu — `state-store.ts` {#state-store--state-storets}

Zapisuje intencje demona w wierszu klucz/wartość **opartym na SQLite**
(`DaemonStateStore`, klucz `state_kv`: `orchestrator:persisted-state`),
przechowywanym razem z pozostałymi danymi stanu demona (blokadą PID,
rejestrem projektów, rejestrem węzłów, indeksem kopii zapasowych). Transakcje
SQLite w trybie WAL eliminują ryzyko częściowego zapisu (torn write), przed
którym dawniej chroniło połączenie `fsync` i atomowej zmiany nazwy pliku JSON.
Zapisy są serializowane przez wewnętrzny łańcuch obietnic (promise chain),
dzięki czemu następujące po sobie wywołania `save()` nigdy się nie przeplatają;
wywołujący korzystają z synchronicznego API, a właściwy zapis jest oczekiwany
w tle.

Każdy utrwalony wpis aplikacji zapisuje pola `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` oraz `port`:

| Tryb        | Kiedy                                                              | Układ                                                        |
| ----------- | ------------------------------------------------------------------ | ------------------------------------------------------------ |
| `classic`   | Aplikację uruchomiono przez klasyczny launcher (pojedynczy fork)   | Jeden PID i status na aplikację                              |
| `bootstrap` | Aplikację uruchomiono przez nadzorcę PM (na każdy proces osobno)   | PID i status dla każdego procesu, aplikacja nadrzędna agreguje |

**Migracja ze starego formatu.** Przy pierwszym uruchomieniu kodu opartego na
SQLite, jeśli istnieje stary plik `~/.omnitron/state.json`, zostaje on raz
odczytany, zmigrowany do wiersza SQLite i usunięty. Później plik JSON nigdy
już nie powstaje.

Stan jest utrwalany przy każdej zmianie statusu (uruchomienie, zatrzymanie,
awaria, restart). Awaria samego demona pozostawia wiersz w spójnym stanie —
przy kolejnym starcie demon odtwarza stan i ponownie uruchamia wszystko, co
wcześniej działało.

### Uprawnienia plików i blokady SQLite {#file-permissions-and-sqlite-locks}

Stan, certyfikaty odzyskiwania oraz dziennik logów używają w systemach POSIX
katalogów (`0700`) i plików (`0600`) dostępnych wyłącznie dla właściciela.
Sprawdzanie uprawnień otwartej bazy danych SQLite odczytuje metadane bez
otwierania ani zamykania kolejnego deskryptora. Zamknięcie dowolnego
deskryptora wskazującego na ten sam i-węzeł może anulować blokady SQLite
procesu, również wtedy, gdy deskryptor otwarto wyłącznie w celu zawężenia
uprawnień ([wytyczne dotyczące blokad SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jeśli istniejące uprawnienia wymagają naprawy, Omnitron wykonuje operację bez
podążania za dowiązaniami symbolicznymi i z weryfikacją właściciela w osobnym,
krótko działającym procesie Node, a następnie sprawdza wynik. Bazy danych, które
już są prywatne, nie wymagają podprocesu. Dowiązania symboliczne oraz dodatkowe
dowiązania twarde są odrzucane. Równoważna ochrona w systemie Windows zależy od
list ACL systemu operacyjnego; tryby POSIX nie ustanawiają kontroli dostępu w
Windows.

Dla działających baz danych używaj interfejsu API kopii zapasowych online
SQLite. Nie kopiuj, nie zastępuj ani nie usuwaj plików WAL/SHM działającej bazy
danych. Status odzyskiwania trzymany w pamięci nie jest wystarczającym dowodem
do aktywacji: zmiany schematu wymagają aktualnego, trwale odczytywalnego
certyfikatu identyfikującego działający backend i właściciela. Polecenie
`pnpm --filter @omnitron-dev/omnitron test:private-storage` sprawdza na
skompilowanym środowisku uruchomieniowym wzajemne wykluczanie piszących
procesów, wielokrotne odczyty, widoczność zatwierdzonych transakcji oraz
uprawnienia plików; kompilacja CI uruchamia je przed zaakceptowaniem zmian.

## Harmonogram demona — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Niewielki zestaw zadań okresowych rejestrowanych w `titan-scheduler`
i powiązanych z cyklem życia demona. Funkcja `registerDaemonJobs()` konfiguruje:

| Zadanie              | Częstotliwość                                      | Uwagi                                        |
| -------------------- | -------------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (domyślnie 5 s)      | Odpytuje stan aplikacji i zapisuje przez `titan-metrics` |
| `log-rotation`       | 60 s                                               | `LogManager.checkRotation`                   |
| `session-cleanup`    | 5 min                                              | Tylko master (wymaga usługi uwierzytelniania / PG) |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (domyślnie 15 s) | Master i slave (uruchamia się od razu przy przyjęciu, a potem co `healthCheckInterval`) |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko master (wymaga PG)                     |

Zadania przeznaczone wyłącznie dla węzła master są pomijane w samodzielnej
konfiguracji jednowęzłowej, w której usługi uwierzytelniania, alertów i floty
nie są podłączone.

## Konfiguracja demona {#daemon-configuration}

Własna konfiguracja demona (niebędąca konfiguracją projektu ani ekosystemu) znajduje się
w obiekcie `DEFAULT_DAEMON_CONFIG` — większość operatorów nigdy jej nie
modyfikuje. Wartości:

| Pole                                 | Wartość domyślna                                |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath`                         | `~/.omnitron/daemon.sock`                       |
| `port` (TCP)                         | `9700`                                          |
| `host` (TCP)                         | `127.0.0.1`                                     |
| `httpPort`                           | `9800`                                          |
| `pidFile`                            | `~/.omnitron/daemon.pid`                        |
| `stateFile`                          | `~/.omnitron/state.json`                        |
| `logDir`                             | `~/.omnitron/logs`                              |
| `role`                               | `master`                                        |
| `cluster.enabled`                    | `false`                                         |
| `cluster.discovery`                  | `postgres`                                      |
| `cluster.clusterId`                  | `'default'`                                     |
| `cluster.leaseTtlMs`                 | `15 000 ms`                                     |
| `cluster.heartbeatInterval`          | `2 000 ms`                                      |
| `secrets.provider`                   | `file` (aktywny magazyn w SQLite `daemon-state.db`) |
| `secrets.path`                       | `~/.omnitron/secrets.enc` (starsza ścieżka importu) |
| `healthMonitor.intervalMs`           | `60 000` (1/min)                                |
| `healthMonitor.concurrency`          | `20`                                            |
| `healthMonitor.offlineTimeoutMs`     | `90 000`                                        |
| `healthMonitor.startupTimeoutMs`     | `120 000`                                       |
| `healthMonitor.pingEnabled`          | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`        | `90` (historia dostępności)                     |
| `healthMonitor.uptimeIntervalMs`     | `86 400 000` (24 h na segment paska)            |

Wartości te można nadpisać za pomocą flag CLI w poleceniu `omnitron up` lub w pliku
konfiguracyjnym demona (opcja zaawansowana — nie stanowi części konfiguracji
ekosystemu projektu).

### Limity żądań Console {#console-request-limits}

Demon współdzieli jeden limiter Netron dla HTTP i WebSocket. Limity konfiguruje się za pomocą ustawienia `requestRateLimit` w ustawieniach demona. Domyślne wartości to 3000 żądań na klienta oraz 6000 łącznie w 60-sekundowym oknie. Zmiana transportu lub otwarcie kolejnej karty zużywa tę samą pulę. Starsze ustawienie `httpRateLimit` obejmuje oba nasłuchy. Jeśli obecne są oba ustawienia, pierwszeństwo ma `requestRateLimit`.

Brama Console nadpisuje nagłówki `X-Forwarded-For` oraz `X-Real-IP` dla HTTP i WebSocket. Przy domyślnym ustawieniu `trustProxy: false` klienci za tym samym serwerem proxy współdzielą limit przypisany do adresu jego gniazda. Wartość `trustProxy: true` ustawiaj wyłącznie wtedy, gdy dostęp do nadrzędnych nasłuchów jest ograniczony do tego zaufanego proxy. Lokalne administracyjne gniazdo Unix ma własną granicę dostępu po stronie systemu operacyjnego. [Budżety żądań Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Interfejs RPC — usługa `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Demon rejestruje `@Service({ name: 'OmnitronDaemon' })` na
magistrali Netron. Zweryfikowano na podstawie
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Demon sprawdza poniższe role dla każdego żądania.

| Rola                            | Członkowie                                                   | Metody                                                                                                                                                                         |
| ------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Odczyt płaszczyzny sterowania   | `viewer`, `operator`, `admin`, uwierzytelniona `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch`         |
| Operacje płaszczyzny sterowania | `operator`, `admin`, uwierzytelniona `service_role`          | `getEnv` (wartości zamaskowane), `attestApplicationOwner`                                                                                                                      |
| `operator`                      | `operator`, `admin`                                          | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin`                         | tylko `admin`                                                | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv`                                                                                                           |
| anonimowa                       | każdy z dostępem do gniazda                                  | `ping` (allowAnonymous)                                                                                                                                                        |

### Metody według przeznaczenia {#methods-by-intent}

#### Cykl życia aplikacji (`operator`) {#app-lifecycle-operator}

| Metoda                                                         | Zwracana wartość       |
| -------------------------------------------------------------- | ---------------------- |
| `startApp({ name })`                                           | `ProcessInfoDto`       |
| `startAll()`                                                   | `ProcessInfoDto[]`     |
| `stopApp({ name, force?, timeout? })`                          | `{ success: boolean }` |
| `stopAll({ force? })`                                          | `{ count: number }`    |
| `restartApp({ name })`                                         | `ProcessInfoDto`       |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()`                                                 | `ProcessInfoDto[]`     |
| `reloadApp({ name })`                                          | `ProcessInfoDto`       |
| `scale({ name, process, instances })`                          | `ProcessInfoDto`       |

`scale` wymaga jawnie wskazanego zadeklarowanego procesu puli oraz dodatniej bezpiecznej liczby całkowitej.
Zwraca istniejący obiekt `ProcessInfoDto`; w polu `processes` można odczytać
zaobserwowane `instances` oraz niezmienione `declaredInstances` wybranej puli. Zmiana rozmiaru utrzymuje się do
restartu i pozostawia automatyczne skalowanie włączone. Właściciel egzekwuje skonfigurowane limity
puli i musi deklarować obsługę `processPoolResize@1`; starszy właściciel
odrzuci operację przed wykonaniem zmiany. Ta opcjonalna możliwość nie blokuje aktualizacji
backendu, gdy właściciel pozostaje bez zmian.

`restartAfterChange` to operacja automatycznego odświeżania źródeł używana przez tryb
watch w SDK. Należy przekazać kanoniczną nazwę aplikacji, generację oraz rewizję
deklaracji zaobserwowane w `getWatchStatus()`. Właściciel wykonania musi deklarować obsługę
`sourceRefresh@1`; przed restartem odrzuci nieaktualne powiązania, wyłączoną obserwację oraz aplikacje
przypięte do wydania. Odpowiedzią jest dokładny obiekt
`SourceRefreshReceipt` właściciela: `{ process, source }`. `process` potwierdza nową generację
w stanie online; `source` zawiera tę samą generację wraz z polami `name`, `directory` i
`definitionRevision`. Późniejszy odczyt inwentarza nie może zastąpić tego
potwierdzenia. Samo udane zbudowanie nie dowodzi, że aplikacja
załadowała nową wersję. Sondy kondycji aplikacji pozostają niezależne od potwierdzenia odświeżenia.

#### Inspekcja (`viewer`) {#inspection-viewer}

| Metoda                                | Zwracana wartość                                                        |
| ------------------------------------- | ----------------------------------------------------------------------- |
| `list()`                              | `ProcessInfoDto[]`                                                      |
| `getApp({ name })`                    | `ProcessInfoDto`                                                        |
| `status()`                            | `DaemonStatusDto`                                                       |
| `getMetrics({ name? })`               | `AggregatedMetricsDto`                                                  |
| `getHealth({ name? })`                | `AggregatedHealthDto`                                                   |
| `getLogs({ name?, lines? })`          | `LogEntryDto[]`                                                         |
| `inspect({ name })`                   | `AppDiagnosticsDto`                                                     |
| `inspectInstalledArtifacts({ names })` | Dowody zainstalowanych artefaktów dla każdej aplikacji                  |
| `getDependencyGraph({ name })`        | Obiekt grafu                                                            |
| `inspectSourceWatch({ name })`        | Bieżąca obserwacja źródeł aplikacji i ostatnie potwierdzenie właściciela |
| `getWatchStatus()`                    | `{ enabled, watching, apps: WatchedApplication[] }`                     |

#### Inspekcja właściciela i środowiska {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` zwraca
czysty znacznik kompilacji zaobserwowanego właściciela. Węzeł sprawdza swoją aktywną dzierżawę
kontrolera. W przypadku starszego właściciela weryfikuje nadzorowany proces oraz zapieczętowane środowisko uruchomieniowe
przed ponownym sprawdzeniem dzierżawy. Zwykłe odpytywanie statusu nie wykonuje skanowania dysku.
Zobacz [dopuszczanie wydań aplikacji](./releases.md#build-and-inspect).

`getEnv({ name })` zwraca zamaskowane wartości zmiennych środowiskowych. `revealEnv({ name })`
wymaga uprawnień administratora i udostępnia jawne wartości dopiero po potwierdzeniu zapisu przez
bazę audytu. Węzeł bez magazynu audytu nadal może zwracać wartości zamaskowane.

#### Sterowanie trybem watch (`operator`) {#watch-control-operator}

| Metoda                  | Zwracana wartość                                                 |
| ----------------------- | ---------------------------------------------------------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }`                             |
| `suspendSourceWatch`    | Wstrzymuje obserwację dla jednej aplikacji i zwraca jej potwierdzenie |
| `resumeSourceWatch`     | Przywraca rejestrację wskazaną przez to potwierdzenie            |
| `disableWatch()`        | `{ success: boolean }`                                           |

#### Administracja (`admin`) {#admin-admin}

| Metoda                                  | Zwracana wartość       |
| --------------------------------------- | ---------------------- |
| `shutdown({ force? })`                  | `{ success: boolean }` |
| `reloadConfig()`                        | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### Heartbeat (anonimowy) {#heartbeat-anonymous}

| Metoda   | Zwracana wartość             |
| -------- | ---------------------------- |
| `ping()` | `{ uptime, version, pid }`   |

#### Warstwa techniczna RPC (`admin`) {#rpc-plumbing-admin}

| Metoda                                  | Zwracana wartość                                            |
| --------------------------------------- | ----------------------------------------------------------- |
| `exec({ name, service, method, args })` | `unknown` (dowolna wartość zwrócona przez wywołaną metodę)  |

`exec` to metoda, przez którą kierowane jest polecenie `omnitron exec api users findById u_42`.
Jest ona **dostępna wyłącznie dla administratora** — wywoływanie dowolnych metod w
zarządzanej aplikacji jest operacją uprzywilejowaną.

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

Pominięcie uwierzytelniania na gnieździe Unix jest **celowe**: uprawnienia pliku `0o600`
oznaczają, że otworzyć je może wyłącznie UID demona. Jeśli system operacyjny zezwala ci
na zapis do gniazda, demon ufa żądaniu. TCP i HTTP
zawsze wymagają JWT.

## Klient demona — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operatora udostępnia typowanego klienta lokalnego przez
`@omnitron-dev/omnitron/operations`. Łączy się on z gniazdem Unix właściciela
demona i ma takie same uprawnienia jak lokalne CLI. Używaj go na hoście
operatora, nie w kodzie przeglądarkowym.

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

Klienci lokalni oraz klienci TCP dla floty współdzielą zarządzanie cyklem życia
połączenia. Współbieżne wywołania korzystają z jednej próby nawiązania
połączenia; zachowane uchwyty usług łączą się ponownie po podmianie backendu.
Nawiązywanie połączenia, sprawdzanie osiągalności i zamykanie mają osobne
limity. Utracona odpowiedź w trakcie przetwarzania odrzuca wywołanie bez jego
ponawiania. `@omnitron-dev/omnitron/operations` eksportuje również
`LONG_REQUEST_TIMEOUT`, `assertExecutionCapabilities`, `PLATFORM_PROBE`,
`parsePlatformProbe`, `planProvisioning`, `summariseProvisioning` oraz
`compileCustomRoutes` na potrzeby automatyzacji hosta i sprawdzania możliwości
środowiska. Przed aktualizacją aplikacji zachowującej klienta między
podmianami backendu zapoznaj się z opisem
[długotrwałych klientów RPC](./backend-handoff.md#long-lived-rpc-clients).

## Automatyczny restart i rosnące opóźnienie (backoff) {#auto-restart-and-backoff}

Aplikacje dziedziczą ustawienia `supervision` z ekosystemu. Dla pojedynczej
aplikacji możesz je nadpisać za pomocą `apps[].restartPolicy`. Domyślnie w
przesuwnym 60-sekundowym oknie może rozpocząć się do pięciu automatycznych
restartów. Pierwsza ponowna próba czeka 1 s. Kolejne próby w tym samym oknie
używają wykładniczego opóźnienia (backoff) sięgającego maksymalnie 30 s. Ustaw
`maxRestarts: 0` lub `enabled: false` w polityce restartu aplikacji, aby
wyłączyć automatyczne ponawianie.

Jeśli klasyczny skrypt wyczerpie pulę ponownych prób i ponownie ulegnie
awarii, właściciel oznacza go jako `crashed`, emituje zdarzenie
`app:escalated` i czeka dziesięć minut przed kolejną próbą z nowym limitem.
W przypadku procesów potomnych nadzorowanych przez Titan wyczerpanie budżetu
kończy automatyczne przywracanie danego procesu potomnego. Krytyczna awaria
procesu potomnego jest eskalowana do jego nadzorcy.

Użyj `omnitron stop <app>` w trakcie opóźnienia lub okresu wyciszenia
(cool-down), aby anulować oczekujące uruchomienie. Aplikacja pozostaje
zatrzymana do czasu zażądania nowego startu. Gdy wszystko będzie gotowe,
uruchom `omnitron start <app>`. Dla zatrzymanego stosu użyj
`omnitron stack start <project> <stack>`, aby przywrócić jego aplikacje
jednocześnie.

## Scenariusze awarii {#failure-scenarios}

| Scenariusz                                                    | Co robi demon                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Klasyczna aplikacja kończy pracę podczas żądanego zatrzymania | Oznacza aplikację jako zatrzymaną                                                                                                                                                                                                                                       |
| Klasyczna aplikacja kończy pracę nieoczekiwanie               | Zapisuje zakończenie procesu i stosuje skonfigurowaną politykę restartu                                                                                                                                                                                                 |
| Proces potomny zawiesza się (brak sygnału heartbeat)          | Sonda stanu (health probe) kończy się niepowodzeniem; restartuje proces po okresie karencji                                                                                                                                                                             |
| Awaria samego demona                                          | systemd / launchd uruchamia go ponownie; stan utrwalony w SQLite zostaje odtworzony                                                                                                                                                                                     |
| PID z pliku blokady żyje, ale demon się zawiesił              | `omnitron kill` wymusza usunięcie pliku blokady                                                                                                                                                                                                                         |
| Wyścig dwóch wywołań `omnitron up`                            | Drugie przegrywa rywalizację o blokadę PID i kończy pracę z błędem                                                                                                                                                                                                      |
| Błąd zapisu podczas utrwalania stanu                          | Loguje błąd; stan w pamięci działa dalej; kolejny zapis (flush) ponawia próbę                                                                                                                                                                                           |
| Brak miejsca na dysku                                         | Utrwalanie stanu i logi zgłaszają wyraźny błąd                                                                                                                                                                                                                          |
| Podział klastra (cluster.enabled)                             | Odizolowany kontroler traci uprawnienia dzierżawy PostgreSQL i przechodzi w rolę follower; workery odrzucają operacje nieodgrodzone (unfenced) lub ze starą epoką (zobacz [przełączanie awaryjne klastra](./cluster.md#connectivity-loss-and-database-failover)) |

## Podręcznik operacyjny {#operating-runbook}

| Cel                                                    | Polecenie                                                                                      |
| ------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Czy demon działa?                                      | `omnitron ping`                                                                                |
| Co aktualnie działa?                                   | `omnitron status` / `omnitron --json status`                                                   |
| Wymuszenie wyłączenia                                  | `omnitron down` (łagodne) lub `omnitron kill` (wymuszone)                                      |
| Zastosowanie zmienionej polityki uruchamiania demona   | Przygotuj i przejrzyj [podmianę backendu](./backend-handoff.md) lub zaplanuj restart           |
| Sprawdzenie właściciela blokady                        | `cat ~/.omnitron/daemon.pid`                                                                   |
| Sprawdzenie stanu podmiany/odzyskiwania                | `omnitron backend status`                                                                      |

Nie usuwaj pliku `daemon-state.db`, aby zresetować proces: przechowuje on
rejestry projektów i węzłów, zaszyfrowany magazyn tajnych danych (`state_kv`),
intencje wykonania oraz indeks kopii zapasowych (ewentualny starszy plik
`secrets.enc` jest importowany do `daemon-state.db` i usuwany przy pierwszym
załadowaniu). Odzyskuj te magazyny wyłącznie ze zweryfikowanej kopii zapasowej,
mając przejrzany plan utraty danych i wycofania zmian. Do zmian na procesach
używaj standardowych poleceń cyklu życia aplikacji i stosów.

## Antywzorce {#anti-patterns}

- **Ręczna edycja bazy stanu demona.** Utrwalony stan znajduje się w bazie
  SQLite (`~/.omnitron/data/daemon-state.db`), a nie w pliku JSON do ręcznej
  edycji. Schemat może się zmieniać; bezpośrednia ingerencja grozi błędami przy
  kolejnym restarcie. Do wprowadzania zmian stanu używaj CLI.
- **Uruchamianie dwóch demonów na tym samym katalogu `~/.omnitron/`.** Będą
  rywalizować o blokadę. Wiele demonów wymaga osobnych katalogów domowych.
- **Udostępnianie portu TCP bez tajnego klucza JWT w konfiguracji.** Dowolny
  klient łączący się z tym portem może co najmniej przeglądać stan, a przy
  domyślnych rolach także wykonywać operacje i administrować. Skonfiguruj
  uwierzytelnianie przed otwarciem portu `9700`.
- **Traktowanie `kill` jako rutynowej operacji.** Wymuszone zabicie procesu
  pomija łagodne zamykanie — oczekujące logi mogą zostać utracone, a procesy
  potomne mogą zostać przejęte przez proces init. Najpierw używaj `down`.
- **Usuwanie pliku blokady podczas pracy demona.** Prowadzi do niespójnego
  stanu, w którym mogą później uruchomić się dwa demony naraz.

## Aktualizacja środowiska uruchomieniowego ze źródeł {#updating-a-source-runtime}

W trybie sprzężonym (coupled) demon bezpośrednio nadzoruje procesy aplikacji.
Jego podmiana wymaga kontrolowanego okna serwisowego. Rezydujący właściciel
(resident owner) może utrzymać działające aplikacje podczas aktualizacji
backendu. Sprawdź raportowany tryb wykonywania przed wybraniem
[procedury przekazania](./backend-handoff.md).

1. Zapisz aktywną kompilację, włączone stosy, stany aplikacji oraz
   identyfikatory procesów na zdalnych węzłach. Zachowaj konfigurację demona,
   bazę kont, rejestr projektów, zależności uruchomieniowe i kompilacje
   potrzebne do wycofania zmian. Chroń trwałe wolumeny danych i istniejące
   rejestracje eksperymentów.
2. Zbuduj i zweryfikuj docelową rewizję osobno. Użyj dokładnej wersji
   `packageManager` z repozytorium i przetestuj zależności natywne z tym samym
   plikiem wykonywalnym Node, którego używa zainstalowana usługa. Umieść
   menedżer pakietów w stałej ścieżce dostępnej dla tej usługi.
3. Wyładuj nadzorcę systemu operacyjnego przed podmianą monitorowanej kopii
   roboczej. Poczekaj na zatrzymanie posiadanych procesów aplikacji. Wykonaj
   fast-forward na czystych kopiach roboczych i zainstaluj zależności ze
   zweryfikowanych plików blokad (lockfile); zachowaj pozostałe gałęzie oraz
   lokalną konfigurację.
4. Zainstaluj adapter każdej aplikacji źródłowej oraz Titan z jej zamrożonego
   pliku blokady (frozen lockfile). Muszą one rozwiązywać się do jednego
   fizycznego pakietu Titan. Demon może używać własnego SDK. Podczas
   aktualizacji starszej instalacji sprawdź możliwości aktywnego właściciela.
   Opublikowane wdrożenia korzystają ze swoich przypiętych artefaktów frameworka.
5. Zbuduj demona i Console z tej samej rewizji, a następnie przywróć nadzór
   systemu operacyjnego. Sprawdź każdy włączony stos i jego procesy potomne w
   odniesieniu do zapisanego stanu bazowego. Odpowiadający demon nie oznacza,
   że jego aplikacje zakończyły uruchamianie.
6. Przeładuj Console i zweryfikuj [kontrolę dostępu](./access.md),
   [tożsamość hosta i sesje SSH](./terminal.md), stan aplikacji oraz rekordy
   audytu. Przy lokalnej aktualizacji potwierdź, że procesy na zdalnych
   węzłach pozostały bez zmian.

Pozostaw niezmienne manifesty eksperymentów w nienaruszonym stanie, gdy
zapisane w nich drzewa pakietów są niedostępne. Odtwórz oryginalne środowisko
lub utwórz nowy zarejestrowany eksperyment; zmiana starych sum kontrolnych
unieważniłaby jego powtarzalność.


### Przekazanie wykonywania: granica architektury {#execution-handoff-architecture-boundary}

W trybie sprzężonym demon sterujący jest właścicielem nadzorców Titan PM,
kanałów IPC typu fork, wątków roboczych oraz routingu aplikacji. Workery fork
kończą działanie po rozłączeniu procesu nadrzędnego; mechanizm watchdog
wykrywający zakończenie rodzica oraz proces czyszczący zimnego startu
(cold-start janitor) egzekwują tę własność. Samo wyłączenie `stopAll` lub
ponowne wykorzystanie PID-ów doprowadziłoby albo do utraty workerów
działających w procesie, albo do powstania niezarządzanych procesów.

W trybie rezydującym osobno nadzorowany właściciel wykonywania wykorzystuje
Titan PM w celu obsługi procesów aplikacji, wątkami, polityką restartu,
przechwytywaniem logów, metrykami oraz rejestrem procesów potomnych między
podmianami backendu. Omnitron zachowuje orkiestrację projektów i RBAC,
komunikując się przez uwierzytelnione, lokalne RPC Netron. Przed podłączeniem
kontrolera należy zweryfikować prywatne gniazdo oraz trwałą tożsamość hosta;
samo istnienie PID nie jest dowodem tożsamości.

Przekazanie własności wymaga monotonicznej epoki odgrodzenia (fencing epoch)
i jednego aktywnego procesu zapisującego. Przygotuj nowy kontroler, uzgodnij
jego docelową konfigurację z rzeczywistym rejestrem hosta, a następnie
atomowo przekaż dzierżawę zapisu. Polecenia przenoszą epokę oraz identyfikator
operacji; host odrzuca stare procesy zapisujące i deduplikuje ponowienia.
Awaria kontrolera pozostawia bieżącą pracę pod nadzorem, natomiast nowe
modyfikacje zostają wstrzymane do czasu zweryfikowania autoryzacji i własności.
Telemetria korzysta z ograniczonego, obserwowalnego bufora i wznawia przesył z
potwierdzeniami zamiast cichej utraty danych.

Użyj [procedury przekazania backendu](./backend-handoff.md), aby sprawdzić
możliwości, przygotować kandydata, przełączyć kontrolery i zweryfikować
wycofanie zmian. Migracja istniejących workerów z trybu sprzężonego wymaga
jednego kontrolowanego restartu; jedynie workery już zarządzane przez host
wykonywania mogą przetrwać późniejsze aktualizacje demona sterującego.
Niezmienne środowiska uruchomieniowe aplikacji oraz rejestracje eksperymentów
muszą pozostać oddzielone od aktualizacji kontrolera.

## Zobacz też {#see-also}

- [Architektura](./architecture.md) — miejsce demona w szerszym kontekście
- [Orkiestrator](./orchestrator.md) — komponent, któremu demon przekazuje
  aplikacje
- [Dokumentacja usług](./services-reference.md) — wszystkie 35 usług RPC
  demona (36 wraz z zaimportowaną usługą `Health` oraz lokalną dla hosta
  `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — każde polecenie komunikujące się z tym demonem
