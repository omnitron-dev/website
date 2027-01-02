---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja referencyjna usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "36d60db48439cfe0"
---

# Dokumentacja referencyjna usług {#services-reference}

Poniżej znajdziesz identyfikatory usług oraz liczbę metod publicznych dla [zindeksowanego kodu źródłowego](../reference/api-index.mdx). O tym, jakie wywołania może wykonywać klient, decydują role, ograniczenia transportowe oraz włączone moduły. Lokalny administrator oraz przyłączony peer korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę ponownie z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
ścieżką do oddzielnie pobranej kopii roboczej źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Narzędzie weryfikujące odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ----------------------------- | ------ | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszane (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyty (viewer), inwentarz i blokady rozmieszczania (operator: `drainNode`/`resumeNode`), zwalnianie w trybie offline (admin) |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy wyświetlają podgląd grafów i przesyłają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczaniem oraz potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza oraz sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Przyłączona tożsamość usługi i dopuszczenie transferu dla sondy peera oraz potwierdzenia odbioru. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inwentarz i obserwacje pamięci masowej (viewer), sterowanie kontenerami (operator), dopuszczanie pamięci masowej płaszczyzny sterowania, ograniczone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 53 | Inwentarz (viewer), operacje na pakietach (operator), naprawa, ćwiczenia awaryjne, przejścia systemowe i aktualizacje par menedżera użytkowników systemu Linux (admin) |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje przyłączoną tożsamość, podpis lub dowód specyficzny dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy zatrzymań (viewer); cykl życia, przeglądy uruchomień i weryfikacje wydań (operator); administrator obsługuje rejestracje, przeglądy hostów/migracji/rozmieszczania, lokalne przeładowania bramy, przygotowane migracje wydań, przejrzane addytywne migracje PostgreSQL oraz protokół odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz (viewer), podgląd testów, logi, budowanie i atestacja (operator), czyszczenie i nadpisania (admin) |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje w pokojach (operator), narzędzia ograniczone do tury i lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczona naprawa oraz operacje ćwiczeń awaryjnych wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przyjmowanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ----------------------------- | ------ | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca (supervisor):

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę kondycji Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty roli viewer / płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla roli operator / płaszczyzny sterowania; `cleanup` i `evictApp` dla roli admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj polecenia `omnitron doctor`, aby sprawdzić, które metody diagnostyczne konkretny demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowane udostępnienie jest raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa konwencji PascalCase w postaci `Omnitron<Subsystem>` bez
przyrostka wersji. Wyjątkiem jest `Health@1.0.0` i jego nazwa nie zostanie
zmieniona: ten identyfikator ma własną wersjonowaną formę Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmieniać. Odpytuj go z uwzględnieniem
przyrostka.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach identyfikatory, którymi dysponuje.
Ta lista jest **nadzbiorem** usług opisanych na tej stronie: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie dowodzi, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią dokładnie to samo pod spodem. Typowane interfejsy
klienckie dla usług demona są publikowane w pakiecie
`@omnitron-dev/omnitron/dto/services` (w tym `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
i inne); prywatne wewnętrzne usługi IPC demona i guardiana działające na dedykowanych lokalnych
gniazdach Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) nie są udostępniane na publicznej magistrali demona.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja zawiera listę metod, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w plikach `src/services/<name>.rpc-service.ts`
oraz w importowanych przez nie typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów oraz dostarczanie powiadomień dla progów zdefiniowanych przez operatora
(przekroczenie wartości przez metrykę, N awarii aplikacji itp.).

| Metoda | Działanie |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja częściowa reguły (opcjonalne pole `expectedRevision` zabezpiecza przed równoczesnymi zmianami) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym polem `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId})` | Oznaczenie alertu jako potwierdzonego (osoba potwierdzająca jest ustalana na podstawie uwierzytelnionej sesji) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekazanie `inboxFor` rzutuje stan przeczytania dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń przeczytania w skrzynce alertów danego użytkownika (`viewer`+) |
| `getSummary()` | Zagregowane liczniki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | ------ |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca token JWT + identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie terminu wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` są oznaczone jako `allowAnonymous` (poświadczeniem jest identyfikator
sesji lub token). Metody `getActiveSessions` oraz `changePassword` mają atrybut
`@Public({ auth: true })` — może je wywołać dowolny uwierzytelniony klient w ramach
własnej tożsamości (bez wymogu uprawnień administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Kopie zapasowe baz danych, przywracanie oraz harmonogramowanie.

| Metoda | Działanie |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zabezpieczenie zasobów `storage-objects` (jawnie wskazany bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie danych z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu baz danych, wyniki harmonogramów, kolejne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia operacji kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null` w przypadku jego braku |
| `cancelOperation({id, revision})` | Zlecenie anulowania dokładnie wskazanej, sprawdzonej wersji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie własności przez backend; nigdy nie ponawia efektu operacji |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora o dopuszczeniu nowej kopii zapasowej przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda operacja modyfikująca wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie uruchamia ponownie kopii zapasowej ani przywracania. Przed
anulowaniem lub uzgodnieniem należy odczytać najnowsze potwierdzenie: zmieniona wersja
zostanie odrzucona. Anulowanie może zwrócić stan `cancelling` lub `unknown`, dopóki
zakończenie nie jest potwierdzone, i nie cofa zapisów w bazie danych wprowadzonych już
przez przywracanie. Uzgadnianie obserwuje odnotowany zasób wykonawczy; nie może
wnioskować o powodzeniu na podstawie braku procesu ani odtwarzać niepotwierdzonej
operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora oraz dokładną
wersję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review), aby poznać
zasady dopuszczania w trybie online/offline oraz wymóg zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca wywołanie: należy użyć przepływu pracy wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek modyfikacją; wybierz poprzednie wydanie przez przepływ pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu artefaktu |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii pozostają zapisane wyłącznie jako odnotowane dyspozycje, a nie dowód wdrożonej publikacji.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w Dockerze oraz przez SSH.

| Metoda | Działanie |
| ------ | ------ |
| `discoverContainers()` | Skanowanie lokalnego Dockera |
| `discoverNodes({hosts})` | Skanowanie podanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń oparta na Netron. Aplikacja webowa subskrybuje ją
na potrzeby aktualizacji interfejsu na żywo.

| Metoda | Działanie |
| ------ | ------ |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają rolę `viewer`. Publikacja jest wewnętrzna dla demona.

Typowane stałe kanałów oraz ładunki zdarzeń są eksportowane z pakietu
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

Międzywęzłowe operacje floty: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | ------ |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zagregowany stan zdrowia / liczniki |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awansowanie / degradacja węzła |
| `drainNode({nodeId})` | Ustanowienie blokady rozmieszczania punktów końcowych (`{ success, drainRevision }`); uruchomione procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | Usunięcie blokady rozmieszczania, gdy węzeł ma świeży sygnał heartbeat (`<= 30s`) i pasującą wartość `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Usunięcie blokady rozmieszczania na węźle offline i oznaczenie go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje zasobów i blokady rozmieszczania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Planista zapisuje lokalną aktywność względem własnej rejestracji.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu zdrowia — wykonuje kontrole HTTP / TCP / DB na wywołanie.

| Metoda | Działanie |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdzenie jednej aplikacji |
| `checkApps()` | Sprawdzenie każdej aplikacji |
| `checkInfrastructure()` | Sprawdzenie Postgresa / Redisa itp. |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Zasoby wdrożonej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers({owner?}?)` | Wszystkie zarządzane kontenery (opcjonalny filtr `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Podgląd końcowych logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu w celu jej zachowania bez uzgadniania |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonawczym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytu wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór zweryfikowanego modułu Lua na zachowanej bramce w ramach zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu przychodzącego lub odczyt stanu skonfigurowanego/obserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany i walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie ruchu przychodzącego właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia przy użyciu oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie po przerwanej publikacji ruchu przychodzącego |
| `observeStorage` / `storageActivity` | Odczyt lokalnych marginesów pamięci masowej, limitów montowania (`readyDecline?`) oraz aktywnych/wstrzymanych rezerwacji wsadowych pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspekcja, rezerwacja, przesłanie i rozliczenie ograniczonych biletów wsadowych pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); obsługuje `observedSettlement: true`, powiązanie `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), świeże `settleStorage({ ticket, outcome, snapshot?, recovery? })` po zapisie oraz nieodebrane wycofanie przez `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Użytkownicy z rolą `viewer` mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie
oraz usuwanie kontenerów wymaga operatora lub administratora. Szczegóły połączenia,
przydzielanie zasobów, inspekcja hosta oraz wybór bramki dopuszczają operatorów,
administratorów i uwierzytelnione maszyny. Konfiguracja ruchu przychodzącego, wycofanie
przejęcia oraz odzyskiwanie wymagają roli `admin` lub `service_role`. Poświadczenie
usługi przyznaje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetesem.

| Metoda | Działanie |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Wyświetl listę podów |
| `getPod({name, namespace?})` | Pojedynczy pod |
| `deletePod({name, namespace?})` | Usuń pod |
| `getPodLogs({name, namespace?, tail?})` | Pobierz końcówkę logów |
| `listDeployments({namespace?})` | Wyświetl listę wdrożeń |
| `scaleDeployment({name, replicas, namespace?})` | Skaluj |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Wyświetl listę usług |
| `execInPod({pod, command, namespace?})` | Uruchom polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga uprawnień `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruj logi |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych i odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({handles, ...})` | Stronicowanie lokalnych wierszy tabeli `logs` po stronie odbiorcy (`nodeId IS NULL`) dla potwierdzonych uchwytów i okna uruchomienia (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy nazywa się `search`, a nie `grep`, natomiast `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się na bieżącej chwili i nie utrzymuje
otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej stanu lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa danych historycznych (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnych etapów | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aktualizacje pary menedżera użytkowników (admin) | `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Wdrażanie zarządzanego backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (udostępniające `preflightSelectionRevision` w `KernelRolloutTarget`) |

Zawiera mechanizm paska czasu pracy (uptime bar), z którego aplikacja webowa korzysta do rysowania
zielono-żółto-czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalny MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają uprawnień `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Operacje modyfikujące muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniuj potok |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastąp zweryfikowaną definicję, zachowując jej ID oraz historię uruchomień |
| `getPipeline({id, workspace?})` | Odczytaj jeden potok, jego rewizję oraz możliwość warunkowej aktualizacji |
| `listPipelines(query?)` | Wyświetl zapisane definicje (opcjonalne zapytanie stronicowania/filtrowania) |
| `listWorkspace({project, stack?, limit?})` | Zwróć definicje i podsumowania historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje używają swoich bieżących celów, a uruchomienia używają celów zapisanych w chwili przyjęcia. |
| `deletePipeline({id})` | Usuń potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwal stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Przejmij jednokrotnie zweryfikowane żądanie lub odzyskaj jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Wznów od zweryfikowanego punktu kontrolnego, zachowując ukończone prace i blokując niepewne efekty |
| `reconcileRun({runId})` | Sprawdź zdalne potwierdzenia uruchomienia bez ponownej wysyłki, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotuj i uruchom przez ten sam kontrakt stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zażądaj anulowania i zaczekaj na własne wykonanie |
| `getRunStatus({runId})` | Pojedyncze uruchomienie z ograniczonym wyjściem i diagnostyką dla każdego kroku |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Sprawdź próbę fizycznego odtwarzania PostgreSQL oraz zapisane z niej dowody |

Limity wykonania, przegląd rewizji, anulowanie oraz odzyskiwanie po awariach opisano w sekcji [Automatyzacja Xec](./automation.md). Krok `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: projekt z rejestru, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób przechowują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest operacją dostępną wyłącznie dla administratora: przechwytuje deklaracje rozruchowe
w ograniczonych procesach potomnych i utrwala ostatnią pomyślną migawkę.
Zwraca pola `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane
w razie niepowodzenia. Operacje roli `viewer`, `getTopology` i `getTopologyWorkspace`, raportują źródło
deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu rozruchowego. Zobacz
[pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza czytelników będących ludźmi oraz uwierzytelnione tożsamości usług klastra. Obie operacje są tylko do odczytu, ograniczone zasobowo i nie występują w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja roli `viewer`. Zwraca opatrzone znacznikiem czasu
kontrole wymagań wstępnych, planowane zmiany oraz jawnie niezweryfikowane pokrycie bez
provisioningu ani importowania procedur rozruchowych aplikacji. Zaimportowane nazwy konfiguracji
rozwiązują się do tego samego zakresu środowiska uruchomieniowego co Start; raport zachowuje publiczne nazwy
projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz
[gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia kontrole wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------ |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje projektu i topologia | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowa przestrzeń robocza | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymywanie i wznawianie po stronie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie po stronie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrożenie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` i `migrateRelease` (wyłącznie dla administratora) przeglądają i uruchamiają przygotowane lokalne migracje wydań względem zachowanych powiązań PostgreSQL z osobnymi rejestrami dla każdego programu (odrzucane przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (wyłącznie dla administratora) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnego przekazywania wydania, `checkRelease`/`deployReviewedRelease` akceptują `applicationChange` (`{ add }` lub `{ returnOf }`) przy `infrastructure: 'preserve'`, a `stackMaintenance` dodatkowo obsługuje poddane przeglądowi akcje konserwacyjne par użytkowników `'review' | 'hold' | 'verify' | 'release'` z parametrem `userHold` (zwracając `UserMaintenanceReceipt` i `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })`
jest operacją dostępną wyłącznie dla administratora. Bez parametru `review` wyświetla podgląd lokalnego przeładowania bramy z drzewa roboczego
dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git
względem zamontowanego checkoutu i zachowanego kontenera (`operation: 'reload'` lub
`'adopt'`). Przekazanie `retainedStop` (zapisanego małymi literami identyfikatora UUID v4 bieżącego
ukończonego zatrzymania `--keep-infrastructure` na wyłączonym stosie lokalnym) dokonuje przeglądu bramy
zimnego checkoutu bez uruchamiania aplikacji (`savedStart: null`,
`launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256
`review` aplikuje dokładnie to przejście i rejestruje zdarzenie audytowe
`project.infrastructure.reload-gateway` (w tym `retainedStop`, gdy jest obecny)
bez zapisywania lokalnych ścieżek, zawartości plików ani obserwacji workerów.

`reviewGatewayPreparation` i `retryPublishedApplications` (obie wyłącznie dla administratora)
koordynują poddane przeglądowi odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy.
`reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni
selektor, generację obsługującą ruch oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając
`{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications`
wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany
selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu
nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw obszaru roboczego.
Bazowa nazwa katalogu nie stanowi żądania zmiany nazwy. Zatrzymaj uruchomione lub uruchamiane stosy przed
przeniesieniem projektu do innego katalogu wydania. Konfiguracja jest przeładowywana z
nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian.
Do aktualizacji używaj niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może
w przeciwnym razie doprowadzić do rozbieżności między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli
`viewer`; `startStack`, `stopStack` i `resumeInstalledStack` roli `operator`; operacje CRUD projektów
(`addProject`, `updateProject`, `removeProject`) oraz operacje CRUD stosów
(`createStack`, `deleteStack`) roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję,
a nie wykonywalną konfigurację wdrożeniową. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz
`stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły
tryb logiczny. Pominięcie lub wartość `false` usuwa kontenery stosu po zatrzymaniu
aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są
nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia
klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury rejestruje
`keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`.
Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb pomiędzy przeładowaniami
strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne
uruchamianie aplikacji — tak samo jak pełne zatrzymanie. Nie dodaje ścieżki wykonania wyłącznie dla
administratora ani nie przyznaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfrowanie i odczyt pojedynczego sekretu |
| `set({key, value})` | Zaszyfrowanie i zapis |
| `delete({key})` | Usunięcie |
| `list()` | Wylistowanie kluczy (wartości są ukryte) |
| `generate({key, bytes?, encoding?})` | Wygenerowanie i zapis losowego sekretu bez zwracania jego jawnej postaci |
| `copy({from, to})` | Skopiowanie sekretu między kluczami sejfu bez ujawniania jego jawnej postaci |

Zawsze wymaga roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (usługa-do-usługi, używana w
trybie klastra).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobranie oczekujących danych synchronizacji |
| `issueAlertDrill()` | Kolejkowanie oznaczonego incydentu testowego na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczyt dowodów workera dla pierwotnego zgłoszenia. Obie metody ćwiczeniowe wymagają `service_role`. |
| `ackDrained({ids, receipt?})` | Potwierdzenie trwałego przejęcia danych przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczyt ograniczonej strony zachowanych metryk historycznych; rola administratora lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozliczenie zachowanych dowodów względem powiązanych z ładunkiem dowodów w bazie danych (wyłącznie tożsamość usługi) |

`drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzić pobraną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Konsoli oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła master do pobierania
partii `drainBuffer` z każdego węzła slave. Węzeł master przetwarza partię przed wywołaniem
`ackDrained`; oczekujące wpisy pozostają dostępne do ponownej próby aż do momentu potwierdzenia.
Odrzucone wpisy pozostają jako oczekujące. Trwale odrzucone wpisy są logowane jako
błędy i potwierdzane jawnie.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie
potwierdzenie, osiągalność węzła oraz logi sieci mesh.
Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh?, section? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt oczekuje na jedno współdzielone zbieranie danych, gdy zbuforowana migawka wygasła; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekką strukturę `DiskSnapshot`. |

Aplikacja webowa używa tej metody do karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania dla upoważnionych czytelników i węzłów maszynowych na węźle master |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów objętych tabel (`TelemetryResetPreview`) i wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel i zatwierdzenie potwierdzenia audytu `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utracie odpowiedzi z potwierdzeniem |

Workery używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów
i metryk; kontroler potwierdza zatwierdzone dane (zob.
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(workery/węzły podrzędne oraz demony korzystające wyłącznie z SQLite odrzucają je).
Każdy przegląd jest powiązany z `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) wywołującego oraz tożsamością bazy danych/tabeli
(`oid` i `pg_relation_filenode`), wygasa po 120 sekundach i zostaje zużyty przed
rozpoczęciem wykonania w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zob. [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują swój udział w klastrze. Przyłączony kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Autorytet, powód, trwała epoka, świeżość dzierżawy, obserwowany lider i liczba węzłów równorzędnych |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Czy ten węzeł utrzymuje potwierdzoną, świeżą dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi
płaszczyzny sterowania. Ustąpienie z roli lidera wymaga administratora. Dawne
anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Obserwacja
dzierżawy nie stanowi bariery ochronnej dla zdalnych efektów; zob.
[koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Pozyskiwanie i odpytywanie śladów rozproszonych.

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Jeden ślad |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / zakresu czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań między usługami |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | tylko `admin`                      | Dowolne wykonywanie, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania/sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest metodą anonimową;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego
  wywołującego (`@Public({ auth: true })`), działając na własnej tożsamości
  wywołującego — bez wymogu roli administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` wymaga roli operator; `OmnitronProject.deleteStack`
  wymaga roli admin.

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

Ten sam kod działa ze zdalnym demonem po zmianie adresu URL
(`tcp://server:9700`). Pakiet `@omnitron-dev/omnitron/dto/services` eksportuje
również współdzielone funkcje pomocnicze płaszczyzny sterowania, w tym
`isLostRpcAcknowledgement` (odróżniające niejednoznaczną utratę transportu od
potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje rozruchowe tylko dla żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować żądania na przesuniętym
offsecie portu, odkładając jednocześnie zadania w tle wywołujące efekty uboczne
do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą
`defineRequestOnly(input, spec)` z `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta odfiltrowuje moduły
działające wyłącznie w tle bez portów nasłuchiwania ani udostępnionej
topologii, stosuje `spec.portOffset` i zamyka haki cyklu życia, aby czytniki
metadanych i zwykli właściciele procesów nie mogli przypadkowo uruchomić
odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez kontroli
  dostępu RBAC.** Metody poziomu operatora zmieniają stan aplikacji —
  udostępniaj je wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego
  wywołania RPC wybieraj wzorce fire-and-forget (uruchom zadanie; odpytuj
  status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Węzły robocze pod nadzorem przechowują wpisy replikacji w swojej kolejce wychodzącej. Monitoruj dostarczanie przez zapisany w klastrze węzeł oraz jego potwierdzenia utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny
  mechanizm komunikacji między demonami. Jego kształt może ulec zmianie między
  wydaniami bez wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`,
`builds`, `getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`,
`attestOnNode` oraz `deployments`. Operatorzy mogą użyć `previewTests`, aby
sprawdzić wybór testów dla żądanej rewizji projektu przed rozpoczęciem
budowania. Metoda `prune` (wyłącznie dla administratorów) przyjmuje opcjonalny
zakres `project`, chroni aktywne wybory stosów (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody
workerów lub konsumentów) wraz z historią audytu, odrzuca przestarzałe
`apply: true` i wymaga 64-znakowego skrótu szesnastkowego `review` zwróconego
przez podgląd przed usunięciem artefaktów. Wykonywanie budowania i stan
artefaktów są oddzielone od historii wdrożeń. Przebieg procesu opisano w
[Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` i `list`, obie ograniczone do
administratorów. Sprawdź dostępność przed zinterpretowaniem pustego wyniku jako
dowodu, że nie wykonano żadnej operacji. Ślad audytu zapisuje, kto zgłosił
zmiany w płaszczyźnie sterowania oraz ich rezultaty.

## Administracja Console i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zob. [Dostęp do Console](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zob. [Przestrzeń robocza SSH](./terminal.md), aby poznać zasady własności, weryfikacji hostów oraz ograniczonego binarnego I/O. Obie usługi działają na węźle master; nie są to interfejsy API do obsługi kont użytkowników aplikacji.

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

| Plik | Identyfikator usługi | Metody | Bramka ról |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to administratorowe API dostępne wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytu.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plików v1 wyłącznie dla uwierzytelnionych węzłów usług płaszczyzny sterowania. Realizuje dostęp do systemu operacyjnego, prywatną strefę przejściową oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zob. [Przestrzeń robocza plików](./files.md).


Operacje zatrzymania, wznowienia, routingu i przekazania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
Metody `stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również recenzowane addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując izolowanie
zapisów oraz trwałe utrwalanie wyników do niezależnej lokalnej usługi odbiorcy
`OmnitronPreservedDataOwner` na gnieździe Unix (`serveMigrationDataOwner`
z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` dodatkowo
udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead` w celu synchronizacji potwierdzeń
odczytu prywatnej skrzynki odbiorczej przez Netron (`daemon.inbox_changed`).
Mutacje kontenerów w `OmnitronInfra` przyjmują `ManagedContainerTarget`
(`expectedContainerId`), dzięki czemu nieaktualna akcja nie może zadziałać na
odtworzonym kontenerze. Zob.
[Recenzowane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Daemon](./daemon.md) — usługa `OmnitronDaemon` + model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio jednej metodzie z tej listy
- [Console](./console.md) — aplikacja webowa korzysta z tych samych usług
