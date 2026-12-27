---
sidebar_position: 6
id: "pl/omnitron/services-reference"
slug: "/pl/docs/omnitron/services-reference"
title: "Dokumentacja usług"
description: "Wszystkie usługi RPC udostępniane przez demona — nazwy, metody, role."
locale: "pl"
canonicalId: "omnitron/services-reference"
canonicalSha256: "26d180535d4e0957"
---

# Dokumentacja usług {#services-reference}

Poniżej znajdziesz identyfikatory usług oraz liczbę metod publicznych dla [zindeksowanego kodu źródłowego](../reference/api-index.mdx). To, jakie wywołania może wykonywać klient, zależy od ról, ograniczeń transportu oraz włączonych modułów. Lokalny administrator i zarejestrowany węzeł równorzędny (peer) korzystają z różnych usług do przeglądu transferu przepływu. [Uwierzytelnianie demona](./daemon.md#auth-flow)

Sprawdź ponownie tę stronę z poziomu katalogu głównego repozytorium witryny, zastępując przykładową ścieżkę
lokalną kopią kodu źródłowego Omni pobraną osobno:

```bash
node scripts/check-services-reference.mjs "/absolute/path/to/omni-source"
```

Weryfikacja odczytuje z demona oraz zaimportowanej usługi zdrowia Titan każdą klasę usługi i jej własne metody `@Public`, a następnie porównuje je z tabelą. Zobacz
[instrukcje pobierania kodu źródłowego](../community/contributing.md#work-on-the-documentation).

## Szybki indeks {#quick-index}

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról (typowa) |
| ---- | ------------------- | ------- | ------------------- |
| `daemon/backend.rpc-service.ts` | `OmnitronBackend` | 3 | odczyt płaszczyzny sterowania (status); lokalny administrator Unix (adres sterujący i publikacja Console) |
| `access.rpc-service.ts` | `OmnitronAccess` | 5 | viewer (efektywne uprawnienia) + admin (konta) |
| `terminal.rpc-service.ts` | `OmnitronTerminal` | 9 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `alert.rpc-service.ts` | `OmnitronAlerts` | 8 | viewer (odczyt) + operator (modyfikacja) |
| `audit.rpc-service.ts` | `OmnitronAudit` | 2 | admin |
| `auth.rpc-service.ts` | `OmnitronAuth` | 7 | mieszana (5 allowAnonymous; 2 uwierzytelnione) |
| `backup.rpc-service.ts` | `OmnitronBackups` | 17 | viewer (odczyt) + admin (modyfikacja) |
| `deploy.rpc-service.ts` | `OmnitronDeploy` | 4 | viewer (historia) + operator (wdrożenie/wycofanie) |
| `discovery.rpc-service.ts` | `OmnitronDiscovery` | 3 | viewer |
| `event-broadcaster.rpc-service.ts` | `OmnitronEvents` | 3 | viewer (subskrypcja, anulowanie subskrypcji, statystyki) |
| `fleet.rpc-service.ts` | `OmnitronFleet` | 7 | Odczyty dla roli viewer i zmiany inwentarza dla roli operator |
| `flows/flows.rpc-service.ts` | `OmnitronFlows` | 12 | Operatorzy podglądają grafy i zgłaszają propozycje pokoi. Administratorzy zarządzają aktywacjami i dostarczeniami. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviews` | 5 | Administrator przygotowuje, zaprasza, unieważnia, dostarcza i sprawdza potwierdzenie odbioru kontrolera docelowego. |
| `flows/peer-review.rpc-service.ts` | `OmnitronFlowReviewPeer` | 2 | Zarejestrowana tożsamość usługi i dopuszczenie transferu dla sondy węzła równorzędnego oraz potwierdzenia odbioru. |
| `health-check.rpc-service.ts` | `OmnitronHealth` | 4 | viewer |
| `infrastructure.rpc-service.ts` | `OmnitronInfra` | 21 | Inwentarz dla roli viewer, sterowanie kontenerami dla roli operator, ograniczone akcje hosta i bramy |
| `kubernetes.rpc-service.ts` | `OmnitronKubernetes` | 9 | admin |
| `log-collector.rpc-service.ts` | `OmnitronLogs` | 5 | viewer dla zapytań o logi i statystyk, `service_role` dla `readLocalLaunchLogs` |
| `node-manager.rpc-service.ts` | `OmnitronNodes` | 48 | Inwentarz dla roli viewer, operacje na pakietach dla roli operator, naprawa, ćwiczenia i przejścia systemowe dla roli admin |
| `owner-recovery/rpc-service.ts` | `OmnitronOwnerRecovery` | 9 | Każda operacja weryfikuje zarejestrowaną tożsamość, podpis lub dowód właściwy dla danej ceremonii. [Odzyskiwanie właściciela](./auth-rbac.md#installation-owner-recovery) |
| `pipeline.rpc-service.ts` | `OmnitronPipelines` | 15 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `project.rpc-service.ts` | `OmnitronProject` | 80 | Viewer odczytuje i przegląda, operator uruchamia/zatrzymuje, administrator zarządza rejestracjami, poświadczenia maszynowe wykonują protokół odbiorcy |
| `release.rpc-service.ts` | `OmnitronRelease` | 13 | Inwentarz dla roli viewer, podgląd testów, logi, budowanie i atestacja dla roli operator, czyszczenie i nadpisania dla roli admin |
| `services/retained-bindings.rpc-service.ts` | `OmnitronRetainedBindings` | 4 | Administrator instancji przez prywatne lokalne gniazdo Unix. |
| `studio/studio.rpc-service.ts` | `OmnitronStudio` | 18 | Akcje pokoju dla roli operator, narzędzia o zasięgu tury oraz lokalnie podłączone adaptery. |
| `secrets.rpc-service.ts` | `OmnitronSecrets` | 6 | admin |
| `sync.rpc-service.ts` | `OmnitronSync` | 7 | Odczyty płaszczyzny sterowania, ograniczona naprawa oraz operacje ćwiczeń wyłącznie dla maszyn |
| `system-info.rpc-service.ts` | `OmnitronSystemInfo` | 1 | viewer |
| `telemetry.rpc-service.ts` | `OmnitronTelemetry` | 1 | Uwierzytelnione statystyki przekaźnika |
| `trace-collector.rpc-service.ts` | `OmnitronTraces` | 5 | viewer (odczyt); operator/admin (pozyskiwanie) |

Uczestnictwo w klastrze jest udostępniane na kontrolerach, workerach oraz samodzielnych demonach:

| Plik | Identyfikator usługi (Netron) | Metody | Bramka ról |
| ---- | ------------------- | ------- | --------- |
| `cluster/cluster.rpc-service.ts` | `OmnitronCluster` | 3 | uwierzytelnione odczyty i ustąpienie administratora |

Oraz główny nadzorca:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `daemon/daemon.rpc-service.ts` | `OmnitronDaemon` | 32 | mieszana — zobacz [Demon](./daemon.md#rpc-surface--omnitrondaemon-service) |

Demon udostępnia swoją fasadę metryk chronioną rolami oraz importuje usługę zdrowia Titan:

| Plik | Identyfikator usługi | Metody | Bramka ról |
| ---- | ---------- | ------- | --------- |
| `apps/omnitron/src/services/metrics.rpc-service.ts` | `OmnitronMetrics` | 7 | Odczyty viewer/płaszczyzny sterowania (w tym `getStorageStatus`); `flush` dla operator/płaszczyzny sterowania; `cleanup` i `evictApp` dla admin |
| `packages/titan-health/src/health.rpc-service.ts` | `Health@1.0.0` | 7 | publiczne `live` i `ready`, 5 metod szczegółowych wymaga dostępu do odczytu płaszczyzny sterowania |

`OmnitronMetrics` wymaga autoryzacji dla każdej metody. Użyj `omnitron doctor`, aby sprawdzić, które metody diagnostyczne dany demon udostępnia nieuwierzytelnionemu połączeniu. Zauważone narażenie jest raportowane jako `auth.anonymous-surface`.

## Konwencja nazewnictwa {#naming-convention}

Większość identyfikatorów usług używa konwencji PascalCase w postaci `Omnitron<Subsystem>` bez
sufiksu wersji. Wyjątkiem jest `Health@1.0.0`, którego nazwa nie ulegnie
zmianie: jest to własna wersjonowana postać w Netron, zadeklarowana przez
`@omnitron-dev/titan-health` dla każdej aplikacji importującej ten
moduł, więc omnitron nie może jej zmienić. Odpytuj ją z uwzględnieniem
sufiksu.

## Co zawiera `availableServices` {#what-availableservices-lists}

Gdy `query_interface` zakończy się niepowodzeniem, demon rejestruje w logach posiadane identyfikatory.
Ta lista stanowi **nadzbiór** zawartości tej strony: zarządzane aplikacje rejestrują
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

Dokładnie to wykonują pod spodem CLI oraz aplikacja webowa. Typowane interfejsy
klienckie są publikowane w podścieżce `@omnitron-dev/omnitron/dto/services`
(`IDaemonService`, `IProjectRpcService`, `IOmnitronAuthService`,
`IOmnitronLogsService`, `IInfraService`); pozostałe usługi można odpytywać
bez typowania za pomocą `queryInterface(serviceId)`.

## Podsumowanie poszczególnych usług {#per-service-summary}

Każda podsekcja wymienia metody, które można wywoływać bezpośrednio. Pełne
typy parametrów i wartości zwracanych znajdują się w `src/services/<name>.rpc-service.ts`
oraz w importowanych stamtąd typach z `src/shared/dto/`.

### `OmnitronAlerts` — `alert.rpc-service.ts` {#omnitronalerts--alertrpc-servicets}

Reguły alertów oraz ich dostarczanie dla progów zdefiniowanych przez operatora (metryka
przekracza wartość, aplikacja uległa awarii N razy itp.).

| Metoda | Działanie |
| ------ | ------ |
| `getRules()` | Wszystkie reguły alertów |
| `createRule(...)` | Zdefiniuj nową regułę |
| `updateRule({id, updates})` | Zaktualizuj częściowo regułę |
| `deleteRule({id})` | Usuń regułę |
| `getEvents({ruleId?, status?, limit?})` | Zdarzenia wyzwolonych alertów |
| `acknowledgeAlert({alertId, acknowledgedBy})` | Oznacz jako potwierdzony |
| `getActiveAlerts()` | Aktualnie aktywne, nierozwiązane alerty |
| `getSummary()` | Zagregowane liczby (otwarte / potwierdzone / rozwiązane) |

### `OmnitronAuth` — `auth.rpc-service.ts` {#omnitronauth--authrpc-servicets}

Uwierzytelnianie użytkowników, zarządzanie sesjami, wystawianie tokenów JWT.

| Metoda | Działanie |
| ------ | ------ |
| `signIn(credentials)` | Rozpocznij sesję; zwraca JWT + identyfikator sesji |
| `validateToken({token})` | Zweryfikuj JWT; zwraca roszczenia (claims) |
| `validateSession({sessionId})` | Zweryfikuj identyfikator sesji |
| `refreshSession({sessionId})` | Odnów czas wygaśnięcia sesji |
| `signOut({sessionId})` | Zakończ sesję |
| `getActiveSessions()` | Wyświetl aktywne sesje samego wywołującego |
| `changePassword({oldPassword, newPassword})` | Samodzielna zmiana hasła |

`signIn`, `validateToken`, `validateSession`, `refreshSession` oraz
`signOut` mają ustawienie `allowAnonymous` (identyfikator sesji / token pełni funkcję
poświadczenia). `getActiveSessions` i `changePassword` mają
`@Public({ auth: true })` — dowolny uwierzytelniony wywołujący operujący na
własnej tożsamości (bez wymogu roli admin).

### `OmnitronBackups` — `backup.rpc-service.ts` {#omnitronbackups--backuprpc-servicets}

Kopie zapasowe baz danych, przywracanie, harmonogramowanie.

| Metoda | Działanie |
| ------ | ------ |
| `createBackup({database, compress?, operationId?})` | Jednorazowa kopia zapasowa jednej bazy danych |
| `createArtifactBackup({project, stack, kind, bucket?})` | Zapisz `storage-objects` (jawny bucket) lub `tor-keys` jednego stosu |
| `createAllBackups(...)` | Wykonaj kopię zapasową każdej zarejestrowanej bazy danych |
| `createFullBackup(...)` | Pełna kopia zapasowa obejmująca stan spoza bazy danych |
| `listBackups({database?})` | Wyświetl dostępne kopie zapasowe |
| `restoreBackup({backupId, operationId?})` | Przywróć z kopii zapasowej |
| `deleteBackup({backupId})` | Usuń plik kopii zapasowej |
| `setSchedule({database, cron})` | Skonfiguruj cykliczne kopie zapasowe |
| `getSchedule({database})` | Odczytaj bieżący harmonogram |
| `listSchedules()` | Wszystkie skonfigurowane harmonogramy |
| `getBackupStatus()` | Efektywny budżet transferu bazy danych, wyniki harmonogramów, następne uruchomienia i pokrycie stosów |
| `removeSchedule({database})` | Usuń harmonogram |
| `listOperations()` | Oczekujące potwierdzenia kopii zapasowych i przywracania, w tym przejrzane nieznane kopie zapasowe |
| `getOperation({id})` | Odczytaj zachowane potwierdzenie operacji lub `null`, gdy go brak |
| `cancelOperation({id, revision})` | Zażądaj anulowania dokładnie tej przejrzanej rewizji operacji |
| `reconcileOperation({id, revision})` | Zbadaj zachowane dowody wykonania po utracie własności backendu; nigdy nie odtwarzaj efektu |
| `acknowledgeUnknownBackup({id, revision, reason})` | Zapisz decyzję administratora o zezwoleniu na nową kopię zapasową przy jednoczesnym zachowaniu nieznanego wyniku i ograniczenia przywracania; dostępne od 0.4.13 |

Obsługiwane przez polecenia `omnitron backup`. Operacje odczytu (`listBackups`, `getSchedule`,
`listSchedules`, `getBackupStatus`, `listOperations`, `getOperation`) wymagają roli
`viewer`; każda operacja modyfikacji wymaga roli `admin`.

Identyfikator operacji oznacza jedną próbę;
jego ponowne użycie nie uruchamia kopii zapasowej ani przywracania ponownie. Przed
anulowaniem lub uzgadnianiem odczytaj najnowsze potwierdzenie: zmieniona rewizja zostanie odrzucona. Anulowanie
może zwrócić `cancelling` lub `unknown`, dopóki zakończenie nie zostanie potwierdzone, i nie
cofa zapisów w bazie danych już zastosowanych przez przywracanie. Uzgadnianie obserwuje
zarejestrowany zasób wykonania; nie może wywnioskować powodzenia z braku procesu ani
ponownie wykonać niepotwierdzonej operacji. Przegląd administracyjny zapisuje uwierzytelnionego aktora
oraz dokładną rewizję; nie certyfikuje archiwum ani nie zatrzymuje wykonawcy. Zobacz
[przegląd nieznanej kopii zapasowej](./cli.md#backup-unknown-review), aby zapoznać się z dopuszczaniem online/offline
oraz wymaganiem zgodnego środowiska uruchomieniowego.

### `OmnitronDeploy` — `deploy.rpc-service.ts` {#omnitrondeploy--deployrpc-servicets}

Dostęp zapewniający zgodność ze starszymi rekordami operacji na poziomie poszczególnych aplikacji.

| Metoda | Efekt |
| ------ | ------ |
| `deployApp({app, version, strategy?, deployedBy?})` | Odrzuca wywołanie: użyj przepływu wdrażania wydań/stosów |
| `rollback({app, deployedBy?})` | Odrzuca przed jakąkolwiek mutacją; wybierz poprzednie wydanie za pomocą przepływu pracy stosu |
| `getHistory({app?, limit?})` | Zachowane starsze rekordy operacji; etykiety nie stanowią dowodu istnienia artefaktów |
| `listDeployableApps()` | Pusta lista: nie zainstalowano wykonawcy artefaktów dla poszczególnych aplikacji |

Historyczne etykiety strategii pozostają wyłącznie zapisem odnotowanych dyspozycji, a nie dowodem przeprowadzonego wdrożenia.

### `OmnitronDiscovery` — `discovery.rpc-service.ts` {#omnitrondiscovery--discoveryrpc-servicets}

Wykrywanie celów zarządzanych przez Omnitron w środowiskach Docker i SSH.

| Metoda | Efekt |
| ------ | ------ |
| `discoverContainers()` | Skanuje lokalnego Dockera |
| `discoverNodes({hosts})` | Skanuje wskazane hosty przez SSH |
| `scanAll()` | Skanowanie łączone |

Używane przez `omnitron discover`.

### `OmnitronEvents` — `event-broadcaster.rpc-service.ts` {#omnitronevents--event-broadcasterrpc-servicets}

Międzyprocesowa szyna zdarzeń działająca nad Netron. Aplikacja webowa subskrybuje tu
aktualizacje interfejsu użytkownika na żywo.

| Metoda | Efekt |
| ------ | ------ |
| `subscribe({channels, ...})` | Rejestruje subskrybenta; zwraca `subscriberId` |
| `unsubscribe()` | Usuwa subskrypcję należącą do wywołującego połączenia |
| `getStats()` | Liczba subskrybentów |

Wszystkie trzy metody dopuszczają przeglądających. Publikacja odbywa się wewnętrznie po stronie demona.

### `OmnitronFleet` — `fleet.rpc-service.ts` {#omnitronfleet--fleetrpc-servicets}

Międzywęzłowe operacje floty: rejestracja węzłów, opróżnianie (drain), ustawianie ról.

| Metoda | Efekt |
| ------ | ------ |
| `listNodes()` | Wszystkie zarejestrowane węzły |
| `getNode({nodeId})` | Inspekcja jednego węzła |
| `getSummary()` | Zbiorczy stan zdrowia / liczby |
| `registerNode(registration)` | Dodaje węzeł do floty |
| `removeNode({nodeId})` | Usuwa |
| `setRole({nodeId, role})` | Awansuje / degraduje węzeł |
| `drainNode({nodeId})` | Opróżnia węzeł z obciążeń |

Odczyty (`listNodes`, `getNode`, `getSummary`) wymagają roli `viewer`;
mutacje (`registerNode`, `removeNode`, `setRole`, `drainNode`)
wymagają roli `operator`. Harmonogram rejestruje lokalną żywotność względem własnej rejestracji.

### `OmnitronHealth` — `health-check.rpc-service.ts` {#omnitronhealth--health-checkrpc-servicets}

Aktywne sondy stanu — uruchamiają testy HTTP / TCP / DB na żądanie.

| Metoda | Efekt |
| ------ | ------ |
| `checkApp({appName, port?})` | Sprawdza jedną aplikację |
| `checkApps()` | Sprawdza wszystkie aplikacje |
| `checkInfrastructure()` | Sprawdza Postgres / Redis / itp. |
| `checkAll()` | Pełny raport kondycji platformy |

### `OmnitronInfra` — `infrastructure.rpc-service.ts` {#omnitroninfra--infrastructurerpc-servicets}

Inwentarz aprowizowanej infrastruktury, sterowanie kontenerami i ruch przychodzący (ingress) zarządzany przez hosta.

| Metoda | Efekt |
| ------ | ------ |
| `getState()` | Pełny stan infrastruktury (kontenery, zmienne środowiskowe, sieci) |
| `listContainers()` | Wszystkie zarządzane kontenery |
| `getConnectionInfo({service})` | Rozwiązany host / port / dane uwierzytelniające dla usługi logicznej |
| `getContainerLogs({container, tail?})` | Ostatnie linie logów jednego kontenera |
| `startContainer({container})` | Uruchamia zarządzany kontener |
| `stopContainer({container})` | Zatrzymuje zarządzany kontener |
| `removeContainer({container})` | Usuwa zarządzany kontener |
| `reviewStack` | Bada istniejącą infrastrukturę stosu pod kątem jej zachowania bez uzgadniania jej stanu |
| `provisionStack` / `inspectHostServices` | Uzgadnia lub bada infrastrukturę na hoście wykonawczym |
| `observeHostStartup` | Odpytuje wybrane jednostki hosta bez odczytywania wierszy poleceń, logów ani danych uwierzytelniających |
| `selectGatewayModule` | Weryfikuje i wybiera sprawdzony moduł Lua na zachowanej bramie podczas zatrzymania odbiorcy |
| `configureHostIngress` / `getHostIngress` | Konfiguruje własność ruchu przychodzącego lub odczytuje stan skonfigurowany/obserwowany |
| `checkHostIngress` / `validateHostIngress` | Sprawdza proponowaną zmianę i waliduje dane wejściowe publikacji |
| `applyHostIngress` / `removeHostIngress` | Publikuje lub usuwa ruch przychodzący właściciela z kontrolą generacji |
| `restoreHostIngressOwner` / `rollbackHostIngressTakeover` | Przywraca właściciela lub cofa przejęcie przy użyciu oczekiwanej generacji |
| `recoverHostIngress` | Odzyskuje przerwaną publikację ruchu przychodzącego |

Przeglądający mogą odczytywać inwentarz i logi. Uruchamianie, zatrzymywanie i usuwanie kontenerów
wymaga roli operatora lub administratora. Szczegóły połączeń, aprowizacja, inspekcja
hosta i wybór bramy dopuszczają operatorów, administratorów oraz uwierzytelnione
maszyny. Konfiguracja ruchu przychodzącego, wycofanie przejęcia i odzyskiwanie wymagają roli `admin`
lub `service_role`. Poświadczenie usługi przyznaje dostęp wyłącznie do metod, które je dopuszczają.

### `OmnitronKubernetes` — `kubernetes.rpc-service.ts` {#omnitronkubernetes--kubernetesrpc-servicets}

Integracja z Kubernetes.

| Metoda | Efekt |
| ------ | ------ |
| `listPods({namespace?, labelSelector?})` | Lista podów |
| `getPod({name, namespace?})` | Jeden pod |
| `deletePod({name, namespace?})` | Usuwa poda |
| `getPodLogs({name, namespace?, tail?})` | Ostatnie linie logów |
| `listDeployments({namespace?})` | Lista deploymentów |
| `scaleDeployment({name, replicas, namespace?})` | Skalowanie |
| `restartDeployment({name, namespace?})` | Restart kroczący |
| `listServices({namespace?})` | Lista usług |
| `execInPod({pod, command, namespace?})` | Uruchamia polecenie w podzie |

Obsługiwane przez `omnitron k8s ...`. Każda metoda wymaga roli `admin`.

### `OmnitronLogs` — `log-collector.rpc-service.ts` {#omnitronlogs--log-collectorrpc-servicets}

Odpytywanie i strumieniowanie logów.

| Metoda | Efekt |
| ------ | ------ |
| `queryLogs({app?, level?, search?, labels?, traceId?, from?, to?, limit?, offset?})` | Filtruje logi |
| `getLogStats()` | Rozmiar logów i statystyki rotacji dla poszczególnych aplikacji |
| `getIngestionStats()` | Łączna liczba przyjętych / odrzuconych wpisów oraz głębokość bufora |
| `streamLogs({app?, level?, search?, tail?, since?})` | Ostatnie `tail` wpisów, od najstarszego (domyślnie 100) |

`omnitron logs` wywołuje `queryLogs` lub `streamLogs`. Zwróć uwagę, że
filtr pełnotekstowy nazywa się `search`, a nie `grep`, natomiast `streamLogs` działa w trybie
odpytywania — zwraca stronę kończącą się na chwili obecnej i nie utrzymuje otwartej
subskrypcji.

### `OmnitronNodes` — `node-manager.rpc-service.ts` {#omnitronnodes--node-managerrpc-servicets}

Użyj `OmnitronNodes`, aby sprawdzić zarejestrowaną maszynę, przejrzeć historię jej kondycji lub zarządzać jej oprogramowaniem. Kolejność operacji opisano w dokumencie [Dostarczanie i odzyskiwanie dla systemu Linux](./cluster.md#linux-system-delivery).

| Kategoria metod | Metody |
| --------------- | ------- |
| Inwentarz | `listNodes`, `getNode`, `addNode`, `updateNode`, `removeNode` |
| Sprawdzenia | `checkNodeStatus`, `checkAllNodes`, `triggerNodeCheck` |
| Historia | `getCheckHistory`, `getUptimeBar`, `getNodeHealthSummaries` |
| Różne | `listSshKeys`, `getCheckConfig`, `setCheckConfig`, `getHistoryConfig` |
| Zdalny demon | `getNodeDaemonStatus`, `getNodeDaemonHealth`, `getNodeDaemonMetrics`, `getNodeSystemSnapshot`, `getNodeClusterState` |
| Sieć mesh i telemetria | `getMeshStatus`, `getNodeRelayStats`, `getNodeSyncStatus`, `getNodeIndicators` |
| Naprawa historyczna (admin) | `reconcileNodeMetrics({nodeId, restore?, after?, through?, epoch?})` |
| Operacje na pakietach | `installBundleOnNode`, `activateBundleOnNode`, `recoverBundleOnNode`, `publishStaticAssets` |
| [Ćwiczenie dostarczania alertów](./observability.md#alert-drill) | `startAlertDrill`, `inspectAlertDrill` |
| Odzyskiwanie po pasywnej barierze etapu | `inspectLegacyStageFence`, `recoverLegacyStageFence` |
| Dostarczanie i aktywacja systemu | `getSystemDeliveryRecipient`, `deliverSystemReceiver`, `deliverSystemInputs`, `transitionSystemPair` |
| Aktualizacje | `planUpgrade`, `upgradeNode`, `upgradeNodes`, `getUpgradeProgress`, `cancelUpgrade` |
| Zarządzane wdrażanie backendu | `listKernelBuilds`, `planKernelRollout`, `startKernelRollout`, `getKernelRollout`, `reconcileKernelRollout`, `reconcileSupersededKernelRollout` |

Zawiera mechanizm paska dostępności (uptime-bar), którego aplikacja webowa używa do rysowania
zielonych/żółtych/czerwonych pasków dostępności.

### `OmnitronPipelines` — `pipeline.rpc-service.ts` {#omnitronpipelines--pipelinerpc-servicets}

Automatyzacja Xec i powłoki współdzielona przez Console, CLI oraz lokalne MCP. Od wersji Omnitron 0.4.13 metody `prepareRun`, `startRun`, `resumeRun`, `reconcileRun` oraz stabilne identyfikatory uruchomień generowane przez wywołującego współdzielą jeden trwały kontrakt wykonania. Wszystkie metody wymagają roli `admin`; sesja ludzka jest ponownie weryfikowana na granicy usługi. Mutacje muszą zarejestrować intencję audytu przed wywarciem skutku.

| Metoda | Efekt |
| ------ | ------ |
| `createPipeline(definition)` | Definiuje potok |
| `updatePipeline({id, definition, expectedRevision})` | Warunkowo zastępuje sprawdzoną definicję, zachowując jej identyfikator i historię uruchomień |
| `getPipeline({id})` | Odczytuje jeden potok, jego rewizję oraz możliwość aktualizacji warunkowej |
| `listPipelines()` | Zwraca listę wszystkich zarejestrowanych definicji |
| `listWorkspace({project, stack?, limit?})` | Zwraca definicje oraz podsumowania historycznych uruchomień dla wybranej przestrzeni roboczej. Definicje używają swoich bieżących celów, a uruchomienia używają celów zapisanych przy przyjęciu. |
| `deletePipeline({id})` | Usuwa potok |
| `prepareRun({runId, id, expectedRevision, params?})` | Trwale zapisuje stabilne żądanie bez jego wykonywania |
| `startRun({runId, expectedDigest, params?})` | Jednokrotnie przejmuje sprawdzone żądanie lub odzyskuje jego istniejące potwierdzenie |
| `resumeRun({runId, expectedDigest, params?})` | Wznawia sprawdzony punkt kontrolny, zachowując ukończoną pracę i blokując niepewne efekty uboczne |
| `reconcileRun({runId})` | Bada zdalne potwierdzenia uruchomienia bez rozsyłania zlecenia, zachowując zbieżność celu lub nieznany wynik |
| `executePipeline({runId, id, expectedRevision, params?})` | Przygotowuje i uruchamia za pośrednictwem tego samego stabilnego kontraktu identyfikatora uruchomienia |
| `cancelRun({runId})` | Żąda anulowania i oczekuje na przejęte wykonanie |
| `getRunStatus({runId})` | Jedno uruchomienie z ograniczonymi danymi wyjściowymi na krok i diagnostyką |
| `listRuns({pipelineId?, limit?})` | Ograniczone podsumowania historii; wyklucza dane wyjściowe kroków i parametry |

Zobacz [Automatyzacja Xec](./automation.md), aby zapoznać się z limitami wykonania, przeglądem rewizji, anulowaniem i odzyskiwaniem po awarii. Krok `kind: "release"` przenosi obiekt `PipelineReleaseTarget`: zarejestrowany projekt, stos, aplikację, tożsamość artefaktu producenta oraz skompilowany punkt wejścia względem pakietu. Zweryfikowany właściciel rezydujący dostarcza plik wykonywalny. Rekordy `PipelineReleaseExecution` dla poszczególnych prób przechowują zaobserwowane dowody instalacji i właściciela oddzielnie od zapisanej definicji. Zobacz [przypięte kroki wydań](./automation.md#execute-a-pinned-release). Proces potomny nie jest piaskownicą dla niezaufanego kodu agenta.

### `OmnitronProject` — `project.rpc-service.ts` {#omnitronproject--projectrpc-servicets}

`refreshTopologyMetadata({ project, stack? })` jest metodą dostępną wyłącznie dla administratora: przechwytuje deklaracje rozruchowe w ograniczonych procesach potomnych i utrwala ostatnią udaną migawkę.
Zwraca pola `refreshed` oraz `failures` w podziale na aplikacje, zachowując poprzednie metadane w razie niepowodzenia. Wywołania `getTopology` i `getTopologyWorkspace` na poziomie roli `viewer` raportują źródło deklaracji, czas przechwycenia oraz ostrzeżenia dotyczące pokrycia bez importowania kodu rozruchowego. Zobacz [pokrycie deklaracji](./topology.md#declaration-coverage).

`inspectInstalledArtifacts({ project, stack })` to jawna operacja dostępna dla roli `viewer`. Porównuje ona przechowywane skróty archiwów i liczby bajtów z katalogiem wydań, raportuje zmodyfikowane zainstalowane punkty wejścia oraz metadane kompilacji frameworka i nigdy nie tworzy potwierdzeń uruchomienia. Jej odpowiednik na węźle, `OmnitronDaemon.inspectInstalledArtifacts({ names })`, przyjmuje kanoniczne klucze inwentarza właściciela i dopuszcza zarówno czytelników będących użytkownikami, jak i uwierzytelnione tożsamości usług klastra. Obie operacje są tylko do odczytu, ograniczone zasobowo i wyłączone z cyklicznego odpytywania o status. Zobacz [dowody wydania](./releases.md#understand-what-is-built-and-what-is-running).

`diagnoseStack({ project, stack })` to operacja dostępna dla roli `viewer`. Zwraca oznaczone znacznikami czasu sprawdzenia wymagań wstępnych, planowane zmiany oraz jawne informacje o niezweryfikowanym pokryciu bez tworzenia zasobów ani importowania kodu rozruchowego aplikacji. Zaimportowane nazwy konfiguracji są rozwiązywane do tego samego zakresu środowiska uruchomieniowego co operacja Start; raport zachowuje publiczne nazwy projektu i stosu. Współbieżni czytelnicy współdzielą trwającą inspekcję. Zobacz [gotowość przed uruchomieniem](./console.md#stacks).

Rejestr projektów i stosów udostępnia weryfikacje wydań, operacje na kontach, własność infrastruktury oraz potwierdzenia cyklu życia dla poszczególnych węzłów.

| Kategoria metod | Metody |
| --------------- | ------- |
| Projekty | `listProjects`, `getProject`, `scanRequirements`, `reviewProjectCreation`, `createProject`, `addProject`, `updateProject`, `removeProject`, `importConfiguration`, `detachConfiguration` |
| Aplikacje i topologia projektu | `getProjectApps`, `getTopology`, `getTopologyInventory`, `refreshTopologyMetadata` |
| Przestrzeń robocza celu | `getTopologyWorkspace`, `saveTopologyDraft`, `planTopology`, `applyTopologyPlan` |
| Inwentarz stosów | `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `inspectInstalledArtifacts`, `createStack`, `deleteStack` |
| Cykl życia | `reviewStackStart`, `startStack`, `reviewStackStop`, `stopStack`, `stopStackForRuntime`, `resumeInstalledStack`, `assertSdkMutable` |
| Własność infrastruktury | `refreshInfrastructureOwnership`, `revalidateStack`, `inspectStackHost`, `probeLeftovers`, `stackMaintenance`, `inspectMoneroWallet` |
| Konfiguracja hosta | `reviewStackHostBindings`, `reviewPreparedHostBindings`, `installReviewedHostConfigs` |
| Konta stosu | `censusStackAccounts`, `createStackAccount`, `removeStackAccount`, `showStackAccount` |
| Zatrzymanie i wznowienie odbiorcy | `inspectNodeStackStop`, `prepareNodeStackStop`, `executeNodeStackStop`, `prepareNodeInstalledResume`, `executeNodeInstalledResume`, `getNodeInstalledResumeReceipt` |
| Routing i przekazanie odbiorcy | `inspectNodeStartPolicy`, `reviewNodeInitialRoute`, `adoptNodeInitialRoute`, `prepareNodeInitialListeners`, `inspectNodeHandoff`, `reviewNodeHandoff`, `executeNodeHandoff` |
| Rozmieszczanie (Placement) | `preflightRemotePlacement`, `reviewRemotePlacement`, `selectRemotePlacement` |
| Przygotowanie wydania | `prepareRemoteReleaseSource`, `retryPublishedApplications`, `listRemoteReleasePreparations`, `readRemoteReleasePreparationLog`, `checkRemoteReleaseSource`, `reviewPreparedStackStart` |
| Migracje i odzyskiwanie | `reviewStackMigrations`, `migrateStack`, `getStackMigration`, `planRecoveryQualification`, `inspectFirstWrite`, `prepareRehearsal`, `rehearseMigrations` |
| Wdrażanie | `checkRelease`, `deployReviewedRelease`, `getDeployProgress`, `getReleaseLaunchAttempts`, `getReleaseStartupLogs`, `confirmServingRelease` |

`updateProject({ name, path })` zmienia zarejestrowaną lokalizację przy zachowaniu nazwy projektu, historii rejestracji, ustawień włączonych stosów oraz przestrzeni nazw obszaru roboczego. Nazwa bazowa katalogu nie stanowi żądania zmiany nazwy projektu. Przed przeniesieniem projektu do innego katalogu wydania należy zatrzymać działające lub uruchamiane stosy. Konfiguracja jest przeładowywana z nowej ścieżki przy kolejnym uruchomieniu. Odrzucona ścieżka pozostawia rejestrację bez zmian. Do aktualizacji należy używać niezmiennego katalogu wydania; zmienne dowiązanie symboliczne `current` może w przeciwnym razie doprowadzić do rozbieżności między definicjami procesów a tożsamościami zainstalowanych pakietów.

Role: wszystkie operacje odczytu (`listProjects`, `getProject`, `scanRequirements`,
`getProjectApps`, `getTopology`, `getTopologyInventory`, `getTopologyWorkspace`, `listStacks`, `getStack`, `getStackStatus`, `diagnoseStack`, `reviewStackStop`) wymagają roli
`viewer`; `startStack`, `stopStack` oraz `resumeInstalledStack` wymagają roli `operator`; operacje CRUD projektów
(`addProject`, `updateProject`, `removeProject`) i stosów
(`createStack`, `deleteStack`) wymagają roli `admin`. Mutacje stanu docelowego (`saveTopologyDraft`,
`planTopology`, `applyTopologyPlan`) również wymagają roli `admin`. Utrwalają one docelową intencję,
a nie wykonywalną konfigurację wdrożeniową. Zobacz [kontrakt przestrzeni roboczej](./topology.md).

`reviewStackStop({ project, stack, keepInfrastructure? })` oraz
`stopStack({ project, stack, review?, keepInfrastructure? })` korzystają z tego samego ścisłego
trybu logicznego (boolean). Wartość pominięta lub `false` usuwa kontenery stosu po zatrzymaniu
aplikacji; `true` zachowuje je wraz z ich własnością. Ciągi znaków, liczby oraz `null` są
nieprawidłowe. Tryb ten stanowi część skrótu przeglądu, planu węzła oraz podpisanego zezwolenia
klastra; jego zmiana unieważnia przegląd. Potwierdzenie zachowania infrastruktury zapisuje
`keepInfrastructure: true`, `keptContainers` oraz pustą listę `removedContainers`.
Publiczne pole `stopOperation.keepInfrastructure` przenosi wybrany tryb pomiędzy przeładowaniami
strony i backendu. Zachowanie infrastruktury utrzymuje wybór wydania, ale wyłącza automatyczne
uruchamianie aplikacji — dokładnie tak samo jak pełne zatrzymanie. Nie dodaje ono ścieżki wykonania
dostępnej wyłącznie dla administratora ani nie przyznaje roli `viewer` uprawnień do wprowadzania zmian.

### `OmnitronSecrets` — `secrets.rpc-service.ts` {#omnitronsecrets--secretsrpc-servicets}

Operacje CRUD na zaszyfrowanych sekretach.

| Metoda | Efekt |
| ------ | ------ |
| `get({key})` | Odszyfrowuje i odczytuje pojedynczy sekret |
| `set({key, value})` | Szyfruje i zapisuje |
| `delete({key})` | Usuwa |
| `list()` | Zwraca listę kluczy (wartości są ukryte) |

Zawsze chronione rolą `admin`.

### `OmnitronSync` — `sync.rpc-service.ts` {#omnitronsync--syncrpc-servicets}

Międzydemonowa synchronizacja stanu (komunikacja usługa–usługa, używana w
trybie klastrowym).

| Metoda | Efekt |
| ------ | ------ |
| `drainBuffer({limit?, storageAlertVersion?, criticalAlertVersion?})` | Pobiera oczekujące dane synchronizacji |
| `issueAlertDrill()` | Kolejkuje oznaczony incydent testowy na węźle roboczym dla uwierzytelnionego kontrolera |
| `inspectAlertDrill(ticket)` | Odczytuje dowody z węzła roboczego dla pierwotnego zgłoszenia. Obie metody ćwiczeń wymagają `service_role`. |
| `ackDrained({ids})` | Potwierdza dane trwale odebrane przez wywołującego |
| `getSyncStatus()` | Bieżący stan synchronizacji |
| `readUnverifiedMetrics({after?, through?, epoch?, limit?})` | Odczytuje ograniczoną stronę zachowanych metryk historycznych; wymaga roli administratora lub tożsamości usługi |
| `acknowledgeReconciliation({proofs})` | Rozlicza zachowane dowody na podstawie powiązanych z ładunkiem dowodów z bazy danych (wyłącznie tożsamość usługi) |

Metody `drainBuffer` i `readUnverifiedMetrics` akceptują administratorów oraz uwierzytelnione maszyny. Wyłącznie `service_role` może potwierdzać pobraną partię lub rozliczać dowody historyczne. Administratorzy sprawdzają i naprawiają rekordy za pomocą `OmnitronNodes.reconcileNodeMetrics` na kontrolerze. Domyślnym trybem jest inspekcja. Przekazanie `restore: true` uruchamia naprawę. Kontroler wiąże każdą partię z jej uwierzytelnionym połączeniem węzła. Wszystkie role odczytu w Console oraz uwierzytelniona maszyna mogą wywoływać `getSyncStatus`.

Replikacja produkcyjna wykorzystuje uwierzytelnione połączenie sieci mesh węzła głównego (master) do pobierania
partii `drainBuffer` z każdego węzła podrzędnego (slave). Węzeł główny przetwarza partię przed wywołaniem
`ackDrained`; oczekujące wpisy pozostają dostępne do ponowienia aż do momentu potwierdzenia.
Odrzucone wpisy pozostają oczekujące. Wpisy trwale odrzucone są rejestrowane jako
błędy i jawnie potwierdzane.

Podczas diagnozowania replikacji należy sprawdzić oczekujące wpisy, ostatnie
potwierdzenie, osiągalność węzłów oraz logi sieci mesh.
Niedostępny odczyt oznacza stan nieznany, a nie pustą kolejkę zaległości.

### `OmnitronSystemInfo` — `system-info.rpc-service.ts` {#omnitronsysteminfo--system-inforpc-servicets}

Inwentarz hosta.

| Metoda | Efekt |
| ------ | ------ |
| `getSnapshot({ fresh? }?)` | CPU hosta, pamięć, punkty montowania, interfejsy zewnętrzne, kontenery oraz działający demon. Świeży odczyt oczekuje na jedno współdzielone zebranie danych, gdy buforowana migawka uległa przeterminowaniu. |

Aplikacja webowa używa tej metody na potrzeby karty informacji o hoście.

### `OmnitronTelemetry` — `telemetry.rpc-service.ts` {#omnitrontelemetry--telemetryrpc-servicets}

`getRelayStats()` zwraca statystyki przekaźnika upoważnionym czytelnikom oraz równorzędnym węzłom maszynowym na węźle głównym (master). Węzły robocze używają uwierzytelnionego protokołu `OmnitronSync` do replikacji logów i metryk. Kontroler potwierdza zatwierdzone dane. Zobacz [dowody replikacji](./cluster.md).

### `OmnitronCluster` — `cluster/cluster.rpc-service.ts` {#omnitroncluster--clusterclusterrpc-servicets}

Kontrolery, węzły robocze i samodzielne demony raportują swój udział w klastrze. Przyłączony kontroler raportuje dodatkowo swoją dzierżawę PostgreSQL.

| Metoda | Efekt |
| --- | --- |
| `getClusterState()` | Uprawnienia (authority), przyczyna, trwała epoka, świeżość dzierżawy, obserwowany lider oraz liczba węzłów równorzędnych |
| `stepDown()` | Lokalnie degraduje rolę i zwalnia epokę tego kontrolera |
| `isLeader()` | Czy ten węzeł posiada potwierdzoną, świeżą dzierżawę |

Wszystkie odczyty wymagają roli `viewer`/`operator`/`admin` lub tożsamości usługi płaszczyzny sterowania.
Ustąpienie z funkcji lidera (`stepDown`) wymaga administratora. Dawne
anonimowe metody głosowania i sygnału heartbeat zostały usunięte. Obserwacja dzierżawy nie
stanowi bariery ochronnej (fence) dla zdalnych efektów ubocznych; zobacz [koordynacja klastra](./cluster.md).

### `OmnitronTraces` — `trace-collector.rpc-service.ts` {#omnitrontraces--trace-collectorrpc-servicets}

Zbieranie i odpytywanie rozproszonych śladów (traces).

| Metoda | Efekt |
| ------ | ------ |
| `ingestSpan(span)` | Przesyła pojedynczy span |
| `ingestBatch({spans})` | Przesyła wiele spanów |
| `getTrace({traceId})` | Pobiera pojedynczy ślad |
| `queryTraces(filter)` | Filtruje według usługi / czasu trwania / statusu / zakresu czasu |
| `getServiceMap()` | Wyprowadzona topologia wywołań usług |

## Podsumowanie ról uwierzytelniania {#auth-role-recap}

| Rola        | Członkowie                         | Typowe możliwości |
| ----------- | ---------------------------------- | ------------------ |
| `viewer`    | `viewer`, `operator`, `admin`      | Inspekcja tylko do odczytu |
| `operator`  | `operator`, `admin`                | Cykl życia + skalowanie |
| `admin`     | wyłącznie `admin`                  | Dowolne wykonywanie poleceń, automatyzacja, SSH, zamykanie, sekrety, zmiany ról |
| anonymous   | każdy z dostępem do gniazda        | `ping` oraz publiczne punkty końcowe logowania/sesji |

Metody w ramach tej samej usługi mogą wymagać różnych ról:
- `OmnitronAuth.signIn` jest anonimowa;
  `OmnitronAuth.getActiveSessions` wymaga dowolnego uwierzytelnionego wywołującego
  (`@Public({ auth: true })`) i operuje na własnej tożsamości wywołującego
  — nie jest ograniczona do administratora.
- `OmnitronProject.listProjects` wymaga roli `viewer`;
  `OmnitronProject.startStack` wymaga roli `operator`; `OmnitronProject.deleteStack`
  wymaga roli `admin`.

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

- **Wywoływanie metod mutujących przez publiczną warstwę TCP bez
  RBAC.** Metody na poziomie roli `operator` zmieniają stan aplikacji — udostępniaj je
  wyłącznie za odpowiednim uwierzytelnianiem.
- **Długotrwałe wywołania przez RPC.** Niektóre metody (wdrażanie, przywracanie kopii
  zapasowej) mogą trwać wiele minut — zamiast długo utrzymywanego połączenia RPC stosuj
  wzorzec „uruchom i zapomnij” (rozpocznij zadanie i odpytuj o status).
- **Wysyłanie nieuwierzytelnionej telemetrii do demona.** Zarządzane węzły robocze zachowują wpisy replikacji w swojej skrzynce nadawczej (outbox). Monitoruj dostarczanie za pośrednictwem zarejestrowanego węzła oraz jego potwierdzeń utrwalenia.
- **Traktowanie `OmnitronSync` jako publicznego API.** Jest to wewnętrzny mechanizm komunikacji
  między demonami. Jego struktura może ulegać zmianom między wydaniami bez
  wcześniejszego powiadomienia.

## Usługi wydań i audytu {#release-and-audit-services}

`OmnitronRelease` udostępnia metody `preflight`, `list`, `get`, `getLog`, `builds`,
`getBuild`, `previewTests`, `build`, `stopBuild`, `prune`, `attest`, `attestOnNode` oraz
`deployments`. Operatorzy mogą użyć `previewTests`, aby sprawdzić dobór testów dla
wskazanej rewizji projektu przed uruchomieniem budowania. Wykonywanie budowania oraz stan artefaktów są oddzielone od historii
wdrożeń. Zobacz [Wydania i weryfikacja](./releases.md), aby zapoznać się z przepływem pracy.

`OmnitronAudit` wystawia metody `available` i `list`, obie ograniczone do administratorów.
Sprawdź dostępność przed zinterpretowaniem pustego wyniku jako dowodu, że nie
wykonano żadnej operacji. Ślad audytowy rejestruje, kto zlecił zmiany
płaszczyzny sterowania oraz ich wyniki.

## Administracja konsolą i SSH {#console-administration-and-ssh}

`OmnitronAccess`: `describe`, `listUsers`, `createUser`, `setRole`, `revokeSessions`. Zobacz [Dostęp do konsoli](./access.md), aby poznać szczegóły dotyczące transakcji, audytu i unieważniania sesji.

`OmnitronTerminal`: `capabilities`, `inspectHost`, `trustHost`, `open`, `list`, `read`, `write`, `resize`, `close`. Zobacz [Przestrzeń robocza SSH](./terminal.md), aby uzyskać informacje o własności, weryfikacji hostów oraz ograniczonym binarnym I/O. Obie usługi są rejestrowane na węźle master; nie stanowią one API do obsługi kont użytkowników aplikacji.


## Usługi przestrzeni roboczej plików {#file-workspace-services}

| Plik | Identyfikator usługi | Metody | Wymagana rola |
| --- | --- | --- | --- |
| `files/files.rpc-service.ts` | `OmnitronFiles` | 22 | admin + aktywna sesja człowieka / zaufane lokalne CLI |
| `files/file-node.rpc-service.ts` | `OmnitronFileNode` | 1 | uwierzytelniona tożsamość usługi w sieci mesh |

`OmnitronFiles` to API administratora dostępne wyłącznie na węźle master: `roots`, `archiveFormats`, `list`, `stat`, `readText`, `readChunk`, `saveText`, `mkdir`, `rename`, `trash`, `trashList`, `restore`, `beginUpload`, `uploadChunk`, `uploadStatus`, `finishUpload`, `acknowledgeUpload`, `abortUpload`, `copy`, `transfers`, `stackNodeTransfers`, `controlTransfer`. Każde wywołanie ponownie weryfikuje uprawnienia człowieka; mutacje oraz odczyty zawartości wymagają podania intencji audytowej.

`OmnitronFileNode.invoke` działa na każdym węźle i obsługuje typowany protokół plikowy v1 wyłącznie dla uwierzytelnionych równorzędnych usług płaszczyzny sterowania. Zapewnia dostęp na poziomie systemu operacyjnego, prywatną strefę przejściową oraz trwałe potwierdzenia zapisu. Nie jest to serwer proxy RPC dla przeglądarki ani aplikacji. Zobacz [Przestrzeń robocza plików](./files.md).


Operacje zatrzymywania, wznawiania, routingu i przekazania po stronie odbiorcy w `OmnitronProject` akceptują wyłącznie uwierzytelnione poświadczenia maszynowe.
`stopStack` oraz `resumeInstalledStack` koordynują je w imieniu operatora.
Węzły weryfikują własność i dopuszczenie przed zastosowaniem zmiany. Ich trwałe
potwierdzenia są dostępne dla kontrolera po przerwaniu połączenia transportowego.

## Zobacz także {#see-also}

- [Demon](./daemon.md) — usługa `OmnitronDaemon` i model uwierzytelniania
- [Architektura](./architecture.md) — gdzie działają te usługi
- [CLI](./cli.md) — większość poleceń odpowiada bezpośrednio pojedynczej metodzie z tej listy
- [Konsola](./console.md) — aplikacja webowa korzysta z tych samych usług
