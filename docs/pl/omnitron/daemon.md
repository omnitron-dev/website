---
sidebar_position: 4
id: "pl/omnitron/daemon"
slug: "/pl/docs/omnitron/daemon"
title: "Demon"
description: "Długo działający nadzorca — jego cykl życia, stan oraz interfejs RPC."
locale: "pl"
canonicalId: "omnitron/daemon"
canonicalSha256: "1a378c6ff4b6e53f"
---

# Demon {#daemon}

Backend obsługuje CLI, Console oraz sieć mesh. W domyślnym trybie sprzężonym
zarządza również procesami aplikacji. Opcjonalne uruchamianie w trybie
rezydentnym utrzymuje te procesy w osobnym właścicielu, dzięki czemu backend
można zastąpić bez ich ponownego uruchamiania. Zobacz
[wymianę backendu](./backend-handoff.md), aby poznać informacje o początkowym
oknie serwisowym, obsługiwanych środowiskach, walidacji artefaktów i
odzyskiwaniu.

Poniższy cykl życia opisuje tryb sprzężony. W trybie rezydentnym wycofanie
backendu zachowuje właściciela; jawne zamknięcie nadal zatrzymuje aplikacje.

Zweryfikowano względem `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — główna klasa demona
- `daemon.rpc-service.ts` — usługa udostępniana przez Netron
- `daemon.module.ts` — konfiguracja powiązań modułu Titan
- `daemon-client.ts` — typowany klient RPC (używany przez CLI)
- `daemon-entry.ts` — samodzielny punkt wejścia
- `daemon-scheduler.ts` — harmonogram zadań okresowych
- `pid-manager.ts` — blokada pliku PID i okresowa kontrola aktywności procesów
- `daemon-state-store.service.ts` — transakcyjne przechowywanie stanu w SQLite
- `state-store.ts` — migawki aplikacji i intencja wykonania
- `execution-owner.ts` — niezależny właściciel aplikacji
- `backend-supervisor.ts` — strażnik (guardian) backendu
- `backend-upgrade.ts` — zwalidowane przekazanie (handoff) backendu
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

Węzeł master przygotowuje swoją bazę danych płaszczyzny sterowania, zanim Titan
gorliwie zainicjalizuje dostawców (providers). CLI działające na pierwszym
planie, odłączone CLI oraz natywny nadzór korzystają z tej samej ścieżki.
Skonfigurowana zmienna `OMNITRON_DATABASE_URL` wykorzystuje podaną bazę danych
bez tworzenia lokalnego kontenera PostgreSQL. Flaga `--no-infra` pomija
prowizjonowanie Dockera, ale nadal inicjalizuje schemat węzła master za pomocą
wspólnego mechanizmu migracji Kysera. Węzeł slave zachowuje swój cykl życia
SQLite i nie łączy się z PostgreSQL.

Podczas przekazania backendu ten etap weryfikuje jedynie zgodność schematu; nie
prowizjonuje bazy ani nie uruchamia migracji. Błędy bazy danych lub migracji
zatrzymują uruchamianie przed przejęciem właściciela rezydentnego lub
udostępnieniem nasłuchiwania, zachowując konkretną przyczynę w diagnostyce
rozruchu. Zmiany schematu należy przygotować przed wymianą backendu.

Polecenie `omnitron up` uruchamia odłączonego demona i zwalnia zarówno
referencje do procesu potomnego, jak i referencje IPC pętli zdarzeń. CLI
kończy działanie po przejściu kontroli gotowości, podczas gdy demon nadal
działa. Wyjście stderr z uruchamiania jest dopisywane do logu rozruchu
zgłaszanego przez polecenie, w tym błędy występujące zanim RPC stanie się
dostępne.

API węzłów udostępnia metody `getNodeDaemonStatus`, `getNodeDaemonHealth` oraz
`getNodeDaemonMetrics` dla każdego wpisanego węzła. Żądania lokalne
korzystają z tych samych odczytów aktywnego demona co CLI; żądania zdalne
korzystają z uwierzytelnionej sieci mesh. Wartość `reachable: false` zawiera
przyczynę błędu i brak odpowiedzi. Nie jest to werdykt dotyczący kondycji
(health), a błąd zdalny nigdy nie przełącza się awaryjnie na dane lokalnego
węzła.

### Zamykanie podczas uruchamiania {#shutdown-during-startup}

Demon rejestruje procedurę czyszczenia, zanim Titan zainstaluje swoje procedury
obsługi sygnałów. Jeśli podczas uruchamiania nadejdzie `SIGTERM` lub `SIGINT`,
demon przestaje rozpoczynać nowe etapy uruchamiania i włączone stosy. Pierwsze
zadanie zamykania Titan czeka na zakończenie bieżącej operacji uruchamiania
oraz każdego trwającego uruchamiania lub restartu monitora kondycji, zanim
procedura czyszczenia zamknie ich zasoby. Nadal obowiązuje istniejący limit czasu
zamykania Titan: operacja, która nie może się zakończyć, jest zgłaszana jako
błąd zamykania, a nie pomyślne czyszczenie.

Przerwane uruchamianie nie ogłasza zdarzenia `daemon.started` ani gotowości
zastępczego backendu. Diagnostyka uruchamiania pozostaje błędem, jeśli podczas
oczekiwania na zamknięcie faktycznie nie powiodła się jakaś operacja. Aplikacje
właściciela rezydentnego działają dalej, gdy kończy pracę wyłącznie jego
backend; jawne polecenie `omnitron down` nadal wysyła żądanie zatrzymania
aplikacji. Monitorowanie pętli zdarzeń oraz procedura obsługi sygnału
przeładowania są zwalniane razem z backendem.

## Menedżer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Zarządza plikiem blokady demona `~/.omnitron/daemon.pid`. Zakres
odpowiedzialności:

- **Przejęcie** podczas rozruchu: zapisuje `process.pid` do pliku przy użyciu
  otwarcia na wyłączność. Jeśli plik istnieje, a zapisany w nim PID nadal
  działa, uruchamianie jest przerywane.
- **Weryfikacja sygnatury.** Plik zawiera sygnaturę uruchomienia procesu
  (PID + odcisk czasu uruchomienia). Nieaktualny PID o tej samej wartości
  liczbowej co ponownie wykorzystany nowy proces jest wykrywany i traktowany
  jako martwy.
- **Kontrola aktywności.** Okresowe sprawdzanie upewnia się, że właściciel
  blokady nadal działa; przejmuje blokadę z powrotem, jeśli jej posiadacz
  uległ awarii bez jej zwolnienia.
- **Zwolnienie** przy `SIGTERM` / `SIGINT` / normalnym zakończeniu pracy.

Gdy `omnitron up` zgłasza komunikat „daemon already running”, zadziałało
właśnie to sprawdzenie.

## Magazyn stanu — `state-store.ts` {#state-store--state-storets}

Utrwala intencje demona w wierszu klucz/wartość **opartym na SQLite**
(`DaemonStateStore`, klucz `orchestrator:persisted-state` w tabeli `state_kv`)
umieszczonym razem z pozostałymi zasobami stanu demona (blokada PID, rejestr
projektów, rejestr węzłów, indeks kopii zapasowych). Transakcje SQLite w trybie
WAL eliminują ryzyko częściowego zapisu (torn write), przed którym chroniła
starsza metoda pliku JSON z użyciem `fsync` i atomowej zmiany nazwy. Zapisy są
serializowane przez wewnętrzny łańcuch obietnic (promise chain), dzięki czemu
kolejne wywołania `save()` nigdy się nie przeplatają; wywołujący korzystają z
synchronicznego API, a właściwy zapis jest oczekiwany w tle.

Każdy utrwalony wpis aplikacji zawiera `name`, `pid`, `status`,
`mode` (`classic` | `bootstrap`), `startedAt`, `restarts` oraz `port`:

| Tryb        | Kiedy                                                                    | Układ                                                          |
| ----------- | ------------------------------------------------------------------------ | -------------------------------------------------------------- |
| `classic`   | Aplikacja została uruchomiona przez klasyczny launcher (pojedynczy fork) | Jeden PID + status na aplikację                                |
| `bootstrap` | Aplikacja została uruchomiona przez nadzorcę PM (na każdy proces)        | PID + status dla każdego procesu, aplikacja nadrzędna agreguje |

**Migracja ze starszej wersji.** Przy pierwszym uruchomieniu kodu opartego na
SQLite, jeśli istnieje stary plik `~/.omnitron/state.json`, jest on raz
odczytywany, migrowany do wiersza SQLite i usuwany. Po tym kroku plik JSON już
nigdy się nie pojawia.

Stan jest utrwalany przy każdej zmianie statusu (uruchomienie, zatrzymanie,
awaria, restart). Awaria samego demona pozostawia wiersz w spójnym stanie —
przy kolejnym uruchomieniu demon odtwarza stan i ponownie uruchamia wszystko,
co działało.

### Uprawnienia plików i blokady SQLite {#file-permissions-and-sqlite-locks}

Stan, certyfikaty odzyskiwania oraz dziennik logów używają katalogów
(`0700`) i plików (`0600`) dostępnych wyłącznie dla właściciela w systemach
POSIX. Kontrole uprawnień dla otwartej bazy danych SQLite sprawdzają metadane
bez otwierania ani zamykania kolejnego deskryptora. Zamknięcie dowolnego
deskryptora dla tego samego i-węzła może anulować blokady SQLite procesu, w
tym sytuację, gdy deskryptor został otwarty wyłącznie w celu zaostrzenia
uprawnień
([wytyczne SQLite dotyczące blokad](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jeśli istniejące uprawnienia wymagają naprawy, Omnitron wykonuje operację bez
podążania za dowiązaniami symbolicznymi i z weryfikacją właściciela w osobnym,
krótko działającym procesie Node oraz sprawdza wynik. Bazy danych już
oznaczone jako prywatne nie wymagają procesu potomnego. Dowiązania symboliczne
oraz dodatkowe dowiązania twarde są odrzucane. Równoważna ochrona w systemie
Windows zależy od list ACL systemu operacyjnego; uprawnienia POSIX nie
zapewniają kontroli dostępu w Windows.

Dla aktywnych baz danych używaj API kopii zapasowych online SQLite. Nie kopiuj,
nie podmieniaj ani nie usuwaj plików WAL/SHM aktywnej bazy danych. Status
odzyskiwania przechowywany w pamięci nie stanowi wystarczającego dowodu do
aktywacji: przejścia schematu wymagają aktualnego, trwale odczytywalnego
certyfikatu identyfikującego działający backend i właściciela. Polecenie
`pnpm --filter @omnitron-dev/omnitron test:private-storage` weryfikuje
wzajemne wykluczanie procesów zapisujących między procesami, powtarzane odczyty,
widoczność zatwierdzonych zmian oraz uprawnienia plików względem skompilowanego
środowiska uruchomieniowego; potok CI uruchamia je przed zaakceptowaniem zmian.

## Harmonogram demona — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Niewielki zestaw zadań okresowych zarejestrowanych w `titan-scheduler` i
powiązanych z cyklem życia demona. Funkcja `registerDaemonJobs()` konfiguruje:

| Zadanie              | Częstotliwość                                      | Uwagi                                                   |
| -------------------- | -------------------------------------------------- | ------------------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (domyślnie 5 s)      | Odpytuje stan aplikacji, zapisuje przez `titan-metrics` |
| `log-rotation`       | 60 s                                               | `LogManager.checkRotation`                              |
| `session-cleanup`    | 5 min                                              | Tylko master (wymaga usługi uwierzytelniania / PG)      |
| `alert-evaluation`   | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko master (wymaga PG)                                |
| `fleet-heartbeat`    | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko master (wymaga PG)                                |

Zadania przeznaczone tylko dla węzła master są pomijane w samodzielnej
instalacji jednowęzłowej, w której usługi uwierzytelniania / alertów / floty nie
są podłączone.

## Konfiguracja demona {#daemon-configuration}

Własna konfiguracja demona (nie konfiguracja projektu / ekosystemu) znajduje
się w obiekcie `DEFAULT_DAEMON_CONFIG` — większość operatorów nigdy jej nie
modyfikuje. Wartości:

| Pole                             | Wartość domyślna                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------- |
| `socketPath`                     | `~/.omnitron/daemon.sock`                                                              |
| `port` (TCP)                     | `9700`                                                                                 |
| `host` (TCP)                     | `127.0.0.1`                                                                            |
| `httpPort`                       | `9800`                                                                                 |
| `pidFile`                        | `~/.omnitron/daemon.pid`                                                               |
| `stateFile`                      | `~/.omnitron/state.json`                                                               |
| `logDir`                         | `~/.omnitron/logs`                                                                     |
| `role`                           | `master`                                                                               |
| `cluster.enabled`                | `false`                                                                                |
| `cluster.discovery`              | `postgres`                                                                             |
| `cluster.clusterId`              | `'default'`                                                                            |
| `cluster.leaseTtlMs`             | `15 000 ms`                                                                            |
| `cluster.heartbeatInterval`      | `2 000 ms`                                                                             |
| `secrets.provider`               | `file` (aktywny sejf w SQLite `daemon-state.db`)                                       |
| `secrets.path`                   | `~/.omnitron/secrets.enc` (starsza ścieżka importu)                                    |
| `healthMonitor.intervalMs`       | `60 000` (1/min)                                                                       |
| `healthMonitor.concurrency`      | `20`                                                                                   |
| `healthMonitor.offlineTimeoutMs` | `90 000`                                                                               |
| `healthMonitor.startupTimeoutMs` | `120 000`                                                                              |
| `healthMonitor.pingEnabled`      | `true` (`pingTimeout` `5 000`, `sshTimeout` `10 000`, `omnitronCheckTimeout` `15 000`) |
| `healthMonitor.retentionDays`    | `90` (historia czasu działania)                                                        |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (24 h na segment paska)                                                   |

Wartości można nadpisać flagami CLI dla polecenia `omnitron up` lub w pliku
konfiguracyjnym demona (zaawansowane — nie jest to część konfiguracji
ekosystemu projektu).

### Limity żądań Console {#console-request-limits}

Demon współdzieli jeden limiter Netron między HTTP a WebSocket. Skonfiguruj
`requestRateLimit` w ustawieniach demona. Wartości domyślne to 3 000 żądań na
klienta i 6 000 łącznie w 60-sekundowym oknie. Przełączenie transportu lub
otwarcie kolejnej karty zużywa ten sam limit. Starsze ustawienie
`httpRateLimit` obejmuje oba punkty nasłuchujące. Jeśli ustawione są oba
parametry, pierwszeństwo ma `requestRateLimit`.

Bramka Console nadpisuje nagłówki `X-Forwarded-For` i `X-Real-IP` dla HTTP i
WebSocket. Przy domyślnym ustawieniu `trustProxy: false` klienci za tym samym
proxy współdzielą limit przypisany do adresu gniazda tego proxy. Ustaw
`trustProxy: true` wyłącznie wtedy, gdy dostęp do nadrzędnych punktów
nasłuchujących (upstream) jest ograniczony do tego zaufanego proxy. Lokalne
administracyjne gniazdo Unix ma własną granicę dostępu systemu operacyjnego.
[Budżety żądań Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Interfejs RPC — usługa `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Demon rejestruje `@Service({ name: 'OmnitronDaemon' })` na
szynie Netron. Zweryfikowano na podstawie
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.43/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Dla każdego żądania demon sprawdza następujące role.

| Rola | Członkowie | Metody |
| ---- | ---------- | ------ |
| Odczyt płaszczyzny sterowania | `viewer`, `operator`, `admin`, uwierzytelniona rola `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus`, `inspectSourceWatch` |
| Operacje płaszczyzny sterowania | `operator`, `admin`, uwierzytelniona rola `service_role` | `getEnv` (wartości zamaskowane), `attestApplicationOwner` |
| `operator` | `operator`, `admin` | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch`, `suspendSourceWatch`, `resumeSourceWatch` |
| `admin` | wyłącznie `admin` | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonimowa | każdy z dostępem do gniazda | `ping` (allowAnonymous) |

### Metody według przeznaczenia {#methods-by-intent}

#### Cykl życia aplikacji (`operator`) {#app-lifecycle-operator}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `startApp({ name })` | `ProcessInfoDto` |
| `startAll()` | `ProcessInfoDto[]` |
| `stopApp({ name, force?, timeout? })` | `{ success: boolean }` |
| `stopAll({ force? })` | `{ count: number }` |
| `restartApp({ name })` | `ProcessInfoDto` |
| `restartAfterChange({ name, generation, definitionRevision })` | `SourceRefreshReceipt` |
| `restartAll()` | `ProcessInfoDto[]` |
| `reloadApp({ name })` | `ProcessInfoDto` |
| `scale({ name, process, instances })` | `ProcessInfoDto` |

Metoda `scale` wymaga jawnie zadeklarowanego procesu puli oraz dodatniej bezpiecznej liczby całkowitej.
Zwraca istniejący obiekt `ProcessInfoDto`; aby sprawdzić zaobserwowaną liczbę `instances` oraz niezmienione `declaredInstances` dla wybranej puli, odczytaj pole `processes`. Zmiana rozmiaru obowiązuje do restartu i pozostawia automatyczne skalowanie włączone. Właściciel wymusza skonfigurowane granice puli i musi zgłaszać obsługę `processPoolResize@1`; starszy właściciel odrzuci żądanie przed wprowadzeniem zmian. Ta opcjonalna możliwość nie uniemożliwia aktualizacji backendu, gdy właściciel pozostaje bez zmian.

`restartAfterChange` to operacja automatycznego odświeżania źródeł używana przez
tryb watch w SDK. Przekaż kanoniczną nazwę aplikacji, generację oraz rewizję
deklaracji zaobserwowane w `getWatchStatus()`. Właściciel wykonania musi zgłaszać
obsługę `sourceRefresh@1`; przed restartem odrzuca on nieaktualne powiązania,
wyłączoną obserwację oraz aplikacje z przypiętym wydaniem. Odpowiedzią jest dokładne
potwierdzenie `SourceRefreshReceipt` od właściciela: `{ process, source }`. Pole
`process` potwierdza nową generację w stanie online; pole `source` zawiera tę samą
generację wraz z polami `name`, `directory` oraz `definitionRevision`. Późniejszego
odczytu inwentarza nie wolno traktować jako substytutu tego potwierdzenia. Samo
pomyślne zbudowanie nie dowodzi, że aplikacja je załadowała. Sondy kondycji aplikacji
pozostają niezależne od potwierdzenia odświeżenia.

#### Inspekcja (`viewer`) {#inspection-viewer}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `list()` | `ProcessInfoDto[]` |
| `getApp({ name })` | `ProcessInfoDto` |
| `status()` | `DaemonStatusDto` |
| `getMetrics({ name? })` | `AggregatedMetricsDto` |
| `getHealth({ name? })` | `AggregatedHealthDto` |
| `getLogs({ name?, lines? })` | `LogEntryDto[]` |
| `inspect({ name })` | `AppDiagnosticsDto` |
| `inspectInstalledArtifacts({ names })` | Dowody zainstalowanych artefaktów dla każdej aplikacji |
| `getDependencyGraph({ name })` | Obiekt grafu |
| `inspectSourceWatch({ name })` | Bieżąca obserwacja źródeł aplikacji oraz ostatnie potwierdzenie od właściciela |
| `getWatchStatus()` | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspekcja właściciela i środowiska {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` zwraca
znacznik czystej kompilacji obserwowanego właściciela. Węzeł sprawdza swoją aktywną
dzierżawę kontrolera. W przypadku starszego właściciela weryfikuje nadzorowany proces
oraz zapieczętowane środowisko uruchomieniowe, a następnie ponownie sprawdza dzierżawę.
Zwykłe odpytywanie statusu nie wykonuje skanowania dysku.
Zobacz: [dopuszczanie wydań aplikacji](./releases.md#build-and-inspect).

`getEnv({ name })` zwraca zamaskowane wartości zmiennych środowiskowych. `revealEnv({ name })`
wymaga uprawnień administratora i ujawnia jawne wartości dopiero po potwierdzeniu zapisu
przez bazę audytu. Węzeł bez magazynu audytu nadal może zwracać wartości zamaskowane.

#### Sterowanie obserwacją (`operator`) {#watch-control-operator}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `enableWatch({ apps? })` | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Wstrzymuje obserwację dla jednej aplikacji i zwraca jej potwierdzenie |
| `resumeSourceWatch` | Przywraca rejestrację wskazaną przez to potwierdzenie |
| `disableWatch()` | `{ success: boolean }` |

#### Administracja (`admin`) {#admin-admin}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `shutdown({ force? })` | `{ success: boolean }` |
| `reloadConfig()` | `{ success: boolean }` |
| `setMetricsEnabled({ name?, enabled })` | `{ success: boolean }` |

#### Heartbeat (anonimowy) {#heartbeat-anonymous}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `ping()` | `{ uptime, version, pid }` |

#### Warstwa techniczna RPC (`admin`) {#rpc-plumbing-admin}

| Metoda | Zwracana wartość |
| ------ | ---------------- |
| `exec({ name, service, method, args })` | `unknown` (wartość zwrócona przez wywołaną metodę) |

Przez `exec` przechodzi wywołanie `omnitron exec api users findById u_42`.
Jest ono **zastrzeżone dla administratora** — wywoływanie dowolnych metod
w zarządzanej aplikacji jest operacją uprzywilejowaną.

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

Pominięcie uwierzytelniania dla gniazda Unix jest **zamierzone**: tryb pliku `0o600`
oznacza, że może je otworzyć wyłącznie UID demona. Jeśli system operacyjny pozwala
na zapis do gniazda, demon ufa żądaniu. Transporty TCP i HTTP zawsze wymagają
uwierzytelniania JWT.

## Klient demona — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operatorskie udostępnia typowanego klienta lokalnego poprzez
`@omnitron-dev/omnitron/operations`. Łączy się on z gniazdem Unix właściciela
demona i ma takie same uprawnienia jak lokalne CLI. Używaj go na hoście
operatorskim, a nie w kodzie przeglądarki.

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

Klienci lokalni oraz klienci TCP floty współdzielą zarządzanie czasem życia połączenia.
Równoległe wywołania współdzielą jedną próbę nawiązania połączenia; zachowane uchwyty
usług ponownie nawiązują połączenie po podmianie backendu. Nawiązywanie połączenia,
osiągalność oraz zamykanie mają osobne limity. Utracona odpowiedź w trakcie
przesyłania odrzuca wywołanie bez ponawiania wywołania. Przed aktualizacją
aplikacji, która utrzymuje klienta pomiędzy podmianami backendu, zobacz:
[długo działające klienty RPC](./backend-handoff.md#long-lived-rpc-clients).

## Automatyczny restart i backoff {#auto-restart-and-backoff}

Aplikacje dziedziczą ustawienia `supervision` ekosystemu. Możesz je nadpisać dla
pojedynczej aplikacji za pomocą `apps[].restartPolicy`. Domyślnie w kroczącym oknie
60-sekundowym może rozpocząć się do pięciu automatycznych restartów. Pierwsza ponowna
próba czeka 1 s. Kolejne próby w tym samym oknie stosują backoff wykładniczy do 30 s.
Ustaw `maxRestarts: 0` lub `enabled: false` w polityce restartów aplikacji, aby
wyłączyć automatyczne ponawianie.

Jeśli klasyczny skrypt wyczerpie limit prób i ponownie zakończy się błędem, właściciel
oznacza go jako `crashed`, emituje zdarzenie `app:escalated` i czeka dziesięć minut
przed kolejną próbą z nową pulą restartów. W przypadku procesów potomnych nadzorowanych
przez Titan wyczerpanie puli kończy automatyczne przywracanie danego procesu potomnego.
Krytyczna awaria procesu potomnego jest eskalowana do jego nadzorcy.

Użyj `omnitron stop <app>` podczas backoffu lub okresu wyciszenia (cool-down), aby anulować
oczekujące uruchomienie. Aplikacja pozostaje zatrzymana do momentu zażądania ponownego
uruchomienia. Gdy wszystko będzie gotowe, uruchom `omnitron start <app>`. W przypadku
zatrzymanego stosu użyj `omnitron stack start <project> <stack>`, aby przywrócić jego
aplikacje jednocześnie.

## Scenariusze awarii {#failure-scenarios}

| Scenariusz | Działanie demona |
| ---------- | ---------------- |
| Klasyczna aplikacja kończy pracę podczas żądanego zatrzymania | Oznacza aplikację jako zatrzymaną |
| Klasyczna aplikacja kończy pracę nieoczekiwanie | Rejestruje zakończenie i stosuje skonfigurowaną politykę restartów |
| Proces potomny zawiesza się (brak heartbeat) | Sonda kondycji kończy się niepowodzeniem; restart po okresie karencji |
| Awaria samego demona | systemd / launchd uruchamia go ponownie; trwały stan SQLite jest odtwarzany |
| PID w pliku blokady żyje, ale demon się zawiesił | `omnitron kill` wymusza usunięcie blokady |
| Wyścig dwóch poleceń `omnitron up` | Drugie przegrywa blokadę PID i kończy się błędem |
| Błąd zapisu stanu w magazynie | Rejestruje błąd w logach; stan w pamięci jest utrzymywany; kolejny zapis ponawia próbę |
| Pełny dysk | Zapis stanu i logowanie kończą się jawnym błędem |
| Podział klastra (cluster.enabled) | Obie strony mogą wybrać lidera; problem rozwiązuje ręczne `step-down` |

## Instrukcja operacyjna {#operating-runbook}

| Cel                                                  | Polecenie                                                                                        |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Czy demon działa?                                    | `omnitron ping`                                                                                  |
| Co aktualnie działa?                                 | `omnitron status` / `omnitron --json status`                                                     |
| Wymuszenie zamknięcia                                | `omnitron down` (łagodne) lub `omnitron kill` (siłowe)                                           |
| Zastosowanie zmienionej polityki uruchamiania demona | Przygotuj i przejrzyj [wymianę backendu](./backend-handoff.md) lub zaplanuj ponowne uruchomienie |
| Sprawdzenie właściciela blokady                      | `cat ~/.omnitron/daemon.pid`                                                                     |
| Inspekcja stanu wymiany/odzyskiwania                 | `omnitron backend status`                                                                        |

Nie usuwaj pliku `daemon-state.db`, aby zresetować proces: przechowuje on
rejestracje projektów i węzłów, zaszyfrowany magazyn sekretów (`state_kv`),
intencję wykonania oraz indeks kopii zapasowych (ewentualny starszy plik
`secrets.enc` jest importowany do `daemon-state.db` i usuwany przy pierwszym
załadowaniu). Odtwarzaj te magazyny wyłącznie ze zweryfikowanej kopii zapasowej
na podstawie przejrzanego planu utraty danych i wycofania zmian. Do zmian
procesów używaj standardowych poleceń cyklu życia aplikacji i stosów.

## Antywzorce {#anti-patterns}

- **Ręczna edycja bazy danych stanu demona.** Utrwalony stan znajduje się
  w bazie SQLite (`~/.omnitron/data/daemon-state.db`), a nie w pliku JSON
  przeznaczonym do ręcznej edycji. Schemat może się zmieniać; bezpośrednia
  ingerencja grozi uszkodzeniem przy kolejnym uruchomieniu. Do wprowadzania
  zmian stanu używaj CLI.
- **Uruchamianie dwóch demonów na tym samym katalogu `~/.omnitron/`.** Będą
  rywalizować o blokadę. Wiele demonów wymaga osobnych katalogów domowych.
- **Udostępnianie portu TCP bez klucza tajnego JWT.** Każdy klient łączący się
  z tym portem uzyskuje co najmniej możliwość inspekcji, a przy domyślnych
  rolach także wykonywania operacji i administracji. Skonfiguruj
  uwierzytelnianie przed otwarciem portu `9700`.
- **Traktowanie `kill` jako rutynowego polecenia.** Siłowe zakończenie pomija
  łagodne zamykanie — oczekujące logi mogą zostać utracone, a procesy potomne
  mogą zostać przepięte do procesu init. Najpierw użyj `down`.
- **Usuwanie pliku blokady podczas działania demona.** Prowadzi to do
  niespójnego stanu, w którym później mogą uruchomić się dwa demony naraz.

## Aktualizacja środowiska uruchomieniowego ze źródeł {#updating-a-source-runtime}

W trybie sprzężonym demon bezpośrednio nadzoruje procesy aplikacji. Jego wymiana
wymaga kontrolowanego okna serwisowego. Rezydujący właściciel może utrzymać
działające aplikacje przez cały czas aktualizacji backendu. Sprawdź zgłaszany
tryb wykonania przed wyborem [procedury przekazania](./backend-handoff.md).

1. Zapisz aktywną kompilację, włączone stosy, stany aplikacji oraz identyfikatory
   PID procesów na zdalnych węzłach. Zachowaj konfigurację demona, bazę kont,
   rejestr projektów, zależności uruchomieniowe i kompilacje potrzebne do
   wycofania zmian. Zachowaj trwałe woluminy danych oraz istniejące rejestracje
   eksperymentów.
2. Zbuduj i zweryfikuj docelową rewizję osobno. Użyj dokładnie tej wersji
   `packageManager`, którą określa repozytorium, i przetestuj zależności
   natywne z użyciem pliku wykonywalnego Node wykorzystywanego przez
   zainstalowaną usługę. Przechowuj menedżer pakietów w stałej ścieżce dostępnej
   dla tej usługi.
3. Wyładuj nadzorcę systemu operacyjnego przed podmianą monitorowanego katalogu
   roboczego repozytorium. Poczekaj na zatrzymanie nadzorowanych procesów
   aplikacji. Przewiń do przodu (fast-forward) czyste kopie robocze i
   zainstaluj zależności ze zweryfikowanych plików lockfile; zachowaj pozostałe
   gałęzie oraz lokalną konfigurację.
4. Zainstaluj adapter każdej aplikacji źródłowej oraz pakiet Titan z jej
   zamrożonego pliku lockfile. Muszą one wskazywać na jeden fizyczny pakiet
   Titan. Demon może korzystać z własnego SDK. Podczas aktualizacji starszej
   instalacji sprawdź możliwości aktywnego właściciela. Opublikowane wdrożenia
   korzystają ze swoich przypiętych artefaktów frameworka.
5. Zbuduj demona i Console z tej samej rewizji, a następnie przywróć nadzór
   systemu operacyjnego. Porównaj każdy włączony stos i jego procesy potomne z
   zapisanym stanem bazowym. Odpowiadający demon nie oznacza, że jego aplikacje
   zakończyły już uruchamianie.
6. Odśwież Console i zweryfikuj [kontrolę dostępu](./access.md),
   [tożsamość hosta i sesje SSH](./terminal.md), kondycję aplikacji oraz wpisy
   audytu. Potwierdź, że przy lokalnej aktualizacji procesy na zdalnych węzłach
   pozostały niezmienione.

Nie naruszaj niezmiennych manifestów eksperymentów, gdy zapisane w nich drzewa
pakietów są niedostępne. Odtwórz oryginalne środowisko albo utwórz osobno
zapisany eksperyment; zmiana starych sum kontrolnych unieważniłaby jego
odtwarzalność.


### Przekazanie wykonania: granica architektoniczna {#execution-handoff-architecture-boundary}

W trybie sprzężonym demon sterujący jest właścicielem nadzorców Titan PM,
kanałów IPC dla procesów potomnych (fork), wątków roboczych oraz routingu
aplikacji. Procesy robocze typu fork kończą działanie po rozłączeniu procesu
nadrzędnego; tę zależność egzekwują watchdog wykrywający zakończenie procesu
nadrzędnego oraz mechanizm czyszczący uruchamiany przy zimnym starcie. Samo
wyłączenie `stopAll` lub ponowne użycie identyfikatorów PID prowadziłoby do
utraty workerów wewnątrzprocesowych albo do powstania niezarządzanych procesów.

W trybie rezydującym osobno nadzorowany właściciel wykonania wykorzystuje
Titan PM do obsługi procesami aplikacji, wątkami, polityką restartów,
przechwytywaniem logów, metrykami oraz rejestrem procesów potomnych niezależnie
od wymiany backendu. Omnitron zachowuje orkiestrację projektów i RBAC,
komunikując się przez uwierzytelniane, lokalne Netron RPC. Przed podłączeniem
kontrolera trzeba zweryfikować prywatne gniazdo oraz trwałą tożsamość hosta;
samo istnienie identyfikatora PID nie jest dowodem tożsamości.

Przekazanie własności wymaga monotonicznej epoki odgradzania (fencing epoch)
oraz jednego aktywnego procesu zapisującego. Przygotuj nowy kontroler,
uzgodnij jego docelową konfigurację z rzeczywistym rejestrem hosta, a następnie
atomowo przekaż dzierżawę zapisu. Polecenia przenoszą epokę oraz identyfikator
operacji; host odrzuca stare procesy zapisujące i deduplikuje ponowienia.
Awaria kontrolera pozostawia istniejące zadania pod nadzorem, natomiast nowe
modyfikacje są wstrzymywane do czasu potwierdzenia autoryzacji i własności.
Telemetria korzysta z ograniczonego, obserwowalnego bufora i wznawia transmisję
z potwierdzeniami zamiast cichej utraty danych.

Skorzystaj z [procedury przekazania backendu](./backend-handoff.md), aby
sprawdzić możliwości, przygotować kandydata, przełączyć kontrolery i zweryfikować
wycofanie zmian. Migracja istniejących procesów roboczych w trybie sprzężonym
wymaga jednego kontrolowanego restartu; późniejsze aktualizacje demona
sterującego mogą przetrwać wyłącznie procesy robocze już należące do hosta
wykonania. Niezmienne środowiska uruchomieniowe aplikacji oraz rejestracje
eksperymentów muszą pozostać odseparowane od aktualizacji kontrolera.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — gdzie demon wpisuje się w szerszy obraz
- [Orkiestrator](./orchestrator.md) — dokąd demon przekazuje aplikacje
- [Referencja usług](./services-reference.md) — wszystkie 35 usług RPC demona
  (36 wraz z zaimportowaną usługą `Health`, a ponadto lokalną dla hosta
  `OmnitronPreservedDataOwner`)
- [CLI](./cli.md) — wszystkie polecenia komunikujące się z tym demonem
