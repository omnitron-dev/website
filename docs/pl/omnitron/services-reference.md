---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Każda usługa RPC udostępniana przez demona — nazwy, metody i role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "9f3f638794cce52e"
---

# Dokumentacja usług {#services-reference}

Sprawdź identyfikator usługi oraz liczbę metod publicznych dla [zaindeksowanego źródła](../reference/api-index.mdx) poniżej. Role, ograniczenia transportowe oraz włączone moduły określają, jakie wywołania może wykonać klient. Lokalny administrator i zarejestrowany węzeł równorzędny (peer) korzystają z różnych usług do przeglądu transferu przepływu (flow). [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę ponownie z poziomu katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własnym, pobranym osobno repozytorium źródłowym Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi health z Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ----------------------------- | ------ | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterowania i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszana (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty viewer oraz zmiany zasobów przez operatora |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy przeglądają grafy i przesyłają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczaniem oraz potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, odwołuje, dostarcza oraz sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu na potrzeby sondowania węzła równorzędnego oraz potwierdzenia. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inwentarz viewer, sterowanie kontenerami operatora, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inwentarz viewer, operacje na pakietach (bundle) operatora, naprawa przez admina, ćwiczenia i przejścia systemowe |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 88 | Odczyty i przeglądy viewer, uruchamianie/zatrzymywanie przez operatora, administrator zarządza rejestracjami, przeładowaniami lokalnej bramy, zweryfikowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz viewer, podgląd testów, logi, budowanie i atestacja operatora, czyszczenie i nadpisania admina |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju operatora, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżona naprawa oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Statystyki uwierzytelnionego przekaźnika |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przyjmowanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ----------------------------- | ------ | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty oraz ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją chronioną rolami fasadę metryk oraz importuje usługę health z Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); operator/płaszczyzna sterowania `flush`; admin `cleanup` oraz `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, jakie metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowaną ekspozycję raportuje jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa konwencji PascalCase w postaci `Omnitron<Subsystem>` bez
sufiksu wersji. `Health@1.0.0` stanowi wyjątek i nie zostanie
przemianowany: ten identyfikator jest własną wersjonowaną formą Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc nie leży w gestii omnitron, by go zmieniać. Odpytuj go z uwzględnieniem
sufiksu.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon loguje identyfikatory, którymi dysponuje.
Lista ta jest **nadzbiorem** niniejszej strony: zarządzane aplikacje rejestrują
swoje własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie świadczy o tym, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią dokładnie to samo pod spodem. Typowane interfejsy
klienta są publikowane z podścieżki `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać
bez typowania przez `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które możesz wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdziesz w `src/services/<name>.rpc-service.ts`
oraz w importowanych stamtąd typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora (przekroczenie
wartości metryki, awaria aplikacji N razy itp.).

| Metoda | Efekt |
| ------ | ----- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja reguły (opcjonalne `expectedRevision` chroni przed współbieżnymi edycjami) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznaczenie jako potwierdzonego |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby odwzorować stan odczytu dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń odczytu skrzynki alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczniki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Efekt |
| ------ | ----- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca JWT + identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie wygasania sesji |
| `signOut({sessionId})` | Zamknięcie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (identyfikator sesji / token stanowi
poświadczenie). `getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — dowolny uwierzytelniony wywołujący, operujący na
własnej tożsamości (bez ograniczenia do roli admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie oraz harmonogramowanie.

| Metoda | Efekt |
| ------ | ----- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Przechwycenie `storage-objects` (jawny bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza bazy danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Każdy skonfigurowany harmonogram |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, kolejne uruchomienia oraz pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Wniosek o anulowanie dokładnie wskazanej, zweryfikowanej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie własności przez backend; nigdy nie ponawia efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora o dopuszczeniu nowej kopii zapasowej przy jednoczesnym zachowaniu nieznanego wyniku oraz ograniczenia przywracania; dostępne od 0.4.13 |

Sterowane poleceniami `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda modyfikacja wymaga roli `admin`.

Identyfikator operacji identyfikuje pojedynczą próbę;
jego ponowne użycie nie uruchamia ponownie kopii zapasowej ani przywracania. Odczytaj najnowsze potwierdzenie
przed anulowaniem lub uzgodnieniem (reconciliation): zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już wprowadzonych przez przywracanie. Uzgadnianie obserwuje
zarejestrowany zasób wykonania; nie może wywnioskować powodzenia na podstawie brakującego procesu ani
ponownie odtworzyć niepotwierdzonej operacji. Przegląd administracyjny rejestruje uwierzytelnionego aktora
i dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review), aby poznać warunki dopuszczenia w trybie online/offline
oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odmawia wykonania: należy użyć przepływu pracy wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek mutacją; poprzednie wydanie należy wybrać w przepływie pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktu |
| `listDeployableApps()` | Pusta lista: brak zainstalowanego wykonawcy artefaktów dla poszczególnych aplikacji |

Historyczne etykiety strategii są przechowywane jako odnotowane wywołania, a nie dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanuje lokalnego Dockera |
| `discoverNodes({hosts})` | Skanuje podane hosty przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad Netron. Aplikacja webowa subskrybuje tutaj aktualizacje UI na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Rejestruje subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuwa subskrypcję należącą do połączenia wywołującego |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody są dostępne dla obserwatorów (`viewer`). Publikowanie odbywa się wewnętrznie w demonie.

Typowane stałe kanałów oraz ładunki zdarzeń są eksportowane z
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — w tym `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, a także typy `DaemonEvent<T>` i `EventChannel`):

```typescript
import {
  APP_EVENTS,
  ALERT_EVENTS,
  DAEMON_EVENT_TASK,
  type DaemonEvent,
  type EventChannel,
} from '@omnitron-dev/omnitron/dto/events';

const channels: EventChannel[] = [
  APP_EVENTS.STARTED,
  APP_EVENTS.CRASHED,
  ALERT_EVENTS.FIRED,
];

function handleDaemonEvent(event: DaemonEvent) {
  if (event.channel === ALERT_EVENTS.FIRED) {
    console.warn(`[${DAEMON_EVENT_TASK}]`, event.data);
  }
}
```

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Operacje międzywęzłowe na flocie: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja pojedynczego węzła |
| `getSummary()` | Zagregowany stan zdrowia i liczebności |
| `registerNode(registration)` | Dodaje węzeł do floty |
| `removeNode({nodeId})` | Usuwa węzeł |
| `setRole({nodeId, role})` | Awansuje lub degraduje rolę węzła |
| `drainNode({nodeId})` | Opróżnia węzeł z uruchomionych obciążeń |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`)
wymagają roli `operator`. Harmonogram rejestruje lokalną aktywność (liveness) względem własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — wykonują na życzenie sprawdzenia HTTP / TCP / DB.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sprawdza jedną aplikację |
| `checkApps()` | Sprawdza każdą aplikację |
| `checkInfrastructure()` | Sprawdza Postgres / Redis / itd. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobiera końcowe logi jednego kontenera |
| `startContainer({container})` | Uruchamia zarządzany kontener |
| `stopContainer({container})` | Zatrzymuje zarządzany kontener |
| `removeContainer({container})` | Usuwa zarządzany kontener |
| `reviewStack` | Przeprowadza inspekcję istniejącej infrastruktury stosu pod kątem jej zachowania bez uzgadniania stanu |
| `provisionStack` / `inspectHostServices` | Uzgadnia lub bada infrastrukturę na hoście wykonawczym |
| `observeHostStartup` | Odpytuje wybrane jednostki hosta bez odczytu wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikuje i wybiera sprawdzony moduł Lua na zachowanej bramce w ramach zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguruje własność ruchu przychodzącego lub odczytuje stan skonfigurowany/zaobserwowany |
| `checkHostIngress` / `validateHostIngress` | Sprawdza proponowaną zmianę i waliduje dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikuje lub usuwa ruch przychodzący właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywraca właściciela lub cofa przejęcie przy użyciu oczekiwanej generacji |
| `recoverHostIngress` | Odzyskuje przerwaną publikację ruchu przychodzącego |

Obserwatorzy (`viewer`) mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie
i usuwanie kontenerów wymaga roli operatora lub administratora. Szczegóły połączeń,
aprowizacja, inspekcja hosta oraz wybór bramki dopuszczają operatorów, administratorów
i uwierzytelnione maszyny. Konfiguracja ruchu przychodzącego, wycofanie przejęcia
oraz odzyskiwanie wymagają roli `admin` lub `service_role`. Poświadczenie usługi
przyznaje dostęp wyłącznie do tych metod, które je akceptują.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Działanie |
| ------ | --------- |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Pojedynczy pod |
| `deletePod({name, namespace?})` | Usuwa poda |
| `getPodLogs({name, namespace?, tail?})` | Pobiera końcowe logi |
| `listDeployments({namespace?})` | Lista wdrożeń (Deployments) |
| `scaleDeployment({name, replicas, namespace?})` | Skaluje wdrożenie |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Lista usług (Services) |
| `execInPod({pod, command, namespace?})` | Uruchamia polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje logi |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów na aplikację |
| `getIngestionStats()` | Sumy logów przyjętych / odrzuconych oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów od najstarszego (domyślnie 100) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Należy zwrócić uwagę,
że filtr pełnotekstowy nazywa się `search`, a nie `grep`, zaś `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się na chwili obecnej
i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Używaj `OmnitronNodes`, aby sprawdzać zarejestrowaną maszynę, przeglądać jej historię kondycji lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w dokumencie [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Sprawdzenia | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnego etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm paska dostępności (uptime bar) używany przez aplikację webową
do rysowania zielono-żółto-czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalne MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja człowieka jest ponownie weryfikowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | --------- |
| `createPipeline(definition)` | Definiuje potok (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastępuje sprawdzoną definicję, zachowując jej identyfikator oraz historię uruchomień |
| `getPipeline({id})` | Odczytuje jeden potok, jego rewizję oraz możliwość aktualizacji warunkowej |
| `listPipelines()` | Wyświetla wszystkie zarejestrowane definicje |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje i historyczne podsumowania uruchomień dla wybranego obszaru roboczego. Definicje korzystają ze swoich bieżących celów, natomiast uruchomienia z celów zapisanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usuwa potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwala stabilne zlecenie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Przejmuje sprawdzone zlecenie jednokrotnie lub odzyskuje jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuuje sprawdzony punkt kontrolny, zachowując ukończone prace i blokując niepewne efekty |
| `reconcileRun({runId})` | Sprawdza zdalne potwierdzenia uruchomienia bez wysyłania dyspozycji, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowuje i uruchamia w ramach tego samego kontraktu stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zgłasza anulowanie i oczekuje na obsługiwane wykonanie |
| `getRunStatus({runId})` | Pojedyncze uruchomienie z ograniczonym wyjściem poszczególnych kroków i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez danych wyjściowych kroków i parametrów |

Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się z limitami wykonania, weryfikacją rewizji, anulowaniem i odzyskiwaniem po awarii. Krok typu `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względny wobec pakietu. Zweryfikowany właściciel rezydujący dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób oddzielają zaobserwowane dowody instalacji i właściciela od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy (sandbox) dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Metoda `refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla administratora: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w razie niepowodzenia. Metody `getTopology` i `getTopologyWorkspace` dla roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

Metoda `inspectInstalledArtifacts({ project, stack })` to jawna operacja dla roli `viewer`. Porównuje zachowane skróty archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej węzłowy odpowiednik, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno czytelników będących ludźmi, jak i uwierzytelnione tożsamości usług klastra. Obie operacje są tylko do odczytu, ograniczone i nie występują w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

Metoda `diagnoseStack({ project, stack })` to operacja dla roli `viewer`. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawnie niezweryfikowany zakres pokrycia bez przydzielania zasobów ani importowania modułów startowych aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżne odczyty współdzielą trwającą inspekcję. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzenia wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje i topologia projektu | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowy obszar roboczy | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymanie i wznowienie po stronie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie po stronie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odtwarzanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Metoda `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
jest dostępna wyłącznie dla administratora. Bez parametru `review` generuje podgląd lokalnego przeładowania bramy w drzewie roboczym dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanej kopii roboczej i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` zatwierdza dokładnie to przejście i rejestruje zdarzenie audytowe `project.infrastructure.reload-gateway` bez zapisywania lokalnych ścieżek, zawartości plików ani obserwacji z workerów.

Metody `reviewGatewayPreparation` oraz `retryPublishedApplications` (obie wyłącznie dla administratora) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni selektor, obsługującą generację oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych, bez ponownej instalacji aplikacji, zmiany selektora ani przeładowywania bramy.

Metoda `updateProject({ name, path })` zmienia zarejestrowaną lokalizację, zachowując nazwę projektu, historię rejestracji, ustawienia włączonych stosów oraz przestrzeń nazw obszaru roboczego. Nazwa bazowa katalogu nie oznacza prośby o zmianę nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest przeładowywana z nowej ścieżki przy kolejnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; mutowalne dowiązanie symboliczne `current` może w przeciwnym razie spowodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają roli `operator`; operacje CRUD projektów (`addProject`, `updateProject`, `removeProject`) oraz operacje CRUD stosów (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje docelowe (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję, a nie wykonywalną konfigurację wdrożeniową. Zobacz [kontrakt obszaru roboczego](./topology.md).

Metody `reviewStackStop({ project, stack, keepInfrastructure? })` oraz
`stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny (boolean). Pominięcie lub wartość `false` usuwa kontenery stosu po zatrzymaniu aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu (review digest), planu węzła oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzone pokwitowanie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony oraz backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji, podobnie jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania dostępnej wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Działanie |
| ------ | --------- |
| `get({key})` | Odszyfrowuje i odczytuje jeden sekret |
| `set({key, value})` | Szyfruje i zapisuje |
| `delete({key})` | Usuwa |
| `list()` | Zwraca listę kluczy (wartości są ukryte) |

Zawsze chronione przez rolę `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Międzydemonowa synchronizacja stanu (usługa-do-usługi, używana w trybie klastrowym).

| Metoda | Działanie |
| ------ | --------- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuje oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody z workera dla pierwotnego zgłoszenia. Obie metody testowe wymagają roli `service_role`. |
| `ackDrained({ids})` | Potwierdza dane trwale przejęte przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; rola administratora lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody względem powiązanych z ładunkiem dowodów bazodanowych (wyłącznie tożsamość usługi) |

Metody `drainBuffer` i `readUnverifiedMetrics` dopuszczają administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzać pobraną partię lub rozliczać dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą metody `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Konsoli oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła nadrzędnego (master) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł nadrzędny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia. Odrzucone wpisy pozostają w stanie oczekiwania. Trwale porzucone wpisy są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getSnapshot({ fresh? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt oczekuje na jedno współdzielone zbieranie danych, gdy buforowana migawka się zestarzała. |

Aplikacja webowa używa tej metody do wyświetlania karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

Metoda `getRelayStats()` zwraca statystyki przekaźnika uprawnionym czytelnikom oraz równorzędnym węzłom maszynowym na węźle nadrzędnym. Workery korzystają z uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk. Kontroler potwierdza zatwierdzone dane. Zobacz [dowody replikacji](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery oraz samodzielne demony zgłaszają swój udział. Zarejestrowany kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Działanie |
| --- | --- |
| `getClusterState()` | Uprawnienie (authority), przyczyna, trwała epoka, świeżość dzierżawy, obserwowany lider oraz liczba węzłów równorzędnych |
| `stepDown()` | Lokalnie degraduje i zwalnia epokę tego kontrolera |
| `isLeader()` | Informuje, czy ten węzeł posiada potwierdzoną, świeżą dzierżawę |

Wszystkie operacje odczytu wymagają roli `viewer`/`operator`/`admin` lub tożsamości usługi płaszczyzny sterowania. Ustąpienie z funkcji lidera wymaga roli administratora. Dawne anonimowe metody głosowania i sygnału życia (heartbeat) zostały usunięte. Obserwacja dzierżawy nie stanowi bariery (fence) dla efektów zdalnych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie śladów rozproszonych.

| Metoda | Działanie |
| ------ | --------- |
| `ingestSpan(span)` | Przesyła pojedynczy odcinek (span) |
| `ingestBatch({spans})` | Przesyła wiele odcinków |
| `getTrace({traceId})` | Jeden ślad |
| `queryTraces(filter)` | Filtruje według usługi / czasu trwania / statusu / zakresu czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonanie kodu, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonimowa   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania/sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`) i działa na własnej tożsamości wywołującego
  — nie jest ograniczona do administratora.
- `OmnitronProject.listProjects` wymaga roli `viewer`;
  `OmnitronProject.startStack` roli `operator`; `OmnitronProject.deleteStack`
  roli `admin`.

## Odpytywanie usługi z poziomu własnego kodu {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IDaemonService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

// Services without a published interface are queried untyped:
const deploy = await peer.queryInterface('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Ten sam kod działa ze zdalnym demonem po zmianie adresu URL (`tcp://server:9700`).

### Deklaracje startowe obsługujące wyłącznie żądania — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt startowy musi przyjmować żądania z przesuniętym offsetem portu, odraczając jednocześnie zadania w tle wywołujące efekty uboczne do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z pakietu `@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta odfiltrowuje moduły działające wyłącznie w tle (bez portów nasłuchiwania ani udostępnionej topologii), stosuje `spec.portOffset` i pieczętuje hooki cyklu życia, dzięki czemu komponenty odczytujące metadane oraz zwykli właściciele procesów nie mogą przypadkowo uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego połączenia RPC stosuj wzorzec fire-and-forget (uruchom zadanie i odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzani workerzy przechowują wpisy replikacji w swojej skrzynce nadawczej (outbox). Monitoruj dostarczanie za pośrednictwem zarejestrowanego węzła i jego potwierdzeń trwałości.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny mechanizm komunikacji między demonami. Jego kształt może ulegać zmianom między wydaniami bez wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz `deployments`. Operatorzy mogą użyć metody `previewTests`, aby przed rozpoczęciem budowania sprawdzić dobór testów dla określonej rewizji projektu. Wykonanie budowania i stan artefaktów są oddzielone od historii wdrożeń. Szczegóły przepływu pracy opisano w sekcji [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` oraz `list`, obie ograniczone wyłącznie dla administratorów. Przed zinterpretowaniem pustego wyniku jako dowodu na brak operacji sprawdź dostępność usługi. Dziennik audytu rejestruje, kto zlecił zmiany w płaszczyźnie sterowania oraz ich rezultaty.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Opis transakcji, audytu i unieważniania sesji znajdziesz w dokumencie [Dostęp do konsoli](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Szczegóły dotyczące własności sesji, weryfikacji hosta oraz ograniczonego binarnego I/O znajdują się w dokumencie [Przestrzeń robocza SSH](./terminal.md). Obie usługi są rejestrowane na węźle master i nie pełnią funkcji interfejsu do obsługi kont aplikacji.


## Usługi przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Ograniczenie roli |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrator + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to interfejs API administratora dostępny wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia operatora; operacje mutujące oraz odczyt zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy w wersji v1 wyłącznie dla uwierzytelnionych węzłów równorzędnych usług płaszczyzny sterowania. Implementuje dostęp do systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazywania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenie maszynowe.
Metody `stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Przed zastosowaniem efektu węzły weryfikują własność oraz dopuszczenie (admission). Ich trwałe potwierdzenia są dostępne dla kontrolera po przerwaniu transmisji.

`OmnitronProject` koordynuje również recenzowane addytywne migracje PostgreSQL za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration`), delegując odgradzanie zapisujących (writer fencing) oraz trwałe utrwalanie wyników do niezależnej lokalnej usługi `OmnitronPreservedDataOwner` nasłuchującej na gnieździe Unix odbiorcy (`serveMigrationDataOwner` z `@omnitron-dev/omnitron/recovery-review`). Ponadto `OmnitronFlows` udostępnia metodę `markNotificationsRead` (oraz `inboxFor` w przestrzeni `notifications`) obok `OmnitronAlerts.markNotificationsRead` w celu synchronizacji potwierdzeń przeczytania prywatnej skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Operacje mutujące kontenery w `OmnitronInfra` przyjmują obiekt `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zobacz [Recenzowane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` oraz model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odwzorowuje bezpośrednio jedną z tutejszych metod
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
