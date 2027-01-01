---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja referencyjna usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "72e342486d11c7d8"
---

# Dokumentacja referencyjna usług {#services-reference}

Sprawdź poniżej identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanych źródeł](../reference/api-index.mdx). Role, ograniczenia transportu i włączone moduły określają, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany peer używają różnych usług do przeglądania transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź tę stronę ponownie z katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
ścieżką do osobno pobranej kopii źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Sprawdzenie odczytuje każdą klasę usługi i jej własne metody `@Public` z demona oraz zaimportowanej usługi health z Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ------------------- | ------- | ------------------- |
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
| `fleet.rpc-service.ts` | `OmnitronFleet` | 9 | Odczyty viewer, inwentarz operatora i wstrzymania rozmieszczania (`drainNode`/`resumeNode`), zwolnienie offline przez admina |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 13 | Operatorzy podglądają grafy i zgłaszają propozycje pokojów. Administratorzy zarządzają aktywacjami, dostarczaniem i potwierdzeniami odczytu. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza oraz sprawdza potwierdzenie kontrolera odbiorczego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu dla sondy peera oraz potwierdzenia. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 27 | Inwentarz i obserwacje pamięci masowej (viewer), sterowanie kontenerami (operator), dopuszczanie pamięci masowej płaszczyzny sterowania, ograniczone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 49 | Inwentarz (viewer), operacje na pakietach (operator), naprawy, ćwiczenia awaryjne i przejścia systemowe (admin) |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód właściwy dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 91 | Odczyty i przeglądy zatrzymań (viewer); cykl życia, przeglądy uruchomień i kontrole wydań (operator); administrator zarządza rejestracjami, przeglądami hostów/migracji/rozmieszczenia, przeładowaniami lokalnej bramy, przygotowanymi migracjami wydań, przejrzanymi addytywnymi migracjami PostgreSQL oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz (viewer), podgląd testów, logi, budowanie i atestacja (operator), czyszczenie i nadpisania (admin) |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla operatora, narzędzia o zakresie tury i lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczone operacje naprawcze oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 4 | `getRelayStats` · `CONTROL_PLANE_READ_ROLES`. [`previewReset`, `resetHistory`, `resetReceipt`](#omnitrontelemetry--telemetryrpc-servicets) · `ADMIN_ROLES` |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (pozyskiwanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia chronioną rolami fasadę metryk oraz importuje usługę health z Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operatora/płaszczyzny sterowania; `cleanup` i `evictApp` dla admina |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 szczegółowych metod wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, jakie metody diagnostyczne konkretny demon udostępnia nieuwierzytelnionemu połączeniu. Zaobserwowane udostępnienie jest raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa formy PascalCase `Omnitron<Subsystem>` bez
przyrostka wersji. Wyjątkiem jest `Health@1.0.0` i nie zostanie on
zmieniony: identyfikator ten ma własną wersjonowaną postać Netron, zadeklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc Omnitron nie może go modyfikować. Odpytuj go z uwzględnieniem tego
przyrostka.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon rejestruje w logach identyfikatory, które posiada.
Lista ta jest **nadzbiorem** usług opisanych na tej stronie: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie świadczy o tym, że jest to usługa demona, a jej brak
na tej stronie nie oznacza luki w dokumentacji.

Odpytuj usługi poprzez standardowy mechanizm interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

CLI oraz aplikacja webowa robią pod spodem dokładnie to samo. Typowane interfejsy
klienckie dla usług demona są publikowane w
`@omnitron-dev/omnitron/dto/services` (w tym `IDaemonService`,
`IProjectRpcService`, `IOmnitronAuthService`, `IOmnitronLogsService`,
`IOmnitronInfraService`, `IOmnitronDeployService`, `IOmnitronNodesService`,
`IOmnitronReleaseService`, `IOmnitronPipelinesService`, `IOmnitronAlertsService`,
`IOmnitronFleetService`, `IOmnitronMetricsService`, `IOmnitronFlowsService`,
`IOmnitronStudioService`, `IOmnitronFilesService`, `ITelemetryResetService`,
oraz inne); prywatne wewnętrzne usługi IPC demona/guardiana na dedykowanych lokalnych
gniazdach Unix (`OmnitronBackendControl`, `OmnitronExecution`, `OmnitronSupervisor`,
`OmnitronPreservedDataOwner`) nie są udostępniane na publicznej magistrali demona.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja zawiera listę metod, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w plikach
`src/services/<name>.rpc-service.ts` oraz w importowanych przez nie typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez
operatora (metryka przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Działanie |
| ------ | --------- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, expectedRevision?, ...})` | Częściowa aktualizacja reguły (opcjonalne `expectedRevision` chroni przed współbieżną edycją) |
| `deleteRule({id, expectedRevision?})` | Usunięcie reguły (`AlertRuleTarget` z opcjonalnym `expectedRevision`) |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId})` | Oznaczenie jako potwierdzony (osoba potwierdzająca jest pobierana z uwierzytelnionej sesji) |
| `getActiveAlerts({limit?, inboxFor?})` | Aktualnie aktywne, nierozwiązane alerty (przekazanie `inboxFor` wylicza stan przeczytania dla danego użytkownika) |
| `markNotificationsRead({inboxFor, ids})` | Zapisanie potwierdzeń odczytu w skrzynce alertów dla danego użytkownika (`viewer`+) |
| `getSummary()` | Zbiorcze liczniki (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wydawanie tokenów JWT.

| Metoda | Działanie |
| ------ | --------- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca JWT oraz identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie czasu wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

Metody `signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` są oznaczone jako `allowAnonymous` (poświadczeniem jest identyfikator
sesji lub token). Metody `getActiveSessions` i `changePassword` mają atrybut
`@Public({ auth: true })` — są dostępne dla każdego uwierzytelnionego
wywołującego i działają na jego własnej tożsamości (nie wymagają uprawnień administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, przywracanie oraz harmonogramowanie.

| Metoda | Działanie |
| ------ | --------- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zrzut zasobów `storage-objects` (jawny zasobnik) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Przywrócenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu baz danych, wyniki harmonogramów, następne uruchomienia oraz pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia operacji tworzenia kopii zapasowych i przywracania, w tym zweryfikowane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Zlecenie anulowania dokładnie zweryfikowanej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie własności po stronie backendu; nigdy nie ponawia wykonania operacji |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisanie decyzji administratora o dopuszczeniu nowej kopii zapasowej przy jednoczesnym zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda mutacja wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie wykonuje ponownie kopii zapasowej ani przywracania. Przed
anulowaniem lub uzgodnieniem należy odczytać najnowsze potwierdzenie: zmieniona rewizja
zostanie odrzucona. Anulowanie może zwrócić status `cancelling` lub `unknown`, dopóki
zakończenie nie zostanie potwierdzone, i nie cofa zapisów w bazie danych już zastosowanych
przez operację przywracania. Uzgodnienie obserwuje zarejestrowany zasób wykonania; nie
może wywnioskować powodzenia na podstawie braku procesu ani ponowić niepotwierdzonej
operacji. Przegląd administracyjny rejestruje uwierzytelnionego aktora oraz dokładną
rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać
zasady dopuszczania w trybie online/offline oraz wymaganie zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp kompatybilnościowy do starszych rekordów operacji dla poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca wywołanie: użyj przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca wywołanie przed jakąkolwiek mutacją; wybierz poprzednie wydanie w przepływie stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów dla pojedynczych aplikacji |

Historyczne etykiety strategii przechowuje się wyłącznie jako zapisane wywołania, a nie jako dowód zrealizowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i przez SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanowanie lokalnego środowiska Docker |
| `discoverNodes({hosts})` | Skanowanie wskazanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Wykorzystywane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca przez Netron. Aplikacja webowa
subskrybuje ją w celu odbierania aktualizacji interfejsu na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają rolę `viewer`. Publikacja zdarzeń odbywa się wewnętrznie w demonie.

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

Operacje na flocie pomiędzy węzłami: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zbiorczy stan zdrowia / liczniki |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awansowanie / degradacja roli węzła |
| `drainNode({nodeId})` | Nałożenie blokady przydzielania punktów końcowych (`{ success, drainRevision }`); uruchomione procesy pozostają aktywne |
| `resumeNode({nodeId, drainRevision})` | Zdjęcie blokady przydzielania, gdy węzeł ma świeży sygnał heartbeat (`<= 30s`) i pasującą rewizję `drainRevision` (`operator`) |
| `releaseOfflineNode({nodeId, drainRevision})` | Zdjęcie blokady przydzielania na węźle offline i oznaczenie go jako offline (`admin`) |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
aktualizacje inwentarza oraz blokady przydzielania (`registerNode`, `removeNode`, `setRole`, `drainNode`, `resumeNode`)
wymagają roli `operator`; `releaseOfflineNode` wymaga roli `admin`. Harmonogram rejestruje lokalną żywotność względem własnej rejestracji.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy kondycji — uruchamiają na żądanie testy HTTP / TCP / baz danych.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sprawdzenie jednej aplikacji |
| `checkApps()` | Sprawdzenie każdej aplikacji |
| `checkInfrastructure()` | Sprawdzenie baz Postgres / Redis itp. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz aprowizowanej infrastruktury, sterowanie kontenerami oraz ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers({owner?}?)` | Wszystkie zarządzane kontenery (opcjonalny filtr `owner`) |
| `getConnectionInfo({service, project?, stack?})` | Rozwiązany host / port / poświadczenia dla usługi logicznej |
| `getContainerLogs({container, expectedContainerId?, tail?})` | Podgląd końcowych logów jednego kontenera |
| `startContainer({container, expectedContainerId?})` | Uruchomienie zarządzanego kontenera (`ManagedContainerTarget`) |
| `stopContainer({container, expectedContainerId?, timeout?})` | Zatrzymanie zarządzanego kontenera (`ManagedContainerTarget`) |
| `removeContainer({container, expectedContainerId?})` | Usunięcie zarządzanego kontenera (`ManagedContainerTarget`) |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu pod kątem zachowania stanu bez jej uzgadniania |
| `provisionStack` / `inspectHostServices` | Uzgodnienie lub inspekcja infrastruktury na hoście wykonującym operację |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytywania wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór sprawdzonego modułu Lua na zachowanej bramce w ramach zatrzymania po stronie odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ruchu ingress lub odczyt stanu skonfigurowanego/obserwowanego |
| `checkHostIngress` / `validateHostIngress` | Sprawdzenie proponowanej zmiany i walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie reguł ingress właściciela ze sprawdzaniem generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Przywrócenie przerwanej publikacji ruchu ingress |
| `observeStorage` / `storageActivity` | Odczyt lokalnych marginesów pamięci masowej, limitów montowania oraz aktywnych/wstrzymanych rezerwacji wsadowych (`CONTROL_PLANE_READ_ROLES`) |
| `storageStatus` / `reserveStorage` / `submitStorage` / `settleStorage` | Inspekcja, rezerwacja, przesyłanie i rozliczanie ograniczonych biletów wsadowych pamięci masowej kontrolera (`CONTROL_PLANE_ROLES`); obsługuje `observedSettlement: true` na `StorageBatch`/`StorageReservation` oraz świeże rozliczenie po zapisie przez `settleStorage({ ticket, outcome, snapshot? })` |

Użytkownicy z rolą `viewer` mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie
oraz usuwanie kontenerów wymaga roli operatora lub administratora. Szczegóły połączenia,
aprowizacja, inspekcja hosta i wybór bramki dopuszczają operatorów, administratorów oraz
uwierzytelnione maszyny. Konfiguracja ruchu ingress, cofanie przejęć i odzyskiwanie wymagają
roli `admin` lub `service_role`. Poświadczenie usługi przyznaje dostęp wyłącznie do tych metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Działanie |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Końcówka logów |
| `listDeployments({namespace?})` | Lista wdrożeń |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Uruchomienie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga uprawnień `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | ------ |
| `queryLogs({app?, appPrefixes?, nodeId?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba logów przyjętych / odrzuconych oraz głębokość bufora |
| `streamLogs({app?, appPrefixes?, nodeId?, labels?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów od najstarszego (domyślnie 100) |
| `readLocalLaunchLogs({app, ...})` | Odczyt lokalnych plików uruchomieniowych stdout/stderr (`service_role`) |

Polecenie `omnitron logs` wywołuje `queryLogs` albo `streamLogs`. Zwróć uwagę, że
filtrem pełnotekstowym jest `search`, a nie `grep`, natomiast `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się na bieżącej chwili i nie
utrzymuje otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej kondycji lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odzyskiwanie w systemie Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historii (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach (bundle) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie pasywnego etapu (stage) | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `previewSystemPair`, `transitionSystemPair` (`prepare`/`apply`/`recover`/`observe-prepare`/`observe`) |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Wdrażanie zarządzanego backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm pasków dostępności (uptime-bar), którego aplikacja webowa używa do
rysowania zielono-żółto-czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec oraz powłoki, współdzielona przez Console, CLI i lokalny serwer MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają uprawnień `admin`; sesja użytkownika jest ponownie weryfikowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | ------ |
| `createPipeline(definition)` | Zdefiniowanie potoku (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowa podmiana zweryfikowanej definicji z zachowaniem jej ID oraz historii uruchomień |
| `getPipeline({id, workspace?})` | Odczyt jednego potoku, jego rewizji oraz możliwości aktualizacji warunkowej |
| `listPipelines(query?)` | Lista zarejestrowanych definicji (opcjonalne zapytanie paginacji/filtrowania) |
| `listWorkspace({project, stack?, limit?})` | Zwrócenie definicji oraz podsumowań historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje korzystają z bieżących celów, a uruchomienia z celów zapisanych w chwili przyjęcia. |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Zapisanie stabilnego żądania bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednorazowe przejęcie zweryfikowanego żądania lub odzyskanie jego istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja od zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i blokadą niepewnych efektów |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłania nowych zadań, z zachowaniem zbieżności docelowej lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego ID uruchomienia |
| `cancelRun({runId})` | Zgłoszenie anulowania i oczekiwanie na zakończenie obsługiwanego wykonania |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonym wyjściem dla każdego kroku i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez wyjścia kroków i parametrów |
| `inspectPhysicalRestore({project, stack, ...})` | Inspekcja próbnego fizycznego odtworzenia bazy PostgreSQL oraz zapisanych dowodów |

Limity wykonania, przegląd rewizji, anulowanie i odzyskiwanie po awariach opisano w dokumencie [Automatyzacja Xec](./automation.md). Krok `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób oddzielają zaobserwowane dowody instalacji i właściciela od zapisanej definicji. Zobacz [przypięte kroki wydania](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

Metoda `refreshTopologyMetadata({ project, stack? })` jest dostępna wyłącznie dla administratora: przechwytuje deklaracje rozruchowe (bootstrap) w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca pola `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w przypadku niepowodzenia. Metody dla roli `viewer`, `getTopology` i `getTopologyWorkspace`, raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu rozruchowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja dostępna dla roli `viewer`. Porównuje zachowane skróty (hashe) archiwów i rozmiary w bajtach z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na poziomie węzła, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno osoby uprawnione do odczytu, jak i uwierzytelnione tożsamości usług klastra. Obie metody działają wyłącznie w trybie tylko do odczytu, są ograniczone zasobowo i nie biorą udziału w odpytywaniu o stan (status polling). Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dla roli `viewer`. Zwraca opatrzone znacznikiem czasu wyniki weryfikacji wymagań wstępnych, planowane zmiany oraz jawnie oznaczone niezweryfikowane pokrycie bez wykonywania aprowizacji ani importowania kodu rozruchowego aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżne wywołania odczytu współdzielą aktualnie trwającą inspekcję. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia weryfikację wydań, operacje na kontach, zarządzanie własnością infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------- |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje i topologia projektu | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Docelowa przestrzeń robocza | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `reloadCheckoutGateway`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymanie i wznowienie u odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie u odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odtwarzanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `reviewReleaseMigrations`, `migrateRelease`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations`, `planPreservedMigration`, `preservedMigrationEnrollment`, `reviewPreservedMigration`, `applyPreservedMigration`, `preservedMigrationStatus`, `receivePreservedMigration` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `dispatchReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

Metody `reviewReleaseMigrations` oraz `migrateRelease` (tylko dla administratora) przeglądają i uruchamiają przygotowane lokalne migracje wydania na zachowanych powiązaniach PostgreSQL z rejestrami per program (odrzucanymi przez `reviewStackMigrations`/`migrateStack`/`getStackMigration`). `dispatchReviewedRelease` (tylko dla administratora) wiąże jednorazowe liczniki prób kontrolera na potrzeby wznawialnej dystrybucji wydania, a metody `checkRelease`/`deployReviewedRelease` akceptują parametr `applicationChange` (`{ add }` lub `{ returnOf }`) w trybie `infrastructure: 'preserve'`.

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, retainedStop?, review? })` jest dostępna wyłącznie dla administratora. Bez parametru `review` generuje podgląd przeładowania bramy w lokalnym drzewie roboczym dla pojedynczej zmiany w `lua/*.lua` pomiędzy dwoma różnymi 40-znakowymi commitami Git względem zamontowanego katalogu roboczego i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie `retainedStop` (pisanego małymi literami identyfikatora UUID v4 bieżącego zakończonego zatrzymania `--keep-infrastructure` na wyłączonym lokalnym stosie) weryfikuje zimną bramę w katalogu roboczym bez uruchamiania aplikacji (`savedStart: null`, `launch: 'separate-review-required'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 w polu `review` wykonuje dokładnie tę zmianę i zapisuje zdarzenie audytowe `project.infrastructure.reload-gateway` (w tym `retainedStop`, jeśli występuje) bez rejestrowania lokalnych ścieżek, zawartości plików ani obserwacji z węzłów roboczych (workerów).

`reviewGatewayPreparation` oraz `retryPublishedApplications` (obie wyłącznie dla administratora) koordynują zweryfikowane odtwarzanie po odrzuceniu bezpośredniego przesłania bramy. `reviewGatewayPreparation` weryfikuje w ramach dzierżawy hosta oba zainstalowane drzewa aplikacji, selektor bezpośredni, generację obsługującą ruch oraz dowód odrzucenia, zwracając `{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications` wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych bez ponownej instalacji aplikacji, zmiany selektora ani przeładowania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw przestrzeni roboczej. Nazwa bazowa katalogu nie oznacza dyspozycji zmiany nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania zatrzymaj działające lub uruchamiane stosy. Konfiguracja zostanie ponownie wczytana z nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji używaj niemutowalnego katalogu wydania; w przeciwnym razie mutowalne dowiązanie symboliczne `current` może spowodować rozbieżność między definicjami procesów a tożsamością zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`, `getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli `viewer`; `startStack`, `stopStack` i `resumeInstalledStack` wymagają roli `operator`; operacje CRUD na projektach (`addProject`, `updateProject`, `removeProject`) oraz stosach (`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`, `planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję, a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

Metody `reviewStackStop({ project, stack, keepInfrastructure? })` oraz `stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły tryb logiczny (boolean). Pominięcie parametru lub wartość `false` powoduje usunięcie kontenerów stosu po zatrzymaniu aplikacji; wartość `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje `keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`. Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony oraz backendu. Zachowanie infrastruktury utrzymuje wybrany numer wydania, lecz wyłącza automatyczne uruchamianie aplikacji — tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania dostępnej wyłącznie dla administratora ani nie nadaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na szyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ------ |
| `get({key})` | Odszyfrowuje i odczytuje jeden sekret |
| `set({key, value})` | Szyfruje i zapisuje |
| `delete({key})` | Usuwa |
| `list()` | Zwraca listę kluczy (wartości są ukryte) |
| `generate({key, bytes?, encoding?})` | Generuje i zapisuje losowy sekret bez zwracania jego postaci jawnej |
| `copy({from, to})` | Kopiuje sekret między kluczami sejfu bez ujawniania jego postaci jawnej |

Zawsze wymaga roli `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu pomiędzy demonami (komunikacja usługa-usługa, używana w trybie klastrowym).

| Metoda | Efekt |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuje oznaczony incydent testowy na węźle roboczym dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody z węzła roboczego dla pierwotnego zgłoszenia. Obie metody ćwiczeń wymagają roli `service_role`. |
| `ackDrained({ids, receipt?})` | Potwierdza dane, które wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; wymaga roli administratora lub tożsamości usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody względem powiązanych z ładunkiem dowodów z bazy danych (wyłącznie tożsamość usługi) |

Metody `drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Tylko rola `service_role` może potwierdzić pobraną partię danych lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Aby wykonać naprawę, należy przekazać `restore: true`. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie mesh węzła nadrzędnego (master) do pobierania partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł nadrzędny przetwarza partię przed wywołaniem `ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia. Odrzucone wpisy pozostają w stanie oczekującym. Wpisy trwale odrzucone są rejestrowane jako błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie potwierdzenie, osiągalność węzła oraz logi sieci mesh. Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ------ |
| `getSnapshot({ fresh?, section? }?)` | Dane CPU, pamięci, punktów montowania, interfejsów zewnętrznych, kontenerów oraz działającego demona hosta. Świeży odczyt oczekuje na jedno współdzielone zebranie danych, gdy buforowana migawka wygasła; przekaż `{ fresh: true, section: 'disks' }`, aby uzyskać lekki obiekt `DiskSnapshot`. |

Aplikacja webowa wykorzystuje tę metodę na potrzeby karty z informacjami o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

| Metoda | Rola | Efekt |
| --- | --- | --- |
| `getRelayStats()` | `CONTROL_PLANE_READ_ROLES` | Statystyki przekazywania dla uprawnionych czytelników i węzłów maszynowych w węźle master |
| `previewReset({ scope })` | `admin` | Podgląd rozmiarów tabel objętych operacją (`TelemetryResetPreview`) i wydanie jednorazowego identyfikatora UUID przeglądu ważnego przez 2 minuty |
| `resetHistory({ scope, review })` | `admin` | Weryfikacja powiązanego przeglądu, wyczyszczenie wybranych tabel i zatwierdzenie potwierdzenia audytowego `telemetry.reset` w jednej transakcji (`TelemetryResetResult`) |
| `resetReceipt({ scope, review })` | `admin` | Wyszukanie zatwierdzonego wyniku `TelemetryResetResult` (lub `null`) po utracie odpowiedzi potwierdzającej |

Procesy robocze (workers) używają uwierzytelnionego protokołu `OmnitronSync` do replikacji
logów i metryk; kontroler potwierdza zatwierdzone dane (zobacz
[dowody replikacji](./cluster.md)).

Operacje resetowania wymagają kontrolera PostgreSQL z włączonym magazynem audytu
(węzły robocze/podrzędne oraz demony korzystające wyłącznie z SQLite je odrzucają). Każdy przegląd jest powiązany z
identyfikatorami wywołującego `userId`, `sessionId`, zakresem `scope` (`'metrics' | 'logs' | 'both'`) oraz
tożsamością bazy danych/tabeli (`oid` i `pg_relation_filenode`), wygasa po 120
sekundach i jest zużywany przed rozpoczęciem wykonywania operacji w bazie danych.

Współdzielone obiekty DTO i strażniki typów czasu wykonania są eksportowane z
`@omnitron-dev/omnitron/dto/services`: `ITelemetryResetService`,
`TelemetryResetScope`, `TelemetryResetKind`, `TelemetryResetPreview`,
`TelemetryResetResult`, `telemetryResetKinds`, `isTelemetryResetScope`,
`isTelemetryReview`, `isTelemetryResetPreview` oraz `isTelemetryResetResult`.
Zobacz [`omnitron telemetry reset`](./cli.md#telemetry-reset) oraz
[Resetowanie historii telemetrii](./observability.md#resetting-telemetry-history).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, procesy robocze i samodzielne demony raportują swój udział w klastrze. Zarejestrowany kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Autorytet, przyczyna, trwała epoka, świeżość dzierżawy, obserwowany lider i liczba węzłów równorzędnych |
| `stepDown()` | Lokalna degradacja i zwolnienie epoki tego kontrolera |
| `isLeader()` | Czy ten węzeł posiada potwierdzoną świeżą dzierżawę |

Wszystkie odczyty wymagają roli viewer/operator/admin lub tożsamości usługi płaszczyzny sterowania.
Ustąpienie z roli lidera wymaga uprawnień administratora. Dawne
anonimowe metody głosowania i sygnałów heartbeat zostały usunięte. Obserwacja dzierżawy nie
stanowi bariery (fence) dla zdalnych efektów; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie śladów rozproszonych.

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesłanie pojedynczego spana |
| `ingestBatch({spans})` | Przesłanie wielu spanów |
| `getTrace({traceId})` | Pobranie jednego śladu |
| `queryTraces(filter)` | Filtrowanie według usługi / operacji / czasu trwania / tagów / przedziału czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe uprawnienia |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | tylko `admin`                      | Dowolne wykonywanie poleceń, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonimowa   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania/sesji |

Metody tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
  — bez wymogu roli administratora.
- `OmnitronProject.listProjects` wymaga roli viewer;
  `OmnitronProject.startStack` wymaga roli operator; `OmnitronProject.deleteStack`
  wymaga roli admin.

## Odpytywanie usługi z poziomu kodu {#querying-a-service-from-your-code}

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
(`tcp://server:9700`). `@omnitron-dev/omnitron/dto/services` eksportuje również współdzielone
funkcje pomocnicze płaszczyzny sterowania, w tym `isLostRpcAcknowledgement` (odróżniającą
niejednoznaczną utratę transportu od potwierdzonego odrzucenia RPC), `LONG_REQUEST_TIMEOUT`,
`FIRST_WRITE_PHYSICAL_TIMEOUT_MS`, `readSystemSnapshot`, `runtimeRoleVersions`,
`defaultProjectStarterNeeds`, `isProjectStarterNeeds` oraz
`projectStarterOptions`.

### Deklaracje startowe tylko dla obsługi żądań — `defineRequestOnly` {#define-request-only}

Gdy zapieczętowany artefakt startowy musi przyjmować żądania na przesuniętym offsecie portu,
odraczając jednocześnie zadania w tle wywołujące efekty uboczne do czasu jawnej weryfikacji,
wyeksportuj jego definicję za pomocą `defineRequestOnly(input, spec)` z
`@omnitron-dev/omnitron` (`RequestOnlyDefinition`, `RequestOnlySpec`). Funkcja
odfiltrowuje moduły działające wyłącznie w tle bez portów nasłuchujących ani udostępnionej topologii,
stosuje `spec.portOffset` i zabezpiecza haki cyklu życia, aby czytniki metadanych oraz
zwykli właściciele procesów nie mogli przypadkowo uruchomić odroczonych procesów roboczych.

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie
  za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — preferuj wzorce fire-and-forget
  (uruchom zadanie; odpytuj status) zamiast długo utrzymywanego połączenia RPC.
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane procesy robocze zatrzymują wpisy replikacji w swojej skrzynce wychodzącej. Monitoruj dostarczanie przez zarejestrowany węzeł i jego potwierdzenia utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm
  komunikacji między demonami. Jego kształt może ulec zmianie między wydaniami bez
  zapowiedzi.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą używać `previewTests` do sprawdzenia wyboru testów dla
żądanej rewizji projektu przed rozpoczęciem budowania. `prune` (tylko dla administratora) przyjmuje
opcjonalny zakres `project`, chroni aktywne wybory stosów (`selectedRelease`,
`launchConfirmation`, `deploymentOperation.release`/`rollbackRelease` oraz dowody procesów roboczych lub
konsumentów) wraz z historią audytu, odrzuca starsze `apply: true` i wymaga
64-znakowego skrótu szesnastkowego `review` zwróconego przez podgląd przed usunięciem artefaktów. Wykonywanie budowania i stan artefaktów są oddzielone od historii
wdrożeń. Zobacz [Wydania i weryfikacja](./releases.md), aby zapoznać się z przepływem pracy.

`OmnitronAudit` udostępnia `available` i `list`, obie ograniczone do administratorów.
Sprawdź dostępność przed zinterpretowaniem pustego wyniku jako dowodu, że żadna
operacja nie miała miejsca. Dziennik audytu rejestruje, kto zażądał zmian w płaszczyźnie
sterowania oraz ich rezultaty.

## Administracja Console i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do Console](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby zapoznać się z własnością, weryfikacją hostów i ograniczonym binarnym wejściem/wyjściem. Obie usługi są zarejestrowane w węźle master; nie służą one jako API do administrowania kontami w aplikacjach.

## Dodatkowe metody usług demona {#additional-daemon-service-methods}

| Usługa | Publiczne metody |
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

`OmnitronFiles` to administracyjne API dostępne wyłącznie w węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają intencji audytu.

`OmnitronFileNode.invoke` działa na każdym węźle i akceptuje typowany protokół plikowy v1 wyłącznie dla uwierzytelnionych węzłów usług płaszczyzny sterowania. Implementuje dostęp na poziomie systemu operacyjnego, prywatną strefę przejściową (staging) oraz trwałe potwierdzenia zapisu. Nie jest to proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymania, wznowienia, trasowania i przekazania u odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` oraz `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu transportu.

`OmnitronProject` koordynuje również przeglądane addytywne migracje PostgreSQL
poprzez sześć metod (`planPreservedMigration`, `preservedMigrationEnrollment`,
`reviewPreservedMigration`, `applyPreservedMigration`,
`preservedMigrationStatus`, `receivePreservedMigration`), delegując separację zapisujących (fencing)
oraz trwałe zapisywanie wyników do niezależnej lokalnej usługi odbiorcy opartej na gnieździe
Unix `OmnitronPreservedDataOwner` (`serveMigrationDataOwner`
z `@omnitron-dev/omnitron/recovery-review`). `OmnitronFlows` dodatkowo
udostępnia `markNotificationsRead` (oraz `inboxFor` w `notifications`) obok
`OmnitronAlerts.markNotificationsRead` w celu synchronizacji potwierdzeń odczytu prywatnej skrzynki odbiorczej
przez Netron (`daemon.inbox_changed`). Mutacje kontenerów w
`OmnitronInfra` przyjmują `ManagedContainerTarget` (`expectedContainerId`), dzięki czemu
nieaktualna akcja nie może zadziałać na odtworzonym kontenerze. Zobacz
[Przeglądane addytywne migracje PostgreSQL](./migrations.md#reviewed-additive-postgres-migrations).

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` oraz model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń mapuje się bezpośrednio na jedną z opisanych tu metod
- [Console](./console.md) — aplikacja webowa korzysta z tych samych usług
