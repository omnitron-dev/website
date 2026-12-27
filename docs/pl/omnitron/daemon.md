---
sidebar_position: 4
id: "pl/omnitron/daemon"
slug: "/pl/docs/omnitron/daemon"
title: "Demon"
description: "Długo działający proces nadzorujący — jego cykl życia, stan oraz interfejs RPC."
locale: "pl"
canonicalId: "omnitron/daemon"
canonicalSha256: "b30f0cebbd1a4b26"
---

# Demon {#daemon}

Backend obsługuje CLI, Console oraz sieć mesh. W domyślnym trybie sprzężonym jest również właścicielem procesów aplikacji. Opcjonalne uruchamianie w trybie rezydentnym utrzymuje te procesy w osobnym procesie nadrzędnym (owner), dzięki czemu backend można podmienić bez ich restartowania. Zobacz [wymiana backendu](./backend-handoff.md), aby zapoznać się z początkowym oknem serwisowym, obsługiwanymi środowiskami, walidacją artefaktów i odzyskiwaniem po awarii.

Poniższy cykl życia opisuje tryb sprzężony. W trybie rezydentnym wycofanie backendu zachowuje proces właściciela; jawne zatrzymanie nadal zatrzymuje aplikacje.

Zweryfikowano względem `src/daemon/`:

:::filetree{title="daemon/"}
- `daemon.ts` — główna klasa demona
- `daemon.rpc-service.ts` — usługa udostępniana przez Netron
- `daemon.module.ts` — konfiguracja powiązań modułu Titan
- `daemon-client.ts` — typowany klient RPC (używany przez CLI)
- `daemon-entry.ts` — samodzielny punkt wejścia
- `daemon-scheduler.ts` — harmonogram zadań okresowych
- `pid-manager.ts` — blokada pliku PID i kontrola żywotności
- `daemon-state-store.service.ts` — transakcyjny magazyn stanu SQLite
- `state-store.ts` — migawki aplikacji i intencje wykonania
- `execution-owner.ts` — niezależny właściciel procesów aplikacji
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

## Uruchamianie i diagnostyka węzłów {#startup-and-node-diagnostics}

Węzeł master przygotowuje swoją bazę danych warstwy sterowania (control plane), zanim Titan zachłannie zainicjalizuje dostawców (providers). CLI działające na pierwszym planie, CLI odłączone oraz natywny nadzór współdzielą tę ścieżkę. Skonfigurowana zmienna `OMNITRON_DATABASE_URL` wykorzystuje wskazaną bazę danych bez tworzenia lokalnego kontenera PostgreSQL. Flaga `--no-infra` pomija aprowizację Dockera, ale nadal inicjalizuje schemat mastera przez współdzielony mechanizm migracji Kysera. Węzeł slave zachowuje swój cykl życia SQLite i nie łączy się z PostgreSQL.

Podczas przekazania backendu ten etap weryfikuje wyłącznie zgodność schematu; nie wykonuje aprowizacji ani migracji. Błędy bazy danych lub migracji przerywają uruchamianie przed przejęciem rezydentnego właściciela lub opublikowaniem nasłuchów, zachowując konkretną przyczynę w diagnostyce rozruchu. Zmiany schematu należy przygotować przed podmianą backendu.

`omnitron up` uruchamia odłączonego demona i zwalnia zarówno referencje do procesu potomnego, jak i do pętli zdarzeń IPC. CLI kończy działanie po przejściu testów gotowości, podczas gdy demon działa dalej. Wyjście `stderr` z fazy uruchamiania jest dopisywane do dziennika rozruchu zgłaszanego przez polecenie, w tym błędy występujące przed uruchomieniem RPC.

Dla wszystkich węzłów wpisanych do rejestru API Nodes udostępnia `getNodeDaemonStatus`, `getNodeDaemonHealth` oraz `getNodeDaemonMetrics`. Żądania lokalne korzystają z tych samych odczytów aktywnego demona co CLI; żądania zdalne używają uwierzytelnionej sieci mesh. `reachable: false` zawiera przyczynę niepowodzenia i brak odpowiedzi. Nie jest to ocena kondycji (health verdict), a niepowodzenie zdalne nigdy nie przełącza się awaryjnie na dane węzła lokalnego.

### Zamykanie podczas uruchamiania {#shutdown-during-startup}

Demon rejestruje procedury czyszczące, zanim Titan zainstaluje własne procedury obsługi sygnałów. Jeśli `SIGTERM` lub `SIGINT` nadejdzie podczas uruchamiania, demon przestaje rozpoczynać nowe fazy startu oraz włączone stosy. Pierwsze zadanie zamykania w Titan oczekuje na zakończenie bieżącej operacji startowej oraz wszelkich trwających operacji uruchomienia lub restartu monitora kondycji, zanim czyszczenie zamknie ich zasoby. Nadal obowiązuje dotychczasowy limit czasu zamykania Titan: operacja, która nie może się zakończyć, jest zgłaszana jako błąd zamykania, a nie pomyślne czyszczenie.

Przerwane uruchamianie nie ogłasza `daemon.started` ani gotowości zastępczego backendu. Diagnostyka startowa pozostaje błędem, jeśli podczas oczekiwania na zamknięcie faktycznie nie powiodła się jakaś operacja. Aplikacje należące do rezydentnego właściciela działają dalej, gdy kończy się wyłącznie sam backend; jawne `omnitron down` nadal żąda zatrzymania aplikacji. Monitorowanie pętli zdarzeń oraz procedura obsługi sygnału przeładowania są zwalniane razem z backendem.

## Menedżer PID — `pid-manager.ts` {#pid-manager--pid-managerts}

Zarządza plikiem blokady demona `~/.omnitron/daemon.pid`. Zakres odpowiedzialności:

- **Przejęcie (Acquire)** przy rozruchu: zapisuje `process.pid` do pliku przy użyciu wyłącznego otwarcia. Jeśli plik istnieje, a zapisany w nim PID wciąż żyje, działanie zostaje przerwane.
- **Weryfikacja sygnatury.** Plik zawiera sygnaturę uruchomienia procesu (PID + odcisk czasu startu). Nieaktualny PID o tej samej wartości liczbowej co nowy proces z puli ponownie przydzielonych identyfikatorów zostaje wykryty i uznany za martwy.
- **Kontrola żywotności (Liveness sweep).** Okresowe sprawdzanie upewnia się, że właściciel blokady nadal żyje; odzyskuje blokadę, jeśli jej posiadacz uległ awarii bez jej zwolnienia.
- **Zwolnienie (Release)** przy `SIGTERM` / `SIGINT` / normalnym zakończeniu.

Gdy `omnitron up` zgłasza „daemon already running", zadziałało właśnie to sprawdzenie.

## Magazyn stanu — `state-store.ts` {#state-store--state-storets}

Utrwala intencje demona w wierszu klucz/wartość **opartym na SQLite** (`DaemonStateStore`, klucz `state_kv` o nazwie `orchestrator:persisted-state`) współlokowanym z pozostałymi obszarami stanu demona (blokada PID, rejestr projektów, rejestr węzłów, indeks kopii zapasowych). Transakcje SQLite w trybie WAL eliminują ryzyko częściowego zapisu (torn write), przed którym chroniła starsza technika `fsync` + atomowa zmiana nazwy pliku JSON. Zapisy są szeregowane przez wewnętrzny łańcuch obietnic (promise chain), dzięki czemu kolejne wywołania `save()` nigdy się nie przeplatają; wywołujący korzystają z synchronicznego API, a rzeczywisty zapis jest oczekiwany w tle.

Każdy utrwalony wpis aplikacji rejestruje `name`, `pid`, `status`, `mode` (`classic` | `bootstrap`), `startedAt`, `restarts` oraz `port`:

| Tryb | Kiedy | Układ |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------ |
| `classic` | Aplikacja została uruchomiona przez klasyczny launcher (pojedynczy fork) | Jeden PID + status na aplikację |
| `bootstrap` | Aplikacja została uruchomiona przez nadzorcę PM (per proces) | PID + status na każdy proces, aplikacja nadrzędna agreguje |

**Migracja ze starszej wersji.** Przy pierwszym uruchomieniu kodu opartego na SQLite, jeśli istnieje stary plik `~/.omnitron/state.json`, jest on jednorazowo odczytywany, migrowany do wiersza SQLite i usuwany (unlink). Po tym plik JSON już nigdy nie wraca.

Stan jest utrwalany przy każdej zmianie statusu (start, zatrzymanie, awaria, restart). Awaria samego demona pozostawia wiersz w spójnym stanie — przy kolejnym uruchomieniu demon odtwarza stan i ponownie uruchamia wszystko, co wcześniej działało.

### Uprawnienia plików i blokady SQLite {#file-permissions-and-sqlite-locks}

Stan, certyfikaty odzyskiwania oraz dziennik logów używają w systemach POSIX katalogów dostępnych wyłącznie dla właściciela (`0700`) i plików (`0600`). Kontrole uprawnień otwartej bazy danych SQLite sprawdzają metadane bez otwierania ani zamykania kolejnego deskryptora. Zamknięcie dowolnego deskryptora dla tego samego i-węzła (inode) może anulować blokady SQLite procesu, w tym także wtedy, gdy deskryptor został otwarty wyłącznie w celu zaostrzenia uprawnień ([zalecenia dotyczące blokad SQLite](https://www.sqlite.org/howtocorrupt.html#_posix_advisory_locks_canceled_by_a_separate_thread_doing_close_)).

Jeśli istniejące uprawnienia wymagają naprawy, Omnitron wykonuje operację bez podążania za dowiązaniami symbolicznymi (no-follow) i ze sprawdzeniem właściciela w osobnym, krótko żyjącym procesie Node, a następnie weryfikuje wynik. Bazy danych, które są już prywatne, nie wymagają podprocesu. Dowiązania symboliczne oraz dodatkowe dowiązania twarde (hard links) są odrzucane. Równoważna ochrona w systemie Windows zależy od list ACL systemu operacyjnego; tryby POSIX nie ustanawiają kontroli dostępu w Windows.

Dla aktywnych baz danych używaj interfejsu API kopii zapasowych online SQLite. Nie kopiuj, nie zastępuj ani nie usuwaj plików WAL/SHM działającej bazy danych. Status odzyskiwania utrzymywany wyłącznie w pamięci nie stanowi wystarczającego dowodu do aktywacji: przejścia schematu wymagają aktualnego, trwale odczytywalnego certyfikatu identyfikującego działający backend i właściciela. Polecenie `pnpm --filter @omnitron-dev/omnitron test:private-storage` sprawdza międzyprocesowe wykluczanie piszących, powtarzalnych czytelników, widoczność zatwierdzonych zmian oraz uprawnienia plików względem skompilowanego środowiska uruchomieniowego; kompilacja CI uruchamia je przed zaakceptowaniem zmian.

## Harmonogram demona — `daemon-scheduler.ts` {#daemon-scheduler--daemon-schedulerts}

Niewielki zestaw zadań okresowych rejestrowanych w `titan-scheduler` i powiązanych z cyklem życia demona. Funkcja `registerDaemonJobs()` konfiguruje:

| Zadanie | Częstotliwość | Uwagi |
| -------------------- | -------------------------------------------- | -------------------------------------------- |
| `metrics-collection` | `monitoring.metrics.interval` (domyślnie 5 s) | Odpytuje stan aplikacji, zapisuje przez `titan-metrics` |
| `log-rotation` | 60 s | `LogManager.checkRotation` |
| `session-cleanup` | 5 min | Tylko master (wymaga usługi uwierzytelniania / PG) |
| `alert-evaluation` | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko master (wymaga PG) |
| `fleet-heartbeat` | `monitoring.healthCheck.interval` (domyślnie 15 s) | Tylko master (wymaga PG) |

Zadania przeznaczone wyłącznie dla mastera są pomijane w samodzielnej konfiguracji jednowęzłowej, w której usługi uwierzytelniania / alertów / floty nie są podłączone.

## Konfiguracja demona {#daemon-configuration}

Własna konfiguracja demona (nie konfiguracja projektu ani ekosystemu) znajduje się w obiekcie `DEFAULT_DAEMON_CONFIG` — większość operatorów nigdy jej nie modyfikuje. Wartości:

| Pole | Wartość domyślna |
| ------------------------------------ | ----------------------------------------------- |
| `socketPath` | `~/.omnitron/daemon.sock` |
| `port` (TCP) | `9700` |
| `host` (TCP) | `127.0.0.1` |
| `httpPort` | `9800` |
| `pidFile` | `~/.omnitron/daemon.pid` |
| `stateFile` | `~/.omnitron/state.json` |
| `logDir` | `~/.omnitron/logs` |
| `role` | `master` |
| `cluster.enabled` | `false` |
| `cluster.discovery` | `postgres` |
| `cluster.leaseTtlMs` | `15 000 ms` |
| `cluster.heartbeatInterval` | `2 000 ms` |
| `secrets.provider` | `file` |
| `secrets.path` | `~/.omnitron/secrets.enc` |
| `healthMonitor.intervalMs` | `60 000` (1/min) |
| `healthMonitor.concurrency` | `20` |
| `healthMonitor.offlineTimeoutMs` | `90 000` |
| `healthMonitor.retentionDays` | `90` (historia dostępności) |
| `healthMonitor.uptimeIntervalMs` | `86 400 000` (24 h na segment paska) |

Nadpisuj ją za pomocą flag CLI w poleceniu `omnitron up` lub pliku konfiguracyjnego demona (zaawansowane — nie jest częścią konfiguracji ekosystemu projektu).

### Limity żądań Console {#console-request-limits}

Demon współdzieli jeden mechanizm ograniczania Netron pomiędzy HTTP i WebSocket. Skonfiguruj `requestRateLimit` w ustawieniach demona. Jego domyślne wartości to 3 000 żądań na klienta oraz 6 000 łącznie w 60-sekundowym oknie. Zmiana transportu lub otwarcie kolejnej karty zużywa tę samą pulę. Starsze ustawienie `httpRateLimit` obejmuje oba nasłuchy. Jeśli istnieją oba ustawienia, pierwszeństwo ma `requestRateLimit`.

Bramka Console nadpisuje nagłówki `X-Forwarded-For` oraz `X-Real-IP` w protokołach HTTP i WebSocket. Przy domyślnym `trustProxy: false` klienci za tym samym serwerem proxy współdzielą limit przypisany do jego adresu gniazda. Ustaw `trustProxy: true` wyłącznie wtedy, gdy dostęp do nasłuchów nadrzędnych (upstream) jest ograniczony do tego zaufanego proxy. Lokalne administracyjne gniazdo Unix ma własną granicę dostępu systemu operacyjnego. [Budżety żądań Netron](../titan/netron/transports.md#share-a-request-budget-across-http-and-websocket)

## Powierzchnia RPC — usługa `OmnitronDaemon` {#rpc-surface--omnitrondaemon-service}

Demon rejestruje `@Service({ name: 'OmnitronDaemon' })` na
magistrali Netron. Zweryfikowano na podstawie
[`src/daemon/daemon.rpc-service.ts`](https://github.com/omnitron-dev/omni/blob/v0.4.40/apps/omnitron/src/daemon/daemon.rpc-service.ts).

Demon sprawdza następujące role dla każdego żądania.

| Rola         | Członkowie                           | Metody                                                                  |
| ------------ | ------------------------------------ | ----------------------------------------------------------------------- |
| Odczyt płaszczyzny sterowania | `viewer`, `operator`, `admin`, uwierzytelniona `service_role` | `list`, `getApp`, `status`, `getMetrics`, `getHealth`, `getLogs`, `inspect`, `inspectInstalledArtifacts`, `getDependencyGraph`, `getWatchStatus` |
| Operacje płaszczyzny sterowania | `operator`, `admin`, uwierzytelniona `service_role` | `getEnv` (zamaskowane wartości), `attestApplicationOwner` |
| `operator`   | `operator`, `admin`                  | `startApp`, `startAll`, `stopApp`, `stopAll`, `restartApp`, `restartAfterChange`, `restartAll`, `reloadApp`, `scale`, `enableWatch`, `disableWatch` |
| `admin`      | tylko `admin`                        | `shutdown`, `reloadConfig`, `setMetricsEnabled`, `exec`, `revealEnv` |
| anonimowy    | każdy z dostępem do gniazda           | `ping` (allowAnonymous) |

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

Metoda `scale` wymaga jawnie zadeklarowanego procesu puli oraz dodatniej bezpiecznej
liczby całkowitej. Zwraca istniejące `ProcessInfoDto`; należy odczytać `processes`,
aby uzyskać zaobserwowane `instances` wybranej puli oraz niezmienione `declaredInstances`.
Zmiana rozmiaru obowiązuje do ponownego uruchomienia i pozostawia włączone
automatyczne skalowanie. Właściciel egzekwuje skonfigurowane granice puli i musi
ogłaszać `processPoolResize@1`; starszy właściciel odrzuca operację przed
wprowadzeniem zmian. Ta opcjonalna możliwość nie blokuje aktualizacji backendu,
gdy właściciel pozostaje bez zmian.

Metoda `restartAfterChange` to operacja automatycznego odświeżania źródeł używana
przez tryb obserwacji SDK. Należy podać kanoniczną nazwę aplikacji, generację oraz
rewizję deklaracji zaobserwowaną w `getWatchStatus()`. Właściciel wykonania musi
ogłaszać `sourceRefresh@1`; przed restartem odrzuca nieaktualne powiązania,
wyłączoną obserwację oraz aplikacje z przypiętymi wydaniami. Odpowiedzią jest
dokładne potwierdzenie `SourceRefreshReceipt` od właściciela: `{ process, source }`.
Pole `process` potwierdza nową generację online; `source` zawiera tę samą generację
wraz z jej polami `name`, `directory` oraz `definitionRevision`. Późniejszy odczyt
inwentarza nie może zastępować tego potwierdzenia. Sama pomyślna kompilacja nie
dowodzi, że aplikacja załadowała nową wersję. Sondy stanu aplikacji pozostają
oddzielone od potwierdzenia odświeżenia.

#### Inspekcja (`viewer`) {#inspection-viewer}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `list()`                                                        | `ProcessInfoDto[]`               |
| `getApp({ name })`                                              | `ProcessInfoDto`                 |
| `status()`                                                      | `DaemonStatusDto`                |
| `getMetrics({ name? })`                                         | `AggregatedMetricsDto`           |
| `getHealth({ name? })`                                          | `AggregatedHealthDto`            |
| `getLogs({ name?, lines? })`                                    | `LogEntryDto[]`                  |
| `inspect({ name })`                                             | `AppDiagnosticsDto`              |
| `inspectInstalledArtifacts({ names })`                          | Dowody zainstalowanych artefaktów dla każdej aplikacji |
| `getDependencyGraph({ name })`                                  | Obiekt grafu                     |
| `inspectSourceWatch({ name })` | Bieżąca obserwacja źródeł aplikacji i ostatnie potwierdzenie właściciela |
| `getWatchStatus()`                                              | `{ enabled, watching, apps: WatchedApplication[] }` |

#### Inspekcja właściciela i środowiska {#owner-and-environment-inspection}

`attestApplicationOwner({ owner: { id, pid, startedAt }, epoch })` zwraca
czysty znacznik kompilacji obserwowanego właściciela. Węzeł sprawdza swoją aktywną
dzierżawę kontrolera. W przypadku starszego właściciela weryfikuje nadzorowany
proces i zapieczętowane środowisko uruchomieniowe przed ponownym sprawdzeniem
dzierżawy. Zwykłe odpytywanie statusu nie wykonuje skanowania dysku.
Zobacz [dopuszczanie wydań aplikacji](./releases.md#build-and-inspect).

`getEnv({ name })` zwraca zamaskowane wartości zmiennych środowiskowych. `revealEnv({ name })`
wymaga uprawnień administratora i udostępnia jawne wartości dopiero po potwierdzeniu
zapisu przez bazę audytową. Węzeł pozbawiony magazynu audytowego nadal może zwracać zamaskowane wartości.

#### Sterowanie obserwacją (`operator`) {#watch-control-operator}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `enableWatch({ apps? })`                                        | `{ watching: WatchedApplication[] }` |
| `suspendSourceWatch` | Wstrzymuje obserwację dla jednej aplikacji i zwraca jej potwierdzenie |
| `resumeSourceWatch` | Przywraca rejestrację zidentyfikowaną przez to potwierdzenie |
| `disableWatch()`                                                | `{ success: boolean }`           |

#### Administracja (`admin`) {#admin-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `shutdown({ force? })`                                          | `{ success: boolean }`           |
| `reloadConfig()`                                                | `{ success: boolean }`           |
| `setMetricsEnabled({ name?, enabled })`                         | `{ success: boolean }`           |

#### Heartbeat (anonimowy) {#heartbeat-anonymous}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `ping()`                                                        | `{ uptime, version, pid }`       |

#### Mechanika RPC (`admin`) {#rpc-plumbing-admin}

| Metoda                                                          | Zwraca                           |
| --------------------------------------------------------------- | -------------------------------- |
| `exec({ name, service, method, args })`                         | `unknown` (cokolwiek zwróci wywołana metoda) |

`exec` to metoda, przez którą kierowane jest polecenie `omnitron exec api users findById u_42`.
Jest ona **zastrzeżona dla administratora** — wywoływanie dowolnych metod w
zarządzanej aplikacji jest operacją uprzywilejowaną.

## Przepływ uwierzytelniania {#auth-flow}

Uwierzytelnianie jest celowo rozdzielone między warstwami transportu:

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

Pominięcie uwierzytelniania na gnieździe Unix jest **zamierzone**: uprawnienia pliku `0o600`
oznaczają, że otworzyć je może wyłącznie UID demona. Jeśli system operacyjny ufa
użytkownikowi na tyle, by zezwolić na zapis do gniazda, demon ufa żądaniu. Transporty TCP i HTTP
zawsze wymagają JWT.

## Klient demona — `daemon-client.ts` {#daemon-client--daemon-clientts}

API operatora udostępnia typowanego klienta lokalnego poprzez
`@omnitron-dev/omnitron/operations`. Łączy się on z gniazdem Unix właściciela
demona i ma takie same uprawnienia jak lokalne CLI. Należy trzymać go na hoście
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

Klienci lokalni oraz klienci TCP floty współdzielą obsługę cyklu życia połączenia.
Równoległe wywołania współdzielą jedną próbę połączenia; zachowane uchwyty usług
nawiązują ponowne połączenie po wymianie backendu. Nawiązanie połączenia, osiągalność
oraz rozłączanie mają osobne limity czasowe. Utracona odpowiedź w trakcie przesyłania
odrzuca wywołanie bez jego ponawiania. Zobacz
[długotrwałe klienty RPC](./backend-handoff.md#long-lived-rpc-clients) przed
aktualizacją aplikacji, która zachowuje klienta pomiędzy wymianami backendu.

## Automatyczny restart i backoff {#auto-restart-and-backoff}

Aplikacje dziedziczą ustawienia `supervision` ekosystemu. Można je nadpisać dla
pojedynczej aplikacji za pomocą `apps[].restartPolicy`. Domyślnie w kroczącym
60-sekundowym oknie może rozpocząć się maksymalnie pięć automatycznych restartów.
Pierwsza ponowna próba czeka 1 s. Kolejne próby w tym samym oknie stosują
wykładnicze opóźnienie (backoff) do 30 s. Aby wyłączyć automatyczne ponawianie,
należy ustawić `maxRestarts: 0` lub `enabled: false` w polityce restartu aplikacji.

Jeśli klasyczny skrypt wykorzysta swoje próby i ponownie ulegnie awarii, właściciel
oznacza go jako `crashed`, emituje `app:escalated` i czeka dziesięć minut przed
ponowną próbą z odnowionym budżetem. W przypadku procesów potomnych nadzorowanych
przez Titan wyczerpanie budżetu kończy automatyczne odzyskiwanie danego procesu
potomnego. Awaria krytycznego procesu potomnego jest eskalowana do jego nadzorcy.

Użyj `omnitron stop <app>` podczas opóźnienia (backoff) lub okresu wyciszenia,
aby anulować oczekujące uruchomienie. Aplikacja pozostaje zatrzymana do momentu
zażądania nowego startu. Gdy wszystko będzie gotowe, uruchom `omnitron start <app>`.
W przypadku zatrzymanego stosu użyj `omnitron stack start <project> <stack>`,
aby przywrócić jego aplikacje jednocześnie.

## Scenariusze awarii {#failure-scenarios}

| Scenariusz                                | Działanie demona                                                  |
| ----------------------------------------- | ----------------------------------------------------------------- |
| Klasyczna aplikacja kończy pracę podczas żądanego zatrzymania | Oznacza aplikację jako zatrzymaną             |
| Klasyczna aplikacja kończy pracę nieoczekiwanie | Rejestruje zakończenie i stosuje skonfigurowaną politykę restartu |
| Proces potomny zawiesza się (brak sygnału heartbeat) | Sonda stanu kończy się niepowodzeniem; restart po okresie karencji |
| Sam demon ulega awarii                    | systemd / launchd uruchamia go ponownie; utrwalony stan SQLite jest odtwarzany |
| PID z pliku blokady żyje, ale demon się zawiesił | `omnitron kill` wymusza usunięcie blokady                  |
| Wyścig dwóch `omnitron up`                | Drugie wywołanie przegrywa blokadę PID; kończy się błędem         |
| Awaria pamięci masowej podczas zapisu stanu | Loguje błąd; stan w pamięci działa dalej; kolejny zapis ponawia próbę |
| Pełny dysk                                | Zapis stanu + logi kończą się jawnym błędem                       |
| Podział klastra (cluster.enabled)         | Obie strony mogą wybrać lidera; ręczne `step-down` rozwiązuje konflikt |

## Procedury operacyjne {#operating-runbook}

| Cel                                                  | Polecenie                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Czy demon działa?                                    | `omnitron ping`                                                                       |
| Co jest obecnie uruchomione?                         | `omnitron status` / `omnitron --json status`                                          |
| Wymuszenie zamknięcia                                | `omnitron down` (łagodne) lub `omnitron kill` (wymuszone)                             |
| Zastosowanie zmienionej polityki uruchamiania demona | Przygotuj i przejrzyj [wymianę backendu](./backend-handoff.md) lub zaplanuj restart   |
| Sprawdzenie posiadacza blokady                       | `cat ~/.omnitron/daemon.pid`                                                          |
| Inspekcja stanu wymiany/odzyskiwania                 | `omnitron backend status`                                                             |

Nie usuwaj pliku `daemon-state.db`, aby zresetować proces: przechowuje on również
rejestracje projektów i węzłów, intencję wykonania oraz indeks kopii zapasowych.
Usunięcie pliku `secrets.enc` niszczy sejf dostawcy plikowego. Odzyskuj te magazyny
wyłącznie ze zweryfikowanej kopii zapasowej wraz z przejrzanym planem dotyczącym
utraty danych i wycofania zmian. Do zmian w procesach używaj standardowych poleceń
cyklu życia aplikacji i stosu.

## Antywzorce {#anti-patterns}

- **Ręczna edycja bazy stanu demona.** Trwały stan znajduje się w bazie
  SQLite (`~/.omnitron/data/daemon-state.db`), a nie w ręcznie edytowalnym
  pliku JSON. Schemat może ewoluować; bezpośrednia ingerencja grozi
  uszkodzeniem przy kolejnym restarcie. Do wprowadzania zmian stanu używaj CLI.
- **Uruchamianie dwóch demonów dla tego samego katalogu `~/.omnitron/`.**
  Rywalizują one o blokadę. Wiele demonów wymaga osobnych katalogów domowych.
- **Udostępnianie portu TCP bez sekretu JWT.** Każdy, kto ma dostęp do portu,
  może co najmniej odczytywać dane, a przy domyślnych rolach także wykonywać
  operacje i administrować. Skonfiguruj uwierzytelnianie przed otwarciem portu `9700`.
- **Traktowanie `kill` jako rutynowego polecenia.** Wymuszone zabicie pomija
  łagodne zamykanie — oczekujące logi mogą zostać utracone, a procesy potomne
  mogą zostać przypisane do procesu init. Najpierw użyj `down`.
- **Usuwanie pliku blokady podczas pracy demona.** Powoduje niespójny stan,
  w którym mogą następnie uruchomić się dwa demony.

## Aktualizacja środowiska uruchomieniowego ze źródeł {#updating-a-source-runtime}

W trybie sprzężonym demon bezpośrednio nadzoruje procesy aplikacji. Jego wymiana
wymaga kontrolowanego okna serwisowego. Właściciel rezydentny potrafi utrzymać
działające aplikacje podczas aktualizacji backendu. Sprawdź zgłaszany tryb
wykonania przed wyborem [procedury przekazania](./backend-handoff.md).

1. Zapisz aktywną kompilację, włączone stosy, stany aplikacji oraz identyfikatory
   procesów na zdalnych węzłach. Zachowaj konfigurację demona, bazę kont, rejestr
   projektów, zależności środowiska uruchomieniowego i kompilacje potrzebne do
   wycofania zmian. Zabezpiecz trwałe wolumeny danych i istniejące rejestracje
   eksperymentów.
2. Zbuduj i zweryfikuj docelową rewizję oddzielnie. Użyj dokładnie tej wersji
   `packageManager`, która jest określona w repozytorium, i przetestuj natywne
   zależności za pomocą pliku wykonywalnego Node używanego przez zainstalowaną
   usługę. Utrzymuj menedżer pakietów w stałej ścieżce dostępnej dla tej usługi.
3. Wyładuj nadzorcę systemu operacyjnego przed podmianą monitorowanej kopii
   roboczej. Poczekaj na zatrzymanie posiadanych procesów aplikacji. Przesuń
   czyste kopie robocze metodą fast-forward i zainstaluj pakiety ze
   zweryfikowanych plików lockfile; zachowaj inne gałęzie oraz lokalną
   konfigurację.
4. Zainstaluj adapter każdej aplikacji źródłowej oraz pakiet Titan z jej
   zamrożonego pliku lockfile. Muszą one wskazywać na jeden fizyczny pakiet
   Titan. Demon może korzystać z własnego SDK. Podczas aktualizacji starszej
   instalacji sprawdź możliwości aktywnego właściciela. Opublikowane wdrożenia
   korzystają z przypiętych artefaktów frameworka.
5. Zbuduj demona i Console z tej samej rewizji, a następnie przywróć nadzór
   systemu operacyjnego. Porównaj każdy włączony stos i jego procesy potomne z
   zapisanym stanem bazowym. Odpowiadający demon nie oznacza, że jego aplikacje
   zakończyły uruchamianie.
6. Odśwież Console i zweryfikuj [kontrolę dostępu](./access.md),
   [tożsamość hosta SSH i sesje](./terminal.md), kondycję aplikacji oraz zapisy
   audytu. Potwierdź, że przy lokalnej aktualizacji procesy na zdalnych węzłach
   pozostały niezmienione.

Zachowaj niezmienne manifesty eksperymentów w nienaruszonym stanie, gdy zapisane
w nich drzewa pakietów są niedostępne. Odtwórz pierwotne środowisko albo utwórz
nowy wpis eksperymentu pod osobnym identyfikatorem; zmiana starych skrótów
unieważniłaby jego odtwarzalność.


### Przekazanie wykonania: granica architektury {#execution-handoff-architecture-boundary}

W trybie sprzężonym demon sterujący jest właścicielem nadzorców Titan PM,
kanałów IPC dla procesów fork, wątków roboczych oraz routingu aplikacji. Procesy
robocze typu fork kończą działanie po rozłączeniu procesu nadrzędnego; mechanizmy
parent-death watchdog oraz cold-start janitor egzekwują tę własność. Samo
wyłączenie `stopAll` lub ponowne użycie identyfikatorów PID doprowadziłoby do
utraty wątków działających wewnątrz procesu albo powstania niezarządzanych
procesów.

W trybie rezydentnym niezależnie nadzorowany właściciel wykonania wykorzystuje
Titan PM przy obsłudze procesów aplikacji, wątków, polityki restartów,
przechwytywania logów, metryk oraz rejestru procesów potomnych pomiędzy wymianami
backendu. Omnitron zachowuje orkiestrację projektów oraz RBAC, komunikując się
przez uwierzytelnione, lokalne wywołania Netron RPC. Przed podłączeniem
kontrolera należy zweryfikować prywatne gniazdo oraz trwałą tożsamość hosta;
samo istnienie PID nie stanowi dowodu tożsamości.

Przekazanie własności wymaga monotonicznej epoki odgradzającej (fencing epoch)
oraz jednego aktywnego zapisującego. Przygotuj nowy kontroler, uzgodnij jego
pożądaną konfigurację z rzeczywistym rejestrem hosta, a następnie atomowo przekaż
dzierżawę zapisu. Polecenia przenoszą epokę oraz identyfikator operacji; host
odrzuca starych zapisujących i deduplikuje ponowienia. Awaria kontrolera
pozostawia dotychczasowe zadania pod nadzorem, natomiast nowe mutacje zostają
wstrzymane do czasu zweryfikowania autoryzacji i własności. Telemetria korzysta z
ograniczonego, obserwowalnego bufora i wznawia działanie z potwierdzeniami
zamiast cichej utraty danych.

Skorzystaj z [procedury przekazania backendu](./backend-handoff.md), aby
sprawdzić możliwości, przygotować kandydata, przełączyć kontrolery i zweryfikować
wycofanie zmian. Migracja istniejących procesów roboczych w trybie sprzężonym
wymaga jednego kontrolowanego restartu; jedynie procesy robocze już będące
własnością hosta wykonania mogą przetrwać późniejsze aktualizacje demona
sterującego. Niezmienne środowiska uruchomieniowe aplikacji oraz rejestracje
eksperymentów muszą pozostać odseparowane od aktualizacji kontrolera.

## Zobacz także {#see-also}

- [Architektura](./architecture.md) — gdzie demon wpisuje się w szerszy obraz
  systemu
- [Orkiestrator](./orchestrator.md) — do czego demon przekazuje aplikacje
- [Dokumentacja usług](./services-reference.md) — wszystkie 19 usług RPC
- [CLI](./cli.md) — każde polecenie komunikujące się z tym demonem
