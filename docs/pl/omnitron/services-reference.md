---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "352aa6f39b4a7e18"
---

# Dokumentacja usług {#services-reference}

Poniżej znajdziesz identyfikator usługi oraz liczbę metod publicznych dla [zindeksowanych źródeł](../reference/api-index.mdx). Role, ograniczenia transportowe oraz włączone moduły określają, jakie wywołania może wykonywać klient. Lokalny administrator oraz zarejestrowany węzeł równorzędny (peer) korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Zweryfikuj tę stronę z poziomu katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
własną, pobraną osobno kopią źródeł Omni:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Polecenie odczytuje każdą klasę usługi oraz jej własne metody `@Public` z demona i zaimportowanej usługi kondycji Titan, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Wymagana rola (typowa) |
| ---- | ----------------------------- | ------ | ---------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (odczyt) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszane (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, rezygnacja z subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty viewer oraz zmiany zasobów przez operatora |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operatorzy podglądają grafy i zgłaszają propozycje pokoi. Administratorzy zarządzają aktywacjami i dostarczeniami. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, odwołuje, dostarcza i sprawdza potwierdzenie kontrolera odbierającego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu na potrzeby sondy węzła równorzędnego oraz potwierdzenia. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inwentarz viewer, sterowanie kontenerami przez operatora, zastrzeżone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inwentarz viewer, operacje na pakietach przez operatora, naprawa przez administratora, ćwiczenia i przejścia systemowe |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód właściwy dla ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 82 | Odczyty i przeglądy viewer, uruchamianie/zatrzymywanie przez operatora, administrator zarządza rejestracjami, przeładowaniami lokalnej bramy oraz protokołem odbiorcy poświadczeń maszynowych |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz viewer, podgląd testów operatora, logi, budowanie i atestacja, czyszczenie oraz nadpisania przez administratora |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla operatora, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, zastrzeżone naprawy i operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Uwierzytelnione statystyki przekaźnika |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (przesyłanie danych) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Wymagana rola |
| ---- | ----------------------------- | ------ | ------------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| ---- | -------------------- | ------ | ------------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszane — zobacz [Daemon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją chronioną rolami fasadę metryk oraz importuje usługę kondycji Titan:

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| ---- | -------------------- | ------ | ------------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operatora/płaszczyzny sterowania; `cleanup` i `evictApp` dla administratora |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 metod szczegółowych wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionym połączeniom. Wykryte udostępnienia są raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług ma postać `Omnitron<Subsystem>` w konwencji PascalCase bez
przyrostka wersji. Wyjątkiem jest `Health@1.0.0` i nie zostanie on
zmieniony: identyfikator ten ma własną wersjonowaną formę Netron, deklarowaną przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może go zmienić. Odpytuj go z uwzględnieniem
tego przyrostka.

## Co zawiera lista `availableServices` {#what-availableservices-lists}

Gdy wywołanie `query_interface` zakończy się niepowodzeniem, demon zapisuje w logach identyfikatory, którymi dysponuje.
Lista ta jest **nadzbiorem** usług opisanych na tej stronie: zarządzane aplikacje rejestrują
własne usługi w tym samym rejestrze Netron. Aplikacja może
zarejestrować `TransformWorker` obok własnych usług demona.
Obecność nazwy na tej liście nie oznacza, że jest to usługa demona, a jej brak
na tej stronie nie świadczy o luce w dokumentacji.

Odpytuj usługi za pomocą standardowego mechanizmu interfejsów Netron:

```typescript
import type { IProjectRpcService } from '@omnitron-dev/omnitron/dto/services';

const peer = await netron.connect('unix://~/.omnitron/daemon.sock');
const project = await peer.queryInterface<IProjectRpcService>('OmnitronProject');
const projects = await project.listProjects();
```

Interfejs CLI oraz aplikacja webowa robią dokładnie to samo pod spodem. Typowane interfejsy
klienckie są publikowane w podścieżce `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać
bez typowania za pomocą `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja zawiera listę metod, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w `src/services/<name>.rpc-service.ts`
oraz w importowanych tam typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów i dostarczanie powiadomień dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Efekt |
| ------ | ----- |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniowanie nowej reguły |
| `updateRule({id, updates})` | Częściowa aktualizacja reguły |
| `deleteRule({id})` | Usunięcie reguły |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznaczenie jako potwierdzony |
| `getActiveAlerts()` | Aktualnie aktywne, nierozwiązane alerty |
| `getSummary()` | Zagregowane liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Efekt |
| ------ | ----- |
| `signIn(credentials)` | Rozpoczęcie sesji; zwraca token JWT + identyfikator sesji |
| `validateToken({token})` | Weryfikacja tokenu JWT; zwraca oświadczenia (claims) |
| `validateSession({sessionId})` | Weryfikacja identyfikatora sesji |
| `refreshSession({sessionId})` | Odnowienie ważności sesji |
| `signOut({sessionId})` | Zakończenie sesji |
| `getActiveSessions()` | Lista własnych aktywnych sesji wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają wszystkie flagę `allowAnonymous` (identyfikator sesji / token pełni funkcję
poświadczenia). `getActiveSessions` oraz `changePassword` są oznaczone jako
`@Public({ auth: true })` — są dostępne dla dowolnego uwierzytelnionego wywołującego, operującego
na własnej tożsamości (nie wymagają roli administratora).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Tworzenie kopii zapasowych baz danych, odtwarzanie oraz harmonogramowanie.

| Metoda | Efekt |
| ------ | ----- |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Uchwycenie `storage-objects` (jawny zasobnik) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Kopia zapasowa każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza baz danych |
| `listBackups({database?})` | Lista dostępnych kopii zapasowych |
| `restoreBackup({backupId, operationId?})` | Odtworzenie z kopii zapasowej |
| `deleteBackup({backupId})` | Usunięcie pliku kopii zapasowej |
| `setSchedule({database, cron})` | Konfiguracja cyklicznych kopii zapasowych |
| `getSchedule({database})` | Odczyt bieżącego harmonogramu |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu baz danych, wyniki harmonogramów, następne uruchomienia oraz pokrycie stosów |
| `removeSchedule({database})` | Usunięcie harmonogramu |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i odtwarzania, w tym przejrzane nieznane kopie zapasowe |
| `getOperation({id})` | Odczyt zachowanego potwierdzenia operacji lub `null`, gdy nie istnieje |
| `cancelOperation({id, revision})` | Zlecenie anulowania dokładnie wskazanej, przejrzanej rewizji operacji |
| `reconcileOperation({id, revision})` | Inspekcja zachowanych dowodów wykonania po utracie własności przez backend; nigdy nie ponawia efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapis decyzji administratora zezwalającej na nową kopię zapasową przy zachowaniu nieznanego wyniku oraz ograniczenia odtwarzania; dostępne od wersji 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Odczyty (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda operacja modyfikująca wymaga roli `admin`.

Identyfikator operacji określa jedną próbę;
jego ponowne użycie nie wykonuje ponownie kopii zapasowej ani odtwarzania. Odczytaj najnowsze potwierdzenie
przed anulowaniem lub uzgodnieniem (reconciliation): zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, gdy zakończenie nie zostało potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez odtwarzanie. Uzgadnianie obserwuje
zarejestrowany zasób wykonania; nie może wywnioskować powodzenia z braku procesu ani
ponowić niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje procesu wykonawczego. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby poznać zasady dopuszczania w trybie online/offline
oraz wymagania dotyczące zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zgodnościowy do starszych rekordów operacji na poziomie poszczególnych aplikacji.

| Metoda | Działanie |
| ------ | --------- |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca żądanie: należy użyć przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek mutacją; poprzednie wydanie należy wybrać w przepływie stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano żadnego wykonawcy artefaktów dla poszczególnych aplikacji |

Historyczne etykiety strategii pozostają w historii jako odnotowane wywołania, a nie dowód zrealizowanego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w Dockerze oraz przez SSH.

| Metoda | Działanie |
| ------ | --------- |
| `discoverContainers()` | Skanowanie lokalnego Dockera |
| `discoverNodes({hosts})` | Skanowanie wskazanych hostów przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad Netron. Aplikacja webowa subskrybuje tutaj
aktualizacje interfejsu na żywo.

| Metoda | Działanie |
| ------ | --------- |
| `subscribe({channels, ...})` | Rejestracja subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usunięcie subskrypcji należącej do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody są dostępne dla obserwatorów. Publikacja odbywa się wyłącznie wewnątrz demona.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Międzywęzłowe operacje floty: rejestracja węzłów, opróżnianie (drain) i ustawianie ról.

| Metoda | Działanie |
| ------ | --------- |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja pojedynczego węzła |
| `getSummary()` | Zbiorczy stan zdrowia i liczności |
| `registerNode(registration)` | Dodanie węzła do floty |
| `removeNode({nodeId})` | Usunięcie węzła |
| `setRole({nodeId, role})` | Awansowanie / degradacja węzła |
| `drainNode({nodeId})` | Opróżnienie węzła z obciążeń |

Operacje odczytu (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`) —
roli `operator`. Harmonogram zapisuje lokalną aktywność (liveness) względem własnego wpisu rejestracyjnego.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy zdrowia — uruchamiają na żądanie testy HTTP / TCP / DB.

| Metoda | Działanie |
| ------ | --------- |
| `checkApp({appName, port?})` | Sonda pojedynczej aplikacji |
| `checkApps()` | Sonda wszystkich aplikacji |
| `checkInfrastructure()` | Sonda Postgresa / Redisa itd. |
| `checkAll()` | Pełny raport stanu zdrowia platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz aprowizowanej infrastruktury, sterowanie kontenerami oraz ingress zarządzany przez host.

| Metoda | Działanie |
| ------ | --------- |
| `getState()` | Pełny stan infrastruktury (kontenery, środowisko, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / dane logowania dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Pobranie końcowych logów jednego kontenera |
| `startContainer({container})` | Uruchomienie zarządzanego kontenera |
| `stopContainer({container})` | Zatrzymanie zarządzanego kontenera |
| `removeContainer({container})` | Usunięcie zarządzanego kontenera |
| `reviewStack` | Inspekcja istniejącej infrastruktury stosu pod kątem jej zachowania bez uzgadniania |
| `provisionStack` / `inspectHostServices` | Uzgadnianie lub inspekcja infrastruktury na hoście wykonawczym |
| `observeHostStartup` | Odpytywanie wybranych jednostek hosta bez odczytu wierszy poleceń, logów ani poświadczeń |
| `selectGatewayModule` | Weryfikacja i wybór zweryfikowanego modułu Lua na zachowanej bramie w ramach zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguracja własności ingressu lub odczyt stanu skonfigurowanego/obserwowanego |
| `checkHostIngress` / `validateHostIngress` | Inspekcja proponowanej zmiany i walidacja danych wejściowych publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikacja lub usunięcie ingressu właściciela z weryfikacją generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywrócenie właściciela lub cofnięcie przejęcia z użyciem oczekiwanej generacji |
| `recoverHostIngress` | Odtworzenie przerwanej publikacji ingressu |

Obserwatorzy mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga roli operatora lub administratora. Dane połączeniowe, aprowizacja, inspekcja hosta
oraz wybór bramy dopuszczają operatorów, administratorów i uwierzytelnione maszyny.
Konfiguracja ingressu, wycofywanie przejęcia oraz odtwarzanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi uprawnia wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetesem.

| Metoda | Działanie |
| ------ | --------- |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Pojedynczy pod |
| `deletePod({name, namespace?})` | Usunięcie poda |
| `getPodLogs({name, namespace?, tail?})` | Pobranie końcowych logów |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący (rolling restart) |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Wykonanie polecenia w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Działanie |
| ------ | --------- |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtrowanie logów |
| `getLogStats()` | Statystyki rozmiaru i rotacji logów dla poszczególnych aplikacji |
| `getIngestionStats()` | Sumy przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Warto zwrócić uwagę, że
filtr pełnotekstowy nosi nazwę `search`, a nie `grep`, natomiast `streamLogs` działa
w trybie odpytywania (poll) — zwraca stronę kończącą się na bieżącej chwili i nie utrzymuje
otwartej subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej stanu zdrowia lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w sekcji [Dostarczanie i odtwarzanie w systemie Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------ |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Kontrole | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Siatka (mesh) i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historii (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na paczkach (bundles) | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odtwarzanie etapu pasywnego | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm paska dostępności (uptime-bar), którego aplikacja webowa używa do rysowania
zielono-żółto-czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI oraz lokalny MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja człowieka jest ponownie walidowana na granicy usługi. Mutacje muszą zapisać intencję audytową przed wejściem w życie.

| Metoda | Działanie |
| ------ | --------- |
| `createPipeline(definition)` | Zdefiniowanie potoku (pipeline) |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowe zastąpienie zweryfikowanej definicji z zachowaniem jej ID oraz historii uruchomień |
| `getPipeline({id})` | Odczyt jednego potoku, jego rewizji oraz możliwości aktualizacji warunkowej |
| `listPipelines()` | Lista wszystkich zarejestrowanych definicji |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje oraz podsumowania historycznych uruchomień dla wybranego obszaru roboczego. Definicje korzystają ze swoich bieżących celów, a uruchomienia z celów zapisanych w momencie przyjęcia. |
| `deletePipeline({id})` | Usunięcie potoku |
| `prepareRun({runId, id, expectedRevision, params?})` | Trwały zapis stabilnego zlecenia bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednokrotne przejęcie zweryfikowanego zlecenia lub odtworzenie istniejącego potwierdzenia |
| `resumeRun({runId, expectedDigest, params?})` | Kontynuacja od zweryfikowanego punktu kontrolnego z zachowaniem ukończonej pracy i blokowaniem niepewnych skutków |
| `reconcileRun({runId})` | Inspekcja zdalnych potwierdzeń uruchomienia bez wysyłania zadań, z zachowaniem zbieżności celu lub nieznanego wyniku |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowanie i uruchomienie w ramach tego samego kontraktu stabilnego run-ID |
| `cancelRun({runId})` | Zgłoszenie anulowania i oczekiwanie na zakończenie posiadanego wykonania |
| `getRunStatus({runId})` | Pojedyncze uruchomienie z ograniczonymi danymi wyjściowymi i diagnostyką poszczególnych kroków |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; bez danych wyjściowych kroków i parametrów |

Limity wykonania, przegląd rewizji, anulowanie oraz odtwarzanie po awarii opisano w sekcji [Automatyzacja Xec](./automation.md). Krok typu `kind: "release"` zawiera `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względny względem pakietu. Zweryfikowany rezydujący właściciel dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla każdej próby przechowują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie stanowi piaskownicy dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` działa wyłącznie dla administratorów: przechwytuje deklaracje bootstrapowe w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę. Zwraca pola `refreshed` oraz `failures` dla poszczególnych aplikacji, zachowując poprzednie metadane w przypadku błędu. Operacje dla roli `viewer` — `getTopology` i `getTopologyWorkspace` — raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu bootstrapowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` jest jawną operacją dla roli `viewer`. Porównuje zachowane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane budowania frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik węzłowy, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza czytelników-ludzi oraz uwierzytelnione tożsamości usług klastra. Obie operacje są wyłącznie do odczytu, ograniczone zasobowo i nie występują w odpytywaniu statusu. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` jest operacją dla roli `viewer`. Zwraca opatrzone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawnie niezweryfikowane pokrycie bez provisioningu ani importowania bootstrapów aplikacji. Zaimportowane nazwy konfiguracji rozwiązują się do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą inspekcję będącą w toku. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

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
| Routing odbiorcy i przekazanie | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `reviewGatewayPreparation`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracja i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Wdrożenie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`reloadCheckoutGateway({ project, stack, sourceCommit, targetCommit, review? })`
jest dostępne wyłącznie dla administratorów. Bez parametru `review` generuje podgląd lokalnego przeładowania bramy z drzewa roboczego dla pojedynczej zmiany `lua/*.lua` między dwoma różnymi 40-znakowymi commitami Git względem zamontowanego checkoutu i zachowanego kontenera (`operation: 'reload'` lub `'adopt'`). Przekazanie zwróconego 64-znakowego skrótu SHA-256 `review` stosuje dokładnie to przejście i rejestruje zdarzenie audytowe `project.infrastructure.reload-gateway` bez zapisywania lokalnych ścieżek, zawartości plików ani obserwacji workerów.

`reviewGatewayPreparation` i `retryPublishedApplications` (obie dostępne wyłącznie dla administratorów)
koordynują zweryfikowane odzyskiwanie po odrzuconym bezpośrednim przesłaniu do bramy.
`reviewGatewayPreparation` weryfikuje oba zainstalowane drzewa aplikacji, bezpośredni
selektor, serwującą generację oraz dowód odrzucenia pod dzierżawą hosta, zwracając
`{ gatewayReview }`. Przekazanie `gatewayReview` do `retryPublishedApplications`
wykonuje pojedynczą ponowną próbę wyłącznie dla zasobów statycznych, bez ponownej instalacji aplikacji, zmiany
selektora ani przeładowywania bramy.

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu
nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw przestrzeni roboczej.
Nazwa bazowa katalogu nie stanowi żądania zmiany nazwy. Zatrzymaj działające/uruchamiające się stosy przed
przeniesieniem projektu do innego katalogu wydania. Konfiguracja jest przeładowywana z
nowej ścieżki przy następnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian.
Do aktualizacji używaj niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może
w przeciwnym razie powodować rozbieżność między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli
`viewer`; `startStack`, `stopStack` i `resumeInstalledStack` roli `operator`; operacje CRUD na projektach
(`addProject`, `updateProject`, `removeProject`) i CRUD na stosach
(`createStack`, `deleteStack`) roli `admin`. Mutacje celu (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję,
a nie wykonywalną konfigurację wdrożenia. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` i
`stopStack({ project, stack, review?, keepInfrastructure? })` współdzielą ten sam ścisły
tryb logiczny. Pominięcie lub wartość `false` usuwa kontenery stosu po zatrzymaniu
aplikacji; `true` zachowuje je wraz z ich własnością. Łańcuchy znaków, liczby i `null` są
nieprawidłowe. Tryb jest częścią skrótu przeglądu, planu węzła oraz podpisanego pozwolenia
klastra; jego zmiana unieważnia przegląd. Potwierdzone pokwitowanie zachowania rejestruje
`keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`.
Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb przez przeładowania strony
i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne
uruchamianie aplikacji, tak samo jak pełne zatrzymanie. Nie dodaje ścieżki wykonania dostępnej wyłącznie
dla administratora ani nie nadaje roli `viewer` uprawnień do mutacji.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ----- |
| `get({key})` | Odszyfruj i odczytaj jeden |
| `set({key, value})` | Zaszyfruj i zapisz |
| `delete({key})` | Usuń |
| `list()` | Wylistuj klucze (wartości ukryte) |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Synchronizacja stanu między demonami (service-to-service, używana w
trybie klastra).

| Metoda | Efekt |
| ------ | ----- |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobierz oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuj oznaczony incydent testowy na workerze dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytaj dowody workera dla oryginalnego zgłoszenia. Obie metody ćwiczeń wymagają `service_role`. |
| `ackDrained({ids})` | Potwierdź to, co wywołujący trwale przejął |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytaj ograniczoną stronę zachowanych metryk historycznych; admin lub tożsamość usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicz zachowane dowody względem powiązanych z ładunkiem dowodów z bazy danych (wyłącznie tożsamość usługi) |

`drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzić pobraną partię lub rozliczyć dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekaż `restore: true`, aby wykonać naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna używa uwierzytelnionego połączenia mesh węzła master do pobierania
partii `drainBuffer` z każdego węzła slave. Master przyjmuje partię przed wywołaniem
`ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do potwierdzenia.
Odrzucone wpisy pozostają oczekujące. Wpisy trwale odrzucone są logowane jako
błędy i potwierdzane jawnie.

Podczas diagnozowania replikacji sprawdź oczekujące wpisy, ostatnie
potwierdzenie, osiągalność węzłów oraz logi mesh.
Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ----- |
| `getSnapshot({ fresh? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt czeka na jedno współdzielone zbieranie danych, gdy buforowana migawka się zestarzała. |

Aplikacja webowa używa tego do karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` zwraca statystyki przekaźnika uprawnionym czytelnikom oraz peerom maszynowym na węźle master. Workery używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk. Kontroler potwierdza zatwierdzone dane. Zobacz [dowody replikacji](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, workery i samodzielne demony raportują swoje uczestnictwo. Zapisany kontroler dodatkowo raportuje swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Autorytet, powód, trwała epoka, świeżość dzierżawy, obserwowany lider oraz liczba peerów |
| `stepDown()` | Zdegraduj lokalnie i zwolnij epokę tego kontrolera |
| `isLeader()` | Czy ten węzeł posiada potwierdzoną świeżą dzierżawę |

Wszystkie operacje odczytu wymagają roli `viewer`/`operator`/`admin` lub tożsamości usługi płaszczyzny sterowania.
Zrzeczenie się roli lidera (`stepDown`) wymaga administratora. Dawne
anonimowe metody głosowania i heartbeat zostały usunięte. Obserwacja dzierżawy
nie stanowi bariery dla zdalnych efektów; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie śladów rozproszonych.

| Metoda | Efekt |
| ------ | ----- |
| `ingestSpan(span)` | Prześlij pojedynczy span |
| `ingestBatch({spans})` | Prześlij wiele |
| `getTrace({traceId})` | Jeden ślad |
| `queryTraces(filter)` | Filtruj po usłudze / czasie trwania / statusie / zakresie czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról autoryzacji {#auth-role-recap}

| Rola        | Członkowie                         | Typowe możliwości |
| ----------- | ---------------------------------- | ----------------- |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja wyłącznie do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonymous   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania i sesji |

Metody w tej samej usłudze mogą różnić się wymaganą rolą:
- `OmnitronAuth.signIn` jest anonimowe;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`), działając na własnej tożsamości wywołującego
  — nie jest ograniczone do administratora.
- `OmnitronProject.listProjects` jest dla roli `viewer`;
  `OmnitronProject.startStack` jest dla roli `operator`; `OmnitronProject.deleteStack`
  jest dla roli `admin`.

## Odpytywanie usługi z poziomu kodu {#querying-a-service-from-your-code}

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

Ten sam kod działa ze zdalnym demonem po zmianie adresu URL
(`tcp://server:9700`).

## Antywzorce {#anti-patterns}

- **Wywoływanie metod mutujących przez publiczną płaszczyznę TCP bez
  RBAC.** Metody poziomu operatora zmieniają stan aplikacji — udostępniaj je wyłącznie
  za odpowiednim mechanizmem uwierzytelniania.
- **Długotrwałe wywołania w RPC.** Niektóre metody (wdrożenie, przywracanie
  kopii zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego połączenia RPC wybieraj wzorzec fire-and-forget
  (uruchom zadanie i odpytuj o jego status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane procesy robocze przechowują wpisy replikacji w swojej skrzynce nadawczej. Monitoruj dostarczanie za pośrednictwem zarejestrowanego węzła i jego potwierdzeń utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** To wewnętrzny mechanizm komunikacji między
  demonami. Jego struktura może zmieniać się między wydaniami bez
  uprzedzenia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą użyć `previewTests`, aby sprawdzić dobór testów dla
wskazanej rewizji projektu przed rozpoczęciem budowania. Wykonywanie budowania i stan artefaktów są oddzielone od historii
wdrożeń. Przebieg tego procesu opisano w dokumencie [Wydania i weryfikacja](./releases.md).

`OmnitronAudit` udostępnia metody `available` oraz `list` — obie ograniczone wyłącznie do administratorów.
Sprawdź dostępność przed zinterpretowaniem pustego wyniku jako dowodu, że nie wykonano
żadnej operacji. Dziennik audytu rejestruje, kto zlecił zmiany w płaszczyźnie sterowania
oraz ich wyniki.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do konsoli](./access.md), aby poznać szczegóły transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby dowiedzieć się więcej o własności sesji, weryfikacji hostów i ograniczonym binarnym I/O. Obie usługi są rejestrowane w węźle głównym — nie służą one do obsługi kont w aplikacjach.


## Usługi przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | administrator + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to administracyjne API dostępne wyłącznie w węźle głównym: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; operacje mutujące oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i przyjmuje typowany protokół plików w wersji v1 wyłącznie od uwierzytelnionych równorzędnych usług płaszczyzny sterowania. Implementuje dostęp na poziomie systemu operacyjnego, prywatny obszar roboczy (staging) oraz trwałe potwierdzenia zapisu. Nie jest to serwer proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazywania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` i `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem efektu. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

## Zobacz też {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` oraz model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odwzorowuje bezpośrednio jedną z tutejszych metod
- [Konsola](./console.md) — aplikacja internetowa korzysta z tych samych usług
