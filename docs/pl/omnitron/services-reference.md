---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Referencja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody i role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "1d214e0941c95b19"
---

# Referencja usług {#services-reference}

Poniżej znajdziesz identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego źródła](../reference/api-index.mdx). Role, ograniczenia transportowe i włączone moduły określają, jakie wywołania może wykonać klient. Lokalny administrator oraz dołączony węzeł partnerski korzystają z różnych usług, aby przeprowadzić przegląd transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Aby ponownie zweryfikować tę stronę z poziomu katalogu głównego repozytorium witryny, zastąp przykładową ścieżkę swoją oddzielnie pobraną kopią roboczą źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Weryfikacja odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi stanu (health) Titan, a następnie porównuje je z tabelą. Zobacz [instrukcje pobierania źródeł](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Wymagane role (typowe) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterowania i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszane (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrażanie/wycofywanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, anulowanie subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Viewer: odczyt; operator: inwentarz i wstrzymania rozmieszczania (`drainNode`/`resumeNode`); admin: zwolnienie w trybie offline |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy wyświetlają podgląd grafów i zgłaszają propozycje w pokojach. Administratorzy zarządzają aktywacjami, dostarczeniami i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu na potrzeby sondy węzła partnerskiego oraz potwierdzenia odbioru. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 31 | Viewer: inwentarz i obserwacje magazynu danych; operator: sterowanie kontenerami; dopuszczanie magazynu danych płaszczyzny sterowania, zabezpieczenia odrzucenia/odzyskiwania i potwierdzenia zatwierdzenia (commit); ograniczone operacje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 59 | Viewer: inwentarz; operator: operacje na paczkach (bundle); admin: naprawa, ćwiczenia (drills), czysta instalacja początkowa na systemie Linux, przejścia systemowe, ponowna walidacja przygotowania oraz aktualizacje pary menedżera użytkownika Linux |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód właściwy dla danej ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Viewer: odczyt i przeglądy zatrzymywania; operator: cykl życia, przeglądy uruchamiania i kontrole wydań; administrator zarządza rejestracjami, przeglądami hosta/migracji/rozmieszczania, przeładowaniami lokalnej bramy, przygotowanymi migracjami wydań, przejrzanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Viewer: inwentarz; operator: podgląd testów, logi, budowanie i atestacja; admin: czyszczenie (pruning) i nadpisania |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje operatora w pokojach, narzędzia o zakresie tury i lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczona naprawa i operacje ćwiczeń (drill) przeznaczone wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przyjmowanie danych) |

Przynależność do klastra jest udostępniana na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Wymagane role |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelniony odczyt i ustąpienie (step-down) wywoływane przez administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Wymagane role |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę stanu (health) Titan:

| Plik | Identyfikator usługi | Metody | Wymagane role |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyt: viewer/płaszczyzna sterowania (w tym `getStorageStatus`); operator/płaszczyzna sterowania: `flush`; admin: `cleanup` i `evictApp` |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj polecenia `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowaną ekspozycję raportuje jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa formatu PascalCase w postaci `Omnitron<Subsystem>` bez sufiksu wersji. Wyjątkiem jest `Health@1.0.0`, który nie zostanie zmieniony: identyfikator ten ma własną wersjonowaną postać Netron, deklarowaną przez `@omnitron-dev/titan-health` dla każdej aplikacji importującej ten moduł, więc Omnitron nie może go zmienić. Odpytuj go zawsze z uwzględnieniem sufiksu.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach identyfikatory, które rzeczywiście posiada. Ta lista jest **nadzbiorem** względem tej strony: zarządzane aplikacje rejestrują własne usługi w tym samym rejestrze Netron. Aplikacja może zarejestrować `TransformWorker` obok własnych usług demona. Obecność nazwy na tej liście nie dowodzi, że jest to usługa demona, a jej brak na tej stronie nie oznacza luki w dokumentacji.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI i aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy klienta dla usług demona są publikowane z `@omnitron-dev/omnitron/dto/services` (w tym `IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`, `IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`, `IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`, `IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`, `IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService` oraz inne); prywatne wewnętrzne usługi IPC demona/strażnika (guardian) na dedykowanych lokalnych gniazdach Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`, `OmnitronPreservedDataOwner`) nie są udostępniane na publicznej magistrali demona.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w pliku `src/services/<name>.rpc-service.ts`
oraz w importowanych przez niego typach z katalogu `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora
(przekroczenie wartości metryki, N awarii aplikacji itp.).

| Metoda | Działanie |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniuj nową regułę |
| `updateRule({id, expectedRevision?, ...})` | Zaktualizuj regułę (opcjonalne `expectedRevision` chroni przed współbieżnymi edycjami) |
| `deleteRule({id, expectedRevision?})` | Usuń regułę (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId})` | Oznacz jako potwierdzony (osoba potwierdzająca jest pobierana z uwierzytelnionej sesji) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby uwzględnić stan odczytu dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisz potwierdzenia odczytu skrzynki alertów dla użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami i wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | ------ |
| `signIn(credentials)` | Rozpocznij sesję; zwraca token JWT i identyfikator sesji |
| `validateToken({token})` | Zweryfikuj token JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Zweryfikuj identyfikator sesji |
| `refreshSession({sessionId})` | Odnów czas wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończ sesję |
| `getActiveSessions()` | Wyświetl własne aktywne sesje wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (identyfikator sesji lub token pełni rolę
poświadczenia). Metody `getActiveSessions` i `changePassword` są oznaczone
dekoratorem `@Public({ auth: true })` — może je wywołać każdy uwierzytelniony klient,
operując na własnej tożsamości (bez wymogu uprawnień administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie i przywracanie kopii zapasowych baz danych oraz harmonogramowanie.

| Metoda | Działanie |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Utwórz kopię `storage-objects` (z jawnie określonym bucketem) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Utwórz kopię zapasową każdej bazy danych wpisanej do rejestru |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca również stan spoza bazy danych |
| `listBackups({database?})` | Wyświetl dostępne kopie zapasowe |
| `restoreBackup({backupId, operationId?})` | Przywróć dane z kopii zapasowej |
| `deleteBackup({backupId})` | Usuń plik kopii zapasowej |
| `setSchedule({database, cron})` | Skonfiguruj cykliczne kopie zapasowe |
| `getSchedule({database})` | Odczytaj bieżący harmonogram |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, następne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usuń harmonogram |
| `listOperations()` | Oczekujące potwierdzenia operacji tworzenia i przywracania kopii zapasowych, w tym sprawdzone nieznane kopie |
| `getOperation({id})` | Odczytaj zachowane potwierdzenie operacji lub `null`, jeśli nie istnieje |
| `cancelOperation({id, revision})` | Zgłoś anulowanie dokładnie określonej, sprawdzonej wersji operacji |
| `reconcileOperation({id, revision})` | Sprawdź zachowane dowody wykonania po utracie właściciela w backendzie; operacja nigdy nie jest odtwarzana ponownie |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisz decyzję administratora zezwalającą na nową kopię zapasową przy zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda operacja modyfikacji wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie uruchamia kopii zapasowej ani przywracania po raz drugi. Przed
anulowaniem lub uzgodnieniem (reconciliation) odczytaj najnowsze potwierdzenie: zmieniona
wersja (revision) zostanie odrzucona. Anulowanie może zwrócić stan `cancelling` lub `unknown`,
dopóki zakończenie nie zostanie potwierdzone, i nie cofa zapisów w bazie danych już
zastosowanych podczas przywracania. Uzgadnianie obserwuje zapisany zasób wykonawczy;
nie może wnioskować o powodzeniu na podstawie braku procesu ani ponownie uruchamiać
niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelniony podmiot
oraz dokładną wersję; nie poświadcza poprawności archiwum ani nie zatrzymuje wykonawcy.
Informacje o dopuszczaniu w trybie online/offline oraz wymogu zgodnego środowiska
uruchomieniowego znajdziesz w sekcji [przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review).

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodności do starszych wpisów operacji dla pojedynczych aplikacji.

| Metoda | Działanie |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: użyj przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek modyfikacją; wybierz poprzednie wydanie przez przepływ pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze wpisy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów na poziomie pojedynczej aplikacji |

Historyczne etykiety strategii są zachowywane jako zapisane żądania, a nie jako dowód zaimplementowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowisku Docker i przez SSH.

| Metoda | Działanie |
| ------ | ------ |
| `discoverContainers()` | Skanuj lokalnego Dockera |
| `discoverNodes({hosts})` | Skanuj wskazane hosty przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca przez Netron. Aplikacja webowa
subskrybuje tutaj aktualizacje interfejsu użytkownika na żywo.

| Metoda | Działanie |
| ------ | ------ |
| `subscribe({channels, ...})` | Dodaj subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuń subskrypcję należącą do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody są dostępne dla obserwatorów (viewer). Publikacja odbywa się wewnętrznie w ramach demona.

Typowane stałe kanałów oraz ładunki zdarzeń są eksportowane z pakietu
`@omnitron-dev/omnitron/dto/events` (`APP_EVENTS`, `INFRA_EVENTS`,
`ALERT_EVENTS`, `METRICS_EVENTS`, `PROJECT_EVENTS`, `STACK_EVENTS`,
`NODE_EVENTS`, `DAEMON_EVENTS` — w tym `DAEMON_EVENTS.INBOX_CHANGED` =
`'daemon.inbox_changed'` — `ALL_EVENT_CHANNELS`, `DAEMON_EVENT_TASK` =
`'omnitron:event'`, a także typy `DaemonEvent<T>` oraz `EventChannel`):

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

Operacje na flocie obejmujące wiele węzłów: dodawanie węzłów, opróżnianie (drain) i ustawianie ról.

| Metoda | Działanie |
| ------ | ------ |
| `listNodes()` | Wszystkie węzły wpisane do rejestru |
| `getNode({nodeId})` | Sprawdź jeden węzeł |
| `getSummary()` | Zbiorczy stan zdrowia / liczby |
| `registerNode(registration)` | Dodaj węzeł do floty |
| `removeNode({nodeId})` | Usuń |
| `setRole({nodeId, role})` | Awansuj / zdegraduj węzeł |
| `drainNode({nodeId})` | Nałóż blokadę umieszczania punktów końcowych (`{ success, drainRevision }`); uruchomione procesy nadal działają |
| `resumeNode({nodeId, drainRevision})` | Zdejmij blokadę umieszczania, gdy węzeł ma świeży sygnał heartbeat (`<= 30s`) i zgodną wartość `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Zdejmij blokadę umieszczania dla węzła offline i oznacz go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje inwentarza oraz blokady umieszczania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram odnotowuje lokalną dostępność względem własnego wpisu w rejestrze.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne testy kondycji — uruchamia sprawdzenia HTTP / TCP / DB na żądanie.

| Metoda | Działanie |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdź jedną aplikację |
| `checkApps()` | Sprawdź każdą aplikację |
| `checkInfrastructure()` | Sprawdź Postgres / Redis / itp. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ingress zarządzany przez hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers({owner?}?)` | Wszystkie zarządzane kontenery (opcjonalny filtr `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Wyświetl końcówkę logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchom zarządzany kontener (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Zatrzymaj zarządzany kontener (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usuń zarządzany kontener (`ManagedContainerTarget`) |
| `reviewStack` | Sprawdź infrastrukturę istniejącego stosu pod kątem jej zachowania bez uzgadniania stanu |
| `provisionStack` / `inspectHostServices` | Uzgodnij lub sprawdź infrastrukturę na hoście wykonującym operację |
| `observeHostStartup` | Odpytuj wybrane jednostki hosta bez odczytywania wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Zweryfikuj i wybierz sprawdzony moduł Lua na zachowanej bramie podczas zatrzymania po stronie odbiorcy |
| `configureHostIngress` / `getHostIngress` | Skonfiguruj własność ingressu lub odczytaj stan skonfigurowany/zaobserwowany |
| `checkHostIngress` / `validateHostIngress` | Sprawdź proponowaną zmianę i zweryfikuj dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Opublikuj lub usuń ingress właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywróć właściciela lub wycofaj przejęcie z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odzyskaj przerwaną publikację ingressu |
| `observeStorage` / `storageActivity` | Odczytaj lokalne marginesy przestrzeni dyskowej, limity punktów montowania (`readyDecline?`, `commitReceipts?`) oraz aktywne/wstrzymane rezerwacje wsadowe pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `guardStorageDecline` / `guardStorageRecovery` / `readStorageRecovery` / `reserveStorage` / `submitStorage` / `settleStorage` / `acknowledgeStorageCommit` | Sprawdzaj, zabezpieczaj niezatwierdzone odrzucenia lub wyłączne sesje odzyskiwania, rezerwuj, wysyłaj, rozliczaj i potwierdzaj zachowane pokwitowania zatwierdzeń dla ograniczonych biletów wsadowych pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); `storageStatus(scope)` przyjmuje opcjonalne pola `declineId`, `headroom`, `commitKey` oraz `commitSuccessor` (`StorageStatusRequest`) i zwraca `headroom`, `declineCheck`, `declineGuard`, `lastDeclineGuard`, `declineAfterMs`, `recoveryPermitDigest`, `recoveryAcquiredMs`, `outstandingRetainCommit` oraz `commitReceipt`; `guardStorageDecline` uniemożliwia nieaktualnemu kontrolerowi zaakceptowanie drugiego zapisu po niezatwierdzonym odrzuceniu; `guardStorageRecovery` / `readStorageRecovery` przydzielają i zwalniają jedną sesję odzyskiwania następcy na zakres; `acknowledgeStorageCommit` zwalnia zachowany slot rozliczeniowy `retainCommit: true` po lokalnym potwierdzeniu; obsługuje `observedSettlement: true`, powiązanie `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), świeże rozliczenie po zapisie `settleStorage({ ticket, outcome, snapshot?, recovery? })` oraz nieodebrane wycofanie za pomocą `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, release?, ticket? })` |

Obserwatorzy (viewer) mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga roli operatora lub administratora. Szczegóły połączeń, udostępnianie infrastruktury, inspekcja
hosta oraz wybór modułu bramy dopuszczają operatorów, administratorów i uwierzytelnione maszyny.
Konfiguracja ingressu, wycofanie przejęcia oraz odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi przyznaje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Działanie |
| ------ | --------- |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Pojedynczy pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Pobranie końcowych linii logów |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Uruchomienie polecenia w podzie |

Wywoływane za pomocą `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({handles, ...})` | Stronicowanie lokalnych dla odbiorcy wierszy w bazie danych `logs` (`nodeId IS NULL`) dla potwierdzonych uchwytów i okna uruchamiania (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy nazywa się `search`, a nie `grep`, zaś `streamLogs` działa w trybie
odpytywania (polling) — zwraca stronę kończącą się na bieżącej chwili i nie utrzymuje
otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej stanu lub zarządzać jej oprogramowaniem. Kolejność operacji znajdziesz w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentaryzacja | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Sieć mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa danych historycznych (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie etapu pasywnego | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Początkowa instalacja systemu Linux (admin) | `installInitialNode({nodeId, id})`, `getInitialNodeInstall({nodeId})` (`InitialNodeInstall`; wymaga czystego buildu kontrolera i zapisuje w audycie `node.initial.<phase>`) |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `revalidateSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aktualizacje par menedżera użytkownika (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Uaktualnienia | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (udostępnia `preflightSelectionRevision` w `KernelRolloutTarget`) |

Zawiera mechanizm paska czasu działania (uptime-bar), którego aplikacja internetowa używa do rysowania
zielonych/żółtych/czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki, współdzielona przez Console, CLI i lokalne MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Mutacje muszą zarejestrować intencję audytową, zanim przyniosą efekt.

| Metoda | Działanie |
| ------ | --------- |
| `createPipeline(definition)` | Zdefiniowanie potoku (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowa podmiana zweryfikowanej definicji z zachowaniem jej ID i historii uruchomień |
| `getPipeline({id, workspace?})` | Odczyt jednego potoku, jego rewizji i możliwości warunkowej aktualizacji |
| `listPipelines(query?)` | Lista zarejestrowanych definicji (opcjonalne zapytanie do stronicowania/filtrowania) |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje oraz podsumowania historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje używają bieżących celów, a uruchomienia — celów zapisanych przy przyjęciu (admission). |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Trwałe zapisanie stabilnego żądania bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednorazowe przejęcie zweryfikowanego żądania lub odzyskanie istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i blokowaniem niepewnych efektów |
| `reconcileRun({runId})` | Sprawdzenie zdalnych potwierdzeń uruchomienia bez ponownej wysyłki, z zachowaniem informacji o zbieżności celu lub nieznanym wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie za pomocą tego samego kontraktu stabilnego ID uruchomienia |
| `cancelRun({runId})` | Żądanie anulowania i oczekiwanie na zakończenie posiadanego wykonania; zwraca `{ success, status?, unconfirmed? }` |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem poszczególnych kroków, polem `remoteOutcome?: 'completed' \| 'unconfirmed'` oraz diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; pomija wyjście kroków i parametry |
| `inspectPhysicalRestore({project, stack, ...})` | Inspekcja próby fizycznego odtworzenia PostgreSQL oraz zapisanych dowodów |

Więcej informacji o limitach wykonania, przeglądzie rewizji, anulowaniu i odzyskiwaniu po awariach znajdziesz w sekcji [Automatyzacja Xec](./automation.md). Krok typu `kind: "release"` zawiera obiekt `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla każdej próby przechowują zaobserwowane dowody dotyczące instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie jest piaskownicą (sandbox) dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest metodą dostępną wyłącznie dla administratora: przechwytuje deklaracje bootstrapa w ograniczonych procesach potomnych i zapisuje ostatnią udaną migawkę. Zwraca `refreshed` oraz listę błędów dla poszczególnych aplikacji (`failures`), zachowując poprzednie metadane w razie niepowodzenia. Operacje `getTopology` i `getTopologyWorkspace` dostępne dla roli viewer raportują źródło deklaracji, czas przechwycenia i ostrzeżenia o pokryciu bez importowania kodu bootstrapa. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` jest jawną operacją dla roli viewer. Porównuje zachowane skróty archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza ludzkich użytkowników z uprawnieniami odczytu oraz uwierzytelnione tożsamości usług klastrowych. Obie są operacjami tylko do odczytu, mają ograniczony zakres i nie biorą udziału w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` jest operacją dla roli viewer. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawnie wskazany niezweryfikowany zakres bez prowizjonowania zasobów ani importowania kodu bootstrap aplikacji. Nazwy z zaimportowanej konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co akcja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżne żądania odczytu współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzanie wydań, operacje na kontach, zarządzanie własnością infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------- |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje i topologia projektu | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowy obszar roboczy | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymywanie i wznawianie na węźle docelowym | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazywanie na węźle docelowym | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrożenie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reviewReleaseMigrations` oraz `migrateRelease` (wyłącznie dla administratora) służą do przeglądu i uruchamiania przygotowanych lokalnych migracji wydania względem zachowanych powiązań PostgreSQL z osobnymi dziennikami dla każdego programu (są one odrzucane przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (wyłącznie dla administratora) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnego przekazywania wydania, `checkRelease`/`deployReviewedRelease` akceptują `applicationChange` (`{ add }` lub `{ returnOf }`) przy `infrastructure: 'preserve'`, a `stackMaintenance` dodatkowo obsługuje przeglądane akcje konserwacji par użytkowników `'review' | 'hold' | 'verify' | 'release'` z parametrem `userHold` (zwracając `UserMaintenanceReceipt` i `holdReview`).

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest metodą dostępną wyłącznie dla administratora. Bez parametru `review` wyświetla podgląd przeładowania bramy z lokalnego drzewa roboczego dla pojedynczej zmiany w `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego checkoutu i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (zapisanego małymi literami identyfikatora UUID v4 bieżącego zakończonego zatrzymania `--keep-infrastructure` na wyłączonym lokalnym stosie) przeprowadza przegląd zimnej bramy z checkoutu bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 w polu `review` stosuje dokładnie to przejście i zapisuje zdarzenie audytu `project.infrastructure.reload-gateway` (łącznie z `retainedStop`, jeśli występuje) bez rejestrowania ścieżek lokalnych, zawartości plików ani obserwacji z workera.

`reviewGatewayPreparation` oraz `retryPublishedApplications` (obie dostępne wyłącznie dla administratora) koordynują przeglądane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba drzewa zainstalowanych aplikacji, bezpośredni selektor, obsługiwaną generację oraz dowody odrzucenia w ramach dzierżawy hosta i zwraca `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany selektora ani przeładowywania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację, zachowując nazwę projektu, historię rejestracji, ustawienia włączonych stosów oraz przestrzeń nazw obszaru roboczego. Nazwa bazowa katalogu nie stanowi żądania zmiany nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania zatrzymaj działające lub uruchamiające się stosy. Konfiguracja jest przeładowywana z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji używaj niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może w przeciwnym razie spowodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` oraz `resumeInstalledStack` wymagają roli `operator`; operacje CRUD na projektach (`addProject`, `updateProject`, `removeProject`) oraz na stosach (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Zapisują one docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt obszaru roboczego](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny (boolean). Pominięcie parametru lub wartość `false` usuwa kontenery stosu po zatrzymaniu aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby i wartość `null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia klastrowego; jego zmiana unieważnia przegląd. Zatwierdzone potwierdzenie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji — tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania dostępnej wyłącznie dla administratora ani nie przyznaje roli viewer uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Działanie |
| ------ | ------ |
| `get({key})` | Odszyfrowanie i odczyt pojedynczego sekretu |
| `set({key, value})` | Zaszyfrowanie i zapisanie |
| `delete({key})` | Usunięcie |
| `list()` | Wylistowanie kluczy (wartości ukryte) |
| `generate({key, bytes?, encoding?})` | Wygenerowanie i zapisanie losowego sekretu bez zwracania jego postaci jawnej |
| `copy({from, to})` | Skopiowanie sekretu między kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze wymaga roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (między usługami, używana w trybie klastrowym).

| Metoda | Działanie |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobranie oczekujących danych synchronizacji |
| `issueAlertDrill()` | Zakolejkowanie oznaczonego incydentu testowego na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczyt dowodów z workera dla pierwotnego zgłoszenia. Obie metody ćwiczeniowe wymagają roli `service_role`. |
| `ackDrained({ids, receipt?})` | Potwierdzenie danych trwale przejętych przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczyt ograniczonej strony zachowanych metryk historycznych; administrator lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozliczenie zachowanych dowodów względem dowodów z bazy danych powiązanych z ładunkiem (wyłącznie tożsamość usługi) |

Metody `drainBuffer` oraz `readUnverifiedMetrics` akceptują administratorów i uwierzytelnione maszyny. Wyłącznie rola `service_role` może potwierdzić pobraną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła master do pobierania partii `drainBuffer` z każdego węzła slave. Węzeł master przyjmuje partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponownej próby aż do momentu potwierdzenia. Odrzucone wpisy pozostają w stanie oczekiwania. Wpisy trwale porzucone są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzłów oraz logi mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległych wpisów.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Działanie |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery i działający demon. Świeży odczyt oczekuje na jedno współdzielone zebranie danych, gdy zapisana w pamięci podręcznej migawka się zestarzała; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja webowa używa tej metody do karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Działanie |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekaźnika dla uprawnionych czytelników i peerów maszynowych na węźle master |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów tabel objętych operacją (`TelemetryResetPreview`) i wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, opróżnienie wybranych tabel i zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi potwierdzającej |

Workery korzystają z uwierzytelnionego protokołu `OmnitronSync` do replikacji
logów i metryk; kontroler potwierdza zapis zatwierdzonych danych (zob.
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(workery/węzły slave oraz demony korzystające wyłącznie z SQLite odrzucają je).
Każdy przegląd jest powiązany z wartościami `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) wywołującego oraz z tożsamością bazy/tabeli
(`oid` i `pg_relation_filenode`), wygasa po 120 sekundach i zostaje zużyty przed
rozpoczęciem wykonania w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zob. [`omnitron telemetry reset`](./cli.md#telemetry-reset) i
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują udział. Kontroler objęty koordynacją przekazuje dodatkowo informacje o dzierżawie PostgreSQL.

| Metoda | Działanie |
| --- | --- |
| `getClusterState()` | Uprawnienia (authority), powód, trwała epoka, aktualność dzierżawy, obserwowany lider i liczba peerów |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Informacja, czy ten węzeł utrzymuje potwierdzoną, aktualną dzierżawę |

Wszystkie operacje odczytu wymagają roli viewer/operator/admin lub tożsamości usługi płaszczyzny sterowania.
Ustąpienie lidera (step-down) wymaga uprawnień administratora. Dawne
anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Obserwacja dzierżawy nie
stanowi blokady (fence) dla zdalnych skutków ubocznych; zob. [koordynację klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Przyjmowanie i odpytywanie śladów rozproszonych.

| Metoda | Działanie |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / zakresu czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań usług |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja wyłącznie do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia i skalowanie |
| `admin`     | tylko `admin`                      | Dowolne wykonywanie poleceń, automatyzacja, SSH, wyłączanie, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda        | `ping` i publiczne punkty końcowe logowania/sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`) i działa na własnej tożsamości wywołującego
  — nie jest ograniczona do administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` — roli operator; `OmnitronProject.deleteStack`
  — roli admin.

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
(`tcp://server:9700`). Pakiet `@omnitron-dev/omnitron/dto/services` eksportuje także współdzielone
funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement` (odróżniającą
niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje bootstrapu wyłącznie do obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt bootstrapu musi przyjmować żądania z przesunięciem portu,
odraczając jednocześnie zadania w tle wywołujące skutki uboczne do czasu jawnej weryfikacji,
wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta
odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchiwania i wystawionej topologii,
stosuje `spec.portOffset` oraz zapieczętowuje hooki cyklu życia, tak aby czytniki metadanych i
zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie
  za odpowiednim uwierzytelnieniem.
- **Długotrwałe wywołania RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego wywołania RPC stosuj
  wzorce asynchroniczne typu fire-and-forget (uruchom zadanie i odpytuj jego status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane workery przechowują wpisy replikacyjne w swojej skrzynce wychodzącej (outbox). Monitoruj dostarczanie przez węzeł zapisany w rejestrze oraz jego potwierdzenia trwałości.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm
  komunikacji między demonami. Jego struktura może się zmieniać między wydaniami bez
  wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą używać `previewTests` do sprawdzenia doboru testów dla
żądanej rewizji projektu przed uruchomieniem budowania; zarówno `projectCommit`, jak i
`testBase` akceptują pełne, zapisane małymi literami 40-znakowe identyfikatory Git OID SHA-1 lub
64-znakowe SHA-256 i muszą korzystać z tego samego formatu obiektów. Metoda `prune`
(tylko dla administratorów) przyjmuje opcjonalny zakres `project`, chroni aktywne wybory stosów
(`selectedRelease`, `launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody
workerów i konsumentów) wraz z historią audytu, odrzuca przestarzałe `apply: true` i wymaga
64-znakowego szesnastkowego skrótu `review` zwróconego przez jej podgląd przed usunięciem artefaktów.
W domyślnym prywatnym magazynie wydań kontrolera (gdy `OMNITRON_RELEASES_DIR` nie jest
ustawione i żadne budowania nie są aktywne ani zakolejkowane) potwierdzone wdrożenia aplikacji
automatycznie wycofują także nieużywane, przestarzałe archiwa aplikacji, zachowując przy tym
cele wycofania (rollback), ścieżki bramy `statics/`, tożsamość manifestu i logi przygotowania
(zapisując wpisy audytowe `release.retention.archived` lub `release.retention.deferred`).
Wykonywanie budowań i stan artefaktów są oddzielone od historii
wdrożeń. Opis przepływu pracy znajduje się w [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` i `list`, obie ograniczone do administratorów.
Sprawdź dostępność, zanim zinterpretujesz pusty wynik jako dowód, że nie wykonano
żadnej operacji. Ślad audytowy rejestruje, kto zażądał zmian w płaszczyźnie sterowania
oraz jakie były ich wyniki.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Szczegóły transakcji, audytu i unieważniania znajdują się w [Dostęp do konsoli](./access.md).

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Szczegóły dotyczące właścicielstwa, weryfikacji hosta oraz ograniczonego binarnego wejścia/wyjścia znajdują się w [Przestrzeń robocza SSH](./terminal.md). Obie usługi są udostępniane na węźle master; nie są to interfejsy API do administrowania użytkownikami aplikacji.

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
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 2 | uwierzytelniona tożsamość usługi sieci mesh |

`OmnitronFiles` to administracyjne API dostępne wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają intencji audytowej.

`OmnitronFileNode` działa na każdym węźle i udostępnia metody `invoke` (typowany protokół plikowy v1 do dostępu do systemu operacyjnego, prywatnego stagingu i trwałych potwierdzeń zapisu) oraz `confirmArchiveRetirement` (powiadomienie odbiorcy działające wyłącznie na węzłach slave, weryfikujące wycofane archiwa transferowe po potwierdzonej promocji wydania) wyłącznie dla uwierzytelnionych równorzędnych usług płaszczyzny sterowania (`service_role`). Nie jest to serwer proxy RPC dla przeglądarki ani aplikacji. Zob. [Przestrzeń robocza plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazywania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Przed wprowadzeniem jakiegokolwiek efektu węzły weryfikują właścicielstwo i dopuszczenie. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również poddane przeglądowi addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując blokowanie
zapisujących (writer fencing) oraz trwałe zapisywanie wyników do niezależnej lokalnej
usługi odbiorcy `OmnitronPreservedDataOwner` nasłuchującej na gnieździe Unix (`serveMigrationDataOwner`
z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` dodatkowo
udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead`, aby synchronizować potwierdzenia odczytu prywatnej skrzynki
odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w
`OmnitronInfra` przyjmują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu
nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zob.
[Addytywne migracje PostgreSQL poddane przeglądowi](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio jednej z tych metod
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
