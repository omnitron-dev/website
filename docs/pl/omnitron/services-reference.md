---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "fed6ccf779dcd643"
---

# Dokumentacja usług {#services-reference}

Sprawdź poniżej identyfikator usługi i liczbę publicznych metod w [zindeksowanym kodzie źródłowym](../reference/api-index.mdx). Role, ograniczenia transportowe oraz włączone moduły określają, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany peer korzystają z różnych usług podczas weryfikacji transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj ponownie tę stronę z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną kopią kodu źródłowego Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Skrypt sprawdzający odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobrania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt w płaszczyźnie sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszana (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyty viewer, inwentarz operatora i wstrzymania rozmieszczania (`drainNode`/`resumeNode`), zwalnianie węzłów offline przez administratora |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy przeglądają grafy i zgłaszają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczaniem i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi oraz dopuszczenie transferu dla sondy peera i potwierdzenia odbioru. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 28 | Inwentarz i obserwacje pamięci masowej dla roli viewer, sterowanie kontenerami dla operatora, bramki akceptacji i odrzucania pamięci masowej w płaszczyźnie sterowania, ograniczone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 57 | Inwentarz dla roli viewer, operacje na pakietach dla operatora, naprawa administracyjna, ćwiczenia awaryjne, przejścia systemowe, ponowna walidacja przygotowania oraz aktualizacje par user-manager systemu Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód właściwy dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy zatrzymań dla roli viewer; cykl życia, przeglądy uruchomień i weryfikacje wydań dla operatora; administrator zarządza rejestracjami, przeglądami hostów/migracji/rozmieszczenia, lokalnymi przeładowaniami bramy, przygotowanymi migracjami wydań, zweryfikowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz dla roli viewer, podgląd testów, logi, budowanie i atestacja dla operatora, czyszczenie i nadpisania dla administratora |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje operatora w pokoju, narzędzia ograniczone do tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty w płaszczyźnie sterowania, ograniczona naprawa oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przyjmowanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę kondycji Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operatora/płaszczyzny sterowania; `cleanup` i `evictApp` dla administratora |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 metod szczegółowych wymaga dostępu do odczytu w płaszczyźnie sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj polecenia `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowana ekspozycja jest raportowana jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa konwencji PascalCase w postaci `Omnitron<Subsystem>` bez
przyrostka wersji. `Health@1.0.0` jest wyjątkiem i nie zostanie
przemianowane: ten identyfikator ma własną, wersjonowaną postać w Netron, deklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc Omnitron nie może go zmienić. Odpytuj tę usługę z uwzględnieniem przyrostka.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach posiadane identyfikatory.
Ta lista jest **nadzbiorem** usług wymienionych na tej stronie: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie dowodzi, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki w dokumentacji.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią pod spodem dokładnie to samo. Typowane
interfejsy klienckie dla usług demona są publikowane z
`@omnitron-dev/omnitron/dto/services` (w tym `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
i inne); prywatne wewnętrzne usługi IPC demona/strażnika działające na dedykowanych lokalnych
gniazdach Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) nie są udostępniane na publicznej magistrali demona.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w pliku `src/services/<name>.rpc-service.ts`
oraz w importowanych przez niego typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i ich dostarczanie dla progów zdefiniowanych przez operatora
(przekroczenie wartości metryki, N-krotna awaria aplikacji itp.).

| Metoda | Działanie |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja reguły (opcjonalne pole `expectedRevision` chroni przed współbieżną edycją) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym polem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId})` | Oznaczenie alertu jako potwierdzonego (osoba potwierdzająca jest pobierana z uwierzytelnionej sesji) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekazanie `inboxFor` pozwala uwzględnić stan odczytu dla konkretnego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń odczytu powiadomień ze skrzynki alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze statystyki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami i wydawanie tokenów JWT.

| Metoda | Działanie |
| ------ | ------ |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca token JWT oraz identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca zawarte w nim oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie czasu wygaśnięcia sesji |
| `signOut({sessionId})` | Zamknięcie sesji |
| `getActiveSessions()` | Lista aktywnych sesji należących do wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (poświadczeniem jest sam identyfikator sesji lub token).
`getActiveSessions` i `changePassword` są oznaczone jako `@Public({ auth: true })` — może je wywołać
dowolny uwierzytelniony podmiot w odniesieniu do własnej tożsamości (bez wymogu roli administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie i harmonogramowanie.

| Metoda | Działanie |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zabezpieczenie zasobów `storage-objects` (jawnie wskazany bucket) lub `tor-keys` dla jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca również stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie danych z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, kolejne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia operacji kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, jeśli nie istnieje |
| `cancelOperation({id, revision})` | Żądanie anulowania dokładnie wskazanej, sprawdzonej wersji (revision) operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie właściciela po stronie backendu; nigdy nie ponawia wykonania efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapis decyzji administratora zezwalającej na wykonanie nowej kopii zapasowej przy zachowaniu nieznanego wyniku oraz ograniczenia przywracania; dostępne od wersji 0.4.13 |

Usługa obsługiwana przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda operacja modyfikująca wymaga roli `admin`.

Identyfikator operacji oznacza pojedynczą próbę;
jego ponowne użycie nie uruchamia ponownie kopii zapasowej ani przywracania. Przed anulowaniem
lub uzgodnieniem (reconciliation) należy odczytać najnowsze potwierdzenie: zmiana numeru wersji (revision)
powoduje odrzucenie operacji. Anulowanie może zwrócić stan `cancelling` lub `unknown`, dopóki
zakończenie nie zostanie potwierdzone, i nie cofa zapisów w bazie danych już wprowadzonych przez przywracanie.
Uzgodnienie analizuje zarejestrowany zasób wykonawczy; nie może wywnioskować sukcesu na podstawie
braku procesu ani powtórzyć niepotwierdzonej operacji. Przegląd administracyjny rejestruje uwierzytelnionego
wykonawcę i dokładny numer wersji; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania w trybie
online/offline oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: należy użyć przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek modyfikacją; poprzednie wydanie należy wybrać w ramach przepływu pracy ze stosem |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii pozostają w historii jako zapisane wywołania, a nie dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i przez SSH.

| Metoda | Działanie |
| ------ | ------ |
| `discoverContainers()` | Skanowanie lokalnego Dockera |
| `discoverNodes({hosts})` | Skanowanie wskazanych hostów przez SSH |
| `scanAll()` | Połączone skanowanie |

Wykorzystywana przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad Netron. Aplikacja webowa subskrybuje ją,
aby otrzymywać aktualizacje interfejsu na żywo.

| Metoda | Działanie |
| ------ | ------ |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody są dostępne dla roli `viewer`. Publikacja odbywa się wewnętrznie po stronie demona.

Typowane stałe kanałów oraz struktury danych zdarzeń są eksportowane z pakietu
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

Operacje na flocie między węzłami: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | ------ |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zbiorcze podsumowanie stanu zdrowia i liczby węzłów |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awansowanie / degradacja roli węzła |
| `drainNode({nodeId})` | Nałożenie blokady przydzielania punktów końcowych (`{ success, drainRevision }`); działające procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | Zdjęcie blokady przydzielania, gdy węzeł ma aktualny sygnał heartbeat (`<= 30s`) i zgodną wartość `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Zdjęcie blokady przydzielania na węźle offline i oznaczenie go jako offline (`admin`) |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje inwentarza oraz blokady przydzielania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram (scheduler) rejestruje lokalną żywotność (liveness) względem własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu zdrowia — wykonują testy HTTP / TCP / bazy danych na żądanie.

| Metoda | Działanie |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdzenie jednej aplikacji |
| `checkApps()` | Sprawdzenie wszystkich aplikacji |
| `checkInfrastructure()` | Sprawdzenie usług Postgres / Redis itp. |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz aprowizowanej infrastruktury, sterowanie kontenerami oraz ingress zarządzany przez hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers({owner?}?)` | Wszystkie zarządzane kontenery (opcjonalny filtr `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Rozwiązane dane połączenia (host / port / poświadczenia) dla usługi logicznej |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Podgląd końcowych wierszy logów wybranego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Przegląd istniejącej infrastruktury stosu w celu jej zachowania bez przeprowadzania uzgadniania (reconciliation) |
| `provisionStack` / `inspectHostServices` | Uzgadnianie lub inspekcja infrastruktury na hoście wykonującym operację |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytu linii poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór sprawdzonego modułu Lua na zachowanej bramce (gateway) w ramach zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu ingress lub odczyt stanu skonfigurowanego/zaobserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany oraz walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie reguł ingress właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie przerwanej publikacji ingress |
| `observeStorage` / `storageActivity` | Odczyt lokalnych marginesów pamięci masowej, limitów montowania (`readyDecline?`) oraz aktywnych/wstrzymanych rezerwacji wsadowych pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspekcja, zabezpieczanie niezatwierdzonych odrzuceń, rezerwowanie, przesyłanie i rozliczanie ograniczonych biletów wsadowych pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` przyjmuje opcjonalne identyfikatory migawek `declineId` i `headroom` (`StorageStatusRequest`) oraz raportuje `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard` i `declineAfterMs`; `guardStorageDecline` zapobiega zaakceptowaniu drugiego zapisu przez nieaktualny kontroler po niezatwierdzonym odrzuceniu; obsługuje `observedSettlement: true`, powiązanie `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), świeże rozliczenie po zapisie `settleStorage({ ticket, outcome, snapshot?, recovery? })` oraz nieodebrane wycofanie poprzez `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Role `viewer` mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie oraz usuwanie kontenerów
wymaga roli operatora lub administratora. Dane połączeniowe, aprowizacja, inspekcja hosta
oraz wybór modułu bramki dopuszczają operatorów, administratorów i uwierzytelnione
maszyny. Konfiguracja ruchu ingress, cofanie przejęcia i odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi uprawnia wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Efekt |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usuń poda |
| `getPodLogs({name, namespace?, tail?})` | Końcowe logi |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skaluj |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista serwisów |
| `execInPod({pod, command, namespace?})` | Uruchom polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga uprawnień `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie logów i strumieniowanie.

| Metoda | Efekt |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruj logi |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla każdej aplikacji |
| `getIngestionStats()` | Sumy logów przyjętych / odrzuconych oraz głębokość bufora |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({handles, ...})` | Stronicuj lokalne dla odbiorcy wiersze bazy danych `logs` (`nodeId IS NULL`) dla potwierdzonych uchwytów i okna uruchomienia (`service_role`) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtrem pełnotekstowym jest `search`, a nie `grep`, a `streamLogs` działa
przez odpytywanie (polling) — zwraca stronę kończącą się na chwili obecnej
i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć jej historię kondycji lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie etapu pasywnego | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aktualizacje pary menedżera użytkowników (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (udostępnia `preflightSelectionRevision` w `KernelRolloutTarget`) |

Zawiera mechanizm paska dostępności (uptime-bar), którego aplikacja webowa używa do rysowania
zielonych/żółtych/czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki, współdzielona przez Console, CLI i lokalne MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają uprawnień `admin`; sesja człowieka jest ponownie weryfikowana na granicy usługi. Mutacje muszą zarejestrować intencję audytową przed wejściem w życie.

| Metoda | Efekt |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniuj potok |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastąp przejrzaną definicję, zachowując jej ID i historię uruchomień |
| `getPipeline({id, workspace?})` | Odczytaj jeden potok, jego rewizję oraz możliwość warunkowej aktualizacji |
| `listPipelines(query?)` | Wylistuj zarejestrowane definicje (opcjonalne zapytanie paginacji/filtrowania) |
| `listWorkspace({project, stack?, limit?})` | Zwróć definicje i podsumowania historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje używają swoich bieżących celów, a uruchomienia używają celów zarejestrowanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usuń potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwal stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Przejmij przejrzane żądanie raz lub odzyskaj jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuuj przejrzany punkt kontrolny, zachowując ukończoną pracę i blokując niepewne efekty |
| `reconcileRun({runId})` | Sprawdź zdalne potwierdzenia uruchomienia bez wysyłania, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotuj i uruchom przez ten sam stabilny kontrakt ID uruchomienia |
| `cancelRun({runId})` | Zażądaj anulowania i poczekaj na obsługiwane wykonanie, zwracając `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem na krok, `remoteOutcome?: 'completed' \| 'unconfirmed'` oraz diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; pomija wyjście kroków i parametry |
| `inspectPhysicalRestore({project, stack, ...})` | Sprawdź próbę fizycznego odtwarzania PostgreSQL i jej zarejestrowane dowody |

Zobacz [Automatyzacja Xec](./automation.md), aby poznać limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awarii. Krok `kind: "release"` przenosi `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób utrzymują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest operacją dostępną wyłącznie dla administratorów (`admin`): przechwytuje deklaracje rozruchowe w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca `refreshed` oraz błędy poszczególnych aplikacji (`failures`), zachowując poprzednie metadane w przypadku niepowodzenia. Operacje `getTopology` oraz `getTopologyWorkspace` dostępne dla roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu rozruchowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` jest jawną operacją dla roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane budowania frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na poziomie węzła, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza czytelników ludzkich oraz uwierzytelnione tożsamości usług klastra. Obie operacje są wyłącznie do odczytu, ograniczone czasowo i nie występują w odpytywaniu o stan. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` jest operacją dla roli `viewer`. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawne niezweryfikowane pokrycie bez aprowizacji ani importowania skryptów rozruchowych aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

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
| Zatrzymanie i wznowienie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Trasowanie i przekazanie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydań | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracje i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` oraz `migrateRelease` (tylko dla administratorów) przeglądają i uruchamiają przygotowane lokalne migracje wydań względem zachowanych powiązań PostgreSQL z rejestrami dla poszczególnych programów (odrzucanymi przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (tylko dla administratorów) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnej wysyłki wydań, `checkRelease`/`deployReviewedRelease` akceptują parametr `applicationChange` (`{ add }` lub `{ returnOf }`) przy `infrastructure: 'preserve'`, a `stackMaintenance` dodatkowo obsługuje przejrzane akcje konserwacyjne dla par użytkowników `'review' | 'hold' | 'verify' | 'release'` z parametrem `userHold` (zwracając `UserMaintenanceReceipt` oraz `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
jest operacją dostępną wyłącznie dla administratorów. Bez podania `review` wyświetla podgląd lokalnego przeładowania bramy z drzewa roboczego dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego repozytorium roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (zapisanego małymi literami UUID v4 bieżącego ukończonego zatrzymania `--keep-infrastructure` na wyłączonym lokalnym stosie) dokonuje przeglądu bramy zimnego repozytorium roboczego bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` stosuje dokładnie tę zmianę i rejestruje w audycie zdarzenie `project.infrastructure.reload-gateway` (w tym `retainedStop`, jeśli występuje) bez zapisywania ścieżek lokalnych, zawartości plików ani obserwacji workerów.

`reviewGatewayPreparation` oraz `retryPublishedApplications` (obie tylko dla administratorów) koordynują przejrzane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba drzewa zainstalowanych aplikacji, selektor bezpośredni, generację obsługującą ruch oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany selektora ani przeładowywania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację, zachowując nazwę projektu, historię rejestracji, ustawienia włączonych stosów oraz przestrzeń nazw obszaru roboczego. Nazwa bazowa katalogu nie jest żądaniem zmiany nazwy. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiające się stosy. Konfiguracja jest wczytywana ponownie z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może w przeciwnym razie spowodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają roli `operator`; operacje CRUD projektów (`addProject`, `updateProject`, `removeProject`) i CRUD stosów (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje celu (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt obszaru roboczego](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny (boolean). Pominięcie lub wartość `false` usuwa kontenery stosu po zatrzymaniu aplikacji; wartość `true` zachowuje je wraz z ich własnością. Łańcuchy znaków, liczby oraz `null` są nieprawidłowe. Tryb jest częścią skrótu przeglądu, planu węzła oraz podpisanego pozwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzone poświadczenie zachowania rejestruje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji, tak samo jak pełne zatrzymanie. Nie dodaje ścieżki wykonania wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Szyfrowane operacje CRUD na sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfruj i odczytaj jeden sekret |
| `set({key, value})` | Zaszyfruj i zapisz |
| `delete({key})` | Usuń |
| `list()` | Wylistuj klucze (wartości ukryte) |
| `generate({key, bytes?, encoding?})` | Wygeneruj i zapisz losowy sekret bez zwracania jego postaci jawnej |
| `copy({from, to})` | Skopiuj sekret między kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (usługa-do-usługi, używana w trybie klastra).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobierz oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuj oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytaj dowody workera dla oryginalnego zgłoszenia. Obie metody ćwiczeniowe wymagają roli `service_role`. |
| `ackDrained({ids, receipt?})` | Potwierdź to, co wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytaj ograniczoną stronę zachowanych metryk historycznych; rola `admin` lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicz zachowane dowody względem powiązanych z ładunkiem dowodów w bazie danych (wyłącznie tożsamość usługi) |

`drainBuffer` oraz `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Tylko `service_role` może potwierdzić opróżnioną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy poprzez `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Inspekcja jest zachowaniem domyślnym. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna używa uwierzytelnionego połączenia mesh węzła nadrzędnego (master) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł master przyjmuje partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia. Odrzucone wpisy pozostają w kolejce oczekujących. Trwale odrzucone wpisy są rejestrowane jako błędy i potwierdzane jawnie.

Podczas diagnozowania replikacji sprawdzaj oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt oczekuje na jedno współdzielone zbieranie danych, gdy zbuforowana migawka wygasła; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja webowa używa tej metody na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania (relay) dla uprawnionych czytelników i węzłów maszynowych na węźle głównym |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów objętych tabel (`TelemetryResetPreview`) i wystawienie jednorazowego UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel (truncate) i zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Procesy robocze (workers) używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk; kontroler potwierdza zatwierdzone dane (zob. [dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu (węzły robocze / podrzędne oraz demony korzystające wyłącznie z SQLite odrzucają te operacje). Każdy przegląd jest powiązany z `userId`, `sessionId` i `scope` (`'metrics' | 'logs' | 'both'`) wywołującego oraz tożsamością bazy danych i tabeli (`oid` oraz `pg_relation_filenode`), wygasa po 120 sekundach i zostaje zużyty przed rozpoczęciem wykonania w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`, `TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`, `TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`, `isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`. Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz [Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, węzły robocze i samodzielne demony raportują swój udział w klastrze. Przyłączony kontroler raportuje dodatkowo swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Rola nadrzędna (authority), powód, trwała epoka, świeżość dzierżawy, obserwowany lider oraz liczba węzłów równorzędnych |
| `stepDown()` | Lokalna degradacja roli i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł posiada potwierdzoną, aktualną dzierżawę |

Wszystkie operacje odczytu wymagają roli viewer/operator/admin lub tożsamości usługi płaszczyzny sterowania. Ustąpienie z roli lidera (`stepDown`) wymaga uprawnień administratora. Dawne anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Sama obserwacja dzierżawy nie stanowi bariery (fence) dla zdalnych efektów; zob. [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie śladów rozproszonych.

| Metoda | Efekt |
| ------ | ----- |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów naraz |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / przedziału czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań między usługami |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia i skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie poleceń, automatyzacja, SSH, zamykanie systemu, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`) i działa na własnej tożsamości wywołującego
  — bez ograniczenia wyłącznie do administratora.
- `OmnitronProject.listProjects` wymaga roli `viewer`;
  `OmnitronProject.startStack` wymaga roli `operator`; `OmnitronProject.deleteStack`
  wymaga roli `admin`.

## Odpytywanie usługi z własnego kodu {#querying-a-service-from-your-code}

```typescript
import { Netron } from '@omnitron-dev/titan/netron';
import { createNullLogger } from '@omnitron-dev/titan/module/logger';
import type {
  IProjectRpcService,
  IOmnitronDeployService,
} from '@omnitron-dev/omnitron/dto/services';

// `Netron` takes a logger — pass your application's, or
// `createNullLogger()` to discard Netron's own output. `create` also
// starts it, which `connect` requires.
const netron = await Netron.create(createNullLogger());
const peer   = await netron.connect('unix://~/.omnitron/daemon.sock');

const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();

const deploy = await peer.queryInterface<IOmnitronDeployService>('OmnitronDeploy');
const legacyOperations = await deploy.getHistory({ app: 'sample/test/api', limit: 20 });
```

Ten sam kod działa również ze zdalnym demonem po zmianie adresu URL
(`tcp://server:9700`). Moduł `@omnitron-dev/omnitron/dto/services` eksportuje ponadto
współdzielone funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement`
(odróżniającą niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC),
`LONG_REQUEST_TIMEOUT`, `FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`,
`runtimeRoleVersions`, `defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje rozruchu wyłącznie do obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na przesuniętym offsecie portu,
jednocześnie odraczając zadania w tle wywołujące efekty uboczne do czasu jawnej weryfikacji,
wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja
odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchiwania ani udostępnionej topologii,
stosuje `spec.portOffset` oraz zabezpiecza punkty zaczepienia cyklu życia (lifecycle hooks),
tak aby czytniki metadanych i zwykli właściciele procesów nie mogli przypadkowo uruchomić
odroczonych procesów roboczych.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody na poziomie operatora zmieniają stan aplikacji — udostępniaj je
  wyłącznie za odpowiednim uwierzytelnianiem i autoryzacją.
- **Długotrwałe wywołania w RPC.** Niektóre metody (wdrożenia, przywracanie kopii
  zapasowych) mogą wykonywać się przez wiele minut — zamiast długo utrzymywanego
  połączenia RPC wybieraj wzorzec asynchronicznego uruchomienia z odpytywaniem statusu
  (uruchom zadanie; odpytuj o postęp).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane węzły robocze przechowują wpisy replikacji w swojej kolejce wychodzącej (outbox). Monitoruj dostarczanie przez zarejestrowany węzeł oraz jego potwierdzenia trwałego zapisu.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny
  mechanizm komunikacji między demonami. Jego struktura może ulegać zmianie
  między wydaniami bez wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

Usługa `OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą używać `previewTests`, aby przed rozpoczęciem budowania
sprawdzić dobór testów dla żądanej rewizji projektu; zarówno `projectCommit`, jak i
`testBase` przyjmują pełne 40-znakowe identyfikatory Git OID SHA-1 lub 64-znakowe SHA-256
zapisane małymi literami i muszą używać tego samego formatu obiektów. Metoda `prune`
(wyłącznie dla administratorów) przyjmuje opcjonalny zakres `project`, chroni aktywne
wybory stosów (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` oraz dowody węzłów roboczych lub konsumentów)
wraz z historią audytu, odrzuca przestarzały parametr `apply: true` i wymaga 64-znakowego
szesnastkowego skrótu `review` zwróconego przez podgląd przed usunięciem artefaktów.
W domyślnym prywatnym magazynie wydań kontrolera (gdy zmienna `OMNITRON_RELEASES_DIR`
nie jest ustawiona oraz żadne budowania nie są aktywne ani zakolejkowane) potwierdzone
wdrożenia aplikacji automatycznie wycofują również nieużywane, przestarzałe archiwa
aplikacji, zachowując jednocześnie cele wycofania zmian (rollback), ścieżki bramy `statics/`,
tożsamość manifestu oraz logi przygotowania (zapisując wpisy audytowe
`release.retention.archived` lub `release.retention.deferred`). Wykonywanie budowania oraz
stan artefaktów są oddzielone od historii wdrożeń. Opis przepływu pracy znajduje się w dokumencie
[Wydania i weryfikacja](./releases.md).

Usługa `OmnitronAudit` udostępnia metody `available` oraz `list`, obie ograniczone do administratorów.
Przed zinterpretowaniem pustego wyniku jako dowodu na to, że żadna operacja nie miała miejsca,
sprawdź dostępność magazynu audytu. Dziennik audytu rejestruje, kto zlecił zmiany w płaszczyźnie
sterowania oraz jakie były ich rezultaty.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Informacje o transakcjach, audycie i unieważnianiu sesji znajdują się w dokumencie [Dostęp do konsoli](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Informacje o własności sesji, weryfikacji hostów i ograniczonym binarnym wejściu/wyjściu znajdują się w dokumencie [Przestrzeń robocza SSH](./terminal.md). Obie usługi rejestrowane są na węźle głównym; nie stanowią one interfejsów API przeznaczonych do administrowania kontami użytkowników aplikacji.

## Dodatkowe metody usług demona {#additional-daemon-service-methods}

| Usługa | Metody publiczne |
| --- | --- |
| `OmnitronBackend` (3) | `status`, `controlAddress`, `startConsole` |
| `OmnitronMetrics` (7) | `getSnapshot`, `querySeries`, `getPrometheusText`, `getStorageStatus`, `flush`, `cleanup`, `evictApp` |
| `OmnitronOwnerRecovery` (9) | `enrollmentChallenge`, `enroll`, `begin`, `getChallenge`, `approve`, `claim`, `acknowledge`, `status`, `cancel` |
| `OmnitronRetainedBindings` (4) | `identity`, `approve`, `apply`, `revoke` |
| `OmnitronFlows` (13) | `catalog`, `preview`, `list`, `get`, `save`, `submitProposal`, `activate`, `deactivate`, `submit`, `history`, `retryDelivery`, `notifications`, `markNotificationsRead` |
| `OmnitronFlowReviews` (5) | `prepare`, `invite`, `revoke`, `incomingReceipt`, `deliver` |
| `OmnitronFlowReviewPeer` (2) | `probe`, `receive` |
| `OmnitronStudio` (18) | `workspace`, `thread`, `send`, `createTeam`, `configureTeam`, `addMember`, `retireMember`, `post`, `writeNote`, `flowProposal`, `teamTool`, `cancel`, `review`, `connectAdapter`, `nextTurn`, `heartbeat`, `finishTurn`, `disconnectAdapter` |


## Usługi przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to administracyjne API dostępne wyłącznie na węźle głównym: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; operacje modyfikujące oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode` działa na każdym węźle i udostępnia metody `invoke` (typowany protokół plikowy v1 do dostępu do systemu operacyjnego, prywatnego obszaru roboczego staging oraz trwałych potwierdzeń zapisu) oraz `confirmArchiveRetirement` (powiadomienie odbiorcy działające wyłącznie na węźle podrzędnym, weryfikujące wycofane archiwa transferowe po potwierdzonej promocji wydania) wyłącznie dla uwierzytelnionych węzłów usługowych płaszczyzny sterowania (`service_role`). Nie jest to serwer proxy RPC dla przeglądarki ani dla aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazania po stronie odbiorcy w usłudze `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
Metody `stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

Usługa `OmnitronProject` koordynuje również poddane przeglądowi addytywne migracje
PostgreSQL za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując odcinanie
zapisu (writer fencing) oraz trwałe utrwalanie wyników do niezależnej lokalnej
usługi odbiorcy `OmnitronPreservedDataOwner` działającej na gnieździe Unix
(`serveMigrationDataOwner` z `@omnitron-dev/omnitron/recovery-review`). Dodatkowo
usługa `OmnitronFlows` udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`)
obok `OmnitronAlerts.markNotificationsRead`, aby synchronizować prywatne potwierdzenia
odczytu skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje kontenerów
w `OmnitronInfra` przyjmują `ManagedContainerTarget` (`expectedContainerId`), dzięki
czemu nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zobacz
[Przeglądane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz też {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio jednej z opisanych tutaj metod
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
