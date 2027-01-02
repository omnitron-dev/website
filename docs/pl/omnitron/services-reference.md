---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "96e25077d64ae1e5"
---

# Dokumentacja usług {#services-reference}

Poniżej możesz sprawdzić identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanego źródła](../reference/api-index.mdx). Role, ograniczenia transportu oraz włączone moduły decydują o tym, jakie wywołania może wykonywać klient. Lokalny administrator i przyłączony peer używają różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź tę stronę ponownie z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, osobno pobraną kopią kodu źródłowego Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi zdrowia Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania źródeł](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ----------------------------- | ------ | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 9 | viewer (odczyt + własne potwierdzenia odczytu) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszane (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyt dla roli viewer, zasoby i blokady rozmieszczania dla roli operator (`drainNode`/`resumeNode`), zwalnianie offline dla roli admin |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy przeglądają grafy i zgłaszają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczaniem oraz potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie odbioru kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Tożsamość przyłączonej usługi oraz dopuszczenie transferu dla sondy i potwierdzenia odbioru peera. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Odczyt zasobów i obserwacji pamięci masowej dla roli viewer, sterowanie kontenerami dla roli operator, dopuszczanie pamięci masowej płaszczyzny sterowania, ograniczone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 56 | Zasoby dla roli viewer, operacje na pakietach dla roli operator, naprawy, ćwiczenia awaryjne, przejścia systemowe i aktualizacje par użytkownik–menedżer w systemie Linux dla roli admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje przyłączoną tożsamość, podpis lub dowód właściwy dla danej ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja użytkownika / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy zatrzymań dla roli viewer; cykl życia, przeglądy uruchomień i weryfikacje wydań dla roli operator; administrator zarządza rejestracjami, przeglądami hostów/migracji/rozmieszczania, przeładowaniami lokalnej bramy, przygotowanymi migracjami wydań, zweryfikowanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Zasoby dla roli viewer, podgląd testów, logi, budowanie i atestacja dla roli operator, czyszczenie i nadpisania dla roli admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla roli operator, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczone operacje naprawcze oraz ćwiczenia awaryjne przeznaczone wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (pozyskiwanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ----------------------------- | ------ | ---------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty oraz ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę zdrowia Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | -------------------- | ------ | ---------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty dla roli viewer / płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla roli operator / płaszczyzny sterowania; `cleanup` i `evictApp` dla roli admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 metod szczegółowych wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne konkretny demon udostępnia nieuwierzytelnionemu połączeniu. Narzędzie raportuje zaobserwowaną ekspozycję jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa formatu PascalCase `Omnitron<Subsystem>` bez
sufiksu wersji. Wyjątkiem jest `Health@1.0.0`, którego nazwa nie ulegnie
zmianie: jest to własny, wersjonowany format Netron, deklarowany przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmienić. Odpytuj go z uwzględnieniem
tego sufiksu.

## Co zawiera `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon loguje identyfikatory, którymi dysponuje.
Lista ta jest **nadzbiorem** zawartości tej strony: zarządzane aplikacje rejestrują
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

CLI oraz aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienta dla usług demona są publikowane z pakietu
`@omnitron-dev/omnitron/dto/services` (w tym `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`
oraz inne); prywatne wewnętrzne usługi IPC demona i guardiana na dedykowanych lokalnych
gniazdach Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) nie są udostępniane na publicznej magistrali demona.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja zawiera listę metod, które możesz wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdziesz w plikach `src/services/<name>.rpc-service.ts`
oraz w importowanych przez nie typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów oraz ich dostarczanie dla progów zdefiniowanych przez operatora (np. metryka
przekracza wartość, aplikacja uległa awarii N razy itd.).

| Metoda | Działanie |
| ------ | --------- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Aktualizacja reguły (opcjonalny parametr `expectedRevision` chroni przed współbieżnymi zmianami) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId})` | Oznaczenie jako potwierdzony (osoba potwierdzająca jest ustalana na podstawie uwierzytelnionej sesji) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekaż `inboxFor`, aby uwzględnić stan odczytu dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń odczytu w skrzynce alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczby alertów (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami i wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | --------- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca token JWT i identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokena JWT; zwraca zawarte w nim deklaracje (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie czasu ważności sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (poświadczeniem jest identyfikator sesji lub token).
`getActiveSessions` i `changePassword` są oznaczone jako `@Public({ auth: true })` —
może je wywołać każdy uwierzytelniony podmiot w odniesieniu do własnej tożsamości (bez wymogu uprawnień administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, ich przywracanie oraz planowanie harmonogramów.

| Metoda | Działanie |
| ------ | --------- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zapisanie artefaktów `storage-objects` (jawnie wskazany zasobnik) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa wszystkich baz danych w rejestrze |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca również stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie stanu z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu baz danych, wyniki harmonogramów, kolejne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia operacji tworzenia kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, jeśli nie istnieje |
| `cancelOperation({id, revision})` | Zlecenie anulowania dokładnie wskazanej, zweryfikowanej rewizji operacji |
| `reconcileOperation({id, revision})` | Analiza zachowanych dowodów wykonania po utracie kontroli przez backend; nigdy nie ponawia efektu operacji |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora zezwalającej na wykonanie nowej kopii zapasowej przy jednoczesnym zachowaniu statusu `unknown` i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Usługa jest obsługiwana przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli `viewer`;
każda mutacja wymaga uprawnień `admin`.

Identyfikator operacji określa jedną próbę wykonania; jego ponowne użycie nie uruchamia
ponownie tworzenia kopii zapasowej ani przywracania. Przed anulowaniem lub uzgodnieniem
(reconciliation) należy odczytać najnowsze potwierdzenie: zmieniona rewizja zostanie odrzucona.
Anulowanie może zwrócić status `cancelling` lub `unknown`, dopóki zakończenie nie zostanie
potwierdzone, i nie cofa zapisów w bazie danych już wprowadzonych przez proces przywracania.
Uzgodnienie sprawdza zapisany zasób wykonawczy; nie może wnioskować o powodzeniu na podstawie
braku procesu ani powtórzyć niepotwierdzonej operacji. Przegląd administracyjny rejestruje
uwierzytelnionego wykonawcę oraz dokładną rewizję; nie poświadcza poprawności archiwum ani nie
zatrzymuje egzekutora. Zobacz [przegląd nieznanych kopii zapasowych](./cli.md#backup-unknown-review),
aby poznać zasady dopuszczania w trybie online/offline oraz wymagania dotyczące zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca wywołanie: należy użyć przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca wywołanie przed jakąkolwiek mutacją; poprzednie wydanie należy wybrać w przepływie stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano egzekutora artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii są przechowywane wyłącznie jako zapisane wywołania, a nie jako dowód przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i przez SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanowanie lokalnego środowiska Docker |
| `discoverNodes({hosts})` | Skanowanie wskazanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Używana przez polecenie `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca przez Netron. Aplikacja webowa subskrybuje tutaj
aktualizacje interfejsu użytkownika na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają rolę `viewer`. Publikacja zdarzeń odbywa się wyłącznie wewnętrznie w demonie.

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

Operacje na flocie między węzłami: rejestrowanie węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie węzły w rejestrze |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zbiorczy stan zdrowia / liczby |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Podniesienie / obniżenie roli węzła |
| `drainNode({nodeId})` | Ustanowienie wstrzymania przydziału punktów końcowych (`{ success, drainRevision }`); działające procesy pozostają uruchomione |
| `resumeNode({nodeId, drainRevision})` | Zdjęcie wstrzymania przydziału, gdy węzeł ma świeży sygnał heartbeat (`<= 30s`) oraz pasującą wartość `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Zdjęcie wstrzymania przydziału na węźle offline i oznaczenie go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje zasobów i wstrzymania przydziału (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram zapisuje lokalną aktywność (liveness) dla własnego wpisu rejestracji.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu — wykonuje doraźne sprawdzenia HTTP / TCP / DB.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sprawdzenie jednej aplikacji |
| `checkApps()` | Sprawdzenie każdej aplikacji |
| `checkInfrastructure()` | Sprawdzenie usług Postgres / Redis itp. |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz udostępnionej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez host.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers({owner?}?)` | Wszystkie zarządzane kontenery (opcjonalny filtr `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Końcowe wpisy dziennika (logi) jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu w celu jej zachowania bez uzgadniania (reconcile) |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonującym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytywania wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór przejrzanego modułu Lua na zachowanej bramce w punkcie zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu przychodzącego (ingress) lub odczyt stanu skonfigurowanego/obserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany oraz walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie ruchu przychodzącego (ingress) właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odzyskanie przerwanej publikacji ruchu przychodzącego (ingress) |
| `observeStorage` / `storageActivity` | Odczyt lokalnych marginesów pamięci masowej, limitów montowania (`readyDecline?`) oraz aktywnych/wstrzymanych rezerwacji wsadowych pamięci masowej (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspekcja, rezerwowanie, przesyłanie i rozliczanie ograniczonych biletów wsadowych pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); obsługuje `observedSettlement: true`, powiązanie `jobVersion` / `withdrawalDigest` (`outstandingVersionDigest`, `outstandingTopology`, `declined`, `recovered`), świeże wywołanie `settleStorage({ ticket, outcome, snapshot?, recovery? })` po zapisie oraz nieodebrane wycofanie przez `settleStorage({ outcome: 'declined-ready', key, proof, snapshot, submitted, ticket? })` |

Użytkownicy z rolą `viewer` mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie
oraz usuwanie kontenerów wymaga roli operatora lub administratora. Dane połączenia,
udostępnianie zasobów, inspekcja hosta oraz wybór bramki dopuszczają operatorów,
administratorów i uwierzytelnione maszyny. Konfiguracja ruchu przychodzącego (ingress),
wycofanie przejęcia oraz odzyskiwanie wymagają roli `admin` lub `service_role`.
Poświadczenie usługi nadaje dostęp wyłącznie do tych metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Działanie |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Pojedynczy pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Końcówka logów |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Wykonanie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych i odrzuconych logów oraz głębokość bufora |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({handles, ...})` | Stronicowanie lokalnych dla odbiorcy wierszy bazy danych `logs` (`nodeId IS NULL`) dla potwierdzonych uchwytów i okna uruchomienia (`service_role`) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Warto zwrócić uwagę,
że filtrem pełnotekstowym jest `search`, a nie `grep`, natomiast `streamLogs`
działa w trybie odpytywania (polling) — zwraca stronę wyników kończącą się
na bieżącej chwili i nie utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej stanu lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odzyskiwanie systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa danych historycznych (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na paczkach (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Pasywne odzyskiwanie etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `completeSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `sealSystemPreparation`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`/`observe-external`) |
| Aktualizacje par menedżera użytkowników (admin) | `inspectUserEnrollment`, `prepareUserPair`, `placeUserOperator`, `importUserPair`, `transitionUserPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Wdrażanie zarządzanego backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` (udostępniające pole `preflightSelectionRevision` w `KernelRolloutTarget`) |

Zawiera mechanizm pasków dostępności, którego aplikacja webowa używa do
rysowania zielono-żółto-czerwonych wskaźników dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI i lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane po stronie wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Operacje modyfikujące muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniowanie pipeline'u |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowe zastąpienie zweryfikowanej definicji z zachowaniem jej ID i historii uruchomień |
| `getPipeline({id, workspace?})` | Odczyt jednego pipeline'u, jego rewizji oraz informacji o możliwości warunkowej aktualizacji |
| `listPipelines(query?)` | Lista zapisanych definicji (opcjonalne zapytanie stronicujące lub filtrujące) |
| `listWorkspace({project, stack?, limit?})` | Zwrot definicji oraz podsumowań historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje korzystają z bieżących celów, a uruchomienia z celów zapisanych w chwili przyjęcia. |
| `deletePipeline({id})` | Usunięcie pipeline'u |
| `prepareRun({runId, id, expectedRevision, params?})` | Utrwalenie stabilnego zlecenia bez jego wykonania |
| `startRun({runId, expectedDigest, params?})` | Jednorazowe przejęcie zweryfikowanego zlecenia lub odzyskanie jego istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i blokadą niepewnych efektów |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłki, z zachowaniem stanu zbieżności celu lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego identyfikatora uruchomienia |
| `cancelRun({runId})` | Zgłoszenie anulowania i oczekiwanie na zakończenie posiadanego wykonania |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym rozmiarem wyjścia dla każdego kroku i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historyczne; bez wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Inspekcja próbnego fizycznego odtwarzania bazy PostgreSQL i zarejestrowanego materiału dowodowego |

Informacje o limitach wykonania, przeglądzie rewizji, anulowaniu i odzyskiwaniu po awariach znajdują się w sekcji [Automatyzacja Xec](./automation.md). Krok typu `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydentny właściciel dostarcza plik wykonywalny. Przypisane do prób rekordy `PipelineReleaseExecution` oddzielają zaobserwowane dowody instalacji i właściciela od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy (sandbox) dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Operacja `refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla administratorów: przechwytuje deklaracje startowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w razie niepowodzenia. Operacje `getTopology` i `getTopologyWorkspace` dla roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia o pokryciu bez importowania kodu startowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

Operacja `inspectInstalledArtifacts({ project, stack })` to jawna operacja roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej węzłowy odpowiednik, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno użytkowników czytających, jak i uwierzytelnione tożsamości usługowe klastra. Obie operacje są tylko do odczytu, ograniczone czasowo i nie występują w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dla roli `viewer`. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawne informacje o niezweryfikowanym pokryciu bez aprowizacji ani importowania kodu startowego aplikacji. Zaimportowane nazwy konfiguracji rozwiązują się do tego samego zakresu uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia sprawdzenia wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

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
| Zatrzymanie i wznowienie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczenie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracje i odtwarzanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Operacje `reviewReleaseMigrations` i `migrateRelease` (wyłącznie dla administratorów) weryfikują i uruchamiają przygotowane lokalne migracje wydania względem zachowanych powiązań PostgreSQL z rejestrami na poziomie programu (odrzucanymi przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (wyłącznie dla administratorów) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnej dystrybucji wydania, `checkRelease`/`deployReviewedRelease` akceptują `applicationChange` (`{ add }` lub `{ returnOf }`) przy `infrastructure: 'preserve'`, a `stackMaintenance` dodatkowo obsługuje zweryfikowane akcje konserwacji par użytkowników `'review' | 'hold' | 'verify' | 'release'` z parametrem `userHold` (zwracając `UserMaintenanceReceipt` oraz `holdReview`).

Operacja `reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest dostępna wyłącznie dla administratorów. Bez podania `review` prezentuje podgląd lokalnego przeładowania bramy z drzewa roboczego dla pojedynczej zmiany `lua/*.lua` pomiędzy dwoma różnymi 40-znakowymi commitami Git względem zamontowanego checkoutu i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (pisanego małymi literami UUID v4 bieżącego zakończonego zatrzymania `--keep-infrastructure` na wyłączonym lokalnym stosie) weryfikuje zimną bramę checkoutu bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` aplikuje dokładnie to przejście i rejestruje zdarzenie audytowe `project.infrastructure.reload-gateway` (włącznie z `retainedStop`, jeśli występuje) bez zapisywania ścieżek lokalnych, zawartości plików ani obserwacji workerów.

Operacje `reviewGatewayPreparation` i `retryPublishedApplications` (obie wyłącznie dla administratorów) koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy. `reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni selektor, serwującą generację oraz dowód odrzucenia w ramach dzierżawy hosta, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw przestrzeni roboczej. Nazwa bazowa katalogu nie jest żądaniem zmiany nazwy. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest przeładowywana z nowej ścieżki przy kolejnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji należy używać niemutowalnego katalogu wydania; w przeciwnym razie mutowalne dowiązanie symboliczne `current` może doprowadzić do rozbieżności między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` roli `operator`; operacje CRUD projektów (`addProject`, `updateProject`, `removeProject`) oraz stosów (`createStack`, `deleteStack`) roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one intencję docelową, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

Operacje `reviewStackStop({ project, stack, keepInfrastructure? })` i `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny. Pominięcie wartości lub wartość `false` powoduje usunięcie kontenerów stosu po zatrzymaniu aplikacji; wartość `true` zachowuje je wraz z ich własnością. Łańcuchy znaków, liczby oraz `null` są nieprawidłowe. Tryb stanowi część skrótu przeglądu, planu węzła oraz podpisanego pozwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb pomiędzy przeładowaniami strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne uruchamianie aplikacji, tak samo jak pełne zatrzymanie. Nie dodaje ścieżki wykonania przeznaczonej wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfrowuje i odczytuje pojedynczy sekret |
| `set({key, value})` | Szyfruje i zapisuje |
| `delete({key})` | Usuwa |
| `list()` | Wyświetla listę kluczy (wartości są ukryte) |
| `generate({key, bytes?, encoding?})` | Generuje i zapisuje losowy sekret bez zwracania jego postaci jawnej |
| `copy({from, to})` | Kopiuje sekret pomiędzy kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Międzydemonowa synchronizacja stanu (usługa-do-usługi, używana w trybie klastrowym).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuje oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody workera dla oryginalnego zgłoszenia. Obie metody ćwiczeniowe wymagają roli `service_role`. |
| `ackDrained({ids, receipt?})` | Potwierdza odbiór danych trwale przejętych przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; wymaga roli administratora lub tożsamości usługowej |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody względem dowodów bazodanowych powiązanych z ładunkiem (wyłącznie tożsamość usługowa) |

Operacje `drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie rola `service_role` może potwierdzić pobraną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja; w celu naprawy należy przekazać `restore: true`. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła nadrzędnego (`master`) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (`slave`). Węzeł nadrzędny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponownej próby aż do potwierdzenia. Odrzucone wpisy pozostają w stanie oczekującym. Wpisy odrzucone trwale są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh?, section? }?)` | Procesor, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon hosta. Świeży odczyt oczekuje na jedno wspólne zebranie danych, gdy buforowana migawka wygasła; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja webowa używa tej operacji na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Działanie |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania dla uprawnionych czytelników i węzłów maszynowych w węźle głównym |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów tabel objętych operacją (`TelemetryResetPreview`) oraz wygenerowanie jednorazowego UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel (`truncate`) i zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utraconej odpowiedzi z potwierdzeniem |

Workery wykorzystują uwierzytelniony protokół `OmnitronSync` do replikacji logów
i metryk; kontroler potwierdza zatwierdzone dane (zobacz
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(workery/węzły podrzędne oraz demony działające wyłącznie na SQLite odrzucają je).
Każdy przegląd jest powiązany z `userId`, `sessionId`, `scope`
(`'metrics' | 'logs' | 'both'`) wywołującego oraz tożsamością bazy danych
i tabeli (`oid` oraz `pg_relation_filenode`), wygasa po 120 sekundach
i zostaje zużyty przed rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO oraz strażniki typów czasu wykonania są eksportowane
z `@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) i
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują swój udział w klastrze. Przyłączony kontroler dodatkowo zgłasza swoją dzierżawę PostgreSQL.

| Metoda | Działanie |
| --- | --- |
| `getClusterState()` | Autorytet, powód, trwała epoka, aktualność dzierżawy, obserwowany lider oraz liczba peerów |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Czy ten węzeł utrzymuje potwierdzoną, aktualną dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi
płaszczyzny sterowania. Ustąpienie z funkcji lidera (`stepDown`) wymaga
uprawnień administratora. Dawne anonimowe metody głosowania i heartbeat zostały
usunięte. Sama obserwacja dzierżawy nie stanowi bariery (fence) dla zdalnych
efektów ubocznych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie rozproszonych śladów (traces).

| Metoda | Działanie |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / zakresu czasu |
| `getServiceMap()` | Wyznaczona topologia wywołań między usługami |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe możliwości |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja wyłącznie do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia i skalowanie |
| `admin`     | tylko `admin`                      | Dowolne wykonanie kodu, automatyzacja, SSH, zamykanie systemu, sekrety, zmiany ról |
| anonimowy   | każdy z dostępem do gniazda (socket) | `ping` i publiczne endpointy logowania/sesji |

Metody w obrębie tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest dostępna anonimowo;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego
  wywołującego (`@Public({ auth: true })`) i działa na własnej tożsamości
  wywołującego — nie wymaga uprawnień administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` roli operator; `OmnitronProject.deleteStack`
  roli admin.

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
`isLostRpcAcknowledgement` (odróżniającą niejednoznaczną utratę połączenia
transportowego od potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje rozruchowe wyłącznie do obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt rozruchowy musi przyjmować zapytania na przesuniętym
offsecie portu, jednocześnie odraczając zadania w tle wywołujące efekty uboczne
do czasu jawnej weryfikacji, wyeksportuj jego definicję za pomocą
`defineRequestOnly(input, spec)` z `@omnitron-dev/omnitron`
(`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja ta odfiltrowuje moduły
działające wyłącznie w tle bez portów nasłuchiwania ani udostępnionej topologii,
stosuje `spec.portOffset` i blokuje hooki cyklu życia, aby czytniki metadanych
oraz zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych
workerów.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je
  wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego
  połączenia RPC stosuj wzorzec „uruchom i zapomnij” (uruchom zadanie,
  a następnie odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane workery
  przetrzymują wpisy replikacji w swojej skrzynce wychodzącej (outbox).
  Monitoruj dostarczanie za pośrednictwem przypisanego węzła oraz jego
  potwierdzeń utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny
  mechanizm komunikacji między demonami. Jego kształt może ulec zmianie między
  wydaniami bez wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode`
oraz `deployments`. Operatorzy mogą użyć `previewTests`, aby przed rozpoczęciem
budowania sprawdzić wybór testów dla żądanej rewizji projektu. Metoda `prune`
(tylko dla administratora) przyjmuje opcjonalny zakres `project`, chroni aktywne
wybory stosów (`selectedRelease`, `launchConfirmation`,
`deploymentOperation.release`/`rollbackRelease` oraz dowody workerów lub
konsumentów) wraz z historią audytu, odrzuca przestarzały parametr `apply: true`
i przed usunięciem artefaktów wymaga 64-znakowego skrótu szesnastkowego `review`
zwróconego przez jej podgląd. W domyślnym prywatnym magazynie wydań kontrolera
(gdy zmienna `OMNITRON_RELEASES_DIR` nie jest ustawiona i żadne budowania nie są
aktywne ani zakolejkowane), potwierdzone wdrożenia aplikacji automatycznie
wycofują także nieużywane, przestarzałe archiwa aplikacji, zachowując
jednocześnie cele wycofania (rollback), ścieżki bramy `statics/`, tożsamość
manifestu oraz logi przygotowania (zapisując wpisy audytu
`release.retention.archived` lub `release.retention.deferred`). Wykonywanie
budowań oraz stan artefaktów są oddzielone od historii wdrożeń. Przebieg procesu
opisano w [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` i `list`, obie ograniczone do
administratorów. Przed zinterpretowaniem pustego wyniku jako dowodu na to, że
nie wykonano żadnej operacji, należy sprawdzić dostępność. Ścieżka audytu
rejestruje, kto wnioskował o zmiany w płaszczyźnie sterowania oraz ich
rezultaty.

## Administracja Console i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do Console](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Obszar roboczy SSH](./terminal.md), aby uzyskać informacje o własności, weryfikacji hostów i ograniczonym binarnym I/O. Obie usługi są rejestrowane w węźle głównym; nie stanowią one interfejsów API do obsługi kont użytkowników aplikacji.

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


## Usługi obszaru roboczego plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to API administratora działające wyłącznie w węźle głównym: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; operacje mutujące oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy v1 wyłącznie dla uwierzytelnionych węzłów usługowych płaszczyzny sterowania. Implementuje dostęp na poziomie systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Obszar roboczy plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
Metody `stopStack` oraz `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

`OmnitronProject` koordynuje również przeglądane addytywne migracje PostgreSQL
za pomocą sześciu metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując izolację
piszącego (writer fencing) oraz trwałe zapisywanie wyników do niezależnej
lokalnej usługi odbiorcy działającej na gnieździe Unix
`OmnitronPreservedDataOwner` (`serveMigrationDataOwner` z
`@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` dodatkowo udostępnia
`markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead`, aby synchronizować potwierdzenia odczytu
prywatnej skrzynki odbiorczej przez Netron (`daemon.inbox_changed`). Mutacje
kontenerów w `OmnitronInfra` przyjmują `ManagedContainerTarget`
(`expectedContainerId`), dzięki czemu nieaktualna akcja nie może zadziałać na
odtworzonym kontenerze. Zobacz
[Przeglądane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Daemon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio jednej z wymienionych metod
- [Console](./console.md) — aplikacja webowa korzysta z tych samych usług
